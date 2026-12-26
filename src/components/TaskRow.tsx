import Link from "next/link";
import { completeTask, skipTaskAction, undoTask } from "@/app/actions";
import { formatMinutes } from "@/lib/dates";
import type { Task } from "@/lib/types";
import { BUCKET_STYLE, Diff } from "./ui";

export function tutorHref(id: string, task: Task | undefined, isReview?: boolean): string | null {
  if (isReview) return `/tutor/${encodeURIComponent(id)}?mode=revise`;
  if (!task) return null;
  const enc = encodeURIComponent(task.id);
  if (task.kind === "problem") return `/tutor/${enc}`;
  if (task.id.startsWith("craft-read-")) return `/tutor/${enc}?mode=debug`;
  if (task.id.startsWith("mock-gemini-")) return `/tutor/${enc}?mode=mock`;
  if (task.id.startsWith("sd-mock-")) return `/tutor/${enc}?mode=design`;
  if (task.kind === "quiz") return `/tutor/${enc}?mode=quiz`;
  if (task.id.startsWith("beh-mock-")) return `/tutor/${enc}?mode=gl`;
  if (task.id.startsWith("craft-impl-") || task.id === "sd-lld-logger" || task.id === "sd-lld-adserver") return `/tutor/${enc}?mode=code`;
  if (task.kind === "design" || task.area === "lld") return `/tutor/${enc}?mode=design`;
  if (task.area === "beh" || task.area === "sd" || task.area === "gpack") return `/tutor/${enc}?mode=chat`;
  return null;
}

const LINK_LABEL: Record<string, string> = { video: "Watch", problem: "Solve", learn: "Learn", design: "Open", quiz: "Open", practice: "Open", story: "Open", mock: "Open" };

export function TaskRow(props: {
  id: string;
  title: string;
  estMin: number;
  bucket: string;
  task?: Task;
  isReview?: boolean;
  done: boolean;
  skipped?: boolean;
  confidence?: number | null;
  carried?: boolean;
  bonus?: boolean;
  extraNote?: string;
  showModule?: boolean;
}) {
  const { id, title, estMin, bucket, task, isReview, done } = props;
  const style = BUCKET_STYLE[bucket] ?? BUCKET_STYLE.dsa;
  const isProblem = task?.kind === "problem" && !isReview;
  const tutor = tutorHref(id, task, isReview);
  const note = props.extraNote ?? task?.note;

  return (
    <div className={`card flex gap-3 p-3 sm:p-4 ${done ? "opacity-60" : ""}`}>
      <div className="w-1 shrink-0 rounded-full" style={{ background: style.color }} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <h3 className={`text-[15px] font-semibold leading-snug ${done ? "line-through decoration-1" : ""}`}>{title}</h3>
          {props.carried && !done && <span className="chip text-[11px] border-amber/50 text-amber">carried over</span>}
          {props.bonus && <span className="chip text-[11px]">bonus</span>}
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 meta">
          <span style={{ color: style.color }}>{isReview ? "Revision" : style.label}</span>
          <span>{formatMinutes(estMin)}</span>
          <Diff d={task?.difficulty} />
          {props.showModule !== false && task && <span className="truncate max-w-[22rem]">{task.module}</span>}
          {done && props.confidence ? <span>{["", "saw solution", "with hints", "solved alone"][props.confidence]}</span> : null}
          {props.skipped && <span>skipped</span>}
        </div>
        {note && !done && <p className="mt-1.5 text-[13px] leading-relaxed text-mute line-clamp-2">{note}</p>}
        {task?.questions && !done && (
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px] leading-relaxed text-soft">
            {task.questions.map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ol>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-2">
          {task?.url && (
            <a className="btn btn-sm" href={task.url} target="_blank" rel="noreferrer">
              {LINK_LABEL[task.kind] ?? "Open"} ↗
            </a>
          )}
          {task?.links?.map((l) => (
            <a key={l.url} className="btn btn-sm" href={l.url} target="_blank" rel="noreferrer">
              {l.label} ↗
            </a>
          ))}
          {tutor && (
            <Link className="btn btn-sm border-pink/50 text-pink" href={tutor}>
              {isReview ? "Revise with tutor" : isProblem ? "Hints" : task?.kind === "quiz" ? "Quiz me" : "Tutor"} →
            </Link>
          )}
        </div>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        {done ? (
          <form action={undoTask}>
            <input type="hidden" name="id" value={id} />
            <button className="btn btn-sm" title="Undo">
              <span className="text-mint">✓</span> Undo
            </button>
          </form>
        ) : isProblem ? (
          <form action={completeTask} className="flex flex-col items-stretch gap-1">
            <input type="hidden" name="id" value={id} />
            <button name="confidence" value="3" className="btn btn-sm border-mint/60 text-mint" title="Solved without help">
              ✓ Alone
            </button>
            <button name="confidence" value="2" className="btn btn-sm" title="Needed hints">
              ✓ Hints
            </button>
            <button name="confidence" value="1" className="btn btn-sm" title="Needed the solution. It comes back sooner for revision">
              ✓ Solution
            </button>
          </form>
        ) : (
          <form action={completeTask}>
            <input type="hidden" name="id" value={id} />
            <button className="btn btn-sm border-mint/60 text-mint">✓ Done</button>
          </form>
        )}
        {!done && !isReview && (
          <form action={skipTaskAction}>
            <input type="hidden" name="id" value={id} />
            <button className="meta hover:text-soft" title="Skip this item for good">
              skip
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
