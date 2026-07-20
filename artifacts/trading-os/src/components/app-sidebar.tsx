import { Link, useLocation } from "wouter";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
} from "@/components/ui/sidebar";
import {
  LayoutDashboard,
  ArrowRightLeft,
  BarChart3,
  Settings,
  TrendingUp,
  TrendingDown,
  Upload,
} from "lucide-react";
import { useGetDashboardStats } from "@workspace/api-client-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

const NAV = [
  { label: "Dashboard", href: "/", Icon: LayoutDashboard },
  { label: "Trades", href: "/trades", Icon: ArrowRightLeft },
  { label: "Performance", href: "/performance", Icon: BarChart3 },
  { label: "Import", href: "/import", Icon: Upload },
  { label: "Settings", href: "/settings", Icon: Settings },
];

export function AppSidebar() {
  const [location] = useLocation();
  const { data: stats, isLoading } = useGetDashboardStats({ period: "all" });

  const returnPct = stats ? (stats.totalPnl / stats.startingBalance) * 100 : 0;
  const isUp = !stats || stats.totalPnl >= 0;

  const fmt = (v: number) =>
    new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
    }).format(v);

  return (
    <Sidebar className="border-r border-white/[0.06] bg-sidebar w-[220px] shrink-0 backdrop-blur-xl">
      {/* Brand */}
      <SidebarHeader className="h-[60px] flex flex-row items-center px-5 border-b border-white/[0.06] shrink-0">
        <Link href="/" className="flex items-center gap-2.5 group w-full" data-testid="nav-brand">
          <div className="w-6 h-6 rounded-[5px] flex items-center justify-center shrink-0 relative overflow-hidden"
            style={{
              background: "linear-gradient(135deg, rgba(127,109,242,0.3) 0%, rgba(127,109,242,0.12) 100%)",
              border: "1px solid rgba(127,109,242,0.35)",
            }}>
            <div className="w-2 h-2 rounded-sm"
              style={{ background: "linear-gradient(135deg, #a78bfa, #7f6df2)" }} />
          </div>
          <span
            className="font-bold tracking-widest text-[15px] transition-opacity group-hover:opacity-80"
            style={{
              background: "linear-gradient(135deg, #c4b5fd 0%, #a78bfa 50%, #7f6df2 100%)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              backgroundClip: "text",
            }}
          >
            Niten
          </span>
        </Link>
      </SidebarHeader>

      {/* Navigation */}
      <SidebarContent className="px-3 py-4">
        <nav className="space-y-0.5">
          {NAV.map(({ label, href, Icon }) => {
            const active = location === href;
            return (
              <Link
                key={href}
                href={href}
                data-testid={`nav-${label.toLowerCase()}`}
                className={cn(
                  "flex items-center gap-3 px-3 py-2.5 rounded-md text-sm transition-all relative",
                  active
                    ? "text-foreground font-medium"
                    : "text-muted-foreground hover:text-foreground"
                )}
                style={active ? {
                  background: "rgba(127,109,242,0.1)",
                  border: "1px solid rgba(127,109,242,0.18)",
                } : undefined}
              >
                {active && (
                  <div className="absolute left-0 inset-y-2 w-0.5 rounded-full"
                    style={{ background: "linear-gradient(180deg, #a78bfa, #7f6df2)" }} />
                )}
                <Icon
                  className={cn("h-4 w-4 shrink-0")}
                  style={active ? { color: "#a78bfa" } : undefined}
                />
                {label}
              </Link>
            );
          })}
        </nav>
      </SidebarContent>

      {/* Account widget */}
      <SidebarFooter className="p-3 border-t border-white/[0.06] shrink-0">
        <div
          className="rounded-lg p-4 space-y-3"
          style={{
            background: "rgba(255,255,255,0.025)",
            border: "1px solid rgba(255,255,255,0.07)",
            backdropFilter: "blur(12px)",
          }}
        >
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
              Account
            </span>
            {!isLoading && stats && (
              <span
                className={cn(
                  "flex items-center gap-0.5 text-[10px] font-bold font-mono",
                  isUp ? "text-emerald-400" : "text-rose-400"
                )}
              >
                {isUp ? (
                  <TrendingUp className="h-2.5 w-2.5" />
                ) : (
                  <TrendingDown className="h-2.5 w-2.5" />
                )}
                {returnPct >= 0 ? "+" : ""}
                {returnPct.toFixed(2)}%
              </span>
            )}
          </div>

          {/* Balance */}
          <div>
            <p className="text-[10px] text-muted-foreground mb-0.5">Balance</p>
            {isLoading || !stats ? (
              <Skeleton className="h-5 w-28" />
            ) : (
              <p
                className="text-base font-bold font-mono tabular-nums text-foreground"
                data-testid="sidebar-balance"
              >
                {fmt(stats.currentBalance)}
              </p>
            )}
          </div>

          {/* P&L */}
          <div>
            <p className="text-[10px] text-muted-foreground mb-0.5">Total P&L</p>
            {isLoading || !stats ? (
              <Skeleton className="h-4 w-20" />
            ) : (
              <p
                className={cn(
                  "text-sm font-bold font-mono tabular-nums",
                  stats.totalPnl >= 0 ? "text-emerald-400" : "text-rose-400"
                )}
                data-testid="sidebar-pnl"
              >
                {stats.totalPnl >= 0 ? "+" : ""}
                {fmt(stats.totalPnl)}
              </p>
            )}
          </div>

          {/* Win rate */}
          <div className="flex items-center justify-between pt-1 border-t border-white/[0.06]">
            <span className="text-[10px] text-muted-foreground">Win rate</span>
            {isLoading || !stats ? (
              <Skeleton className="h-3.5 w-10" />
            ) : (
              <span className="text-xs font-semibold font-mono" data-testid="sidebar-winrate">
                {stats.winRate.toFixed(1)}%
              </span>
            )}
          </div>
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
