import { describe, expect, it } from 'vitest';
import {
  addDays, applicantsCsv, dbErrorMessage, emptyDraft, isFreeMailDomain, normaliseWebsite, splitList, todayIST, validatePosting,
  type ReceivedApplication,
} from '@/lib/org';

const now = new Date('2026-12-22T06:00:00Z');
const good = () => ({
  ...emptyDraft(now),
  title: 'Backend Developer Intern',
  location: 'Pune, Maharashtra',
  salary_min: '15000',
  salary_max: '25000',
  description: 'Build REST APIs in Node.js and PostgreSQL with our platform team. Write tests, review pull requests and ship to production weekly. Six months, hybrid, with a pre-placement offer for strong interns. Selection is one take-home task and one interview.',
  skills: 'Node.js, PostgreSQL, node.js, Git',
});

describe('normaliseWebsite', () => {
  it('accepts bare domains and upgrades to https', () => {
    expect(normaliseWebsite('acme.com')).toBe('https://acme.com');
    expect(normaliseWebsite('http://www.Acme.co.in/')).toBe('https://www.acme.co.in');
    expect(normaliseWebsite('not a site')).toBe('');
    expect(normaliseWebsite('javascript:alert(1)')).toBe('');
  });
  it('recognises personal email domains', () => {
    expect(isFreeMailDomain('gmail.com')).toBe(true);
    expect(isFreeMailDomain('razorpay.com')).toBe(false);
  });
});

describe('validatePosting', () => {
  it('accepts a complete posting and dedupes skills', () => {
    const { errors, row } = validatePosting(good(), now);
    expect(errors).toEqual({});
    expect(row?.skills).toEqual(['Node.js', 'PostgreSQL', 'Git']);
    expect(row?.level).toBe('intern');
    expect(row?.apply_url).toBeNull();
  });

  it('requires a real description, pay or unpaid, and a future deadline', () => {
    const { errors } = validatePosting({ ...good(), description: 'Short.', salary_min: '', salary_max: '', deadline: '2026-12-01' }, now);
    expect(errors.description).toMatch(/at least 200/);
    expect(errors.salary_min).toMatch(/unpaid/);
    expect(errors.deadline).toMatch(/past/);
    expect(validatePosting({ ...good(), salary_min: '', salary_max: '', unpaid: true }, now).errors).toEqual({});
  });

  it('rejects deadlines over 120 days away and min above max', () => {
    const { errors } = validatePosting({ ...good(), salary_min: '30000', salary_max: '20000', deadline: addDays(todayIST(now), 121) }, now);
    expect(errors.salary_max).toBeDefined();
    expect(errors.deadline).toMatch(/120/);
  });

  it('requires an https link for external applications', () => {
    expect(validatePosting({ ...good(), apply_mode: 'external', apply_url: 'http://acme.com/jobs' }, now).errors.apply_url).toBeDefined();
    expect(validatePosting({ ...good(), apply_mode: 'external', apply_url: 'https://acme.com/jobs/1' }, now).row?.apply_url).toBe('https://acme.com/jobs/1');
  });
});

describe('applicantsCsv', () => {
  it('quotes values and neutralises spreadsheet formulas', () => {
    const app = {
      id: 'a1', posting_id: 'p1', applicant_id: 'u1', name: '=HYPERLINK("http://evil")', email: 'riya@example.com', phone: '+91 98765', college: 'COEP, Pune',
      degree: 'B.Tech', grad_year: 2027, skills: ['Node.js', 'SQL'], resume_url: null, links: [], cover_note: 'Line one\nLine two', status: 'shortlisted',
      created_at: '2026-12-22T05:00:00Z', updated_at: '2026-12-22T05:00:00Z',
    } as ReceivedApplication;
    const csv = applicantsCsv([app], { p1: 'Backend Intern' }, { a1: 'Call Monday' });
    expect(csv).toContain(`"'=HYPERLINK(""http://evil"")"`);
    expect(csv).toContain('"COEP, Pune"');
    expect(csv).toContain("'+91 98765");
    expect(csv).toContain('Shortlisted');
    expect(csv).toContain('Call Monday');
  });
});

describe('helpers', () => {
  it('splits comma lists', () => {
    expect(splitList(' a, b ,, A, c ', 2)).toEqual(['a', 'b']);
  });
  it('maps database errors to plain messages', () => {
    expect(dbErrorMessage('duplicate key value violates unique constraint "job_applications_posting_id_applicant_id_key"')).toMatch(/already applied/);
    expect(dbErrorMessage('This posting is not accepting applications.')).toMatch(/no longer accepting/);
    expect(dbErrorMessage(undefined)).toMatch(/try again/);
  });
});
