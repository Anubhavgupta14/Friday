"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { OWNER_COOKIE, checkPasscode, isPartnerToken, ownerToken, requireOwner } from "@/lib/auth";
import {
  addCustomTask,
  addMoreToday,
  clearOverride,
  deleteCustomTask,
  getSettings,
  importSheetProgress,
  loadState,
  markDone,
  regenerateDayPlan,
  saveSettings,
  setFocus,
  setOverride,
  skipTask,
  today,
  undoDone,
} from "@/lib/state";
import { notifyDayOff, nudgeEmail } from "@/lib/notify";
import { sendOnce } from "@/lib/email";
import { db } from "@/lib/db";
import { extractFromPost, refreshHot, saveHot } from "@/lib/hot";
import { isValidDate } from "@/lib/dates";
import { WEEKDAYS } from "@/lib/defaults";
import type { Difficulty, Focus, Settings } from "@/lib/types";

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const num = (f: FormData, k: string, fallback: number) => {
  const n = Number(f.get(k));
  return Number.isFinite(n) ? n : fallback;
};
const focusOf = (f: FormData): Focus | undefined => {
  const v = str(f, "focus");
  return v === "dsa" || v === "sd" ? v : undefined;
};
const refresh = () => revalidatePath("/", "layout");

// ── Auth ─────────────────────────────────────────────────────
export async function login(_: unknown, form: FormData): Promise<{ error?: string }> {
  if (!checkPasscode(str(form, "passcode"))) return { error: "Wrong passcode." };
  (await cookies()).set(OWNER_COOKIE, ownerToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 180,
  });
  redirect("/");
}

export async function logout() {
  (await cookies()).delete(OWNER_COOKIE);
  redirect("/login");
}

// ── Tasks ────────────────────────────────────────────────────
export async function completeTask(form: FormData) {
  await requireOwner();
  const id = str(form, "id");
  const c = num(form, "confidence", 0);
  await markDone(id, await today(), c === 1 || c === 2 || c === 3 ? c : undefined);
  refresh();
}

export async function undoTask(form: FormData) {
  await requireOwner();
  await undoDone(str(form, "id"));
  refresh();
}

export async function skipTaskAction(form: FormData) {
  await requireOwner();
  await skipTask(str(form, "id"), await today());
  refresh();
}

export async function addMoreAction(form: FormData) {
  await requireOwner();
  await addMoreToday(await today(), Math.min(240, Math.max(15, num(form, "minutes", 45))), focusOf(form));
  refresh();
}

export async function replanToday() {
  await requireOwner();
  await regenerateDayPlan(await today());
  refresh();
}

/** Make a day a DSA day or a system design day. Finished work on that day is kept. */
export async function setFocusAction(form: FormData) {
  await requireOwner();
  const date = str(form, "date");
  const focus = focusOf(form);
  const t = await today();
  if (!focus || !isValidDate(date) || date < t) return;
  await setFocus(date, focus);
  if (date === t) await regenerateDayPlan(date);
  refresh();
}

// ── Days off ─────────────────────────────────────────────────
export async function setDayAction(form: FormData) {
  await requireOwner();
  const date = isValidDate(str(form, "date")) ? str(form, "date") : await today();
  const mode = str(form, "mode") === "light" ? "light" : "off";
  const minutes = Math.min(600, Math.max(15, num(form, "minutes", 60)));
  const reason = str(form, "reason").slice(0, 200) || null;
  await setOverride(date, mode, minutes, reason);
  const t = await today();
  if (date === t) await regenerateDayPlan(date);
  if (mode === "off") await notifyDayOff(date, reason);
  refresh();
}

export async function clearDayAction(form: FormData) {
  await requireOwner();
  const date = str(form, "date");
  if (!isValidDate(date)) return;
  await clearOverride(date);
  if (date === (await today())) await regenerateDayPlan(date);
  refresh();
}

// ── Syllabus management ──────────────────────────────────────
export async function importProgressAction(form: FormData) {
  await requireOwner();
  const n = Math.min(60, Math.max(1, num(form, "lastDay", 0)));
  await importSheetProgress(n);
  await regenerateDayPlan(await today());
  refresh();
}

export async function addCustomAction(form: FormData) {
  await requireOwner();
  const title = str(form, "title");
  if (!title) return;
  const d = str(form, "difficulty") as Difficulty;
  let slug = str(form, "slug") || null;
  const url = str(form, "url") || null;
  if (!slug && url) slug = /leetcode\.com\/problems\/([a-z0-9-]+)/.exec(url)?.[1] ?? null;
  await addCustomTask({
    title: title.slice(0, 200),
    url: url ?? (slug ? `https://leetcode.com/problems/${slug}/` : null),
    slug,
    difficulty: ["E", "M", "H"].includes(d) ? d : null,
    estMin: num(form, "estMin", 0) || null,
    note: str(form, "note") || null,
    source: "you",
  });
  refresh();
}

export async function deleteCustomAction(form: FormData) {
  await requireOwner();
  await deleteCustomTask(str(form, "id"));
  refresh();
}

// ── Settings ─────────────────────────────────────────────────
export async function saveSettingsAction(form: FormData) {
  await requireOwner();
  const cur = await getSettings();
  const pct = (k: string, fb: number) => Math.min(1, Math.max(0, num(form, k, fb * 100) / 100));
  const next: Settings = {
    ...cur,
    ownerName: str(form, "ownerName") || cur.ownerName,
    partnerName: str(form, "partnerName") || cur.partnerName,
    ownerEmail: str(form, "ownerEmail"),
    partnerEmail: str(form, "partnerEmail"),
    targetDate: isValidDate(str(form, "targetDate")) ? str(form, "targetDate") : cur.targetDate,
    timezone: str(form, "timezone") || cur.timezone,
    includeAiVideos: form.get("includeAiVideos") === "on",
    sdDays: WEEKDAYS.filter((d) => form.get(`sd_${d}`) === "on"),
    sdMinPerWeek: Math.min(7, Math.max(2, Math.round(num(form, "sdMinPerWeek", cur.sdMinPerWeek)))),
    notifyPartnerOnPartial: form.get("notifyPartnerOnPartial") === "on",
    nightNudge: form.get("nightNudge") === "on",
    morningPlanEmail: form.get("morningPlanEmail") === "on",
    freeRestDaysPerWeek: Math.min(7, Math.max(0, num(form, "freeRestDaysPerWeek", cur.freeRestDaysPerWeek))),
    missThreshold: pct("missThreshold", cur.missThreshold),
    partialThreshold: pct("partialThreshold", cur.partialThreshold),
    hotCompanies: str(form, "hotCompanies").split(",").map((s) => s.trim()).filter(Boolean).slice(0, 5),
    hotLookbackDays: Math.min(60, Math.max(3, num(form, "hotLookbackDays", cur.hotLookbackDays))),
    capacity: { ...cur.capacity },
    allocation: { ...cur.allocation },
  };
  for (const d of WEEKDAYS) {
    next.capacity[d] = Math.min(720, Math.max(0, Math.round(num(form, `cap_${d}`, cur.capacity[d]))));
    next.allocation[d] = {
      dsa: pct(`al_${d}_dsa`, cur.allocation[d].dsa),
      sd: 0,
      rev: pct(`al_${d}_rev`, cur.allocation[d].rev),
      extra: pct(`al_${d}_extra`, cur.allocation[d].extra),
    };
  }
  if (!next.hotCompanies.length) next.hotCompanies = cur.hotCompanies;
  await saveSettings(next);
  if (form.get("replan") === "on") await regenerateDayPlan(await today());
  refresh();
}

export async function sendTestEmailAction(form: FormData) {
  await requireOwner();
  const s = await getSettings();
  const who = str(form, "who") === "partner" ? "partner" : "owner";
  const to = who === "partner" ? s.partnerEmail : s.ownerEmail;
  const r = await sendOnce(
    "test",
    await today(),
    {
      to,
      subject: who === "partner" ? `${s.ownerName} set you up as his study accountability partner 💪` : "Road to Google: email works ✅",
      html:
        who === "partner"
          ? `<p>Hi ${s.partnerName}! ${s.ownerName} is preparing for Google interviews and asked you to keep him honest. You'll get an email if he skips a study day, and you can check his progress or send him a nudge any time from your link.</p>`
          : "<p>If you can read this, the app can email you.</p>",
      text: who === "partner" ? `${s.ownerName} added you as his study accountability partner.` : "Email works.",
    },
    { force: true }
  );
  redirect(`/settings?email=${r.sent ? "sent" : encodeURIComponent(r.error ?? "failed")}`);
}

// ── Hot questions ────────────────────────────────────────────
export async function addHotToPlan(form: FormData) {
  await requireOwner();
  const id = num(form, "id", 0);
  const rows = await db()`select * from hot_questions where id = ${id}`;
  const q = rows[0];
  if (!q || q.added_task_id) return;
  const taskId = await addCustomTask({
    title: q.slug ? `${q.title} (${q.company ?? "reported"})` : q.title,
    url: q.slug ? `https://leetcode.com/problems/${q.slug}/` : q.source_url,
    slug: q.slug,
    difficulty: q.difficulty,
    estMin: q.kind === "system_design" ? 60 : q.kind === "behavioral" ? 20 : null,
    pattern: q.pattern,
    note: q.description,
    source: `${q.company ?? "Hot"} question`,
    bucket: q.kind === "system_design" ? "sd" : q.kind === "behavioral" ? "extra" : "dsa",
  });
  await db()`update hot_questions set added_task_id = ${taskId} where id = ${id}`;
  refresh();
}

export async function dismissHot(form: FormData) {
  await requireOwner();
  await db()`update hot_questions set dismissed = true where id = ${num(form, "id", 0)}`;
  refresh();
}

export async function fetchHotNow(): Promise<void> {
  await requireOwner();
  const st = await loadState();
  const res = await refreshHot(st.settings.hotCompanies, st.settings.hotLookbackDays, st.today);
  const added = res.reduce((a, r) => a + r.added, 0);
  const errors = res.filter((r) => r.error).map((r) => `${r.company}: ${r.error}`);
  refresh();
  redirect(`/hot?added=${added}${errors.length ? `&error=${encodeURIComponent(errors.join(" | ").slice(0, 300))}` : ""}`);
}

export async function pasteHot(form: FormData): Promise<void> {
  await requireOwner();
  const text = str(form, "text");
  const company = str(form, "company") || null;
  const url = str(form, "url") || null;
  if (text.length < 20) redirect("/hot?error=Paste%20the%20full%20post%20text");
  let added = 0;
  let error = "";
  try {
    const items = await extractFromPost(text, company);
    added = await saveHot(items, company, await today(), undefined, url);
  } catch (e) {
    error = (e as Error).message;
  }
  refresh();
  redirect(`/hot?added=${added}${error ? `&error=${encodeURIComponent(error.slice(0, 200))}` : ""}`);
}

// ── Partner ──────────────────────────────────────────────────
export async function sendNudge(form: FormData): Promise<void> {
  const token = str(form, "token");
  if (!isPartnerToken(token)) redirect("/");
  const message = str(form, "message").slice(0, 280);
  if (!message) redirect(`/p/${token}?nudge=empty`);
  const sql = db();
  const recent = await sql`select count(*)::int as n from nudges where created_at > now() - interval '24 hours'`;
  if ((recent[0]?.n ?? 0) >= 5) redirect(`/p/${token}?nudge=limit`);
  await sql`insert into nudges (message) values (${message})`;
  const s = await getSettings();
  await sendOnce(`nudge-${Date.now()}`, await today(), nudgeEmail(s, message));
  revalidatePath(`/p/${token}`);
  redirect(`/p/${token}?nudge=sent`);
}
