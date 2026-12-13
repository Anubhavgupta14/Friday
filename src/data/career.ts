// "Extra" bucket: rebuilding hand-coding, Google's 2026 formats, Googleyness & Leadership, and mocks.
// These fill the smaller weekend/Friday slot. Gates and dates keep them from showing up too early.

export interface ExtraItem {
  id: string;
  area: "craft" | "beh" | "mock";
  module: string;
  title: string;
  kind: "learn" | "practice" | "story" | "mock";
  estMin: number;
  note?: string;
  url?: string;
  gate?: string;
  notBefore?: string;
  series?: string;
  spacingDays?: number;
  optional?: boolean;
}

const items: ExtraItem[] = [];
const add = (i: ExtraItem) => items.push(i);

// ── Rebuild your hands (first thing) ─────────────────────────
add({
  id: "craft-no-ai",
  area: "craft",
  module: "Rebuild hand-coding",
  title: "Turn off AI autocomplete wherever you practise (LeetCode editor, VS Code profile for DSA)",
  kind: "practice",
  estMin: 10,
  note:
    "Google phone screens are often in a doc-style editor with no autocomplete and no run button. Practise the way you'll be tested.",
});

// Weekly "doc reps": re-solve an old problem in a plain doc, then test it.
for (let i = 1; i <= 18; i++) {
  add({
    id: `craft-doc-${i}`,
    area: "craft",
    module: "Rebuild hand-coding",
    title: `Doc rep #${i}: re-solve a solved Medium in a plain doc (no autocomplete, no run), then paste & test`,
    kind: "practice",
    estMin: 35,
    series: "doc-rep",
    spacingDays: 6,
    note: "The app picks a random problem you've already solved. Write it top to bottom, then dry-run one example before running it.",
  });
}

// Implement core structures by hand, unlocked when you meet them in the DSA track.
const impl: Array<[string, string, string]> = [
  ["heap", "Binary heap (push, pop, heapify)", "pwp-29-p1"],
  ["lru", "LRU cache (hashmap + doubly linked list)", "pwp-20-p1"],
  ["iterator", "An iterator class over a nested structure, in your interview language", "pwp-37-p1"],
  ["trie", "Trie with insert / search / startsWith", "gp-trie-p1"],
  ["dsu", "Union-Find with path compression + union by rank", "gp-dsu-p1"],
  ["dijkstra", "Dijkstra with a priority queue", "pwp-46-p1"],
  ["token-bucket", "Token-bucket rate limiter class", "sd-rate-limit-algos"],
  ["segtree", "Segment tree: point update, range sum", "gp-range-p1"],
];
for (const [k, t, gate] of impl) {
  add({
    id: `craft-impl-${k}`,
    area: "craft",
    module: "Rebuild hand-coding",
    title: `From scratch, timed (30 min): ${t}`,
    kind: "practice",
    estMin: 40,
    gate,
    note: "No references. If you get stuck, ask the tutor for a nudge, not code.",
  });
}

// Google's 2026 additions: code comprehension + AI-assisted coding.
for (let i = 1; i <= 5; i++) {
  add({
    id: `craft-read-${i}`,
    area: "craft",
    module: "Google 2026 formats",
    title:
      i === 1
        ? "Code reading: explain a ~200-line module from an open-source library you use, in 10 bullet points"
        : `Debug drill #${i - 1}: fix the bugs in an unfamiliar ~150-line file the tutor generates (Debug drill mode)`,
    kind: "practice",
    estMin: 45,
    series: "code-read",
    spacingDays: 10,
    notBefore: "2027-01-10",
    note:
      "Google is adding a code-comprehension round where you read, debug and improve existing code, with Gemini available. Read first, form a hypothesis, then test it.",
  });
}
for (let i = 1; i <= 3; i++) {
  add({
    id: `craft-aipair-${i}`,
    area: "craft",
    module: "Google 2026 formats",
    title: `AI-assisted coding drill #${i}: solve a Medium with Gemini as your pair. Narrate every prompt, verify every line, write tests`,
    kind: "practice",
    estMin: 45,
    series: "ai-pair",
    spacingDays: 12,
    notBefore: "2027-03-01",
    note:
      "In the AI-assisted format you're judged on how you prompt, validate and debug, and you still have to own every line. Leaning on the AI without understanding scores badly.",
  });
}

// ── Googleyness & Leadership (from Feb 2027) ─────────────────
add({
  id: "beh-intro",
  area: "beh",
  module: "Googleyness & Leadership",
  title: "Understand the G&L round: what's scored, and the new technical-design talk about your past work",
  kind: "learn",
  estMin: 30,
  notBefore: "2027-02-01",
  note: "Ambiguity, ownership, collaboration, feedback, doing the right thing. Prepare 7–8 real stories in STAR form.",
});
const designDocs: Array<[string, string]> = [
  ["ithriveos", "Design write-up: iThriveOS clinical pipeline (OCR → parsing → LLM evaluation → protocols). What breaks at 100× load?"],
  ["hrms", "Design write-up: HRMS & ATS (biometric sync, payroll jobs, job-board APIs). Trade-offs you made"],
  ["vision-agent", "Design write-up: Web Vision Agent (WebRTC streaming + per-session k8s sandboxes)"],
];
for (const [k, t] of designDocs) {
  add({ id: `beh-design-${k}`, area: "beh", module: "Googleyness & Leadership", title: t, kind: "story", estMin: 45, notBefore: "2027-02-01" });
}
const stories: string[] = [
  "Story: iThriveOS pipeline cut review time from 5–6 hours to 5 minutes (impact + ownership)",
  "Story: replacing ClickUp company-wide with iThrive Task (influence without authority)",
  "Story: in-house HRMS replacing Keka (ambiguity + stakeholders)",
  "Story: LMS automation saving ₹40k/month (bias for action)",
  "Story: human-in-the-loop takeover for the vision agent (technical depth)",
  "Story: Razorpay subscriptions and +50% revenue (business impact)",
  "Story: a bug or failure you shipped and what you changed afterwards",
  "Story: a disagreement with a manager or teammate and how it ended",
];
stories.forEach((t, i) =>
  add({ id: `beh-story-${i + 1}`, area: "beh", module: "Googleyness & Leadership", title: `${t}: write it in STAR`, kind: "story", estMin: 30, notBefore: "2027-02-15" })
);
add({ id: "beh-pitch", area: "beh", module: "Googleyness & Leadership", title: "90-second 'Tell me about yourself' + 'Why Google?'", kind: "story", estMin: 30, notBefore: "2027-02-15" });
for (let i = 1; i <= 4; i++) {
  add({
    id: `beh-aloud-${i}`,
    area: "beh",
    module: "Googleyness & Leadership",
    title: `Say it out loud #${i}: answer 2 G&L questions on video (2 min each), watch it back, fix one habit`,
    kind: "practice",
    estMin: 30,
    notBefore: "2027-03-15",
    series: "beh-aloud",
    spacingDays: 7,
  });
}
for (let i = 1; i <= 3; i++) {
  add({
    id: `beh-mock-${i}`,
    area: "mock",
    module: "Mocks",
    title: `Mock G&L round with the Gemini interviewer (#${i})`,
    kind: "mock",
    estMin: 45,
    notBefore: "2027-04-15",
    series: "beh-mock",
    spacingDays: 12,
  });
}

// ── Mocks ────────────────────────────────────────────────────
for (let i = 1; i <= 12; i++) {
  add({
    id: `mock-gemini-${i}`,
    area: "mock",
    module: "Mocks",
    title: `Gemini mock coding interview #${i}: one unseen problem, 45 min, think out loud`,
    kind: "mock",
    estMin: 50,
    gate: "pwp-33-p1",
    series: "mock-gemini",
    spacingDays: 6,
    note: "Use a fresh hot question. Clarify → brute force → optimise → code → test → complexity.",
  });
}
for (let i = 1; i <= 6; i++) {
  add({
    id: `mock-peer-${i}`,
    area: "mock",
    module: "Mocks",
    title: `Peer mock #${i} (a friend at a product company, or a peer-mock platform), with feedback notes`,
    kind: "mock",
    estMin: 60,
    notBefore: "2027-04-01",
    series: "mock-peer",
    spacingDays: 9,
  });
}

/** Ordering inside the extra bucket: hand-coding first, then interleave. */
export const EXTRA_ITEMS: ExtraItem[] = items;
