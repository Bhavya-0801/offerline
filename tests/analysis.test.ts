import { describe, it, expect } from 'vitest';
import { analyzeResumeVsJob, analyzeInterviewAnswer } from '@/lib/analysis';

const RESUME = `Ananya Rao | ananya@example.com | github.com/ananya | linkedin.com/in/ananya
Education: B.Tech CSE, CGPA 8.4
Skills: Python, Java, SQL, Docker, Git
Projects: Built a library system used by 300 students, reduced checkout time by 40%
Experience: Backend intern, wrote REST APIs in Spring Boot`;

describe('analyzeResumeVsJob', () => {
  it('matches and flags missing skills', () => {
    const r = analyzeResumeVsJob(RESUME, 'We need Java, SQL, Kubernetes and Kafka.', 'SDE', 'Acme');
    expect(r.matchedSkills).toEqual(expect.arrayContaining(['Java', 'SQL']));
    expect(r.missingSkills).toEqual(expect.arrayContaining(['Kubernetes', 'Kafka']));
    expect(r.overallScore).toBeGreaterThan(0);
    expect(r.overallScore).toBeLessThanOrEqual(100);
  });
  it('detects quantified impact lines', () => {
    const r = analyzeResumeVsJob(RESUME, 'Java SQL', 'SDE', 'Acme');
    expect(r.impactStatements.some(l => l.includes('40%'))).toBe(true);
  });
  it('keeps every score within 0-100 for empty input', () => {
    const r = analyzeResumeVsJob('', '', '', '');
    for (const k of ['overallScore', 'technicalScore', 'keywordScore', 'impactScore'] as const) {
      expect(r[k]).toBeGreaterThanOrEqual(0);
      expect(r[k]).toBeLessThanOrEqual(100);
    }
  });
});

describe('analyzeInterviewAnswer', () => {
  it('scores an unanswered question as zero', () => {
    expect(analyzeInterviewAnswer('').score).toBe(0);
  });
  it('counts filler words by type', () => {
    const a = analyzeInterviewAnswer('Um I basically um did the work basically.');
    expect(a.fillerWords).toBe(4);
    expect(a.fillerBreakdown[0]).toEqual({ word: 'um', count: 2 });
  });
  it('recognises a STAR answer', () => {
    const a = analyzeInterviewAnswer(
      'During my internship our team had slow APIs. My task was to cut latency. I analysed the queries and I implemented caching, which reduced latency by 40%.',
      { kind: 'behavioral' }
    );
    expect(a.starAnalysis).toEqual({ situation: true, task: true, action: true, result: true });
  });
  it('computes pace only from measured speaking time', () => {
    const words = Array.from({ length: 150 }, () => 'word').join(' ');
    expect(analyzeInterviewAnswer(words, { seconds: 60 }).wordsPerMinute).toBe(150);
    expect(analyzeInterviewAnswer(words).wordsPerMinute).toBeNull();
  });
});
