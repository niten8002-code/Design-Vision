import {
  useGetDashboardStats,
  useGetEquityCurve,
  useGetMonthlyPnl,
  useGetTopSymbols,
  useGetRecentTrades,
  GetDashboardStatsPeriod,
} from "@workspace/api-client-react";
import { useState } from "react";
import { motion } from "framer-motion";
import { Skeleton } from "@/components/ui/skeleton";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  ReferenceLine,
  BarChart,
  Bar,
  Cell,
} from "recharts";
import { ArrowRight } from "lucide-react";
import { Link } from "wouter";
import { cn } from "@/lib/utils";

type Period = GetDashboardStatsPeriod;

const fmt = (v: number, decimals = 2) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(v);

const fmtCompact = (v: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(v);

const WIN = "#10b981";
const LOSS = "#f43f5e";

export function Dashboard() {
  const [period, setPeriod] = useState<Period>("all");

  const { data: stats, isLoading: statsLoading } = useGetDashboardStats({ period });
  const { data: equityCurve, isLoading: curveLoading } = useGetEquityCurve({ period });
  const { data: monthlyPnl, isLoading: monthlyLoading } = useGetMonthlyPnl();
  const { data: topSymbols, isLoading: symbolsLoading } = useGetTopSymbols({ limit: 7 });
  const { data: recentTrades, isLoading: recentLoading } = useGetRecentTrades({ limit: 12 });

  const returnPct = stats ? (stats.totalPnl / stats.startingBalance) * 100 : 0;
  const isUp = !stats || stats.totalPnl >= 0;
  const lineColor = isUp ? WIN : LOSS;

  // Gradient text for the hero P&L number
  const heroTextStyle: React.CSSProperties = {
    background: isUp
      ? "linear-gradient(135deg, #10b981 0%, #34d399 50%, #6ee7b7 100%)"
      : "linear-gradient(135deg, #f43f5e 0%, #fb7185 50%, #fda4af 100%)",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
    backgroundClip: "text",
  };

  return (
    <div className="flex flex-col h-full">
      {/* ── Header ──────────────────────────────────────────────── */}
      <header className="flex items-center justify-between h-12 px-6 border-b border-border shrink-0">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-semibold tracking-tight">Overview</h1>
          {stats && (
            <span className="text-[11px] text-muted-foreground font-mono tabular-nums">
              {stats.totalTrades} trades
            </span>
          )}
        </div>

        <div className="flex items-center gap-0.5 bg-muted/30 border border-border rounded p-0.5">
          {(["7d", "30d", "90d", "all"] as Period[]).map((p) => (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              className={cn(
                "px-3 py-1 text-[11px] font-bold uppercase tracking-wider rounded transition-all duration-150",
                period === p
                  ? "bg-card text-foreground shadow-sm border border-border"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              {p}
            </button>
          ))}
        </div>
      </header>
      {/* ── Hero: split-panel ───────────────────────────────────── */}
      <div className="flex border-b border-border shrink-0" style={{ height: 360 }}>
        {/* Left panel — P&L hero */}
        <motion.div
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.25 }}
          className="w-[360px] shrink-0 border-r border-border flex flex-col justify-between px-8 pt-8 pb-7 overflow-hidden"
        >
          {/* P&L headline */}
          <div>
            <p className="text-[9px] font-bold uppercase tracking-[0.3em] text-muted-foreground mb-4">
              Total P&L · {period === "all" ? "All time" : period.toUpperCase()}
            </p>

            {statsLoading || !stats ? (
              <>
                <Skeleton className="h-[72px] w-56 mb-3" />
                <Skeleton className="h-4 w-32" />
              </>
            ) : (
              <>
                {/* Split-decimal hero: "+$4,743" large, ".90" small — fits the panel */}
                {(() => {
                  const absStr = fmt(Math.abs(stats.totalPnl)); // "$4,743.90"
                  const [whole, cents] = absStr.split(".");
                  const sign = stats.totalPnl >= 0 ? "+" : "-";
                  return (
                    <motion.div
                      key={`${period}-${stats.totalPnl}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18 }}
                      className="flex items-end leading-none gap-0.5"
                      data-testid="stat-total-pnl"
                    >
                      <span
                        className="font-mono tabular-nums font-medium"
                        style={{ ...heroTextStyle, fontSize: 58 }}
                      >
                        {sign}{whole}
                      </span>
                      <span
                        className="font-bold font-mono tabular-nums mb-1"
                        style={{ ...heroTextStyle, fontSize: 22 }}
                      >
                        .{cents}
                      </span>
                    </motion.div>
                  );
                })()}
                <p className="mt-3 text-sm font-mono">
                  <span
                    className={
                      returnPct >= 0 ? "text-emerald-400/90" : "text-rose-400/90"
                    }
                  >
                    {returnPct >= 0 ? "+" : ""}
                    {returnPct.toFixed(2)}%
                  </span>
                  <span className="text-muted-foreground ml-2 text-xs">
                    since inception
                  </span>
                </p>
              </>
            )}
          </div>

          {/* Balance + period */}
          <div className="space-y-4 pt-5 border-t border-border">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-muted-foreground mb-1">
                Balance
              </p>
              {statsLoading || !stats ? (
                <Skeleton className="h-6 w-36" />
              ) : (
                <p className="text-[17px] font-bold font-mono tabular-nums">
                  {fmt(stats.currentBalance)}
                </p>
              )}
            </div>
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-muted-foreground mb-1">
                Period
              </p>
              <p className="text-xs font-mono text-muted-foreground">
                Aug '25 – Jul '26
              </p>
            </div>
          </div>
        </motion.div>

        {/* Right panel — full-bleed equity curve */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.08 }}
          className="flex-1 overflow-hidden"
        >
          {curveLoading ? (
            <div className="w-full h-full flex items-center justify-center">
              <Skeleton className="w-full h-full rounded-none" />
            </div>
          ) : equityCurve && equityCurve.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={equityCurve}
                margin={{ top: 28, right: 0, left: -10, bottom: 0 }}
              >
                <defs>
                  <linearGradient id="heroAreaFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={lineColor} stopOpacity={0.2} />
                    <stop offset="70%" stopColor={lineColor} stopOpacity={0.05} />
                    <stop offset="100%" stopColor={lineColor} stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  strokeDasharray="4 4"
                  vertical={false}
                  stroke="hsl(var(--border))"
                  opacity={0.45}
                />
                <XAxis
                  dataKey="timestamp"
                  tickFormatter={(v) =>
                    new Date(v).toLocaleDateString("en-US", {
                      month: "short",
                      year: "2-digit",
                    })
                  }
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={10}
                  tickMargin={10}
                  minTickGap={80}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  domain={["auto", "auto"]}
                  tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
                  stroke="hsl(var(--muted-foreground))"
                  fontSize={10}
                  width={44}
                  axisLine={false}
                  tickLine={false}
                />
                <RechartsTooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload;
                    return (
                      <div className="bg-popover border border-border rounded-lg px-3 py-2.5 shadow-xl text-xs">
                        <p className="text-muted-foreground mb-1.5 font-mono">
                          {d.timestamp?.slice(0, 10)}
                        </p>
                        <p className="font-mono font-semibold">{fmt(d.balance)}</p>
                        <p
                          className={cn(
                            "font-mono text-[11px] mt-0.5",
                            d.cumulativePnl >= 0
                              ? "text-emerald-400"
                              : "text-rose-400"
                          )}
                        >
                          {d.cumulativePnl >= 0 ? "+" : ""}
                          {fmt(d.cumulativePnl)} P&L
                        </p>
                      </div>
                    );
                  }}
                />
                <ReferenceLine
                  y={100000}
                  stroke="hsl(var(--muted-foreground))"
                  strokeDasharray="4 4"
                  opacity={0.28}
                />
                <Area
                  type="monotone"
                  dataKey="balance"
                  stroke={lineColor}
                  strokeWidth={1.75}
                  fill="url(#heroAreaFill)"
                  dot={false}
                  activeDot={{ r: 3, fill: lineColor, strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="h-full flex items-center justify-center text-muted-foreground text-xs">
              No data for selected period
            </div>
          )}
        </motion.div>
      </div>
      {/* ── Stats ribbon ────────────────────────────────────────── */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.2, delay: 0.15 }}
        className="grid grid-cols-5 divide-x divide-border border-b border-border shrink-0"
      >
        {statsLoading || !stats ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="px-5 py-3.5">
              <Skeleton className="h-3 w-16 mb-2.5" />
              <Skeleton className="h-6 w-20" />
            </div>
          ))
        ) : (
          <>
            {/* Win Rate */}
            <div className="px-5 py-3.5">
              <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-muted-foreground mb-1.5">
                Win Rate
              </p>
              <p
                className="text-2xl font-bold font-mono tabular-nums leading-none"
                data-testid="stat-win-rate"
              >
                {stats.winRate.toFixed(1)}%
              </p>
              <p className="text-[10px] font-mono text-muted-foreground mt-1.5">
                <span className="text-emerald-400/80">{stats.totalWins}W</span>
                {" · "}
                <span className="text-rose-400/80">{stats.totalLosses}L</span>
                {stats.totalBreakeven > 0 && (
                  <> · {stats.totalBreakeven}BE</>
                )}
              </p>
            </div>

            {/* Profit Factor */}
            <div className="px-5 py-3.5">
              <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-muted-foreground mb-1.5">
                Profit Factor
              </p>
              <p
                className={cn(
                  "text-2xl font-bold font-mono tabular-nums leading-none",
                  stats.profitFactor >= 1 ? "text-emerald-400" : "text-rose-400"
                )}
                data-testid="stat-profit-factor"
              >
                {stats.profitFactor.toFixed(2)}
              </p>
              <p className="text-[10px] font-mono text-muted-foreground mt-1.5">
                avg win {fmt(stats.avgWin, 0)}
              </p>
            </div>

            {/* Max Drawdown */}
            <div className="px-5 py-3.5">
              <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-muted-foreground mb-1.5">
                Max Drawdown
              </p>
              <p
                className="text-2xl font-bold font-mono tabular-nums leading-none text-rose-400"
                data-testid="stat-max-dd"
              >
                {stats.maxDrawdownPct.toFixed(1)}%
              </p>
              <p className="text-[10px] font-mono text-muted-foreground mt-1.5">
                peak to trough
              </p>
            </div>

            {/* Current Streak */}
            <div className="px-5 py-3.5">
              <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-muted-foreground mb-1.5">
                Streak
              </p>
              <p
                className={cn(
                  "text-2xl font-bold font-mono tabular-nums leading-none",
                  stats.currentStreak > 0
                    ? "text-emerald-400"
                    : stats.currentStreak < 0
                    ? "text-rose-400"
                    : "text-foreground"
                )}
              >
                {stats.currentStreak > 0
                  ? `${stats.currentStreak}W`
                  : stats.currentStreak < 0
                  ? `${Math.abs(stats.currentStreak)}L`
                  : "—"}
              </p>
              <p className="text-[10px] font-mono text-muted-foreground mt-1.5">
                current
              </p>
            </div>

            {/* Total Trades */}
            <div className="px-5 py-3.5">
              <p className="text-[9px] font-bold uppercase tracking-[0.25em] text-muted-foreground mb-1.5">
                Total Trades
              </p>
              <p className="text-2xl font-bold font-mono tabular-nums leading-none">
                {stats.totalTrades}
              </p>
              <p className="text-[10px] font-mono text-muted-foreground mt-1.5">
                all time
              </p>
            </div>
          </>
        )}
      </motion.div>
      {/* ── Bottom section: 3 columns ───────────────────────────── */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.2 }}
        className="flex flex-1 min-h-0 divide-x divide-border overflow-hidden"
      >
        {/* Monthly P&L (40%) */}
        <div className="flex flex-col overflow-hidden" style={{ width: "40%" }}>
          <div className="px-6 pt-4 pb-3 border-b border-border shrink-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
              Monthly P&L
            </p>
          </div>
          <div className="flex-1 min-h-0 p-3 pb-2 bg-[#010308b0]">
            {monthlyLoading ? (
              <Skeleton className="w-full h-full rounded-none" />
            ) : monthlyPnl && monthlyPnl.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={monthlyPnl}
                  margin={{ top: 8, right: 4, left: -22, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="hsl(var(--border))"
                    opacity={0.5}
                  />
                  <XAxis
                    dataKey="month"
                    tickFormatter={(v) => v.slice(5)}
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={10}
                    tickMargin={8}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(v) =>
                      `${v >= 0 ? "+" : ""}${(v / 1000).toFixed(0)}k`
                    }
                    stroke="hsl(var(--muted-foreground))"
                    fontSize={10}
                    axisLine={false}
                    tickLine={false}
                  />
                  <RechartsTooltip
                    cursor={{ fill: "hsl(var(--muted))", opacity: 0.25 }}
                    content={({ active, payload, label }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload;
                      return (
                        <div className="bg-popover border border-border rounded-lg px-3 py-2.5 shadow-xl text-xs">
                          <p className="text-muted-foreground mb-1.5 font-mono">
                            {label}
                          </p>
                          <p
                            className={cn(
                              "font-mono font-semibold",
                              d.pnl >= 0 ? "text-emerald-400" : "text-rose-400"
                            )}
                          >
                            {d.pnl >= 0 ? "+" : ""}
                            {fmt(d.pnl, 0)}
                          </p>
                          <p className="text-muted-foreground text-[11px] mt-0.5">
                            {d.trades}T · {d.winRate.toFixed(0)}% WR
                          </p>
                        </div>
                      );
                    }}
                  />
                  <ReferenceLine y={0} stroke="hsl(var(--border))" />
                  <Bar dataKey="pnl" radius={[3, 3, 0, 0]} maxBarSize={20}>
                    {monthlyPnl.map((entry, i) => (
                      <Cell
                        key={i}
                        fill={entry.pnl >= 0 ? WIN : LOSS}
                        fillOpacity={0.85}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-muted-foreground text-xs">
                No monthly data
              </div>
            )}
          </div>
        </div>

        {/* Top Symbols (28%) */}
        <div className="flex flex-col overflow-hidden" style={{ width: "28%" }}>
          <div className="px-5 pt-4 pb-3 border-b border-border shrink-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
              Top Symbols
            </p>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-border/60 border-t-[#000000] border-r-[#000000] border-b-[#000000] border-l-[#000000]">
            {symbolsLoading ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <Skeleton key={i} className="h-9 w-full" />
                ))}
              </div>
            ) : topSymbols?.length ? (
              topSymbols.map((sym, i) => (
                <div
                  key={sym.symbol}
                  data-testid={`symbol-row-${sym.symbol}`}
                  className="flex items-center gap-3 px-5 py-2.5 hover:bg-muted/20 transition-colors"
                >
                  <span className="text-[10px] text-muted-foreground font-mono w-3 text-center shrink-0">
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold font-mono leading-tight">
                      {sym.symbol}
                    </div>
                    <div className="text-[10px] text-muted-foreground mt-0.5 font-mono">
                      {sym.trades}T · {sym.winRate.toFixed(0)}%
                    </div>
                  </div>
                  <div
                    className={cn(
                      "text-sm font-bold font-mono tabular-nums shrink-0",
                      sym.pnl >= 0 ? "text-emerald-400" : "text-rose-400"
                    )}
                  >
                    {sym.pnl >= 0 ? "+" : ""}
                    {fmtCompact(sym.pnl)}
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-muted-foreground text-xs">
                No data
              </div>
            )}
          </div>
        </div>

        {/* Recent Trades (flex-1) */}
        <div className="flex flex-col overflow-hidden flex-1">
          <div className="px-5 pt-4 pb-3 border-b border-border shrink-0 flex items-center justify-between">
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
              Recent Trades
            </p>
            <Link
              href="/trades"
              className="flex items-center gap-1 text-[10px] text-muted-foreground hover:text-foreground transition-colors font-mono group"
            >
              All trades
              <ArrowRight className="h-2.5 w-2.5 group-hover:translate-x-0.5 transition-transform" />
            </Link>
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-border/60">
            {recentLoading ? (
              <div className="p-4 space-y-3">
                {[1, 2, 3, 4, 5, 6].map((i) => (
                  <Skeleton key={i} className="h-9 w-full" />
                ))}
              </div>
            ) : recentTrades?.length ? (
              recentTrades.map((trade) => (
                <div
                  key={trade.id}
                  data-testid={`recent-trade-${trade.id}`}
                  className="flex items-center gap-3 px-5 py-2.5 hover:bg-muted/20 transition-colors"
                >
                  <span
                    className={cn(
                      "text-[9px] font-bold font-mono px-1.5 py-0.5 rounded-sm border shrink-0 w-5 text-center leading-tight",
                      trade.direction === "Long"
                        ? "text-emerald-400 border-emerald-500/30 bg-emerald-500/10"
                        : "text-rose-400 border-rose-500/30 bg-rose-500/10"
                    )}
                  >
                    {trade.direction === "Long" ? "L" : "S"}
                  </span>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold font-mono leading-tight">
                      {trade.symbol}
                    </div>
                    <div className="text-[10px] text-muted-foreground font-mono mt-0.5">
                      {trade.timestamp.slice(0, 10)}
                    </div>
                  </div>
                  <div
                    className={cn(
                      "text-sm font-bold font-mono tabular-nums shrink-0",
                      trade.pnl >= 0 ? "text-emerald-400" : "text-rose-400"
                    )}
                  >
                    {trade.pnl >= 0 ? "+" : ""}
                    {fmt(trade.pnl, 0)}
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-muted-foreground text-xs">
                No recent trades
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
