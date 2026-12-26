// Builds the full task list from all syllabus sources.
import sheetJson from "./pwp-sheet.json";
import { GOOGLE_PACK } from "./google-pack";
import { SD_SESSIONS, sdVideoMin } from "./system-design";
import { EXTRA_ITEMS } from "./career";
import type { Task, Difficulty, Link } from "../lib/types";

interface SheetDay {
  n: number;
  ph: number;
  top: string;
  v: { t: string; id: string; k: "dsa" | "ai" }[];
  p: { t: string; s: string; d: Difficulty }[];
  g?: string;
  note?: string;
}
interface Sheet {
  source: string;
  credit: string;
  phases: string[];
  days: SheetDay[];
}
export const SHEET = sheetJson as unknown as Sheet;

export const VIDEO_MIN = 25; // average Pratyush video at ~1.25–1.5x
export const PROBLEM_MIN: Record<Difficulty, number> = { E: 20, M: 40, H: 60 };
export const REVIEW_MIN: Record<Difficulty, number> = { E: 10, M: 15, H: 25 };

export const lc = (slug: string) => `https://leetcode.com/problems/${slug}/`;
export const yt = (id: string) => `https://www.youtube.com/watch?v=${id}`;
export const ytSearch = (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;

export interface BuildOptions {
  includeAiVideos: boolean;
}

export function buildSyllabus(opts: BuildOptions): Task[] {
  const tasks: Task[] = [];
  const order = { dsa: 0, sd: 0, extra: 0, ai: 0 };
  const push = (t: Omit<Task, "order">) => {
    tasks.push({ ...t, order: order[t.bucket]++ } as Task);
  };

  // ── DSA spine: Pratyush's sheet, with Google gap modules slotted in ──
  for (const day of SHEET.days) {
    const moduleId = `pwp-${day.n}`;
    const module = `Day ${day.n} · ${day.top}`;
    day.v.forEach((v, i) => {
      const isAi = v.k === "ai";
      const bucket = isAi && !opts.includeAiVideos ? "ai" : "dsa";
      push({
        id: `pwp-${day.n}-v${i + 1}`,
        area: isAi ? "ai" : "dsa",
        bucket,
        moduleId,
        module,
        title: `${isAi ? "AI track: " : ""}${v.t}`,
        kind: "video",
        url: yt(v.id),
        estMin: VIDEO_MIN,
        pattern: day.top.split("—")[0].trim(),
        note: i === 0 ? day.note : undefined,
        optional: isAi ? !opts.includeAiVideos : false,
        links: i === 0 && day.g ? [{ label: "Read (GfG)", url: day.g }] : undefined,
      });
    });
    day.p.forEach((p, i) => {
      push({
        id: `pwp-${day.n}-p${i + 1}`,
        area: "dsa",
        bucket: "dsa",
        moduleId,
        module,
        title: p.t,
        kind: "problem",
        url: lc(p.s),
        slug: p.s,
        difficulty: p.d,
        estMin: PROBLEM_MIN[p.d],
        pattern: day.top.split("—")[0].trim(),
        note: day.n >= 55 && day.n <= 58 ? "Mock day: timed, no hints for the first 20 minutes." : undefined,
      });
    });

    for (const mod of GOOGLE_PACK.filter((m) => m.afterDay === day.n)) {
      const gid = `gp-${mod.id}`;
      const gmodule = `Google pack · ${mod.title}`;
      push({
        id: `${gid}-learn`,
        area: "gpack",
        bucket: "dsa",
        moduleId: gid,
        module: gmodule,
        title: mod.learn.title,
        kind: "learn",
        url: ytSearch(mod.learn.query),
        estMin: mod.learn.estMin,
        pattern: mod.pattern,
        note: mod.learn.note,
      });
      mod.problems.forEach((p, i) => {
        push({
          id: `${gid}-p${i + 1}`,
          area: "gpack",
          bucket: "dsa",
          moduleId: gid,
          module: gmodule,
          title: p.t,
          kind: "problem",
          url: lc(p.s),
          slug: p.s,
          difficulty: p.d,
          estMin: PROBLEM_MIN[p.d],
          pattern: mod.id === "google-mixed" ? undefined : mod.pattern,
          note: p.why,
        });
      });
    }
  }

  // ── System design: Gaurav Sen's playlist, with questions, designs and deeper topics around it ──
  SD_SESSIONS.forEach((session, si) => {
    const at = { bucket: "sd" as const, moduleId: `sd-s${si + 1}`, module: `Session ${si + 1} · ${session.title}` };
    const withLinks = (links: Link[] = []) => ({ url: links[0]?.url, links: links.length > 1 ? links.slice(1) : undefined });
    for (const item of session.items) {
      switch (item.kind) {
        case "video":
          push({ ...at, id: `sd-gs-${item.n}`, area: "sd", title: `Gaurav Sen #${item.n}: ${item.title}`, kind: "video", url: yt(item.yt), estMin: sdVideoMin(item.sec), note: item.note, gate: item.after, gateSameDay: true });
          break;
        case "concept":
          push({ ...at, id: `sd-${item.id}`, area: "sd", title: item.title, kind: "learn", ...withLinks(item.links), estMin: item.estMin, note: item.note });
          break;
        case "questions":
          push({ ...at, id: `sd-q-${item.id}`, area: "sd", title: `Interview questions: ${item.title}`, kind: "quiz", estMin: item.estMin, questions: item.questions, note: "Answer each one out loud in under 2 minutes, without notes. Then let the tutor quiz you." });
          break;
        case "design":
          push({ ...at, id: `sd-${item.id}-a`, area: "sd", title: `Design ${item.name}: attempt on paper (45 min timer)`, kind: "design", estMin: 45, note: `Focus: ${item.focus}. Use the 6-step framework, then draw the diagram.` });
          if (!item.attemptOnly) {
            push({ ...at, id: `sd-${item.id}-b`, area: "sd", title: `Design ${item.name}: compare with a reference, then write 5 lessons`, kind: "learn", ...withLinks(item.links), estMin: item.compareMin ?? 40, gate: `sd-${item.id}-a`, gateSameDay: true, note: "Note what you missed: requirements, bottleneck, data model or trade-off." });
          }
          break;
        case "lld":
          push({ ...at, id: `sd-${item.id}`, area: "lld", title: item.title, kind: "practice", ...withLinks(item.links), estMin: item.estMin, note: item.note });
          break;
        case "paper":
          push({ ...at, id: `sd-paper-${item.id}`, area: "sd", title: item.title, kind: "learn", ...withLinks(item.links), estMin: item.estMin, note: item.note });
          break;
        case "mock":
          push({ ...at, id: `sd-mock-${item.n}`, area: "mock", title: `Mock system design interview #${item.n}: the tutor picks the question (45 min)`, kind: "mock", estMin: 50, note: "No notes. Talk through requirements → estimates → API → data → diagram → deep dive, then ask for your scorecard." });
          break;
      }
    }
  });

  // ── Extra: hand-coding rebuild, 2026 formats, G&L, mocks ──
  for (const x of EXTRA_ITEMS) {
    push({
      id: x.id,
      area: x.area,
      bucket: "extra",
      moduleId: `extra-${x.area}`,
      module: x.module,
      title: x.title,
      kind: x.kind,
      url: x.url,
      estMin: x.estMin,
      note: x.note,
      gate: x.gate,
      notBefore: x.notBefore,
      series: x.series,
      spacingDays: x.spacingDays,
      optional: x.optional,
    });
  }

  return tasks;
}

const cache = new Map<string, { tasks: Task[]; byId: Map<string, Task> }>();

/** Memoised syllabus for the given options. */
export function getSyllabus(opts: BuildOptions) {
  const key = JSON.stringify(opts);
  let hit = cache.get(key);
  if (!hit) {
    const tasks = buildSyllabus(opts);
    hit = { tasks, byId: new Map(tasks.map((t) => [t.id, t])) };
    cache.set(key, hit);
  }
  return hit;
}
