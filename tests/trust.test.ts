import { describe, expect, it } from 'vitest';
import {
  assessTrust, dedupeKey, htmlToText, indiaCities, isIndiaLocation, levelFromTitle,
} from '../supabase/functions/ingest-jobs/trust';

const base = {
  title: 'Software Engineering Intern',
  company: 'Acme Labs Pvt Ltd',
  employmentType: 'internship',
  salaryMax: 25000,
  salaryPeriod: 'month',
  verifiedEmployer: false,
  postedAt: new Date().toISOString(),
};
const longText = (s: string) => `${s} You will build features with the team, write tests, review code and ship to production every week. `.repeat(2);
const codes = (text: string, extra: Partial<typeof base> = {}) => assessTrust({ ...base, ...extra, text: longText(text) }).flags.map((f) => f.code);

describe('assessTrust', () => {
  it('keeps a normal listing clean', () => {
    const r = assessTrust({ ...base, text: longText('Join our platform team in Bengaluru.') });
    expect(r.flags).toEqual([]);
    expect(r.score).toBe(100);
  });

  it('flags fee and deposit requests', () => {
    expect(codes('Selected candidates must pay a refundable security deposit of Rs 2,000.')).toContain('fee');
    expect(codes('A registration fee of ₹499 is required to confirm your seat.')).toContain('fee');
    expect(codes('Pay Rs 999 for the training kit.')).toContain('fee');
  });

  it('does not flag listings that say there is no fee (real Unstop wording)', () => {
    expect(codes('There is no joining fee, required course purchase, forced recruitment.')).not.toContain('fee');
    expect(codes('No application, assessment, interview, selection or onboarding fees.')).not.toContain('fee');
    expect(codes('Referral bonuses only; no fixed salary or stipend. No joining fee.')).not.toContain('fee');
    expect(codes('We never charge any registration fee.')).not.toContain('fee');
  });

  it('flags WhatsApp/Telegram-only contact but not marketing mentions or email alternatives', () => {
    expect(codes('Message us on WhatsApp at 98xxxxxx10 to apply.')).toContain('chat_contact');
    expect(codes('Join our Telegram group for the task link: t.me/xyzjobs')).toContain('chat_contact');
    expect(codes('Selected applicants will be contacted by WhatsApp or email.')).not.toContain('chat_contact');
    expect(codes('Run small WhatsApp campaigns in your hostel and report results.')).not.toContain('chat_contact');
  });

  it('flags personal recruiter email, ID requests and easy-money claims', () => {
    expect(codes('Send your CV to hr.acmejobs@gmail.com')).toContain('personal_email');
    expect(codes('Please share your Aadhaar and PAN card to get the offer letter.')).toContain('id_documents');
    expect(codes('Earn up to ₹3000 per day from home.')).toContain('easy_money');
    expect(codes('100% placement guaranteed after the program.')).toContain('easy_money');
  });

  it('scores a stacked scam as high risk', () => {
    const r = assessTrust({ ...base, text: longText('Pay registration fee of Rs 500. Contact on WhatsApp number 98xxxx. Earn 2000 per day.') });
    expect(r.score).toBeLessThan(30);
  });

  it('flags stale listings and unrealistic stipends', () => {
    const old = new Date(Date.now() - 60 * 86_400_000).toISOString();
    expect(codes('Normal role.', { postedAt: old })).toContain('stale');
    expect(codes('Normal role.', { salaryMax: 300000 })).toContain('pay_outlier');
  });

  it('trusts the employer careers site and skips product-copy rules there', () => {
    const r = assessTrust({ ...base, verifiedEmployer: true, salaryMax: undefined, text: 'Own loan processing fee strategy for our lending product and WhatsApp commerce.' });
    expect(r.flags.map((f) => f.code)).toEqual(['employer_source']);
    expect(r.score).toBe(100);
  });
});

describe('location and level helpers', () => {
  it('recognises Indian locations only', () => {
    expect(isIndiaLocation('Bengaluru, Karnataka')).toBe(true);
    expect(isIndiaLocation('Remote - India')).toBe(true);
    expect(isIndiaLocation('Gurugram')).toBe(true);
    expect(isIndiaLocation('San Francisco, CA')).toBe(false);
    expect(isIndiaLocation('Remote in US')).toBe(false);
    expect(indiaCities('Bangalore, Karnataka; Navi Mumbai')).toEqual(expect.arrayContaining(['Bangalore', 'Navi Mumbai']));
  });

  it('derives seniority from titles', () => {
    expect(levelFromTitle('Software Engineer Intern')).toBe('intern');
    expect(levelFromTitle('SDE 1 - Backend')).toBe('entry');
    expect(levelFromTitle('Associate Product Manager')).toBe('entry');
    expect(levelFromTitle('Senior Software Engineer')).toBe('senior');
    expect(levelFromTitle('Software Engineer')).toBe('mid');
  });

  it('normalises dedupe keys and html', () => {
    expect(dedupeKey('Acme', 'Backend Engineer (Remote)')).toBe(dedupeKey('ACME', 'Backend   Engineer'));
    expect(htmlToText('<p>Hello&nbsp;<b>world</b></p><script>x()</script>')).toBe('Hello world');
  });
});
