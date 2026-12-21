import { describe, expect, it } from 'vitest';
import {
  computeOdds, formatInrPay, internshalaSearchUrl, linkedInSearchUrl, rowToJob, safeSearchTerm, type JobRow,
} from '@/lib/jobs';
import type { UserSkill } from '@/lib/types';

const now = Date.parse('2026-12-22T06:00:00Z');
const row = (over: Partial<JobRow> = {}): JobRow => ({
  id: 'unstop:1', source: 'unstop', title: 'Backend Developer Intern', company: 'Acme', company_logo: null,
  location: 'Bengaluru', cities: ['Bengaluru'], work_mode: 'onsite', employment_type: 'internship', level: 'intern',
  salary_min: 15000, salary_max: 25000, salary_period: 'month', skills: ['Node.js', 'PostgreSQL', 'Docker'],
  eligibility: ['Engineering Students'], excerpt: 'Build APIs with Node.js and PostgreSQL.', url: 'https://unstop.com/internships/x-1',
  posted_at: '2026-12-21T06:00:00Z', deadline: '2027-01-05T00:00:00Z', applicants: 12, views: 300,
  verified_employer: false, trust_score: 95, trust_flags: [], first_seen: '2026-12-21T06:00:00Z', is_active: true, ...over,
});
const skill = (name: string): UserSkill => ({ id: name, name, category: 'backend', level: 'intermediate' } as UserSkill);

describe('formatInrPay', () => {
  it('formats monthly stipends and yearly CTC in Indian units', () => {
    expect(formatInrPay(15000, 25000, 'month')).toBe('₹15k–25k/month');
    expect(formatInrPay(300000, 420000, 'year')).toBe('₹3–4.2 LPA');
    expect(formatInrPay(null, 1200000, 'year')).toBe('₹12 LPA');
    expect(formatInrPay(null, null, 'month')).toBeUndefined();
  });
});

describe('computeOdds', () => {
  it('rates a fresh, trusted, low-competition match as strong', () => {
    const odds = computeOdds(rowToJob(row()), [skill('Node.js'), skill('PostgreSQL'), skill('Docker')], now, ['Backend Engineer']);
    expect(odds.band).toBe('strong');
    expect(odds.matched).toEqual(expect.arrayContaining(['Node.js', 'PostgreSQL']));
  });

  it('caps listings with a serious scam sign as a long shot', () => {
    const odds = computeOdds(rowToJob(row({
      trust_score: 50, trust_flags: [{ code: 'fee', tone: 'bad', label: 'Asks for a fee' }],
    })), [skill('Node.js'), skill('PostgreSQL'), skill('Docker')], now);
    expect(odds.score).toBeLessThanOrEqual(35);
    expect(odds.band).toBe('long');
  });

  it('never rates an unrelated job as strong odds', () => {
    const odds = computeOdds(rowToJob(row({ title: 'STEM Trainer', skills: ['Teaching Experience', 'Arduino Programming'], excerpt: 'Teach STEM classes.' })),
      [skill('Python'), skill('SQL')], now, ['Backend Engineer']);
    expect(odds.band).not.toBe('strong');
    expect(odds.score).toBeLessThanOrEqual(60);
  });

  it('lowers odds for crowded, old listings', () => {
    const fresh = computeOdds(rowToJob(row()), [], now).score;
    const crowded = computeOdds(rowToJob(row({ applicants: 4000, posted_at: '2026-10-01T00:00:00Z' })), [], now).score;
    expect(crowded).toBeLessThan(fresh - 15);
  });
});

describe('outbound search links', () => {
  it('builds India entry-level LinkedIn and Internshala searches', () => {
    const li = new URL(linkedInSearchUrl('react developer'));
    expect(li.hostname).toBe('www.linkedin.com');
    expect(li.searchParams.get('location')).toBe('India');
    expect(li.searchParams.get('f_TPR')).toBe('r86400');
    expect(internshalaSearchUrl('React Developer')).toBe('https://internshala.com/internships/keywords-react-developer/');
    expect(internshalaSearchUrl('data analyst', { internship: false })).toBe('https://internshala.com/jobs/keywords-data-analyst/');
  });

  it('strips PostgREST filter syntax from search terms', () => {
    expect(safeSearchTerm('a,b),title.eq.x')).toBe('a b title.eq.x');
    expect(safeSearchTerm('c++ (dev)')).toBe('c++ dev');
  });
});
