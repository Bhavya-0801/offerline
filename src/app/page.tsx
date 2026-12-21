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
    title: 'Live job board',
    text: 'Entry-level and internship openings you can apply to from India, pulled from public job boards every hour.',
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
    <div className="min-h-screen bg-[#0b0d10] text-white">
      <nav className="sticky top-0 z-50 border-b border-[#222831] bg-[#0b0d10]">
        <div className="max-w-6xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link href="/"><Logo /></Link>
          <div className="flex items-center gap-2">
            <a href="#features" className="hidden sm:inline-flex text-sm text-slate-400 hover:text-white px-3 py-2">Features</a>
            <a href="#how" className="hidden sm:inline-flex text-sm text-slate-400 hover:text-white px-3 py-2">How it works</a>
            <Link href="/dashboard" className="btn-primary text-sm py-2 px-4">Open Offerline</Link>
          </div>
        </div>
      </nav>

      {/* Hero */}
      <section className="border-b border-[#222831]">
        <div className="max-w-6xl mx-auto px-6 pt-20 pb-16 grid lg:grid-cols-[1.1fr_1fr] gap-14 items-center">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-medium text-[#8fb4fb] bg-[#2f6fed]/10 border border-[#2f6fed]/25 rounded-md px-2.5 py-1 mb-6">
              Built for B.Tech and MCA placement season
            </p>
            <h1 className="text-4xl md:text-[52px] font-semibold leading-[1.08] tracking-tight mb-5">
              Run your placement season from one place.
            </h1>
            <p className="text-lg text-slate-400 leading-relaxed mb-8 max-w-xl">
              Offerline tracks every application, checks your resume against real job descriptions,
              runs mock interviews and finds live openings, so you spend your time preparing instead of organising.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link href="/dashboard" className="btn-primary text-base px-6 py-3">
                Get started, it&apos;s free <ArrowRight size={16} />
              </Link>
              <a href="#features" className="btn-secondary text-base px-6 py-3">See features</a>
            </div>
            <ul className="mt-8 grid sm:grid-cols-3 gap-3 text-sm text-slate-400">
              {['No sign-up needed', 'Data stays in your browser', 'Export a backup anytime'].map(t => (
                <li key={t} className="flex items-center gap-2"><Check size={15} className="text-[#22a06b]" /> {t}</li>
              ))}
            </ul>
          </div>

          {/* Product preview: a static illustration of the board, no fake user data */}
          <div className="panel overflow-hidden" aria-hidden="true">
            <div className="h-10 px-4 flex items-center gap-2 border-b border-[#222831] bg-[#101318]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#2d3440]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#2d3440]" />
              <span className="w-2.5 h-2.5 rounded-full bg-[#2d3440]" />
              <span className="ml-3 text-xs text-slate-500">Applications</span>
            </div>
            <div className="p-4 grid grid-cols-3 gap-3">
              {[
                { col: 'Applied', color: '#6198f7', rows: [72, 56, 64] },
                { col: 'Assessment', color: '#d99a1e', rows: [60, 80] },
                { col: 'Interview', color: '#22a06b', rows: [68] },
              ].map(c => (
                <div key={c.col} className="bg-[#101318] border border-[#222831] rounded-lg p-2.5">
                  <div className="flex items-center gap-1.5 mb-2.5">
                    <span className="w-2 h-2 rounded-full" style={{ background: c.color }} />
                    <span className="text-[11px] font-medium text-slate-300">{c.col}</span>
                  </div>
                  <div className="space-y-2">
                    {c.rows.map((w, i) => (
                      <div key={i} className="bg-[#14181e] border border-[#222831] rounded-md p-2">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className="w-5 h-5 rounded bg-[#1b2028]" />
                          <span className="h-2 rounded bg-[#2d3440]" style={{ width: `${w}%` }} />
                        </div>
                        <span className="block h-1.5 rounded bg-[#222831] w-1/2" />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="px-4 pb-4 grid grid-cols-3 gap-3">
              {[
                ['Resume match', '#2f6fed', 74],
                ['Readiness', '#22a06b', 62],
                ['Practice', '#d99a1e', 38],
              ].map(([label, color, pct]) => (
                <div key={label as string} className="bg-[#101318] border border-[#222831] rounded-lg p-3">
                  <p className="text-[11px] text-slate-500 mb-2">{label}</p>
                  <div className="h-1.5 rounded-full bg-[#222831] overflow-hidden">
                    <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color as string }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="border-b border-[#222831] scroll-mt-16">
        <div className="max-w-6xl mx-auto px-6 py-20">
          <div className="max-w-2xl mb-12">
            <h2 className="text-3xl font-semibold tracking-tight mb-3">Everything placement season needs</h2>
            <p className="text-slate-400">Eight tools that share one profile, so each one gets smarter as you use the others.</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-px bg-[#222831] border border-[#222831] rounded-xl overflow-hidden">
            {FEATURES.map(f => (
              <div key={f.title} className="bg-[#0b0d10] p-6">
                <div className="w-9 h-9 rounded-lg bg-[#2f6fed]/12 border border-[#2f6fed]/25 flex items-center justify-center mb-4">
                  <f.icon size={17} className="text-[#6198f7]" />
                </div>
                <h3 className="font-semibold mb-1.5">{f.title}</h3>
                <p className="text-sm text-slate-400 leading-relaxed">{f.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="border-b border-[#222831] scroll-mt-16">
        <div className="max-w-6xl mx-auto px-6 py-20">
          <h2 className="text-3xl font-semibold tracking-tight mb-12">How it works</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {STEPS.map(s => (
              <div key={s.n} className="border-t-2 border-[#2f6fed] pt-5">
                <p className="text-sm font-mono text-[#6198f7] mb-2">{s.n}</p>
                <h3 className="text-lg font-semibold mb-2">{s.title}</h3>
                <p className="text-slate-400 text-sm leading-relaxed">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Privacy + CTA */}
      <section>
        <div className="max-w-6xl mx-auto px-6 py-20 grid md:grid-cols-2 gap-10 items-center">
          <div>
            <div className="flex items-center gap-2 text-[#22a06b] mb-3">
              <ShieldCheck size={18} />
              <span className="text-sm font-medium">Private by design</span>
            </div>
            <h2 className="text-3xl font-semibold tracking-tight mb-3">Your data stays on your device.</h2>
            <p className="text-slate-400 leading-relaxed">
              There is no account and no database. Your profile, applications and notes live in your browser&apos;s storage.
              Text is only sent to a server when you ask for an AI review, and it is not stored there.
              Export a JSON backup from Settings whenever you like.
            </p>
          </div>
          <div className="panel p-8 text-center">
            <h3 className="text-xl font-semibold mb-2">Ready when you are</h3>
            <p className="text-slate-400 text-sm mb-6">Set up your profile and see your readiness for each role in a few minutes.</p>
            <Link href="/dashboard" className="btn-primary px-6 py-3">
              Open Offerline <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-[#222831]">
        <div className="max-w-6xl mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-slate-500">
          <Logo size={22} />
          <p>Job listings from Himalayas and Jobicy. Pay data from AmbitionBox, PayScale and others, credited where shown.</p>
        </div>
      </footer>
    </div>
  );
}
