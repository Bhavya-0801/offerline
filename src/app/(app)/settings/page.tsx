'use client';

import React, { useMemo, useRef, useState } from 'react';
import { Clock, Download, Upload, Trash2, AlertTriangle, CheckCircle2, Sparkles, HardDrive, ShieldCheck, LogOut, UserRound, Loader2 } from 'lucide-react';
import { useApp } from '@/lib/context';
import { SectionHeader, Modal, toast } from '@/components/ui';
import { cn, todayISO } from '@/lib/utils';
import { parseState } from '@/lib/storage';
import { useAiEnabled } from '@/lib/use-ai';

export default function SettingsPage() {
  const { state, setGhostedThreshold, clearAllData, importState, userEmail, syncStatus, signOut, deleteAccount } = useApp();
  const aiEnabled = useAiEnabled();
  const fileRef = useRef<HTMLInputElement>(null);
  const [clearOpen, setClearOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [confirmText, setConfirmText] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const show = (ok: boolean, msg: string) => toast(msg, ok ? 'success' : 'error');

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

  const storageKB = useMemo(() => (new Blob([JSON.stringify(state)]).size / 1024).toFixed(1), [state]);

  return (
    <div className="space-y-6 max-w-4xl">
      <SectionHeader title="Settings" subtitle="Reminders, AI features and your data." />

      <section className="panel p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-sm font-semibold text-[#050505] flex items-center gap-2"><UserRound size={16} className="text-slate-400" /> Account</h3>
            <p className="text-sm text-slate-300 mt-1">{userEmail}</p>
            <p className="text-xs text-slate-500 mt-0.5">
              {syncStatus === 'saved' ? 'All changes saved to your account.' : syncStatus === 'saving' ? 'Saving…' : syncStatus === 'offline' ? 'Offline. Changes will sync when you reconnect.' : 'Could not save. Retrying on your next change.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <a href="/forgot-password" className="btn-secondary text-sm">Change password</a>
            <button onClick={signOut} className="btn-secondary text-sm"><LogOut size={16} /> Sign out</button>
          </div>
        </div>
      </section>

      <section className="panel p-6 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#050505] flex items-center gap-2"><Clock size={16} className="text-slate-400" /> Follow-up reminder</h3>
          <p className="text-xs text-slate-500 mt-1">Applications with no update for this long show up in Alerts and Insights so you can follow up.</p>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {[7, 10, 14, 21].map(days => (
            <button
              key={days}
              onClick={() => { setGhostedThreshold(days); show(true, `Reminder set to ${days} days.`); }}
              className={cn('p-3 rounded-lg border text-sm transition-colors', state.ghostedThreshold === days ? 'border-[#050505] bg-[#050505]/15 text-[#050505]' : 'border-[#C9BFAE] text-slate-400 hover:text-[#050505]')}
              aria-pressed={state.ghostedThreshold === days}
            >
              {days} days
            </button>
          ))}
        </div>
      </section>

      <section className="panel p-6 space-y-3">
        <h3 className="text-sm font-semibold text-[#050505] flex items-center gap-2"><Sparkles size={16} className="text-slate-400" /> AI feedback</h3>
        {aiEnabled === null ? (
          <p className="text-sm text-slate-500">Checking…</p>
        ) : aiEnabled ? (
          <p className="text-sm text-green-400 flex items-center gap-2"><CheckCircle2 size={16} /> On. Resume reviews and interview feedback use Google Gemini.</p>
        ) : (
          <div className="text-sm text-slate-400 space-y-2">
            <p>Off on this deployment. Everything else works without it. To turn it on (free):</p>
            <ol className="list-decimal pl-5 space-y-1 text-slate-300">
              <li>Create a key at <a className="text-[#050505] underline underline-offset-2 decoration-[#A89C88] hover:decoration-[#050505]" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a>.</li>
              <li>In Vercel, open the project → Settings → Environment Variables and add <code className="font-mono text-xs bg-[#E2DACD] px-1.5 py-0.5 rounded">GEMINI_API_KEY</code>.</li>
              <li>Redeploy.</li>
            </ol>
          </div>
        )}
        <p className="text-xs text-slate-500">When you request AI feedback, only that resume, job description or answer is sent. It is not stored by Offerline.</p>
      </section>

      <section className="panel p-6 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#050505] flex items-center gap-2"><HardDrive size={16} className="text-slate-400" /> Your data</h3>
          <p className="text-xs text-slate-500 mt-1 flex items-center gap-1.5"><ShieldCheck size={16} /> Saved to your private account (Supabase, Mumbai region) and cached in this browser.</p>
        </div>
        <div className="grid grid-cols-3 gap-3">
          {[
            ['Applications', state.applications.length],
            ['Interview sessions', state.interviewSessions.length],
            ['Storage used', `${storageKB} KB`],
          ].map(([k, v]) => (
            <div key={k as string} className="p-4 rounded-lg bg-[#E5DED2] border border-[#D6CDBE]">
              <p className="text-xs text-slate-500">{k}</p>
              <p className="text-lg font-semibold text-[#050505] mt-0.5">{v}</p>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          <button onClick={exportData} className="btn-secondary text-sm"><Download size={16} /> Download backup</button>
          <button onClick={() => fileRef.current?.click()} className="btn-secondary text-sm"><Upload size={16} /> Restore from backup</button>
          <input ref={fileRef} type="file" accept=".json,application/json" className="hidden" onChange={importFile} />
        </div>
        <p className="text-xs text-slate-500">Restoring replaces your current workspace with the backup. Download a backup first if unsure.</p>
      </section>

      <section className="panel p-6 space-y-4 !border-red-500/30">
        <h3 className="text-sm font-semibold text-red-400 flex items-center gap-2"><AlertTriangle size={16} /> Danger zone</h3>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm text-[#050505] font-medium">Reset workspace</p>
            <p className="text-xs text-slate-500">Removes applications, sessions and notes, and keeps your account.</p>
          </div>
          <button onClick={() => { setConfirmText(''); setClearOpen(true); }} className="btn-secondary text-sm"><Trash2 size={16} /> Reset</button>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#D6CDBE]">
          <div>
            <p className="text-sm text-[#050505] font-medium">Delete account</p>
            <p className="text-xs text-slate-500">Permanently deletes your account, workspace and consent records from our servers.</p>
          </div>
          <button onClick={() => { setConfirmText(''); setDeleteError(''); setDeleteOpen(true); }} className="btn-secondary text-sm !text-red-400 !border-red-500/40"><Trash2 size={16} /> Delete account</button>
        </div>
      </section>

      <Modal open={clearOpen} onClose={() => setClearOpen(false)} title="Reset workspace?" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-slate-300">Type <strong>RESET</strong> to confirm. Your account stays; everything inside it is cleared.</p>
          <input className="input" value={confirmText} onChange={e => setConfirmText(e.target.value)} aria-label="Type RESET to confirm" />
          <div className="flex gap-2 justify-end">
            <button className="btn-secondary text-sm" onClick={() => setClearOpen(false)}>Cancel</button>
            <button className="btn-primary text-sm !bg-red-600 !border-red-600" disabled={confirmText !== 'RESET'} onClick={() => { clearAllData(); setClearOpen(false); show(true, 'Workspace reset.'); }}>Reset workspace</button>
          </div>
        </div>
      </Modal>

      <Modal open={deleteOpen} onClose={() => !deleting && setDeleteOpen(false)} title="Delete your account?" size="sm">
        <div className="space-y-4">
          <p className="text-sm text-slate-300">This permanently deletes your account and all of your data. It cannot be undone. Download a backup first if you might want it.</p>
          <p className="text-sm text-slate-300">Type <strong>DELETE</strong> to confirm.</p>
          <input className="input" value={confirmText} onChange={e => setConfirmText(e.target.value)} aria-label="Type DELETE to confirm" />
          {deleteError && <p role="alert" className="text-sm text-red-400">{deleteError}</p>}
          <div className="flex gap-2 justify-end">
            <button className="btn-secondary text-sm" onClick={() => setDeleteOpen(false)} disabled={deleting}>Cancel</button>
            <button
              className="btn-primary text-sm !bg-red-600 !border-red-600"
              disabled={confirmText !== 'DELETE' || deleting}
              onClick={async () => { setDeleting(true); const err = await deleteAccount(); if (err) { setDeleteError(err); setDeleting(false); } }}
            >
              {deleting && <Loader2 size={16} className="animate-spin" />} Delete permanently
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
