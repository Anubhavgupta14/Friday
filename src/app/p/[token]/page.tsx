import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { isPartnerToken } from "@/lib/auth";
import { addDays, formatDay, formatMinutes } from "@/lib/dates";
import { dayStats, ensureDayPlan, isItemDone, loadState } from "@/lib/state";
import { projectReadiness, streak } from "@/lib/planner";
import { Heatmap, Legend, ProgressBar, Stat, STATUS_STYLE, BUCKET_STYLE } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { sendNudge } from "@/app/actions";
import { SHEET } from "@/data/syllabus";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Study tracker", robots: { index: false, follow: false } };

const QUICK = ["Study time! 📚", "Why no DSA today? 👀", "Proud of you 💪", "Google is waiting 🚀"];

export default async function PartnerPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ nudge?: string }> }) {
  const { token } = await params;
  const { nudge } = await searchParams;
  if (!isPartnerToken(token)) notFound();

  const st = await loadState();
  const s = st.settings;
  const plan = await ensureDayPlan(st.today, st);
  const stats = await dayStats(addDays(st.today, -27), st.today, st);
  const t = stats[stats.length - 1];
  const r = projectReadiness(st, st.today, plan);
  const streakN = streak(stats, st.today);
  const base = plan.items.filter((i) => !i.bonus);
  const plannedBase = base.reduce((a, i) => a + i.estMin, 0);
  const sheetDays = SHEET.days.filter((d) => st.tasks.filter((x) => x.moduleId === `pwp-${d.n}` && x.bucket === "dsa").every((x) => st.done.has(x.id))).length;
  const notable = stats.filter((d) => d.status === "missed" || d.status === "partial" || d.status === "off").reverse().slice(0, 6);

  const headline =
    t.override?.status === "off"
      ? `Day off today${t.override.reason ? `: “${t.override.reason}”` : ""}`
      : t.doneMin === 0
        ? plannedBase > 0
          ? "Hasn't started today's prep yet"
          : "Nothing planned today"
        : t.status === "done"
          ? "Done for today ✅"
          : `${formatMinutes(t.doneMin)} of ${formatMinutes(plannedBase)} done so far`;

  return (
    <main className="mx-auto max-w-xl space-y-7 px-4 py-8">
      <section>
        <div className="eyebrow">{s.ownerName}&apos;s road to Google</div>
        <h1 className="mt-3 text-2xl font-bold leading-tight tracking-tight">{headline}</h1>
        <p className="meta mt-1">{formatDay(st.today, { weekday: "long", day: "numeric", month: "long" })}</p>
        {t.override?.status === "light" && (
          <p className="mt-2 text-sm text-amber">
            Light day: {formatMinutes(t.override.capacityMin)} instead of the usual plan{t.override.reason ? `. Reason: “${t.override.reason}”` : ""}
          </p>
        )}
        {plannedBase > 0 && (
          <div className="mt-4">
            <ProgressBar value={t.doneMin / plannedBase} color={STATUS_STYLE[t.status].color} />
          </div>
        )}
      </section>

      <section className="grid grid-cols-2 gap-3">
        <Stat value={streakN} sub={streakN === 1 ? "day" : "days"} label="Streak" />
        <Stat value={`${Math.round(r.pct * 100)}%`} label="Syllabus done" />
        <Stat value={sheetDays} sub="/60" label="DSA sheet days" />
        <Stat value={r.readyDate ? formatDay(r.readyDate, { day: "numeric", month: "short" }) : "—"} label="Projected ready" />
      </section>

      {base.length > 0 && (
        <section className="card p-4">
          <h2 className="font-semibold">Today&apos;s list</h2>
          <ul className="mt-2 space-y-1.5">
            {base.map((i) => {
              const done = isItemDone(st, i.taskId);
              return (
                <li key={i.taskId} className="flex items-start gap-2 text-sm">
                  <span className={`mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded border text-[10px] ${done ? "border-mint bg-mint text-ink" : "border-line"}`}>{done ? "✓" : ""}</span>
                  <span className={done ? "text-mute line-through" : "text-soft"}>
                    {i.title} <span className="meta" style={{ color: (BUCKET_STYLE[i.bucket] ?? BUCKET_STYLE.dsa).color }}>· {formatMinutes(i.estMin)}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section className="card space-y-3 p-4">
        <h2 className="font-semibold">Send {s.ownerName} a nudge</h2>
        <form action={sendNudge} className="space-y-2">
          <input type="hidden" name="token" value={token} />
          <div className="flex flex-wrap gap-2">
            {QUICK.map((q) => (
              <button key={q} name="message" value={q} className="btn btn-sm">
                {q}
              </button>
            ))}
          </div>
        </form>
        <form action={sendNudge} className="flex gap-2">
          <input type="hidden" name="token" value={token} />
          <input name="message" className="input" placeholder="Or write your own…" maxLength={280} />
          <SubmitButton className="btn btn-primary">Send</SubmitButton>
        </form>
        {nudge === "sent" && <p className="text-sm text-mint">Sent! He&apos;ll get it by email and see it on his dashboard.</p>}
        {nudge === "limit" && <p className="text-sm text-amber">That&apos;s 5 nudges in 24 hours. Give him a break 😄</p>}
      </section>

      <section className="card space-y-3 p-4">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Last 4 weeks</h2>
        </div>
        <Heatmap days={stats.map((d) => ({ date: d.date, status: d.status, doneMin: d.doneMin, plannedMin: d.plannedMin, reason: d.override?.reason }))} />
        <Legend />
        {notable.length > 0 && (
          <ul className="space-y-1 pt-2 text-sm">
            {notable.map((d) => (
              <li key={d.date} className="flex gap-2">
                <span className="meta w-24 shrink-0">{formatDay(d.date)}</span>
                <span style={{ color: STATUS_STYLE[d.status].color }}>{STATUS_STYLE[d.status].label}</span>
                <span className="text-mute">{d.override?.reason ? `“${d.override.reason}”` : d.plannedMin ? `${formatMinutes(d.doneMin)} of ${formatMinutes(d.plannedMin)}` : ""}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="meta text-center">
        You get an email when he skips a day{s.nightNudge ? " or hasn't started by about 9:30 pm" : ""}, plus a summary every Monday.
      </p>
    </main>
  );
}
