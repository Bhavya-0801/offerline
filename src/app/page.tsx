import Link from 'next/link';
import {
  ArrowRight, Briefcase, FileText, Mic, Target, Search, ListChecks, BarChart3,
  Calendar, ShieldCheck, Check,
} from 'lucide-react';
import { Logo } from '@/components/logo';
import { ROLE_PROFILES } from '@/lib/roles';
import { QUESTION_BANK } from '@/lib/question-bank';

const FEATURES = [
  {
    icon: Briefcase,
    title: 'Application tracker',
    text: 'Board and table views for every company, from shortlist to offer. Each status change is logged on a timeline.',
  },
  {
    icon: Search,
    title: 'Live India job board',
    text: 'Jobs and internships from Unstop and employers’ own careers sites, updated every 10 minutes. Each one is checked for scam signs and gets an Odds score for how worth applying it is.',
  },
  {
    icon: FileText,
    title: 'Resume match',
    text: 'Paste a job description to see matched and missing skills, section checks and, with AI on, line-by-line rewrites.',
  },
  {
    icon: Mic,
    title: 'Mock interviews',
    text: 'Answer out loud or by typing. Get filler-word counts, STAR structure checks and AI feedback with a model answer.',
  },
  {
    icon: ListChecks,
    title: 'Question bank',
    text: `${QUESTION_BANK.length} questions: the Blind 75 DSA list with LeetCode links, plus OS, DBMS, networks, OOP, HR and system design.`,
  },
  {
    icon: Target,
    title: 'Role readiness',
    text: `Scores you against ${ROLE_PROFILES.length} entry-level roles and shows published fresher pay for each, with sources.`,
  },
  {
    icon: BarChart3,
    title: 'Pipeline insights',
    text: 'Response rates by source, referral vs cold applications, and which applications have gone quiet.',
  },
  {
    icon: Calendar,
    title: 'Calendar',
    text: 'Deadlines, assessments and interviews in one view, exportable to Google or Apple Calendar.',
  },
];

const STEPS = [
  { n: '01', title: 'Set up your profile', text: 'Branch, CGPA, target roles and skills. Takes about two minutes.' },
  { n: '02', title: 'Track and apply', text: 'Save openings from the job board or add your own, then move them through each stage.' },
  { n: '03', title: 'Prepare where it counts', text: 'Close resume gaps, practise questions and watch your readiness score rise.' },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-[#ECE6DC] text-[#050505]">
      <nav className="sticky top-0 z-50 border-b border-[#D6CDBE] bg-[#ECE6DC]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/"><Logo /></Link>
          <div className="flex items-center gap-2">
            <a href="#features" className="hidden sm:inline-flex text-sm text-slate-400 hover:text-[#050505] px-3 py-2">Features</a>
            <a href="#how" className="hidden sm:inline-flex text-sm text-slate-400 hover:text-[#050505] px-3 py-2">How it works</a>
            <Link href="/signup?as=org" className="hidden sm:inline-flex text-sm text-slate-400 hover:text-[#050505] px-3 py-2">For employers</Link>
            <Link href="/login" className="text-sm text-slate-300 hover:text-[#050505] px-3 py-2">Sign in</Link>
            <Link href="/signup" className="btn-primary text-sm py-2 px-4">Sign up</Link>
          </div>
        </div>
      </nav>

      <main id="main">
      {/* Hero */}
      <section className="border-b border-[#D6CDBE]">
        <div className="max-w-6xl mx-auto px-6 pt-20 pb-16 grid lg:grid-cols-[1.1fr_1fr] gap-14 items-center">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-medium text-[#050505] bg-[#050505]/10 border border-[#050505]/25 rounded-md px-2.5 py-1 mb-6">
              Built for B.Tech and MCA placement season
            </p>
            <h1 className="text-4xl md:text-[52px] font-semibold leading-[1.08] tracking-tight mb-5">
              Track every application, fix your resume, and know which roles you&apos;re ready for.
            </h1>
            <p className="text-lg text-slate-400 leading-relaxed mb-8 max-w-xl">
              One workspace for campus and off-campus hiring: a pipeline for every company, resume checks against the actual job
              description, spoken mock interviews, live entry-level openings in India, and pay data with sources.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/signup" className="btn-primary text-base px-6 py-3">
                Create a free account <ArrowRight size={16} />
              </Link>
              <a href="#features" className="btn-secondary text-base px-6 py-3">See features</a>
            </div>
            <ul className="mt-8 grid sm:grid-cols-3 gap-3 text-sm text-slate-400">
              {['Free', 'Private to your account', 'Delete everything anytime'].map(t => (
                <li key={t} className="flex items-center gap-2"><Check size={16} className="text-[#17603C]" /> {t}</li>
              ))}
            </ul>
          </div>

          {/* Product preview: a static illustration of the board, no fake user data */}
          <div className="panel overflow-hidden" aria-hidden="true">
            <div className="h-10 px-4 flex items-center gap-2 border-b border-[#D6CDBE] bg-[#E5DED2]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#C9BFAE]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#C9BFAE]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#C9BFAE]" />
              <span className="ml-3 text-xs text-slate-500">Applications</span>
            </div>
            <div className="p-4 grid grid-cols-3 gap-3">
              {[
                { col: 'Applied', color: '#050505', rows: [72, 56, 64] },
                { col: 'Assessment', color: '#B87A0A', rows: [60, 80] },
                { col: 'Interview', color: '#1F7A4D', rows: [68] },
              ].map(c => (
                <div key={c.col} className="bg-[#E5DED2] border border-[#D6CDBE] rounded-lg p-2.5">
                  <div className="flex items-center gap-1.5 mb-2.5">
                    <span className="w-2 h-2 rounded-full" style={{ background: c.color }} />
                    <span className="text-[11px] font-medium text-slate-300">{c.col}</span>
                  </div>
                  <div className="space-y-2">
                    {c.rows.map((w, i) => (
                      <div key={i} className="bg-[#F5F1EA] border border-[#D6CDBE] rounded-md p-2">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="w-5 h-5 rounded bg-[#E2DACD]" />
                          <span className="h-2 rounded bg-[#C9BFAE]" style={{ width: `${w}%` }} />
                        </div>
                        <span className="block h-1.5 rounded bg-[#D6CDBE] w-1/2" />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="px-4 pb-4 grid grid-cols-3 gap-3">
              {[
                ['Resume match', '#050505', 74],
                ['Readiness', '#1F7A4D', 62],
                ['Practice', '#B87A0A', 38],
              ].map(([label, color, pct]) => (
                <div key={label as string} className="bg-[#E5DED2] border border-[#D6CDBE] rounded-lg p-3">
                  <p className="text-[11px] text-slate-500 mb-2">{label}</p>
                  <div className="h-1.5 rounded-full bg-[#D6CDBE] overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color as string }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-b border-[#D6CDBE] scroll-mt-16">
        <div className="max-w-6xl mx-auto px-6 py-20">
          <div className="max-w-2xl mb-12">
            <h2 className="text-3xl font-semibold tracking-tight mb-3">Everything placement season needs</h2>
            <p className="text-slate-400">Eight tools that share one profile, so each one gets smarter as you use the others.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#D6CDBE] border border-[#D6CDBE] rounded-xl overflow-hidden">
            {FEATURES.map(f => (
              <div key={f.title} className="bg-[#ECE6DC] p-6">
                <div className="w-9 h-9 rounded-lg bg-[#050505]/12 border border-[#050505]/25 flex items-center justify-center mb-4">
                  <f.icon size={18} className="text-[#050505]" />
                </div>
                <h3 className="font-semibold mb-1.5">{f.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="border-b border-[#D6CDBE] scroll-mt-16">
        <div className="max-w-6xl mx-auto px-6 py-20">
          <h2 className="text-3xl font-semibold tracking-tight mb-12">How it works</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {STEPS.map(s => (
              <div key={s.n} className="border-t-2 border-[#050505] pt-5">
                <p className="text-sm font-mono text-[#050505] mb-2">{s.n}</p>
                <h3 className="text-lg font-semibold mb-2">{s.title}</h3>
                <p className="text-slate-400 text-sm leading-relaxed">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Employers */}
      <section className="border-y border-[#D6CDBE] bg-[#E5DED2]">
        <div className="max-w-6xl mx-auto px-6 py-14 grid md:grid-cols-[1.4fr_1fr] gap-8 items-center">
          <div>
            <p className="text-sm font-medium text-slate-500 mb-2">For employers</p>
            <h2 className="text-3xl font-semibold tracking-tight mb-3">Hiring interns or freshers? Post for free.</h2>
            <p className="text-slate-400 leading-relaxed">
              Your posting goes live on the Offerline job board within seconds. Sign up with your company email to get a Verified badge,
              see how many of your required skills each applicant has, and shortlist them in one place. Students see every status change.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 md:justify-end">
            <Link href="/signup?as=org" className="btn-primary px-6 py-3">Register your organisation <ArrowRight size={16} /></Link>
            <Link href="/login?as=org" className="btn-secondary px-6 py-3">Organisation sign in</Link>
          </div>
        </div>
      </section>

      {/* Privacy + CTA */}
      <section>
        <div className="max-w-6xl mx-auto px-6 py-20 grid md:grid-cols-2 gap-10 items-center">
          <div>
            <div className="flex items-center gap-2 text-[#17603C] mb-3">
              <ShieldCheck size={18} />
              <span className="text-sm font-medium">Private by design</span>
            </div>
            <h2 className="text-3xl font-semibold tracking-tight mb-3">Your data is yours.</h2>
            <p className="text-slate-400 leading-relaxed">
              Each account can only ever read its own data, enforced in the database itself. No ads and no selling data. An employer sees your details only when you apply to their posting.
              Export a JSON backup whenever you like, and deleting your account removes everything from our servers.
            </p>
          </div>
          <div className="panel p-8 text-center">
            <h3 className="text-xl font-semibold mb-2">Ready when you are</h3>
            <p className="text-slate-400 text-sm mb-6">Set up your profile and see your readiness for each role in a few minutes.</p>
            <Link href="/signup" className="btn-primary px-6 py-3">
              Create a free account <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      </main>

      <footer className="border-t border-[#D6CDBE]">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-slate-500">
          <Logo size={22} />
          <p className="text-center sm:text-left">Job listings from organisations on Offerline, Unstop, employer careers sites and Himalayas. Pay data credited where shown.</p>
          <nav aria-label="Legal" className="flex gap-4">
            <Link href="/privacy" className="hover:text-[#050505]">Privacy</Link>
            <Link href="/terms" className="hover:text-[#050505]">Terms</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
