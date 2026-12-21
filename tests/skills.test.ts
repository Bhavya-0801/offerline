import { describe, it, expect } from 'vitest';
import { extractSkillsFromText, findUserSkill, hasSkill } from '@/lib/skills';
import type { UserSkill } from '@/lib/types';

const s = (name: string): UserSkill => ({ id: name, name, category: 'other', level: 'intermediate' });

describe('extractSkillsFromText', () => {
  it('finds real skills', () => {
    const found = extractSkillsFromText('Built REST APIs with Node.js, PostgreSQL and Docker; React frontend.');
    expect(found).toEqual(expect.arrayContaining(['REST APIs', 'Node.js', 'SQL', 'Docker', 'React']));
  });
  it('does not confuse Java with JavaScript', () => {
    expect(extractSkillsFromText('JavaScript developer')).not.toContain('Java');
    expect(extractSkillsFromText('Java and Spring Boot')).toContain('Java');
  });
  it('does not find Go or C inside ordinary words', () => {
    const found = extractSkillsFromText('A good communicator who can collaborate');
    expect(found).not.toContain('Go');
    expect(found).not.toContain('C');
  });
});

describe('skill aliases', () => {
  it('matches common spellings', () => {
    expect(hasSkill([s('ReactJS')], 'React')).toBe(true);
    expect(hasSkill([s('MySQL')], 'SQL')).toBe(true);
    expect(hasSkill([s('DSA')], 'Data Structures')).toBe(true);
    expect(findUserSkill([s('Node')], 'Node.js')?.name).toBe('Node');
  });
  it('does not invent matches', () => {
    expect(hasSkill([s('Python')], 'Java')).toBe(false);
  });
});
