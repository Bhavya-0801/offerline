import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/lib/server/rate-limit', () => ({ isRateLimited: async () => false, tooMany: () => new Response(null, { status: 429 }) }));

const himalayas = {
  jobs: [
    { title: 'Junior Backend Engineer', companyName: 'Acme', applicationLink: 'https://himalayas.app/x?utm_source=api', guid: 'https://himalayas.app/companies/acme/jobs/x',
      description: '<p>Java <b>SQL</b></p><script>bad()</script>', excerpt: 'Java SQL', employmentType: 'Full Time', categories: ['Backend'],
      locationRestrictions: ['India'], minSalary: 800000, maxSalary: 1000000, currency: 'INR', salaryPeriod: 'annual', pubDate: 1797800000 },
    { title: 'No link', companyName: 'Bad', applicationLink: 'javascript:alert(1)' },
  ],
};
const jobicy = { jobs: [
  { id: 1, url: 'https://jobicy.com/jobs/1', jobTitle: 'Remote Dev', companyName: 'Beta', jobGeo: 'USA', jobType: ['full-time'], pubDate: '2026-12-01' },
  { id: 2, url: 'https://jobicy.com/jobs/2', jobTitle: 'Global Dev', companyName: 'Gamma', jobGeo: 'Anywhere', jobType: ['full-time'], jobLevel: 'Any', pubDate: '2026-12-02' },
] };

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const body = url.includes('himalayas') ? himalayas : url.includes('jobicy') ? jobicy : {};
    return new Response(JSON.stringify(body), { status: 200, headers: { 'content-type': 'application/json' } });
  }));
});

describe('GET /api/jobs', () => {
  it('normalises, sanitises and filters listings', async () => {
    const { GET } = await import('@/app/api/jobs/route');
    const { NextRequest } = await import('next/server');
    const res = await GET(new NextRequest('http://localhost/api/jobs?q=backend'));
    const data = await res.json();
    const titles = data.jobs.map((j: { title: string }) => j.title);
    expect(titles).toContain('Junior Backend Engineer');
    expect(titles).toContain('Global Dev');
    expect(titles).not.toContain('No link');      // unsafe link dropped
    expect(titles).not.toContain('Remote Dev');   // USA-only role filtered out
    const acme = data.jobs.find((j: { company: string }) => j.company === 'Acme');
    expect(acme.description).not.toContain('<');
    expect(acme.description).not.toContain('bad()');
    expect(acme.salary).toBe('₹8L–₹10L/yr');
  });
});
