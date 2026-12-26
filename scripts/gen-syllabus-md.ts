// Writes SYLLABUS.md from the same data the app uses:  npm run syllabus:md
import { writeFileSync } from "node:fs";
import { getSyllabus } from "../src/data/syllabus";
import type { Task } from "../src/lib/types";

const { tasks } = getSyllabus({ includeAiVideos: false });
const h = (m: number) => `${Math.round(m / 6) / 10}h`;
const diff = (t: Task) => (t.difficulty ? ` (${{ E: "Easy", M: "Medium", H: "Hard" }[t.difficulty]})` : "");
const link = (t: Task) => (t.url ? `[${t.title}](${t.url})` : t.title);

const sections: { title: string; intro: string; filter: (t: Task) => boolean }[] = [
  { title: "1. DSA: Pratyush's 60-day sheet + Google gap pack", intro: "Pratyush's sheet in order. Google-only topics are slotted in right after the day they build on (marked **Google pack**). Videos ≈25 min, problems 20/40/60 min by difficulty.", filter: (t) => t.bucket === "dsa" },
  { title: "2. System design", intro: "The spine is Gaurav Sen's [System Design Playlist](https://www.youtube.com/playlist?list=PLMCXHnjXnTnvo6alSjVkgxV-VH6EPyvoX), in his order (estimation comes early, his 5 tips come last). Each session adds reading on what the video skips and interview questions. Designs are a 45-min paper attempt, then a comparison.", filter: (t) => t.bucket === "sd" },
  { title: "3. Craft, Googleyness & mocks", intro: "Rebuilding hand-coding (no autocomplete), Google's 2026 code-comprehension and AI-assisted formats, Googleyness & Leadership stories, and mock interviews. Gated by progress or date so they appear at the right time.", filter: (t) => t.bucket === "extra" },
];

let out = `# Syllabus: Road to Google\n\nGenerated from the app's data (\`npm run syllabus:md\`). Total required: **${h(tasks.filter((t) => !t.optional && t.bucket !== "ai").reduce((a, t) => a + t.estMin, 0))}**, plus spaced revisions.\n\nDSA spine: [60-Day Placement Sprint](https://perryvegehan.github.io/PWP_2_Months/) by Padho with Pratyush. The sheet's 30 AI-engineering videos are optional (off by default).\n`;
for (const s of sections) {
  const list = tasks.filter(s.filter).sort((a, b) => a.order - b.order);
  out += `\n## ${s.title}\n\n${s.intro} **${list.length} items, ${h(list.reduce((a, t) => a + t.estMin, 0))}.**\n`;
  let mod = "";
  for (const t of list) {
    if (t.module !== mod) {
      mod = t.module;
      out += `\n### ${mod}\n\n`;
    }
    const extra = [t.notBefore ? `from ${t.notBefore}` : "", t.gate ? `after \`${t.gate}\`` : "", t.series && t.spacingDays ? `every ≥${t.spacingDays} days` : ""].filter(Boolean).join(", ");
    out += `- ${link(t)}${diff(t)} · ${t.estMin} min${extra ? ` · _${extra}_` : ""}${t.note && t.kind === "problem" ? ` · ${t.note}` : ""}\n`;
    for (const q of t.questions ?? []) out += `  - ${q}\n`;
  }
}
writeFileSync("SYLLABUS.md", out);
console.log(`SYLLABUS.md written (${out.length} chars)`);
