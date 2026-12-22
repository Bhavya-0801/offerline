# Offerline

Run your placement season from one place: track applications, find live openings, match your resume to job descriptions, practise interviews and see which roles you're ready for.

Live: https://offerline-app.vercel.app

## Features

| Area | What it does |
| --- | --- |
| Dashboard | Setup checklist, funnel, readiness for your target roles, upcoming events, alerts |
| Applications | Board (drag and drop) and table views, edit/delete, timeline notes, schedule events, CSV export |
| Job board | Real-time India jobs and internships from organisations posting on Offerline, Unstop, 35 employers' own careers sites (Greenhouse, Lever, Ashby) and Himalayas remote roles, refreshed every 10–30 minutes and pushed live. Every listing gets a **trust check** (fee requests, WhatsApp-only contact, personal-email recruiters, ID requests, easy-money claims, stale or reposted ghost jobs) and an **Offerline Odds** score combining trust, your skill fit, competition (applicants) and freshness. |
| For organisations | Companies register (Student / Organisation switch on sign-in), post jobs and internships that go live on the job board within seconds, and review applicants: skill match against the posting, shortlist / interview / offer statuses the student sees live, private notes, CSV export. Organisations whose confirmed email is on their website's domain get a Verified badge; every posting runs through the same trust check |
| Resume match | Upload PDF/DOCX or paste; skill match, section checks, quantified-impact detection; saved versions with real response rates; optional AI review |
| Mock interviews | Voice (Chrome/Edge) or typed answers; filler words, pace, STAR structure; optional AI feedback with a model answer |
| Question bank | Blind 75 (LeetCode links) plus OS, DBMS, networks, OOP, behavioural, HR and system design, with progress tracking |
| Role readiness | Scores against 9 entry-level roles, what-if simulator, published fresher pay with sources |
| Insights | Response rate by source, referral vs cold, weekly activity, follow-up email templates |
| Calendar | Month view, `.ics` export with reminders |

Accounts and data are stored in Supabase (Mumbai region) with row-level security; each user can only access their own workspace. Users can export, restore and permanently delete their data from Settings.

## Backend

Supabase project `offerline`. Schema and policies: `supabase/migrations`. Operations, monitoring, rollback and security notes: [`docs/RUNBOOK.md`](docs/RUNBOOK.md).

## Environment variables (all optional)

| Variable | Purpose |
| --- | --- |
| `GEMINI_API_KEY` | Turns on AI resume review and interview feedback. Free key: https://aistudio.google.com/apikey |
| `GEMINI_MODEL` | Override the model (default `gemini-flash-latest`, falls back to `gemini-2.5-flash`) |

Without them, everything else works.

## API routes

- `POST /api/resume/parse` — PDF/DOCX/TXT to text (nothing stored)
- `GET /api/ai/status`, `POST /api/ai/resume`, `POST /api/ai/interview` — Gemini-backed feedback

## Live job feed

- `supabase/functions/ingest-jobs` — edge function that fetches and normalises listings, runs the trust check (`trust.ts`, unit tested in `tests/trust.test.ts`) and upserts through `public.ingest_jobs()`.
- pg_cron calls it every 10 minutes for Unstop and Himalayas and every 30 minutes for employer boards. Listings that disappear from an employer board or pass their deadline are closed.
- The app reads `public.jobs` directly (public read-only RLS) and subscribes to Supabase Realtime for new listings.
- Organisation postings: `public.org_postings` (owner-only RLS) → trigger → `publish-posting` edge function runs the trust check and upserts `offerline:<id>` into `public.jobs`. Students apply into `public.job_applications`; the organisation can read applications to its own postings and change only `status`. Employer notes are in `public.application_notes`, which students can't read.

## Development

```bash
npm install --legacy-peer-deps
npm run dev        # http://localhost:3000
npm test           # unit tests (Vitest)
npm run lint && npm run typecheck
npm run build
```

Next.js 16, React 19, TypeScript, Tailwind CSS 4, Recharts.

## Data sources

Pay figures: AmbitionBox, PayScale, Levels.fyi and Deloitte (as compiled by Masai School, Dec 2026), Dheya and Jobipo. Each figure links to its source in the app. Readiness thresholds are Offerline's guidance, not company cut-offs.
