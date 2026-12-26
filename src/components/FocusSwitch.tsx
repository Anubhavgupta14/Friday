import { setFocusAction } from "@/app/actions";
import { formatDay } from "@/lib/dates";
import type { WeekFocus } from "@/lib/planner";
import type { Focus } from "@/lib/types";
import { SubmitButton } from "./SubmitButton";
import { BUCKET_STYLE } from "./ui";

const OPTIONS: { key: Focus; title: string; help: string }[] = [
  { key: "dsa", title: "DSA", help: "Pratyush's sheet, Google pack and revisions" },
  { key: "sd", title: "System design", help: "Gaurav Sen's playlist, questions and designs" },
];

/** Today's subject: all DSA or all system design. */
export function FocusSwitch({ date, focus, week, sdLeft }: { date: string; focus: Focus | null; week: WeekFocus; sdLeft: boolean }) {
  const n = week.sessions.length;
  const upcoming = week.sessions.filter((d) => d > date);
  return (
    <section className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {OPTIONS.map((o) => {
          const on = focus === o.key;
          const color = BUCKET_STYLE[o.key].color;
          return (
            <form key={o.key} action={setFocusAction}>
              <input type="hidden" name="date" value={date} />
              <input type="hidden" name="focus" value={o.key} />
              <button type="submit" disabled={on || (o.key === "sd" && !sdLeft)} aria-pressed={on} className="card w-full cursor-pointer p-4 text-left disabled:cursor-default" style={on ? { borderColor: color } : undefined}>
                <span className="flex items-center justify-between gap-2">
                  <span className="font-semibold" style={{ color }}>
                    {o.title}
                  </span>
                  <span className="meta">{on ? "Today" : o.key === "sd" && !sdLeft ? "Course finished" : "Switch to this"}</span>
                </span>
                <span className="mt-1 block text-sm text-mute">{o.help}</span>
              </button>
            </form>
          );
        })}
      </div>
      {focus === null && <p className="text-sm text-mute">Today&apos;s list was made before you had this choice, or has both. Pick one to rebuild it. Finished items stay.</p>}
      {sdLeft && (
        <p className={`text-sm ${n < week.min ? "text-amber" : "text-mute"}`}>
          {n < week.min
            ? `Only ${n} of ${week.min} system design sessions fit this week. Switch a day to system design to catch up.`
            : `System design this week: ${week.sessions.map((d) => formatDay(d, { weekday: "short" })).join(", ")} (minimum ${week.min}).`}
          {n >= week.min && upcoming.length > 0 && ` Next: ${formatDay(upcoming[0])}.`}
        </p>
      )}
    </section>
  );
}

/** Small per-day toggle for the two-week plan. */
export function FocusToggle({ date, focus }: { date: string; focus: Focus }) {
  const other = OPTIONS.find((o) => o.key !== focus)!;
  return (
    <form action={setFocusAction}>
      <input type="hidden" name="date" value={date} />
      <input type="hidden" name="focus" value={other.key} />
      <SubmitButton className="meta cursor-pointer hover:text-soft" pendingText="…">
        switch to {other.title}
      </SubmitButton>
    </form>
  );
}
