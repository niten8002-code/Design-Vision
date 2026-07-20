# Roadmap — Niten Trading OS

---

## Phase 1 — Foundation ✅ Completed

Everything required to import a trade history and view meaningful analytics.

- pnpm monorepo with TypeScript project references
- Express 5 API server with OpenAPI spec + Orval codegen pipeline
- PostgreSQL database via Drizzle ORM
- `trades` table with unique constraint for deduplication
- Full CRUD API for trades
- Five analytics endpoints (stats, equity-curve, monthly-pnl, top-symbols, recent-trades)
- CSV import pipeline (client parser + server bulk insert)
- 810 real trades imported and verified
- Dashboard page: equity curve, stats ribbon, monthly P&L, top symbols, recent trades
- Trades page: paginated table with filters, delete with confirm
- Dark-mode design system (obsidian + electric violet)
- Import page: drag-drop, preview, report
- Settings page: localStorage preferences

---

## Phase 2 — Complete the Core UX

Close the gaps in already-built features. No new pages required.

### Manual Trade Entry ("Log Trade" dialog)
**Why**: The `POST /api/trades` API is complete but the UI entry point is a placeholder toast. Users cannot log new trades without reimporting their full CSV.

**How it should work**:
1. Clicking "Log Trade" opens a modal `Dialog` (shadcn component already available)
2. Form fields: Date/time picker for timestamp, text input for symbol, Long/Short toggle for direction, numeric input for P&L, optional notes textarea
3. On submit, calls `useCreateTrade` — server auto-computes the running balance
4. On success, invalidates `["/api/trades"]` and `["/api/dashboard/stats"]` query keys
5. Symbol input should autocomplete from previously used symbols (fetch from `GET /api/dashboard/top-symbols?limit=100`)

**Where it belongs**: `artifacts/trading-os/src/components/create-trade-dialog.tsx` (new file), wired into `trades.tsx` where the Log Trade button is.

**Implementation suggestion**: Use shadcn `Dialog` + `react-hook-form` or controlled state. The server already validates everything — keep the client form simple.

### Trade Edit Dialog
**Why**: The edit button renders in each trade row but does nothing.

**How it should work**: Same dialog structure as Log Trade, but pre-filled with the existing trade's values. On submit, calls `useUpdateTrade({ id })`. Balance recalculation happens automatically server-side.

**Where it belongs**: Can reuse the same `CreateTradeDialog` component with an optional `trade` prop that puts it in edit mode.

### Wire Settings to UI
**Why**: The Settings page stores preferences but nothing reads them back.

**How it should work**:
- Create `artifacts/trading-os/src/hooks/use-settings.ts` that reads `localStorage` and returns typed settings
- `defaultPeriod` → initial `useState` on the Dashboard (currently hardcoded `"all"`)
- `compactNumbers` → `FormatCurrency` uses compact notation (`$4.7K`) when true
- `showPnlInSidebar` → sidebar conditionally renders the P&L row
- `currency` → number formatters use the selected currency code
- `timezone` → trade timestamps displayed in the selected timezone

**Where it belongs**: New `use-settings.ts` hook consumed by `dashboard.tsx`, `app-sidebar.tsx`, `formatters.tsx`.

---

## Phase 3 — Expanded Analytics

New pages and API endpoints that turn the journal into a coaching tool.

### Trading Calendar / Heatmap
**Why**: The most intuitive way to spot daily patterns and consecutive loss streaks.

**How it should work**:
- New route `/calendar`, new nav item (Calendar icon)
- Month grid where each day cell is coloured by P&L intensity (green/red gradient scale)
- Days with no trades shown as neutral
- Clicking a day expands a panel listing all trades for that day
- Month/year navigation

**API needed**: `GET /api/dashboard/daily-pnl` returning `{ date: string, pnl: number, trades: number }[]`

**Implementation suggestion**: Build the calendar grid with CSS grid (7 columns). Use a colour scale function that clamps P&L to the 5th–95th percentile range to avoid extreme outliers washing out the colour gradient.

### Advanced Filters on Trades Page
**Why**: 810 trades spanning 11 months and 30 symbols need filtering by date range and multiple symbols at once.

**How it should work**:
- Replace the current text-based symbol filter with a multi-select dropdown populated from `GET /api/dashboard/top-symbols?limit=50`
- Add date range picker (from / to) — the backend already accepts `dateFrom` and `dateTo`
- Add PnL range slider (min / max)
- "Active filters" pill strip showing applied filters with individual remove buttons

**Where it belongs**: `trades.tsx` filter bar. No backend changes needed.

### Symbol Deep-Dive Page
**Why**: Users want to drill into a single symbol to see its full history, win/loss distribution, and P&L curve.

**How it should work**:
- Route: `/symbols/:symbol`
- Equity curve just for that symbol
- Win/loss/breakeven breakdown donut
- All trades for that symbol in a table
- Best/worst trade, average P&L

**API needed**: The existing `GET /api/trades?symbol=XAU` already returns filtered trades. A dedicated `GET /api/dashboard/symbol-stats/:symbol` would be cleaner.

**Where it belongs**: New page `artifacts/trading-os/src/pages/symbol.tsx`, accessible by clicking a symbol in the Top Symbols list or the Performance symbol table.

---

## Phase 4 — Premium UI

Apply the designed visual language fully. Only begin this phase after Phase 2 and Phase 3 data integrity is locked.

**Prerequisites**: All analytics are correctly computing from real data. The design system tokens are already defined.

### Glassmorphism Cards
**Why**: The current card surfaces use `rgba(255,255,255,0.022)` flat fill. The target look is layered glass with depth.

**How**: Add `backdrop-filter: blur(20px)` + subtle inner highlight on the top edge (`box-shadow: inset 0 1px 0 rgba(255,255,255,0.06)`) to key cards. This requires switching from Tailwind background utilities to inline styles for the glass effect, as Tailwind's `backdrop-blur` classes work correctly but the inner highlight needs custom CSS.

### Framer Motion Micro-Animations
**How**:
- Stat cards: count-up animation when data loads (use `framer-motion`'s `useSpring` or a custom counter)
- Recharts bars: already animated by default; consider disabling and replacing with a staggered reveal
- Page transitions: already implemented (fade + Y slide) — extend to stat ribbons with staggered children

### Violet Gradient Accents
**How**:
- Primary button: gradient `#7f6df2 → #6c5ce7` (already on Import button; apply globally to all primary actions)
- Chart area fills: use violet for the equity curve fill gradient when P&L is positive (currently uses emerald — keeping green for P&L is probably correct, but the violet can be used for neutral charts)

### Typography Refinements
**How**:
- Hero numbers: the split-decimal treatment (whole number large, cents small) is already implemented on the Dashboard P&L hero — apply the same pattern to the sidebar balance and Performance stat cells
- Section labels: `text-[9px] font-bold uppercase tracking-[0.3em]` already used on Dashboard — ensure consistent use across all pages

---

## Phase 5 — AI Insights

Use an LLM to surface pattern recognition that charts alone cannot show.

**Prerequisites**: Phase 4 complete; Replit AI integration configured.

### Trade Commentary
**Why**: After 810 trades, patterns are invisible to the naked eye. An LLM can describe them in plain English.

**How it should work**:
1. New "Insights" section on the Performance page or a dedicated `/insights` route
2. Button "Generate Insights" → `POST /api/insights/generate`
3. Server loads last N trades + aggregate stats, builds a structured prompt, calls LLM
4. Returns: "Your best day is Wednesday (+$X avg P&L). You consistently lose on Fridays. Your worst symbol is OIL (-$13,594). Long trades outperform short trades by 2:1."

**API to use**: Replit AI Integrations (Anthropic or OpenAI) — see `.local/skills/ai-integrations-anthropic/SKILL.md`

**Implementation note**: Cache the insight to avoid regenerating on every page view. Invalidate when new trades are imported.

### Setup Recognition
**Why**: The user likely has recurring trade setups. An LLM can cluster trades by pattern even without explicit tagging.

**How**: Send trade metadata (symbol, time of day, direction, outcome) to an LLM and ask it to identify recurring patterns.

**Note**: This becomes much more powerful once notes/tags are captured (Phase 2). Without context, the LLM can only work with symbol + time + direction.

---

## Phase 6 — Future Expansion

Longer-term capabilities that require architectural additions.

### Multi-Account Support
Add an `accounts` table. Scope all trades and settings to an account ID. The sidebar account widget becomes an account switcher.

### Authentication
Currently zero auth. If the app moves beyond a single-user personal tool, add Replit Auth (see `.local/skills/replit-auth/SKILL.md`) or Clerk (`.local/skills/clerk-auth/SKILL.md`).

### Real-Time Trade Sync
Connect to a broker API (Interactive Brokers, Alpaca) to automatically pull closed positions as trades, eliminating the need for CSV import.

### Mobile Companion
Expo app (see `.local/skills/expo/SKILL.md`) for logging trades from a phone and viewing key stats. The API is already REST — the mobile app would consume the same endpoints.

### Alerts and Thresholds
The Settings page already captures `maxDailyLossPct` and `riskPerTradePct`. A future enhancement: monitor daily P&L against the threshold and surface a warning banner or push notification when the limit is approached.
