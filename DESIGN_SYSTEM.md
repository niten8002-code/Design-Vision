# Design System — Niten Trading OS

All design tokens are defined in `artifacts/trading-os/src/index.css` as CSS custom properties. Tailwind v4 reads them via `@theme inline {}`.

---

## Visual Philosophy

**Obsidian glass.** The UI evokes deep, polished dark surfaces — like a high-end trading terminal. The background is near-black with a violet undertone. Cards appear to float on layered glass. Text is cool grey-white. The single accent colour (electric violet `#7f6df2`) provides focus and hierarchy without competing with financial data.

**Numbers are primary.** Every financial number uses JetBrains Mono with `tabular-nums` — digits align vertically across rows. Wins are always emerald, losses are always rose. No exceptions. The colour convention is enforced in every component: charts, tables, sidebars, tooltips.

**Information density over decoration.** The layout is dense by design — small labels, tight rows, multiple data panels per screen. Whitespace is used sparingly and purposefully.

---

## Colour Palette

### Background layers (darkest → lightest)
| Token | HSL | Hex approx | Usage |
|---|---|---|---|
| `--background` | 236 42% 5% | `#060719` | Page background |
| `--sidebar` | 236 40% 4% | `#050515` | Sidebar background |
| `--card` | 236 36% 7% | `#09091e` | Card backgrounds |
| `--popover` | 236 38% 6% | `#070718` | Dropdowns, tooltips |
| `--secondary` / `--muted` | 236 26% 11% | `#111327` | Muted surfaces |
| `--accent` | 252 40% 14% | `#171434` | Violet-tinted hover surfaces |
| `--input` | 236 28% 16% | `#181b34` | Input backgrounds |

### Borders
| Token | HSL | Usage |
|---|---|---|
| `--border` | 236 28% 13% | Default dividers |
| `--sidebar-border` | 236 28% 11% | Sidebar separators |

For finer control, borders are often written directly as `rgba(255,255,255,0.06)` or `rgba(255,255,255,0.08)` in inline styles — these are "glass edge" borders that let the background bleed through.

### Accent (electric violet)
| Token | HSL | Hex | Usage |
|---|---|---|---|
| `--primary` | 252 88% 67% | `#7f6df2` | Active nav, CTA buttons, ring focus |
| `--sidebar-primary` | 252 88% 67% | `#7f6df2` | Active nav indicator |
| `--ring` | 252 88% 67% | `#7f6df2` | Focus rings |

Used in inline styles as:
- `rgba(127,109,242,0.1)` — subtle violet surface tint
- `rgba(127,109,242,0.15)` — active nav background
- `rgba(127,109,242,0.25)` — button border
- `linear-gradient(135deg, #7f6df2 0%, #6c5ce7 100%)` — primary button fill
- `linear-gradient(135deg, #c4b5fd 0%, #a78bfa 50%, #7f6df2 100%)` — brand wordmark gradient

### Semantic colours
| Meaning | Hex | Tailwind class | Usage |
|---|---|---|---|
| Win / positive P&L | `#10b981` | `emerald-400` / `emerald-500` | P&L values, chart bars, badges |
| Loss / negative P&L | `#f43f5e` | `rose-400` / `rose-500` | P&L values, chart bars, badges |
| Destructive action | `#f43f5e` | `destructive` | Delete buttons, error states |
| Warning / duplicate | `#f59e0b` | `amber-400` | Duplicate trade indicator, skipped import |
| Neutral / breakeven | `#71717a` | `zinc-500` | Breakeven trades in donut chart |

### Text
| Token | HSL | Usage |
|---|---|---|
| `--foreground` | 228 18% 91% | `#e1e3f0` — primary text |
| `--muted-foreground` | 228 12% 52% | `#7d8299` — labels, secondary text |

### Chart colours (Recharts)
| Token | Hex | Usage |
|---|---|---|
| `--chart-1` | `#7f6df2` | Violet — primary series |
| `--chart-2` | `#10b981` | Emerald — secondary / wins |
| `--chart-3` | `#f43f5e` | Crimson — losses |
| `--chart-4` | `#38bdf8` | Cyan — tertiary |
| `--chart-5` | `#a855f7` | Purple — quaternary |

---

## Typography

### Font families
| Variable | Value | Usage |
|---|---|---|
| `--app-font-sans` | `'Inter', sans-serif` | All UI text |
| `--app-font-mono` | `'JetBrains Mono', monospace` | All financial numbers, timestamps, tickers |
| `--app-font-serif` | `Georgia, serif` | Unused (available as fallback) |

Both fonts are loaded from Google Fonts in `index.css`:
```css
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&family=JetBrains+Mono:wght@400;500;600&display=swap');
```

### Type scale conventions
| Size | Context |
|---|---|
| `text-[9px]` / `text-[10px]` | Section labels (ALL CAPS, tracked) |
| `text-[11px]` / `text-xs` | Secondary info, meta text, badges |
| `text-sm` | Body text, table cells, nav items |
| `text-base` | Sidebar balance figure |
| `text-lg` / `text-xl` | Section headings |
| `text-2xl` | Stats ribbon values |
| 58px (inline) | Dashboard P&L hero number |
| 22px (inline) | Dashboard P&L hero cents |

### Label pattern
Section labels use this consistent pattern throughout:
```tsx
<p className="text-[9px] font-bold uppercase tracking-[0.3em] text-muted-foreground">
  Label Text
</p>
```

### Number display rules
- All financial values: `font-mono tabular-nums`
- Positive P&L prefix: `+` sign always shown
- Win/loss colour applied via `cn()` based on sign
- Decimals: 2dp for precision views; 0dp for compact ribbon stats; `$4.7K` compact notation for top-symbol lists
- Hero split-decimal: whole number in large type, `.XX` cents in smaller superscript — implemented in `dashboard.tsx`

---

## Spacing

Tailwind default spacing scale (`--spacing: 0.25rem` base). Key values:
- `p-3` / `px-3 py-2.5` — card content padding
- `px-5 py-3.5` — stats ribbon cells
- `px-6` / `px-8` — page-level horizontal padding
- `gap-3` — grid gaps between stat cards
- `space-y-0.5` — tight nav item stacking

---

## Border Radius

| Token | Value | Usage |
|---|---|---|
| `--radius-sm` | `calc(var(--radius) - 4px)` = 4px | Badges, tiny chips |
| `--radius-md` | `calc(var(--radius) - 2px)` = 6px | Inputs, small buttons |
| `--radius-lg` | `var(--radius)` = 8px | Cards, modals |
| `--radius-xl` | `calc(var(--radius) + 4px)` = 12px | Large cards, dropdowns |

Rounded squares: `rounded-sm` through `rounded-xl` in Tailwind.  
Brand icon uses `rounded-[5px]` (custom).

---

## Shadows

Shadows are intentionally heavy — the dark background requires more depth to distinguish elevation:
```css
--shadow-sm: 0 2px 6px rgba(0,0,0,0.5), 0 1px 2px rgba(0,0,0,0.4);
--shadow:    0 4px 12px rgba(0,0,0,0.5), 0 2px 4px rgba(0,0,0,0.4);
--shadow-md: 0 6px 20px rgba(0,0,0,0.55), 0 2px 6px rgba(0,0,0,0.4);
--shadow-lg: 0 10px 30px rgba(0,0,0,0.6), 0 4px 10px rgba(0,0,0,0.45);
--shadow-xl: 0 20px 50px rgba(0,0,0,0.65), 0 8px 16px rgba(0,0,0,0.5);
```

Glass surfaces typically don't use `box-shadow` — they rely on `border: 1px solid rgba(255,255,255,0.07)` to create the edge definition.

---

## Glassmorphism / Glass Effects

The UI uses a consistent glass treatment for cards, panels, and the sidebar account widget:

```css
/* Standard glass card */
background: rgba(255,255,255,0.022);
border: 1px solid rgba(255,255,255,0.07);
backdrop-filter: blur(12px);
```

```css
/* Sidebar */
backdrop-filter: blur(20px);
border-right: 1px solid rgba(255,255,255,0.06);
```

```css
/* Tooltip / popover */
background: rgba(9,9,30,0.92);
border: 1px solid rgba(255,255,255,0.09);
backdrop-filter: blur(12px);
```

### Elevation system
Two levels of glass elevation via CSS utilities `.hover-elevate` and `.hover-elevate-2`:
```css
--elevate-1: rgba(255,255,255,0.04);  /* subtle hover */
--elevate-2: rgba(255,255,255,0.08);  /* stronger hover / active */
```
These are applied as `::after` pseudo-element overlays, preserving the underlying glass surface.

---

## Gradients

### Brand wordmark
```css
linear-gradient(135deg, #c4b5fd 0%, #a78bfa 50%, #7f6df2 100%)
```

### Primary CTA button
```css
linear-gradient(135deg, #7f6df2 0%, #6c5ce7 100%)
```

### Positive P&L hero text
```css
linear-gradient(135deg, #10b981 0%, #34d399 50%, #6ee7b7 100%)
```

### Negative P&L hero text
```css
linear-gradient(135deg, #f43f5e 0%, #fb7185 50%, #fda4af 100%)
```

### Active nav indicator bar
```css
linear-gradient(180deg, #a78bfa, #7f6df2)
```

### Equity curve area fill (positive)
```css
linearGradient: stopColor=#10b981 at 0% opacity 0.2 → opacity 0 at 100%
```

### Chart bar gradients (Performance page)
```css
/* Win bars */
linear-gradient(top-to-bottom): #10b981 opacity 0.9 → 0.5
/* Loss bars */
linear-gradient(top-to-bottom): #f43f5e opacity 0.5 → 0.9
```

---

## Motion / Animations

Framer Motion is the animation library. Key patterns:

### Page / section entry
```tsx
initial={{ opacity: 0, y: 8 }}
animate={{ opacity: 1, y: 0 }}
transition={{ duration: 0.18 }}
```
Used in `layout.tsx` for every page transition.

### Panel reveal (staggered)
```tsx
initial={{ opacity: 0 }}
animate={{ opacity: 1 }}
transition={{ duration: 0.2, delay: 0.08 }}
```
Dashboard sections use delays of 0.08, 0.15, 0.2 to stagger the hero → ribbon → charts.

### Import flow stage transitions
```tsx
<AnimatePresence mode="wait">
  {stage === "idle" && <motion.div key="idle" ... exit={{ opacity: 0, y: -8 }}>}
  {stage === "preview" && <motion.div key="preview" ...>}
```
`AnimatePresence` with `mode="wait"` ensures clean exit before enter.

### Trade row animations (Trades page)
```tsx
<AnimatePresence initial={false}>
  {trades.map(trade => (
    <motion.tr key={trade.id}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    />
  ))}
</AnimatePresence>
```

### Hover interactions
Pure CSS transitions (not Framer Motion) for hover states:
```css
transition: all 150ms; /* nav items */
transition: colors 200ms; /* table rows */
transition: opacity 150ms; /* action buttons */
```

---

## Icons

Library: **Lucide React** (`lucide-react` v0.545)

Standard icon sizes:
- `h-4 w-4` — nav items, inline row actions, filter icons
- `h-3.5 w-3.5` — small indicators (duplicate warning, save button)
- `h-3 w-3` — tiny status indicators

Used icons:
| Icon | Where |
|---|---|
| `LayoutDashboard` | Dashboard nav |
| `ArrowRightLeft` | Trades nav |
| `BarChart3` | Performance nav |
| `Upload` | Import nav |
| `Settings` | Settings nav |
| `TrendingUp` / `TrendingDown` | Sidebar return indicator |
| `Search` | Trades filter |
| `FilterX` | Clear filters |
| `Trash2` | Delete trade |
| `Edit2` | Edit trade (stub) |
| `ChevronLeft` / `ChevronRight` | Pagination |
| `AlertTriangle` | Duplicate warning |
| `CheckCircle2` | Valid row / save success |
| `XCircle` | Invalid row / error |
| `SkipForward` | Skipped import items |
| `Loader2` | Importing spinner |
| `RefreshCw` | Start over |
| `ChevronDown` / `ChevronUp` | Collapsible sections |
| `ArrowRight` | "All trades" link |
| `Save` | Settings save button |

---

## Cards

Cards are NOT Tailwind `Card` components from shadcn — they are raw `div` elements with inline glass styling to allow precise control:

```tsx
<div
  className="rounded-xl p-6"
  style={{
    background: "rgba(255,255,255,0.022)",
    border: "1px solid rgba(255,255,255,0.07)",
    backdropFilter: "blur(12px)",
  }}
>
```

For stat cards (mini number panels):
```tsx
<div
  className="rounded-lg px-4 py-3"
  style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.07)" }}
>
  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">Label</p>
  <p className="text-xl font-bold font-mono mt-1">Value</p>
</div>
```

---

## Buttons

### Primary (gradient)
```tsx
style={{
  background: "linear-gradient(135deg, #7f6df2 0%, #6c5ce7 100%)",
  border: "1px solid rgba(127,109,242,0.4)",
}}
className="text-white rounded-lg px-5 py-2.5 text-sm font-semibold hover:opacity-90"
```

### Secondary / ghost
shadcn `Button` component with `variant="ghost"` or `variant="outline"`.

### Icon buttons (action group)
```tsx
<Button variant="ghost" size="icon" className="h-8 w-8">
  <Icon className="h-4 w-4" />
</Button>
```
Action groups are hidden (`opacity-0`) and revealed on row hover (`group-hover:opacity-100`).

---

## Forms

The Settings page uses custom-built form controls (not shadcn) to match the glass aesthetic:

```tsx
/* Input */
style={{
  background: "rgba(255,255,255,0.04)",
  border: "1px solid rgba(255,255,255,0.08)",
  color: "hsl(var(--foreground))",
}}
className="w-full px-3 py-2 text-sm font-mono rounded-md focus:ring-1 focus:ring-primary/40"

/* Select */
style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
className="w-full px-3 py-2 text-sm font-mono rounded-md focus:ring-1 focus:ring-primary/40 cursor-pointer"

/* Toggle */
className="relative w-9 h-5 rounded-full bg-primary/80"  /* when checked */
/* Knob: absolute positioned div that translates left/right */
```

The Trades and other pages use shadcn `Input`, `Select`, `Button` components.

---

## Tables

Trades page uses shadcn `Table` components:
```tsx
<Table>
  <TableHeader className="bg-muted/50 sticky top-0 z-10">
    <TableRow className="hover:bg-transparent">
      <TableHead>...</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    <motion.tr className="group border-b border-border hover:bg-muted/50 transition-colors">
```

Performance symbol breakdown uses a raw CSS grid table:
```tsx
<div className="grid grid-cols-[1fr_40px_52px_72px] gap-2 px-4 py-2.5">
```

---

## Sidebar

Fixed width: `w-[220px]`.  
Three sections: Header (brand) → Content (nav) → Footer (account widget).

Active nav item pattern:
```tsx
style={{
  background: "rgba(127,109,242,0.1)",
  border: "1px solid rgba(127,109,242,0.18)",
}}
/* Left edge indicator bar */
<div className="absolute left-0 inset-y-2 w-0.5 rounded-full"
  style={{ background: "linear-gradient(180deg, #a78bfa, #7f6df2)" }}
/>
```

Account widget (footer glass card) shows: Balance, Total P&L, Win rate. Live data from `useGetDashboardStats({ period: "all" })`.

---

## Chart Conventions

All charts use **Recharts**. Consistent style across all charts:
- `CartesianGrid`: `strokeDasharray="4 4"`, `vertical={false}`, stroke from `hsl(var(--border))`
- `XAxis` / `YAxis`: `axisLine={false}`, `tickLine={false}`, `fontSize={10}`, stroke from `hsl(var(--muted-foreground))`
- `Tooltip`: custom `content` render prop returning a glass-styled `div`
- `isAnimationActive={false}` on Performance page charts (cleaner with real data)
- Colours: `#10b981` (win/positive), `#f43f5e` (loss/negative), `#7f6df2` (neutral/primary)
- `ReferenceLine y={0}` on P&L bar charts: stroke from `hsl(var(--border))`
- `ReferenceLine y={100000}` on equity curve: dashed, marks the starting balance
