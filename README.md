# Road to Google 🚀

A personal prep dashboard that plans your study day by day, adjusts when life happens, coaches you with hints instead of answers, and emails your partner when you slack off.

Built for: ~2 h on office days, 3–4 h on weekend days, interview-ready by **July 2027** (Google L3/L4, SDE-2 level).

| Page | What it does |
|---|---|
| **Today** | Pick today's subject, **DSA** or **System design**, and get a list that's only about that. DSA days include revisions and craft/mocks. Tick problems as *solved alone*, *with hints* or *saw solution*. "Can't do the full plan today?" switches to a light day or a day off. |
| **Plan** | The next 14 days, plus the full syllabus with tick boxes. You can import sheet progress and add your own tasks. |
| **Hot questions** | Fresh interview questions found by Gemini + Google Search every morning, or extracted from a post you paste. Add any of them to your plan, or practise one as a mock. |
| **Tutor** | Gemini coach with hint levels 1–5, approach check, code review, explain-back quiz, revision, mock interviewer, debug drills, a system-design interviewer and a G&L mock. It never gives you the solution. |
| **Partner page** `/p/<token>` | For your girlfriend: today's status and list, streak, a 4-week heatmap, days off with reasons, and a button to send you a nudge. No login needed. |

---

## How the plan adapts

- **Nothing in the future is stored.** Each day is computed from *what's still undone* × *that day's minutes* × *that day's split*. If you miss a day, the work stays at the front of the queue. If you finish early, work gets pulled forward.
- **Only today is frozen**, the first time you open it (or at ~7 am via the morning job), so the list doesn't shift while you work and accountability has something fixed to compare against.
- **Each day is one subject.** Wed and Sat are system design days by default and the rest are DSA days. Switch any day from **Today** or **Plan**. Every Mon–Sun week keeps at least 2 system design sessions: if you miss one, take the day off or switch it to DSA, a later day that week takes over.
- **Default minutes per day** are Mon–Fri 120, Sat–Sun 210. System design days are 100% system design. DSA days split like this:
  - Mon / Tue / Thu: DSA 75%, revision 25%
  - Fri: DSA 55%, craft/G&L/mocks 30%, revision 15%
  - Sun: DSA 45%, craft/G&L/mocks 35%, revision 20%

  Unused minutes flow to DSA first. Change all of this in **Settings**.
- **Spaced revision**: a solved problem comes back at +7/+30 days if you solved it alone (+14 for an Easy), +3/+10/+30 with hints, and +2/+7/+21/+45 if you saw the solution.
- **Gates**: items wait for what they need. For example, "implement a heap from scratch" waits until you've done heaps, mocks start once recursion is done, and Googleyness & Leadership work starts in Feb 2027.
- **Projected ready date**: the app simulates forward day by day and shows whether you're ahead of or behind the target, and roughly how many extra minutes a day would close the gap.

## Accountability (email)

| When (IST) | Who gets it | Condition |
|---|---|---|
| ~7:00 am daily | **Her** + you | Yesterday was *missed* (under 40% of plan done) or *partial* (under 80%). The partial email can be turned off. |
| ~7:00 am daily | You | Today's plan |
| ~7:00 am Mondays | Her + you | Weekly summary |
| ~9:30 pm daily | Her + you | Under 25% of today's plan done by then (turn off in Settings) |
| When you mark a day off | Her | Only after your free rest days for the week (default 1). Includes your reason. |
| When she taps "nudge" | You | Her message (max 5 per 24 h) |

## Syllabus (see `SYLLABUS.md` for every item)

- **DSA spine: Pratyush's 60-Day Placement Sprint**, all 131 DSA videos and 186 problems, in his order. The sheet's 30 AI-engineering videos are optional and off by default, since you already build RAG and agents at work.
- **Google gap pack**, about 50 extra free LeetCode problems slotted in after the day they build on:
  - design-a-data-structure rounds (LFU, Snapshot Array, Time-Based KV…)
  - tries
  - Union-Find
  - Google-level graphs (BFS with state, Euler paths, bridges)
  - segment tree / Fenwick tree
  - harder DP (interval, tree, bitmask)
  - strings and greedy
  - a mixed set with no pattern labels
- **System design spine: Gaurav Sen's [System Design Playlist](https://www.youtube.com/playlist?list=PLMCXHnjXnTnvo6alSjVkgxV-VH6EPyvoX)**, 25 videos in 32 sessions. Around them:
  - deeper reading on what each video skips, using his other videos where he has one and free articles otherwise
  - 17 sets of interview questions, which the tutor can quiz you on
  - 20 full designs (attempt on paper, then compare), including toll-highway billing, which was reported in a 2026 Google L4 loop
  - 6 mock design interviews with the tutor
  - low-level / design-coding hybrids (log suppression, an ad server, a file system…)
  - summaries of Google's infra papers (GFS, MapReduce, Bigtable, Spanner, Borg)
- **Craft**:
  - turn off AI autocomplete
  - weekly "doc reps" (code in a plain doc, then test)
  - implement core structures from scratch
  - Google's 2026 **code-comprehension** and **AI-assisted coding** formats
- **Googleyness & Leadership**: 8 STAR stories from your resume, design write-ups of iThriveOS, the HRMS and the Vision Agent, and practice out loud.
- **Mocks**: 12 Gemini coding mocks, 6 peer mocks and 3 G&L mocks.

About 330 hours of required work. At your capacity the projection lands mid-June 2027, which leaves buffer for missed days.

---

## Setup (about 20 minutes)

### 1. Accounts and keys
1. **Supabase**: create a project (region *Mumbai*), then go to **Connect → Transaction pooler** and copy the connection string (port **6543**). That's `DATABASE_URL`.
2. **Gemini**: get an API key at https://aistudio.google.com. That's `GEMINI_API_KEY`.
3. **Gmail app password** (to email her without owning a domain): Google Account → Security → turn on 2-Step Verification → *App passwords* → create one. That's `GMAIL_APP_PASSWORD`, and `GMAIL_USER` is your Gmail address.
   *(Resend also works, but only with a domain you've verified there. Its test address can only email you.)*
4. Generate secrets for `APP_SECRET`, `CRON_SECRET` and `PARTNER_TOKEN`:
   ```bash
   openssl rand -base64 32   # APP_SECRET
   openssl rand -base64 32   # CRON_SECRET
   openssl rand -hex 16      # PARTNER_TOKEN
   ```

### 2. Run locally
```bash
npm install
cp .env.example .env.local        # fill it in
npm run db:setup -- --done-through=5   # creates tables + marks sheet days 1–5 done
npm run dev                       # http://localhost:3000
```
Use `EMAIL_DRY_RUN=1` locally to print emails instead of sending them.

### 3. Deploy (Vercel Hobby, free)
1. Push this folder to a **private** GitHub repo.
2. Import it in Vercel, add every variable from `.env.example` (including `CRON_SECRET` and `APP_URL=https://<your-app>.vercel.app`), then deploy.
3. The three cron jobs run from GitHub Actions ([.github/workflows/cron.yml](.github/workflows/cron.yml)), which calls each endpoint with `Authorization: Bearer $CRON_SECRET`. In the GitHub repo, go to **Settings → Secrets and variables → Actions** and add:
   - secret `CRON_SECRET`: the same value as in Vercel
   - variable `APP_URL`: `https://<your-app>.vercel.app`

   GitHub runs schedules only from the default branch, often a few minutes late. Emails are sent at most once per day each, so a late or repeated run is harmless:

   | Job | UTC | IST |
   |---|---|---|
   | `/api/cron/hot` | 23:30 | ~5:00 am |
   | `/api/cron/morning` | 01:30 | ~7:00 am |
   | `/api/cron/night` | 16:00 | ~9:30 pm |
4. Open the app, log in with `APP_PASSCODE`, then go to **Settings**:
   - check both email addresses
   - click **Send me a test email**
   - click **Send her intro email**
   - copy her partner link and send it to her

To test a job by hand, open **Actions → Cron → Run workflow** and pick the job, or:
```bash
curl -H "Authorization: Bearer $CRON_SECRET" https://<your-app>.vercel.app/api/cron/morning
```

## How the hot-questions finder works
LinkedIn and X can't be scraped directly: they need a login, their terms forbid it, and X's API is paid. Instead, the daily job asks Gemini with **Grounding with Google Search** to find interview experiences from the last N days. That covers LeetCode Discuss, Reddit, Glassdoor, GfG, Blind, and the public LinkedIn/X posts Google has indexed. Gemini then pulls out the concrete questions as JSON with source links. If you see a good post it missed, paste its text on the Hot page and Gemini extracts the questions.

Google bills search grounding per search query on Gemini 3 models. One run per company per day is small, but check your quota in AI Studio. Fewer companies in Settings means fewer searches.

## Customising
- **Model**: set `GEMINI_MODEL` (default `gemini-3.8-flash`) when a newer one ships. `GEMINI_API_BASE` lets you route through a proxy.
- **Syllabus**: the source files are `src/data/google-pack.ts`, `system-design.ts`, `career.ts` and `pwp-sheet.json`. Task ids are stable, so editing text is safe. Run `npm run syllabus:md` to regenerate `SYLLABUS.md`.
- **Tutor rules**: `src/lib/tutor.ts`.
- **Tests**: `npm test` runs the planner unit tests.

## Stack
Next.js 16 (App Router, server actions) · Postgres (Supabase) via `pg` · Gemini REST API · Gmail SMTP / Resend · GitHub Actions cron · Tailwind 4.

Credits: the DSA spine is the [60-Day Placement Sprint](https://perryvegehan.github.io/PWP_2_Months/) by Padho with Pratyush. The system design spine is Gaurav Sen's System Design Playlist. Watch their videos on YouTube. This app only links to them.
# Friday
