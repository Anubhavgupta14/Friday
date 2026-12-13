import Link from "next/link";
import { db } from "@/lib/db";
import { formatDay } from "@/lib/dates";
import { getSettings } from "@/lib/state";
import { SubmitButton } from "@/components/SubmitButton";
import { Diff } from "@/components/ui";
import { addHotToPlan, dismissHot, fetchHotNow, pasteHot } from "@/app/actions";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const KIND: Record<string, string> = { coding: "Coding", system_design: "System design", behavioral: "Behavioural" };

export default async function HotPage({ searchParams }: { searchParams: Promise<{ added?: string; error?: string; company?: string }> }) {
  const sp = await searchParams;
  const s = await getSettings();
  const rows = await db()`
    select * from hot_questions where not dismissed ${sp.company ? db()`and company = ${sp.company}` : db()``}
    order by found_date desc, id desc limit 120`;
  const companies = await db()`select company, count(*)::int as n from hot_questions where not dismissed and company is not null group by company order by n desc`;
  const byDate = new Map<string, typeof rows>();
  for (const r of rows) {
    const k = r.found_date as string;
    if (!byDate.has(k)) byDate.set(k, [] as unknown as typeof rows);
    byDate.get(k)!.push(r);
  }

  return (
    <main className="space-y-8">
      <section>
        <div className="eyebrow">Hot questions</div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">What interviewers are asking right now</h1>
        <p className="mt-2 max-w-3xl text-soft">
          Every morning Gemini searches the last {s.hotLookbackDays} days of interview experiences for {s.hotCompanies.join(", ")}. It covers LeetCode Discuss, Reddit, Glassdoor, GfG, and the LinkedIn and X posts that Google has indexed, then pulls out the actual questions. Saw a post the search missed? Paste it below.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          <form action={fetchHotNow}>
            <SubmitButton className="btn btn-primary" pendingText="Searching… (up to a minute)">
              Search now
            </SubmitButton>
          </form>
          {companies.length > 1 && (
            <>
              <Link href="/hot" className={`btn ${!sp.company ? "border-pink" : ""}`}>
                All
              </Link>
              {companies.map((c) => (
                <Link key={c.company} href={`/hot?company=${encodeURIComponent(c.company)}`} className={`btn ${sp.company === c.company ? "border-pink" : ""}`}>
                  {c.company} <span className="meta">{c.n}</span>
                </Link>
              ))}
            </>
          )}
        </div>
        {sp.added !== undefined && <p className="mt-3 text-sm text-mint">{sp.added === "0" ? "No new questions this time." : `Added ${sp.added} new question${sp.added === "1" ? "" : "s"}.`}</p>}
        {sp.error && <p className="mt-2 text-sm text-red">{sp.error}</p>}
      </section>

      <details className="card">
        <summary className="cursor-pointer list-none p-4 font-semibold">Paste a LinkedIn / X / Reddit post →</summary>
        <form action={pasteHot} className="space-y-2 p-4 pt-0">
          <textarea name="text" rows={6} className="input" placeholder="Paste the full post text (interview experience, list of questions…)" required />
          <div className="grid gap-2 sm:grid-cols-2">
            <input name="company" className="input" placeholder="Company (e.g. Google)" />
            <input name="url" className="input" placeholder="Link to the post (optional)" />
          </div>
          <SubmitButton className="btn btn-primary" pendingText="Extracting…">
            Extract questions
          </SubmitButton>
        </form>
      </details>

      {rows.length === 0 && <p className="card p-6 text-soft">Nothing yet. Press <b>Search now</b> or wait for tomorrow morning&apos;s run.</p>}

      {[...byDate.entries()].map(([date, list]) => (
        <section key={date} className="space-y-2.5">
          <h2 className="flex items-center gap-3 text-sm font-semibold uppercase tracking-widest text-mute">
            Found {formatDay(date)} <span className="h-px flex-1 bg-line" />
          </h2>
          {list.map((q) => (
            <article key={q.id} className="card p-4">
              <div className="flex flex-wrap items-center gap-2">
                {q.company && <span className="chip border-pink/50 text-pink">{q.company}</span>}
                {q.kind && <span className="chip">{KIND[q.kind] ?? q.kind}</span>}
                {q.level && <span className="chip">{q.level}</span>}
                {q.location && <span className="meta">{q.location}</span>}
                {q.posted && <span className="meta">posted {q.posted}</span>}
                <Diff d={q.difficulty ?? undefined} />
              </div>
              <h3 className="mt-2 text-[16px] font-semibold">{q.title}</h3>
              {q.description && <p className="mt-1 text-sm leading-relaxed text-soft">{q.description}</p>}
              {q.pattern && <p className="meta mt-1">Pattern: {q.pattern}</p>}
              <div className="mt-3 flex flex-wrap items-center gap-2">
                {q.slug && (
                  <a className="btn btn-sm" href={`https://leetcode.com/problems/${q.slug}/`} target="_blank" rel="noreferrer">
                    Closest LeetCode ↗
                  </a>
                )}
                {q.source_url && (
                  <a className="btn btn-sm" href={q.source_url} target="_blank" rel="noreferrer">
                    Source ↗
                  </a>
                )}
                <Link className="btn btn-sm border-pink/50 text-pink" href={`/tutor/hot-${q.id}?mode=${q.kind === "system_design" ? "design" : q.kind === "behavioral" ? "gl" : "mock"}`}>
                  Practise as a mock →
                </Link>
                {q.added_task_id ? (
                  <span className="meta text-mint">✓ in your plan</span>
                ) : (
                  <form action={addHotToPlan}>
                    <input type="hidden" name="id" value={q.id} />
                    <SubmitButton className="btn btn-sm">+ Add to plan</SubmitButton>
                  </form>
                )}
                <form action={dismissHot} className="ml-auto">
                  <input type="hidden" name="id" value={q.id} />
                  <button className="meta hover:text-soft">dismiss</button>
                </form>
              </div>
            </article>
          ))}
        </section>
      ))}
    </main>
  );
}
