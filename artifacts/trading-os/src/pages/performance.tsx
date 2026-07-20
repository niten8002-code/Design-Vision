import {
  useGetDashboardStats,
  useGetTopSymbols,
  useGetMonthlyPnl,
  useListTrades,
} from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import {
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip as RechartsTooltip,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
  PieChart,
  Pie,
  BarChart,
  Bar,
} from "recharts";
import { cn } from "@/lib/utils";

const WIN = "#10b981";
const LOSS = "#f43f5e";

const fmt = (v: number, decimals = 0) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(v);

const fmtPct = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`;

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

function computeDayOfWeek(trades: { timestamp: string; pnl: number }[]) {
  const map: Record<number, { pnl: number; wins: number; total: number }> = {};
  for (let i = 0; i < 7; i++) map[i] = { pnl: 0, wins: 0, total: 0 };

  for (const t of trades) {
    const d = new Date(t.timestamp);
    // getDay() returns 0=Sun…6=Sat; remap to 0=Mon…6=Sun
    const raw = d.getDay();
    const idx = raw === 0 ? 6 : raw - 1;
    map[idx].pnl += t.pnl;
    map[idx].total++;
    if (t.pnl > 0) map[idx].wins++;
  }

  return DAYS.map((day, i) => ({
    day,
    avgPnl: map[i].total > 0 ? map[i].pnl / map[i].total : 0,
    totalPnl: map[i].pnl,
    trades: map[i].total,
    winRate: map[i].total > 0 ? (map[i].wins / map[i].total) * 100 : 0,
  }));
}

function StatCell({
  label,
  value,
  sub,
  color,
  loading,
}: {
  label: string;
  value: string;
  sub?: string;
  color?: string;
  loading?: boolean;
}) {
  return (
    <div className="flex flex-col gap-1 px-5 py-4">
      <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
        {label}
      </p>
      {loading ? (
        <Skeleton className="h-6 w-24" />
      ) : (
        <p
          className="text-xl font-semibold font-mono tabular-nums"
          style={color ? { color } : undefined}
        >
          {value}
        </p>
      )}
      {sub && !loading && (
        <p className="text-[11px] text-muted-foreground">{sub}</p>
      )}
    </div>
  );
}

const DowTooltip = ({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { payload: { avgPnl: number; trades: number; winRate: number; totalPnl: number } }[];
  label?: string;
}) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div
      className="px-3 py-2.5 text-xs shadow-xl rounded-md"
      style={{
        background: "rgba(9,9,30,0.92)",
        border: "1px solid rgba(255,255,255,0.09)",
        backdropFilter: "blur(12px)",
      }}
    >
      <p className="font-semibold text-foreground mb-1.5">{label}</p>
      <div className="space-y-0.5">
        <p className="text-muted-foreground">
          Avg P&L:{" "}
          <span className="font-mono font-semibold" style={{ color: d.avgPnl >= 0 ? WIN : LOSS }}>
            {fmt(d.avgPnl)}
          </span>
        </p>
        <p className="text-muted-foreground">
          Total:{" "}
          <span className="font-mono font-semibold" style={{ color: d.totalPnl >= 0 ? WIN : LOSS }}>
            {fmt(d.totalPnl)}
          </span>
        </p>
        <p className="text-muted-foreground">
          Trades: <span className="font-mono text-foreground">{d.trades}</span>
        </p>
        <p className="text-muted-foreground">
          Win rate: <span className="font-mono text-foreground">{d.winRate.toFixed(0)}%</span>
        </p>
      </div>
    </div>
  );
};

const PnlTooltip = ({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
}) => {
  if (!active || !payload?.length) return null;
  const val = payload[0].value;
  return (
    <div
      className="px-3 py-2 text-xs shadow-xl rounded-md"
      style={{
        background: "rgba(9,9,30,0.92)",
        border: "1px solid rgba(255,255,255,0.09)",
        backdropFilter: "blur(12px)",
      }}
    >
      <p className="text-muted-foreground mb-1">{label}</p>
      <p className="font-mono font-semibold" style={{ color: val >= 0 ? WIN : LOSS }}>
        {fmt(val)}
      </p>
    </div>
  );
};

export function Performance() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats({ period: "all" });
  const { data: topSymbols, isLoading: symbolsLoading } = useGetTopSymbols({ limit: 20 });
  const { data: monthlyPnl, isLoading: monthlyLoading } = useGetMonthlyPnl();
  const { data: tradesData, isLoading: tradesLoading } = useListTrades({ pageSize: 2000, page: 1 });

  const dayOfWeekData =
    tradesData?.trades && tradesData.trades.length > 0
      ? computeDayOfWeek(tradesData.trades)
      : DAYS.map((day) => ({ day, avgPnl: 0, totalPnl: 0, trades: 0, winRate: 0 }));

  const maxDD = stats?.maxDrawdownPct ?? 0;

  const outcomePie =
    stats
      ? [
          { name: "Wins", value: stats.totalWins, fill: WIN },
          { name: "Losses", value: stats.totalLosses, fill: LOSS },
          ...(stats.totalBreakeven > 0
            ? [{ name: "B/E", value: stats.totalBreakeven, fill: "#71717a" }]
            : []),
        ]
      : [];

  const recentMonths = monthlyPnl ? monthlyPnl.slice(-12) : [];
  const monthTick = (m: string) => {
    const [y, mo] = m.split("-");
    return new Date(Number(y), Number(mo) - 1).toLocaleDateString("en-US", { month: "short" });
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* ── Stats ribbon ──────────────────────────────────────── */}
      <div className="flex divide-x divide-white/[0.06] border-b border-white/[0.06] shrink-0">
        <StatCell label="Avg Win"       value={stats ? fmt(stats.avgWin)     : "—"} color={WIN}  loading={statsLoading} />
        <StatCell label="Avg Loss"      value={stats ? fmt(stats.avgLoss)    : "—"} color={LOSS} loading={statsLoading} />
        <StatCell label="Best Trade"    value={stats ? fmt(stats.bestTrade)  : "—"} color={WIN}  loading={statsLoading} />
        <StatCell label="Worst Trade"   value={stats ? fmt(stats.worstTrade) : "—"} color={LOSS} loading={statsLoading} />
        <StatCell label="Win Streak"    value={stats ? `${stats.longestWinStreak}W`  : "—"} sub="longest" color={WIN}  loading={statsLoading} />
        <StatCell label="Loss Streak"   value={stats ? `${stats.longestLossStreak}L` : "—"} sub="longest" color={LOSS} loading={statsLoading} />
        <StatCell label="Max Drawdown"  value={stats ? fmtPct(-maxDD) : "—"} color={LOSS} loading={statsLoading} />
        <StatCell label="Avg Trade"     value={stats ? fmt(stats.avgPnl) : "—"} color={stats ? (stats.avgPnl >= 0 ? WIN : LOSS) : undefined} loading={statsLoading} />
      </div>

      {/* ── Main content ──────────────────────────────────────── */}
      <div className="flex flex-1 min-h-0 overflow-hidden">

        {/* Left column */}
        <div className="flex flex-col flex-1 min-w-0 divide-y divide-white/[0.06]">

          {/* Day-of-week avg P&L */}
          <div className="flex flex-col flex-1 min-h-0">
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.06] shrink-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Avg P&L by Day
              </p>
              <p className="text-[10px] text-muted-foreground">
                {tradesData?.total ?? 0} trades analysed
              </p>
            </div>
            <div className="flex-1 min-h-0">
              {tradesLoading ? (
                <div className="h-full flex items-center justify-center">
                  <Skeleton className="w-4/5 h-4/5" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={dayOfWeekData}
                    margin={{ top: 20, right: 28, left: 4, bottom: 8 }}
                    barSize={28}
                  >
                    <defs>
                      <linearGradient id="winBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={WIN} stopOpacity={0.9} />
                        <stop offset="100%" stopColor={WIN} stopOpacity={0.5} />
                      </linearGradient>
                      <linearGradient id="lossBar" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={LOSS} stopOpacity={0.5} />
                        <stop offset="100%" stopColor={LOSS} stopOpacity={0.9} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(255,255,255,0.04)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="day"
                      tick={{ fill: "#636680", fontSize: 11 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) =>
                        new Intl.NumberFormat("en-US", {
                          notation: "compact",
                          style: "currency",
                          currency: "USD",
                          maximumFractionDigits: 0,
                        }).format(v)
                      }
                      tick={{ fill: "#636680", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      width={54}
                    />
                    <ReferenceLine y={0} stroke="rgba(255,255,255,0.08)" />
                    <RechartsTooltip
                      content={<DowTooltip />}
                      cursor={{ fill: "rgba(255,255,255,0.03)" }}
                    />
                    <Bar dataKey="avgPnl" radius={[3, 3, 3, 3]} isAnimationActive={false}>
                      {dayOfWeekData.map((entry, i) => (
                        <Cell
                          key={i}
                          fill={entry.avgPnl >= 0 ? "url(#winBar)" : "url(#lossBar)"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>

          {/* Monthly P&L */}
          <div className="flex flex-col shrink-0" style={{ height: 200 }}>
            <div className="flex items-center justify-between px-5 py-3 border-b border-white/[0.06] shrink-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Monthly P&amp;L
              </p>
              <p className="text-[10px] text-muted-foreground">Last 12 months</p>
            </div>
            <div className="flex-1 min-h-0">
              {monthlyLoading ? (
                <div className="h-full flex items-center justify-center">
                  <Skeleton className="w-4/5 h-3/5" />
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={recentMonths}
                    margin={{ top: 8, right: 24, left: 0, bottom: 4 }}
                    barSize={14}
                  >
                    <CartesianGrid
                      strokeDasharray="3 3"
                      stroke="rgba(255,255,255,0.04)"
                      vertical={false}
                    />
                    <XAxis
                      dataKey="month"
                      tickFormatter={monthTick}
                      tick={{ fill: "#636680", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tickFormatter={(v) =>
                        new Intl.NumberFormat("en-US", {
                          notation: "compact",
                          style: "currency",
                          currency: "USD",
                          maximumFractionDigits: 0,
                        }).format(v)
                      }
                      tick={{ fill: "#636680", fontSize: 10 }}
                      axisLine={false}
                      tickLine={false}
                      width={52}
                    />
                    <ReferenceLine y={0} stroke="rgba(255,255,255,0.08)" />
                    <RechartsTooltip
                      content={<PnlTooltip />}
                      cursor={{ fill: "rgba(255,255,255,0.03)" }}
                    />
                    <Bar dataKey="pnl" radius={[2, 2, 0, 0]} isAnimationActive={false}>
                      {recentMonths.map((entry, i) => (
                        <Cell key={i} fill={entry.pnl >= 0 ? WIN : LOSS} fillOpacity={0.8} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>

        {/* Right column: Outcome donut + Symbol table */}
        <div
          className="flex flex-col divide-y divide-white/[0.06] border-l border-white/[0.06] shrink-0 overflow-hidden"
          style={{ width: 340 }}
        >
          {/* Outcome donut */}
          <div className="flex flex-col shrink-0" style={{ height: 280 }}>
            <div className="px-5 py-3 border-b border-white/[0.06] shrink-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                Outcome Distribution
              </p>
            </div>
            {statsLoading ? (
              <div className="flex-1 flex items-center justify-center">
                <Skeleton className="w-36 h-36 rounded-full" />
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center gap-4 px-4">
                <PieChart width={160} height={160}>
                  <Pie
                    data={outcomePie}
                    cx={80}
                    cy={80}
                    innerRadius={46}
                    outerRadius={72}
                    dataKey="value"
                    strokeWidth={0}
                    isAnimationActive={false}
                  >
                    {outcomePie.map((entry, i) => (
                      <Cell key={i} fill={entry.fill} />
                    ))}
                  </Pie>
                </PieChart>
                <div className="flex gap-5 text-xs">
                  {outcomePie.map((e) => (
                    <div key={e.name} className="flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ background: e.fill }} />
                      <span className="text-muted-foreground">{e.name}</span>
                      <span className="font-mono font-semibold" style={{ color: e.fill }}>{e.value}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Symbol breakdown */}
          <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
            <div className="px-5 py-3 border-b border-white/[0.06] shrink-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-muted-foreground">
                By Symbol
              </p>
            </div>
            <div className="grid grid-cols-[1fr_40px_52px_72px] gap-2 px-4 py-2 border-b border-white/[0.04] shrink-0">
              {["Symbol", "T", "W%", "P&L"].map((h) => (
                <p key={h} className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground text-right first:text-left">
                  {h}
                </p>
              ))}
            </div>
            <div className="flex-1 overflow-y-auto divide-y divide-white/[0.04]">
              {symbolsLoading
                ? [1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="px-4 py-2.5">
                      <Skeleton className="h-5 w-full" />
                    </div>
                  ))
                : topSymbols?.map((sym, i) => (
                    <div
                      key={sym.symbol}
                      className="grid grid-cols-[1fr_40px_52px_72px] gap-2 px-4 py-2.5 items-center hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-[10px] text-muted-foreground/50 font-mono w-3 shrink-0">{i + 1}</span>
                        <span className="text-xs font-semibold font-mono truncate">{sym.symbol}</span>
                      </div>
                      <p className="text-xs font-mono text-muted-foreground text-right">{sym.trades}</p>
                      <p className={cn("text-xs font-mono text-right", sym.winRate >= 50 ? "text-emerald-400" : "text-rose-400")}>
                        {sym.winRate.toFixed(0)}%
                      </p>
                      <p className={cn("text-xs font-mono font-semibold text-right", sym.pnl >= 0 ? "text-emerald-400" : "text-rose-400")}>
                        {new Intl.NumberFormat("en-US", {
                          style: "currency", currency: "USD",
                          notation: "compact", maximumFractionDigits: 1,
                        }).format(sym.pnl)}
                      </p>
                    </div>
                  ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
