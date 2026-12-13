import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const OWNER_COOKIE = "gp_owner";

function secret(): string {
  const s = process.env.APP_SECRET;
  if (!s || s.length < 16) throw new Error("APP_SECRET must be set (at least 16 random characters).");
  return s;
}

export function ownerToken(): string {
  return createHmac("sha256", secret()).update("owner:v1").digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function checkPasscode(input: string): boolean {
  const pass = process.env.APP_PASSCODE;
  if (!pass) throw new Error("APP_PASSCODE is not set.");
  return safeEqual(input, pass);
}

export async function isOwner(): Promise<boolean> {
  const c = (await cookies()).get(OWNER_COOKIE)?.value;
  return !!c && safeEqual(c, ownerToken());
}

/** Use at the top of every owner-only page and server action. */
export async function requireOwner(): Promise<void> {
  if (!(await isOwner())) redirect("/login");
}

export function isPartnerToken(token: string | undefined | null): boolean {
  const t = process.env.PARTNER_TOKEN;
  return !!t && !!token && safeEqual(token, t);
}

/** Vercel Cron sends `Authorization: Bearer $CRON_SECRET`. */
export function isCronRequest(req: Request): boolean {
  const s = process.env.CRON_SECRET;
  const h = req.headers.get("authorization") ?? "";
  return !!s && safeEqual(h, `Bearer ${s}`);
}

export function appUrl(): string {
  return (process.env.APP_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");
}

export function partnerUrl(): string {
  return `${appUrl()}/p/${process.env.PARTNER_TOKEN ?? "<set PARTNER_TOKEN>"}`;
}
