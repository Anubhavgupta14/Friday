// Minimal Gemini client over REST (generateContent), so there's no SDK version to chase.
// Model is configurable: set GEMINI_MODEL when Google ships a newer one.

export interface ChatTurn {
  role: "user" | "model";
  text: string;
}

export interface GeminiResult {
  text: string;
  sources: { title: string; uri: string }[];
}

// GEMINI_API_BASE lets you route through a proxy (or a local mock when testing).
const API = (process.env.GEMINI_API_BASE || "https://generativelanguage.googleapis.com/v1beta/models").replace(/\/$/, "");

export function geminiModel(): string {
  return process.env.GEMINI_MODEL || "gemini-3.8-flash";
}

/** Fast model used when the main one times out or is overloaded (see `fallbackMs`). */
export function geminiFallbackModel(): string {
  return process.env.GEMINI_FALLBACK_MODEL || "gemini-3.5-flash-lite";
}

class GeminiHttpError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

/** Worth retrying on another model: timed out, rate-limited, or a server-side failure. */
function retryable(e: unknown): boolean {
  if (e instanceof GeminiHttpError) return e.status === 429 || e.status >= 500;
  const name = (e as Error)?.name;
  return name === "TimeoutError" || name === "AbortError";
}

export async function generate(opts: {
  system: string;
  turns: ChatTurn[];
  search?: boolean;
  json?: boolean;
  timeoutMs?: number;
  /** If set, retry once on the fallback model with this budget when the main model times out or is overloaded. */
  fallbackMs?: number;
}): Promise<GeminiResult> {
  const key = process.env.GEMINI_API_KEY;
  if (!key) throw new Error("GEMINI_API_KEY is not set.");

  // Gemini rejects a conversation whose last turn is from the model.
  const turns = [...opts.turns];
  while (turns.length && turns[turns.length - 1].role === "model") turns.pop();
  if (!turns.length) throw new Error("Nothing to send to Gemini.");

  const body: Record<string, unknown> = {
    systemInstruction: { parts: [{ text: opts.system }] },
    contents: turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
  };
  if (opts.search) body.tools = [{ google_search: {} }];
  else if (opts.json) body.generationConfig = { responseMimeType: "application/json" };

  const main = geminiModel();
  try {
    return await callModel(main, body, key, opts.timeoutMs ?? 55_000);
  } catch (e) {
    const fallback = geminiFallbackModel();
    if (!opts.fallbackMs || fallback === main || !retryable(e)) throw e;
    console.warn(`[gemini] ${main} failed (${(e as Error).message}); retrying on ${fallback}`);
    return await callModel(fallback, body, key, opts.fallbackMs);
  }
}

async function callModel(model: string, body: Record<string, unknown>, key: string, timeoutMs: number): Promise<GeminiResult> {
  const res = await fetch(`${API}/${encodeURIComponent(model)}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, any>;
  if (!res.ok) {
    const msg = data?.error?.message ?? `HTTP ${res.status}`;
    throw new GeminiHttpError(`Gemini error: ${msg}`, res.status);
  }
  const cand = data?.candidates?.[0];
  const parts: any[] = cand?.content?.parts ?? [];
  const text = parts
    .filter((p) => typeof p.text === "string" && !p.thought)
    .map((p) => p.text)
    .join("")
    .trim();
  const chunks: any[] = cand?.groundingMetadata?.groundingChunks ?? [];
  const sources = chunks
    .map((c) => ({ title: String(c?.web?.title ?? ""), uri: String(c?.web?.uri ?? "") }))
    .filter((s) => s.uri.startsWith("http"));
  if (!text) {
    const reason = cand?.finishReason ?? data?.promptFeedback?.blockReason ?? "empty response";
    throw new Error(`Gemini returned no text (${reason}).`);
  }
  return { text, sources };
}

/** Pull the first JSON array/object out of a model reply (tolerates ```json fences and chatter). */
export function extractJson<T = unknown>(text: string): T | null {
  const fenced = /```(?:json)?\s*([\s\S]*?)```/i.exec(text);
  const candidates = [fenced?.[1], text];
  for (const c of candidates) {
    if (!c) continue;
    for (const [open, close] of [
      ["[", "]"],
      ["{", "}"],
    ] as const) {
      const a = c.indexOf(open);
      const b = c.lastIndexOf(close);
      if (a !== -1 && b > a) {
        try {
          return JSON.parse(c.slice(a, b + 1)) as T;
        } catch {
          /* try the next shape */
        }
      }
    }
  }
  return null;
}
