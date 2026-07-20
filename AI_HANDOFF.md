# AI Handoff Document — Niten Trading OS

This document is written specifically for an AI agent continuing development. Read it fully before making any changes.

---

## What This App Is

A personal trading journal for one user. They have 810 real trades spanning Aug 2025–Jul 2026 across 30 symbols (crypto, forex, indices, commodities). The app imports their CSV, stores trades in PostgreSQL, and displays analytics. No demo data exists — everything shown is from real trades.

**Brand name**: Niten (shown in the sidebar wordmark)  
**Starting balance**: $100,000 (hardcoded — see "Things That Must Not Break" below)  
**Current balance**: $104,743.90 (from the real trade data)

---

## Monorepo Structure

This is a **pnpm workspace**. Key packages:
- `@workspace/trading-os` → `artifacts/trading-os/` — React + Vite frontend
- `@workspace/api-server` → `artifacts/api-server/` — Express 5 backend
- `@workspace/db` → `lib/db/` — Drizzle schema + db client
- `@workspace/api-spec` → `lib/api-spec/` — OpenAPI spec (source of truth)
- `@workspace/api-client-react` → `lib/api-client-react/` — generated React Query hooks
- `@workspace/api-zod` → `lib/api-zod/` — generated Zod validation schemas

---

## The Codegen Pipeline (Read This Carefully)

The API contract flows in **one direction only**:

```
lib/api-spec/openapi.yaml
        ↓ (pnpm --filter @workspace/api-spec run codegen)
lib/api-client-react/src/generated/  ← React Query hooks for frontend
lib/api-zod/src/generated/           ← Zod schemas for backend validation
```

**Rules**:
1. Never edit files in `lib/api-client-react/src/generated/` or `lib/api-zod/src/generated/` directly. They are overwritten on every codegen run.
2. To add a new endpoint: edit `lib/api-spec/openapi.yaml` → run codegen → update the server route handler.
3. To add new query params or response fields: edit the spec first, regenerate, then update both server and client.
4. The exported names from `@workspace/api-zod` (e.g., `ListTradesQueryParams`, `CreateTradeBody`) are the canonical server-side validators. Import them in route handlers.

Codegen command:
```bash
pnpm --filter @workspace/api-spec run codegen
```

---

## Critical Architecture Decisions

### 1. Route mounting order in `routes/index.ts`
```typescript
router.use(importRouter);   // MUST come first
router.use(tradesRouter);   // MUST come second
```
`POST /api/trades/import` must be matched before `GET /api/trades/:id`. If you ever touch `routes/index.ts`, preserve this order or the import endpoint will 404.

### 2. `STARTING_BALANCE` is hardcoded in two places
- `artifacts/api-server/src/routes/trades/index.ts` (line ~13)
- `artifacts/api-server/src/routes/dashboard/index.ts` (line ~11)

Both must be kept in sync. A future improvement is to make this configurable, but for now do not change it without updating both files. The current user's starting balance is exactly $100,000.

### 3. Timestamp is stored as TEXT, not timestamptz
The `timestamp` column is `text` storing `"YYYY-MM-DD HH:MM:SS"`. This was deliberate — CSV timestamps come in many formats and timezone coercion in PostgreSQL would silently corrupt chronological ordering. Lexicographic sort on this format works correctly. Do not change this column to `timestamptz` without a migration that handles all 810 existing rows.

### 4. Deduplication is enforced at the database level
The trades table has `UNIQUE(timestamp, symbol, direction, pnl, balance)` — constraint name `trades_dedup_unique`. The import route uses `INSERT ... ON CONFLICT DO NOTHING`. This is the correct approach. An earlier version tried in-memory Set-based deduplication and failed due to float-to-string comparison mismatches between Drizzle ORM and JSON serialization. Do not revert to application-layer deduplication.

### 5. Analytics are computed in-memory from raw trade rows
All dashboard endpoints load the relevant trades from the DB and compute metrics in JavaScript. This is correct for the current scale (~810 trades). At ~10,000+ trades, `recalculateBalances()` and the full-scan aggregations will need SQL optimization. Do not optimize prematurely — correctness first.

### 6. Settings are localStorage-only
`artifacts/trading-os/src/pages/settings.tsx` stores everything in `localStorage` under key `"trading-os-settings"`. There is no settings API. Settings are not currently read by any other component — they are saved but not applied. This is a known gap (see `DEVELOPMENT_STATUS.md`).

### 7. Dark mode is enforced programmatically
`App.tsx` adds the `.dark` class to `<html>` on mount. There is no light mode and no toggle. Do not add one unless explicitly requested.

### 8. Wouter router uses BASE_URL
```tsx
<WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, '')}>
```
The `BASE_URL` comes from Vite's `base` config which reads the `BASE_PATH` environment variable set by Replit's artifact routing system. All internal `<Link href="...">` paths are relative to this base — use `/trades` not `/trading-os/trades`. Never hardcode `localhost` or `$REPLIT_DEV_DOMAIN` in application code.

---

## Important Files

| File | Purpose |
|---|---|
| `lib/api-spec/openapi.yaml` | Single source of truth for the entire API contract |
| `lib/db/src/schema/trades.ts` | Database schema — the unique constraint is here |
| `artifacts/api-server/src/routes/index.ts` | Route composition — ordering is critical |
| `artifacts/api-server/src/routes/import/index.ts` | Bulk import with ON CONFLICT DO NOTHING |
| `artifacts/api-server/src/routes/dashboard/index.ts` | All 5 analytics endpoints + STARTING_BALANCE |
| `artifacts/api-server/src/routes/trades/index.ts` | Trade CRUD + recalculateBalances() + STARTING_BALANCE |
| `artifacts/trading-os/src/index.css` | ALL design tokens — colours, fonts, shadows, radii |
| `artifacts/trading-os/src/App.tsx` | Provider tree and all route definitions |
| `artifacts/trading-os/src/pages/import.tsx` | Full CSV import UI: parser, column detection, preview, import |

---

## Things That Must Never Be Rewritten

### The trade import pipeline
The deduplication logic (`ON CONFLICT DO NOTHING` + the unique constraint) was the result of debugging a subtle floating-point fingerprint mismatch bug. The current implementation is correct and battle-tested against the full 810-trade dataset. Do not "simplify" it back to an in-memory Set approach.

### The real trade data
The database contains 810 verified trades. These are the user's real trading history. Never seed, overwrite, or reset the database with demo or test data. Any migration must preserve all existing rows.

### The design token structure in `index.css`
The CSS custom properties in `index.css` are consumed by both Tailwind via `@theme inline {}` and by inline styles throughout the codebase. Renaming or removing tokens will break components in non-obvious ways because inline styles reference them as `hsl(var(--primary))` etc.

### The `computeDayOfWeek()` function in `performance.tsx`
The `getDay()` → Mon=0…Sun=6 remapping (`raw === 0 ? 6 : raw - 1`) is correct and intentional. JavaScript's `getDay()` returns Sunday=0, but the chart shows Monday first.

---

## Coding Conventions

### TypeScript
- Strict mode enabled via `tsconfig.base.json`
- Use `zod/v4` imports (not `zod`) — the project uses Zod v4 with `import { z } from "zod/v4"`
- Prefer named exports for all components and utilities
- Route handlers typed as `async (req, res): Promise<void> =>` — required for Express 5 async error handling

### React
- Hooks at the top of components, no conditional hook calls
- Data fetching via generated hooks from `@workspace/api-client-react` — never write raw `fetch()` in page components
- Invalidate queries after mutations: `queryClient.invalidateQueries({ queryKey: ["/api/trades"] })`
- Loading states: always use `<Skeleton>` components — never blank/null
- Error states: let TanStack Query surface errors; do not swallow them

### Styling
- Tailwind for structural layout (flex, grid, spacing, sizing)
- CSS custom properties (`hsl(var(--primary))`) for all colours
- Inline styles for glass effects and gradients that Tailwind cannot express cleanly
- `cn()` from `lib/utils.ts` for conditional class merging
- `font-mono tabular-nums` on every financial number — no exceptions
- Emerald for positive P&L, Rose for negative P&L — enforced everywhere

### File organisation
- Pages in `artifacts/trading-os/src/pages/`
- Reusable components in `artifacts/trading-os/src/components/`
- Generated code in `*/generated/` directories — never edited manually

---

## Remaining Work (Priority Order)

### Priority 1 — Complete broken interactions
1. **"Log Trade" dialog** — the button is a toast placeholder. Build a `CreateTradeDialog` component. The `POST /api/trades` API is ready.
2. **Edit trade dialog** — the edit button renders but does nothing. Reuse the same dialog with a `trade` prop for pre-fill. `PATCH /api/trades/:id` is ready.

### Priority 2 — Wire settings to UI
The `use-settings.ts` hook needs to be created and `defaultPeriod`, `compactNumbers`, `showPnlInSidebar`, and `currency` need to be consumed by the relevant components.

### Priority 3 — Performance page hardcoded period label
Fix `"Aug '25 – Jul '26"` hardcoded string in `dashboard.tsx` to derive from actual min/max timestamps in the trade data.

### Priority 4 — Trading calendar view
New route `/calendar`, new page, new API endpoint `GET /api/dashboard/daily-pnl`.

---

## Current Priorities (What to Build Next)

1. `CreateTradeDialog` component — the biggest usability gap
2. `EditTradeDialog` — can reuse the create dialog
3. `use-settings.ts` hook — ties the settings page to reality
4. Fix the hardcoded period label on the dashboard

---

## Design Philosophy

**Numbers first.** If a design decision reduces the legibility of financial data, reject it.

**Violet accent, not violet noise.** `#7f6df2` appears on: active nav indicator, CTA buttons, focus rings, brand wordmark. It does not appear on data itself (win/loss colours are always emerald/rose).

**Dense by intent.** The stats ribbon, the three-column dashboard bottom section, and the Performance page are all deliberately compact. Do not add extra padding or whitespace to "breathe" — the user wants to see everything at once.

**Glass is subtle.** The glassmorphism treatment is `rgba(255,255,255,0.022)` — barely perceptible. Heavy frosted glass defeats the dark theme. Keep backgrounds near-opaque.

**Mono for numbers, Inter for everything else.** Never mix them — never show a financial number in Inter, never show prose text in JetBrains Mono.

---

## Environment and Workflows

Two workflows are always running:
- **`artifacts/api-server: API Server`** — runs `pnpm --filter @workspace/api-server run dev`
- **`artifacts/trading-os: web`** — runs `pnpm --filter @workspace/trading-os run dev`

Both read `PORT` from the environment. Neither hard-codes a port. Restart after any backend change; the frontend hot-reloads.

Required environment variables:
- `DATABASE_URL` — PostgreSQL connection string (set as a Replit secret)
- `SESSION_SECRET` — set but currently unused (no auth session handling)
- `PORT` — set by Replit's artifact system per workflow
- `BASE_PATH` — set by Replit's artifact system for Vite base URL

---

## Testing

There are currently **no automated tests**. All verification has been done manually:
- The import pipeline was tested by importing 810 trades, verifying metrics match CSV ground truth, and re-importing the same file to confirm 810 skipped / 0 imported.
- API endpoints were tested via `curl` during development.

When adding tests: prefer integration tests for the import route (it has the most complex logic) and for `recalculateBalances()` (it mutates state across all rows).
