import Link from "next/link";
import { formatDay, formatMinutes } from "@/lib/dates";
import { ensureDayPlan, loadState } from "@/lib/state";
import { planFocus, planRange } from "@/lib/planner";
import { BUCKET_STYLE, Diff, ProgressBar } from "@/components/ui";
import { FocusToggle } from "@/components/FocusSwitch";
import { SubmitButton } from "@/components/SubmitButton";
import { tutorHref } from "@/components/TaskRow";
import { addCustomAction, completeTask, deleteCustomAction, importProgressAction, undoTask } from "@/app/actions";
import { GS_PLAYLIST } from "@/data/system-design";
import type { Task } from "@/lib/types";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "dsa", label: "DSA (sheet + Google pack)" },
  { key: "sd", label: "System design" },
  { key: "extra", label: "Craft · G&L · Mocks" },
  { key: "custom", label: "Added" },
  { key: "ai", label: "AI videos (optional)" },
] as const;

export default async function PlanPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab = "dsa" } = await searchParams;
  const st = await loadState();
  const todayPlan = await ensureDayPlan(st.today, st);
  const reserved = todayPlan.items.map((i) => ({ id: i.taskId, date: st.today }));
  const days = planRange(st, st.today, 14, reserved, todayPlan);

  const inTab = (t: Task) => (tab === "custom" ? t.area === "custom" : tab === "ai" ? t.bucket === "ai" : t.bucket === tab && t.area !== "custom");
  const tasks = st.tasks.filter(inTab).sort((a, b) => a.order - b.order);
  const modules: { id: string; name: string; tasks: Task[] }[] = [];
  for (const t of tasks) {
    const last = modules[modules.length - 1];
    if (last && last.id === t.moduleId) last.tasks.push(t);
    else modules.push({ id: t.moduleId, name: t.module, tasks: [t] });
  }
  const firstOpen = modules.find((m) => m.tasks.some((t) => !st.done.has(t.id)))?.id;

  return (
    <main className="space-y-10">
      <section>
        <div className="eyebrow">Next two weeks</div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">The plan adapts as you go</h1>
        <p className="mt-2 max-w-2xl text-soft">
          Only today is fixed. Every other day is recalculated from what&apos;s still undone, so a missed day just pushes everything back, and finishing early pulls work forward. Each day is all DSA or all system design, with at least {st.settings.sdMinPerWeek} system design days a week.
        </p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {days.map((d) => {
            const focus = d.date === st.today ? st.settings.focusPicks[d.date] ?? planFocus(d) : d.focus;
            return (
            <div key={d.date} className={`card p-3 ${d.date === st.today ? "border-pink/50" : ""}`}>
              <div className="flex items-baseline justify-between">
                <span className="font-semibold">
                  {d.date === st.today ? "Today" : formatDay(d.date)}
                </span>
                <span className="meta">{d.capacityMin ? `${formatMinutes(d.plannedMin)} / ${formatMinutes(d.capacityMin)}` : "off"}</span>
              </div>
              {d.capacityMin > 0 && focus && (
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold" style={{ color: BUCKET_STYLE[focus].color }}>
                    {BUCKET_STYLE[focus].label}
                  </span>
                  <FocusToggle date={d.date} focus={focus} />
                </div>
              )}
              <ul className="mt-2 space-y-1">
                {d.items.map((i) => (
                  <li key={i.taskId} className="flex gap-2 text-[13px] leading-snug">
                    <span className="mt-1.5 inline-block h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: (BUCKET_STYLE[i.bucket] ?? BUCKET_STYLE.dsa).color }} />
                    <span className="text-soft">{i.title}</span>
                  </li>
                ))}
                {d.capacityMin > 0 && d.date !== st.today && focus === "dsa" && <li className="meta text-[11px]">+ revisions that come due</li>}
              </ul>
            </div>
            );
          })}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2">
        <form action={importProgressAction} className="card space-y-3 p-4">
          <h2 className="font-semibold">Already did part of Pratyush&apos;s sheet?</h2>
          <p className="text-sm text-mute">Marks every video and problem from day 1 to the day you enter as done. Then tick any extras below.</p>
          <div className="flex items-center gap-2">
            <span className="text-sm">Days 1 to</span>
            <input name="lastDay" type="number" min={1} max={60} defaultValue={5} className="input w-20" />
            <SubmitButton className="btn">Mark done</SubmitButton>
          </div>
        </form>
        <form action={addCustomAction} className="card space-y-2 p-4">
          <h2 className="font-semibold">Add your own task</h2>
          <p className="text-sm text-mute">It goes to the front of your DSA queue.</p>
          <input name="title" className="input" placeholder="e.g. LeetCode weekly contest, or a problem name" required maxLength={200} />
          <input name="url" className="input" placeholder="LeetCode / article URL (optional)" />
          <div className="flex gap-2">
            <select name="difficulty" className="input" defaultValue="">
              <option value="">Not a problem</option>
              <option value="E">Easy</option>
              <option value="M">Medium</option>
              <option value="H">Hard</option>
            </select>
            <input name="estMin" type="number" min={5} max={300} className="input" placeholder="Minutes" />
          </div>
          <SubmitButton className="btn btn-primary">Add to plan</SubmitButton>
        </form>
      </section>

      <section>
        <div className="eyebrow">Full syllabus</div>
        <div className="mt-3 flex flex-wrap gap-2">
          {TABS.map((t) => (
            <Link key={t.key} href={`/plan?tab=${t.key}`} className={`btn btn-sm ${tab === t.key ? "btn-primary" : ""}`}>
              {t.label}
            </Link>
          ))}
        </div>
        {tab === "ai" && <p className="mt-3 text-sm text-mute">These are the AI-engineering videos from the sheet. They&apos;re skipped by default since you already build RAG and agents at work. Turn them on in Settings if you want them scheduled.</p>}
        {tab === "sd" && (
          <p className="mt-3 max-w-2xl text-sm text-mute">
            Follows{" "}
            <a className="underline" href={GS_PLAYLIST} target="_blank" rel="noreferrer">
              Gaurav Sen&apos;s System Design Playlist
            </a>
            . Each session is his video, extra reading on what it skips, and interview questions. Full designs start once you&apos;ve seen the pieces they need.
          </p>
        )}
        <div className="mt-4 space-y-2">
          {modules.length === 0 && <p className="text-mute">Nothing here yet.</p>}
          {modules.map((m) => {
            const doneN = m.tasks.filter((t) => st.done.has(t.id)).length;
            const mins = m.tasks.reduce((a, t) => a + t.estMin, 0);
            return (
              <details key={m.id} className="card" open={m.id === firstOpen}>
                <summary className="flex cursor-pointer list-none items-center gap-3 p-3">
                  <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg text-xs font-bold ${doneN === m.tasks.length ? "bg-mint text-ink" : "bg-panel2 text-soft"}`}>
                    {doneN === m.tasks.length ? "✓" : `${doneN}/${m.tasks.length}`}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block font-medium ${doneN === m.tasks.length ? "text-mute line-through" : ""}`}>{m.name}</span>
                    <span className="meta">{m.tasks.length} items · {formatMinutes(mins)}</span>
                  </span>
                  <span className="hidden w-24 sm:block">
                    <ProgressBar value={doneN / m.tasks.length} color="var(--color-mint)" />
                  </span>
                </summary>
                <ul className="divide-y divide-line border-t border-line">
                  {m.tasks.map((t) => {
                    const done = st.done.has(t.id);
                    const tutor = tutorHref(t.id, t);
                    return (
                      <li key={t.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2">
                        <form action={done ? undoTask : completeTask}>
                          <input type="hidden" name="id" value={t.id} />
                          {!done && t.kind === "problem" && <input type="hidden" name="confidence" value="2" />}
                          <button className={`grid h-5 w-5 place-items-center rounded border ${done ? "border-mint bg-mint text-ink" : "border-line hover:border-mint"}`} title={done ? "Undo" : "Mark done"}>
                            {done ? "✓" : ""}
                          </button>
                        </form>
                        <span className={`min-w-0 flex-1 text-sm ${done ? "text-mute line-through" : ""}`}>
                          {t.url ? (
                            <a href={t.url} target="_blank" rel="noreferrer" className="hover:text-pink">
                              {t.title}
                            </a>
                          ) : (
                            t.title
                          )}
                          {t.questions && (
                            <details className="mt-1 text-[13px] text-mute">
                              <summary className="cursor-pointer">{t.questions.length} questions</summary>
                              <ol className="mt-1 list-decimal space-y-1 pl-5">
                                {t.questions.map((q) => (
                                  <li key={q}>{q}</li>
                                ))}
                              </ol>
                            </details>
                          )}
                        </span>
                        <Diff d={t.difficulty} />
                        <span className="meta">{formatMinutes(t.estMin)}</span>
                        {tutor && (
                          <Link href={tutor} className="meta text-pink hover:underline">
                            tutor
                          </Link>
                        )}
                        {t.area === "custom" && (
                          <form action={deleteCustomAction}>
                            <input type="hidden" name="id" value={t.id} />
                            <button className="meta hover:text-red">remove</button>
                          </form>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </details>
            );
          })}
        </div>
        <p className="meta mt-4">
          DSA spine: {" "}
          <a className="underline" href="https://perryvegehan.github.io/PWP_2_Months/" target="_blank" rel="noreferrer">
            60-Day Placement Sprint
          </a>{" "}
          by Padho with Pratyush. Ticking a problem on this page counts it as &quot;solved with hints&quot; and schedules its revisions.
        </p>
      </section>
    </main>
  );
}
