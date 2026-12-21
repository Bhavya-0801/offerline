import type { ResumeAnalysis } from './types';
import { extractSkillsFromText } from './skills';

const FILLER_WORDS = ['um', 'umm', 'uh', 'uhh', 'basically', 'actually', 'you know', 'i mean', 'kind of', 'sort of', 'literally', 'like i said'];

const IMPACT_PATTERNS = [
  /\d+(\.\d+)?\s?%/,
  /\d[\d,]*\+?\s*(users|students|customers|people|clients|requests|downloads|members|teams|schools|stars)/i,
  /\b(reduced|increased|improved|cut|boosted|grew|saved|sped up|decreased)\b[^.]*\d/i,
  /\b\d+\s?x\b/i,
  /(₹|\$|rs\.?)\s?\d/i,
  /\b(top|rank(ed)?|winner|won|1st|first|second|2nd|3rd)\b[^.]*\d/i,
];

function extractSkills(text: string): string[] {
  return extractSkillsFromText(text);
}

function extractRequiredSkills(jd: string): string[] {
  return extractSkillsFromText(jd);
}

function detectImpactStatements(text: string): string[] {
  const lines = text.split(/\n|(?<=[.!?])\s+/).map(l => l.replace(/^[\s•\-*–]+/, '').trim()).filter(l => l.length > 10);
  return lines.filter(l => IMPACT_PATTERNS.some(p => p.test(l))).map(l => l.slice(0, 160)).slice(0, 8);
}

function checkResumeSections(resumeText: string) {
  const lower = resumeText.toLowerCase();
  const sections = [
    { section: 'Contact Info', keywords: ['email', 'phone', 'linkedin', 'github'], weight: 10 },
    { section: 'Education', keywords: ['b.tech', 'bachelor', 'university', 'college', 'cgpa', 'gpa'], weight: 15 },
    { section: 'Skills', keywords: ['skills', 'technologies', 'languages', 'tools'], weight: 15 },
    { section: 'Projects', keywords: ['project', 'built', 'developed', 'created'], weight: 20 },
    { section: 'Experience', keywords: ['experience', 'internship', 'worked', 'company', 'role'], weight: 20 },
    { section: 'Impact', keywords: ['%', 'users', 'reduced', 'increased', 'improved', 'million', 'thousand'], weight: 20 },
  ];

  return sections.map(s => {
    const found = s.keywords.filter(k => lower.includes(k)).length;
    const ratio = found / s.keywords.length;
    const score = Math.round(ratio * 100);
    const issues: string[] = [];
    if (score < 50) issues.push(`${s.section} section appears incomplete or missing.`);
    if (s.section === 'Impact' && score < 30) issues.push('No quantified achievements detected. Add metrics like "Improved X by 30%".');
    return { section: s.section, score: Math.min(100, score), issues };
  });
}

export function analyzeResumeVsJob(resumeText: string, jobDescription: string, jobTitle: string, company: string): Omit<ResumeAnalysis, 'id' | 'createdAt'> {
  const resumeSkills = extractSkills(resumeText);
  const requiredSkills = extractRequiredSkills(jobDescription);
  
  const matchedSkills = requiredSkills.filter(s =>
    resumeSkills.some(rs => rs.toLowerCase() === s.toLowerCase())
  );
  const missingSkills = requiredSkills.filter(s =>
    !resumeSkills.some(rs => rs.toLowerCase() === s.toLowerCase())
  );

  const keywordScore = requiredSkills.length > 0
    ? Math.round((matchedSkills.length / requiredSkills.length) * 100)
    : 60;

  const impactStatements = detectImpactStatements(resumeText);
  const impactScore = Math.min(100, 25 + impactStatements.length * 18);

  const sections = checkResumeSections(resumeText);
  const hasExperience = /internship|intern|worked at|experience/i.test(resumeText);
  const hasProjects = /project|built|developed/i.test(resumeText);
  const hasLinkedIn = /linkedin/i.test(resumeText);
  const hasGitHub = /github/i.test(resumeText);

  const experienceScore = hasExperience ? 72 : 42;
  const projectScore = hasProjects ? Math.min(100, 50 + resumeSkills.length * 3) : 35;
  const educationScore = /cgpa|gpa|university|college/i.test(resumeText) ? 85 : 60;

  const technicalScore = Math.round(
    keywordScore * 0.6 + Math.min(1, resumeSkills.length / Math.max(requiredSkills.length, 8)) * 100 * 0.4
  );

  const overallScore = Math.round(
    technicalScore * 0.25 +
    experienceScore * 0.2 +
    projectScore * 0.2 +
    keywordScore * 0.15 +
    educationScore * 0.1 +
    impactScore * 0.1
  );

  const strengths: string[] = [];
  const concerns: string[] = [];

  if (matchedSkills.length > 0) {
    strengths.push(`${matchedSkills.length} required skills found: ${matchedSkills.slice(0, 3).join(', ')}`);
  }
  if (impactStatements.length > 0) {
    strengths.push(`${impactStatements.length} quantified achievement(s) detected`);
  }
  if (hasGitHub) strengths.push('GitHub profile linked — demonstrates active coding');
  if (hasLinkedIn) strengths.push('LinkedIn profile present');
  if (educationScore > 80) strengths.push('Education section well-structured');

  if (missingSkills.length > 0) {
    concerns.push(`Missing ${missingSkills.length} required skill(s): ${missingSkills.slice(0, 3).join(', ')}`);
  }
  if (impactStatements.length === 0) {
    concerns.push('No quantified impact found. Add metrics (e.g., "Reduced load time by 40%")');
  }
  if (!hasExperience) {
    concerns.push('No internship/experience section detected');
  }
  if (!hasGitHub) {
    concerns.push('GitHub link not found — add it to show active development');
  }

  const suggestions: string[] = [
    ...missingSkills.slice(0, 3).map(s => `Add ${s} to your skills or mention it in project descriptions`),
    impactStatements.length < 2 ? 'Add at least 2-3 quantified achievements to each project' : '',
    !hasLinkedIn ? 'Add your LinkedIn URL to the contact section' : '',
    !hasGitHub ? 'Add your GitHub URL to increase recruiter confidence' : '',
  ].filter(Boolean);

  return {
    resumeText,
    jobDescription,
    jobTitle,
    company,
    overallScore: Math.min(100, Math.max(0, overallScore)),
    technicalScore: Math.min(100, Math.max(0, technicalScore)),
    experienceScore: Math.min(100, Math.max(0, experienceScore)),
    projectScore: Math.min(100, Math.max(0, projectScore)),
    keywordScore: Math.min(100, Math.max(0, keywordScore)),
    educationScore: Math.min(100, Math.max(0, educationScore)),
    impactScore: Math.min(100, Math.max(0, impactScore)),
    matchedSkills,
    missingSkills,
    requiredSkills,
    strengths,
    concerns,
    impactStatements,
    suggestions,
    sections,
  };
}

export interface AnswerAnalysis {
  score: number;
  fillerWords: number;
  fillerBreakdown: { word: string; count: number }[];
  wordCount: number;
  duration: number; // seconds (measured if provided, otherwise estimated at 140 wpm)
  wordsPerMinute: number | null;
  starAnalysis: { situation: boolean; task: boolean; action: boolean; result: boolean };
  structureScore: number;
  concisenessScore: number;
  fluencyScore: number;
  feedback: string[];
}

export function analyzeInterviewAnswer(
  answer: string,
  opts: { kind?: 'technical' | 'behavioral' | 'hr' | 'situational'; seconds?: number } = {}
): AnswerAnalysis {
  const words = answer.trim().split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const lower = ` ${answer.toLowerCase()} `;

  const fillerBreakdown = FILLER_WORDS.map(fw => ({
    word: fw,
    count: (lower.match(new RegExp(`\\b${fw.replace(/ /g, '\\s+')}\\b`, 'g')) || []).length,
  })).filter(f => f.count > 0).sort((a, b) => b.count - a.count);
  const fillerCount = fillerBreakdown.reduce((s, f) => s + f.count, 0);

  const measured = opts.seconds && opts.seconds >= 5 ? Math.round(opts.seconds) : 0;
  const duration = measured || Math.round((wordCount / 140) * 60);
  const wordsPerMinute = measured ? Math.round(wordCount / (measured / 60)) : null;

  const starAnalysis = {
    situation: /\b(when i was|during|at my|in my (?:internship|project|college|team)|context|situation|background|we were|our team)\b/i.test(answer),
    task: /\b(my (?:task|goal|role|responsibility)|i was responsible|i had to|i needed to|objective|the goal was|asked to)\b/i.test(answer),
    action: /\b(i (?:built|implemented|designed|wrote|created|led|decided|analy[sz]ed|fixed|resolved|refactored|organi[sz]ed|proposed|set up|reached out|talked|spoke|learned|used))\b/i.test(answer),
    result: /\b(result|outcome|as a result|which (?:reduced|improved|increased|led)|reduced|improved|increased|saved|achieved|delivered|shipped|learned|feedback was)\b/i.test(answer) || /\d+\s?%/.test(answer),
  };
  const starHits = Object.values(starAnalysis).filter(Boolean).length;
  const isStory = opts.kind === 'behavioral' || opts.kind === 'hr' || opts.kind === 'situational';

  const structureScore = isStory ? starHits * 25 : Math.min(100, 40 + (/(first|second|then|finally|because|for example|trade-?off)/i.test(answer) ? 30 : 0) + Math.min(30, Math.round(wordCount / 2)));
  const concisenessScore = wordCount === 0 ? 0 : wordCount < 40 ? 45 : wordCount < 80 ? 75 : wordCount <= 250 ? 95 : wordCount <= 350 ? 75 : 55;
  const fillerRate = wordCount ? fillerCount / wordCount : 0;
  let fluencyScore = Math.round(100 - Math.min(60, fillerRate * 600));
  if (wordsPerMinute !== null && (wordsPerMinute < 90 || wordsPerMinute > 190)) fluencyScore = Math.max(0, fluencyScore - 15);

  const score = wordCount === 0 ? 0 : Math.round(structureScore * 0.4 + concisenessScore * 0.3 + fluencyScore * 0.3);

  const feedback: string[] = [];
  if (wordCount === 0) feedback.push('Not answered.');
  else {
    if (isStory) {
      if (!starAnalysis.situation) feedback.push('Open with the context: where you were and what was happening.');
      if (!starAnalysis.task) feedback.push('State your own responsibility or goal clearly.');
      if (!starAnalysis.action) feedback.push('Use "I" statements for the specific actions you took.');
      if (!starAnalysis.result) feedback.push('Finish with a result, ideally a number, or what you learned.');
    } else if (structureScore < 70) {
      feedback.push('Structure the explanation: definition, how it works, an example, then trade-offs.');
    }
    if (wordCount < 40) feedback.push(`Too short (${wordCount} words). Aim for 80–200 words.`);
    if (wordCount > 350) feedback.push(`Long answer (${wordCount} words). Trim to the key points.`);
    if (fillerCount >= 3) feedback.push(`${fillerCount} filler words (${fillerBreakdown.slice(0, 3).map(f => `"${f.word}"`).join(', ')}). Pause instead.`);
    if (wordsPerMinute !== null && wordsPerMinute > 190) feedback.push(`Speaking fast (${wordsPerMinute} wpm). Slow down to about 130–160.`);
    if (wordsPerMinute !== null && wordsPerMinute < 90) feedback.push(`Speaking slowly (${wordsPerMinute} wpm), or long pauses. Practise the opening line.`);
  }

  return {
    score: Math.min(100, Math.max(0, score)),
    fillerWords: fillerCount,
    fillerBreakdown,
    wordCount,
    duration,
    wordsPerMinute,
    starAnalysis,
    structureScore,
    concisenessScore,
    fluencyScore,
    feedback,
  };
}
