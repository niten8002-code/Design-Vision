import { useState, useEffect } from "react";
import { Save, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "trading-os-settings";

interface SettingsState {
  accountName: string;
  currency: string;
  timezone: string;
  defaultPeriod: string;
  maxDailyLossPct: string;
  riskPerTradePct: string;
  dateFormat: string;
  showPnlInSidebar: boolean;
  compactNumbers: boolean;
}

const DEFAULTS: SettingsState = {
  accountName: "Main Account",
  currency: "USD",
  timezone: "UTC",
  defaultPeriod: "all",
  maxDailyLossPct: "2",
  riskPerTradePct: "1",
  dateFormat: "MM/DD/YYYY",
  showPnlInSidebar: true,
  compactNumbers: true,
};

function load(): SettingsState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {}
  return DEFAULTS;
}

function Label({ children }: { children: React.ReactNode }) {
  return (
    <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-muted-foreground mb-1.5">
      {children}
    </p>
  );
}

function Input({
  value,
  onChange,
  placeholder,
  type = "text",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={cn(
        "w-full px-3 py-2 text-sm font-mono rounded-md outline-none transition-all",
        "placeholder:text-muted-foreground/40",
        "focus:ring-1 focus:ring-primary/40"
      )}
      style={{
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.08)",
        color: "hsl(var(--foreground))",
      }}
    />
  );
}

function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="w-full px-3 py-2 text-sm font-mono rounded-md outline-none transition-all focus:ring-1 focus:ring-primary/40 cursor-pointer"
      style={{
        background: "rgba(255,255,255,0.04)",
        border: "1px solid rgba(255,255,255,0.08)",
        color: "hsl(var(--foreground))",
      }}
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} style={{ background: "hsl(var(--popover))" }}>
          {o.label}
        </option>
      ))}
    </select>
  );
}

function Toggle({
  checked,
  onChange,
  label,
  description,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  description?: string;
}) {
  return (
    <div className="flex items-center justify-between gap-4">
      <div>
        <p className="text-sm text-foreground">{label}</p>
        {description && <p className="text-xs text-muted-foreground mt-0.5">{description}</p>}
      </div>
      <button
        onClick={() => onChange(!checked)}
        className={cn(
          "relative w-9 h-5 rounded-full transition-all duration-200 shrink-0",
          checked ? "bg-primary/80" : "bg-white/[0.08]"
        )}
        style={checked ? { border: "1px solid rgba(127,109,242,0.4)" } : { border: "1px solid rgba(255,255,255,0.1)" }}
      >
        <div
          className={cn(
            "absolute top-0.5 w-4 h-4 rounded-full transition-all duration-200",
            checked ? "left-4 bg-white" : "left-0.5 bg-white/40"
          )}
        />
      </button>
    </div>
  );
}

function Section({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className="rounded-xl p-6 space-y-5"
      style={{
        background: "rgba(255,255,255,0.022)",
        border: "1px solid rgba(255,255,255,0.07)",
        backdropFilter: "blur(12px)",
      }}
    >
      <div>
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {description && (
          <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
        )}
      </div>
      <div className="space-y-4">{children}</div>
    </div>
  );
}

export function Settings() {
  const [form, setForm] = useState<SettingsState>(load);
  const [saved, setSaved] = useState(false);

  const set = <K extends keyof SettingsState>(key: K, value: SettingsState[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  function handleSave() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(form));
    setSaved(true);
    setTimeout(() => setSaved(false), 2200);
  }

  return (
    <div className="h-full overflow-y-auto">
      <div className="max-w-2xl mx-auto px-8 py-8 space-y-6">

        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Settings</h1>
            <p className="text-xs text-muted-foreground mt-0.5">Journal preferences and account configuration</p>
          </div>
          <button
            onClick={handleSave}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all duration-200",
              saved
                ? "text-emerald-400"
                : "text-foreground hover:opacity-80"
            )}
            style={saved ? {
              background: "rgba(16,185,129,0.1)",
              border: "1px solid rgba(16,185,129,0.25)",
            } : {
              background: "rgba(127,109,242,0.15)",
              border: "1px solid rgba(127,109,242,0.3)",
            }}
          >
            {saved ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                Saved
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />
                Save changes
              </>
            )}
          </button>
        </div>

        {/* Account */}
        <Section title="Account" description="Basic journal and account details.">
          <div>
            <Label>Journal name</Label>
            <Input
              value={form.accountName}
              onChange={(v) => set("accountName", v)}
              placeholder="e.g. Main Account"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Currency</Label>
              <Select
                value={form.currency}
                onChange={(v) => set("currency", v)}
                options={[
                  { value: "USD", label: "USD — US Dollar" },
                  { value: "EUR", label: "EUR — Euro" },
                  { value: "GBP", label: "GBP — British Pound" },
                  { value: "JPY", label: "JPY — Japanese Yen" },
                ]}
              />
            </div>
            <div>
              <Label>Timezone</Label>
              <Select
                value={form.timezone}
                onChange={(v) => set("timezone", v)}
                options={[
                  { value: "UTC", label: "UTC" },
                  { value: "America/New_York", label: "New York (EST)" },
                  { value: "America/Chicago", label: "Chicago (CST)" },
                  { value: "America/Los_Angeles", label: "Los Angeles (PST)" },
                  { value: "Europe/London", label: "London (GMT)" },
                  { value: "Europe/Zurich", label: "Zurich (CET)" },
                  { value: "Asia/Tokyo", label: "Tokyo (JST)" },
                  { value: "Asia/Singapore", label: "Singapore (SGT)" },
                ]}
              />
            </div>
          </div>
        </Section>

        {/* Display */}
        <Section title="Display" description="How data is shown across the journal.">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Default period</Label>
              <Select
                value={form.defaultPeriod}
                onChange={(v) => set("defaultPeriod", v)}
                options={[
                  { value: "7d", label: "Last 7 days" },
                  { value: "30d", label: "Last 30 days" },
                  { value: "90d", label: "Last 90 days" },
                  { value: "all", label: "All time" },
                ]}
              />
            </div>
            <div>
              <Label>Date format</Label>
              <Select
                value={form.dateFormat}
                onChange={(v) => set("dateFormat", v)}
                options={[
                  { value: "MM/DD/YYYY", label: "MM/DD/YYYY" },
                  { value: "DD/MM/YYYY", label: "DD/MM/YYYY" },
                  { value: "YYYY-MM-DD", label: "YYYY-MM-DD" },
                ]}
              />
            </div>
          </div>
          <div className="space-y-3 pt-1">
            <Toggle
              checked={form.showPnlInSidebar}
              onChange={(v) => set("showPnlInSidebar", v)}
              label="Show P&L in sidebar"
              description="Display running P&L in the account widget."
            />
            <Toggle
              checked={form.compactNumbers}
              onChange={(v) => set("compactNumbers", v)}
              label="Compact numbers"
              description="Show $4.7K instead of $4,743.90 in tables."
            />
          </div>
        </Section>

        {/* Risk */}
        <Section title="Risk Management" description="Reference thresholds shown on your dashboard. Does not enforce limits.">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Max daily loss %</Label>
              <Input
                type="number"
                value={form.maxDailyLossPct}
                onChange={(v) => set("maxDailyLossPct", v)}
                placeholder="2"
              />
              <p className="text-[11px] text-muted-foreground mt-1">% of account balance</p>
            </div>
            <div>
              <Label>Risk per trade %</Label>
              <Input
                type="number"
                value={form.riskPerTradePct}
                onChange={(v) => set("riskPerTradePct", v)}
                placeholder="1"
              />
              <p className="text-[11px] text-muted-foreground mt-1">% of account balance</p>
            </div>
          </div>
        </Section>

        <p className="text-[11px] text-muted-foreground/50 text-center pb-4">
          Settings are stored locally in your browser.
        </p>
      </div>
    </div>
  );
}
