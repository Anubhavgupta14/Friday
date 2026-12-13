import { NextResponse } from "next/server";
import { isOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { generate, type ChatTurn } from "@/lib/gemini";
import { loadState } from "@/lib/state";
import { resolveTutor } from "@/lib/tutor-context";
import { buildFirstTurn, directive, systemPrompt, TUTOR_MODES, type TutorMode } from "@/lib/tutor";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req: Request) {
  if (!(await isOwner())) return NextResponse.json({ error: "Not logged in" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { id?: string; mode?: string; level?: number; message?: string; reset?: boolean };
  const st = await loadState();
  const target = body.id ? await resolveTutor(body.id, st) : null;
  if (!target) return NextResponse.json({ error: "Unknown item" }, { status: 404 });

  const sql = db();
  if (body.reset) {
    await sql`delete from tutor_messages where thread = ${target.thread}`;
    return NextResponse.json({ ok: true });
  }

  const mode = (target.modes.includes(body.mode as TutorMode) ? body.mode : target.modes[0]) as TutorMode;
  const level = mode === "hint" ? Math.min(5, Math.max(1, Number(body.level) || 1)) : null;
  const message = (body.message ?? "").trim().slice(0, 8000) || TUTOR_MODES[mode].starter || (mode === "hint" ? `Hint level ${level}, please.` : "");
  if (!message) return NextResponse.json({ error: "Empty message" }, { status: 400 });

  const history = await sql`
    select role, content, mode, level from tutor_messages where thread = ${target.thread} order by id desc limit 24`;
  history.reverse();

  const turns: ChatTurn[] = [];
  const withDirective = (text: string, m: TutorMode, l: number | null) => `${text}\n\n[Instruction for this reply: ${directive(m, l ?? undefined)}]`;
  for (const h of history) {
    turns.push({ role: h.role, text: h.role === "user" ? withDirective(h.content, (h.mode as TutorMode) ?? "chat", h.level) : h.content });
  }
  turns.push({ role: "user", text: withDirective(message, mode, level) });
  // Context always rides on the first turn.
  const first = turns.findIndex((t) => t.role === "user");
  turns[first] = { role: "user", text: `${buildFirstTurn(target.ctx)}\n\n${turns[first].text}` };

  try {
    // Main model gets 40s; if it's slow or overloaded, the fast fallback model gets 15s (fits maxDuration 60).
    const { text } = await generate({ system: systemPrompt(st.settings), turns, timeoutMs: 40_000, fallbackMs: 15_000 });
    await sql`insert into tutor_messages (thread, role, content, mode, level) values (${target.thread}, 'user', ${message}, ${mode}, ${level})`;
    await sql`insert into tutor_messages (thread, role, content, mode) values (${target.thread}, 'model', ${text}, ${mode})`;
    return NextResponse.json({ reply: text, mode, level, userMessage: message });
  } catch (e) {
    const err = e as Error;
    const timedOut = err.name === "TimeoutError" || err.name === "AbortError";
    return NextResponse.json(
      { error: timedOut ? "Gemini is responding slowly right now. Please try again in a minute." : err.message },
      { status: timedOut ? 504 : 502 },
    );
  }
}
