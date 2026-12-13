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

export async function generate(opts: {
  system: string;
  turns: ChatTurn[];
  search?: boolean;
  json?: boolean;
  timeoutMs?: number;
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

  const res = await fetch(`${API}/${encodeURIComponent(geminiModel())}:generateContent`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-goog-api-key": key },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(opts.timeoutMs ?? 55_000),
    cache: "no-store",
  });
  const data = (await res.json().catch(() => ({}))) as Record<string, any>;
  if (!res.ok) {
    const msg = data?.error?.message ?? `HTTP ${res.status}`;
    throw new Error(`Gemini error: ${msg}`);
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
