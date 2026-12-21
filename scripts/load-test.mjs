// Load test: node scripts/load-test.mjs [baseUrl]
// Defaults to a local production server (npm run build && npm start). Only point it at
// production deliberately: the job board route calls third-party APIs and is rate limited.
import autocannon from 'autocannon';

const base = process.argv[2] || 'http://localhost:3000';
const targets = [
  { path: '/', connections: 50 },
  { path: '/privacy', connections: 50 },
  { path: '/login', connections: 50 },
  { path: '/api/health', connections: 20 },
];

for (const t of targets) {
  const r = await autocannon({ url: base + t.path, connections: t.connections, duration: 10 });
  const errors = r.errors + r.timeouts + (r.non2xx || 0);
  console.log(
    `${t.path.padEnd(14)} ${String(Math.round(r.requests.average)).padStart(6)} req/s  p50 ${r.latency.p50}ms  p99 ${r.latency.p99}ms  errors ${errors}/${r.requests.total}`
  );
}
