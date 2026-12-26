import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { getSyllabus } from "../src/data/syllabus";
import { DEFAULT_SETTINGS, withDefaults } from "../src/lib/defaults";
import { PlanSimulator, planFocus, weekFocus, type PlannerState } from "../src/lib/planner";
import { addDays, weekdayOf } from "../src/lib/dates";
import type { DayOverride, Focus, Settings } from "../src/lib/types";

const { tasks, byId } = getSyllabus({ includeAiVideos: false });
const sd = tasks.filter((t) => t.bucket === "sd");
const MON = "2027-01-04";

function state(extra: Partial<PlannerState> = {}, settings: Partial<Settings> = {}): PlannerState {
  return { settings: { ...DEFAULT_SETTINGS, ...settings }, tasks, done: new Map(), reviews: [], overrides: new Map(), ...extra };
}
const weekdays = (dates: string[]) => dates.map(weekdayOf);

test("every task id from before the revamp still exists, so saved progress keeps counting", () => {
  const legacy: string[] = JSON.parse(readFileSync(new URL("./legacy-ids.json", import.meta.url), "utf8"));
  assert.deepEqual(legacy.filter((id) => !byId.has(id)), []);
  const bucketOf = (id: string) => byId.get(id)!.bucket;
  assert.ok(legacy.filter((id) => id.startsWith("sd-")).every((id) => bucketOf(id) === "sd"));
});

test("the course follows Gaurav Sen's playlist order, except estimation (#19) comes early", () => {
  const order = sd.filter((t) => t.id.startsWith("sd-gs-")).map((t) => Number(t.id.slice(6)));
  assert.equal(order.length, 25);
  assert.deepEqual(order.filter((n) => n !== 19), Array.from({ length: 25 }, (_, i) => i + 1).filter((n) => n !== 19));
  assert.ok(sd.findIndex((t) => t.id === "sd-gs-19") < sd.findIndex((t) => t.kind === "design"));
});

test("every system design item is usable: no YouTube searches, quizzes have questions", () => {
  assert.ok(sd.every((t) => !t.url?.includes("results?search_query")));
  for (const t of sd.filter((x) => x.kind === "quiz")) assert.ok(t.questions!.length >= 4, t.id);
  for (const t of sd.filter((x) => x.kind === "learn" || x.kind === "video")) assert.ok(t.url, `${t.id} has no link`);
});

test("a day is all DSA or all system design, never both", () => {
  const sim = new PlanSimulator(state());
  for (let i = 0; i < 56; i++) {
    const p = sim.planDay(addDays(MON, i));
    assert.notEqual(planFocus(p), null, `${p.date} is mixed or empty`);
    assert.equal(planFocus(p), p.focus);
    if (p.focus === "sd") assert.ok(p.items.every((x) => x.bucket === "sd"));
  }
});

test("system design gets Wednesday and Saturday by default", () => {
  assert.deepEqual(weekdays(weekFocus(state(), MON).sessions), ["wed", "sat"]);
});

test("switching a system design day to DSA moves the session to another day", () => {
  const wf = weekFocus(state({}, { focusPicks: { "2027-01-06": "dsa" } }), MON);
  assert.deepEqual(weekdays(wf.sessions), ["sat", "sun"]);
});

test("a missed system design day is made up later the same week", () => {
  const wf = weekFocus(state({ today: "2027-01-07" }), MON); // Thursday, nothing done on Wednesday
  assert.deepEqual(weekdays(wf.sessions), ["sat", "sun"]);
  const did = weekFocus(state({ today: "2027-01-07", done: new Map([["sd-networking", "2027-01-06"]]) }), MON);
  assert.deepEqual(weekdays(did.sessions), ["wed", "sat"]);
});

test("skipped items don't count as a session", () => {
  const st = state({ today: "2027-01-07", done: new Map([["sd-networking", "2027-01-06"]]), doneRows: new Map([["sd-networking", { skipped: true }]]) });
  assert.deepEqual(weekdays(weekFocus(st, MON).sessions), ["sat", "sun"]);
});

test("a day off on a system design day is made up, and picks are always respected", () => {
  const overrides = new Map<string, DayOverride>([["2027-01-09", { date: "2027-01-09", status: "off", capacityMin: 0 }]]);
  assert.deepEqual(weekdays(weekFocus(state({ overrides }), MON).sessions), ["wed", "sun"]);
  const allDsa = Object.fromEntries(Array.from({ length: 7 }, (_, i) => [addDays(MON, i), "dsa" as Focus]));
  assert.equal(weekFocus(state({}, { focusPicks: allDsa }), MON).sessions.length, 0);
});

test("you can go all in on system design, and extra picks don't cancel the defaults", () => {
  const wf = weekFocus(state({}, { focusPicks: { [MON]: "sd" } }), MON);
  assert.deepEqual(weekdays(wf.sessions), ["mon", "wed", "sat"]);
});

test("attempt comes before comparing, and both fit in one session", () => {
  const upTo = sd.findIndex((t) => t.id === "sd-url-shortener-a");
  const done = new Map(sd.slice(0, upTo).map((t) => [t.id, "2027-01-01"]));
  const ids = new PlanSimulator(state({ done })).planDay("2027-01-06").items.map((i) => i.taskId);
  assert.deepEqual(ids.slice(0, 2), ["sd-url-shortener-a", "sd-url-shortener-b"]);
});

test("when the course is finished its days go back to DSA", () => {
  const done = new Map(sd.map((t) => [t.id, "2027-01-01"]));
  assert.equal(new PlanSimulator(state({ done })).planDay("2027-01-06").focus, "dsa");
});

test("when DSA is finished, DSA days still do revision and extras before system design", () => {
  const done = new Map(tasks.filter((t) => t.bucket === "dsa").map((t) => [t.id, "2027-01-01"]));
  const reviews = [{ id: "rev:pwp-1-p1:1", taskId: "pwp-1-p1", stage: 1, dueDate: "2027-01-02", estMin: 15 }];
  const buckets = new PlanSimulator(state({ done, reviews })).planDay("2027-01-05").items.map((i) => i.bucket);
  assert.equal(buckets[0], "rev");
  assert.ok(buckets.includes("extra"));
});

test("settings saved before this change still load", () => {
  const s = withDefaults({ targetDate: "2027-08-01" });
  assert.deepEqual([s.sdDays, s.sdMinPerWeek, s.focusPicks], [["wed", "sat"], 2, {}]);
});
