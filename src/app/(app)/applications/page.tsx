'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  Plus, Search, LayoutGrid, Table, X, Pencil, Trash2, ExternalLink, Download,
  CalendarPlus, FileText, Users, MapPin, Send,
} from 'lucide-react';
import { useApp } from '@/lib/context';
import { StatusBadge, EmptyState, Modal, TabBar, toast } from '@/components/ui';
import {
  cn, formatDate, formatDateShort, daysUntil, daysAgo, getStatusLabel, getSourceLabel,
  companyColor, getInitials, todayISO,
} from '@/lib/utils';
import { generateId } from '@/lib/storage';
import type { Application, ApplicationStatus, ApplicationSource, JobType } from '@/lib/types';

const STATUSES: ApplicationStatus[] = ['saved', 'applied', 'assessment', 'oa-cleared', 'interview', 'hr', 'offer', 'rejected', 'ghosted'];

const STATUS_COLORS: Record<ApplicationStatus, string> = {
  saved: '#8A8275', applied: '#1F1F1F', assessment: '#B87A0A', 'oa-cleared': '#23786F',
  interview: '#050505', hr: '#d05a82', offer: '#1F7A4D', rejected: '#B42318', ghosted: '#625B52',
};

const SOURCES: ApplicationSource[] = ['campus', 'linkedin', 'company-career', 'referral', 'internshala', 'unstop', 'offerline', 'naukri', 'indeed', 'other'];

type FormState = {
  company: string; role: string; jobType: JobType; location: string; remote: boolean;
  pay: string; status: ApplicationStatus; source: ApplicationSource; applicationDate: string;
  deadline: string; resumeId: string; referral: boolean; referralContact: string;
  applicationUrl: string; skillsRequired: string; notes: string; nextAction: string;
  priority: 'high' | 'medium' | 'low';
};

function toForm(app?: Application): FormState {
  return {
    company: app?.company || '',
    role: app?.role || '',
    jobType: app?.jobType || 'full-time',
    location: app?.location || '',
    remote: app?.remote || false,
    pay: app?.salary || app?.stipend || '',
    status: app?.status || 'applied',
    source: app?.source || 'campus',
    applicationDate: app?.applicationDate || todayISO(),
    deadline: app?.deadline || '',
    resumeId: app?.resumeId || '',
    referral: app?.referral || false,
    referralContact: app?.referralContact || '',
    applicationUrl: app?.applicationUrl || '',
    skillsRequired: (app?.skillsRequired || []).join(', '),
    notes: app?.notes || '',
    nextAction: app?.nextAction || '',
    priority: app?.priority || 'medium',
  };
}

function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="input-label" htmlFor={htmlFor}>{label}</label>
      {children}
    </div>
  );
}

function ApplicationForm({ existing, onDone }: { existing?: Application; onDone: () => void }) {
  const { addApplication, updateApplication, changeApplicationStatus, state } = useApp();
  const [form, setForm] = useState<FormState>(() => toForm(existing));
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setForm(p => ({ ...p, [k]: v }));
  const [error, setError] = useState('');

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.company.trim() || !form.role.trim()) {
      setError('Company and role are required.');
      return;
    }
    if (form.applicationUrl && !/^https?:\/\//i.test(form.applicationUrl)) {
      setError('The job link must start with http:// or https://');
      return;
    }
    const payload = {
      company: form.company.trim(),
      role: form.role.trim(),
      jobType: form.jobType,
      location: form.location.trim(),
      remote: form.remote,
      salary: form.jobType === 'internship' ? undefined : form.pay.trim() || undefined,
      stipend: form.jobType === 'internship' ? form.pay.trim() || undefined : undefined,
      source: form.referral ? 'referral' as ApplicationSource : form.source,
      applicationDate: form.applicationDate || todayISO(),
      deadline: form.deadline || undefined,
      resumeId: form.resumeId || undefined,
      resumeName: state.resumes.find(r => r.id === form.resumeId)?.name,
      referral: form.referral,
      referralContact: form.referralContact.trim() || undefined,
      applicationUrl: form.applicationUrl.trim() || undefined,
      skillsRequired: form.skillsRequired.split(',').map(s => s.trim()).filter(Boolean),
      notes: form.notes.trim() || undefined,
      nextAction: form.nextAction.trim() || undefined,
      priority: form.priority,
      companyInitials: getInitials(form.company),
      companyColor: existing?.company === form.company.trim() ? existing.companyColor : companyColor(form.company.trim()),
    };
    if (existing) {
      updateApplication(existing.id, payload);
      if (form.status !== existing.status) changeApplicationStatus(existing.id, form.status);
    } else {
      addApplication({ ...payload, status: form.status });
    }
    toast(existing ? 'Changes saved' : `${payload.company} added`);
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Company *" htmlFor="f-company">
          <input id="f-company" className="input" value={form.company} onChange={e => set('company', e.target.value)} placeholder="e.g. Atlassian" autoFocus />
        </Field>
        <Field label="Role *" htmlFor="f-role">
          <input id="f-role" className="input" value={form.role} onChange={e => set('role', e.target.value)} placeholder="e.g. Graduate Software Engineer" />
        </Field>
        <Field label="Job type" htmlFor="f-type">
          <select id="f-type" className="input" value={form.jobType} onChange={e => set('jobType', e.target.value as JobType)}>
            <option value="full-time">Full-time</option>
            <option value="internship">Internship</option>
            <option value="contract">Contract</option>
            <option value="part-time">Part-time</option>
          </select>
        </Field>
        <Field label="Status" htmlFor="f-status">
          <select id="f-status" className="input" value={form.status} onChange={e => set('status', e.target.value as ApplicationStatus)}>
            {STATUSES.map(s => <option key={s} value={s}>{getStatusLabel(s)}</option>)}
          </select>
        </Field>
        <Field label="Location" htmlFor="f-loc">
          <input id="f-loc" className="input" value={form.location} onChange={e => set('location', e.target.value)} placeholder="e.g. Bengaluru" />
        </Field>
        <Field label={form.jobType === 'internship' ? 'Stipend' : 'CTC'} htmlFor="f-pay">
          <input id="f-pay" className="input" value={form.pay} onChange={e => set('pay', e.target.value)} placeholder={form.jobType === 'internship' ? 'e.g. ₹40,000/month' : 'e.g. 12 LPA'} />
        </Field>
        <Field label="Source" htmlFor="f-source">
          <select id="f-source" className="input" value={form.source} onChange={e => set('source', e.target.value as ApplicationSource)}>
            {SOURCES.map(s => <option key={s} value={s}>{getSourceLabel(s)}</option>)}
          </select>
        </Field>
        <Field label="Priority" htmlFor="f-priority">
          <select id="f-priority" className="input" value={form.priority} onChange={e => set('priority', e.target.value as FormState['priority'])}>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </Field>
        <Field label={form.status === 'saved' ? 'Date saved' : 'Date applied'} htmlFor="f-date">
          <input id="f-date" className="input" type="date" value={form.applicationDate} onChange={e => set('applicationDate', e.target.value)} />
        </Field>
        <Field label="Application deadline" htmlFor="f-deadline">
          <input id="f-deadline" className="input" type="date" value={form.deadline} onChange={e => set('deadline', e.target.value)} />
        </Field>
      </div>

      {state.resumes.length > 0 && (
        <Field label="Resume version used" htmlFor="f-resume">
          <select id="f-resume" className="input" value={form.resumeId} onChange={e => set('resumeId', e.target.value)}>
            <option value="">Not specified</option>
            {state.resumes.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </Field>
      )}

      <div className="flex flex-wrap items-center gap-5">
        <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-300">
          <input type="checkbox" checked={form.referral} onChange={e => set('referral', e.target.checked)} className="w-4 h-4 accent-[#050505]" />
          Referred by someone
        </label>
        <label className="flex items-center gap-2 cursor-pointer text-sm text-slate-300">
          <input type="checkbox" checked={form.remote} onChange={e => set('remote', e.target.checked)} className="w-4 h-4 accent-[#050505]" />
          Remote
        </label>
      </div>

      {form.referral && (
        <Field label="Referrer" htmlFor="f-ref">
          <input id="f-ref" className="input" value={form.referralContact} onChange={e => set('referralContact', e.target.value)} placeholder="Name and role" />
        </Field>
      )}

      <Field label="Skills in the job description (comma separated)" htmlFor="f-skills">
        <input id="f-skills" className="input" value={form.skillsRequired} onChange={e => set('skillsRequired', e.target.value)} placeholder="Java, SQL, REST APIs" />
      </Field>
      <Field label="Job link" htmlFor="f-url">
        <input id="f-url" className="input" type="url" value={form.applicationUrl} onChange={e => set('applicationUrl', e.target.value)} placeholder="https://" />
      </Field>
      <Field label="Next step" htmlFor="f-next">
        <input id="f-next" className="input" value={form.nextAction} onChange={e => set('nextAction', e.target.value)} placeholder="e.g. Revise graphs before the OA" />
      </Field>
      <Field label="Notes" htmlFor="f-notes">
        <textarea id="f-notes" className="input min-h-[80px] resize-y" value={form.notes} onChange={e => set('notes', e.target.value)} />
      </Field>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <div className="flex gap-3 pt-1">
        <button type="submit" className="btn-primary flex-1">{existing ? 'Save changes' : 'Add application'}</button>
        <button type="button" onClick={onDone} className="btn-secondary">Cancel</button>
      </div>
    </form>
  );
}

function ApplicationDrawer({ app, onClose, onEdit }: { app: Application; onClose: () => void; onEdit: () => void }) {
  const { changeApplicationStatus, updateApplication, deleteApplication, addCalendarEvent } = useApp();
  const [note, setNote] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [eventForm, setEventForm] = useState<{ type: 'interview' | 'oa' | 'deadline' | 'follow-up'; date: string; time: string } | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const addNote = () => {
    if (!note.trim()) return;
    updateApplication(app.id, {
      events: [...app.events, { id: generateId(), type: 'note', date: todayISO(), title: note.trim() }],
    });
    setNote('');
  };

  const saveEvent = () => {
    if (!eventForm?.date) return;
    const titles = { interview: 'Interview', oa: 'Online assessment', deadline: 'Application deadline', 'follow-up': 'Follow up' };
    addCalendarEvent({
      title: `${titles[eventForm.type]}: ${app.company}`,
      date: eventForm.date,
      time: eventForm.time || undefined,
      type: eventForm.type,
      applicationId: app.id,
      company: app.company,
      description: app.role,
      completed: false,
    });
    setEventForm(null);
  };

  return (
    <>
      <div className="drawer-overlay" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label={`${app.company} application`}>
        <div className="flex items-start justify-between mb-5">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-11 h-11 rounded-lg flex items-center justify-center text-sm font-semibold text-[#050505] flex-shrink-0" style={{ backgroundColor: app.companyColor }}>
              {app.companyInitials.slice(0, 2)}
            </span>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-[#050505] truncate">{app.company}</h2>
              <p className="text-sm text-slate-400 truncate">{app.role}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button onClick={onEdit} className="p-2 rounded-md text-slate-400 hover:text-[#050505] hover:bg-[#E2DACD]" aria-label="Edit"><Pencil size={16} /></button>
            <button onClick={() => setConfirmDelete(true)} className="p-2 rounded-md text-slate-400 hover:text-red-400 hover:bg-[#E2DACD]" aria-label="Delete"><Trash2 size={16} /></button>
            <button onClick={onClose} className="p-2 rounded-md text-slate-400 hover:text-[#050505] hover:bg-[#E2DACD]" aria-label="Close"><X size={18} /></button>
          </div>
        </div>

        {confirmDelete && (
          <div className="mb-5 p-3 rounded-lg border border-red-500/30 bg-red-500/5">
            <p className="text-sm text-red-300 mb-2">Delete this application and its calendar events? This can&apos;t be undone.</p>
            <div className="flex gap-2">
              <button className="btn-secondary text-xs py-1.5 px-3 !border-red-500/50 !text-red-300" onClick={() => { deleteApplication(app.id); toast(`${app.company} deleted`); onClose(); }}>Delete</button>
              <button className="btn-secondary text-xs py-1.5 px-3" onClick={() => setConfirmDelete(false)}>Keep</button>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2 mb-5">
          <StatusBadge status={app.status} />
          {app.referral && <span className="badge bg-green-400/10 text-green-400 border-green-400/20">Referral</span>}
          {app.remote && <span className="badge bg-blue-400/10 text-blue-400 border-blue-400/20">Remote</span>}
          <span className="badge bg-slate-400/10 text-slate-400 border-slate-400/20 capitalize">{app.jobType.replace('-', ' ')}</span>
          <span className={cn('badge', {
            'bg-red-400/10 text-red-400 border-red-400/20': app.priority === 'high',
            'bg-amber-400/10 text-amber-400 border-amber-400/20': app.priority === 'medium',
            'bg-slate-400/10 text-slate-400 border-slate-400/20': app.priority === 'low',
          })}>{app.priority[0].toUpperCase() + app.priority.slice(1)} priority</span>
        </div>

        <dl className="grid grid-cols-2 gap-3 mb-6">
          {[
            ['Package', app.salary || app.stipend || '—'],
            [app.status === 'saved' ? 'Saved' : 'Applied', formatDate(app.applicationDate)],
            ['Source', getSourceLabel(app.source)],
            ['Location', [app.location, app.remote ? 'Remote' : ''].filter(Boolean).join(' · ') || '—'],
            ...(app.deadline ? [['Deadline', `${formatDate(app.deadline)}${daysUntil(app.deadline) >= 0 ? ` (${daysUntil(app.deadline)}d left)` : ' (passed)'}`]] : []),
            ...(app.resumeName ? [['Resume', app.resumeName]] : []),
          ].map(([k, v]) => (
            <div key={k} className="bg-[#F5F1EA] border border-[#D6CDBE] rounded-lg p-3">
              <dt className="text-xs text-slate-500 mb-0.5">{k}</dt>
              <dd className="text-sm font-medium text-[#050505] break-words">{v}</dd>
            </div>
          ))}
        </dl>

        <div className="mb-6">
          <p className="input-label">Move to</p>
          <div className="flex flex-wrap gap-1.5">
            {STATUSES.map(s => (
              <button
                key={s}
                onClick={() => changeApplicationStatus(app.id, s)}
                className={cn(
                  'px-2.5 py-1 rounded-md text-xs font-medium border transition-colors',
                  app.status === s ? 'border-[#050505] bg-[#050505]/15 text-[#050505]' : 'border-[#C9BFAE] text-slate-400 hover:text-[#050505] hover:border-[#A89C88]'
                )}
              >
                {getStatusLabel(s)}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {app.applicationUrl && (
            <a href={app.applicationUrl} target="_blank" rel="noopener noreferrer" className="btn-secondary text-xs py-1.5 px-3"><ExternalLink size={16} /> Job link</a>
          )}
          <button className="btn-secondary text-xs py-1.5 px-3" onClick={() => setEventForm({ type: 'interview', date: '', time: '' })}><CalendarPlus size={16} /> Schedule</button>
          <Link href={`/resume?app=${app.id}`} className="btn-secondary text-xs py-1.5 px-3"><FileText size={16} /> Check resume fit</Link>
        </div>

        {eventForm && (
          <div className="mb-6 p-3 rounded-lg border border-[#C9BFAE] bg-[#F5F1EA] space-y-3">
            <div className="grid grid-cols-3 gap-2">
              <select className="input text-xs" value={eventForm.type} onChange={e => setEventForm({ ...eventForm, type: e.target.value as typeof eventForm.type })} aria-label="Event type">
                <option value="interview">Interview</option>
                <option value="oa">Assessment</option>
                <option value="deadline">Deadline</option>
                <option value="follow-up">Follow-up</option>
              </select>
              <input type="date" className="input text-xs" value={eventForm.date} onChange={e => setEventForm({ ...eventForm, date: e.target.value })} aria-label="Date" />
              <input type="time" className="input text-xs" value={eventForm.time} onChange={e => setEventForm({ ...eventForm, time: e.target.value })} aria-label="Time" />
            </div>
            <div className="flex gap-2">
              <button className="btn-primary text-xs py-1.5 px-3" onClick={saveEvent} disabled={!eventForm.date}>Add to calendar</button>
              <button className="btn-secondary text-xs py-1.5 px-3" onClick={() => setEventForm(null)}>Cancel</button>
            </div>
          </div>
        )}

        {app.nextAction && (
          <div className="mb-6">
            <p className="input-label">Next step</p>
            <p className="text-sm text-[#050505] bg-[#050505]/10 border border-[#050505]/25 rounded-lg p-3">{app.nextAction}</p>
          </div>
        )}

        {app.skillsRequired.length > 0 && (
          <div className="mb-6">
            <p className="input-label">Skills asked for</p>
            <div className="flex flex-wrap gap-1.5">
              {app.skillsRequired.map(skill => (
                <span key={skill} className="px-2 py-0.5 bg-[#E2DACD] border border-[#C9BFAE] rounded text-xs text-slate-300">{skill}</span>
              ))}
            </div>
          </div>
        )}

        {app.referral && app.referralContact && (
          <div className="mb-6">
            <p className="input-label">Referrer</p>
            <p className="text-sm text-slate-300 flex items-center gap-2"><Users size={16} /> {app.referralContact}</p>
          </div>
        )}

        {app.notes && (
          <div className="mb-6">
            <p className="input-label">Notes</p>
            <p className="text-sm text-slate-300 whitespace-pre-wrap break-words">{app.notes}</p>
          </div>
        )}

        <div>
          <p className="input-label">Timeline</p>
          <div className="flex gap-2 mb-4">
            <input
              className="input text-sm"
              value={note}
              onChange={e => setNote(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter') addNote(); }}
              placeholder="Add a note, e.g. Recruiter call went well"
              aria-label="Add a timeline note"
            />
            <button className="btn-secondary px-3" onClick={addNote} aria-label="Add note"><Send size={16} /></button>
          </div>
          <ol className="relative pl-4 space-y-4 border-l border-[#C9BFAE]">
            {app.events.slice().reverse().map(event => (
              <li key={event.id} className="relative">
                <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-[#050505] border-2 border-[#E5DED2]" />
                <p className="text-xs text-slate-500">{formatDate(event.date)}</p>
                <p className="text-sm text-[#050505]">{event.title}</p>
                {event.description && <p className="text-xs text-slate-400 mt-0.5">{event.description}</p>}
              </li>
            ))}
          </ol>
        </div>
      </aside>
    </>
  );
}

function AppCard({ app, onSelect }: { app: Application; onSelect: () => void }) {
  const { changeApplicationStatus } = useApp();
  const stale = ['applied', 'assessment', 'oa-cleared', 'interview', 'hr'].includes(app.status) ? daysAgo(app.updatedAt) : 0;
  return (
    <div
      draggable
      onDragStart={e => { e.dataTransfer.setData('text/plain', app.id); e.dataTransfer.effectAllowed = 'move'; }}
      onClick={onSelect}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(); }
        // Keyboard alternative to drag and drop: Shift + arrow moves the card one column.
        if (e.shiftKey && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
          e.preventDefault();
          const i = STATUSES.indexOf(app.status) + (e.key === 'ArrowRight' ? 1 : -1);
          if (i >= 0 && i < STATUSES.length) {
            changeApplicationStatus(app.id, STATUSES[i]);
            toast(`${app.company} moved to ${getStatusLabel(STATUSES[i])}`);
          }
        }
      }}
      role="button"
      tabIndex={0}
      aria-label={`${app.company}, ${app.role}, ${getStatusLabel(app.status)}. Press Enter to open, Shift and arrow keys to move.`}
      className="p-3 bg-[#F5F1EA] border border-[#D6CDBE] rounded-md cursor-pointer hover:border-[#A89C88] transition-colors"
    >
      <div className="flex items-center gap-2 mb-2">
        <span className="w-7 h-7 rounded text-[10px] font-semibold text-[#050505] flex items-center justify-center flex-shrink-0" style={{ backgroundColor: app.companyColor }}>
          {app.companyInitials.slice(0, 2)}
        </span>
        <div className="min-w-0">
          <p className="text-[13px] font-medium text-[#050505] truncate">{app.company}</p>
          <p className="text-[11px] text-slate-500 truncate">{app.role}</p>
        </div>
      </div>
      <div className="flex items-center justify-between text-[11px]">
        <span className={cn('font-medium', { 'text-red-400': app.priority === 'high', 'text-amber-400': app.priority === 'medium', 'text-slate-500': app.priority === 'low' })}>
          {app.priority[0].toUpperCase() + app.priority.slice(1)}
        </span>
        <span className="text-slate-500">
          {app.deadline && app.status === 'saved' && daysUntil(app.deadline) >= 0
            ? `Closes in ${daysUntil(app.deadline)}d`
            : formatDateShort(app.applicationDate)}
        </span>
      </div>
      {(app.referral || stale >= 14) && (
        <div className="mt-1.5 flex gap-2 text-[10px]">
          {app.referral && <span className="text-green-400">Referral</span>}
          {stale >= 14 && <span className="text-amber-400">Quiet for {stale}d</span>}
        </div>
      )}
    </div>
  );
}

function KanbanView({ applications, onSelect }: { applications: Application[]; onSelect: (id: string) => void }) {
  const { changeApplicationStatus } = useApp();
  const [over, setOver] = useState<ApplicationStatus | null>(null);

  return (
    <div className="flex gap-3 overflow-x-auto pb-4">
      {STATUSES.map(status => {
        const apps = applications.filter(a => a.status === status);
        return (
          <div
            key={status}
            onDragOver={e => { e.preventDefault(); setOver(status); }}
            onDragLeave={() => setOver(o => (o === status ? null : o))}
            onDrop={e => {
              e.preventDefault();
              const id = e.dataTransfer.getData('text/plain');
              if (id) changeApplicationStatus(id, status);
              setOver(null);
            }}
            className={cn('kanban-column flex-shrink-0 transition-colors', over === status && 'border-[#050505]')}
          >
            <div className="flex items-center justify-between mb-3 px-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: STATUS_COLORS[status] }} />
                <span className="text-xs font-semibold text-slate-300">{getStatusLabel(status)}</span>
              </div>
              <span className="text-xs text-slate-500 tabular-nums">{apps.length}</span>
            </div>
            <div className="space-y-2 min-h-[60px]">
              {apps.map(app => <AppCard key={app.id} app={app} onSelect={() => onSelect(app.id)} />)}
              {apps.length === 0 && <div className="text-center py-5 text-[11px] text-slate-600 border border-dashed border-[#D6CDBE] rounded-md">Drop here</div>}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function TableView({ applications, onSelect }: { applications: Application[]; onSelect: (id: string) => void }) {
  return (
    <div className="rounded-xl overflow-x-auto border border-[#D6CDBE]">
      <table className="data-table min-w-[640px]">
        <thead>
          <tr>
            <th>Company</th>
            <th>Role</th>
            <th>Status</th>
            <th className="hidden lg:table-cell">Source</th>
            <th className="hidden md:table-cell">Date</th>
            <th className="hidden md:table-cell">Package</th>
            <th className="hidden lg:table-cell">Priority</th>
          </tr>
        </thead>
        <tbody>
          {applications.map(app => (
            <tr key={app.id} onClick={() => onSelect(app.id)} className="cursor-pointer">
              <td>
                <div className="flex items-center gap-2.5">
                  <span className="w-7 h-7 rounded-md flex items-center justify-center text-[10px] font-semibold text-[#050505] flex-shrink-0" style={{ backgroundColor: app.companyColor }}>
                    {app.companyInitials.slice(0, 2)}
                  </span>
                  <span className="font-medium">{app.company}</span>
                </div>
              </td>
              <td className="text-slate-300">{app.role}</td>
              <td><StatusBadge status={app.status} /></td>
              <td className="hidden lg:table-cell text-slate-400">{getSourceLabel(app.source)}</td>
              <td className="hidden md:table-cell text-slate-400">{formatDateShort(app.applicationDate)}</td>
              <td className="hidden md:table-cell text-slate-300">{app.salary || app.stipend || '—'}</td>
              <td className="hidden lg:table-cell text-slate-400 capitalize">{app.priority}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function exportCsv(apps: Application[]) {
  const header = ['Company', 'Role', 'Status', 'Job type', 'Location', 'Remote', 'Package', 'Source', 'Referral', 'Date', 'Deadline', 'Priority', 'Link', 'Next step', 'Notes'];
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = apps.map(a => [
    a.company, a.role, getStatusLabel(a.status), a.jobType, a.location, a.remote ? 'Yes' : 'No', a.salary || a.stipend || '',
    getSourceLabel(a.source), a.referral ? 'Yes' : 'No', a.applicationDate, a.deadline || '', a.priority, a.applicationUrl || '', a.nextAction || '', a.notes || '',
  ].map(esc).join(','));
  const blob = new Blob([[header.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `offerline-applications-${todayISO()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function ApplicationsInner() {
  const { state } = useApp();
  const router = useRouter();
  const params = useSearchParams();
  const [view, setView] = useState<'kanban' | 'table'>('kanban');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | 'all'>('all');
  const [showAdd, setShowAdd] = useState(params.get('new') === '1');
  const [selectedId, setSelectedId] = useState<string | null>(params.get('open'));
  const [editingId, setEditingId] = useState<string | null>(null);

  // Clear one-shot query params so a refresh doesn't reopen dialogs.
  useEffect(() => {
    if (params.get('new') || params.get('open')) router.replace('/applications', { scroll: false });
  }, [params, router]);

  const selected = state.applications.find(a => a.id === selectedId) || null;
  const editing = state.applications.find(a => a.id === editingId) || undefined;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.applications.filter(a =>
      (!q || a.company.toLowerCase().includes(q) || a.role.toLowerCase().includes(q) || a.location.toLowerCase().includes(q)) &&
      (statusFilter === 'all' || a.status === statusFilter)
    );
  }, [state.applications, search, statusFilter]);

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: state.applications.length };
    STATUSES.forEach(s => { c[s] = state.applications.filter(a => a.status === s).length; });
    return c;
  }, [state.applications]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#050505] tracking-tight">Applications</h1>
          <p className="text-slate-400 text-sm mt-1">
            {state.applications.length === 0 ? 'Track every company from shortlist to offer.' : `${state.applications.length} tracked · drag cards, or focus one and press Shift + arrow keys, to change status`}
          </p>
        </div>
        <div className="flex gap-2">
          {state.applications.length > 0 && (
            <button onClick={() => exportCsv(filtered)} className="btn-secondary text-sm"><Download size={16} /> Export CSV</button>
          )}
          <button onClick={() => setShowAdd(true)} className="btn-primary text-sm"><Plus size={16} /> Add application</button>
        </div>
      </div>

      {state.applications.length === 0 ? (
        <div className="panel">
          <EmptyState
            icon={<MapPin size={36} />}
            title="No applications yet"
            description="Save openings from the job board or add the companies you've applied to. Offerline will track every stage for you."
            action={
              <div className="flex gap-2">
                <Link href="/jobs" className="btn-secondary text-sm">Browse live jobs</Link>
                <button onClick={() => setShowAdd(true)} className="btn-primary text-sm"><Plus size={16} /> Add manually</button>
              </div>
            }
          />
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input className="input pl-9" placeholder="Search company, role or city" value={search} onChange={e => setSearch(e.target.value)} aria-label="Search applications" />
            </div>
            <select className="input w-auto" value={statusFilter} onChange={e => setStatusFilter(e.target.value as ApplicationStatus | 'all')} aria-label="Filter by status">
              <option value="all">All statuses ({counts.all})</option>
              {STATUSES.map(st => <option key={st} value={st}>{getStatusLabel(st)} ({counts[st] || 0})</option>)}
            </select>
            <TabBar
              tabs={[
                { id: 'kanban', label: 'Board', icon: <LayoutGrid size={16} /> },
                { id: 'table', label: 'Table', icon: <Table size={16} /> },
              ]}
              active={view}
              onChange={v => setView(v as 'kanban' | 'table')}
            />
          </div>

          {filtered.length === 0 ? (
            <p className="text-sm text-slate-500 py-10 text-center">No applications match these filters.</p>
          ) : view === 'kanban' ? (
            <KanbanView applications={filtered} onSelect={setSelectedId} />
          ) : (
            <TableView applications={filtered} onSelect={setSelectedId} />
          )}
        </>
      )}

      <Modal open={showAdd} onClose={() => setShowAdd(false)} title="Add application" size="lg">
        <ApplicationForm onDone={() => setShowAdd(false)} />
      </Modal>

      <Modal open={Boolean(editing)} onClose={() => setEditingId(null)} title="Edit application" size="lg">
        {editing && <ApplicationForm key={editing.id} existing={editing} onDone={() => setEditingId(null)} />}
      </Modal>

      {selected && !editing && (
        <ApplicationDrawer app={selected} onClose={() => setSelectedId(null)} onEdit={() => setEditingId(selected.id)} />
      )}
    </div>
  );
}

export default function ApplicationsPage() {
  return (
    <Suspense fallback={null}>
      <ApplicationsInner />
    </Suspense>
  );
}
