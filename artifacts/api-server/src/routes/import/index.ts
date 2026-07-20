import { Router, type IRouter } from "express";
import { db, tradesTable } from "@workspace/db";
import { and, eq, sql, asc } from "drizzle-orm";
import { ImportTradesBody } from "@workspace/api-zod";

const STARTING_BALANCE = 100000;

const router: IRouter = Router();

/**
 * Normalize a timestamp string into "YYYY-MM-DD HH:MM:SS".
 * Accepts formats like:
 *   "2024-01-15 09:30:00"
 *   "2024-01-15T09:30:00"
 *   "2024-01-15T09:30:00.000Z"
 *   "1/15/2024 9:30"
 *   "01/15/2024 09:30:00"
 *   "15/01/2024 09:30:00"  (DD/MM/YYYY — tried as fallback)
 */
function normalizeTimestamp(raw: string): string | null {
  const s = raw.trim();
  if (!s) return null;

  // ISO-like: YYYY-MM-DD[T ]HH:MM:SS...
  const iso = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}(?::\d{2})?)/.exec(s);
  if (iso) {
    const time = iso[2].length === 5 ? iso[2] + ":00" : iso[2];
    return `${iso[1]} ${time}`;
  }

  // M/D/YYYY H:MM or MM/DD/YYYY HH:MM:SS
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})\s+(\d{1,2}:\d{2}(?::\d{2})?)/.exec(s);
  if (us) {
    const [, m, d, y, time] = us;
    const paddedTime = time.length <= 5 ? time + ":00" : time;
    return `${y}-${m.padStart(2, "0")}-${d.padStart(2, "0")} ${paddedTime}`;
  }

  // Date only: YYYY-MM-DD
  const dateOnly = /^(\d{4}-\d{2}-\d{2})$/.exec(s);
  if (dateOnly) return `${dateOnly[1]} 00:00:00`;

  // Try native Date as last resort
  const d = new Date(s);
  if (!isNaN(d.getTime())) {
    const pad = (n: number) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  return null;
}

function makeDedupeKey(timestamp: string, symbol: string, direction: string, pnl: number): string {
  return `${timestamp}|${symbol.toUpperCase()}|${direction}|${pnl}`;
}

router.post("/trades/import", async (req, res): Promise<void> => {
  const parsed = ImportTradesBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const incoming = parsed.data.trades;

  // Load existing trades to build a dedupe set
  const existing = await db
    .select({
      timestamp: tradesTable.timestamp,
      symbol: tradesTable.symbol,
      direction: tradesTable.direction,
      pnl: tradesTable.pnl,
    })
    .from(tradesTable);

  const existingKeys = new Set(
    existing.map((t) => makeDedupeKey(t.timestamp, t.symbol, t.direction, t.pnl))
  );

  type RowError = { rowIndex: number; raw: string; reason: string };
  const errors: RowError[] = [];
  const toInsert: {
    timestamp: string;
    symbol: string;
    direction: string;
    pnl: number;
    balance: number;
  }[] = [];

  let skipped = 0;

  for (let i = 0; i < incoming.length; i++) {
    const row = incoming[i];
    const rawStr = JSON.stringify(row);

    // 1. Normalize timestamp
    const ts = normalizeTimestamp(row.timestamp);
    if (!ts) {
      errors.push({ rowIndex: i + 1, raw: rawStr, reason: `Unparseable timestamp: "${row.timestamp}"` });
      continue;
    }

    // Validate the normalized date is real
    const dateCheck = new Date(ts.replace(" ", "T"));
    if (isNaN(dateCheck.getTime())) {
      errors.push({ rowIndex: i + 1, raw: rawStr, reason: `Invalid date: "${row.timestamp}"` });
      continue;
    }

    // 2. Validate symbol
    const symbol = String(row.symbol ?? "").trim().toUpperCase();
    if (!symbol) {
      errors.push({ rowIndex: i + 1, raw: rawStr, reason: "Symbol is empty" });
      continue;
    }

    // 3. Validate direction
    const dir = String(row.direction ?? "").trim();
    if (dir !== "Long" && dir !== "Short") {
      errors.push({
        rowIndex: i + 1,
        raw: rawStr,
        reason: `Invalid direction "${dir}" — must be "Long" or "Short"`,
      });
      continue;
    }

    // 4. Validate pnl
    const pnl = Number(row.pnl);
    if (!isFinite(pnl)) {
      errors.push({ rowIndex: i + 1, raw: rawStr, reason: `Invalid P&L value: "${row.pnl}"` });
      continue;
    }

    // 5. Validate balance
    const balance = Number(row.balance);
    if (!isFinite(balance)) {
      errors.push({ rowIndex: i + 1, raw: rawStr, reason: `Invalid balance value: "${row.balance}"` });
      continue;
    }

    // 6. Deduplicate: skip if exact match already in DB
    const key = makeDedupeKey(ts, symbol, dir, pnl);
    if (existingKeys.has(key)) {
      skipped++;
      continue;
    }

    // 7. Deduplicate within this batch
    existingKeys.add(key);
    toInsert.push({ timestamp: ts, symbol, direction: dir, pnl, balance });
  }

  // Insert valid rows in batches of 100
  if (toInsert.length > 0) {
    const BATCH = 100;
    for (let i = 0; i < toInsert.length; i += BATCH) {
      const batch = toInsert.slice(i, i + BATCH);
      await db.insert(tradesTable).values(
        batch.map((r) => ({
          timestamp: r.timestamp,
          symbol: r.symbol,
          direction: r.direction,
          pnl: r.pnl,
          balance: r.balance,
          tags: [],
          potentialDuplicate: false,
        }))
      );
    }
  }

  res.json({
    processed: incoming.length,
    imported: toInsert.length,
    skipped,
    errors,
  });
});

export default router;
