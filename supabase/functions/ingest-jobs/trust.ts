// Trust check for a job listing. Pure TypeScript (no Deno or Node APIs) so the
// edge function and the app's unit tests use the same code.
//
// The red flags come from how job fraud works in India: registration or
// "security" fees, WhatsApp/Telegram-only contact, recruiters on personal mail,
// requests for Aadhaar/PAN/bank details and "earn ₹X per day" offers.
// The National Internship Portal terms bar charging students fees.

export type TrustTone = 'good' | 'info' | 'warn' | 'bad';
export interface TrustFlag {
  code: string;
  tone: TrustTone;
  label: string;
}

export interface TrustInput {
  title: string;
  company: string;
  text: string;
  employmentType: string; // internship | full_time | part_time | contract
  salaryMin?: number | null;
  salaryMax?: number | null;
  salaryPeriod?: string | null; // month | year
  postedAt?: string | null;
  verifiedEmployer: boolean;
  unpaid?: boolean;
  now?: number;
}

interface Rule {
  code: string;
  tone: TrustTone;
  penalty: number;
  label: string;
  test: RegExp;
  /** Ignore sentences that negate the match ("No joining fee"). */
  negatable?: boolean;
  /** Ignore sentences that also match this ("by WhatsApp or email"). */
  unless?: RegExp;
}

const NEGATION = /\b(no|not|never|zero|nil|without|free of|don't|doesn't|do not|does not|won't|will not)\b/i;

const RULES: Rule[] = [
  {
    code: 'fee',
    tone: 'bad',
    penalty: 50,
    negatable: true,
    label: 'Asks for a fee or deposit. Real employers never charge you to apply or join.',
    test: /\b(registration|security|training|joining|application|processing|kit|onboarding|certificate|certification|refundable|interview|selection)\s+(fee|fees|deposit|charges?)\b|\bpay\s+(rs\.?|₹|inr)\s?\d|\bdeposit\s+of\s+(rs\.?|₹|inr)|\bfee\s+of\s+(rs\.?|₹|inr)\s?\d/i,
  },
  {
    code: 'chat_contact',
    tone: 'warn',
    penalty: 15,
    unless: /\be-?mail\b|@[a-z0-9-]+\.[a-z]/i,
    label: 'Asks you to contact them only on WhatsApp or Telegram.',
    test: /\b(contact|message|msg|ping|text|reach|dm|join|send|apply|connect)\b[^.]{0,40}\b(whats\s?app|telegram)\b|\b(whats\s?app|telegram)\s+(us|me|no\.?|number|group|channel|at|on)\b|t\.me\/|wa\.me\//i,
  },
  {
    code: 'personal_email',
    tone: 'warn',
    penalty: 15,
    label: 'Recruiter uses a personal email (Gmail, Yahoo…) rather than a company domain.',
    test: /[a-z0-9._%+-]+@(gmail|yahoo|ymail|outlook|hotmail|rediffmail|proton(mail)?)\.(com|in|me)\b/i,
  },
  {
    code: 'id_documents',
    tone: 'bad',
    penalty: 25,
    negatable: true,
    label: 'Asks for Aadhaar, PAN, bank details or an OTP up front.',
    test: /\b(share|send|submit|provide)\b[^.]{0,40}\b(aadhaa?r|pan\s?card|bank\s+(details|account)|otp)\b/i,
  },
  {
    code: 'easy_money',
    tone: 'bad',
    penalty: 25,
    negatable: true,
    label: 'Promises easy money (per-day earnings, guaranteed income or placement).',
    test: /\bearn\s+(up\s?to\s+)?(rs\.?|₹|inr)?\s?[\d,]+\s*(\/|per|a)\s*(day|hour)\b|\b(guaranteed|100%)\s+(job|placement|income|earning)s?\b|\bdaily\s+payout\b|\btyping\s+(job|work)\s+from\s+home\b/i,
  },
];

const DAY = 86_400_000;

function sentences(text: string): string[] {
  return text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter(Boolean);
}

function ruleHits(rule: Rule, text: string): boolean {
  return sentences(text).some((sentence) => {
    const m = rule.test.exec(sentence);
    if (!m) return false;
    if (rule.negatable && NEGATION.test(sentence.slice(Math.max(0, m.index - 60), m.index + m[0].length))) return false;
    if (rule.unless && rule.unless.test(sentence)) return false;
    return true;
  });
}

export function assessTrust(input: TrustInput): { score: number; flags: TrustFlag[] } {
  const flags: TrustFlag[] = [];
  let score = 100;
  const haystack = `${input.title}.\n${input.text}`;

  // Employers' own careers sites are verified at the source; their copy often
  // describes their products (loan fees, WhatsApp commerce), so content rules
  // only run on marketplace listings.
  if (!input.verifiedEmployer) {
    for (const rule of RULES) {
      if (ruleHits(rule, haystack)) {
        flags.push({ code: rule.code, tone: rule.tone, label: rule.label });
        score -= rule.penalty;
      }
    }
  }

  const monthly = toMonthly(input.salaryMax, input.salaryPeriod);
  if (monthly != null) {
    if (input.employmentType === 'internship' && monthly > 150_000) {
      flags.push({ code: 'pay_outlier', tone: 'warn', label: 'Stipend is far above what internships in India pay. Verify before you share anything.' });
      score -= 15;
    }
  } else if (input.unpaid) {
    flags.push({ code: 'unpaid', tone: 'info', label: 'Unpaid.' });
  } else if (!input.verifiedEmployer) {
    flags.push({ code: 'no_pay', tone: 'info', label: 'Pay is not disclosed.' });
    score -= 5;
  }

  if (!input.verifiedEmployer && input.text.replace(/\s+/g, ' ').trim().length < 160) {
    flags.push({ code: 'thin', tone: 'warn', label: 'Very short description. Ask for the full role details in writing.' });
    score -= 10;
  }

  if (/^(confidential|hiring|company|recruiter|hr|na|n\/a|unknown)$/i.test(input.company.trim())) {
    flags.push({ code: 'anonymous', tone: 'warn', label: 'Company name is hidden.' });
    score -= 15;
  }

  // Ghost-job signal: listings left open for weeks are less likely to be filled
  const now = input.now ?? Date.now();
  const posted = input.postedAt ? Date.parse(input.postedAt) : NaN;
  if (!Number.isNaN(posted) && now - posted > 45 * DAY) {
    flags.push({ code: 'stale', tone: 'warn', label: `Open for ${Math.floor((now - posted) / DAY)} days. It may already be filled.` });
    score -= 15;
  }

  if (input.verifiedEmployer) {
    flags.unshift({ code: 'employer_source', tone: 'good', label: "Listed on the employer's own careers site." });
  }

  return { score: Math.max(0, Math.min(100, score)), flags };
}

export function toMonthly(amount?: number | null, period?: string | null): number | null {
  if (amount == null || !Number.isFinite(amount) || amount <= 0) return null;
  if (period === 'year') return amount / 12;
  return amount;
}

const INDIA_PLACES = [
  'india', 'bengaluru', 'bangalore', 'mumbai', 'navi mumbai', 'thane', 'pune', 'hyderabad', 'secunderabad', 'new delhi',
  'delhi', 'delhi ncr', 'gurgaon', 'gurugram', 'noida', 'greater noida', 'faridabad', 'ghaziabad', 'chennai', 'kolkata',
  'ahmedabad', 'gandhinagar', 'jaipur', 'kochi', 'cochin', 'chandigarh', 'mohali', 'indore', 'bhopal', 'coimbatore',
  'thiruvananthapuram', 'trivandrum', 'mysore', 'mysuru', 'bhubaneswar', 'nagpur', 'lucknow', 'vadodara', 'surat',
  'visakhapatnam', 'vizag', 'mangalore', 'mangaluru', 'dehradun', 'patna', 'ranchi', 'guwahati', 'goa', 'nashik',
  'kanpur', 'varanasi', 'madurai', 'vijayawada', 'raipur', 'udaipur', 'jodhpur', 'amritsar', 'ludhiana', 'manipal',
];
const INDIA_RE = new RegExp(`\\b(${INDIA_PLACES.map((p) => p.replace(/ /g, '\\s+')).join('|')})\\b`, 'i');

export function isIndiaLocation(text: string): boolean {
  return INDIA_RE.test(text);
}

export function indiaCities(text: string): string[] {
  const found = new Set<string>();
  for (const place of INDIA_PLACES) {
    if (place === 'india') continue;
    if (new RegExp(`\\b${place.replace(/ /g, '\\s+')}\\b`, 'i').test(text)) found.add(titleCase(place));
  }
  return [...found].slice(0, 6);
}

function titleCase(s: string) {
  return s.replace(/\b\w/g, (c) => c.toUpperCase());
}

export function levelFromTitle(title: string): 'intern' | 'entry' | 'mid' | 'senior' {
  const t = title.toLowerCase();
  if (/\bintern(ship)?\b|\btrainee\b|\bapprentice\b/.test(t)) return 'intern';
  if (/\b(senior|sr\.?|staff|principal|lead|director|head|vp|vice president)\b|\b(iii|iv)\b|\b(sde|engineer)[\s-]*(3|4)\b/.test(t)) return 'senior';
  if (/\b(junior|jr\.?|associate|graduate|new grad|fresher|entry|campus|early career)\b|\b(sde|engineer|developer)[\s-]*(1|i)\b/.test(t)) return 'entry';
  if (/\b(manager|architect)\b/.test(t)) return 'senior';
  return 'mid';
}

export function dedupeKey(company: string, title: string): string {
  const norm = (s: string) => s.toLowerCase().replace(/\(.*?\)|\[.*?\]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
  return `${norm(company)}|${norm(title)}`;
}

export function htmlToText(html: string): string {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<br\s*\/?>|<\/(p|li|div|h\d)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&rsquo;|&lsquo;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n+/g, '\n')
    .trim();
}
