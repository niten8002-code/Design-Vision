import { Router, type IRouter } from "express";
import { db, tradesTable } from "@workspace/db";
import { asc, sql } from "drizzle-orm";
import {
  GetDashboardStatsQueryParams,
  GetEquityCurveQueryParams,
  GetTopSymbolsQueryParams,
  GetRecentTradesQueryParams,
} from "@workspace/api-zod";

const STARTING_BALANCE = 100000;

const router: IRouter = Router();

function getPeriodCutoff(period: string | undefined): string | null {
  if (!period || period === "all") return null;
  const daysMap: Record<string, number> = { "7d": 7, "30d": 30, "90d": 90 };
  const days = daysMap[period];
  if (!days) return null;
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().slice(0, 10) + " 00:00:00";
}

router.get("/dashboard/stats", async (req, res): Promise<void> => {
  const params = GetDashboardStatsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const cutoff = getPeriodCutoff(params.data.period);
  const trades = await db
    .select()
    .from(tradesTable)
    .where(cutoff ? sql`${tradesTable.timestamp} >= ${cutoff}` : undefined)
    .orderBy(asc(tradesTable.timestamp), asc(tradesTable.id));

  if (trades.length === 0) {
    res.json({
      totalTrades: 0,
      winRate: 0,
      profitFactor: 0,
      totalPnl: 0,
      currentBalance: STARTING_BALANCE,
      startingBalance: STARTING_BALANCE,
      avgWin: 0,
      avgLoss: 0,
      avgPnl: 0,
      bestTrade: 0,
      worstTrade: 0,
      maxDrawdownPct: 0,
      currentStreak: 0,
      longestWinStreak: 0,
      longestLossStreak: 0,
      totalWins: 0,
      totalLosses: 0,
      totalBreakeven: 0,
    });
    return;
  }

  const wins = trades.filter((t) => t.pnl > 0);
  const losses = trades.filter((t) => t.pnl < 0);
  const breakeven = trades.filter((t) => t.pnl === 0);
  const totalPnl = trades.reduce((sum, t) => sum + t.pnl, 0);
  const grossProfit = wins.reduce((sum, t) => sum + t.pnl, 0);
  const grossLoss = Math.abs(losses.reduce((sum, t) => sum + t.pnl, 0));
  const profitFactor =
    grossLoss === 0 ? (grossProfit > 0 ? 999 : 0) : grossProfit / grossLoss;

  // Max drawdown
  let peak = STARTING_BALANCE;
  let maxDD = 0;
  let runningBal = STARTING_BALANCE;
  for (const t of trades) {
    runningBal += t.pnl;
    if (runningBal > peak) peak = runningBal;
    const dd = ((peak - runningBal) / peak) * 100;
    if (dd > maxDD) maxDD = dd;
  }

  // Streaks
  let longestWin = 0;
  let longestLoss = 0;
  let streak = 0;
  let streakType: "win" | "loss" | null = null;
  for (const t of trades) {
    const outcome = t.pnl > 0 ? "win" : t.pnl < 0 ? "loss" : null;
    if (outcome === null) continue;
    if (outcome === streakType) {
      streak++;
    } else {
      streakType = outcome;
      streak = 1;
    }
    if (outcome === "win") longestWin = Math.max(longestWin, streak);
    else longestLoss = Math.max(longestLoss, streak);
  }

  // Current streak
  let curStreak = 0;
  let curType: "win" | "loss" | null = null;
  for (let i = trades.length - 1; i >= 0; i--) {
    const outcome = trades[i].pnl > 0 ? "win" : trades[i].pnl < 0 ? "loss" : null;
    if (outcome === null) continue;
    if (curType === null) {
      curType = outcome;
      curStreak = 1;
    } else if (outcome === curType) {
      curStreak++;
    } else {
      break;
    }
  }
  const currentStreak =
    curType === "win" ? curStreak : curType === "loss" ? -curStreak : 0;

  res.json({
    totalTrades: trades.length,
    winRate: (wins.length / trades.length) * 100,
    profitFactor,
    totalPnl,
    currentBalance: STARTING_BALANCE + totalPnl,
    startingBalance: STARTING_BALANCE,
    avgWin: wins.length ? grossProfit / wins.length : 0,
    avgLoss: losses.length ? grossLoss / losses.length : 0,
    avgPnl: totalPnl / trades.length,
    bestTrade: Math.max(...trades.map((t) => t.pnl)),
    worstTrade: Math.min(...trades.map((t) => t.pnl)),
    maxDrawdownPct: maxDD,
    currentStreak,
    longestWinStreak: longestWin,
    longestLossStreak: longestLoss,
    totalWins: wins.length,
    totalLosses: losses.length,
    totalBreakeven: breakeven.length,
  });
});

router.get("/dashboard/equity-curve", async (req, res): Promise<void> => {
  const params = GetEquityCurveQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const cutoff = getPeriodCutoff(params.data.period);
  const trades = await db
    .select()
    .from(tradesTable)
    .where(cutoff ? sql`${tradesTable.timestamp} >= ${cutoff}` : undefined)
    .orderBy(asc(tradesTable.timestamp), asc(tradesTable.id));

  let cumPnl = 0;
  const points = trades.map((t, i) => {
    cumPnl += t.pnl;
    return {
      timestamp: t.timestamp,
      balance: STARTING_BALANCE + cumPnl,
      cumulativePnl: cumPnl,
      tradeIndex: i + 1,
    };
  });

  res.json(points);
});

router.get("/dashboard/monthly-pnl", async (req, res): Promise<void> => {
  const trades = await db
    .select()
    .from(tradesTable)
    .orderBy(asc(tradesTable.timestamp));

  const monthMap = new Map<
    string,
    { pnl: number; trades: number; wins: number; losses: number }
  >();

  for (const t of trades) {
    const month = t.timestamp.slice(0, 7); // "YYYY-MM"
    if (!monthMap.has(month)) {
      monthMap.set(month, { pnl: 0, trades: 0, wins: 0, losses: 0 });
    }
    const m = monthMap.get(month)!;
    m.pnl += t.pnl;
    m.trades++;
    if (t.pnl > 0) m.wins++;
    else if (t.pnl < 0) m.losses++;
  }

  const result = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, d]) => ({
      month,
      pnl: d.pnl,
      trades: d.trades,
      wins: d.wins,
      losses: d.losses,
      winRate: d.trades > 0 ? (d.wins / d.trades) * 100 : 0,
    }));

  res.json(result);
});

router.get("/dashboard/top-symbols", async (req, res): Promise<void> => {
  const params = GetTopSymbolsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const limit = params.data.limit ?? 5;
  const trades = await db.select().from(tradesTable);

  const symMap = new Map<
    string,
    { pnl: number; trades: number; wins: number; losses: number; best: number; worst: number }
  >();

  for (const t of trades) {
    if (!symMap.has(t.symbol)) {
      symMap.set(t.symbol, {
        pnl: 0,
        trades: 0,
        wins: 0,
        losses: 0,
        best: -Infinity,
        worst: Infinity,
      });
    }
    const s = symMap.get(t.symbol)!;
    s.pnl += t.pnl;
    s.trades++;
    if (t.pnl > 0) s.wins++;
    else if (t.pnl < 0) s.losses++;
    if (t.pnl > s.best) s.best = t.pnl;
    if (t.pnl < s.worst) s.worst = t.pnl;
  }

  const result = Array.from(symMap.entries())
    .map(([symbol, d]) => ({
      symbol,
      pnl: d.pnl,
      trades: d.trades,
      wins: d.wins,
      losses: d.losses,
      winRate: d.trades > 0 ? (d.wins / d.trades) * 100 : 0,
      avgPnl: d.pnl / d.trades,
      bestTrade: d.best === -Infinity ? 0 : d.best,
      worstTrade: d.worst === Infinity ? 0 : d.worst,
    }))
    .sort((a, b) => b.pnl - a.pnl)
    .slice(0, limit);

  res.json(result);
});

router.get("/dashboard/recent-trades", async (req, res): Promise<void> => {
  const params = GetRecentTradesQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const limit = params.data.limit ?? 10;
  const trades = await db
    .select({
      id: tradesTable.id,
      timestamp: tradesTable.timestamp,
      symbol: tradesTable.symbol,
      direction: tradesTable.direction,
      pnl: tradesTable.pnl,
    })
    .from(tradesTable)
    .orderBy(sql`${tradesTable.timestamp} desc`, sql`${tradesTable.id} desc`)
    .limit(limit);

  res.json(trades);
});

export default router;
