import { useState, useRef, useCallback } from "react";
import { useImportTrades } from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  Upload,
  FileText,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Loader2,
  SkipForward,
  RefreshCw,
} from "lucide-react";

// ─── CSV Parser ───────────────────────────────────────────────────────────────
// Parses a CSV string handling quoted fields, CRLF/LF line endings.
function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  const lines = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  for (const line of lines) {
    if (!line.trim()) continue;
    const fields: string[] = [];
    let i = 0;
    while (i < line.length) {
      if (line[i] === '"') {
        // Quoted field
        let val = "";
        i++;
        while (i < line.length) {
          if (line[i] === '"' && line[i + 1] === '"') { val += '"'; i += 2; }
          else if (line[i] === '"') { i++; break; }
          else { val += line[i++]; }
        }
        fields.push(val);
        if (line[i] === ",") i++;
      } else {
        const end = line.indexOf(",", i);
        if (end === -1) { fields.push(line.slice(i).trim()); break; }
        fields.push(line.slice(i, end).trim());
        i = end + 1;
      }
    }
    rows.push(fields);
  }
  return rows;
}

// ─── Column detection ─────────────────────────────────────────────────────────
type ColMap = { time: number; symbol: number; direction: number; pnl: number; balance: number };

function detectColumns(headers: string[]): ColMap | null {
  const h = headers.map((s) => s.trim().toLowerCase());
  const find = (...candidates: string[]) => {
    for (const c of candidates) {
      const idx = h.findIndex((x) => x.includes(c));
      if (idx !== -1) return idx;
    }
    return -1;
  };
  const time = find("time", "date", "timestamp", "datetime");
  const symbol = find("symbol", "ticker", "instrument", "asset");
  const direction = find("direction", "side", "type", "long/short");
  const pnl = find("pl", "p&l", "pnl", "profit", "net");
  const balance = find("balance", "equity", "account");
  if (time === -1 || symbol === -1 || direction === -1 || pnl === -1 || balance === -1) return null;
  return { time, symbol, direction, pnl, balance };
}

// ─── Row parser ───────────────────────────────────────────────────────────────
type ParsedRow = {
  rowIndex: number;
  timestamp: string;
  symbol: string;
  direction: string;
  pnl: number;
  balance: number;
  valid: boolean;
  issue?: string;
};

function parseRows(rows: string[][], colMap: ColMap): ParsedRow[] {
  return rows.map((r, i) => {
    const ts = (r[colMap.time] ?? "").trim();
    const sym = (r[colMap.symbol] ?? "").trim();
    const dir = (r[colMap.direction] ?? "").trim();
    const rawPnl = (r[colMap.pnl] ?? "").replace(/[$,\s]/g, "");
    const rawBal = (r[colMap.balance] ?? "").replace(/[$,\s]/g, "");
    const pnl = parseFloat(rawPnl);
    const balance = parseFloat(rawBal);

    if (!ts) return { rowIndex: i + 2, timestamp: ts, symbol: sym, direction: dir, pnl, balance, valid: false, issue: "Missing timestamp" };
    if (!sym) return { rowIndex: i + 2, timestamp: ts, symbol: sym, direction: dir, pnl, balance, valid: false, issue: "Missing symbol" };
    if (dir !== "Long" && dir !== "Short") return { rowIndex: i + 2, timestamp: ts, symbol: sym, direction: dir, pnl, balance, valid: false, issue: `Invalid direction: "${dir}"` };
    if (!isFinite(pnl)) return { rowIndex: i + 2, timestamp: ts, symbol: sym, direction: dir, pnl, balance, valid: false, issue: `Invalid P&L: "${rawPnl}"` };
    if (!isFinite(balance)) return { rowIndex: i + 2, timestamp: ts, symbol: sym, direction: dir, pnl, balance, valid: false, issue: `Invalid balance: "${rawBal}"` };

    return { rowIndex: i + 2, timestamp: ts, symbol: sym, direction: dir, pnl, balance, valid: true };
  });
}

// ─── Types ────────────────────────────────────────────────────────────────────
type ImportReport = {
  processed: number;
  imported: number;
  skipped: number;
  errors: { rowIndex: number; raw: string; reason: string }[];
};

type Stage = "idle" | "preview" | "importing" | "done";

const fmt = (v: number) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2 }).format(v);

// ─── Component ────────────────────────────────────────────────────────────────
export function Import() {
  const [stage, setStage] = useState<Stage>("idle");
  const [dragOver, setDragOver] = useState(false);
  const [fileName, setFileName] = useState("");
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [colMap, setColMap] = useState<ColMap | null>(null);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [previewInvalid, setPreviewInvalid] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const importMutation = useImportTrades();

  const processFile = useCallback((file: File) => {
    if (!file.name.endsWith(".csv") && file.type !== "text/csv") {
      alert("Please upload a CSV file.");
      return;
    }
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = (e) => {
      const text = e.target?.result as string;
      const rows = parseCSV(text);
      if (rows.length < 2) { alert("CSV appears to be empty."); return; }
      const headers = rows[0];
      const cm = detectColumns(headers);
      if (!cm) {
        alert(
          `Could not detect required columns.\n\nFound: ${headers.join(", ")}\n\nRequired: Time/Date, Symbol, Direction/Side, PL/P&L, Balance`
        );
        return;
      }
      const dataRows = rows.slice(1);
      const pr = parseRows(dataRows, cm);
      setColMap(cm);
      setParsedRows(pr);
      setStage("preview");
    };
    reader.readAsText(file);
  }, []);

  const onDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragOver(false);
      const file = e.dataTransfer.files[0];
      if (file) processFile(file);
    },
    [processFile]
  );

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    e.target.value = "";
  };

  const validRows = parsedRows.filter((r) => r.valid);
  const invalidRows = parsedRows.filter((r) => !r.valid);

  const handleImport = async () => {
    if (validRows.length === 0) return;
    setStage("importing");
    try {
      const result = await importMutation.mutateAsync({
        data: {
          trades: validRows.map((r) => ({
            timestamp: r.timestamp,
            symbol: r.symbol,
            direction: r.direction,
            pnl: r.pnl,
            balance: r.balance,
          })),
        },
      });
      setReport(result);
      setStage("done");
    } catch (err) {
      console.error(err);
      setStage("preview");
      alert("Import failed. Please try again.");
    }
  };

  const reset = () => {
    setStage("idle");
    setFileName("");
    setParsedRows([]);
    setColMap(null);
    setReport(null);
    setShowErrors(false);
    setPreviewInvalid(false);
  };

  // Stat strip for preview stage
  const totalPnl = validRows.reduce((s, r) => s + r.pnl, 0);
  const wins = validRows.filter((r) => r.pnl > 0).length;
  const winRate = validRows.length ? (wins / validRows.length) * 100 : 0;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <header className="flex items-center justify-between h-12 px-6 border-b border-border shrink-0">
        <div className="flex items-center gap-3">
          <h1 className="text-sm font-semibold tracking-tight">Import Trades</h1>
          {stage === "preview" && (
            <span className="text-[11px] text-muted-foreground font-mono">
              {fileName}
            </span>
          )}
        </div>
        {stage !== "idle" && (
          <button
            onClick={reset}
            className="flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
          >
            <RefreshCw className="h-3 w-3" />
            Start over
          </button>
        )}
      </header>

      <div className="flex-1 overflow-y-auto p-6 md:p-8">
        <AnimatePresence mode="wait">
          {/* ── IDLE: Drop zone ── */}
          {stage === "idle" && (
            <motion.div
              key="idle"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="max-w-2xl mx-auto pt-8 space-y-6"
            >
              <div>
                <h2 className="text-lg font-semibold tracking-tight">Upload your CSV</h2>
                <p className="text-sm text-muted-foreground mt-1">
                  Required columns: <span className="font-mono text-foreground/70">Time · Symbol · Direction · PL · Balance</span>
                </p>
              </div>

              {/* Drop zone */}
              <div
                onClick={() => fileRef.current?.click()}
                onDrop={onDrop}
                onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                onDragLeave={() => setDragOver(false)}
                className={cn(
                  "relative flex flex-col items-center justify-center gap-4 rounded-xl border-2 border-dashed cursor-pointer transition-all duration-200 py-16 px-8",
                  dragOver
                    ? "border-primary/60 bg-primary/5"
                    : "border-white/[0.1] hover:border-primary/40 hover:bg-white/[0.02]"
                )}
              >
                <div
                  className="w-14 h-14 rounded-xl flex items-center justify-center"
                  style={{
                    background: dragOver
                      ? "rgba(127,109,242,0.15)"
                      : "rgba(255,255,255,0.04)",
                    border: "1px solid rgba(255,255,255,0.08)",
                  }}
                >
                  <Upload className={cn("h-6 w-6 transition-colors", dragOver ? "text-primary" : "text-muted-foreground")} />
                </div>
                <div className="text-center">
                  <p className="text-sm font-medium text-foreground">
                    {dragOver ? "Drop to upload" : "Drop CSV here or click to browse"}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Your 810 trades will be validated before import
                  </p>
                </div>
                <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={onFileChange} />
              </div>

              {/* Column guide */}
              <div
                className="rounded-lg p-4 space-y-3"
                style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.07)" }}
              >
                <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">Expected columns</p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { col: "Time", desc: "Trade timestamp — any standard format" },
                    { col: "Symbol", desc: "Ticker / instrument name" },
                    { col: "Direction", desc: "Long or Short (exact)" },
                    { col: "PL", desc: "Realized P&L (numeric, $ signs OK)" },
                    { col: "Balance", desc: "Running account balance after trade" },
                  ].map(({ col, desc }) => (
                    <div key={col} className="flex items-start gap-2">
                      <span className="text-[11px] font-mono font-semibold text-primary/80 mt-0.5 w-16 shrink-0">{col}</span>
                      <span className="text-[11px] text-muted-foreground">{desc}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Duplicate notice */}
              <div
                className="flex items-start gap-3 rounded-lg p-4"
                style={{ background: "rgba(127,109,242,0.06)", border: "1px solid rgba(127,109,242,0.15)" }}
              >
                <AlertTriangle className="h-4 w-4 text-primary/70 shrink-0 mt-0.5" />
                <p className="text-xs text-muted-foreground leading-relaxed">
                  <span className="text-foreground font-medium">Duplicate protection is on.</span>{" "}
                  If you upload the same CSV a second time, existing trades (matched by timestamp + symbol + direction + P&L) will be skipped — they will not be imported twice.
                </p>
              </div>
            </motion.div>
          )}

          {/* ── PREVIEW ── */}
          {stage === "preview" && (
            <motion.div
              key="preview"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="max-w-5xl mx-auto space-y-5"
            >
              {/* Summary bar */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                  { label: "Total rows", value: parsedRows.length, color: undefined },
                  { label: "Valid", value: validRows.length, color: "#10b981" },
                  { label: "Issues", value: invalidRows.length, color: invalidRows.length ? "#f43f5e" : undefined },
                  { label: "Win rate", value: `${winRate.toFixed(1)}%`, color: winRate >= 50 ? "#10b981" : "#f43f5e" },
                ].map(({ label, value, color }) => (
                  <div
                    key={label}
                    className="rounded-lg px-4 py-3"
                    style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.07)" }}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{label}</p>
                    <p className="text-xl font-bold font-mono mt-1" style={color ? { color } : undefined}>{value}</p>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-lg px-4 py-3" style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.07)" }}>
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">Total P&L</p>
                  <p className="text-xl font-bold font-mono mt-1" style={{ color: totalPnl >= 0 ? "#10b981" : "#f43f5e" }}>
                    {totalPnl >= 0 ? "+" : ""}{fmt(totalPnl)}
                  </p>
                </div>
                <div className="rounded-lg px-4 py-3" style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.07)" }}>
                  <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">Date range</p>
                  <p className="text-sm font-mono mt-1.5 text-foreground">
                    {validRows[0]?.timestamp.slice(0, 10)} → {validRows[validRows.length - 1]?.timestamp.slice(0, 10)}
                  </p>
                </div>
              </div>

              {/* Preview table */}
              <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.08)" }}>
                <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: "rgba(255,255,255,0.06)", background: "rgba(255,255,255,0.02)" }}>
                  <p className="text-[11px] font-bold uppercase tracking-[0.15em] text-muted-foreground">
                    Preview — first 20 rows
                  </p>
                  <button
                    onClick={() => setPreviewInvalid(!previewInvalid)}
                    className="flex items-center gap-1.5 text-[11px] text-muted-foreground hover:text-foreground transition-colors"
                  >
                    {previewInvalid ? <CheckCircle2 className="h-3 w-3 text-emerald-400" /> : <XCircle className="h-3 w-3 text-rose-400" />}
                    {previewInvalid ? "Show valid rows" : `Show ${invalidRows.length} invalid rows`}
                  </button>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead>
                      <tr style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
                        {["#", "Timestamp", "Symbol", "Direction", "P&L", "Balance", "Status"].map((h) => (
                          <th key={h} className="text-left px-3 py-2 text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground whitespace-nowrap">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {(previewInvalid ? invalidRows : validRows).slice(0, 20).map((r) => (
                        <tr
                          key={r.rowIndex}
                          className="border-b last:border-0 transition-colors hover:bg-white/[0.02]"
                          style={{ borderColor: "rgba(255,255,255,0.04)" }}
                        >
                          <td className="px-3 py-2 font-mono text-muted-foreground/50">{r.rowIndex}</td>
                          <td className="px-3 py-2 font-mono whitespace-nowrap">{r.timestamp}</td>
                          <td className="px-3 py-2 font-mono font-semibold">{r.symbol}</td>
                          <td className="px-3 py-2">
                            <span
                              className={cn(
                                "text-[10px] font-bold font-mono px-1.5 py-0.5 rounded-sm",
                                r.direction === "Long"
                                  ? "text-emerald-400 bg-emerald-500/10 border border-emerald-500/20"
                                  : r.direction === "Short"
                                  ? "text-rose-400 bg-rose-500/10 border border-rose-500/20"
                                  : "text-yellow-400 bg-yellow-500/10 border border-yellow-500/20"
                              )}
                            >
                              {r.direction || "?"}
                            </span>
                          </td>
                          <td className={cn("px-3 py-2 font-mono font-semibold", r.pnl >= 0 ? "text-emerald-400" : "text-rose-400")}>
                            {isFinite(r.pnl) ? (r.pnl >= 0 ? "+" : "") + fmt(r.pnl) : "—"}
                          </td>
                          <td className="px-3 py-2 font-mono text-muted-foreground">
                            {isFinite(r.balance) ? fmt(r.balance) : "—"}
                          </td>
                          <td className="px-3 py-2">
                            {r.valid ? (
                              <span className="flex items-center gap-1 text-emerald-400 text-[10px] font-semibold">
                                <CheckCircle2 className="h-3 w-3" /> Valid
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 text-rose-400 text-[10px] font-semibold" title={r.issue}>
                                <XCircle className="h-3 w-3" /> {r.issue}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Invalid summary */}
              {invalidRows.length > 0 && (
                <div
                  className="rounded-lg p-4 flex items-start gap-3"
                  style={{ background: "rgba(244,63,94,0.06)", border: "1px solid rgba(244,63,94,0.15)" }}
                >
                  <XCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-muted-foreground">
                    <span className="text-rose-400 font-semibold">{invalidRows.length} row{invalidRows.length !== 1 ? "s" : ""} will be skipped</span> due to validation errors.
                    They will not be imported. Click &quot;Show invalid rows&quot; above to inspect them.
                  </p>
                </div>
              )}

              {/* CTA */}
              <div className="flex items-center justify-between pt-2">
                <p className="text-sm text-muted-foreground">
                  Ready to import <span className="text-foreground font-semibold">{validRows.length} trades</span>
                </p>
                <button
                  onClick={handleImport}
                  disabled={validRows.length === 0}
                  className={cn(
                    "flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold transition-all",
                    validRows.length > 0
                      ? "text-white hover:opacity-90"
                      : "opacity-40 cursor-not-allowed text-white"
                  )}
                  style={{
                    background: validRows.length > 0
                      ? "linear-gradient(135deg, #7f6df2 0%, #6c5ce7 100%)"
                      : "rgba(255,255,255,0.08)",
                    border: "1px solid rgba(127,109,242,0.4)",
                  }}
                >
                  Import {validRows.length} trades
                </button>
              </div>
            </motion.div>
          )}

          {/* ── IMPORTING ── */}
          {stage === "importing" && (
            <motion.div
              key="importing"
              initial={{ opacity: 0, scale: 0.97 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="flex flex-col items-center justify-center gap-6 py-24"
            >
              <div
                className="w-16 h-16 rounded-2xl flex items-center justify-center"
                style={{ background: "rgba(127,109,242,0.1)", border: "1px solid rgba(127,109,242,0.25)" }}
              >
                <Loader2 className="h-7 w-7 text-primary animate-spin" />
              </div>
              <div className="text-center">
                <p className="text-base font-semibold">Importing your trades…</p>
                <p className="text-sm text-muted-foreground mt-1">Validating and persisting {validRows.length} rows</p>
              </div>
            </motion.div>
          )}

          {/* ── DONE: Report ── */}
          {stage === "done" && report && (
            <motion.div
              key="done"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="max-w-2xl mx-auto space-y-5 pt-4"
            >
              {/* Success banner */}
              <div
                className="flex items-center gap-4 rounded-xl p-5"
                style={{
                  background: "linear-gradient(135deg, rgba(16,185,129,0.08) 0%, rgba(16,185,129,0.04) 100%)",
                  border: "1px solid rgba(16,185,129,0.2)",
                }}
              >
                <div
                  className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                  style={{ background: "rgba(16,185,129,0.12)", border: "1px solid rgba(16,185,129,0.25)" }}
                >
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-emerald-400">Import complete</p>
                  <p className="text-xs text-muted-foreground mt-0.5">{fileName}</p>
                </div>
              </div>

              {/* Report grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { label: "Processed", value: report.processed, color: undefined },
                  { label: "Imported", value: report.imported, color: "#10b981" },
                  { label: "Skipped (dupes)", value: report.skipped, color: report.skipped > 0 ? "#f59e0b" : undefined },
                  { label: "Errors", value: report.errors.length, color: report.errors.length > 0 ? "#f43f5e" : undefined },
                ].map(({ label, value, color }) => (
                  <div
                    key={label}
                    className="rounded-lg px-4 py-3"
                    style={{ background: "rgba(255,255,255,0.025)", border: "1px solid rgba(255,255,255,0.07)" }}
                  >
                    <p className="text-[10px] font-bold uppercase tracking-[0.15em] text-muted-foreground">{label}</p>
                    <p className="text-2xl font-bold font-mono mt-1" style={color ? { color } : undefined}>{value}</p>
                  </div>
                ))}
              </div>

              {/* Skipped info */}
              {report.skipped > 0 && (
                <div
                  className="flex items-start gap-3 rounded-lg p-4"
                  style={{ background: "rgba(245,158,11,0.06)", border: "1px solid rgba(245,158,11,0.15)" }}
                >
                  <SkipForward className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
                  <p className="text-xs text-muted-foreground">
                    <span className="text-amber-400 font-semibold">{report.skipped} trade{report.skipped !== 1 ? "s" : ""} skipped</span> — already in the database (matched by timestamp + symbol + direction + P&L). No duplicates created.
                  </p>
                </div>
              )}

              {/* Errors collapsible */}
              {report.errors.length > 0 && (
                <div className="rounded-xl overflow-hidden" style={{ border: "1px solid rgba(244,63,94,0.2)" }}>
                  <button
                    onClick={() => setShowErrors(!showErrors)}
                    className="w-full flex items-center justify-between px-4 py-3 text-left transition-colors hover:bg-white/[0.02]"
                    style={{ background: "rgba(244,63,94,0.06)" }}
                  >
                    <span className="flex items-center gap-2 text-xs font-semibold text-rose-400">
                      <XCircle className="h-3.5 w-3.5" />
                      {report.errors.length} row{report.errors.length !== 1 ? "s" : ""} rejected
                    </span>
                    {showErrors ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
                  </button>
                  <AnimatePresence>
                    {showErrors && (
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: "auto" }}
                        exit={{ height: 0 }}
                        style={{ overflow: "hidden" }}
                      >
                        <div className="divide-y" style={{ borderTop: "1px solid rgba(244,63,94,0.1)" }}>
                          {report.errors.map((e) => (
                            <div key={e.rowIndex} className="px-4 py-2.5 text-xs" style={{ borderColor: "rgba(244,63,94,0.08)" }}>
                              <span className="font-mono text-muted-foreground/50 mr-3">Row {e.rowIndex}</span>
                              <span className="text-rose-400">{e.reason}</span>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )}

              {/* Next steps */}
              <div className="flex items-center gap-3 pt-2">
                <a
                  href="/"
                  className="flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-semibold text-white transition-all hover:opacity-90"
                  style={{
                    background: "linear-gradient(135deg, #7f6df2 0%, #6c5ce7 100%)",
                    border: "1px solid rgba(127,109,242,0.4)",
                  }}
                >
                  View Dashboard
                </a>
                {report.imported > 0 && (
                  <button
                    onClick={reset}
                    className="px-4 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:text-foreground transition-colors"
                    style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
                  >
                    Import another file
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
