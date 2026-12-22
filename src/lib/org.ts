// Organisation accounts: types, validation and small helpers shared by the
// organisation dashboard, sign-up and the student apply flow. The database
// enforces the same rules (see supabase/migrations/20261222010000_organisations.sql).

export interface Organisation {
  id: string;
  owner_id: string;
  name: string;
  website: string;
  about: string;
  industry: string;
  city: string;
  contact_email: string;
  email_domain: string;
  domain_verified: boolean;
  created_at: string;
}

export type EmploymentType = 'internship' | 'full_time' | 'part_time' | 'contract';
export type WorkMode = 'onsite' | 'remote' | 'hybrid';
export type Level = 'intern' | 'entry' | 'mid' | 'senior';

export interface OrgPosting {
  id: string;
  org_id: string;
  title: string;
  employment_type: EmploymentType;
  work_mode: WorkMode;
  level: Level;
  location: string;
  cities: string[];
  salary_min: number | null;
  salary_max: number | null;
  salary_period: 'month' | 'year' | null;
  unpaid: boolean;
  skills: string[];
  eligibility: string[];
  description: string;
  openings: number;
  apply_mode: 'offerline' | 'external';
  apply_url: string | null;
  deadline: string; // YYYY-MM-DD
  status: 'open' | 'closed';
  created_at: string;
  updated_at: string;
}

export type ApplicationStatus = 'new' | 'shortlisted' | 'interview' | 'rejected' | 'hired';

export interface ReceivedApplication {
  id: string;
  posting_id: string;
  applicant_id: string;
  name: string;
  email: string;
  phone: string;
  college: string;
  degree: string;
  grad_year: number | null;
  skills: string[];
  resume_url: string | null;
  links: string[];
  cover_note: string;
  status: ApplicationStatus;
  created_at: string;
  updated_at: string;
}

export const APPLICATION_STATUS_LABEL: Record<ApplicationStatus, string> = {
  new: 'New',
  shortlisted: 'Shortlisted',
  interview: 'Interviewing',
  rejected: 'Not selected',
  hired: 'Offer made',
};

export const APPLICATION_STATUS_TONE: Record<ApplicationStatus, string> = {
  new: 'bg-[#E2DACD] text-[#050505] border-[#C9BFAE]',
  shortlisted: 'bg-[#1F7A4D]/10 text-[#17603C] border-[#1F7A4D]/30',
  interview: 'bg-[#B87A0A]/10 text-[#8A5A00] border-[#B87A0A]/30',
  rejected: 'bg-[#B42318]/10 text-[#B42318] border-[#B42318]/30',
  hired: 'bg-[#050505] text-[#ECE6DC] border-[#050505]',
};

const FREE_MAIL = new Set([
  'gmail.com', 'googlemail.com', 'yahoo.com', 'yahoo.co.in', 'yahoo.in', 'ymail.com', 'outlook.com', 'hotmail.com',
  'live.com', 'msn.com', 'rediffmail.com', 'icloud.com', 'me.com', 'proton.me', 'protonmail.com', 'aol.com', 'gmx.com',
  'mail.com', 'zohomail.in', 'yandex.com',
]);

export function isFreeMailDomain(domain: string): boolean {
  return FREE_MAIL.has(domain.trim().toLowerCase());
}

/** "acme.com", "http://acme.com/" or "https://www.acme.com" → "https://www.acme.com"; '' when not a website. */
export function normaliseWebsite(input: string): string {
  let v = input.trim().toLowerCase();
  if (!v) return '';
  if (!/^https?:\/\//.test(v)) v = `https://${v}`;
  v = v.replace(/^http:\/\//, 'https://').replace(/\/+$/, '');
  return /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/.*)?$/.test(v) ? v : '';
}

/** "Node.js, React , sql" → ['Node.js', 'React', 'sql'] (deduped, max n). */
export function splitList(input: string, max: number): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of input.split(/[,\n]/)) {
    const item = raw.trim().slice(0, 60);
    if (!item || seen.has(item.toLowerCase())) continue;
    seen.add(item.toLowerCase());
    out.push(item);
    if (out.length >= max) break;
  }
  return out;
}

export interface PostingDraft {
  title: string;
  employment_type: EmploymentType;
  work_mode: WorkMode;
  level: Level;
  location: string;
  salary_min: string;
  salary_max: string;
  salary_period: 'month' | 'year';
  unpaid: boolean;
  skills: string;
  eligibility: string;
  description: string;
  openings: string;
  apply_mode: 'offerline' | 'external';
  apply_url: string;
  deadline: string;
}

export const MIN_DESCRIPTION = 200;

export function todayIST(now = new Date()): string {
  return new Date(now.getTime() + 5.5 * 3_600_000).toISOString().slice(0, 10);
}

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function emptyDraft(now = new Date()): PostingDraft {
  return {
    title: '', employment_type: 'internship', work_mode: 'onsite', level: 'intern', location: '',
    salary_min: '', salary_max: '', salary_period: 'month', unpaid: false, skills: '', eligibility: '',
    description: '', openings: '1', apply_mode: 'offerline', apply_url: '', deadline: addDays(todayIST(now), 21),
  };
}

export function draftFromPosting(p: OrgPosting): PostingDraft {
  return {
    title: p.title, employment_type: p.employment_type, work_mode: p.work_mode, level: p.level, location: p.location,
    salary_min: p.salary_min?.toString() ?? '', salary_max: p.salary_max?.toString() ?? '', salary_period: p.salary_period ?? 'month',
    unpaid: p.unpaid, skills: p.skills.join(', '), eligibility: p.eligibility.join(', '), description: p.description,
    openings: String(p.openings), apply_mode: p.apply_mode, apply_url: p.apply_url ?? '', deadline: p.deadline,
  };
}

export type PostingErrors = Partial<Record<keyof PostingDraft, string>>;

/** Validates a draft and returns either errors or the row to save. */
export function validatePosting(d: PostingDraft, now = new Date()): { errors: PostingErrors; row?: Omit<OrgPosting, 'id' | 'org_id' | 'status' | 'created_at' | 'updated_at'> } {
  const errors: PostingErrors = {};
  const title = d.title.trim();
  if (title.length < 3) errors.title = 'Add a job title.';
  else if (title.length > 140) errors.title = 'Keep the title under 140 characters.';
  const location = d.location.trim();
  if (d.work_mode !== 'remote' && location.length < 2) errors.location = 'Add the city or office location.';
  const description = d.description.trim();
  if (description.length < MIN_DESCRIPTION) errors.description = `Describe the role in at least ${MIN_DESCRIPTION} characters (${description.length} so far): what they'll do, skills, schedule and how selection works.`;
  else if (description.length > 6000) errors.description = 'Keep the description under 6,000 characters.';

  const min = d.salary_min.trim() ? Number(d.salary_min) : null;
  const max = d.salary_max.trim() ? Number(d.salary_max) : null;
  if (!d.unpaid) {
    if (min == null && max == null) errors.salary_min = 'Add the pay, or mark the role unpaid. Listings with pay get more applicants.';
    else if ((min != null && (!Number.isFinite(min) || min < 0)) || (max != null && (!Number.isFinite(max) || max < 0))) errors.salary_min = 'Pay must be a positive number in rupees.';
    else if (min != null && max != null && min > max) errors.salary_max = 'Maximum must be at least the minimum.';
  }

  const openings = Number(d.openings);
  if (!Number.isInteger(openings) || openings < 1 || openings > 1000) errors.openings = 'Openings must be between 1 and 1000.';

  const today = todayIST(now);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d.deadline)) errors.deadline = 'Pick a deadline.';
  else if (d.deadline < today) errors.deadline = 'The deadline is in the past.';
  else if (d.deadline > addDays(today, 120)) errors.deadline = 'Pick a deadline within 120 days.';

  let applyUrl: string | null = null;
  if (d.apply_mode === 'external') {
    const u = d.apply_url.trim();
    if (!/^https:\/\/[^\s]+\.[^\s]+/.test(u)) errors.apply_url = 'Enter the https:// link where students apply.';
    else applyUrl = u;
  }

  if (Object.keys(errors).length) return { errors };
  return {
    errors,
    row: {
      title,
      employment_type: d.employment_type,
      work_mode: d.work_mode,
      level: d.employment_type === 'internship' ? 'intern' : d.level,
      location: d.work_mode === 'remote' && !location ? 'Remote' : location,
      cities: [],
      salary_min: d.unpaid ? null : min,
      salary_max: d.unpaid ? null : max,
      salary_period: d.unpaid ? null : d.salary_period,
      unpaid: d.unpaid,
      skills: splitList(d.skills, 15),
      eligibility: splitList(d.eligibility, 8),
      description,
      openings,
      apply_mode: d.apply_mode,
      apply_url: applyUrl,
      deadline: d.deadline,
    },
  };
}

function csvCell(v: unknown): string {
  let s = v == null ? '' : Array.isArray(v) ? v.join('; ') : String(v);
  // Stop spreadsheet formula injection from applicant-written text
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function applicantsCsv(rows: ReceivedApplication[], titles: Record<string, string>, notes: Record<string, string> = {}): string {
  const head = ['Applied', 'Role', 'Name', 'Email', 'Phone', 'College', 'Degree', 'Graduation', 'Skills', 'Resume', 'Links', 'Status', 'Note', 'Cover note'];
  const lines = rows.map((r) => [
    r.created_at.slice(0, 10), titles[r.posting_id] ?? '', r.name, r.email, r.phone, r.college, r.degree, r.grad_year,
    r.skills, r.resume_url, r.links, APPLICATION_STATUS_LABEL[r.status], notes[r.id] ?? '', r.cover_note,
  ].map(csvCell).join(','));
  return [head.join(','), ...lines].join('\n');
}

/** Friendly text for errors raised by the database rules. */
export function dbErrorMessage(message: string | undefined): string {
  const m = (message ?? '').toLowerCase();
  if (m.includes('deadline has already passed')) return 'The application deadline has already passed.';
  if (m.includes('within 120 days')) return 'Pick a deadline within 120 days.';
  if (m.includes('up to 25 open postings')) return 'You can have up to 25 open postings. Close one first.';
  if (m.includes('daily posting limit')) return 'Daily posting limit reached. Try again tomorrow.';
  if (m.includes('not accepting applications')) return 'This posting is no longer accepting applications.';
  if (m.includes('duplicate key') && m.includes('job_applications')) return 'You have already applied to this posting.';
  if (m.includes('organisation accounts cannot apply')) return 'Organisation accounts can’t apply to postings.';
  if (m.includes('daily application limit')) return 'Daily application limit reached. Try again tomorrow.';
  if (m.includes('organisations_owner_id_key') || (m.includes('duplicate key') && m.includes('organisations'))) return 'This account already has an organisation.';
  if (m.includes('website')) return 'Enter a valid https:// website.';
  return 'Something went wrong. Please try again.';
}
