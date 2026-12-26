import Link from "next/link";
import { db } from "@/lib/db";
import { addDays, formatDay, formatMinutes } from "@/lib/dates";
import { dayStats, ensureDayPlan, getDayPlan, isItemDone, loadState } from "@/lib/state";
import { planFocus, projectReadiness, streak, weekFocus } from "@/lib/planner";
import { FocusSwitch } from "@/components/FocusSwitch";
import { TaskRow } from "@/components/TaskRow";
import { Heatmap, Legend, ProgressBar, Stat, STATUS_STYLE, BUCKET_STYLE } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { addMoreAction, clearDayAction, replanToday, setDayAction } from "@/app/actions";
import { SHEET } from "@/data/syllabus";
import { hasPartner } from "@/lib/defaults";

export const dynamic = "force-dynamic";

function hashPick<T>(arr: T[], seed: string): T | undefined {
  if (!arr.length) return undefined;
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return arr[h % arr.length];
}

export default async function TodayPage() {
  const st = await loadState();
  const today = st.today;
  const plan = await ensureDayPlan(today, st);
  const [yPlan, stats, nudges, hot] = await Promise.all([
    getDayPlan(addDays(today, -1)),
    dayStats(addDays(today, -27), today, st),
    db()`select message, created_at from nudges where created_at > now() - interval '36 hours' order by id desc limit 3`,
    db()`select count(*)::int as n from hot_questions where found_date >= ${addDays(today, -2)} and not dismissed and added_task_id is null`,
  ]);
  const todayStat = stats[stats.length - 1];
  const readiness = projectReadiness(st, today, plan);
  const streakN = streak(stats, today);
  const override = todayStat.override;

  const yesterdayIds = new Set((yPlan?.items ?? []).map((i) => i.taskId));
  const planIds = new Set(plan.items.map((i) => i.taskId));
  const groups = (["rev", "dsa", "sd", "extra"] as const)
    .map((b) => ({ bucket: b, items: plan.items.filter((i) => i.bucket === b) }))
    .filter((g) => g.items.length);
  const extraDone = [...st.doneRows].filter(([id, m]) => m.date === today && !planIds.has(id) && !m.skipped);

  const solvedMediums = st.tasks.filter((t) => t.kind === "problem" && t.difficulty === "M" && st.done.has(t.id) && !st.doneRows.get(t.id)?.skipped);
  const sheetDaysDone = SHEET.days.filter((d) => st.tasks.filter((t) => t.moduleId === `pwp-${d.n}` && t.bucket === "dsa").every((t) => st.done.has(t.id))).length;
  const doneMinToday = todayStat.doneMin;
  const plannedBase = plan.items.filter((i) => !i.bonus).reduce((a, i) => a + i.estMin, 0);

  const ready = readiness.readyDate;
  const vs = readiness.daysVsTarget ?? 0;
  const partner = hasPartner(st.settings);

  const week = weekFocus(st, today);
  // A pick made today rebuilt the list. Otherwise the stored list says what today is about (null = mixed).
  const focus = st.settings.focusPicks[today] ?? planFocus(plan);
  const sdLeft = st.tasks.some((t) => t.bucket === "sd" && !st.done.has(t.id));

  return (
    <main className="space-y-8">
      <section>
        <div className="eyebrow">{formatDay(today, { weekday: "long", day: "numeric", month: "long" })}</div>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Today&apos;s plan</h1>
          <span className="chip" style={{ borderColor: STATUS_STYLE[todayStat.status].color, color: STATUS_STYLE[todayStat.status].color }}>
            {STATUS_STYLE[todayStat.status].label}
          </span>
        </div>
        <p className="mt-2 text-soft">
          {override?.status === "off"
            ? `Day off${override.reason ? `: ${override.reason}` : ""}. Everything moved to the next days.`
            : `${formatMinutes(doneMinToday)} of ${formatMinutes(plannedBase)} done${override?.status === "light" ? " (light day)" : ""}.`}
        </p>
        <div className="mt-4 flex items-center gap-4">
          <ProgressBar value={plannedBase ? doneMinToday / plannedBase : 0} color="var(--color-mint)" />
          <span className="meta w-12 text-right">{plannedBase ? Math.round((doneMinToday / plannedBase) * 100) : 0}%</span>
        </div>
      </section>

      {nudges.length > 0 && (
        <section className="card border-pink/40 p-4">
          {nudges.map((n, i) => (
            <p key={i} className="text-[15px]">
              💌 <span className="text-pink">{st.settings.partnerName}:</span> “{n.message}”
            </p>
          ))}
        </section>
      )}

      <section className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat value={`${Math.round(readiness.pct * 100)}%`} label="Syllabus done" />
        <Stat value={streakN} sub={streakN === 1 ? "day" : "days"} label="Streak" />
        <Stat value={sheetDaysDone} sub="/60" label="Sheet days done" />
        <Stat
          value={ready ? formatDay(ready, { day: "numeric", month: "short" }) : "—"}
          sub={ready ? <span style={{ color: vs <= 0 ? "var(--color-mint)" : "var(--color-red)" }}>{vs <= 0 ? `${-vs}d early` : `${vs}d late`}</span> : null}
          label="Projected ready"
        />
      </section>
      {vs > 0 && (
        <p className="-mt-4 text-sm text-amber">
          You&apos;re projected to finish after your {formatDay(st.settings.targetDate, { day: "numeric", month: "short" })} target. About {readiness.extraMinPerDay} more minutes a day closes the gap, or move the target in Settings.
        </p>
      )}

      {override?.status !== "off" && <FocusSwitch date={today} focus={focus} week={week} sdLeft={sdLeft} />}

      <section className="flex flex-wrap items-start gap-2">
        {override ? (
          <form action={clearDayAction}>
            <input type="hidden" name="date" value={today} />
            <SubmitButton className="btn">Undo {override.status === "off" ? "day off" : "light day"}</SubmitButton>
          </form>
        ) : (
          <details className="card w-full p-0 sm:w-auto">
            <summary className="btn cursor-pointer list-none border-0">Can&apos;t do the full plan today?</summary>
            <form action={setDayAction} className="space-y-3 p-4 pt-1">
              <input type="hidden" name="date" value={today} />
              <div className="flex flex-wrap gap-4 text-sm">
                <label className="flex items-center gap-2">
                  <input type="radio" name="mode" value="light" defaultChecked /> Light day:
                  <input name="minutes" type="number" min={15} max={300} step={15} defaultValue={45} className="input w-20 py-1" /> min
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" name="mode" value="off" /> Day off
                </label>
              </div>
              <input
                name="reason"
                className="input"
                placeholder={partner ? "Why? (your partner sees this if it's an extra day off)" : "Why? (you'll get an email if it's an extra day off)"}
                maxLength={200}
              />
              <p className="meta">
                {partner
                  ? `${st.settings.freeRestDaysPerWeek} day off per week stays private. After that, ${st.settings.partnerName} gets an email with your reason.`
                  : `${st.settings.freeRestDaysPerWeek} day off per week stays quiet. After that, you get an email with your reason.`}
              </p>
              <SubmitButton className="btn btn-primary">Update today&apos;s plan</SubmitButton>
            </form>
          </details>
        )}
        {override?.status !== "off" && (
          <>
            <form action={addMoreAction}>
              <input type="hidden" name="minutes" value={45} />
              <input type="hidden" name="focus" value="dsa" />
              <SubmitButton className="btn">+45 min DSA</SubmitButton>
            </form>
            {sdLeft && (
              <form action={addMoreAction}>
                <input type="hidden" name="minutes" value={45} />
                <input type="hidden" name="focus" value="sd" />
                <SubmitButton className="btn">+45 min system design</SubmitButton>
              </form>
            )}
          </>
        )}
        <form action={replanToday}>
          <SubmitButton className="btn text-mute" title="Rebuild today's list (keeps what you've done)">
            Re-plan
          </SubmitButton>
        </form>
        {hot[0]?.n > 0 && (
          <Link href="/hot" className="btn border-pink/50 text-pink">
            🔥 {hot[0].n} new hot question{hot[0].n > 1 ? "s" : ""}
          </Link>
        )}
      </section>

      {groups.length === 0 && (
        <p className="card p-6 text-soft">{override?.status === "off" ? "Enjoy the break. Tomorrow's plan already includes today's work." : "Nothing planned today. Add work with +45 min, or check your capacity in Settings."}</p>
      )}

      {groups.map((g) => (
        <section key={g.bucket} className="space-y-2.5">
          <h2 className="flex items-center gap-2 text-sm font-semibold uppercase tracking-widest" style={{ color: BUCKET_STYLE[g.bucket].color }}>
            {BUCKET_STYLE[g.bucket].label}
            <span className="h-px flex-1 bg-line" />
            <span className="meta normal-case tracking-normal">{formatMinutes(g.items.reduce((a, i) => a + i.estMin, 0))}</span>
          </h2>
          {g.items.map((i) => {
            const isReview = i.taskId.startsWith("rev:");
            const task = isReview ? st.byId.get(st.reviews.find((r) => r.id === i.taskId)?.taskId ?? "") : st.byId.get(i.taskId);
            const meta = st.doneRows.get(i.taskId);
            let extraNote: string | undefined;
            if (i.taskId.startsWith("craft-doc-")) {
              const pick = hashPick(solvedMediums, i.taskId + today);
              extraNote = pick ? `Today's pick: “${pick.title}” (${pick.module}). Write it in a plain doc first, then run it.` : "Pick any Medium you've solved.";
            }
            return (
              <TaskRow
                key={i.taskId}
                id={i.taskId}
                title={i.title}
                estMin={i.estMin}
                bucket={i.bucket}
                task={task}
                isReview={isReview}
                done={isItemDone(st, i.taskId)}
                skipped={meta?.skipped}
                confidence={meta?.confidence}
                carried={yesterdayIds.has(i.taskId)}
                bonus={i.bonus}
                extraNote={extraNote}
              />
            );
          })}
        </section>
      ))}

      {extraDone.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-sm font-semibold uppercase tracking-widest text-mint">Also done today</h2>
          {extraDone.map(([id, m]) => {
            const t = st.byId.get(id);
            return t ? <TaskRow key={id} id={id} title={t.title} estMin={t.estMin} bucket={t.bucket} task={t} done confidence={m.confidence} /> : null;
          })}
        </section>
      )}

      <section className="card space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Last 4 weeks</h2>
          <Legend />
        </div>
        <Heatmap days={stats.map((d) => ({ date: d.date, status: d.status, doneMin: d.doneMin, plannedMin: d.plannedMin, reason: d.override?.reason }))} />
      </section>
    </main>
  );
}
