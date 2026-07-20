# Niten Trading OS

A personal trading journal and analytics platform. The user imports their trade history from a CSV and the application displays a full suite of performance analytics powered exclusively by that real data (810 trades, Aug 2025–Jul 2026).

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (reads PORT from env)
- `pnpm --filter @workspace/trading-os run dev` — run the frontend (reads PORT + BASE_PATH from env)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec (run after editing `lib/api-spec/openapi.yaml`)
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React 19, Vite 7, Tailwind CSS v4, Wouter, TanStack Query, Recharts, Framer Motion
- API: Express 5, pino logging
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod v4 (`zod/v4`), `drizzle-zod`
- API codegen: Orval (OpenAPI → React Query hooks + Zod schemas)
- Build: esbuild (CJS bundle for server)

## Where things live

- `lib/api-spec/openapi.yaml` — source of truth for the entire API contract
- `lib/db/src/schema/trades.ts` — database schema + unique dedup constraint
- `artifacts/trading-os/src/index.css` — all design tokens (colours, fonts, radii, shadows)
- `artifacts/trading-os/src/App.tsx` — provider tree + all frontend routes
- `artifacts/api-server/src/routes/index.ts` — route composition (mount order is critical)
- `artifacts/api-server/src/routes/dashboard/index.ts` — all analytics + STARTING_BALANCE constant
- `artifacts/api-server/src/routes/trades/index.ts` — trade CRUD + STARTING_BALANCE constant

## Architecture decisions

- **Timestamp stored as text** `"YYYY-MM-DD HH:MM:SS"` — avoids timezone coercion bugs from CSV data with unknown timezones; lexicographic sort works correctly on this format
- **Deduplication at DB level** — `UNIQUE(timestamp, symbol, direction, pnl, balance)` + `INSERT ON CONFLICT DO NOTHING`; in-memory fingerprint dedup failed due to float-to-string representation differences
- **Import router before trades router** — `POST /api/trades/import` must be matched before `GET /api/trades/:id`; order in `routes/index.ts` is critical
- **STARTING_BALANCE = 100000 in two files** — both `dashboard/index.ts` and `trades/index.ts` must stay in sync if this ever changes
- **Analytics computed in JS, not SQL** — correct at 810 trades; SQL window functions are the right optimization at ~10k+ trades
- **Settings in localStorage only** — single-user personal tool; no settings API exists

## Product

A personal trading OS (brand name: Niten) for one user. Imports a CSV of trades, displays: equity curve, stats ribbon (win rate, profit factor, max drawdown, streaks), monthly P&L, top symbols, recent trades, day-of-week analysis, outcome distribution, full symbol breakdown. All data is real — 810 trades, starting balance $100,000, final balance $104,743.90.

## User preferences

- No demo or random data — all metrics must derive from the real 810-trade dataset
- Design system: dark-mode only (obsidian + electric violet `#7f6df2`), Inter + JetBrains Mono
- Do not add authentication unless explicitly requested
- Do not change STARTING_BALANCE from $100,000 without explicit instruction
- Settings page preferences should eventually be wired to the UI (currently saved but not consumed)

## Gotchas

- **Always run codegen after editing `openapi.yaml`** — generated files in `lib/api-client-react/src/generated/` and `lib/api-zod/src/generated/` are overwritten; never edit them directly
- **Route order matters** — `importRouter` must be mounted before `tradesRouter` in `routes/index.ts`
- **`recalculateBalances()` is O(n) sequential UPDATEs** — called after every delete/edit; acceptable at 810 trades, will need SQL optimization at scale
- **Performance page fetches up to 2000 trades client-side** for the day-of-week chart — incomplete at >2000 trades
- **Settings are saved but not consumed** — `defaultPeriod`, `compactNumbers`, `showPnlInSidebar`, `currency`, `timezone` are all stored in localStorage but not yet read by any component
- **"Log Trade" button and "Edit" button are stubs** — `Log Trade` fires a toast, `Edit2` icon renders but has no handler

## Pointers

- See `PROJECT_OVERVIEW.md` for full architecture reference
- See `DEVELOPMENT_STATUS.md` for what's done, partial, planned, and known bugs
- See `ROADMAP.md` for phased feature plan with implementation details
- See `DESIGN_SYSTEM.md` for complete token and component reference
- See `AI_HANDOFF.md` for AI-specific handoff notes
- See `FINAL_PROJECT_SUMMARY.md` for a complete overview
- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
