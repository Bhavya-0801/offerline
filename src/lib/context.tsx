'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import type {
  AppState, Application, InterviewSession, Resume, CalendarEvent, UserProfile,
  ResumeAnalysis, PracticeStatus, JobListing, ApplicationStatus,
} from '@/lib/types';
import { loadState, saveState, clearState, generateId, createEmptyState, parseState, takeLegacyState, userKey } from '@/lib/storage';
import { getSupabase } from '@/lib/supabase/client';
import { deriveAlerts, type Alert } from '@/lib/alerts';
import { companyColor, getInitials } from '@/lib/utils';

export type SyncStatus = 'saved' | 'saving' | 'offline' | 'error';

interface AppContextType {
  state: AppState;
  userEmail: string;
  syncStatus: SyncStatus;
  signOut: () => Promise<void>;
  deleteAccount: () => Promise<string | null>;
  alerts: Alert[];
  isLoading: boolean;
  addApplication: (app: Omit<Application, 'id' | 'createdAt' | 'updatedAt' | 'events'>) => string;
  updateApplication: (id: string, updates: Partial<Application>) => void;
  changeApplicationStatus: (id: string, status: ApplicationStatus) => void;
  deleteApplication: (id: string) => void;
  addInterviewSession: (session: Omit<InterviewSession, 'id'>) => string;
  deleteInterviewSession: (id: string) => void;
  updateInterviewSession: (id: string, updates: Partial<InterviewSession>) => void;
  addResume: (resume: Omit<Resume, 'id' | 'createdAt' | 'updatedAt'>) => void;
  updateResume: (id: string, updates: Partial<Resume>) => void;
  deleteResume: (id: string) => void;
  addResumeAnalysis: (analysis: Omit<ResumeAnalysis, 'id' | 'createdAt'>) => void;
  addCalendarEvent: (event: Omit<CalendarEvent, 'id'>) => void;
  updateCalendarEvent: (id: string, updates: Partial<CalendarEvent>) => void;
  deleteCalendarEvent: (id: string) => void;
  updateProfile: (updates: Partial<UserProfile>) => void;
  completeOnboarding: (profile: Partial<UserProfile>) => void;
  setGhostedThreshold: (days: number) => void;
  setPracticeStatus: (questionId: string, status: PracticeStatus) => void;
  saveJob: (job: JobListing, opts?: { applied?: boolean }) => void;
  isJobSaved: (jobId: string) => boolean;
  importState: (data: AppState) => void;
  clearAllData: () => void;
}

const AppContext = createContext<AppContextType | null>(null);

const EVENT_FOR_STATUS: Partial<Record<ApplicationStatus, { type: Application['events'][number]['type']; title: string }>> = {
  applied: { type: 'applied', title: 'Application submitted' },
  assessment: { type: 'oa-invite', title: 'Online assessment' },
  'oa-cleared': { type: 'oa-completed', title: 'Online assessment cleared' },
  interview: { type: 'interview', title: 'Moved to interviews' },
  hr: { type: 'hr', title: 'HR round' },
  offer: { type: 'offer', title: 'Offer received' },
  rejected: { type: 'rejected', title: 'Rejected' },
  ghosted: { type: 'ghosted', title: 'Marked as no response' },
};

// Remembers that this browser has changes the server hasn't confirmed yet, so a
// reload or closed tab inside the save delay (or time offline) can't lose them.
const dirtyKey = (uid: string) => `offerline_unsynced:${uid}`;
function markDirty(uid: string) {
  try { localStorage.setItem(dirtyKey(uid), new Date().toISOString()); } catch { /* ignore */ }
}
function readDirty(uid: string): string | null {
  try { return localStorage.getItem(dirtyKey(uid)); } catch { return null; }
}
function clearDirty(uid: string) {
  try { localStorage.removeItem(dirtyKey(uid)); } catch { /* ignore */ }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState | null>(null);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState('');
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('saved');
  const [loadError, setLoadError] = useState('');
  const saveTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const pending = React.useRef<AppState | null>(null);

  // Upload the latest state (debounced). Last write wins.
  const flush = useCallback(async (uid: string) => {
    const snapshot = pending.current;
    if (!snapshot) return;
    pending.current = null;
    setSyncStatus('saving');
    const now = new Date().toISOString();
    const { error } = await getSupabase()
      .from('user_data')
      .upsert({ user_id: uid, state: snapshot, updated_at: now, last_active_at: now });
    if (error) {
      pending.current = pending.current ?? snapshot; // retry on next change
      setSyncStatus(typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'error');
    } else {
      if (!pending.current) clearDirty(uid);
      setSyncStatus(pending.current ? 'saving' : 'saved');
    }
  }, []);

  const scheduleSave = useCallback((next: AppState, uid: string) => {
    pending.current = next;
    setSyncStatus('saving');
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => flush(uid), 1200);
  }, [flush]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const supabase = getSupabase();
      const { data: auth } = await supabase.auth.getUser();
      const user = auth.user;
      if (!user) {
        // Full reload on purpose: drops all in-memory workspace state.
        // eslint-disable-next-line @next/next/no-location-assign-relative-destination
        window.location.assign(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }
      const key = userKey(user.id);
      const cached = loadState(key);
      if (cached && !cancelled) setState(cached); // show cached data instantly
      if (!cancelled) { setUserId(user.id); setUserEmail(user.email || ''); }

      const { data: row, error } = await supabase.from('user_data').select('state,updated_at').eq('user_id', user.id).maybeSingle();
      if (cancelled) return;
      if (error) {
        if (!cached) setLoadError('Could not reach the server. Check your connection and reload.');
        setSyncStatus('offline');
        return;
      }
      let next = row ? parseState(row.state) : null;
      if (!next) {
        // First sign-in: move any data saved in this browser before accounts existed into the account.
        next = cached || takeLegacyState() || createEmptyState();
        pending.current = next;
        await flush(user.id);
      } else {
        const unsyncedAt = readDirty(user.id);
        if (cached && unsyncedAt && (!row?.updated_at || Date.parse(unsyncedAt) > Date.parse(row.updated_at))) {
          // This browser has newer changes that never reached the server: keep and upload them.
          next = cached;
          pending.current = cached;
          await flush(user.id);
        } else {
          clearDirty(user.id);
          await supabase.from('user_data').update({ last_active_at: new Date().toISOString() }).eq('user_id', user.id);
        }
      }
      saveState(next, key);
      setState(next);

      // Record the legal documents accepted at sign-up.
      const meta = user.user_metadata || {};
      const consentKey = `offerline_consent:${user.id}:${meta.terms_version}`;
      let recorded = false;
      try { recorded = localStorage.getItem(consentKey) === '1'; } catch { /* ignore */ }
      if (meta.terms_version && !recorded) {
        await supabase.from('consents').upsert(
          [
            { user_id: user.id, document: 'terms', version: String(meta.terms_version), accepted_at: meta.accepted_at || new Date().toISOString() },
            { user_id: user.id, document: 'privacy', version: String(meta.privacy_version || meta.terms_version), accepted_at: meta.accepted_at || new Date().toISOString() },
          ],
          { onConflict: 'user_id,document,version', ignoreDuplicates: true }
        );
        try { localStorage.setItem(consentKey, '1'); } catch { /* ignore */ }
      }
    })().catch(() => !cancelled && setLoadError('Something went wrong while loading your workspace. Please reload.'));
    return () => { cancelled = true; };
  }, [flush]);

  // Save before the tab closes, and retry when the connection comes back.
  useEffect(() => {
    if (!userId) return;
    const onHide = () => { if (pending.current) flush(userId); };
    const onOnline = () => { if (pending.current) flush(userId); };
    window.addEventListener('pagehide', onHide);
    window.addEventListener('online', onOnline);
    return () => { window.removeEventListener('pagehide', onHide); window.removeEventListener('online', onOnline); };
  }, [userId, flush]);

  const update = useCallback((updater: (prev: AppState) => AppState) => {
    setState(prev => {
      if (!prev) return prev;
      const next = updater(prev);
      if (userId) {
        saveState(next, userKey(userId));
        markDirty(userId);
        scheduleSave(next, userId);
      }
      return next;
    });
  }, [userId, scheduleSave]);

  const signOut = useCallback(async () => {
    if (userId && pending.current) await flush(userId);
    if (userId) { clearState(userKey(userId)); clearDirty(userId); }
    await getSupabase().auth.signOut();
    // Full reload on purpose: drops all in-memory workspace state.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/login');
  }, [userId, flush]);

  const deleteAccount = useCallback(async () => {
    const supabase = getSupabase();
    const { error } = await supabase.rpc('delete_my_account');
    if (error) return 'Could not delete your account. Please try again.';
    if (userId) clearState(userKey(userId));
    pending.current = null;
    await supabase.auth.signOut({ scope: 'local' });
    // Full reload on purpose: drops all in-memory workspace state.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/login?deleted=1');
    return null;
  }, [userId]);

  const addApplication = useCallback((app: Omit<Application, 'id' | 'createdAt' | 'updatedAt' | 'events'>) => {
    const id = generateId();
    const now = new Date().toISOString();
    update(prev => ({
      ...prev,
      applications: [
        {
          ...app,
          id,
          events: app.status === 'saved'
            ? [{ id: generateId(), type: 'note', date: now.slice(0, 10), title: 'Saved to shortlist' }]
            : [{ id: generateId(), type: 'applied', date: app.applicationDate, title: 'Application submitted' }],
          createdAt: now,
          updatedAt: now,
        } as Application,
        ...prev.applications,
      ],
    }));
    return id;
  }, [update]);

  const updateApplication = useCallback((id: string, updates: Partial<Application>) => {
    update(prev => ({
      ...prev,
      applications: prev.applications.map(a =>
        a.id === id ? { ...a, ...updates, updatedAt: new Date().toISOString() } : a
      ),
    }));
  }, [update]);

  const changeApplicationStatus = useCallback((id: string, status: ApplicationStatus) => {
    update(prev => ({
      ...prev,
      applications: prev.applications.map(a => {
        if (a.id !== id || a.status === status) return a;
        const ev = EVENT_FOR_STATUS[status];
        const today = new Date().toISOString().slice(0, 10);
        return {
          ...a,
          status,
          applicationDate: a.status === 'saved' && status === 'applied' ? today : a.applicationDate,
          events: ev ? [...a.events, { id: generateId(), type: ev.type, date: today, title: ev.title }] : a.events,
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
  }, [update]);

  const deleteApplication = useCallback((id: string) => {
    update(prev => ({
      ...prev,
      applications: prev.applications.filter(a => a.id !== id),
      calendarEvents: prev.calendarEvents.filter(e => e.applicationId !== id),
    }));
  }, [update]);

  const addInterviewSession = useCallback((session: Omit<InterviewSession, 'id'>) => {
    const id = generateId();
    update(prev => ({
      ...prev,
      interviewSessions: [{ ...session, id }, ...prev.interviewSessions],
    }));
    return id;
  }, [update]);

  const deleteInterviewSession = useCallback((id: string) => {
    update(prev => ({ ...prev, interviewSessions: prev.interviewSessions.filter(s => s.id !== id) }));
  }, [update]);

  const updateInterviewSession = useCallback((id: string, updates: Partial<InterviewSession>) => {
    update(prev => ({ ...prev, interviewSessions: prev.interviewSessions.map(s => (s.id === id ? { ...s, ...updates } : s)) }));
  }, [update]);

  const addResume = useCallback((resume: Omit<Resume, 'id' | 'createdAt' | 'updatedAt'>) => {
    const now = new Date().toISOString();
    update(prev => ({
      ...prev,
      resumes: [{ ...resume, id: generateId(), createdAt: now, updatedAt: now }, ...prev.resumes],
    }));
  }, [update]);

  const updateResume = useCallback((id: string, updates: Partial<Resume>) => {
    update(prev => ({
      ...prev,
      resumes: prev.resumes.map(r => r.id === id ? { ...r, ...updates, updatedAt: new Date().toISOString() } : r),
    }));
  }, [update]);

  const deleteResume = useCallback((id: string) => {
    update(prev => ({ ...prev, resumes: prev.resumes.filter(r => r.id !== id) }));
  }, [update]);

  const addResumeAnalysis = useCallback((analysis: Omit<ResumeAnalysis, 'id' | 'createdAt'>) => {
    update(prev => ({
      ...prev,
      resumeAnalyses: [
        { ...analysis, id: generateId(), createdAt: new Date().toISOString() },
        ...prev.resumeAnalyses,
      ].slice(0, 50),
    }));
  }, [update]);

  const addCalendarEvent = useCallback((event: Omit<CalendarEvent, 'id'>) => {
    update(prev => ({ ...prev, calendarEvents: [...prev.calendarEvents, { ...event, id: generateId() }] }));
  }, [update]);

  const updateCalendarEvent = useCallback((id: string, updates: Partial<CalendarEvent>) => {
    update(prev => ({
      ...prev,
      calendarEvents: prev.calendarEvents.map(e => e.id === id ? { ...e, ...updates } : e),
    }));
  }, [update]);

  const deleteCalendarEvent = useCallback((id: string) => {
    update(prev => ({ ...prev, calendarEvents: prev.calendarEvents.filter(e => e.id !== id) }));
  }, [update]);

  const updateProfile = useCallback((updates: Partial<UserProfile>) => {
    update(prev => ({ ...prev, profile: { ...prev.profile, ...updates } }));
  }, [update]);

  const completeOnboarding = useCallback((profile: Partial<UserProfile>) => {
    update(prev => ({ ...prev, onboarded: true, profile: { ...prev.profile, ...profile } }));
  }, [update]);

  const setGhostedThreshold = useCallback((days: number) => {
    update(prev => ({ ...prev, ghostedThreshold: days }));
  }, [update]);

  const setPracticeStatus = useCallback((questionId: string, status: PracticeStatus) => {
    update(prev => {
      const next = { ...prev.practiceProgress };
      if (status === 'todo') delete next[questionId];
      else next[questionId] = status;
      return { ...prev, practiceProgress: next };
    });
  }, [update]);

  const saveJob = useCallback((job: JobListing, opts: { applied?: boolean } = {}) => {
    const now = new Date().toISOString();
    const today = now.slice(0, 10);
    const appliedEvent = { id: generateId(), type: 'applied' as const, date: today, title: `Applied on Offerline to ${job.company}` };
    update(prev => {
      if (prev.savedJobIds.includes(job.id)) {
        if (!opts.applied) return prev;
        // Already saved: move the existing card to Applied.
        return {
          ...prev,
          applications: prev.applications.map(a =>
            a.company === job.company && a.role === job.title && a.status === 'saved'
              ? { ...a, status: 'applied' as const, applicationDate: today, updatedAt: now, events: [...a.events, appliedEvent] }
              : a),
        };
      }
      const app: Application = {
        id: generateId(),
        company: job.company,
        companyInitials: getInitials(job.company),
        companyColor: companyColor(job.company),
        role: job.title,
        jobType: job.employmentType === 'internship' ? 'internship' : job.employmentType === 'part_time' ? 'part-time' : job.employmentType === 'contract' ? 'contract' : 'full-time',
        location: job.location,
        remote: job.remote,
        salary: job.salary,
        status: opts.applied ? 'applied' : 'saved',
        source: job.source === 'Offerline' ? 'offerline' : job.verifiedEmployer ? 'company-career' : job.source === 'Unstop' ? 'unstop' : 'other',
        deadline: job.deadline?.slice(0, 10),
        applicationDate: today,
        referral: false,
        applicationUrl: job.url,
        skillsRequired: job.tags.slice(0, 8),
        notes: `Found on ${job.source === 'Offerline' ? 'Offerline (posted by the organisation)' : job.verifiedEmployer ? `${job.company} careers site` : job.source}.${job.deadline ? ` Apply by ${job.deadline.slice(0, 10)}.` : ''}`,
        priority: 'medium',
        events: opts.applied
          ? [appliedEvent]
          : [{ id: generateId(), type: 'note', date: today, title: `Saved from ${job.source} job board` }],
        createdAt: now,
        updatedAt: now,
      };
      return { ...prev, savedJobIds: [...prev.savedJobIds, job.id], applications: [app, ...prev.applications] };
    });
  }, [update]);

  const isJobSaved = useCallback((jobId: string) => Boolean(state?.savedJobIds.includes(jobId)), [state]);

  const importState = useCallback((data: AppState) => {
    update(() => data);
  }, [update]);

  const clearAllData = useCallback(() => {
    update(() => createEmptyState());
  }, [update]);

  const alerts = useMemo(() => (state ? deriveAlerts(state) : []), [state]);

  if (loadError && !state) {
    return (
      <div className="min-h-screen bg-[#ECE6DC] flex items-center justify-center p-6">
        <div className="panel p-6 max-w-sm text-center">
          <p className="text-sm text-slate-300 mb-4">{loadError}</p>
          <button className="btn-primary" onClick={() => window.location.reload()}>Reload</button>
        </div>
      </div>
    );
  }

  if (!state) {
    return (
      <div className="min-h-screen bg-[#ECE6DC] flex flex-col items-center justify-center gap-3" role="status" aria-live="polite">
        <div className="w-8 h-8 border-2 border-[#050505] border-t-transparent rounded-full animate-spin" aria-hidden="true" />
        <p className="text-sm text-slate-400">Loading your workspace…</p>
      </div>
    );
  }

  return (
    <AppContext.Provider value={{
      state,
      userEmail,
      syncStatus,
      signOut,
      deleteAccount,
      alerts,
      isLoading: false,
      addApplication,
      updateApplication,
      changeApplicationStatus,
      deleteApplication,
      addInterviewSession,
      deleteInterviewSession,
      updateInterviewSession,
      addResume,
      updateResume,
      deleteResume,
      addResumeAnalysis,
      addCalendarEvent,
      updateCalendarEvent,
      deleteCalendarEvent,
      updateProfile,
      completeOnboarding,
      setGhostedThreshold,
      setPracticeStatus,
      saveJob,
      isJobSaved,
      importState,
      clearAllData,
    }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used within AppProvider');
  return ctx;
}
