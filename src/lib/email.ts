// Email sending. Picks the first configured option:
//   1. Gmail (GMAIL_USER + GMAIL_APP_PASSWORD): free, no domain needed. The easiest option.
//   2. Resend (RESEND_API_KEY + EMAIL_FROM on a domain you verified in Resend).
//   3. Any SMTP server (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, EMAIL_FROM).
// With EMAIL_DRY_RUN=1 (or nothing configured) emails are only logged, which is useful locally.
import nodemailer from "nodemailer";
import { db } from "./db";

export interface Email {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export function emailMode(): "gmail" | "resend" | "smtp" | "dry-run" {
  if (process.env.EMAIL_DRY_RUN === "1") return "dry-run";
  if (process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD) return "gmail";
  if (process.env.RESEND_API_KEY && process.env.EMAIL_FROM) return "resend";
  if (process.env.SMTP_HOST && process.env.EMAIL_FROM) return "smtp";
  return "dry-run";
}

async function deliver(msg: Email): Promise<void> {
  const mode = emailMode();
  const fromName = process.env.EMAIL_FROM_NAME || "Road to Google";
  if (mode === "dry-run") {
    console.log(`[email dry-run] to=${msg.to} subject=${msg.subject}\n${msg.text}\n`);
    return;
  }
  if (mode === "resend") {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: `${fromName} <${process.env.EMAIL_FROM}>`, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text }),
    });
    if (!res.ok) throw new Error(`Resend: ${res.status} ${await res.text()}`);
    return;
  }
  const transport =
    mode === "gmail"
      ? nodemailer.createTransport({
          host: "smtp.gmail.com",
          port: 465,
          secure: true,
          auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD!.replace(/\s+/g, "") },
        })
      : nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT || 587),
          secure: Number(process.env.SMTP_PORT) === 465,
          auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
        });
  const from = mode === "gmail" ? process.env.GMAIL_USER : process.env.EMAIL_FROM;
  await transport.sendMail({ from: `${fromName} <${from}>`, to: msg.to, subject: msg.subject, html: msg.html, text: msg.text });
}

/**
 * Send once per (kind, refDate, recipient). Returns false if it was already sent or the recipient is empty.
 * Failures are logged (and can be retried by the next run) rather than thrown.
 */
export async function sendOnce(kind: string, refDate: string, msg: Email, opts: { force?: boolean } = {}): Promise<{ sent: boolean; error?: string }> {
  if (!msg.to) return { sent: false, error: "no recipient" };
  const sql = db();
  if (!opts.force) {
    const prior = await sql`select 1 from notify_log where kind = ${kind} and ref_date = ${refDate} and recipient = ${msg.to} and ok limit 1`;
    if (prior.length) return { sent: false };
  }
  try {
    await deliver(msg);
    await sql`insert into notify_log (kind, ref_date, recipient, ok) values (${opts.force ? `${kind}:manual` : kind}, ${refDate}, ${msg.to}, true) on conflict do nothing`;
    return { sent: true };
  } catch (e) {
    const error = (e as Error).message.slice(0, 500);
    await sql`insert into notify_log (kind, ref_date, recipient, ok, error) values (${kind}, ${refDate}, ${msg.to}, false, ${error})`;
    return { sent: false, error };
  }
}
