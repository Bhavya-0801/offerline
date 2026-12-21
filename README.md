# Offerline

Run your placement season from one place: track applications, find live openings, match your resume to job descriptions, practise interviews and see which roles you're ready for.

Live: https://placement-os-zeta.vercel.app

## Features

| Area | What it does |
| --- | --- |
| Dashboard | Setup checklist, funnel, readiness for your target roles, upcoming events, alerts |
| Applications | Board (drag and drop) and table views, edit/delete, timeline notes, schedule events, CSV export |
| Job board | Live entry-level and internship openings open to candidates in India (Himalayas, Jobicy, optional Adzuna India); save to applications in one click |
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
| `ADZUNA_APP_ID`, `ADZUNA_APP_KEY` | Adds on-site Indian job listings. Free key: https://developer.adzuna.com |

Without them, everything else works.

## API routes

- `GET /api/jobs?q=&level=entry|any&type=any|intern|full-time` — aggregated job listings, cached 1 hour
- `POST /api/resume/parse` — PDF/DOCX/TXT to text (nothing stored)
- `GET /api/ai/status`, `POST /api/ai/resume`, `POST /api/ai/interview` — Gemini-backed feedback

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
