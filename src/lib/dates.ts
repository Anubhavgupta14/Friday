// Date helpers that work on plain 'YYYY-MM-DD' strings in a fixed time zone (default Asia/Kolkata).
import type { Weekday } from "./types";

export const DEFAULT_TZ = "Asia/Kolkata";

/** Today's calendar date in the given zone, as YYYY-MM-DD. */
export function todayIn(tz: string = DEFAULT_TZ, now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Current hour (0–23) in the zone. */
export function hourIn(tz: string = DEFAULT_TZ, now: Date = new Date()): number {
  const h = new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false }).format(now);
  return Number(h) % 24;
}

function toUTC(date: string): Date {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function fromUTC(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function addDays(date: string, n: number): string {
  const d = toUTC(date);
  d.setUTCDate(d.getUTCDate() + n);
  return fromUTC(d);
}

export function diffDays(a: string, b: string): number {
  return Math.round((toUTC(a).getTime() - toUTC(b).getTime()) / 86_400_000);
}

const WD: Weekday[] = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
export function weekdayOf(date: string): Weekday {
  return WD[toUTC(date).getUTCDay()];
}

export function isWeekend(date: string): boolean {
  const w = weekdayOf(date);
  return w === "sat" || w === "sun";
}

/** Monday of the week containing `date`. */
export function weekStart(date: string): string {
  const day = toUTC(date).getUTCDay(); // 0 = Sun
  const back = day === 0 ? 6 : day - 1;
  return addDays(date, -back);
}

export function formatDay(date: string, opts: Intl.DateTimeFormatOptions = { weekday: "short", day: "numeric", month: "short" }): string {
  return new Intl.DateTimeFormat("en-IN", { ...opts, timeZone: "UTC" }).format(toUTC(date));
}

export function formatMinutes(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  const r = m % 60;
  return r ? `${h}h ${r}m` : `${h}h`;
}

export function isValidDate(s: unknown): s is string {
  return typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toUTC(s).getTime());
}
