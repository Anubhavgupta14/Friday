// The adaptive planner. Pure functions only, so it can be unit-tested without a database.
//
// Idea: nothing about the future is stored. Each day's plan is computed from
//   (what's still undone) × (how many minutes that day has) × (how that day's minutes are split).
// Missed work therefore rolls forward automatically, and "can't study today" just sets that
// day's capacity to 0. Only today's plan is snapshotted, so it doesn't shift while you work
// and so the app can later check whether you did what was planned.
//
// Each day has one focus, DSA or system design, so a session is never split between the two.
// Weekdays set the default, your pick for a date wins, and if a week would fall short of its
// minimum system design sessions (missed, off, or switched to DSA) a later day takes over.

import { addDays, diffDays, weekdayOf, weekStart } from "./dates";
import { REVIEW_MIN } from "../data/syllabus";
import type { Bucket, DayOverride, DayPlan, Focus, PlanItem, Review, Settings, Task } from "./types";

export interface PlannerState {
  settings: Settings;
  tasks: Task[];
  /** taskId → date done (includes skipped tasks) */
  done: Map<string, string>;
  reviews: Review[];
  overrides: Map<string, DayOverride>;
  /** Real current date. Days before it count as system design sessions only if work was done. */
  today?: string;
  /** Used to tell skipped tasks from finished ones */
  doneRows?: Map<string, { skipped: boolean }>;
}

export interface PlanDayOptions {
  /** Plan this subject instead of the day's own focus. */
  focus?: Focus;
  /** Keep the revision share reserved even if no reviews are due (used for projections). */
  reserveRev?: boolean;
  /** Override the day's capacity (e.g. "give me 45 more minutes"). */
  capacityMin?: number;
}

const FIT = 0.6; // take a task if at least 60% of its estimate fits in the remaining budget

export function capacityFor(state: Pick<PlannerState, "settings" | "overrides">, date: string): number {
  const o = state.overrides.get(date);
  if (o) return o.status === "off" ? 0 : Math.max(0, o.capacityMin);
  return state.settings.capacity[weekdayOf(date)] ?? 0;
}

/** Minutes of finished system design that make a day count as a session. */
export const SD_SESSION_MIN = 30;

export interface WeekFocus {
  /** focus for each date, Monday to Sunday */
  days: Map<string, Focus>;
  /** dates that are (or will be) system design sessions */
  sessions: string[];
  min: number;
}

function sdMinutesByDate(state: PlannerState): Map<string, number> {
  const out = new Map<string, number>();
  for (const t of state.tasks) {
    const date = t.bucket === "sd" ? state.done.get(t.id) : undefined;
    if (date && !state.doneRows?.get(t.id)?.skipped) out.set(date, (out.get(date) ?? 0) + t.estMin);
  }
  return out;
}

/** Decide DSA or system design for every day of the week containing `date`. */
export function weekFocus(state: PlannerState, date: string, sdDone = sdMinutesByDate(state)): WeekFocus {
  const { sdDays, sdMinPerWeek: min, focusPicks } = state.settings;
  const start = weekStart(date);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const days = new Map<string, Focus>(dates.map((d) => [d, focusPicks[d] ?? (sdDays.includes(weekdayOf(d)) ? "sd" : "dsa")]));
  const isPast = (d: string) => !!state.today && d < state.today;
  const didSession = (d: string) => (sdDone.get(d) ?? 0) >= SD_SESSION_MIN;
  const isSession = (d: string) => didSession(d) || (!isPast(d) && days.get(d) === "sd" && capacityFor(state, d) > 0);

  // Short of the minimum: hand over free days, longest first. Today goes last, since it may have started.
  const spare = dates
    .filter((d) => !isPast(d) && !isSession(d) && !focusPicks[d] && capacityFor(state, d) > 0)
    .sort((a, b) => Number(a === state.today) - Number(b === state.today) || capacityFor(state, b) - capacityFor(state, a) || (a < b ? -1 : 1));
  for (const d of spare) {
    if (dates.filter(isSession).length >= min) break;
    days.set(d, "sd");
  }
  return { days, sessions: dates.filter(isSession), min };
}

/** What a stored plan is about, judged by its items. Null when it mixes both or has neither. */
export function planFocus(plan: Pick<DayPlan, "items">): Focus | null {
  const sd = plan.items.some((i) => i.bucket === "sd");
  const dsa = plan.items.some((i) => i.bucket === "dsa");
  return sd === dsa ? null : sd ? "sd" : "dsa";
}

/** A forward simulation over days. Holds which tasks are already "reserved" for earlier days. */
export class PlanSimulator {
  private reserved = new Map<string, string>();
  private seriesLast = new Map<string, string>();
  private queues: Record<Exclude<Bucket, "ai">, Task[]>;
  private weeks = new Map<string, WeekFocus>();
  private sdDone: Map<string, number>;

  constructor(private state: PlannerState, alreadyPlanned: { id: string; date: string }[] = []) {
    this.sdDone = sdMinutesByDate(state);
    const sorted = [...state.tasks].sort((a, b) => a.order - b.order);
    this.queues = {
      dsa: sorted.filter((t) => t.bucket === "dsa"),
      sd: sorted.filter((t) => t.bucket === "sd"),
      extra: sorted.filter((t) => t.bucket === "extra"),
    };
    const byId = new Map(state.tasks.map((t) => [t.id, t]));
    for (const [id, date] of state.done) {
      const s = byId.get(id)?.series;
      if (s && (!this.seriesLast.has(s) || this.seriesLast.get(s)! < date)) this.seriesLast.set(s, date);
    }
    for (const p of alreadyPlanned) this.reserve(p.id, p.date, byId.get(p.id));
  }

  private reserve(id: string, date: string, task?: Task) {
    this.reserved.set(id, date);
    if (task?.series) {
      const prev = this.seriesLast.get(task.series);
      if (!prev || prev < date) this.seriesLast.set(task.series, date);
    }
  }

  focusFor(date: string): Focus {
    const key = weekStart(date);
    let week = this.weeks.get(key);
    if (!week) this.weeks.set(key, (week = weekFocus(this.state, date, this.sdDone)));
    return week.days.get(date)!;
  }

  isDoneOrReserved(id: string): boolean {
    return this.state.done.has(id) || this.reserved.has(id);
  }

  private eligible(t: Task, date: string): boolean {
    if (t.bucket === "ai") return false;
    if (this.state.done.has(t.id) || this.reserved.has(t.id)) return false;
    if (t.notBefore && t.notBefore > date) return false;
    if (t.gate) {
      const gateDone = this.state.done.has(t.gate);
      const gateRes = this.reserved.get(t.gate);
      if (!gateDone && !(gateRes && (gateRes < date || (t.gateSameDay && gateRes === date)))) return false;
    }
    if (t.series && t.spacingDays) {
      const last = this.seriesLast.get(t.series);
      if (last && diffDays(date, last) < t.spacingDays) return false;
    }
    return true;
  }

  planDay(date: string, opts: PlanDayOptions = {}): DayPlan {
    const capacityMin = opts.capacityMin ?? capacityFor(this.state, date);
    let focus = opts.focus ?? this.focusFor(date);
    const plan: DayPlan = { date, capacityMin, plannedMin: 0, focus, items: [] };
    if (capacityMin <= 0) return plan;

    // Once the system design course is finished, its days become DSA days.
    const hasWork = (b: Focus) => this.queues[b].some((t) => this.eligible(t, date));
    if (focus === "sd" && !hasWork("sd")) plan.focus = focus = "dsa";

    const take = (item: PlanItem, task?: Task) => {
      plan.items.push(item);
      plan.plannedMin += item.estMin;
      this.reserve(item.taskId, date, task);
    };

    // Revision first: overdue reviews are the cheapest way to make practice stick.
    const dueReviews = this.state.reviews
      .filter((r) => !r.doneDate && r.dueDate <= date && !this.reserved.has(r.id))
      .sort((a, b) => (a.dueDate === b.dueDate ? a.stage - b.stage : a.dueDate < b.dueDate ? -1 : 1));
    const byId = new Map(this.state.tasks.map((t) => [t.id, t]));
    const fillRev = (remaining: number): number => {
      for (const r of dueReviews) {
        if (this.reserved.has(r.id)) continue;
        if (remaining < r.estMin * FIT) break;
        const t = byId.get(r.taskId);
        take({ taskId: r.id, title: `Revise: ${t?.title ?? r.taskId}`, estMin: r.estMin, bucket: "rev", isReview: true });
        remaining -= r.estMin;
      }
      return remaining;
    };

    const fillQueue = (bucket: Exclude<Bucket, "ai">, remaining: number): number => {
      for (const t of this.queues[bucket]) {
        if (remaining <= 0) break;
        if (!this.eligible(t, date)) continue;
        if (remaining < t.estMin * FIT) {
          if (bucket === "extra") continue; // extra items are independent; look for a smaller one
          break; // DSA and SD are sequential: don't skip ahead
        }
        take({ taskId: t.id, title: t.title, estMin: t.estMin, bucket }, t);
        remaining -= t.estMin;
      }
      return remaining;
    };

    if (focus === "sd") {
      const left = fillQueue("sd", capacityMin);
      if (!hasWork("sd")) fillQueue("dsa", left);
      return plan;
    }

    const alloc = this.state.settings.allocation[weekdayOf(date)];
    const total = alloc.dsa + alloc.extra + alloc.rev;
    const share = (x: number) => (total > 0 ? (capacityMin * x) / total : 0);
    const rev = fillRev(share(alloc.rev));
    const dsa = fillQueue("dsa", total > 0 ? share(alloc.dsa) : capacityMin);
    const extra = fillQueue("extra", share(alloc.extra));

    // Pool leftover minutes and give them to whatever still has work, DSA first.
    let pool = Math.max(0, dsa) + Math.max(0, extra) + (opts.reserveRev ? 0 : Math.max(0, rev));
    pool = fillQueue("dsa", pool);
    pool = fillQueue("extra", pool);
    if (!hasWork("dsa")) pool = fillQueue("sd", pool);
    if (!opts.reserveRev) fillRev(pool);

    return plan;
  }
}

/** Plan a run of days starting at `start`. Used for the "next 14 days" view. */
export function planRange(state: PlannerState, start: string, days: number, alreadyPlanned: { id: string; date: string }[] = [], firstDayPlan?: DayPlan): DayPlan[] {
  const sim = new PlanSimulator(state, alreadyPlanned);
  const out: DayPlan[] = [];
  for (let i = 0; i < days; i++) {
    const date = addDays(start, i);
    if (i === 0 && firstDayPlan) {
      out.push(firstDayPlan);
      continue;
    }
    out.push(sim.planDay(date, { reserveRev: true }));
  }
  return out;
}

export interface Readiness {
  readyDate: string | null;
  requiredTotalMin: number;
  requiredDoneMin: number;
  pct: number;
  daysVsTarget: number | null; // negative = ahead, positive = behind
  extraMinPerDay: number; // how many more minutes/day would roughly close the gap
}

export function isRequired(t: Task): boolean {
  return !t.optional && t.bucket !== "ai";
}

/** Simulate forward until every required task is planned. */
export function projectReadiness(state: PlannerState, today: string, todayPlan?: DayPlan): Readiness {
  const required = state.tasks.filter(isRequired);
  const requiredTotalMin = required.reduce((a, t) => a + t.estMin, 0);
  const requiredDoneMin = required.filter((t) => state.done.has(t.id)).reduce((a, t) => a + t.estMin, 0);
  const pct = requiredTotalMin ? requiredDoneMin / requiredTotalMin : 1;

  const alreadyPlanned = (todayPlan?.items ?? []).filter((i) => !i.isReview).map((i) => ({ id: i.taskId, date: today }));
  const sim = new PlanSimulator(state, alreadyPlanned);
  const remaining = () => required.filter((t) => !sim.isDoneOrReserved(t.id)).length;

  let readyDate: string | null = remaining() === 0 ? today : null;
  for (let i = 1; !readyDate && i <= 900; i++) {
    const date = addDays(today, i);
    sim.planDay(date, { reserveRev: true });
    if (remaining() === 0) readyDate = date;
  }

  const target = state.settings.targetDate;
  const daysVsTarget = readyDate ? diffDays(readyDate, target) : null;
  let extraMinPerDay = 0;
  if (daysVsTarget !== null && daysVsTarget > 0) {
    const daysLeft = Math.max(1, diffDays(target, today));
    const avgCap = Object.values(state.settings.capacity).reduce((a, b) => a + b, 0) / 7;
    extraMinPerDay = Math.ceil((daysVsTarget * avgCap) / daysLeft / 5) * 5;
  } else if (daysVsTarget === null) {
    extraMinPerDay = 60;
  }
  return { readyDate, requiredTotalMin, requiredDoneMin, pct, daysVsTarget, extraMinPerDay };
}

/** Spaced-repetition schedule for a solved problem, based on how it went. */
export function reviewsFor(task: Task, doneDate: string, confidence: 1 | 2 | 3): Review[] {
  if (task.kind !== "problem") return [];
  const d = task.difficulty ?? "M";
  const intervals =
    confidence === 3 ? (d === "E" ? [14] : [7, 30]) : confidence === 2 ? [3, 10, 30] : [2, 7, 21, 45];
  return intervals.map((days, i) => ({
    id: `rev:${task.id}:${i + 1}`,
    taskId: task.id,
    stage: i + 1,
    dueDate: addDays(doneDate, days),
    estMin: REVIEW_MIN[d],
    doneDate: null,
  }));
}

export type DayStatus = "done" | "partial" | "missed" | "off" | "rest" | "pending" | "noplan";

/** Classify a day from what was planned vs. done. */
export function evaluateDay(args: {
  date: string;
  today: string;
  plannedMin: number;
  doneMin: number;
  override?: DayOverride | null;
  hasPlan: boolean;
  settings: Settings;
}): { status: DayStatus; ratio: number } {
  const { date, today, plannedMin, doneMin, override, hasPlan, settings } = args;
  if (override?.status === "off") return { status: "off", ratio: 0 };
  if (!hasPlan) {
    if (doneMin > 0) return { status: "done", ratio: 1 };
    return { status: date >= today ? "pending" : "noplan", ratio: 0 };
  }
  if (plannedMin <= 0) return { status: "rest", ratio: 1 };
  const ratio = doneMin / plannedMin;
  if (ratio >= settings.partialThreshold) return { status: "done", ratio };
  if (date >= today) return { status: "pending", ratio };
  if (ratio >= settings.missThreshold) return { status: "partial", ratio };
  return { status: "missed", ratio };
}

/** Consecutive good days ending yesterday (or today if today is already done). Off/rest days are neutral. */
export function streak(days: { date: string; status: DayStatus }[], today: string): number {
  const sorted = [...days].sort((a, b) => (a.date < b.date ? 1 : -1));
  let n = 0;
  for (const d of sorted) {
    if (d.date > today) continue;
    if (d.date === today) {
      if (d.status === "done") n++;
      continue;
    }
    if (d.status === "done") n++;
    else if (d.status === "off" || d.status === "rest") continue;
    else break;
  }
  return n;
}
