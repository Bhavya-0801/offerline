// Offerline core types

export type JobType = 'internship' | 'full-time' | 'contract' | 'part-time';

export type ApplicationStatus =
  | 'saved'
  | 'applied'
  | 'assessment'
  | 'oa-cleared'
  | 'interview'
  | 'hr'
  | 'offer'
  | 'rejected'
  | 'ghosted';

export type ApplicationSource =
  | 'linkedin'
  | 'company-career'
  | 'referral'
  | 'internshala'
  | 'unstop'
  | 'naukri'
  | 'indeed'
  | 'campus'
  | 'other';

export type InterviewType = 'hr' | 'technical' | 'behavioral' | 'mixed' | 'rapid-fire';
export type DifficultyLevel = 'easy' | 'medium' | 'hard';
export type SkillLevel = 'beginner' | 'intermediate' | 'advanced' | 'expert';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  university: string;
  degree: string;
  branch: string;
  graduationYear: number;
  cgpa: number;
  preferredRoles: string[];
  preferredLocations: string[];
  portfolio?: string;
  github?: string;
  linkedin?: string;
  avatar?: string;
  bio?: string;
  phone?: string;
  skills: UserSkill[];
  dsaSolved: number;
  internships: number;
  projects: number;
  hackathons: number;
  openSourceContributions: number;
  certifications: number;
  communicationRating: number; // 1-10
}

export interface UserSkill {
  id: string;
  name: string;
  category: SkillCategory;
  level: SkillLevel;
  yearsOfExperience?: number;
}

export type SkillCategory =
  | 'programming'
  | 'frontend'
  | 'backend'
  | 'database'
  | 'cloud'
  | 'devops'
  | 'ai-ml'
  | 'data'
  | 'core-cs'
  | 'communication'
  | 'other';

export interface Resume {
  id: string;
  name: string;
  content?: string;
  fileUrl?: string;
  targetRole?: string;
  createdAt: string;
  updatedAt: string;
  applications: number;
  responses: number;
}

export interface Application {
  id: string;
  company: string;
  companyInitials: string;
  companyColor: string;
  role: string;
  jobType: JobType;
  location: string;
  remote: boolean;
  salary?: string;
  stipend?: string;
  status: ApplicationStatus;
  source: ApplicationSource;
  applicationDate: string;
  deadline?: string;
  resumeId?: string;
  resumeName?: string;
  referral: boolean;
  referralContact?: string;
  applicationUrl?: string;
  skillsRequired: string[];
  notes?: string;
  nextAction?: string;
  priority: 'high' | 'medium' | 'low';
  events: ApplicationEvent[];
  createdAt: string;
  updatedAt: string;
}

export interface ApplicationEvent {
  id: string;
  type: 'applied' | 'oa-invite' | 'oa-completed' | 'interview' | 'offer' | 'rejected' | 'ghosted' | 'follow-up' | 'note' | 'hr';
  date: string;
  title: string;
  description?: string;
}

export interface InterviewSession {
  id: string;
  company: string;
  role: string;
  interviewType: InterviewType;
  difficulty: DifficultyLevel;
  date: string;
  duration: number; // minutes
  score: number; // 0-100
  technicalScore: number;
  communicationScore: number;
  structureScore: number;
  conciseness: number;
  keywordCoverage: number;
  questions: InterviewQuestion[];
  metrics: InterviewMetrics;
}

export interface InterviewQuestion {
  id: string;
  text: string;
  category: 'technical' | 'behavioral' | 'hr' | 'situational';
  answer?: string;
  score: number;
  fillerWords: number;
  wordCount: number;
  duration: number; // seconds
  starAnalysis?: StarAnalysis;
  feedback: string[];
  keywords: string[];
  aiReview?: {
    score: number;
    summary: string;
    whatWorked: string[];
    improve: string[];
    modelAnswer: string;
    followUpQuestion: string;
  };
}

export interface StarAnalysis {
  situation: boolean;
  task: boolean;
  action: boolean;
  result: boolean;
  situationText?: string;
  taskText?: string;
  actionText?: string;
  resultText?: string;
}

export interface InterviewMetrics {
  totalWords: number;
  wordsPerMinute: number;
  fillerWordCount: number;
  fillerWordsPerMinute: number;
  averageAnswerLength: number;
  longestAnswer: number;
  shortestAnswer: number;
  topFillerWords: { word: string; count: number }[];
}

export interface ResumeAnalysis {
  id: string;
  resumeId?: string;
  resumeText: string;
  jobDescription: string;
  jobTitle: string;
  company: string;
  overallScore: number;
  technicalScore: number;
  experienceScore: number;
  projectScore: number;
  keywordScore: number;
  educationScore: number;
  impactScore: number;
  matchedSkills: string[];
  missingSkills: string[];
  requiredSkills: string[];
  strengths: string[];
  concerns: string[];
  impactStatements: string[];
  suggestions: string[];
  sections: ResumeSectionScore[];
  createdAt: string;
}

export interface ResumeSectionScore {
  section: string;
  score: number;
  issues: string[];
}

export interface RoleProfile {
  id: string;
  title: string;
  description: string;
  requiredSkills: { skill: string; weight: number; required: boolean }[];
  niceToHave: string[];
  minCGPA: number;
  dsaRequired: number;
  projectsRequired: number;
  internshipBonus: boolean;
  systemDesignRequired: boolean;
  avgPackage: string;
  payBenchmarks: PayBenchmark[];
}

export interface PayBenchmark {
  label: string; // e.g. "AmbitionBox, Associate Software Engineer, 0–1 yr"
  value: string; // e.g. "₹5.2–5.7 LPA"
  source: string;
  url: string;
  asOf: string; // e.g. "Dec 2026"
}

export interface PlacementSimulation {
  id: string;
  date: string;
  baseProfile: Partial<UserProfile>;
  modifications: SimulationModification[];
  roleScores: RoleScore[];
}

export interface SimulationModification {
  type: 'skill' | 'cgpa' | 'dsa' | 'internship' | 'project' | 'certification';
  label: string;
  value: string | number;
  impact: number;
}

export interface RoleScore {
  roleId: string;
  roleName: string;
  score: number;
  baseScore: number;
  breakdown: { category: string; score: number; weight: number }[];
  missingSkills: string[];
  strongSkills: string[];
  recommendations: string[];
}

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  time?: string;
  type: 'deadline' | 'oa' | 'interview' | 'follow-up' | 'task' | 'other';
  applicationId?: string;
  company?: string;
  description?: string;
  completed: boolean;
}

export interface Notification {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success' | 'error';
  read: boolean;
  createdAt: string;
  link?: string;
}

export interface AppState {
  profile: UserProfile;
  applications: Application[];
  resumes: Resume[];
  interviewSessions: InterviewSession[];
  resumeAnalyses: ResumeAnalysis[];
  calendarEvents: CalendarEvent[];
  notifications: Notification[];
  ghostedThreshold: number; // days
  onboarded: boolean;
  practiceProgress: Record<string, PracticeStatus>; // question id -> status
  savedJobIds: string[];
  targets: Target[];
  schemaVersion: number;
}

// ---------------------------------------------------------------- targets

/** Where a fact came from: shown on every item so students know what to trust. */
export type SourceKind = 'posting' | 'company' | 'reported' | 'typical';

export interface ResearchSource {
  title: string;
  url: string;
}

export interface RoleOpening {
  id: string;
  title: string;
  company: string;
  location: string;
  url: string;
  source: string;
  postedAt: string;
  deadline?: string;
}

export interface RoleResearch {
  company: string;
  role: string;
  researchedAt: string;
  mode: 'live' | 'fallback';
  summary: string;
  hiringSeason?: { text: string; kind: SourceKind };
  eligibility: {
    minCgpa?: number;
    batches?: number[];
    branches?: string[];
    backlogsAllowed?: boolean | null;
    notes: string[];
    kind: SourceKind;
  };
  skills: { name: string; importance: 'must' | 'good'; kind: SourceKind; why?: string }[];
  rounds: { name: string; format: string; topics: string[]; sampleQuestions: string[]; kind: SourceKind }[];
  projects: { title: string; description: string; skills: string[]; steps: string[]; resumeBullet: string }[];
  sources: ResearchSource[];
  openings: RoleOpening[];
}

export type TargetTaskKind = 'skill' | 'dsa' | 'round' | 'project' | 'resume' | 'mock' | 'apply';

export interface TargetTask {
  id: string;
  kind: TargetTaskKind;
  title: string;
  detail?: string;
  minutes: number;
  week: number; // 0-based week of the plan
  due: string; // YYYY-MM-DD
  href?: string;
  done: boolean;
  doneAt?: string;
  rescheduled?: boolean;
  skill?: string;
  projectIndex?: number;
  roundIndex?: number;
}

export interface Target {
  id: string;
  company: string;
  role: string;
  deadline: string; // YYYY-MM-DD, set by the student
  hoursPerWeek: number;
  createdAt: string;
  planStart: string; // YYYY-MM-DD
  research: RoleResearch;
  tasks: TargetTask[];
  seenOpeningIds: string[];
  replannedAt?: string;
}

export type PracticeStatus = 'todo' | 'attempted' | 'solved' | 'revisit';

export interface PracticeQuestion {
  id: string;
  title: string;
  track: 'dsa' | 'cs-core' | 'behavioral' | 'hr' | 'system-design';
  topic: string;
  difficulty: DifficultyLevel;
  url?: string; // canonical problem link
  hint?: string;
}

export type JobSource = 'Unstop' | 'Greenhouse' | 'Lever' | 'Ashby' | 'Himalayas';
export type JobLevel = 'intern' | 'entry' | 'mid' | 'senior';

export interface JobTrustFlag {
  code: string;
  tone: 'good' | 'info' | 'warn' | 'bad';
  label: string;
}

export interface JobListing {
  id: string;
  title: string;
  company: string;
  companyLogo?: string;
  location: string;
  cities: string[];
  remote: boolean;
  workMode: 'onsite' | 'remote' | 'hybrid';
  employmentType: 'internship' | 'full_time' | 'part_time' | 'contract';
  level: JobLevel;
  salary?: string;
  salaryMonthly?: number;
  tags: string[]; // skills listed by the source
  eligibility: string[];
  excerpt: string;
  url: string; // apply link on the source / employer site
  source: JobSource;
  verifiedEmployer: boolean;
  postedAt: string; // ISO
  firstSeen: string; // ISO, when Offerline first saw it
  deadline?: string; // ISO
  applicants?: number;
  views?: number;
  trustScore: number;
  trustFlags: JobTrustFlag[];
  active: boolean;
}
