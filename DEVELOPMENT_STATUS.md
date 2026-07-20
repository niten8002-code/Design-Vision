# Development Status

Last updated: July 2026

---

## ✅ Completed Features

### Data Layer
- PostgreSQL database provisioned and connected via Drizzle ORM
- `trades` table schema with all required columns (`timestamp`, `symbol`, `direction`, `pnl`, `balance`, `notes`, `tags`, `potentialDuplicate`)
- Database-level `UNIQUE` constraint on `(timestamp, symbol, direction, pnl, balance)` for deduplication
- 810 real trades imported and verified — all metrics cross-checked against CSV source

### Import Pipeline
- Drag-and-drop or click-to-browse CSV upload on the Import page
- Client-side CSV parser (handles quoted fields, CRLF/LF line endings)
- Auto column detection via fuzzy header matching
- Per-row validation with visual preview table (valid/invalid toggle)
- Pre-import stat summary (row count, valid count, win rate, total P&L, date range)
- `POST /api/trades/import` bulk insert with `ON CONFLICT DO NOTHING`
- Full import report returned: `{ processed, imported, skipped, errors }`
- Duplicate protection: re-uploading the same CSV correctly skips all 810 existing trades
- Collapsible error list in the done stage

### Dashboard
- Period filter: 7d / 30d / 90d / All time
- Split-panel hero: large P&L number with decimal styling + full-bleed equity curve
- Equity curve as Recharts `AreaChart` (green/red based on overall P&L direction)
- Stats ribbon: Win Rate, Profit Factor, Max Drawdown, Current Streak, Total Trades
- Monthly P&L bar chart
- Top 7 Symbols by P&L with trade count and win rate
- Recent 12 trades feed
- All values linked to `startingBalance` = $100,000

### Trades Page
- Paginated table (20 per page) with Previous/Next controls
- Filters: symbol search, direction (Long/Short/All), outcome (Win/Loss/Breakeven/All)
- Real-time filter reset button
- Delete trade with confirmation dialog
- Balance recalculation after delete
- Potential duplicate indicator (amber `AlertTriangle` icon with tooltip)
- Animated row enter/exit via Framer Motion `AnimatePresence`

### Performance Page
- Stats ribbon: Avg Win, Avg Loss, Best/Worst Trade, Win/Loss Streak, Max Drawdown, Avg Trade
- Day-of-week avg P&L bar chart (computed client-side from up to 2000 trades)
- Monthly P&L bar chart (last 12 months)
- Outcome distribution donut chart (Wins / Losses / Breakeven)
- Full symbol breakdown table (all 30 symbols): trades, win rate, P&L

### API Server
- Express 5, all routes under `/api`
- Structured request/response logging via pino
- Zod validation on all inputs
- `GET /api/dashboard/stats` — 19 computed metrics
- `GET /api/dashboard/equity-curve` — period-filtered equity points
- `GET /api/dashboard/monthly-pnl` — calendar month aggregation
- `GET /api/dashboard/top-symbols` — ranked by P&L, configurable limit
- `GET /api/dashboard/recent-trades` — most recent N trades
- Full CRUD on `/api/trades`
- Balance recalculation (`recalculateBalances()`) triggered on delete and PATCH when pnl/timestamp changes

### Design System
- Dark-mode only (`.dark` forced on `<html>`)
- Obsidian palette: background `#060719`, card `#09091e`, sidebar `#050515`
- Electric violet accent: `#7f6df2`
- Fonts: Inter (UI), JetBrains Mono (all numbers)
- Win/Loss colour convention: Emerald `#10b981` / Rose `#f43f5e`
- CSS custom property design tokens in `index.css`
- Glassmorphism-style card surfaces via `rgba(255,255,255,0.022)` + `backdrop-filter: blur()`
- Framer Motion page transitions (0.18s fade + 8px Y slide)

### Settings Page
- Account section: journal name, currency, timezone
- Display section: default period, date format, show P&L in sidebar, compact numbers
- Risk section: max daily loss %, risk per trade %
- All settings persisted to `localStorage` under `"trading-os-settings"`
- Animated save confirmation

### Infrastructure
- pnpm monorepo with TypeScript project references
- OpenAPI 3.1 spec as source of truth for API contract
- Orval codegen: generated React Query hooks + Zod schemas
- Vite dev server with path-based routing under `BASE_PATH`
- Both workflows running: `api-server` (PORT env) + `trading-os` (PORT env)

---

## ✅ Partially Completed Features

### Trade Editing
- **What exists**: Edit button (`Edit2` icon) renders in each trade row's action group (visible on hover)
- **What's missing**: No edit dialog, no mutation call — button is entirely non-functional
- **Where it belongs**: `artifacts/trading-os/src/pages/trades.tsx` (around the Edit2 button render)
- **What's needed**: Modal/dialog with a form pre-filled from the trade, calling `useUpdateTrade` hook, then `queryClient.invalidateQueries()`

### Settings → API Integration
- **What exists**: All settings fields save to localStorage correctly; UI reads them back on page load
- **What's missing**: Settings are not applied to any API calls (currency, timezone, date format are stored but ignored)
- **Where it belongs**: A `useSettings()` hook that reads localStorage and is consumed by `formatters.tsx` and API call parameters
- **What's needed**: `defaultPeriod` should set the initial period state on the Dashboard; `currency` should inform number formatting; `compactNumbers` toggle should control `FormatCurrency` output; `timezone` should inform timestamp display

### Sidebar Account Widget
- **What exists**: Live balance, P&L, and win rate from `useGetDashboardStats({ period: "all" })`
- **What's missing**: The `showPnlInSidebar` setting is stored but not read — P&L always shows regardless
- **What's needed**: Read settings from localStorage in the sidebar and conditionally render the P&L row

---

## ⏳ Planned Features

### "Log Trade" Button (Manual Trade Entry)
- **What exists**: Button on the Trades page fires a placeholder toast: `toast({ title: "New Trade" ... })`
- **Why it exists**: Users need to log trades manually, not just via CSV import
- **How it should work**: Opens a modal dialog with a form for: timestamp (date/time picker), symbol, direction (Long/Short toggle), P&L. On submit, calls `useCreateTrade`. Balance is auto-computed server-side.
- **Where it belongs**: New component `artifacts/trading-os/src/components/create-trade-dialog.tsx`, wired into `trades.tsx`
- **Implementation note**: The `POST /api/trades` route is fully implemented and ready — only the UI dialog is missing

### Trading Calendar / Heatmap
- **Why it exists**: Essential for identifying day-of-month patterns, consecutive loss streaks visible at a glance
- **How it should work**: Monthly grid view where each day cell is coloured by P&L (green gradient for profit, red gradient for loss); clicking a day expands to show individual trades
- **Where it belongs**: New route `/calendar`, new page `calendar.tsx`, new nav item in sidebar
- **Data needed**: New API endpoint `GET /api/dashboard/daily-pnl` returning `{date, pnl, trades}[]` or compute client-side

### Advanced Filtering on Trades Page
- **Why it exists**: With 810+ trades, users need date range filters and multi-symbol selection
- **How it should work**: Date range picker (from/to), multi-symbol dropdown, PnL range slider
- **Where it belongs**: `trades.tsx` filter bar; the API already supports `dateFrom`, `dateTo` query params
- **What's needed**: UI controls only — the backend filter logic is complete

### Notes and Tags on Trades
- **Why it exists**: Trade journaling requires context: "entered too early", "good risk management", etc.
- **How it should work**: Tags displayed as chips in the trade row; notes shown in an expanded row or tooltip; both editable via the edit dialog
- **Where it belongs**: The DB schema already has `notes text` and `tags text[]` columns. UI needs to display and edit them.

---

## 🐞 Known Issues

### `recalculateBalances()` is O(n) and sequential
- **Location**: `artifacts/api-server/src/routes/trades/index.ts`
- **Problem**: On every delete or P&L edit, the function fetches all trades ordered by timestamp and issues N individual `UPDATE` statements sequentially. With 810 trades this takes ~1–2 seconds. At 10,000 trades it will become noticeably slow.
- **Fix**: Replace with a single SQL `UPDATE trades SET balance = subquery` using a window function, or batch updates.

### Dashboard period label is hardcoded
- **Location**: `dashboard.tsx` line ~190
- **Problem**: The "Period" stat cell shows `Aug '25 – Jul '26` as a hardcoded string, not derived from actual trade date range
- **Fix**: Use `MIN(timestamp)` and `MAX(timestamp)` from the stats response, or add date range fields to the `DashboardStats` API response

### Performance page fetches up to 2000 trades client-side for DoW chart
- **Location**: `performance.tsx`, `useListTrades({ pageSize: 2000, page: 1 })`
- **Problem**: If the trade count exceeds 2000, the day-of-week chart will be incomplete. Also transfers unnecessary data.
- **Fix**: Add `GET /api/dashboard/day-of-week` endpoint that computes the aggregation server-side

### Settings preferences not wired to display logic
- **Location**: `settings.tsx` + `formatters.tsx`
- **Problem**: Currency, timezone, date format, compact numbers, and show-P&L-in-sidebar are all saved to localStorage but none of them affect the actual UI rendering
- **Fix**: Create a `useSettings()` hook and thread it through formatters and page components

---

## 💡 Future Improvements

### Data
- Store `STARTING_BALANCE` in a settings table or env variable instead of two hardcoded constants
- Add `entryPrice`, `exitPrice`, `positionSize`, `stopLoss`, `takeProfit` columns to the trades table for position sizing analytics
- Add trade screenshots / images (object storage)

### Analytics
- Expected value (EV) per symbol and per setup
- R-multiple analysis (if entry/stop prices are captured)
- Rolling Sharpe ratio
- Weekly and yearly P&L views
- Time-in-trade analysis (if entry/exit times differ)

### UX
- Keyboard shortcut to open "Log Trade" dialog
- Bulk delete with checkbox selection
- Export filtered trades to CSV
- Search across notes and tags

### Infrastructure
- Replace in-memory analytics computation with PostgreSQL window functions and CTEs for performance
- Add integration tests for the import pipeline
- Add rate limiting on the import endpoint

---

## 📈 Performance Considerations

### Current bottlenecks

| Operation | Current approach | Cost |
|---|---|---|
| Dashboard stats | Load all trades in period → compute in JS | O(n) per request |
| Equity curve | Load all trades in period → scan in JS | O(n) per request |
| Monthly P&L | Load ALL trades → group in JS | O(N) always |
| Top symbols | Load ALL trades → group in JS | O(N) always |
| Day-of-week (Performance) | Fetch 2000 rows → compute in browser | O(min(n,2000)) client-side |
| Delete/Edit trade | Recalculate ALL balances sequentially | O(n) sequential UPDATEs |

At 810 trades, all of these are fast enough to be imperceptible. At ~10,000 trades, the monthly/symbol aggregations and `recalculateBalances()` will become the first bottlenecks.

### Recommended future optimisation order
1. Replace `recalculateBalances()` with a SQL window function UPDATE (highest impact, most urgent as trade count grows)
2. Move monthly P&L and top-symbols aggregation to SQL GROUP BY
3. Move day-of-week to a dedicated server endpoint
4. Add an index on `(timestamp)` if not already present (PostgreSQL does add an implicit index for the unique constraint, which covers timestamp-ordered queries)
