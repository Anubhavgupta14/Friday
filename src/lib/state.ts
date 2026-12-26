// Data access: loads everything the planner needs and applies changes.
import { db } from "./db";
import { withDefaults } from "./defaults";
import { addDays, todayIn } from "./dates";
import { getSyllabus, PROBLEM_MIN } from "../data/syllabus";
import { PlanSimulator, capacityFor, evaluateDay, reviewsFor, type DayStatus } from "./planner";
import type { DayOverride, DayPlan, Focus, PlanItem, Review, Settings, Task, Difficulty } from "./types";

export const IMPORT_DATE = "2026-01-01"; // done_date used for bulk-imported progress (ignored in stats)

// ── Settings ──────────────────────────────────────────────────
export async function getSettings(): Promise<Settings> {
  const rows = await db()`select data from app_settings where id = 1`;
  return withDefaults((rows[0]?.data as Partial<Settings>) ?? null, process.env);
}

export async function saveSettings(next: Settings): Promise<void> {
  await db()`
    insert into app_settings (id, data, updated_at) values (1, ${db().json(next as never)}, now())
    on conflict (id) do update set data = excluded.data, updated_at = now()`;
}

/** Choose DSA or system design for one date. Only touches this key, never the other settings. */
export async function setFocus(date: string, focus: Focus): Promise<void> {
  const { focusPicks, timezone } = await getSettings();
  const keepFrom = addDays(todayIn(timezone), -14);
  const picks = Object.fromEntries(Object.entries({ ...focusPicks, [date]: focus }).filter(([d]) => d >= keepFrom));
  await db()`
    insert into app_settings (id, data, updated_at) values (1, ${db().json({ focusPicks: picks })}, now())
    on conflict (id) do update set data = app_settings.data || excluded.data, updated_at = now()`;
}

export async function today(): Promise<string> {
  const s = await getSettings();
  return todayIn(s.timezone);
}

// ── Loading ──────────────────────────────────────────────────
export interface LoadedState {
  settings: Settings;
  today: string;
  tasks: Task[];
  byId: Map<string, Task>;
  done: Map<string, string>;
  doneRows: Map<string, { date: string; confidence: number | null; skipped: boolean }>;
  reviews: Review[];
  overrides: Map<string, DayOverride>;
}

function customToTask(r: Record<string, unknown>): Task {
  const d = (r.difficulty as Difficulty | null) ?? undefined;
  const bucket = r.bucket === "sd" || r.bucket === "extra" ? r.bucket : "dsa";
  return {
    id: r.id as string,
    area: "custom",
    bucket,
    moduleId: "custom",
    module: (r.source as string) ? `Added · ${r.source}` : "Added by you",
    title: r.title as string,
    kind: r.slug ? "problem" : bucket === "sd" ? "design" : "practice",
    url: (r.url as string) ?? undefined,
    slug: (r.slug as string) ?? undefined,
    difficulty: d,
    estMin: Number(r.est_min),
    pattern: (r.pattern as string) ?? undefined,
    note: (r.note as string) ?? undefined,
    order: Number(r.sort_key),
  };
}

export async function loadState(): Promise<LoadedState> {
  const sql = db();
  const settings = await getSettings();
  const [doneRows, reviewRows, overrideRows, customRows] = await Promise.all([
    sql`select task_id, done_date, confidence, skipped from task_done`,
    sql`select id, task_id, stage, due_date, est_min, done_date from reviews`,
    sql`select date, status, capacity_min, reason from day_overrides where date >= ${addDays(todayIn(settings.timezone), -60)}`,
    sql`select * from custom_tasks order by sort_key`,
  ]);
  const { tasks: base } = getSyllabus({ includeAiVideos: settings.includeAiVideos });
  const tasks = [...base, ...customRows.map(customToTask)];
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const done = new Map<string, string>();
  const doneMeta = new Map<string, { date: string; confidence: number | null; skipped: boolean }>();
  for (const r of doneRows) {
    done.set(r.task_id, r.done_date);
    doneMeta.set(r.task_id, { date: r.done_date, confidence: r.confidence, skipped: r.skipped });
  }
  const reviews: Review[] = reviewRows.map((r) => ({
    id: r.id,
    taskId: r.task_id,
    stage: r.stage,
    dueDate: r.due_date,
    estMin: r.est_min,
    doneDate: r.done_date,
  }));
  const overrides = new Map<string, DayOverride>(
    overrideRows.map((r) => [r.date, { date: r.date, status: r.status, capacityMin: r.capacity_min, reason: r.reason }])
  );
  return { settings, today: todayIn(settings.timezone), tasks, byId, done, doneRows: doneMeta, reviews, overrides };
}

// ── Day plans ────────────────────────────────────────────────
export interface StoredPlan extends DayPlan {
  items: (PlanItem & { bonus?: boolean })[];
}

export async function getDayPlan(date: string): Promise<StoredPlan | null> {
  const rows = await db()`select date, items, planned_min, capacity_min from day_plans where date = ${date}`;
  if (!rows[0]) return null;
  return { date, items: rows[0].items, plannedMin: rows[0].planned_min, capacityMin: rows[0].capacity_min };
}

function computePlan(st: LoadedState, date: string, opts: { capacityMin?: number; focus?: Focus; reserved?: { id: string; date: string }[] } = {}): DayPlan {
  const sim = new PlanSimulator(st, opts.reserved ?? []);
  return sim.planDay(date, { capacityMin: opts.capacityMin, focus: opts.focus });
}

/** Today's frozen plan, creating it on first access. */
export async function ensureDayPlan(date: string, st?: LoadedState): Promise<StoredPlan> {
  const existing = await getDayPlan(date);
  if (existing) return existing;
  const state = st ?? (await loadState());
  const plan = computePlan(state, date);
  await db()`
    insert into day_plans (date, items, planned_min, capacity_min)
    values (${date}, ${db().json(plan.items as never)}, ${plan.plannedMin}, ${plan.capacityMin})
    on conflict (date) do nothing`;
  return (await getDayPlan(date))!;
}

/** Re-plan a day (after changing its capacity), keeping whatever is already done that day. */
export async function regenerateDayPlan(date: string): Promise<StoredPlan> {
  const st = await loadState();
  const old = await getDayPlan(date);
  const keep = (old?.items ?? []).filter((i) => isItemDone(st, i.taskId));
  const keptMin = keep.reduce((a, i) => a + i.estMin, 0);
  const cap = capacityFor(st, date);
  const fresh = computePlan(st, date, { capacityMin: Math.max(0, cap - keptMin) });
  fresh.capacityMin = cap;
  const items = [...keep.map((i) => ({ ...i, bonus: false })), ...fresh.items];
  const planned = items.reduce((a, i) => a + i.estMin, 0);
  await db()`
    insert into day_plans (date, items, planned_min, capacity_min, updated_at)
    values (${date}, ${db().json(items as never)}, ${planned}, ${fresh.capacityMin}, now())
    on conflict (date) do update set items = excluded.items, planned_min = excluded.planned_min,
      capacity_min = excluded.capacity_min, updated_at = now()`;
  return (await getDayPlan(date))!;
}

/** Pull more work (of either subject) into today without raising the bar used for accountability. */
export async function addMoreToday(date: string, minutes: number, focus?: Focus): Promise<number> {
  const st = await loadState();
  const plan = await ensureDayPlan(date, st);
  const reserved = plan.items.map((i) => ({ id: i.taskId, date }));
  const more = computePlan(st, date, { capacityMin: minutes, focus, reserved });
  if (!more.items.length) return 0;
  const items = [...plan.items, ...more.items.map((i) => ({ ...i, bonus: true }))];
  await db()`update day_plans set items = ${db().json(items as never)}, updated_at = now() where date = ${date}`;
  return more.items.length;
}

export function isItemDone(st: Pick<LoadedState, "done" | "reviews">, id: string): boolean {
  if (id.startsWith("rev:")) return !!st.reviews.find((r) => r.id === id)?.doneDate;
  return st.done.has(id);
}

// ── Completing work ──────────────────────────────────────────
export async function markDone(taskId: string, date: string, confidence?: 1 | 2 | 3): Promise<void> {
  const sql = db();
  if (taskId.startsWith("rev:")) {
    await sql`update reviews set done_date = ${date} where id = ${taskId} and done_date is null`;
    return;
  }
  const task = await findTask(taskId);
  if (!task) throw new Error(`Unknown task ${taskId}`);
  const reschedule = task.kind === "problem" && !!confidence;
  const revs = reschedule ? reviewsFor(task, date, confidence!) : [];
  const revRows = revs.map((r) => ({ id: r.id, task_id: r.taskId, stage: r.stage, due_date: r.dueDate, est_min: r.estMin }));
  // One round trip: record the completion and (for problems) reschedule its revisions.
  // Pending revisions not in the new schedule are dropped; the new ones are upserted.
  await sql`
    with done as (
      insert into task_done (task_id, done_date, confidence, skipped, est_min)
      values (${taskId}, ${date}, ${confidence ?? null}, false, ${task.estMin})
      on conflict (task_id) do update set done_date = excluded.done_date, confidence = excluded.confidence,
        skipped = false, est_min = excluded.est_min, done_at = now()
    ),
    revs as (
      select * from jsonb_to_recordset(${db().json(revRows)}::jsonb)
        as r(id text, task_id text, stage int, due_date date, est_min int)
    ),
    cleared as (
      delete from reviews
      where ${reschedule}::boolean and task_id = ${taskId} and done_date is null
        and id not in (select id from revs)
    )
    insert into reviews (id, task_id, stage, due_date, est_min)
    select id, task_id, stage, due_date, est_min from revs
    on conflict (id) do update set due_date = excluded.due_date, done_date = null`;
}

/** Look up one task without loading all progress: the syllabus is static, custom tasks need one query. */
async function findTask(taskId: string): Promise<Task | undefined> {
  const fromSheet = getSyllabus({ includeAiVideos: true }).byId.get(taskId);
  if (fromSheet) return fromSheet;
  const rows = await db()`select * from custom_tasks where id = ${taskId}`;
  return rows[0] ? customToTask(rows[0]) : undefined;
}

export async function skipTask(taskId: string, date: string): Promise<void> {
  await db()`
    insert into task_done (task_id, done_date, skipped, est_min) values (${taskId}, ${date}, true, 0)
    on conflict (task_id) do update set skipped = true, done_date = excluded.done_date, est_min = 0`;
}

export async function undoDone(id: string): Promise<void> {
  const sql = db();
  if (id.startsWith("rev:")) {
    await sql`update reviews set done_date = null where id = ${id}`;
    return;
  }
  await sql`
    with undone as (delete from task_done where task_id = ${id})
    delete from reviews where task_id = ${id} and done_date is null`;
}

/** Mark every task of sheet days 1..n as done (for progress made before using this app). */
export async function importSheetProgress(lastDay: number): Promise<number> {
  const st = await loadState();
  const ids = st.tasks.filter((t) => {
    const m = /^pwp-(\d+)-/.exec(t.id);
    return m && Number(m[1]) <= lastDay && t.bucket !== "ai" && !st.done.has(t.id);
  });
  for (const t of ids) {
    await db()`
      insert into task_done (task_id, done_date, confidence, skipped, est_min, note)
      values (${t.id}, ${IMPORT_DATE}, null, false, ${t.estMin}, 'imported')
      on conflict (task_id) do nothing`;
  }
  return ids.length;
}

// ── Days off / light days ────────────────────────────────────
export async function setOverride(date: string, status: "off" | "light", capacityMin: number, reason: string | null): Promise<void> {
  await db()`
    insert into day_overrides (date, status, capacity_min, reason) values (${date}, ${status}, ${status === "off" ? 0 : capacityMin}, ${reason})
    on conflict (date) do update set status = excluded.status, capacity_min = excluded.capacity_min, reason = excluded.reason, created_at = now()`;
}

export async function clearOverride(date: string): Promise<void> {
  await db()`delete from day_overrides where date = ${date}`;
}

export async function offDaysInWeek(weekStartDate: string): Promise<number> {
  const rows = await db()`
    select count(*)::int as n from day_overrides where status = 'off' and date between ${weekStartDate} and ${addDays(weekStartDate, 6)}`;
  return rows[0]?.n ?? 0;
}

// ── Custom tasks ─────────────────────────────────────────────
export async function addCustomTask(input: {
  title: string;
  url?: string | null;
  slug?: string | null;
  difficulty?: Difficulty | null;
  estMin?: number | null;
  pattern?: string | null;
  note?: string | null;
  source?: string | null;
  bucket?: "dsa" | "sd" | "extra";
}): Promise<string> {
  const id = `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const est = input.estMin ?? (input.difficulty ? PROBLEM_MIN[input.difficulty] : 40);
  const sortKey = -1e13 + Date.now(); // before every syllabus task, oldest first
  await db()`
    insert into custom_tasks (id, title, url, slug, difficulty, est_min, pattern, note, source, bucket, sort_key)
    values (${id}, ${input.title}, ${input.url ?? null}, ${input.slug ?? null}, ${input.difficulty ?? null}, ${est},
            ${input.pattern ?? null}, ${input.note ?? null}, ${input.source ?? null}, ${input.bucket ?? "dsa"}, ${sortKey})`;
  return id;
}

export async function deleteCustomTask(id: string): Promise<void> {
  await db()`delete from custom_tasks where id = ${id}`;
  await db()`delete from task_done where task_id = ${id}`;
}

// ── Day statistics ───────────────────────────────────────────
export interface DayStat {
  date: string;
  plannedMin: number;
  doneMin: number;
  status: DayStatus;
  ratio: number;
  override: DayOverride | null;
  plan: StoredPlan | null;
}

export async function dayStats(from: string, to: string, st?: LoadedState): Promise<DayStat[]> {
  const sql = db();
  const state = st ?? (await loadState());
  const [plans, overrides, doneSums, revSums] = await Promise.all([
    sql`select date, items, planned_min, capacity_min from day_plans where date between ${from} and ${to}`,
    sql`select date, status, capacity_min, reason from day_overrides where date between ${from} and ${to}`,
    sql`select done_date, sum(est_min)::int as m from task_done where not skipped and done_date between ${from} and ${to} group by done_date`,
    sql`select done_date, sum(est_min)::int as m from reviews where done_date between ${from} and ${to} group by done_date`,
  ]);
  const planBy = new Map(plans.map((p) => [p.date, { date: p.date, items: p.items, plannedMin: p.planned_min, capacityMin: p.capacity_min } as StoredPlan]));
  const ovBy = new Map(overrides.map((o) => [o.date, { date: o.date, status: o.status, capacityMin: o.capacity_min, reason: o.reason } as DayOverride]));
  const doneBy = new Map<string, number>();
  for (const r of [...doneSums, ...revSums]) doneBy.set(r.done_date, (doneBy.get(r.done_date) ?? 0) + Number(r.m));

  const out: DayStat[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const plan = planBy.get(d) ?? null;
    const override = ovBy.get(d) ?? null;
    const plannedMin = plan ? plan.plannedMin : 0;
    const doneMin = doneBy.get(d) ?? 0;
    const { status, ratio } = evaluateDay({
      date: d,
      today: state.today,
      plannedMin,
      doneMin,
      override,
      hasPlan: !!plan,
      settings: state.settings,
    });
    out.push({ date: d, plannedMin, doneMin, status, ratio, override, plan });
  }
  return out;
}

/** The first date the app was used (first stored plan), for stats windows. */
export async function firstPlanDate(): Promise<string | null> {
  const rows = await db()`select min(date) as d from day_plans`;
  return rows[0]?.d ?? null;
}
