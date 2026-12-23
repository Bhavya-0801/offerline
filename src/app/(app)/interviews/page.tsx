'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import {
  Mic, Square, ChevronRight, ChevronLeft, Play, CheckCircle2, XCircle, AlertTriangle,
  Sparkles, Loader2, Trash2, ArrowLeft, SkipForward,
} from 'lucide-react';
import { useApp } from '@/lib/context';
import { analyzeInterviewAnswer } from '@/lib/analysis';
import { ProgressRing, ScoreBar, SectionHeader } from '@/components/ui';
import { cn, scoreColor, formatDate } from '@/lib/utils';
import { QUESTION_BANK } from '@/lib/question-bank';
import { useAiEnabled, postAi } from '@/lib/use-ai';
import type { InterviewSession, InterviewQuestion, InterviewType, DifficultyLevel } from '@/lib/types';
import type { AiAnswerReview } from '@/app/api/ai/interview/route';

// Spoken technical questions (conceptual, answerable out loud). DSA coding is in the Question Bank.
const TECHNICAL: { text: string; difficulty: DifficultyLevel }[] = [
  { text: 'What is the difference between an array and a linked list? When would you use each?', difficulty: 'easy' },
  { text: 'Explain how a hash map works internally, including collisions.', difficulty: 'easy' },
  { text: 'What is Big-O notation? Compare O(n log n) and O(n²) with an example.', difficulty: 'easy' },
  { text: 'Explain the difference between BFS and DFS and when you would use each.', difficulty: 'medium' },
  { text: 'How does React decide when to re-render a component?', difficulty: 'medium' },
  { text: 'REST vs GraphQL: what are the trade-offs?', difficulty: 'medium' },
  { text: 'How would you find and fix a slow SQL query?', difficulty: 'medium' },
  { text: 'Explain consistent hashing and where it is used.', difficulty: 'hard' },
  { text: 'What is the CAP theorem? Give a real system as an example.', difficulty: 'hard' },
  { text: 'How would you design an API rate limiter?', difficulty: 'hard' },
];

type Kind = InterviewQuestion['category'];
interface Planned { text: string; kind: Kind }

function pool(type: InterviewType, difficulty: DifficultyLevel | 'any'): Planned[] {
  const fit = (d: DifficultyLevel) => difficulty === 'any' || d === difficulty;
  const tech: Planned[] = [
    ...TECHNICAL.filter(q => fit(q.difficulty)).map(q => ({ text: q.text, kind: 'technical' as Kind })),
    ...QUESTION_BANK.filter(q => (q.track === 'cs-core' || q.track === 'system-design') && fit(q.difficulty)).map(q => ({ text: q.title, kind: 'technical' as Kind })),
  ];
  const beh: Planned[] = QUESTION_BANK.filter(q => q.track === 'behavioral' && fit(q.difficulty)).map(q => ({ text: q.title, kind: 'behavioral' as Kind }));
  const hr: Planned[] = QUESTION_BANK.filter(q => q.track === 'hr' && fit(q.difficulty)).map(q => ({ text: q.title, kind: 'hr' as Kind }));
  switch (type) {
    case 'technical': return tech;
    case 'behavioral': return beh.length ? beh : QUESTION_BANK.filter(q => q.track === 'behavioral').map(q => ({ text: q.title, kind: 'behavioral' as Kind }));
    case 'hr': return hr.length ? hr : QUESTION_BANK.filter(q => q.track === 'hr').map(q => ({ text: q.title, kind: 'hr' as Kind }));
    default: return [...tech, ...beh, ...hr];
  }
}

function sample<T>(arr: T[], n: number): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}

interface Config { role: string; company: string; type: InterviewType; difficulty: DifficultyLevel | 'any'; count: number }

function Setup({ onStart, defaultRole }: { onStart: (c: Config, qs: Planned[]) => void; defaultRole: string }) {
  const [cfg, setCfg] = useState<Config>({ role: defaultRole, company: '', type: 'mixed', difficulty: 'any', count: 5 });
  const available = pool(cfg.type, cfg.difficulty).length;

  return (
    <div className="max-w-xl mx-auto panel p-7">
      <h2 className="text-lg font-semibold text-[#050505] mb-1">New mock interview</h2>
      <p className="text-sm text-slate-400 mb-6">Answer each question out loud (Chrome or Edge) or by typing. You&apos;ll get a report at the end.</p>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="input-label" htmlFor="iv-role">Role</label>
            <input id="iv-role" className="input" value={cfg.role} onChange={e => setCfg({ ...cfg, role: e.target.value })} />
          </div>
          <div>
            <label className="input-label" htmlFor="iv-co">Company (optional)</label>
            <input id="iv-co" className="input" value={cfg.company} onChange={e => setCfg({ ...cfg, company: e.target.value })} />
          </div>
        </div>
        <div>
          <span className="input-label">Interview type</span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {(['mixed', 'technical', 'behavioral', 'hr'] as InterviewType[]).map(t => (
              <button key={t} type="button" onClick={() => setCfg({ ...cfg, type: t })}
                className={cn('py-2 rounded-lg text-sm border capitalize transition-colors', cfg.type === t ? 'border-[#050505] bg-[#050505]/15 text-[#050505]' : 'border-[#C9BFAE] text-slate-400 hover:text-[#050505]')}>
                {t === 'hr' ? 'HR' : t}
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="input-label" htmlFor="iv-diff">Difficulty</label>
            <select id="iv-diff" className="input" value={cfg.difficulty} onChange={e => setCfg({ ...cfg, difficulty: e.target.value as Config['difficulty'] })}>
              <option value="any">Mixed</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
          <div>
            <label className="input-label" htmlFor="iv-count">Questions</label>
            <select id="iv-count" className="input" value={cfg.count} onChange={e => setCfg({ ...cfg, count: Number(e.target.value) })}>
              {[3, 5, 8].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>
        <button
          onClick={() => onStart(cfg, sample(pool(cfg.type, cfg.difficulty), Math.min(cfg.count, available)))}
          className="btn-primary w-full py-2.5"
          disabled={available === 0}
        >
          <Play size={16} /> Start interview
        </button>
      </div>
    </div>
  );
}

type SR = {
  continuous: boolean; interimResults: boolean; lang: string;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void; stop: () => void;
};

function Session({ config, questions, onComplete, onCancel }: {
  config: Config; questions: Planned[];
  onComplete: (s: Omit<InterviewSession, 'id'>) => void; onCancel: () => void;
}) {
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState<string[]>(() => questions.map(() => ''));
  const [voiceSeconds, setVoiceSeconds] = useState<number[]>(() => questions.map(() => 0));
  const [recording, setRecording] = useState(false);
  const [interim, setInterim] = useState('');
  const [micError, setMicError] = useState('');
  const [elapsed, setElapsed] = useState(0);
  const recRef = useRef<SR | null>(null);
  const recStart = useRef<number>(0);
  const recIdx = useRef<number>(0);
  const startedAt = useRef<number>(0);

  useEffect(() => {
    startedAt.current = Date.now();
    const t = setInterval(() => setElapsed(Math.floor((Date.now() - startedAt.current) / 1000)), 1000);
    return () => clearInterval(t);
  }, []);

  const speechSupported = typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window);

  const stop = useCallback(() => {
    if (!recRef.current) return;
    recRef.current.onend = null;
    recRef.current.stop();
    recRef.current = null;
    const secs = (Date.now() - recStart.current) / 1000;
    const i = recIdx.current;
    setVoiceSeconds(v => { const n = [...v]; n[i] += secs; return n; });
    setRecording(false);
    setInterim('');
  }, []);

  useEffect(() => () => { recRef.current?.stop(); }, []);

  const start = () => {
    setMicError('');
    const w = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Ctor) { setMicError('Voice input needs Chrome or Edge. You can type your answer instead.'); return; }
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'en-IN';
    const target = idx;
    rec.onresult = e => {
      let finalText = '';
      let interimText = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        if (r.isFinal) finalText += r[0].transcript;
        else interimText += r[0].transcript;
      }
      if (finalText) setAnswers(prev => { const a = [...prev]; a[target] = `${a[target]} ${finalText}`.trim(); return a; });
      setInterim(interimText);
    };
    rec.onerror = e => {
      setMicError(e.error === 'not-allowed' ? 'Microphone permission was blocked. Allow it in the browser, or type instead.' : `Voice input stopped (${e.error}).`);
      stop();
    };
    rec.onend = () => stop();
    recRef.current = rec;
    recIdx.current = target;
    recStart.current = Date.now();
    rec.start();
    setRecording(true);
  };

  const go = (n: number) => { stop(); setIdx(n); };

  const finish = () => {
    stop();
    const results: InterviewQuestion[] = questions.map((q, i) => {
      const a = analyzeInterviewAnswer(answers[i], { kind: q.kind, seconds: voiceSeconds[i] || undefined });
      return {
        id: `${Date.now()}-${i}`,
        text: q.text,
        category: q.kind,
        answer: answers[i],
        score: a.score,
        fillerWords: a.fillerWords,
        wordCount: a.wordCount,
        duration: a.duration,
        starAnalysis: q.kind === 'technical' ? undefined : a.starAnalysis,
        feedback: a.feedback,
        keywords: a.fillerBreakdown.map(f => `${f.word}:${f.count}`),
      };
    });
    const per = questions.map((q, i) => analyzeInterviewAnswer(answers[i], { kind: q.kind, seconds: voiceSeconds[i] || undefined }));
    const answered = per.filter(p => p.wordCount > 0);
    const avg = (k: keyof Pick<typeof per[number], 'structureScore' | 'concisenessScore' | 'fluencyScore' | 'score'>) =>
      answered.length ? Math.round(answered.reduce((s, p) => s + p[k], 0) / answered.length) : 0;

    const filler = new Map<string, number>();
    per.forEach(p => p.fillerBreakdown.forEach(f => filler.set(f.word, (filler.get(f.word) || 0) + f.count)));
    const totalWords = per.reduce((s, p) => s + p.wordCount, 0);
    const spokenSecs = voiceSeconds.reduce((s, v) => s + v, 0);
    const spokenWords = per.reduce((s, p, i) => s + (voiceSeconds[i] ? p.wordCount : 0), 0);
    const fillerTotal = [...filler.values()].reduce((s, v) => s + v, 0);
    const completion = Math.round((answered.length / questions.length) * 100);

    onComplete({
      company: config.company.trim() || 'Practice',
      role: config.role.trim() || 'Software Engineer',
      interviewType: config.type,
      difficulty: config.difficulty === 'any' ? 'medium' : config.difficulty,
      date: new Date().toISOString(),
      duration: Math.max(1, Math.round(elapsed / 60)),
      // Unanswered questions count as zero in the overall score.
      score: Math.round(per.reduce((s, p) => s + p.score, 0) / questions.length),
      technicalScore: completion,
      communicationScore: avg('fluencyScore'),
      structureScore: avg('structureScore'),
      conciseness: avg('concisenessScore'),
      keywordCoverage: completion,
      questions: results,
      metrics: {
        totalWords,
        wordsPerMinute: spokenSecs >= 10 ? Math.round(spokenWords / (spokenSecs / 60)) : 0,
        fillerWordCount: fillerTotal,
        fillerWordsPerMinute: spokenSecs >= 10 ? Math.round((fillerTotal / (spokenSecs / 60)) * 10) / 10 : 0,
        averageAnswerLength: answered.length ? Math.round(totalWords / answered.length) : 0,
        longestAnswer: Math.max(0, ...per.map(p => p.wordCount)),
        shortestAnswer: answered.length ? Math.min(...answered.map(p => p.wordCount)) : 0,
        topFillerWords: [...filler.entries()].map(([word, count]) => ({ word, count })).sort((a, b) => b.count - a.count).slice(0, 6),
      },
    });
  };

  const q = questions[idx];
  const words = answers[idx].trim().split(/\s+/).filter(Boolean).length;
  const mm = String(Math.floor(elapsed / 60)).padStart(2, '0');
  const ss = String(elapsed % 60).padStart(2, '0');

  return (
    <div className="max-w-2xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <button onClick={() => { stop(); onCancel(); }} className="text-sm text-slate-400 hover:text-[#050505] flex items-center gap-1"><ArrowLeft size={16} /> Quit</button>
        <span className="text-sm text-slate-400 tabular-nums">Question {idx + 1} of {questions.length} · {mm}:{ss}</span>
      </div>
      <div className="flex gap-1">
        {questions.map((_, i) => (
          <button key={i} onClick={() => go(i)} aria-label={`Question ${i + 1}`}
            className={cn('h-1.5 flex-1 rounded-full', i === idx ? 'bg-[#050505]' : answers[i].trim() ? 'bg-[#050505]/50' : 'bg-[#D6CDBE]')} />
        ))}
      </div>

      <div className="panel p-6">
        <span className="badge bg-[#E2DACD] text-slate-300 border-[#C9BFAE] capitalize mb-3">{q.kind}</span>
        <h3 className="text-lg font-medium text-[#050505] leading-relaxed">{q.text}</h3>
      </div>

      <div className="panel p-5">
        <div className="flex items-center justify-between mb-3">
          <label className="input-label mb-0" htmlFor="iv-answer">Your answer</label>
          <button
            onClick={recording ? stop : start}
            className={cn('flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm border transition-colors',
              recording ? 'border-red-500 bg-red-500/15 text-red-300' : 'border-[#C9BFAE] text-slate-300 hover:border-[#A89C88]')}
            title={speechSupported ? '' : 'Voice input needs Chrome or Edge'}
          >
            {recording ? <><Square size={16} /> Stop</> : <><Mic size={16} /> Answer by voice</>}
          </button>
        </div>
        <textarea
          id="iv-answer"
          className="input min-h-[200px] resize-y"
          placeholder="Speak or type your answer"
          value={answers[idx] + (interim ? ` ${interim}` : '')}
          onChange={e => { if (!recording) setAnswers(prev => { const a = [...prev]; a[idx] = e.target.value; return a; }); }}
          readOnly={recording}
        />
        <div className="flex items-center justify-between mt-2 text-xs">
          <span className={cn(recording ? 'text-red-400' : 'text-slate-500')}>{recording ? 'Listening…' : `${words} words`}</span>
          {micError && <span className="text-amber-400">{micError}</span>}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <button onClick={() => go(Math.max(0, idx - 1))} disabled={idx === 0} className="btn-secondary"><ChevronLeft size={16} /> Previous</button>
        {idx < questions.length - 1 ? (
          <button onClick={() => go(idx + 1)} className="btn-primary">{answers[idx].trim() ? 'Next' : 'Skip'} {answers[idx].trim() ? <ChevronRight size={16} /> : <SkipForward size={16} />}</button>
        ) : (
          <button onClick={finish} className="btn-primary" disabled={answers.every(a => !a.trim())}>Finish and see report</button>
        )}
      </div>
    </div>
  );
}

function Report({ session, onBack }: { session: InterviewSession; onBack: () => void }) {
  const { updateInterviewSession } = useApp();
  const aiEnabled = useAiEnabled();
  const [open, setOpen] = useState<number | null>(0);
  const [loadingIdx, setLoadingIdx] = useState<number | null>(null);
  const [aiError, setAiError] = useState('');

  const reviewWithAi = async (i: number) => {
    const q = session.questions[i];
    setLoadingIdx(i);
    setAiError('');
    try {
      const r = await postAi<AiAnswerReview>('/api/ai/interview', { question: q.text, answer: q.answer, type: q.category, role: session.role });
      const questions = session.questions.map((x, j) => (j === i ? { ...x, aiReview: r } : x));
      updateInterviewSession(session.id, { questions });
    } catch (e) {
      setAiError((e as Error).message);
    } finally {
      setLoadingIdx(null);
    }
  };

  const answered = session.questions.filter(q => q.wordCount > 0).length;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button onClick={onBack} className="text-sm text-slate-400 hover:text-[#050505] flex items-center gap-1 mb-1"><ArrowLeft size={16} /> All sessions</button>
          <h2 className="text-xl font-semibold text-[#050505]">Interview report</h2>
          <p className="text-sm text-slate-400">{session.role} · {session.company} · <span className="capitalize">{session.interviewType}</span> · {formatDate(session.date)}</p>
        </div>
      </div>

      <div className="panel p-6 grid md:grid-cols-3 gap-6">
        <div className="flex flex-col items-center justify-center text-center">
          <ProgressRing value={session.score} size={128} label="Overall" />
          <p className="text-xs text-slate-500 mt-2">{answered} of {session.questions.length} answered</p>
        </div>
        <div className="md:col-span-2 space-y-3">
          <ScoreBar label="Structure (STAR / explanation flow)" value={session.structureScore} />
          <ScoreBar label="Length and focus" value={session.conciseness} />
          <ScoreBar label="Fluency (filler words, pace)" value={session.communicationScore} />
          <ScoreBar label="Questions answered" value={session.technicalScore} />
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          ['Speaking pace', session.metrics.wordsPerMinute ? `${session.metrics.wordsPerMinute} wpm` : 'Typed'],
          ['Total words', session.metrics.totalWords],
          ['Filler words', session.metrics.fillerWordCount],
          ['Average answer', `${session.metrics.averageAnswerLength} words`],
        ].map(([label, value]) => (
          <div key={label as string} className="panel p-4">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="text-xl font-semibold text-[#050505] mt-1">{value}</p>
          </div>
        ))}
      </div>

      {session.metrics.topFillerWords.length > 0 && (
        <div className="panel p-5">
          <h3 className="text-sm font-semibold text-[#050505] mb-3">Filler words you used</h3>
          <div className="flex flex-wrap gap-2">
            {session.metrics.topFillerWords.map(w => (
              <span key={w.word} className="px-3 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-sm text-amber-300">“{w.word}” × {w.count}</span>
            ))}
          </div>
          <p className="text-xs text-slate-500 mt-3">A short pause sounds more confident than a filler word.</p>
        </div>
      )}

      <div className="panel p-5">
        <h3 className="text-sm font-semibold text-[#050505] mb-4">Answers</h3>
        {aiError && <p className="text-sm text-red-400 mb-3">{aiError}</p>}
        <div className="space-y-2">
          {session.questions.map((q, i) => (
            <div key={q.id} className="border border-[#D6CDBE] rounded-lg overflow-hidden">
              <button onClick={() => setOpen(open === i ? null : i)} className="w-full flex items-center gap-3 p-4 hover:bg-[#EAE3D7] text-left">
                <span className={cn('w-9 h-9 rounded-md flex items-center justify-center text-sm font-semibold flex-shrink-0 bg-[#E2DACD]', q.wordCount ? scoreColor(q.score) : 'text-slate-500')}>
                  {q.wordCount ? q.score : '—'}
                </span>
                <span className="text-sm text-[#050505] flex-1">{q.text}</span>
                <ChevronRight size={16} className={cn('text-slate-500 transition-transform', open === i && 'rotate-90')} />
              </button>
              {open === i && (
                <div className="px-4 pb-4 space-y-4">
                  <p className="text-sm text-slate-300 bg-[#E5DED2] border border-[#D6CDBE] rounded-lg p-3 whitespace-pre-wrap">{q.answer || 'Not answered.'}</p>
                  {q.starAnalysis && q.wordCount > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {(['situation', 'task', 'action', 'result'] as const).map(part => (
                        <span key={part} className={cn('flex items-center gap-1 px-2 py-1 rounded text-xs border capitalize',
                          q.starAnalysis![part] ? 'text-green-400 bg-green-400/10 border-green-400/20' : 'text-red-400 bg-red-400/10 border-red-400/20')}>
                          {q.starAnalysis![part] ? <CheckCircle2 size={14} /> : <XCircle size={14} />} {part}
                        </span>
                      ))}
                    </div>
                  )}
                  {q.feedback.length > 0 && (
                    <ul className="space-y-1">{q.feedback.map((f, fi) => <li key={fi} className="text-sm text-amber-300 flex gap-2"><AlertTriangle size={16} className="mt-0.5 flex-shrink-0" />{f}</li>)}</ul>
                  )}

                  {q.aiReview ? (
                    <div className="border border-[#050505]/30 bg-[#050505]/5 rounded-lg p-4 space-y-3">
                      <p className="text-sm font-semibold text-[#050505] flex items-center gap-1.5"><Sparkles size={16} className="text-[#050505]" /> AI interviewer · {q.aiReview.score}/100</p>
                      <p className="text-sm text-slate-300">{q.aiReview.summary}</p>
                      {q.aiReview.whatWorked.length > 0 && <ul className="space-y-1">{q.aiReview.whatWorked.map((s, k) => <li key={k} className="text-sm text-slate-300 flex gap-2"><CheckCircle2 size={16} className="text-green-400 mt-0.5 flex-shrink-0" />{s}</li>)}</ul>}
                      {q.aiReview.improve.length > 0 && <ul className="space-y-1">{q.aiReview.improve.map((s, k) => <li key={k} className="text-sm text-slate-300 flex gap-2"><AlertTriangle size={16} className="text-amber-400 mt-0.5 flex-shrink-0" />{s}</li>)}</ul>}
                      {q.aiReview.modelAnswer && (
                        <div>
                          <p className="input-label">A stronger answer</p>
                          <p className="text-sm text-slate-200 whitespace-pre-wrap">{q.aiReview.modelAnswer}</p>
                        </div>
                      )}
                      {q.aiReview.followUpQuestion && <p className="text-sm text-slate-400">Likely follow-up: <span className="text-[#050505]">{q.aiReview.followUpQuestion}</span></p>}
                    </div>
                  ) : aiEnabled && q.wordCount >= 8 ? (
                    <button className="btn-secondary text-xs py-1.5 px-3" onClick={() => reviewWithAi(i)} disabled={loadingIdx !== null}>
                      {loadingIdx === i ? <><Loader2 size={16} className="animate-spin" /> Reviewing…</> : <><Sparkles size={16} /> Get AI feedback and a model answer</>}
                    </button>
                  ) : null}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Questions for one round of a target company's process (from Targets). */
function roundPlan(round: { name: string; format: string; topics: string[]; sampleQuestions: string[] }): { type: InterviewType; questions: Planned[] } {
  const text = `${round.name} ${round.format}`.toLowerCase();
  const type: InterviewType = /\bhr\b|human resources|culture|fit/.test(text) ? 'hr' : /behaviou?ral|managerial|leadership/.test(text) ? 'behavioral' : 'technical';
  const kind: Kind = type === 'hr' ? 'hr' : type === 'behavioral' ? 'behavioral' : 'technical';
  const own: Planned[] = round.sampleQuestions.map(q => ({ text: q, kind }));
  const topical: Planned[] = type === 'technical' ? round.topics.slice(0, 3).map(t => ({ text: `Explain ${t} and how you have used it, with an example.`, kind })) : [];
  const fill = sample(pool(type, 'any'), 5);
  const seen = new Set<string>();
  const questions = [...own, ...topical, ...fill].filter(q => !seen.has(q.text) && (seen.add(q.text), true)).slice(0, 5);
  return { type, questions };
}

export default function InterviewsPage() {
  return <Suspense fallback={null}><InterviewsView /></Suspense>;
}

function InterviewsView() {
  const { state, addInterviewSession, deleteInterviewSession } = useApp();
  const params = useSearchParams();
  const [phase, setPhase] = useState<'list' | 'setup' | 'session' | 'report'>('list');
  const [config, setConfig] = useState<Config | null>(null);
  const [questions, setQuestions] = useState<Planned[]>([]);
  const [reportId, setReportId] = useState<string | null>(null);

  // Started from a target's "Practise this round"
  const targetId = params.get('target');
  const roundIdx = Number(params.get('round') ?? 0);
  useEffect(() => {
    if (!targetId) return;
    const target = state.targets.find(t => t.id === targetId);
    const round = target?.research.rounds[roundIdx];
    if (!target || !round) return;
    const plan = roundPlan(round);
    const t = setTimeout(() => {
      setConfig({ role: target.role, company: target.company, type: plan.type, difficulty: 'any', count: plan.questions.length });
      setQuestions(plan.questions);
      setPhase('session');
    }, 0);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetId, roundIdx]);

  const sessions = state.interviewSessions;
  const report = sessions.find(s => s.id === reportId);
  const trend = useMemo(() => sessions.slice(0, 10).reverse(), [sessions]);

  if (phase === 'setup') {
    return (
      <div className="space-y-4">
        <button onClick={() => setPhase('list')} className="text-sm text-slate-400 hover:text-[#050505] flex items-center gap-1"><ArrowLeft size={16} /> Back</button>
        <Setup defaultRole={state.profile.preferredRoles[0] || 'Software Engineer'} onStart={(c, qs) => { setConfig(c); setQuestions(qs); setPhase('session'); }} />
      </div>
    );
  }

  if (phase === 'session' && config) {
    return (
      <Session
        config={config}
        questions={questions}
        onCancel={() => setPhase('list')}
        onComplete={s => { const id = addInterviewSession(s); setReportId(id); setPhase('report'); }}
      />
    );
  }

  if (phase === 'report' && report) {
    return <Report session={report} onBack={() => setPhase('list')} />;
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Mock interviews"
        subtitle="Practise technical, behavioural and HR questions out loud and see exactly where to improve."
        action={<button onClick={() => setPhase('setup')} className="btn-primary"><Play size={16} /> Start interview</button>}
      />

      {trend.length > 1 && (
        <div className="panel p-5">
          <h2 className="text-sm font-semibold text-[#050505] mb-4">Score trend (last {trend.length})</h2>
          <div className="flex items-end gap-3 h-32">
            {trend.map((s, i) => (
              <div key={s.id} className="flex-1 flex flex-col items-center justify-end gap-1 h-full">
                <span className="text-xs font-medium text-[#050505] tabular-nums">{s.score}</span>
                <div className="w-full rounded-t bg-[#050505]" style={{ height: `${Math.max(4, s.score)}%`, opacity: 0.45 + (i / trend.length) * 0.55 }} />
              </div>
            ))}
          </div>
        </div>
      )}

      {sessions.length === 0 ? (
        <div className="panel p-12 text-center">
          <Mic size={34} className="mx-auto text-slate-600 mb-4" />
          <h3 className="text-base font-semibold text-[#050505] mb-1">No sessions yet</h3>
          <p className="text-sm text-slate-400 mb-6">A five-question mock takes about ten minutes.</p>
          <button onClick={() => setPhase('setup')} className="btn-primary"><Play size={16} /> Start your first interview</button>
        </div>
      ) : (
        <ul className="space-y-2">
          {sessions.map(s => (
            <li key={s.id} className="panel p-4 flex items-center gap-4 hover:border-[#C9BFAE]">
              <button className="flex items-center gap-4 flex-1 min-w-0 text-left" onClick={() => { setReportId(s.id); setPhase('report'); }}>
                <span className={cn('w-12 h-12 rounded-lg bg-[#E2DACD] flex items-center justify-center text-lg font-semibold tabular-nums', scoreColor(s.score))}>{s.score}</span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-[#050505] truncate">{s.role} · {s.company}</span>
                  <span className="block text-xs text-slate-500 capitalize">{s.interviewType} · {s.questions.length} questions · {formatDate(s.date)}</span>
                </span>
              </button>
              <button onClick={() => deleteInterviewSession(s.id)} className="p-2 text-slate-500 hover:text-red-400" aria-label="Delete session"><Trash2 size={16} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
