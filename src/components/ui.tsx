import type { DayStatus } from "@/lib/planner";
import { formatDay } from "@/lib/dates";

export const BUCKET_STYLE: Record<string, { label: string; color: string }> = {
  rev: { label: "Revision", color: "var(--color-amber)" },
  dsa: { label: "DSA", color: "var(--color-pink)" },
  sd: { label: "System design", color: "var(--color-sky)" },
  extra: { label: "Craft · G&L · Mocks", color: "var(--color-violet)" },
};

export const STATUS_STYLE: Record<DayStatus, { label: string; color: string }> = {
  done: { label: "On track", color: "var(--color-mint)" },
  partial: { label: "Partial", color: "var(--color-amber)" },
  missed: { label: "Missed", color: "var(--color-red)" },
  off: { label: "Day off", color: "#7a7380" },
  rest: { label: "Rest", color: "#4b444a" },
  pending: { label: "In progress", color: "var(--color-sky)" },
  noplan: { label: "No plan", color: "#3a3337" },
};

export function ProgressBar({ value, color = "var(--color-pink)" }: { value: number; color?: string }) {
  const pct = Math.max(0, Math.min(1, value)) * 100;
  return (
    <div className="h-2 w-full rounded-full bg-panel2 border border-line overflow-hidden">
      <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export function Stat({ value, sub, label }: { value: React.ReactNode; sub?: React.ReactNode; label: string }) {
  return (
    <div className="card px-4 py-3">
      <div className="text-2xl font-semibold tracking-tight">
        {value}
        {sub != null && <span className="meta text-base"> {sub}</span>}
      </div>
      <div className="meta uppercase tracking-widest text-[11px] mt-1">{label}</div>
    </div>
  );
}

export function Heatmap({ days }: { days: { date: string; status: DayStatus; doneMin: number; plannedMin: number; reason?: string | null }[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {days.map((d) => (
        <div
          key={d.date}
          title={`${formatDay(d.date)}: ${STATUS_STYLE[d.status].label}${d.plannedMin ? ` (${d.doneMin}/${d.plannedMin} min)` : ""}${d.reason ? `, ${d.reason}` : ""}`}
          className="h-6 w-6 rounded-md border border-black/20"
          style={{ background: STATUS_STYLE[d.status].color, opacity: d.status === "noplan" ? 0.5 : 1 }}
        />
      ))}
    </div>
  );
}

export function Legend() {
  const keys: DayStatus[] = ["done", "partial", "missed", "off", "pending"];
  return (
    <div className="flex flex-wrap gap-3 meta">
      {keys.map((k) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: STATUS_STYLE[k].color }} />
          {STATUS_STYLE[k].label}
        </span>
      ))}
    </div>
  );
}

export function Diff({ d }: { d?: "E" | "M" | "H" }) {
  if (!d) return null;
  const c = { E: "var(--color-mint)", M: "var(--color-amber)", H: "var(--color-red)" }[d];
  return (
    <span className="meta" style={{ color: c }}>
      {{ E: "Easy", M: "Medium", H: "Hard" }[d]}
    </span>
  );
}
