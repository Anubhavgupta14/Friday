// Works out what a tutor thread is about and which modes make sense for it.
import { db } from "./db";
import type { LoadedState } from "./state";
import { hotContext, resumeContext, taskContext, type TutorContext, type TutorMode } from "./tutor";
import type { Task } from "./types";

export interface TutorTarget {
  thread: string;
  title: string;
  subtitle: string;
  url?: string;
  ctx: TutorContext;
  modes: TutorMode[];
  task?: Task;
}

function solvedList(st: LoadedState): string {
  const solved = st.tasks.filter((t) => t.kind === "problem" && st.done.has(t.id)).slice(-80);
  return solved.map((t) => t.title).join("; ");
}

export async function resolveTutor(rawId: string, st: LoadedState): Promise<TutorTarget | null> {
  const id = decodeURIComponent(rawId);

  if (id.startsWith("hot-")) {
    const rows = await db()`select * from hot_questions where id = ${Number(id.slice(4)) || 0}`;
    const q = rows[0];
    if (!q) return null;
    const modes: TutorMode[] = q.kind === "system_design" ? ["design", "chat"] : q.kind === "behavioral" ? ["gl", "chat"] : ["mock", "hint", "approach", "code", "explain", "chat"];
    return {
      thread: id,
      title: q.title,
      subtitle: `${q.company ?? "Reported"} question${q.level ? ` · ${q.level}` : ""}`,
      url: q.slug ? `https://leetcode.com/problems/${q.slug}/` : q.source_url ?? undefined,
      ctx: hotContext(q as never),
      modes,
    };
  }

  const baseId = id.startsWith("rev:") ? id.split(":")[1] : id;
  const task = st.byId.get(baseId);
  if (!task) return null;
  const base = { thread: baseId, title: task.title, subtitle: task.module, url: task.url, task };

  if (task.id.startsWith("mock-gemini-")) {
    return {
      ...base,
      ctx: {
        heading: task.title,
        lines: [
          "Session: a fresh mock coding interview. Pick ONE Google-style Medium (or an easier Hard) problem that is NOT in his solved list, preferably one that tests pattern recognition (graphs, heaps, binary search on the answer, intervals, DP or design-a-data-structure).",
          `His solved list (avoid these): ${solvedList(st) || "none yet"}`,
        ],
      },
      modes: ["mock", "hint", "code", "chat"],
    };
  }
  if (task.id.startsWith("sd-mock-")) {
    const practised = st.tasks.filter((t) => t.kind === "design" && t.area === "sd" && st.done.has(t.id)).map((t) => t.title.replace(/^Design |: attempt.*$/g, ""));
    return {
      ...base,
      ctx: {
        heading: task.title,
        lines: [
          "Session: a fresh 45-minute mock system design interview at Google L3/L4 level. Pick ONE common question that is NOT in his practised list but can be solved with the same building blocks. Scope it down for L3/L4.",
          `Designs he has practised (avoid these): ${practised.join("; ") || "none yet"}`,
        ],
      },
      modes: ["design", "chat"],
    };
  }
  if (task.id.startsWith("beh-")) {
    return { ...base, ctx: { heading: task.title, lines: [...resumeContext().lines, `Today's item: ${task.title}`] }, modes: task.id.startsWith("beh-mock-") ? ["gl", "chat"] : ["chat", "gl"] };
  }
  if (task.id.startsWith("craft-read-")) {
    return { ...base, ctx: taskContext(task), modes: ["debug", "chat"] };
  }
  if (task.id.startsWith("craft-impl-") || task.id === "sd-lld-logger" || task.id === "sd-lld-adserver") {
    return { ...base, ctx: taskContext(task), modes: ["code", "hint", "approach", "chat"] };
  }
  if (task.kind === "problem") {
    return { ...base, ctx: taskContext(task), modes: ["hint", "approach", "code", "explain", "revise", "mock", "chat"] };
  }
  if (task.kind === "design" || task.area === "lld") {
    return { ...base, ctx: taskContext(task), modes: ["design", "chat"] };
  }
  if (task.area === "sd") {
    return { ...base, ctx: taskContext(task), modes: ["quiz", "chat"] };
  }
  return { ...base, ctx: taskContext(task), modes: ["chat"] };
}
