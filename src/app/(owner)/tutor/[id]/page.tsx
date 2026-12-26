import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { loadState } from "@/lib/state";
import { resolveTutor } from "@/lib/tutor-context";
import { TUTOR_MODES, type TutorMode } from "@/lib/tutor";
import { TutorChat, type ChatMsg } from "@/components/TutorChat";
import { Diff } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function TutorPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mode?: string }> }) {
  const { id } = await params;
  const { mode } = await searchParams;
  const st = await loadState();
  const target = await resolveTutor(id, st);
  if (!target) notFound();

  const rows = await db()`select role, content, mode, level from tutor_messages where thread = ${target.thread} order by id asc limit 200`;
  const initial: ChatMsg[] = rows.map((r) => ({ role: r.role, content: r.content, mode: r.mode, level: r.level }));
  const hintLevelUsed = rows.reduce((a, r) => (r.mode === "hint" && r.level ? Math.max(a, r.level) : a), 0);
  const initialMode = target.modes.includes(mode as TutorMode) ? (mode as TutorMode) : target.modes[0];
  const modes = target.modes.map((k) => ({ key: k, label: TUTOR_MODES[k].label, help: TUTOR_MODES[k].help, starter: TUTOR_MODES[k].starter }));

  return (
    <main className="mx-auto max-w-3xl space-y-5">
      <Link href="/" className="meta hover:text-soft">
        ← Today
      </Link>
      <section>
        <div className="eyebrow">AI tutor · hints, not answers</div>
        <h1 className="mt-2 text-2xl font-bold tracking-tight">{target.title}</h1>
        <div className="mt-1 flex flex-wrap items-center gap-3 meta">
          <span>{target.subtitle}</span>
          <Diff d={target.task?.difficulty} />
          {target.url && (
            <a href={target.url} target="_blank" rel="noreferrer" className="text-pink hover:underline">
              {target.task?.kind === "video" ? "Watch video" : target.task && target.task.kind !== "problem" ? "Open reference" : "Open problem"} ↗
            </a>
          )}
        </div>
        {target.task?.note && <p className="mt-2 text-sm text-mute">{target.task.note}</p>}
      </section>
      <TutorChat id={id} modes={modes} initialMode={initialMode} initial={initial} hintLevelUsed={hintLevelUsed} />
    </main>
  );
}
