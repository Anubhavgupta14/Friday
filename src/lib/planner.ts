// The adaptive planner. Pure functions only, so it can be unit-tested without a database.
//
// Idea: nothing about the future is stored. Each day's plan is computed from
//   (what's still undone) × (how many minutes that day has) × (how that day's minutes are split).
// Missed work therefore rolls forward automatically, and "can't study today" just sets that
// day's capacity to 0. Only today's plan is snapshotted, so it doesn't shift while you work
// and so the app can later check whether you did what was planned.

import { addDays, diffDays, weekdayOf } from "./dates";
import { REVIEW_MIN } from "../data/syllabus";
import type { Bucket, DayOverride, DayPlan, PlanItem, Review, Settings, Task } from "./types";

export interface PlannerState {
  settings: Settings;
  tasks: Task[];
  /** taskId → date done (includes skipped tasks) */
  done: Map<string, string>;
  reviews: Review[];
  overrides: Map<string, DayOverride>;
}

export interface PlanDayOptions {
  /** Keep the revision share reserved even if no reviews are due (used for projections). */
  reserveRev?: boolean;
  /** Override the day's capacity (e.g. "give me 45 more minutes"). */
  capacityMin?: number;
}

const FIT = 0.6; // take a task if at least 60% of its estimate fits in the remaining budget
const QUEUE_BUCKETS: Exclude<Bucket, "ai">[] = ["dsa", "sd", "extra"];

export function capacityFor(state: Pick<PlannerState, "settings" | "overrides">, date: string): number {
  const o = state.overrides.get(date);
  if (o) return o.status === "off" ? 0 : Math.max(0, o.capacityMin);
  return state.settings.capacity[weekdayOf(date)] ?? 0;
}

/** A forward simulation over days. Holds which tasks are already "reserved" for earlier days. */
export class PlanSimulator {
  private reserved = new Map<string, string>();
  private seriesLast = new Map<string, string>();
  private queues: Record<Exclude<Bucket, "ai">, Task[]>;

  constructor(private state: PlannerState, alreadyPlanned: { id: string; date: string }[] = []) {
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
      if (!gateDone && !(gateRes && gateRes < date)) return false;
    }
    if (t.series && t.spacingDays) {
      const last = this.seriesLast.get(t.series);
      if (last && diffDays(date, last) < t.spacingDays) return false;
    }
    return true;
  }

  planDay(date: string, opts: PlanDayOptions = {}): DayPlan {
    const capacityMin = opts.capacityMin ?? capacityFor(this.state, date);
    const plan: DayPlan = { date, capacityMin, plannedMin: 0, items: [] };
    if (capacityMin <= 0) return plan;

    const alloc = this.state.settings.allocation[weekdayOf(date)];
    const total = alloc.dsa + alloc.sd + alloc.extra + alloc.rev || 1;
    const budget: Record<Exclude<Bucket, "ai"> | "rev", number> = {
      rev: (capacityMin * alloc.rev) / total,
      dsa: (capacityMin * alloc.dsa) / total,
      sd: (capacityMin * alloc.sd) / total,
      extra: (capacityMin * alloc.extra) / total,
    };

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

    budget.rev = fillRev(budget.rev);
    for (const b of QUEUE_BUCKETS) budget[b] = fillQueue(b, budget[b]);

    // Pool leftover minutes and give them to whatever still has work, DSA first.
    let pool =
      Math.max(0, budget.dsa) + Math.max(0, budget.sd) + Math.max(0, budget.extra) + (opts.reserveRev ? 0 : Math.max(0, budget.rev));
    for (const b of QUEUE_BUCKETS) pool = fillQueue(b, pool);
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
