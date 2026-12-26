import { test } from "node:test";
import assert from "node:assert/strict";
import { getSyllabus } from "../src/data/syllabus";
import { DEFAULT_SETTINGS } from "../src/lib/defaults";
import { PlanSimulator, evaluateDay, planRange, projectReadiness, reviewsFor, streak, type PlannerState } from "../src/lib/planner";
import { addDays, weekdayOf, todayIn } from "../src/lib/dates";
import type { DayOverride } from "../src/lib/types";

const { tasks, byId } = getSyllabus({ includeAiVideos: false });

function freshState(extra: Partial<PlannerState> = {}): PlannerState {
  return { settings: DEFAULT_SETTINGS, tasks, done: new Map(), reviews: [], overrides: new Map(), ...extra };
}

test("syllabus has the full sheet plus extra tracks and unique ids", () => {
  const ids = new Set(tasks.map((t) => t.id));
  assert.equal(ids.size, tasks.length, "duplicate task ids");
  assert.equal(tasks.filter((t) => t.id.startsWith("pwp-") && t.kind === "problem").length, 186);
  assert.equal(tasks.filter((t) => t.id.startsWith("pwp-") && t.kind === "video").length, 161);
  for (const t of tasks) if (t.gate) assert.ok(byId.has(t.gate), `gate ${t.gate} of ${t.id} doesn't exist`);
});

test("AI videos are excluded unless enabled", () => {
  const sim = new PlanSimulator(freshState());
  const plans = Array.from({ length: 60 }, (_, i) => sim.planDay(addDays("2027-01-04", i)));
  assert.ok(plans.every((p) => p.items.every((i) => !i.title.startsWith("AI track"))));
});

test("weekday plan fits ~2h and follows sheet order", () => {
  const sim = new PlanSimulator(freshState());
  const p = sim.planDay("2026-12-08"); // Tuesday, a DSA day
  assert.equal(weekdayOf("2026-12-08"), "tue");
  assert.equal(p.capacityMin, 120);
  assert.ok(p.plannedMin >= 90 && p.plannedMin <= 150, `planned ${p.plannedMin}`);
  assert.equal(p.items[0].taskId, "pwp-1-v1");
});

test("Saturday gets more time and is a system design day", () => {
  const sim = new PlanSimulator(freshState());
  const sat = sim.planDay("2026-12-12");
  assert.equal(sat.capacityMin, 210);
  assert.ok(sat.items.some((i) => i.bucket === "sd"), "no system design on Saturday");
});

test("a day off plans nothing and work rolls to the next day", () => {
  const overrides = new Map<string, DayOverride>([["2026-12-09", { date: "2026-12-09", status: "off", capacityMin: 0 }]]);
  const sim = new PlanSimulator(freshState({ overrides }));
  assert.equal(sim.planDay("2026-12-09").items.length, 0);
  assert.equal(sim.planDay("2026-12-10").items[0].taskId, "pwp-1-v1");
});

test("missed work reappears first in the next plan", () => {
  const s1 = new PlanSimulator(freshState());
  const day1 = s1.planDay("2026-12-10");
  // Nothing was done; a fresh simulation for the next day starts from the same place.
  const s2 = new PlanSimulator(freshState());
  const day2 = s2.planDay("2026-12-11");
  assert.equal(day2.items[0].taskId, day1.items[0].taskId);
});

test("finishing tasks moves the queue forward", () => {
  const done = new Map(tasks.filter((t) => /^pwp-[1-5]-/.test(t.id)).map((t) => [t.id, "2026-12-08"]));
  const p = new PlanSimulator(freshState({ done })).planDay("2026-12-10");
  assert.equal(p.items[0].taskId, "pwp-6-v1");
});

test("gated items wait for their gate", () => {
  const sim = new PlanSimulator(freshState());
  const all = Array.from({ length: 30 }, (_, i) => sim.planDay(addDays("2026-12-09", i))).flatMap((p) => p.items.map((i) => i.taskId));
  assert.ok(!all.includes("craft-impl-heap"), "heap implementation appeared before heaps were learned");
  assert.ok(!all.includes("sd-url-shortener-b") || all.indexOf("sd-url-shortener-a") < all.indexOf("sd-url-shortener-b"));
});

test("series items are spaced out", () => {
  const sim = new PlanSimulator(freshState());
  const dates: string[] = [];
  for (let i = 0; i < 60; i++) {
    const d = addDays("2026-12-09", i);
    if (sim.planDay(d).items.some((x) => x.taskId.startsWith("craft-doc-"))) dates.push(d);
  }
  assert.ok(dates.length >= 5);
  for (let i = 1; i < dates.length; i++) {
    const gap = (Date.parse(dates[i]) - Date.parse(dates[i - 1])) / 86400000;
    assert.ok(gap >= 6, `doc reps ${gap} days apart`);
  }
});

test("due reviews are scheduled first", () => {
  const t = byId.get("pwp-7-p1")!;
  const reviews = reviewsFor(t, "2026-12-01", 1);
  assert.deepEqual(reviews.map((r) => r.dueDate), ["2026-12-03", "2026-12-08", "2026-12-22", "2027-01-15"]);
  const p = new PlanSimulator(freshState({ reviews })).planDay("2026-12-10");
  assert.equal(p.items[0].isReview, true);
  assert.equal(p.items.filter((i) => i.isReview).length, 2);
});

test("readiness projection lands before the July 2027 target from a fresh start", () => {
  const done = new Map(tasks.filter((t) => /^pwp-[1-5]-/.test(t.id)).map((t) => [t.id, "2026-12-08"]));
  const r = projectReadiness(freshState({ done }), "2026-12-08");
  assert.ok(r.readyDate && r.readyDate <= "2027-07-01", `ready ${r.readyDate}`);
  assert.ok(r.pct > 0 && r.pct < 0.1);
});

test("less capacity pushes the ready date out", () => {
  const lazy = { ...DEFAULT_SETTINGS, capacity: { ...DEFAULT_SETTINGS.capacity, mon: 60, tue: 60, wed: 60, thu: 60, fri: 60 } };
  const a = projectReadiness(freshState(), "2026-12-08");
  const b = projectReadiness(freshState({ settings: lazy }), "2026-12-08");
  assert.ok(b.readyDate! > a.readyDate!);
  assert.ok(b.extraMinPerDay > 0);
});

test("planRange returns consecutive days", () => {
  const days = planRange(freshState(), "2026-12-09", 14);
  assert.equal(days.length, 14);
  assert.equal(days[13].date, "2026-12-22");
});

test("day evaluation and streaks", () => {
  const s = DEFAULT_SETTINGS;
  const ev = (planned: number, done: number, date = "2026-12-01") => evaluateDay({ date, today: "2026-12-09", plannedMin: planned, doneMin: done, hasPlan: true, settings: s }).status;
  assert.equal(ev(120, 110), "done");
  assert.equal(ev(120, 60), "partial");
  assert.equal(ev(120, 20), "missed");
  assert.equal(ev(120, 0, "2026-12-09"), "pending");
  assert.equal(
    evaluateDay({ date: "2026-12-01", today: "2026-12-09", plannedMin: 0, doneMin: 0, hasPlan: true, settings: s, override: { date: "2026-12-01", status: "off", capacityMin: 0 } }).status,
    "off"
  );
  const days = [
    { date: "2026-12-08", status: "done" as const },
    { date: "2026-12-07", status: "off" as const },
    { date: "2026-12-06", status: "done" as const },
    { date: "2026-12-05", status: "missed" as const },
    { date: "2026-12-04", status: "done" as const },
  ];
  assert.equal(streak(days, "2026-12-09"), 2);
});

test("time zone helper returns IST date", () => {
  // 20:00 UTC on Dec 8 is 01:30 on Dec 9 in India
  assert.equal(todayIn("Asia/Kolkata", new Date("2026-12-08T20:00:00Z")), "2026-12-09");
});
