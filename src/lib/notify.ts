// Accountability emails and the scheduled jobs that send them.
import { addDays, formatDay, formatMinutes, weekdayOf, weekStart } from "./dates";
import { sendOnce, type Email } from "./email";
import { appUrl, partnerUrl } from "./auth";
import { dayStats, ensureDayPlan, isItemDone, loadState, offDaysInWeek, type DayStat, type LoadedState, type StoredPlan } from "./state";
import { projectReadiness, streak } from "./planner";
import { hasPartner } from "./defaults";
import type { Settings } from "./types";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

function layout(title: string, bodyHtml: string, cta?: { label: string; url: string }): string {
  return `<!doctype html><html><body style="margin:0;background:#151214;font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#ece6e9">
<div style="max-width:560px;margin:0 auto;padding:28px 22px">
<div style="font:600 11px/1 ui-monospace,Menlo,monospace;letter-spacing:.18em;color:#e0709a;text-transform:uppercase">Road to Google</div>
<h1 style="font-size:22px;margin:10px 0 16px;color:#fff">${esc(title)}</h1>
<div style="font-size:15px;line-height:1.55;color:#d8d0d4">${bodyHtml}</div>
${cta ? `<p style="margin:24px 0 0"><a href="${cta.url}" style="display:inline-block;background:#e0709a;color:#1a0f14;text-decoration:none;font-weight:600;padding:10px 18px;border-radius:999px">${esc(cta.label)}</a></p>` : ""}
</div></body></html>`;
}

function itemList(items: { title: string; estMin: number }[]): { html: string; text: string } {
  if (!items.length) return { html: "<p><em>Nothing listed.</em></p>", text: "(nothing)" };
  return {
    html: `<ul style="padding-left:18px;margin:8px 0">${items.map((i) => `<li style="margin:4px 0">${esc(i.title)} <span style="color:#9a8f95">· ${formatMinutes(i.estMin)}</span></li>`).join("")}</ul>`,
    text: items.map((i) => `- ${i.title} (${formatMinutes(i.estMin)})`).join("\n"),
  };
}

function mail(to: string, subject: string, title: string, paragraphsHtml: string, text: string, cta?: { label: string; url: string }): Email {
  return { to, subject, html: layout(title, paragraphsHtml, cta), text: `${text}${cta ? `\n\n${cta.label}: ${cta.url}` : ""}` };
}

function undoneItems(st: LoadedState, plan: StoredPlan | null) {
  return (plan?.items ?? []).filter((i) => !i.bonus && !isItemDone(st, i.taskId));
}

// ── Emails ───────────────────────────────────────────────────
export function missedEmails(s: Settings, day: DayStat, undone: { title: string; estMin: number }[], todayPlan: StoredPlan) {
  const pct = Math.round(day.ratio * 100);
  const when = formatDay(day.date, { weekday: "long", day: "numeric", month: "short" });
  const list = itemList(undone);
  const missed = day.status === "missed";
  const partner = hasPartner(s);
  const toPartner = partner
    ? mail(
        s.partnerEmail,
        missed ? `${s.ownerName} skipped his prep on ${when} 😬` : `${s.ownerName} did only ${pct}% of his prep on ${when}`,
        missed ? `${s.ownerName} skipped his prep yesterday` : `${s.ownerName} only got ${pct}% done yesterday`,
        `<p>He planned <b>${formatMinutes(day.plannedMin)}</b> and logged <b>${formatMinutes(day.doneMin)}</b>.</p>
     <p>Still pending from that day:</p>${list.html}
     <p>Maybe ask him what got in the way, and what would make today easier? The work has already been moved into today's plan.</p>`,
        `${s.ownerName} planned ${formatMinutes(day.plannedMin)} on ${when} and logged ${formatMinutes(day.doneMin)}.\nPending:\n${list.text}\n\nMaybe ask him what got in the way.`,
        { label: "See his progress", url: partnerUrl() }
      )
    : null;
  const todayList = itemList(todayPlan.items);
  const toOwner = mail(
    s.ownerEmail,
    partner
      ? missed
        ? `Yesterday slipped. ${s.partnerName} has been told`
        : `Yesterday: ${pct}% done. ${s.partnerName} has been told`
      : missed
        ? `Yesterday slipped`
        : `Yesterday: ${pct}% done`,
    "Yesterday slipped. Today's plan has it covered",
    `<p>You did ${formatMinutes(day.doneMin)} of ${formatMinutes(day.plannedMin)}. What you missed has moved into today's plan, so nothing is lost. Just don't let it become two days.</p>
     <p><b>Today (${formatMinutes(todayPlan.plannedMin)})</b></p>${todayList.html}
     <p>Can't do the full plan tonight? Open the app and switch to a light day so the plan matches reality.</p>`,
    `You did ${formatMinutes(day.doneMin)} of ${formatMinutes(day.plannedMin)} yesterday.\nToday:\n${todayList.text}`,
    { label: "Open today's plan", url: appUrl() }
  );
  return { toPartner, toOwner };
}

export function nightEmails(s: Settings, plan: StoredPlan, doneMin: number) {
  const list = itemList(plan.items.filter((i) => !i.bonus));
  const partner = hasPartner(s);
  const toPartner = partner
    ? mail(
        s.partnerEmail,
        `${s.ownerName} hasn't started today's prep yet`,
        `It's late and ${s.ownerName} hasn't started`,
        `<p>Today's plan is <b>${formatMinutes(plan.plannedMin)}</b> and he's logged ${formatMinutes(doneMin)} so far. A nudge from you now works better than a lecture tomorrow 😉</p>${list.html}`,
        `Today's plan is ${formatMinutes(plan.plannedMin)}; logged ${formatMinutes(doneMin)} so far.\n${list.text}`,
        { label: "Send him a nudge", url: partnerUrl() }
      )
    : null;
  const first = plan.items[0];
  const toOwner = mail(
    s.ownerEmail,
    partner ? `Nothing ticked yet today. ${s.partnerName} got a heads-up` : `Nothing ticked yet today`,
    "Start with just one item",
    `<p>${first ? `Do <b>${esc(first.title)}</b> (${formatMinutes(first.estMin)}). That's all you have to commit to right now.` : "Open the app and do the first item."}</p>
     <p>If today really can't happen, mark it as a day off in the app with a reason. That's better than going silent.</p>`,
    first ? `Start with: ${first.title} (${formatMinutes(first.estMin)})` : "Open the app and do the first item.",
    { label: "Open today's plan", url: appUrl() }
  );
  return { toPartner, toOwner };
}

export function dayOffEmail(s: Settings, date: string, reason: string | null, offCount: number): Email {
  const why = reason || "no reason given";
  const count = `That's day off #${offCount} this week (${s.freeRestDaysPerWeek} free per week). The plan has been pushed back.`;
  if (!hasPartner(s)) {
    return mail(
      s.ownerEmail,
      `You took ${formatDay(date)} off${reason ? `: "${reason}"` : ""}`,
      `Extra day off this week`,
      `<p>Reason: <b>${esc(why)}</b></p><p>${count}</p>`,
      `Reason: ${why}. Day off #${offCount} this week.`,
      { label: "Open the dashboard", url: appUrl() }
    );
  }
  return mail(
    s.partnerEmail,
    `${s.ownerName} took ${formatDay(date)} off${reason ? `: "${reason}"` : ""}`,
    `${s.ownerName} took a day off`,
    `<p>Reason: <b>${esc(why)}</b></p><p>${count} You might want to ask how it's going.</p>`,
    `Reason: ${why}. Day off #${offCount} this week.`,
    { label: "See his progress", url: partnerUrl() }
  );
}

export function planEmail(s: Settings, plan: StoredPlan, readyLine: string): Email {
  const list = itemList(plan.items);
  return mail(
    s.ownerEmail,
    `Today: ${formatMinutes(plan.plannedMin)}. ${plan.items[0]?.title ?? "Rest day"}`,
    `Today's plan · ${formatMinutes(plan.plannedMin)}`,
    `${list.html}<p style="color:#9a8f95">${esc(readyLine)}</p>`,
    `${list.text}\n\n${readyLine}`,
    { label: "Open the dashboard", url: appUrl() }
  );
}

export function weeklyEmail(to: string, s: Settings, week: DayStat[], streakN: number, readyLine: string, forPartner: boolean): Email {
  const study = week.filter((d) => d.plannedMin > 0 && d.status !== "off");
  const good = study.filter((d) => d.status === "done").length;
  const mins = week.reduce((a, d) => a + d.doneMin, 0);
  const dots = week
    .map((d) => {
      const c = { done: "#7cc79a", partial: "#e8b75c", missed: "#e06c6c", off: "#7a7380", rest: "#4b444a", pending: "#4b444a", noplan: "#4b444a" }[d.status];
      return `<span title="${d.date}: ${d.status}" style="display:inline-block;width:22px;height:22px;border-radius:6px;background:${c};margin-right:4px"></span>`;
    })
    .join("");
  const who = forPartner ? s.ownerName : "You";
  return mail(
    to,
    `${who === "You" ? "Your" : `${s.ownerName}'s`} week: ${good}/${study.length} days on track, ${formatMinutes(mins)} studied`,
    `Weekly check-in`,
    `<p>${dots}</p><p>${who} hit the plan on <b>${good} of ${study.length}</b> study days and logged <b>${formatMinutes(mins)}</b>. Streak: <b>${streakN}</b> days.</p><p>${esc(readyLine)}</p>`,
    `${good}/${study.length} days on track, ${formatMinutes(mins)} studied, streak ${streakN}.\n${readyLine}`,
    { label: forPartner ? "See his progress" : "Open the dashboard", url: forPartner ? partnerUrl() : appUrl() }
  );
}

export function nudgeEmail(s: Settings, message: string): Email {
  return mail(
    s.ownerEmail,
    `💌 ${s.partnerName}: ${message.slice(0, 60)}`,
    `${s.partnerName} sent you a nudge`,
    `<p style="font-size:18px">“${esc(message)}”</p>`,
    `"${message}"`,
    { label: "Open today's plan", url: appUrl() }
  );
}

export function readyLine(st: LoadedState, plan?: StoredPlan): string {
  const r = projectReadiness(st, st.today, plan);
  if (!r.readyDate) return "Projected finish: more than two years away at the current settings.";
  const vs = r.daysVsTarget ?? 0;
  return `Projected interview-ready: ${formatDay(r.readyDate, { day: "numeric", month: "short", year: "numeric" })} (${vs <= 0 ? `${-vs} days ahead of` : `${vs} days behind`} the ${formatDay(st.settings.targetDate, { day: "numeric", month: "short" })} target).`;
}

// ── Jobs ─────────────────────────────────────────────────────
export async function runMorningJob() {
  const st = await loadState();
  const s = st.settings;
  const today = st.today;
  const y = addDays(today, -1);
  const log: string[] = [];

  const todayPlan = await ensureDayPlan(today, st);
  log.push(`today planned ${todayPlan.plannedMin}m`);

  const [yd] = await dayStats(y, y, st);
  if (yd.status === "missed" || (yd.status === "partial" && s.notifyPartnerOnPartial)) {
    const { toPartner, toOwner } = missedEmails(s, yd, undoneItems(st, yd.plan), todayPlan);
    const parts: string[] = [];
    if (toPartner) {
      const a = await sendOnce("missed", y, toPartner);
      parts.push(`partner ${a.sent ? "emailed" : a.error ?? "already sent"}`);
    }
    const b = await sendOnce("missed-self", y, toOwner);
    parts.push(`you ${b.sent ? "emailed" : b.error ?? "already sent"}`);
    log.push(`yesterday ${yd.status}: ${parts.join(", ")}`);
  } else {
    log.push(`yesterday ${yd.status}`);
  }

  const line = readyLine(st, todayPlan);
  if (s.morningPlanEmail && todayPlan.items.length) {
    const r = await sendOnce("plan", today, planEmail(s, todayPlan, line));
    log.push(`plan email ${r.sent ? "sent" : r.error ?? "already sent"}`);
  }

  if (weekdayOf(today) === "mon") {
    const from = addDays(weekStart(today), -7);
    const week = await dayStats(from, addDays(from, 6), st);
    const recent = await dayStats(addDays(today, -60), y, st);
    const n = streak(recent, today);
    await sendOnce("weekly", today, weeklyEmail(s.ownerEmail, s, week, n, line, false));
    if (hasPartner(s)) await sendOnce("weekly", today, weeklyEmail(s.partnerEmail, s, week, n, line, true));
    log.push(hasPartner(s) ? "weekly summaries sent" : "weekly summary sent");
  }
  return log;
}

export async function runNightJob() {
  const st = await loadState();
  const s = st.settings;
  if (!s.nightNudge) return ["night nudge disabled"];
  const today = st.today;
  const plan = await ensureDayPlan(today, st);
  const [td] = await dayStats(today, today, st);
  if (td.override?.status === "off") return ["day off"];
  if (plan.plannedMin <= 0) return ["nothing planned"];
  if (td.doneMin >= plan.plannedMin * 0.25) return [`on it: ${td.doneMin}/${plan.plannedMin}m`];
  const { toPartner, toOwner } = nightEmails(s, plan, td.doneMin);
  const parts: string[] = [];
  if (toPartner) {
    const a = await sendOnce("night", today, toPartner);
    parts.push(`partner ${a.sent ? "emailed" : a.error ?? "already"}`);
  }
  const b = await sendOnce("night-self", today, toOwner);
  parts.push(`you ${b.sent ? "emailed" : b.error ?? "already"}`);
  return [`nudged: ${parts.join(", ")}`];
}

/** Called when you mark a day off. Emails once you're past the free rest days for the week — your partner if one is set, otherwise you. */
export async function notifyDayOff(date: string, reason: string | null) {
  const st = await loadState();
  const n = await offDaysInWeek(weekStart(date));
  if (n <= st.settings.freeRestDaysPerWeek) return { notified: false, offCount: n };
  const r = await sendOnce("dayoff", date, dayOffEmail(st.settings, date, reason, n));
  return { notified: r.sent, offCount: n };
}
