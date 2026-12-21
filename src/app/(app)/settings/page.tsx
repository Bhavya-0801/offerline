'use client';

import React, { useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Clock, Download, Upload, Trash2, AlertTriangle, CheckCircle2, Sparkles, HardDrive, ShieldCheck } from 'lucide-react';
import { useApp } from '@/lib/context';
import { SectionHeader, Modal } from '@/components/ui';
import { cn, todayISO } from '@/lib/utils';
import { parseState, STORAGE_KEY } from '@/lib/storage';
import { useAiEnabled } from '@/lib/use-ai';

export default function SettingsPage() {
  const { state, setGhostedThreshold, clearAllData, importState } = useApp();
  const aiEnabled = useAiEnabled();
  const fileRef = useRef<HTMLInputElement>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [toast, setToast] = useState<{ ok: boolean; msg: string } | null>(null);

  const show = (ok: boolean, msg: string) => {
    setToast({ ok, msg });
    setTimeout(() => setToast(null), 3500);
  };

  const exportData = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `offerline-backup-${todayISO()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    show(true, 'Backup downloaded.');
  };

  const importFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = ev => {
      try {
        const parsed = parseState(JSON.parse(String(ev.target?.result || '')));
        if (!parsed) throw new Error('bad');
        importState({ ...parsed, onboarded: true });
        show(true, `Restored ${parsed.applications.length} applications from backup.`);
      } catch {
        show(false, 'That file is not an Offerline or PlacementOS backup.');
      }
    };
    reader.readAsText(file);
    if (fileRef.current) fileRef.current.value = '';
  };

  const storageKB = useMemo(() => {
    try {
      return (new Blob([localStorage.getItem(STORAGE_KEY) || '']).size / 1024).toFixed(1);
    } catch {
      return '0';
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  return (
    <div className="space-y-6 max-w-4xl">
      <SectionHeader title="Settings" subtitle="Reminders, AI features and your data." />

      {toast && (
        <div className={cn('p-3 rounded-lg border text-sm flex items-center gap-2', toast.ok ? 'border-green-500/30 bg-green-500/5 text-green-300' : 'border-red-500/30 bg-red-500/5 text-red-300')} role="status">
          {toast.ok ? <CheckCircle2 size={15} /> : <AlertTriangle size={15} />} {toast.msg}
        </div>
      )}

      <section className="panel p-6 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2"><Clock size={15} className="text-slate-400" /> Follow-up reminder</h3>
          <p className="text-xs text-slate-500 mt-1">Applications with no update for this long show up in Alerts and Insights so you can follow up.</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[7, 10, 14, 21].map(days => (
            <button
              key={days}
              onClick={() => { setGhostedThreshold(days); show(true, `Reminder set to ${days} days.`); }}
              className={cn('p-3 rounded-lg border text-sm transition-colors', state.ghostedThreshold === days ? 'border-[#2f6fed] bg-[#2f6fed]/15 text-white' : 'border-[#2d3440] text-slate-400 hover:text-white')}
              aria-pressed={state.ghostedThreshold === days}
            >
              {days} days
            </button>
          ))}
        </div>
      </section>

      <section className="panel p-6 space-y-3">
        <h3 className="text-sm font-semibold text-white flex items-center gap-2"><Sparkles size={15} className="text-slate-400" /> AI feedback</h3>
        {aiEnabled === null ? (
          <p className="text-sm text-slate-500">Checking…</p>
        ) : aiEnabled ? (
          <p className="text-sm text-green-400 flex items-center gap-2"><CheckCircle2 size={15} /> On. Resume reviews and interview feedback use Google Gemini.</p>
        ) : (
          <div className="text-sm text-slate-400 space-y-2">
            <p>Off on this deployment. Everything else works without it. To turn it on (free):</p>
            <ol className="list-decimal pl-5 space-y-1 text-slate-300">
              <li>Create a key at <a className="text-[#6198f7] hover:underline" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a>.</li>
              <li>In Vercel, open the project → Settings → Environment Variables and add <code className="font-mono text-xs bg-[#1b2028] px-1.5 py-0.5 rounded">GEMINI_API_KEY</code>.</li>
              <li>Redeploy.</li>
            </ol>
          </div>
        )}
        <p className="text-xs text-slate-500">When you request AI feedback, only that resume, job description or answer is sent. It is not stored by Offerline.</p>
      </section>

      <section className="panel p-6 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-white flex items-center gap-2"><HardDrive size={15} className="text-slate-400" /> Your data</h3>
          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5"><ShieldCheck size={13} /> Stored only in this browser. Clearing browser data deletes it, so keep a backup.</p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[
            ['Applications', state.applications.length],
            ['Interview sessions', state.interviewSessions.length],
            ['Storage used', `${storageKB} KB`],
          ].map(([k, v]) => (
            <div key={k as string} className="p-4 rounded-lg bg-[#101318] border border-[#222831]">
              <p className="text-xs text-slate-500">{k}</p>
              <p className="text-lg font-semibold text-white mt-0.5">{v}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={exportData} className="btn-secondary text-sm"><Download size={15} /> Download backup</button>
          <button onClick={() => fileRef.current?.click()} className="btn-secondary text-sm"><Upload size={15} /> Restore from backup</button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={importFile} />
        </div>
        {!state.onboarded && (
          <p className="text-xs text-slate-500">New here? <Link href="/dashboard" className="text-[#6198f7] hover:underline">Set up your profile</Link> instead.</p>
        )}
      </section>

      <section className="panel p-6 space-y-3 !border-red-500/25">
        <h3 className="text-sm font-semibold text-red-400 flex items-center gap-2"><AlertTriangle size={15} /> Delete all data</h3>
        <p className="text-xs text-slate-500">Removes your profile, applications, sessions and notes from this browser. This cannot be undone.</p>
        <button onClick={() => { setConfirmText(''); setClearOpen(true); }} className="btn-secondary text-sm !text-red-300 !border-red-500/40"><Trash2 size={15} /> Delete everything</button>
      </section>

      <Modal open={clearOpen} onClose={() => setClearOpen(false)} title="Delete all data?" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-slate-300">Download a backup first if you might want this later. Type <strong>DELETE</strong> to confirm.</p>
          <input className="input" value={confirmText} onChange={e => setConfirmText(e.target.value)} aria-label="Type DELETE to confirm" autoFocus />
          <div className="flex gap-2 justify-end">
            <button className="btn-secondary text-sm" onClick={() => setClearOpen(false)}>Cancel</button>
            <button
              className="btn-primary text-sm !bg-red-600 !border-red-600"
              disabled={confirmText !== 'DELETE'}
              onClick={() => { clearAllData(); setClearOpen(false); }}
            >
              Delete everything
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
