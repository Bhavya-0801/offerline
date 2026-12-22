# Offerline operations runbook

## Architecture
- **Web app:** Next.js 16 on Vercel (auto-deploys `main`; every PR gets a preview URL). Vercel's edge network load-balances and scales instances automatically; no separate load balancer is needed.
- **Backend:** Supabase project `offerline` (`cbbnclatyfjawkyrbjdh`, Mumbai / ap-south-1): Auth, Postgres with row-level security, pg_cron.
- **Secrets:** none are needed in the repo. The Supabase URL and *publishable* key are public by design. Optional server secrets (`GEMINI_API_KEY`) live only in Vercel → Settings → Environment Variables. Never add a Supabase service-role key; nothing needs it.

## CI/CD
- `.github/workflows/ci.yml` runs on every push and PR: lint, typecheck, unit tests (`npm test`), production build, `npm audit` (high+), and a gitleaks secret scan.
- Vercel deploys after push. To stop a red build from reaching production, enable GitHub branch protection on `main` requiring the **CI / checks** and **CI / security** jobs.

## Monitoring
| What | Where |
| --- | --- |
| Uptime | `.github/workflows/uptime.yml` probes `/` and `/api/health` (app + database) every 15 min. A failed run emails the repo owner. |
| Errors | Client errors (`/api/errors`) and server errors (`src/instrumentation.ts`) are stored in `private.error_events` for 30 days. View: Supabase → SQL editor → `select * from private.recent_errors;` |
| Performance | Vercel Speed Insights + Web Analytics (cookieless, loaded only after the visitor allows analytics). Enable both in the Vercel project's Analytics / Speed Insights tabs. |
| Database | Supabase → Reports, and Advisors (security/performance lints). |

## Rollback a bad deploy
1. **Fastest (seconds):** Vercel → project → Deployments → pick the last good deployment → ⋯ → **Instant Rollback**.
2. **Code rollback:** GitHub → Actions → **Rollback** → Run workflow with the last good commit SHA. It adds revert commits to `main` and Vercel redeploys.
3. **Database:** migrations are in `supabase/migrations`. Write a new forward migration to undo a change. Supabase takes daily backups (Database → Backups).

## Restore user data
- Users: Settings → Download backup / Restore from backup. Restores are covered by unit tests (`tests/storage.test.ts`: export → parse → identical state).
- Operator: restore the database from Supabase → Database → Backups.

## Rate limits and spend guards
- Per user/IP limits in Postgres (`public.check_rate_limit`): AI resume 6/min, AI interview 12/min, resume upload 10/min, job board 30/min, error reports 20/min.
- Site-wide cap: 400 AI calls/day (`global:ai-daily`), so a leaked page can't run up a bill.
- **Set billing alerts (owner-only, in dashboards):**
  - Supabase → Organization → Billing: keep **Spend Cap** on (default on the free plan).
  - Vercel → Settings → Billing → **Spend Management**: set a monthly limit and alert.
  - Google AI Studio / Cloud console → Billing → **Budgets & alerts** for the Gemini key (free tier has no charges unless billing is linked).

## Data retention (pg_cron job `offerline-retention`, daily 02:00 IST)
- Error reports: 30 days · rate-limit counters: 2 days
- Accounts inactive 24 months: deleted with all data · unconfirmed sign-ups: 30 days

## Email (required for password reset at scale)
Supabase's built-in email only delivers to members of the Supabase team and is heavily rate-limited. Before launch:
1. Create a free account with an SMTP provider (e.g. Resend, Brevo) and verify a sending domain.
2. Supabase → Authentication → Emails → SMTP Settings → enable custom SMTP and enter the provider's host, port, user and password.
3. Keep **Confirm email** on (Authentication → Sign In / Providers).
Auth URLs are already set: Site URL `https://offerline-app.vercel.app`, redirects for production, Vercel previews and `localhost:3000`.

## Security checks
- `supabase/tests/rls_check.sql`: row-level security regression test (run in the SQL editor; rolls back).
- Proxy (`src/proxy.ts`) requires a session for every app page and 404s admin/scanner paths. There are no admin routes.
- API auth: AI and upload routes require a verified Supabase session (`requireUser`); `/api/health`, `/api/errors` are public and rate limited. The job feed is read straight from Supabase (`public.jobs`, select-only for everyone); only the `ingest-jobs` edge function, via the security-definer `ingest_jobs()` granted to `service_role`, can write it.
- Job feed health: `select * from private.job_ingest_runs order by ran_at desc limit 20;` A source failing repeatedly shows `ok = false` with the error. `select * from public.jobs_feed_status();` gives last success per source.
- Headers: CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy.

## Load test
`npm run build && npm start` then `npm run test:load` (or `node scripts/load-test.mjs <url>`). Last local result (1 instance, 2 vCPU): 650–1,100 req/s, p99 < 110 ms, 0 errors.

## Organisation accounts

- Tables: `organisations` (one per owner; `domain_verified` is computed by a trigger from the confirmed sign-in email vs the website domain and can't be set by the client), `org_postings`, `job_applications`, `application_notes`. RLS helpers `private.owns_org/owns_posting/owns_application` are the only functions in `private` that signed-in users can execute.
- Publishing: the `org_postings_publish` trigger calls the `publish-posting` edge function through pg_net. It re-reads the posting, so calling it directly can't change what is published. Closing or deleting a posting updates `public.jobs` directly in the trigger.
- Limits enforced in the database: 25 open postings and 15 new postings a day per organisation, deadlines within 120 days, 30 applications a day per student, one application per posting, organisations can't apply.
- Expired postings are closed nightly by `offerline-close-postings` (pg_cron, 00:05 IST).
- Security checks: `supabase/tests/org_rls_check.sql`.

## Load test — 22 Dec 2026 (production)

`.github/workflows/load-test.yml` → `scripts/load/k6-production.js`, run from a GitHub-hosted runner (US) against Vercel and Supabase (Mumbai).
1,000 concurrent simulated users for 2 minutes at peak (4 minutes total): 600 browsing public pages, 250 on the job board, 150 signed-in students loading and saving their workspace (1,000 throwaway accounts `lt*@loadtest.offerline.invalid`).

| | Requests | Failed | Median | p95 | p99 |
| --- | --- | --- | --- | --- | --- |
| Pages (Vercel) | 22,318 | 0 | 51 ms | 73 ms | 126 ms |
| Job board (Supabase REST) | 2,882 | 0 | 718 ms | 866 ms | 1.5 s |
| Workspace load/save (RLS) | 2,953 | 0 | 274 ms | 339 ms | 1.0 s |

28,200 requests, 0 failed, 30,581/30,581 checks passed. Database at peak: 17/60 connections, no lock waits, 100% cache hit.
Supabase latencies include ~245 ms of US→Mumbai network time per request; users in India don't pay that.
Supabase Auth allowed ~45 sign-ins from one IP before rate-limiting (Auth → Rate Limits). Raise it before placement drives where a whole campus signs in from one NATed IP.
