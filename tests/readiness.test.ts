import { describe, it, expect } from 'vitest';
import { calculateAllRoleScores, calculateRoleScore, simulateImprovement } from '@/lib/readiness';
import { ROLE_PROFILES, getRole } from '@/lib/roles';
import { createEmptyState } from '@/lib/storage';

describe('role readiness', () => {
  const profile = { ...createEmptyState().profile, cgpa: 8, dsaSolved: 100, projects: 2 };

  it('scores every role between 0 and 100', () => {
    const scores = calculateAllRoleScores(profile);
    expect(scores).toHaveLength(ROLE_PROFILES.length);
    scores.forEach(s => { expect(s.score).toBeGreaterThanOrEqual(0); expect(s.score).toBeLessThanOrEqual(100); });
  });

  it('improves when a missing required skill is learned', () => {
    const role = getRole('backend')!;
    const before = calculateRoleScore(profile, role).score;
    const after = simulateImprovement(profile, { type: 'skill', value: 'SQL' }, role);
    expect(after).toBeGreaterThan(before);
  });

  it('every role cites at least one pay source with a link', () => {
    ROLE_PROFILES.forEach(r => {
      expect(r.payBenchmarks.length).toBeGreaterThan(0);
      r.payBenchmarks.forEach(b => expect(b.url).toMatch(/^https:\/\//));
    });
  });
});
