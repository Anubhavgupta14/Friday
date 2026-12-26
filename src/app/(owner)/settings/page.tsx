import { getSettings } from "@/lib/state";
import { WEEKDAYS, hasPartner } from "@/lib/defaults";
import { partnerUrl } from "@/lib/auth";
import { emailMode } from "@/lib/email";
import { geminiModel } from "@/lib/gemini";
import { db } from "@/lib/db";
import { SubmitButton } from "@/components/SubmitButton";
import { CopyButton } from "@/components/CopyButton";
import { saveSettingsAction, sendTestEmailAction } from "@/app/actions";

export const dynamic = "force-dynamic";

const DAY_LABEL: Record<string, string> = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const sp = await searchParams;
  const s = await getSettings();
  const mode = emailMode();
  const log = await db()`select kind, ref_date, recipient, ok, error, created_at from notify_log order by id desc limit 12`;
  const pLink = partnerUrl();
  const partner = hasPartner(s);

  return (
    <main className="space-y-8">
      <section>
        <div className="eyebrow">Settings</div>
        <h1 className="mt-2 text-3xl font-bold tracking-tight">Make the plan match your real life</h1>
      </section>

      {partner ? (
        <section className="card space-y-3 p-4">
          <h2 className="font-semibold">Your partner&apos;s link</h2>
          <p className="text-sm text-mute">Send her this. She sees your progress, days off with reasons and today&apos;s list, and can send you a nudge. No login needed, so keep the link private.</p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="input w-auto max-w-full flex-1 truncate">{pLink}</code>
            <CopyButton text={pLink} />
          </div>
        </section>
      ) : (
        <section className="card space-y-2 p-4">
          <h2 className="font-semibold">Accountability emails</h2>
          <p className="text-sm text-mute">
            No partner is set, so missed days, the night nudge, extra days off, and the Monday summary are emailed to you
            {s.ownerEmail ? ` at ${s.ownerEmail}` : ""}.
          </p>
        </section>
      )}

      <form action={saveSettingsAction} className="space-y-6">
        <section className="card grid gap-3 p-4 sm:grid-cols-2">
          <h2 className="font-semibold sm:col-span-2">People</h2>
          <label className="space-y-1 text-sm">
            Your name <input name="ownerName" className="input" defaultValue={s.ownerName} />
          </label>
          <label className="space-y-1 text-sm">
            Your email <input name="ownerEmail" type="email" className="input" defaultValue={s.ownerEmail} />
          </label>
          <label className="space-y-1 text-sm">
            Partner&apos;s name <span className="text-mute">(optional)</span>
            <input name="partnerName" className="input" defaultValue={s.partnerName} />
          </label>
          <label className="space-y-1 text-sm">
            Partner&apos;s email <span className="text-mute">(blank = email yourself)</span>
            <input name="partnerEmail" type="email" className="input" defaultValue={s.partnerEmail} placeholder="Leave blank to email yourself" />
          </label>
          <label className="space-y-1 text-sm">
            Target: interview-ready by <input name="targetDate" type="date" className="input" defaultValue={s.targetDate} />
          </label>
          <label className="space-y-1 text-sm">
            Time zone <input name="timezone" className="input" defaultValue={s.timezone} />
          </label>
        </section>

        <section className="card space-y-3 p-4">
          <h2 className="font-semibold">Minutes per day and how they&apos;re split</h2>
          <p className="text-sm text-mute">
            Tick the days that are system design days: they&apos;re 100% system design. Every other day is a DSA day, and the split (in %) decides how much goes to new DSA, the craft/G&amp;L/mock slot, and revision. You can switch any single day from Today or Plan.
          </p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead className="meta text-left">
                <tr>
                  <th className="py-1 pr-2">Day</th>
                  <th className="pr-2">Minutes</th>
                  <th className="pr-2">System design day</th>
                  <th className="pr-2">DSA %</th>
                  <th className="pr-2">Craft/G&amp;L/Mocks %</th>
                  <th>Revision %</th>
                </tr>
              </thead>
              <tbody>
                {WEEKDAYS.map((d) => (
                  <tr key={d}>
                    <td className="py-1 pr-2 font-medium">{DAY_LABEL[d]}</td>
                    <td className="pr-2">
                      <input name={`cap_${d}`} type="number" min={0} max={720} step={15} className="input py-1" defaultValue={s.capacity[d]} />
                    </td>
                    <td className="pr-2">
                      <input name={`sd_${d}`} type="checkbox" aria-label={`${DAY_LABEL[d]} is a system design day`} defaultChecked={s.sdDays.includes(d)} />
                    </td>
                    {(["dsa", "extra", "rev"] as const).map((k) => (
                      <td key={k} className="pr-2">
                        <input name={`al_${d}_${k}`} type="number" min={0} max={100} step={5} className="input py-1" defaultValue={Math.round(s.allocation[d][k] * 100)} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <label className="flex flex-wrap items-center gap-2 text-sm">
            Minimum system design sessions a week
            <input name="sdMinPerWeek" type="number" min={2} max={7} className="input w-20 py-1" defaultValue={s.sdMinPerWeek} />
            <span className="text-mute">If you miss one or switch it to DSA, a later day that week takes over.</span>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="replan" defaultChecked /> Also rebuild today&apos;s plan with these numbers
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="includeAiVideos" defaultChecked={s.includeAiVideos} /> Include the sheet&apos;s 30 AI-engineering videos (off by default; you already do this at work)
          </label>
        </section>

        <section className="card grid gap-3 p-4 sm:grid-cols-2">
          <h2 className="font-semibold sm:col-span-2">Accountability</h2>
          <label className="space-y-1 text-sm">
            “Missed” if you did less than (% of plan)
            <input name="missThreshold" type="number" min={0} max={100} step={5} className="input" defaultValue={Math.round(s.missThreshold * 100)} />
          </label>
          <label className="space-y-1 text-sm">
            “On track” if you did at least (% of plan)
            <input name="partialThreshold" type="number" min={0} max={100} step={5} className="input" defaultValue={Math.round(s.partialThreshold * 100)} />
          </label>
          <label className="space-y-1 text-sm">
            Private days off per week
            <input name="freeRestDaysPerWeek" type="number" min={0} max={7} className="input" defaultValue={s.freeRestDaysPerWeek} />
          </label>
          <div className="space-y-2 text-sm">
            <label className="flex items-center gap-2">
              <input type="checkbox" name="notifyPartnerOnPartial" defaultChecked={s.notifyPartnerOnPartial} /> {partner ? "Email her on partial days too" : "Email me on partial days too"}
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="nightNudge" defaultChecked={s.nightNudge} /> 9:30 pm nudge if nothing&apos;s started
            </label>
            <label className="flex items-center gap-2">
              <input type="checkbox" name="morningPlanEmail" defaultChecked={s.morningPlanEmail} /> Email me today&apos;s plan every morning
            </label>
          </div>
        </section>

        <section className="card grid gap-3 p-4 sm:grid-cols-2">
          <h2 className="font-semibold sm:col-span-2">Hot questions</h2>
          <label className="space-y-1 text-sm">
            Companies (comma-separated, max 5)
            <input name="hotCompanies" className="input" defaultValue={s.hotCompanies.join(", ")} />
          </label>
          <label className="space-y-1 text-sm">
            Look back (days)
            <input name="hotLookbackDays" type="number" min={3} max={60} className="input" defaultValue={s.hotLookbackDays} />
          </label>
        </section>

        <SubmitButton className="btn btn-primary">Save settings</SubmitButton>
      </form>

      <section className="card space-y-3 p-4">
        <h2 className="font-semibold">Email &amp; AI status</h2>
        <p className="text-sm">
          Email: <b>{mode === "dry-run" ? "not configured (emails are only logged)" : mode}</b> · Gemini model: <b>{geminiModel()}</b> {process.env.GEMINI_API_KEY ? "" : "(GEMINI_API_KEY missing)"}
        </p>
        <div className="flex flex-wrap gap-2">
          <form action={sendTestEmailAction}>
            <input type="hidden" name="who" value="owner" />
            <SubmitButton className="btn btn-sm">Send me a test email</SubmitButton>
          </form>
          {partner && (
            <form action={sendTestEmailAction}>
              <input type="hidden" name="who" value="partner" />
              <SubmitButton className="btn btn-sm">Send {s.partnerName} her intro email</SubmitButton>
            </form>
          )}
        </div>
        {sp.email && <p className={`text-sm ${sp.email === "sent" ? "text-mint" : "text-red"}`}>{sp.email === "sent" ? "Sent ✓" : `Couldn't send: ${sp.email}`}</p>}
        {log.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[13px]">
              <thead className="meta">
                <tr>
                  <th className="py-1 pr-3">When</th>
                  <th className="pr-3">Kind</th>
                  <th className="pr-3">To</th>
                  <th>Result</th>
                </tr>
              </thead>
              <tbody>
                {log.map((l, i) => (
                  <tr key={i} className="border-t border-line">
                    <td className="py-1 pr-3 meta">{new Date(l.created_at).toLocaleString("en-IN", { timeZone: s.timezone, dateStyle: "short", timeStyle: "short" })}</td>
                    <td className="pr-3">{l.kind}</td>
                    <td className="pr-3">{l.recipient}</td>
                    <td className={l.ok ? "text-mint" : "text-red"}>{l.ok ? "sent" : l.error}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
