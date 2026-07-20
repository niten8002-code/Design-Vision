import { Router, type IRouter } from "express";
import { db, tradesTable } from "@workspace/db";
import { eq, asc, desc, sql, and, gte, lte } from "drizzle-orm";
import {
  ListTradesQueryParams,
  CreateTradeBody,
  UpdateTradeBody,
  GetTradeParams,
  DeleteTradeParams,
  UpdateTradeParams,
} from "@workspace/api-zod";

const STARTING_BALANCE = 100000;

const router: IRouter = Router();

async function recalculateBalances() {
  const trades = await db
    .select()
    .from(tradesTable)
    .orderBy(asc(tradesTable.timestamp), asc(tradesTable.id));

  let running = STARTING_BALANCE;
  for (const t of trades) {
    running += t.pnl;
    await db
      .update(tradesTable)
      .set({ balance: running })
      .where(eq(tradesTable.id, t.id));
  }
}

router.get("/trades", async (req, res): Promise<void> => {
  const parsed = ListTradesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const {
    page = 1,
    pageSize = 50,
    symbol,
    direction,
    outcome,
    dateFrom,
    dateTo,
    sortBy = "timestamp",
    sortOrder = "desc",
  } = parsed.data;

  const conditions = [];
  if (symbol) conditions.push(sql`lower(${tradesTable.symbol}) like lower(${"%" + symbol + "%"})`);
  if (direction) conditions.push(eq(tradesTable.direction, direction));
  if (outcome === "win") conditions.push(sql`${tradesTable.pnl} > 0`);
  else if (outcome === "loss") conditions.push(sql`${tradesTable.pnl} < 0`);
  else if (outcome === "breakeven") conditions.push(sql`${tradesTable.pnl} = 0`);
  if (dateFrom) conditions.push(gte(tradesTable.timestamp, dateFrom));
  if (dateTo) conditions.push(lte(tradesTable.timestamp, dateTo + " 23:59:59"));

  const where = conditions.length > 0 ? and(...conditions) : undefined;

  const colMap: Record<string, typeof tradesTable.timestamp> = {
    timestamp: tradesTable.timestamp,
    symbol: tradesTable.symbol,
    pnl: tradesTable.pnl,
    balance: tradesTable.balance,
  };
  const col = colMap[sortBy] ?? tradesTable.timestamp;
  const orderFn = sortOrder === "asc" ? asc : desc;

  const [allMatching, trades] = await Promise.all([
    db.select({ id: tradesTable.id }).from(tradesTable).where(where),
    db
      .select()
      .from(tradesTable)
      .where(where)
      .orderBy(orderFn(col), asc(tradesTable.id))
      .limit(pageSize)
      .offset((page - 1) * pageSize),
  ]);

  res.json({ trades, total: allMatching.length, page, pageSize });
});

router.post("/trades", async (req, res): Promise<void> => {
  const parsed = CreateTradeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { timestamp, symbol, direction, pnl, notes, tags } = parsed.data;

  // Compute running balance at the time of this trade
  const prior = await db
    .select()
    .from(tradesTable)
    .orderBy(asc(tradesTable.timestamp), asc(tradesTable.id));

  let bal = STARTING_BALANCE;
  for (const t of prior) bal += t.pnl;
  bal += pnl;

  // Check for potential duplicate (same symbol, direction, pnl within 1 min)
  const recent = prior.filter(
    (t) =>
      t.symbol === symbol.toUpperCase() &&
      t.direction === direction &&
      t.pnl === pnl &&
      Math.abs(new Date(t.timestamp).getTime() - new Date(timestamp).getTime()) < 60000
  );

  const [inserted] = await db
    .insert(tradesTable)
    .values({
      timestamp,
      symbol: symbol.toUpperCase(),
      direction,
      pnl,
      balance: bal,
      notes: notes ?? null,
      tags: tags ?? [],
      potentialDuplicate: recent.length > 0,
    })
    .returning();

  res.status(201).json(inserted);
});

router.get("/trades/:id", async (req, res): Promise<void> => {
  const params = GetTradeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [trade] = await db
    .select()
    .from(tradesTable)
    .where(eq(tradesTable.id, params.data.id));

  if (!trade) {
    res.status(404).json({ error: "Trade not found" });
    return;
  }

  res.json(trade);
});

router.patch("/trades/:id", async (req, res): Promise<void> => {
  const params = UpdateTradeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateTradeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existing] = await db
    .select()
    .from(tradesTable)
    .where(eq(tradesTable.id, params.data.id));

  if (!existing) {
    res.status(404).json({ error: "Trade not found" });
    return;
  }

  const updateData: Record<string, unknown> = {};
  if (parsed.data.timestamp !== undefined) updateData.timestamp = parsed.data.timestamp;
  if (parsed.data.symbol !== undefined) updateData.symbol = parsed.data.symbol.toUpperCase();
  if (parsed.data.direction !== undefined) updateData.direction = parsed.data.direction;
  if (parsed.data.pnl !== undefined) updateData.pnl = parsed.data.pnl;
  if (parsed.data.notes !== undefined) updateData.notes = parsed.data.notes;
  if (parsed.data.tags !== undefined) updateData.tags = parsed.data.tags;

  await db.update(tradesTable).set(updateData).where(eq(tradesTable.id, params.data.id));

  const needsRecalc = parsed.data.pnl !== undefined || parsed.data.timestamp !== undefined;
  if (needsRecalc) await recalculateBalances();

  const [updated] = await db
    .select()
    .from(tradesTable)
    .where(eq(tradesTable.id, params.data.id));
  res.json(updated);
});

router.delete("/trades/:id", async (req, res): Promise<void> => {
  const params = DeleteTradeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [existing] = await db
    .select()
    .from(tradesTable)
    .where(eq(tradesTable.id, params.data.id));

  if (!existing) {
    res.status(404).json({ error: "Trade not found" });
    return;
  }

  await db.delete(tradesTable).where(eq(tradesTable.id, params.data.id));
  await recalculateBalances();
  res.sendStatus(204);
});

export default router;
