// Finds fresh interview questions with Gemini + Google Search grounding.
// LinkedIn and X can't be scraped directly (login walls, terms of service, paid API), but posts
// that Google has indexed are reachable through search. For anything else, paste the post text.
import { db } from "./db";
import { extractJson, generate } from "./gemini";

export interface HotItem {
  title: string;
  kind?: "coding" | "system_design" | "behavioral" | string;
  description?: string;
  leetcode_slug?: string | null;
  pattern?: string | null;
  difficulty?: "E" | "M" | "H" | null;
  level?: string | null;
  location?: string | null;
  posted?: string | null;
  source_url?: string | null;
}

const FIELDS = `Return ONLY a JSON array (no prose, max 12 items). Each item:
{"title": "short name of the question",
 "kind": "coding" | "system_design" | "behavioral",
 "description": "1–2 sentences, in your own words, of what was asked, including any follow-up twist",
 "leetcode_slug": "closest well-known LeetCode problem slug, e.g. 'koko-eating-bananas', or null",
 "pattern": "main pattern, e.g. 'Graph BFS', 'Heap', 'Sliding window', or null",
 "difficulty": "E" | "M" | "H" | null,
 "level": "e.g. L3, L4, SDE-2, or null",
 "location": "city/country or null",
 "posted": "approximate post date YYYY-MM-DD or null",
 "source_url": "URL of the post or page where you found it, or null"}`;

export async function findHotQuestions(company: string, lookbackDays: number, today: string): Promise<{ items: HotItem[]; sources: { title: string; uri: string }[] }> {
  const system =
    "You are a research assistant who tracks what big tech companies are asking in software engineering interviews right now. You only report questions you actually found in sources; you never invent questions or URLs.";
  const prompt = `Today is ${today}. Use Google Search to find ${company} software-engineer interview experiences posted in the last ${lookbackDays} days: LeetCode Discuss interview-experience posts, Reddit (r/leetcode, r/developersIndia, r/cscareerquestions), public LinkedIn posts, X/Twitter posts, Glassdoor interview reviews, GeeksforGeeks interview experiences and Blind.
Prefer India-based loops (Bangalore, Hyderabad, Gurgaon, Pune) for SDE-1 / SDE-2 / L3 / L4, but include others if that's what's recent.
Extract each concrete question that was asked (coding, system design or behavioural). Skip vague mentions like "a graph question".
${FIELDS}
If you find nothing from that window, return [].`;
  const r = await generate({ system, turns: [{ role: "user", text: prompt }], search: true, timeoutMs: 58_000 });
  const parsed = extractJson<HotItem[]>(r.text);
  return { items: Array.isArray(parsed) ? parsed.filter((x) => x && typeof x.title === "string") : [], sources: r.sources };
}

export async function extractFromPost(text: string, company: string | null): Promise<HotItem[]> {
  const system =
    "You extract concrete interview questions from a pasted social-media post or interview experience. Only extract what's actually in the text.";
  const prompt = `${company ? `Company (if not stated in the post): ${company}\n` : ""}Post:\n"""\n${text.slice(0, 12000)}\n"""\n\n${FIELDS}\nSet source_url to null.`;
  const r = await generate({ system, turns: [{ role: "user", text: prompt }], json: true, timeoutMs: 45_000 });
  const parsed = extractJson<HotItem[]>(r.text);
  return Array.isArray(parsed) ? parsed.filter((x) => x && typeof x.title === "string") : [];
}

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const cleanSlug = (s?: string | null) => (s && /^[a-z0-9-]{3,100}$/.test(s) ? s : null);
const cleanDiff = (d?: string | null) => (d === "E" || d === "M" || d === "H" ? d : null);
const cleanUrl = (u?: string | null) => (u && /^https?:\/\/\S+$/.test(u) ? u.slice(0, 800) : null);

/** Store new questions; returns how many were new. Duplicates (same company + slug/title) are ignored. */
export async function saveHot(items: HotItem[], company: string | null, found: string, fallbackSource?: { title: string; uri: string }, sourceOverride?: string | null): Promise<number> {
  let added = 0;
  for (const it of items) {
    const slug = cleanSlug(it.leetcode_slug);
    const fp = `${norm(company ?? "")}|${slug ?? norm(it.title)}`;
    const src = cleanUrl(sourceOverride) ?? cleanUrl(it.source_url) ?? fallbackSource?.uri ?? null;
    const rows = await db()`
      insert into hot_questions (fingerprint, company, title, kind, description, slug, pattern, difficulty, level, location, posted, source_url, source_title, found_date)
      values (${fp}, ${company}, ${it.title.slice(0, 200)}, ${it.kind ?? null}, ${it.description?.slice(0, 1000) ?? null}, ${slug},
              ${it.pattern ?? null}, ${cleanDiff(it.difficulty)}, ${it.level ?? null}, ${it.location ?? null}, ${it.posted ?? null},
              ${src}, ${fallbackSource?.title ?? null}, ${found})
      on conflict (fingerprint) do nothing
      returning id`;
    added += rows.length;
  }
  return added;
}

export async function refreshHot(companies: string[], lookbackDays: number, today: string): Promise<{ company: string; added: number; error?: string }[]> {
  // In parallel, so the whole run fits inside one serverless function call.
  return Promise.all(
    companies.slice(0, 5).map(async (company) => {
      try {
        const { items, sources } = await findHotQuestions(company, lookbackDays, today);
        return { company, added: await saveHot(items, company, today, sources[0]) };
      } catch (e) {
        return { company, added: 0, error: (e as Error).message };
      }
    })
  );
}
