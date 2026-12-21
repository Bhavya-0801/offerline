import { describe, it, expect } from 'vitest';
import { passwordProblem } from '@/lib/password';
import { htmlToText, isHttpUrl } from '@/lib/server/text';
import { deriveAlerts } from '@/lib/alerts';
import { createEmptyState } from '@/lib/storage';
import { QUESTION_BANK } from '@/lib/question-bank';

describe('passwordProblem', () => {
  it('rejects weak passwords', () => {
    expect(passwordProblem('short1')).not.toBe('');
    expect(passwordProblem('onlyletterslong')).not.toBe('');
    expect(passwordProblem('password123')).not.toBe('');
  });
  it('accepts a reasonable password', () => {
    expect(passwordProblem('placement2027season')).toBe('');
  });
});

describe('htmlToText', () => {
  it('removes scripts and tags', () => {
    const out = htmlToText('<p>Hello</p><script>alert(1)</script><img src=x onerror=alert(1)><ul><li>One</li></ul>');
    expect(out).not.toMatch(/script|alert|<|onerror/);
    expect(out).toContain('Hello');
    expect(out).toContain('• One');
  });
  it('validates links', () => {
    expect(isHttpUrl('https://example.com')).toBe(true);
    expect(isHttpUrl('javascript:alert(1)')).toBe(false);
  });
});

describe('deriveAlerts', () => {
  it('flags applications with no update past the threshold', () => {
    const s = createEmptyState();
    s.applications.push({
      id: 'a', company: 'Quiet Co', companyInitials: 'QC', companyColor: '#fff', role: 'SDE', jobType: 'full-time', location: '', remote: false,
      status: 'applied', source: 'campus', applicationDate: '2026-01-01', referral: false, skillsRequired: [], priority: 'low', events: [],
      createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z',
    });
    expect(deriveAlerts(s).some(a => a.title.includes('Quiet Co'))).toBe(true);
  });
});

describe('question bank', () => {
  it('has the full Blind 75 with unique ids and LeetCode links', () => {
    const dsa = QUESTION_BANK.filter(q => q.track === 'dsa');
    expect(dsa).toHaveLength(75);
    expect(new Set(QUESTION_BANK.map(q => q.id)).size).toBe(QUESTION_BANK.length);
    dsa.forEach(q => expect(q.url).toMatch(/^https:\/\/leetcode\.com\/problems\/[a-z0-9-]+\/$/));
  });
});
