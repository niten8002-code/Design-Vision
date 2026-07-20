# Project Overview — Niten Trading OS

A personal trading journal and analytics platform. The user imports their trade history from a CSV, and the application displays a full suite of performance analytics powered exclusively by that real data. No mock data, no placeholder charts.

---

## Folder Structure

```
workspace/                          # pnpm monorepo root
├── artifacts/
│   ├── trading-os/                 # React + Vite frontend
│   │   └── src/
│   │       ├── App.tsx             # Root: providers, router
│   │       ├── index.css           # Design tokens + Tailwind config
│   │       ├── main.tsx            # Entry point
│   │       ├── components/
│   │       │   ├── app-sidebar.tsx # Nav sidebar with live account widget
│   │       │   ├── layout.tsx      # Shell: sidebar + page outlet
│   │       │   ├── formatters.tsx  # FormatCurrency, FormatPercent, FormatNumber
│   │       │   └── ui/             # shadcn-style component library
│   │       ├── pages/
│   │       │   ├── dashboard.tsx   # Main overview: equity curve + stats
│   │       │   ├── trades.tsx      # Paginated trade table with filters
│   │       │   ├── performance.tsx # Deep analytics: DoW, monthly, donut, symbols
│   │       │   ├── import.tsx      # CSV drag-drop import flow
│   │       │   ├── settings.tsx    # localStorage preferences
│   │       │   └── not-found.tsx   # 404 page
│   │       ├── hooks/              # use-toast, use-mobile
│   │       └── lib/utils.ts        # cn() utility
│   │
│   └── api-server/                 # Express 5 REST API
│       └── src/
│           ├── index.ts            # Reads PORT env, starts server
│           ├── app.ts              # Express app: cors, pino, JSON, /api mount
│           ├── lib/logger.ts       # Pino logger
│           └── routes/
│               ├── index.ts        # Router composition (order matters)
│               ├── health.ts       # GET /healthz
│               ├── trades/         # CRUD for trade records
│               │   └── index.ts
│               ├── import/         # Bulk CSV import endpoint
│               │   └── index.ts
│               └── dashboard/      # Analytics endpoints
│                   └── index.ts
│
├── lib/
│   ├── db/                         # Drizzle ORM + schema
│   │   └── src/
│   │       ├── index.ts            # Re-exports db client + tables
│   │       └── schema/
│   │           ├── index.ts
│   │           └── trades.ts       # trades table definition + unique constraint
│   │
│   ├── api-spec/                   # Source of truth for the API contract
│   │   ├── openapi.yaml            # OpenAPI 3.1 spec (hand-authored)
│   │   └── orval.config.ts         # Codegen config → lib/api-client-react + lib/api-zod
│   │
│   ├── api-client-react/           # Generated: React Query hooks (Orval output)
│   │   └── src/
│   │       ├── index.ts            # Re-exports all generated hooks
│   │       ├── custom-fetch.ts     # Fetch wrapper with base URL logic
│   │       └── generated/
│   │           ├── api.ts          # All React Query hooks
│   │           └── api.schemas.ts  # TypeScript types
│   │
│   └── api-zod/                    # Generated: Zod schemas for server-side validation
│       └── src/
│           ├── index.ts            # Re-exports all Zod schemas + query param validators
│           └── generated/
│               ├── api.ts          # Request/response schemas
│               └── types/          # Individual type schemas
│
├── scripts/                        # Utility scripts (hello.ts placeholder)
├── package.json                    # Workspace root scripts (build, typecheck)
├── pnpm-workspace.yaml             # Package catalog, security settings
└── tsconfig.base.json              # Shared TypeScript config
```

---

## Technology Stack

| Layer | Technology | Version |
|---|---|---|
| Runtime | Node.js | 24 |
| Language | TypeScript | 5.9 |
| Package manager | pnpm workspaces | — |
| Frontend framework | React | 19.1.0 |
| Frontend build | Vite | 7 |
| Styling | Tailwind CSS v4 | 4.1 |
| Routing (frontend) | Wouter | 3.3 |
| Data fetching | TanStack Query | 5 |
| Animations | Framer Motion | 12 |
| Charts | Recharts | — |
| Icons | Lucide React | 0.545 |
| Backend framework | Express | 5 |
| ORM | Drizzle ORM | 0.45 |
| Database | PostgreSQL | — |
| Validation | Zod v4 + drizzle-zod | — |
| API codegen | Orval | — |
| Backend build | esbuild | 0.27.3 |
| HTTP logging | pino / pino-http | — |

---

## Frontend Architecture

### Entry point
`main.tsx` → `App.tsx`

### Provider tree
```
QueryClientProvider          (TanStack Query — global cache)
  TooltipProvider
    SidebarProvider          (shadcn sidebar state)
      WouterRouter           (base = import.meta.env.BASE_URL stripped of trailing slash)
        Layout               (AppSidebar + SidebarInset + framer-motion wrapper)
          Switch / Route     (page routing)
        Toaster              (toast notifications)
```

### Pages
| Route | Component | Data hooks used |
|---|---|---|
| `/` | Dashboard | useGetDashboardStats, useGetEquityCurve, useGetMonthlyPnl, useGetTopSymbols, useGetRecentTrades |
| `/trades` | Trades | useListTrades, useDeleteTrade |
| `/performance` | Performance | useGetDashboardStats, useGetTopSymbols, useGetMonthlyPnl, useListTrades (pageSize: 2000) |
| `/import` | Import | useImportTrades |
| `/settings` | Settings | localStorage only — no API calls |

### State management
- **Server state**: TanStack Query. All data lives in the query cache; mutations call `queryClient.invalidateQueries()` to refresh.
- **UI state**: React `useState` per page (filters, pagination, modal flags).
- **Persistent preferences**: `localStorage` under key `"trading-os-settings"`. No API persistence for settings.
- **No global store**: No Redux, Zustand, or Context-based global state.

### Routing structure
Wouter `Router` with `base={import.meta.env.BASE_URL.replace(/\/$/, '')}`.  
The base path is injected by Vite from the `BASE_PATH` environment variable (managed by Replit's artifact system).

```
/           → Dashboard
/trades     → Trade table
/performance → Analytics deep-dive
/import     → CSV import flow
/settings   → Preferences
*           → Not Found
```

### Component conventions
- Named exports for all pages and components (not default exports except `App`)
- Tailwind for layout/spacing; CSS variables for all colours via `index.css`
- `cn()` from `lib/utils.ts` for conditional class merging
- JetBrains Mono for all financial numbers (`font-mono tabular-nums`)
- `Skeleton` component used for all loading states — never blank placeholders
- Emerald (`#10b981`) for positive P&L; Rose (`#f43f5e`) for negative P&L — enforced everywhere

---

## Backend Architecture

### Entry point
`index.ts` reads `PORT` env → starts Express server.

### Middleware (in order)
1. `pino-http` — structured request/response logging
2. `cors()` — allows all origins (dev-only setup; no auth)
3. `express.json()` — parses JSON request bodies
4. `express.urlencoded()` — parses URL-encoded bodies
5. All routes mounted at `/api`

### Route composition (`routes/index.ts`)
```
/api
  GET  /healthz                  → health.ts
  POST /trades/import            → import/index.ts   ← MUST be before trades
  GET  /trades                   → trades/index.ts
  POST /trades                   → trades/index.ts
  GET  /trades/:id               → trades/index.ts
  PATCH /trades/:id              → trades/index.ts
  DELETE /trades/:id             → trades/index.ts
  GET  /dashboard/stats          → dashboard/index.ts
  GET  /dashboard/equity-curve   → dashboard/index.ts
  GET  /dashboard/monthly-pnl    → dashboard/index.ts
  GET  /dashboard/top-symbols    → dashboard/index.ts
  GET  /dashboard/recent-trades  → dashboard/index.ts
```

**Critical ordering**: `importRouter` is mounted before `tradesRouter`. This ensures `POST /api/trades/import` is matched by the import handler before Express reaches the `GET /api/trades/:id` wildcard. Reversing this breaks the import endpoint.

### Validation strategy
- All query params validated by Zod schemas from `@workspace/api-zod`
- All request bodies validated by Zod schemas from `@workspace/api-zod`
- Type narrowing with `.safeParse()` — errors return `400` with `{ error: string }`

---

## Database Schema

**Table: `trades`**

| Column | Type | Constraints | Notes |
|---|---|---|---|
| `id` | `serial` | PRIMARY KEY | Auto-increment |
| `timestamp` | `text` | NOT NULL | Stored as `"YYYY-MM-DD HH:MM:SS"` — deliberately text, not timestamptz |
| `symbol` | `text` | NOT NULL | Always uppercased on insert |
| `direction` | `text` | NOT NULL | `"Long"` or `"Short"` |
| `pnl` | `double precision` | NOT NULL | Realized P&L for this trade |
| `balance` | `double precision` | NOT NULL | Running account balance after this trade |
| `notes` | `text` | nullable | Optional trade notes |
| `tags` | `text[]` | NOT NULL, default `[]` | Array of tag strings |
| `potentialDuplicate` | `boolean` | NOT NULL, default `false` | Flagged by manual trade creation heuristic |
| `createdAt` | `timestamptz` | NOT NULL, default now | Record creation time |
| `updatedAt` | `timestamptz` | NOT NULL, default now | Auto-updated on change |

**Unique constraint: `trades_dedup_unique`**  
On `(timestamp, symbol, direction, pnl, balance)`.  
This is the deduplication mechanism for bulk imports. The import route uses `INSERT ... ON CONFLICT DO NOTHING` — PostgreSQL enforces correctness at the DB level, avoiding float-to-string comparison bugs in application code.

**Why text timestamp?**  
Trades come from CSVs with varying formats. Storing as normalized `"YYYY-MM-DD HH:MM:SS"` text avoids timezone coercion bugs. Lexicographic sorting on this format works correctly for chronological ordering.

**Schema file**: `lib/db/src/schema/trades.ts`  
**Push command**: `pnpm --filter @workspace/db run push`

---

## API Endpoints

### Trades

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/trades` | Paginated list with filters: `symbol`, `direction`, `outcome`, `dateFrom`, `dateTo`, `page`, `pageSize`, `sortBy`, `sortOrder` |
| `POST` | `/api/trades` | Create single trade; auto-computes running balance; flags potential duplicates |
| `GET` | `/api/trades/:id` | Get single trade by ID |
| `PATCH` | `/api/trades/:id` | Update trade; triggers `recalculateBalances()` if `pnl` or `timestamp` changed |
| `DELETE` | `/api/trades/:id` | Delete trade; triggers `recalculateBalances()` |
| `POST` | `/api/trades/import` | Bulk import from parsed CSV rows; uses `ON CONFLICT DO NOTHING` |

### Dashboard

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/dashboard/stats` | Full stats: winRate, profitFactor, maxDrawdown, streaks, etc. Supports `period=7d\|30d\|90d\|all` |
| `GET` | `/api/dashboard/equity-curve` | Array of `{timestamp, balance, cumulativePnl, tradeIndex}` points. Supports `period` filter |
| `GET` | `/api/dashboard/monthly-pnl` | `{month, pnl, trades, wins, losses, winRate}` per calendar month |
| `GET` | `/api/dashboard/top-symbols` | Symbols ranked by total P&L. `limit` query param |
| `GET` | `/api/dashboard/recent-trades` | Most recent N trades. `limit` query param |

### Utilities

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/healthz` | `{ status: "ok" }` |

---

## Authentication

**None.** The application has no login, session, or access control. It is designed as a single-user personal tool.

---

## Charts and Analytics Implementation

All analytics are computed server-side in JavaScript (in-memory) on every request — no pre-aggregation or materialized views.

### Dashboard stats (`/api/dashboard/stats`)
Loads all trades in the requested period, then computes:
- Win rate, profit factor, avg win/loss/pnl
- Best/worst trade
- Max drawdown (peak-to-trough scan over running balance starting from `$100,000`)
- Current streak + longest win/loss streaks (sequential scan)

### Equity curve (`/api/dashboard/equity-curve`)
Sequential scan of trades ordered by `timestamp ASC, id ASC`. Starts at `$100,000`, adds each trade's P&L to build `{timestamp, balance, cumulativePnl}` per point.

### Monthly P&L (`/api/dashboard/monthly-pnl`)
Groups all trades by `timestamp.slice(0, 7)` (YYYY-MM). Computes PnL, trade count, win rate per month.

### Top symbols (`/api/dashboard/top-symbols`)
Loads all trades, groups by symbol, sorts by total P&L descending.

### Day-of-week analysis (Performance page — **client-side**)
The Performance page fetches `pageSize: 2000` trades and computes day-of-week breakdown in the `computeDayOfWeek()` function in `performance.tsx`. Remaps Sunday=0 → index 6 so Mon=0…Sun=6.

### Charts used
| Chart | Library | Where |
|---|---|---|
| Equity curve | Recharts `AreaChart` | Dashboard hero |
| Monthly P&L | Recharts `BarChart` | Dashboard + Performance |
| Day-of-week avg P&L | Recharts `BarChart` | Performance |
| Outcome distribution | Recharts `PieChart` (donut) | Performance |
| Symbol table | Plain HTML | Dashboard + Performance |

---

## Import Pipeline

### Client-side (import.tsx)
1. **File drop / browse** — accepts `.csv` or `text/csv`
2. **`parseCSV(text)`** — hand-rolled parser supporting quoted fields and `\r\n`/`\n` line endings
3. **`detectColumns(headers)`** — fuzzy column detection (looks for "time"/"date", "symbol"/"ticker", "direction"/"side", "pl"/"p&l", "balance"/"equity")
4. **`parseRows(rows, colMap)`** — validates each row: non-empty timestamp, non-empty symbol, direction must be exactly "Long"/"Short", finite pnl and balance
5. **Preview stage** — shows first 20 rows; toggle valid/invalid view; stat summary
6. **`handleImport()`** — sends `{ trades: validRow[] }` to `POST /api/trades/import` via `useImportTrades` hook
7. **Done stage** — shows import report with counts and collapsible error list

### Server-side (import/index.ts)
1. **Zod validation** of request body (`ImportTradesBody` schema)
2. **Per-row validation**: timestamp normalization, symbol trim+uppercase, direction check, pnl/balance finiteness
3. **Timestamp normalization** (`normalizeTimestamp()`): handles ISO-like, US date formats (`M/D/YYYY H:MM`), date-only, and native `Date` parse as fallback
4. **Batch insert** in groups of 100: `db.insert(tradesTable).values(batch).onConflictDoNothing()`
5. Returns `{ processed, imported, skipped, errors }`

### Duplicate protection
Database-level `UNIQUE` constraint on `(timestamp, symbol, direction, pnl, balance)`. The application uses `INSERT ... ON CONFLICT DO NOTHING`. Two trades with the same timestamp/symbol/direction/pnl but **different** running balances are correctly treated as distinct (they are genuinely separate trades).

---

## Design System

See `DESIGN_SYSTEM.md` for the complete token reference.

**Summary:**
- Dark-mode only, enforced by adding `.dark` to `<html>` in `App.tsx`
- Background: deep obsidian `#060719` (HSL 236 42% 5%)
- Accent: electric violet `#7f6df2` (HSL 252 88% 67%)
- Fonts: Inter (UI), JetBrains Mono (all numbers)
- Elevation via `rgba(255,255,255,0.04/0.08)` overlays — no shadows for glass surfaces

---

## The `STARTING_BALANCE` Constant

`$100,000` is hardcoded in **two** places:
1. `artifacts/api-server/src/routes/trades/index.ts` — used in `recalculateBalances()` and `POST /trades` balance computation
2. `artifacts/api-server/src/routes/dashboard/index.ts` — used in stats and equity curve calculations

If a user needs a different starting balance, both files must be updated. A future improvement is to make this configurable (stored in a settings table or env var).

---

## API Codegen Workflow

The API contract is defined in **`lib/api-spec/openapi.yaml`** (hand-authored OpenAPI 3.1). From it, Orval generates two packages:

- **`lib/api-client-react`** — React Query hooks (`useListTrades`, `useGetDashboardStats`, etc.)
- **`lib/api-zod`** — Zod schemas for server-side request/response validation

**To regenerate after changing the spec:**
```bash
pnpm --filter @workspace/api-spec run codegen
```

**Never edit generated files directly.** Edit the OpenAPI spec, regenerate, then update server route handlers to match.
