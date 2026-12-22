// Production load test: 1,000 concurrent simulated users.
// Run by .github/workflows/load-test.yml (workflow_dispatch). Uses throwaway
// accounts lt0001…lt1000@loadtest.offerline.invalid created for the test.
//
//   visitors   600 VUs  public pages (landing, sign-in, sign-up, privacy)
//   jobseekers 250 VUs  the job board's own queries against Supabase (anon key)
//   students   150 VUs  signed-in workspace load + save and own applications (RLS)
import http from 'k6/http';
import { check, sleep } from 'k6';
import { Trend, Counter } from 'k6/metrics';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.0.2/index.js';

const SITE = __ENV.SITE || 'https://offerline-app.vercel.app';
const SB = __ENV.SB_URL || 'https://cbbnclatyfjawkyrbjdh.supabase.co';
const KEY = __ENV.SB_KEY || 'sb_publishable_1v5oVZOuZr82Gu_Lk-QSrg_LYtVJVCR';
const PW = __ENV.LT_PASSWORD;
const PEAK = Number(__ENV.PEAK || 1000);
const HOLD = __ENV.HOLD || '2m';

const signIn = new Trend('sign_in_ms', true);
const signInLimited = new Counter('sign_in_rate_limited');

const JOB_COLUMNS = 'id,source,title,company,company_logo,location,work_mode,employment_type,level,salary_min,salary_max,salary_period,skills,eligibility,excerpt,url,posted_at,deadline,applicants,verified_employer,trust_score,trust_flags,is_active,apply_in_app';
const gz = { 'Accept-Encoding': 'gzip, deflate, br' };
const anon = { apikey: KEY, Authorization: `Bearer ${KEY}`, ...gz };

const ramp = (share) => [
  { duration: '30s', target: Math.round(PEAK * share * 0.2) },
  { duration: '60s', target: Math.round(PEAK * share) },
  { duration: HOLD, target: Math.round(PEAK * share) },
  { duration: '30s', target: 0 },
];

export const options = {
  setupTimeout: '4m',
  discardResponseBodies: false,
  scenarios: {
    visitors: { executor: 'ramping-vus', exec: 'visitor', startVUs: 0, stages: ramp(0.6), gracefulRampDown: '10s' },
    jobseekers: { executor: 'ramping-vus', exec: 'jobBoard', startVUs: 0, stages: ramp(0.25), gracefulRampDown: '10s' },
    students: { executor: 'ramping-vus', exec: 'workspace', startVUs: 0, stages: ramp(0.15), gracefulRampDown: '10s' },
  },
  thresholds: {
    'http_req_failed{kind:page}': ['rate<0.01'],
    'http_req_failed{kind:jobs}': ['rate<0.01'],
    'http_req_failed{kind:workspace}': ['rate<0.01'],
    'http_req_duration{kind:page}': ['p(95)<1000'],
    'http_req_duration{kind:jobs}': ['p(95)<1500'],
    'http_req_duration{kind:workspace}': ['p(95)<1000'],
  },
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'p(99)', 'max'],
};

// Sign in a pool of test accounts once. Supabase limits sign-ins per IP, and all
// simulated users share this runner's IP, so the pool is shared across VUs.
export function setup() {
  const tokens = [];
  if (!PW) return { tokens };
  for (let i = 1; i <= 1000 && tokens.length < 150; i++) {
    const email = `lt${String(i).padStart(4, '0')}@loadtest.offerline.invalid`;
    const res = http.post(`${SB}/auth/v1/token?grant_type=password`, JSON.stringify({ email, password: PW }), {
      headers: { apikey: KEY, 'Content-Type': 'application/json' }, tags: { kind: 'signin' },
    });
    signIn.add(res.timings.duration);
    if (res.status === 429) {
      signInLimited.add(1);
      break;
    }
    if (res.status === 200) {
      const body = res.json();
      tokens.push({ token: body.access_token, uid: body.user.id });
    }
    sleep(0.1);
  }
  console.log(`signed in ${tokens.length} test accounts`);
  return { tokens };
}

const think = (min, max) => sleep(min + Math.random() * (max - min));

export function visitor() {
  const pages = ['/', '/login', '/signup', '/privacy', '/signup?as=org'];
  const r1 = http.get(`${SITE}/`, { headers: gz, tags: { kind: 'page', name: 'landing' } });
  check(r1, { 'landing 200': (r) => r.status === 200 });
  think(2, 6);
  const path = pages[1 + Math.floor(Math.random() * (pages.length - 1))];
  const r2 = http.get(`${SITE}${path}`, { headers: gz, tags: { kind: 'page', name: path.split('?')[0] } });
  check(r2, { 'page 200': (r) => r.status === 200 });
  think(3, 8);
}

export function jobBoard() {
  const levels = Math.random() < 0.8 ? '&level=in.(intern,entry)' : '';
  const type = Math.random() < 0.3 ? '&employment_type=eq.internship' : '';
  const res = http.get(`${SB}/rest/v1/jobs?select=${JOB_COLUMNS}&is_active=eq.true${levels}${type}&order=posted_at.desc&limit=250`, {
    headers: anon, tags: { kind: 'jobs', name: 'job_board_list' },
  });
  check(res, { 'jobs 200': (r) => r.status === 200, 'jobs returned': (r) => r.status === 200 && r.json().length > 10 });
  const status = http.post(`${SB}/rest/v1/rpc/jobs_feed_status`, '{}', {
    headers: { ...anon, 'Content-Type': 'application/json' }, tags: { kind: 'jobs', name: 'feed_status' },
  });
  check(status, { 'feed status 200': (r) => r.status === 200 });
  // Reading listings and opening a few details happens in the browser without new requests
  think(20, 45);
}

export function workspace(data) {
  if (!data.tokens.length) { sleep(5); return; }
  const { token, uid } = data.tokens[(__VU - 1) % data.tokens.length];
  const auth = { apikey: KEY, Authorization: `Bearer ${token}`, ...gz };
  const load = http.get(`${SB}/rest/v1/user_data?select=state,updated_at&user_id=eq.${uid}`, { headers: auth, tags: { kind: 'workspace', name: 'workspace_load' } });
  const ok = check(load, { 'workspace 200': (r) => r.status === 200, 'own row only': (r) => r.status === 200 && r.json().length === 1 });
  const apps = http.get(`${SB}/rest/v1/job_applications?select=posting_id,status`, { headers: auth, tags: { kind: 'workspace', name: 'my_applications' } });
  check(apps, { 'applications 200': (r) => r.status === 200 });
  think(5, 15);
  if (ok) {
    const state = load.json()[0].state;
    state.profile.dsaSolved = (state.profile.dsaSolved || 0) + 1;
    const now = new Date().toISOString();
    const save = http.post(`${SB}/rest/v1/user_data`, JSON.stringify({ user_id: uid, state, updated_at: now, last_active_at: now }), {
      headers: { ...auth, 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' },
      tags: { kind: 'workspace', name: 'workspace_save' },
    });
    check(save, { 'save 2xx': (r) => r.status >= 200 && r.status < 300 });
  }
  think(10, 25);
}

export function handleSummary(data) {
  return { stdout: textSummary(data, { indent: ' ', enableColors: false }), 'summary.json': JSON.stringify(data, null, 2) };
}
