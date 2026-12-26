"use client";

import { useEffect, useRef, useState } from "react";
import { Markdown } from "./Markdown";

export interface ChatMsg {
  role: "user" | "model";
  content: string;
  mode?: string | null;
  level?: number | null;
}

interface ModeInfo {
  key: string;
  label: string;
  help: string;
  starter?: string;
}

const PLACEHOLDER: Record<string, string> = {
  hint: "Optional: what have you tried so far?",
  approach: "Describe your approach in words: idea, data structures, complexity…",
  code: "Paste your code here…",
  explain: "Answer the question…",
  revise: "Write your recall: approach + complexity…",
  mock: "Talk to your interviewer…",
  debug: "Report the bugs you found (line + why + fix)…",
  gl: "Answer in STAR…",
  design: "Describe your design…",
  quiz: "Your answer, in your own words…",
  chat: "Ask anything about this topic…",
};

export function TutorChat({ id, modes, initialMode, initial, hintLevelUsed }: { id: string; modes: ModeInfo[]; initialMode: string; initial: ChatMsg[]; hintLevelUsed: number }) {
  const [mode, setMode] = useState(modes.find((m) => m.key === initialMode)?.key ?? modes[0].key);
  const [msgs, setMsgs] = useState<ChatMsg[]>(initial);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [level, setLevel] = useState(hintLevelUsed);
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [msgs, busy]);

  async function send(text: string, opts: { level?: number } = {}) {
    setBusy(true);
    setError("");
    const optimistic: ChatMsg = { role: "user", content: text || "…", mode, level: opts.level ?? null };
    setMsgs((m) => [...m, optimistic]);
    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ id, mode, level: opts.level, message: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Request failed");
      setMsgs((m) => [...m.slice(0, -1), { ...optimistic, content: data.userMessage }, { role: "model", content: data.reply, mode }]);
      if (opts.level) setLevel((l) => Math.max(l, opts.level!));
      setInput("");
    } catch (e) {
      setMsgs((m) => m.slice(0, -1));
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  async function reset() {
    if (!confirm("Clear this conversation?")) return;
    await fetch("/api/tutor", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ id, reset: true }) });
    setMsgs([]);
    setLevel(0);
  }

  const current = modes.find((m) => m.key === mode)!;
  const nextLevel = Math.min(5, level + 1);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {modes.map((m) => (
          <button key={m.key} onClick={() => setMode(m.key)} className={`btn btn-sm ${m.key === mode ? "btn-primary" : ""}`}>
            {m.label}
          </button>
        ))}
      </div>
      <p className="meta">{current.help}</p>

      <div className="card min-h-[240px] space-y-4 p-4">
        {msgs.length === 0 && <p className="text-mute">{mode === "hint" ? "Try for 15–20 minutes first. When you're stuck, take the smallest hint that gets you moving." : "Start when you're ready."}</p>}
        {msgs.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="ml-auto max-w-[85%] rounded-2xl rounded-br-sm bg-pinkdim px-4 py-2.5 text-[14.5px] whitespace-pre-wrap">
              {m.mode === "hint" && m.level ? <span className="meta mr-2 text-pink">L{m.level}</span> : null}
              {m.content}
            </div>
          ) : (
            <div key={i} className="max-w-[92%] text-[14.5px] leading-relaxed text-soft">
              <Markdown text={m.content} />
            </div>
          )
        )}
        {busy && <p className="meta animate-pulse">thinking…</p>}
        <div ref={bottom} />
      </div>

      {error && <p className="text-sm text-red">{error}</p>}

      {mode === "hint" && (
        <div className="flex flex-wrap items-center gap-2">
          <button disabled={busy || level >= 5} className="btn btn-primary" onClick={() => send(input.trim(), { level: nextLevel })}>
            {level >= 5 ? "All 5 hints used" : `Get hint ${nextLevel} of 5`}
          </button>
          <span className="meta">
            {level === 0 ? "No hints used yet" : `Hints used: ${level}/5`}
            {level >= 3 ? ". Mark this one “✓ Hints” or “✓ Solution” when you finish, so it comes back for revision sooner." : ""}
          </span>
        </div>
      )}

      <form
          onSubmit={(e) => {
            e.preventDefault();
            if (mode === "hint") send(input.trim(), { level: Math.max(1, level) });
            else send(input.trim());
          }}
          className="space-y-2"
        >
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) (e.currentTarget.form as HTMLFormElement).requestSubmit();
            }}
            rows={mode === "code" || mode === "debug" ? 10 : 3}
            className={`input ${mode === "code" || mode === "debug" ? "font-mono text-[13px]" : ""}`}
            placeholder={PLACEHOLDER[mode] ?? "Type here…"}
          />
          <div className="flex flex-wrap items-center gap-2">
            <button disabled={busy || (!input.trim() && !current.starter && mode !== "hint")} className="btn">
              {!input.trim() && current.starter ? `Start: ${current.label}` : mode === "hint" ? "Reply (same hint level)" : "Send"}
            </button>
            <span className="meta">⌘/Ctrl + Enter to send</span>
            {msgs.length > 0 && (
              <button type="button" onClick={reset} className="meta ml-auto hover:text-red">
                clear conversation
              </button>
            )}
          </div>
        </form>
    </div>
  );
}
