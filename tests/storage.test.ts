import { describe, it, expect } from 'vitest';
import { createEmptyState, parseState } from '@/lib/storage';
import type { AppState } from '@/lib/types';

function sample(): AppState {
  const s = createEmptyState();
  s.onboarded = true;
  s.profile.name = 'Test User';
  s.applications.push({
    id: 'a1', company: 'Acme', companyInitials: 'AC', companyColor: '#D8C7AE', role: 'SDE', jobType: 'full-time',
    location: 'Pune', remote: false, status: 'interview', source: 'campus', applicationDate: '2026-12-01', referral: false,
    skillsRequired: ['Java'], priority: 'high', events: [], createdAt: '2026-12-01T00:00:00Z', updatedAt: '2026-12-02T00:00:00Z',
  });
  s.practiceProgress = { 'dsa-two-sum': 'solved' };
  return s;
}

describe('backup and restore', () => {
  it('restores an exported backup exactly (JSON round trip)', () => {
    const original = sample();
    const exported = JSON.stringify(original, null, 2);
    const restored = parseState(JSON.parse(exported));
    expect(restored).toEqual(original);
  });

  it('fills in fields missing from older backups', () => {
    const old = { profile: { name: 'Old' }, applications: [] };
    const restored = parseState(old)!;
    expect(restored.practiceProgress).toEqual({});
    expect(restored.savedJobIds).toEqual([]);
    expect(restored.ghostedThreshold).toBe(14);
    expect(restored.profile.skills).toEqual([]);
    expect(restored.onboarded).toBe(true);
  });

  it('rejects files that are not backups', () => {
    expect(parseState(null)).toBeNull();
    expect(parseState('hello')).toBeNull();
    expect(parseState({ applications: 'nope' })).toBeNull();
    expect(parseState({ profile: {} })).toBeNull();
  });

  it('drops stored notifications (alerts are always recomputed)', () => {
    const s = { ...sample(), notifications: [{ id: 'x', title: 'fake', message: '', type: 'info', read: false, createdAt: '' }] };
    expect(parseState(s)!.notifications).toEqual([]);
  });
});
