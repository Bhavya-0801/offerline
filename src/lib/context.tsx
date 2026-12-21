'use client';

import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import type {
  AppState, Application, InterviewSession, Resume, CalendarEvent, UserProfile,
  ResumeAnalysis, PracticeStatus, JobListing, ApplicationStatus,
} from '@/lib/types';
import { loadState, saveState, clearState, generateId, createEmptyState, STORAGE_KEY } from '@/lib/storage';
import { deriveAlerts, type Alert } from '@/lib/alerts';
import { companyColor, getInitials } from '@/lib/utils';

interface AppContextType {
  state: AppState;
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
  saveJob: (job: JobListing) => void;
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

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState | null>(null);

  useEffect(() => {
    // Read localStorage after mount so the server and client render the same first frame.
    const timer = setTimeout(() => setState(loadState() ?? createEmptyState()), 0);
    return () => clearTimeout(timer);
  }, []);

  // Keep several open tabs in sync.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEY) return;
      const next = loadState();
      if (next) setState(next);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const update = useCallback((updater: (prev: AppState) => AppState) => {
    setState(prev => {
      if (!prev) return prev;
      const next = updater(prev);
      saveState(next);
      return next;
    });
  }, []);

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

  const saveJob = useCallback((job: JobListing) => {
    const now = new Date().toISOString();
    update(prev => {
      if (prev.savedJobIds.includes(job.id)) return prev;
      const app: Application = {
        id: generateId(),
        company: job.company,
        companyInitials: getInitials(job.company),
        companyColor: companyColor(job.company),
        role: job.title,
        jobType: /intern/i.test(job.employmentType) ? 'internship' : /part/i.test(job.employmentType) ? 'part-time' : /contract/i.test(job.employmentType) ? 'contract' : 'full-time',
        location: job.location,
        remote: job.remote,
        salary: job.salary,
        status: 'saved',
        source: 'other',
        applicationDate: now.slice(0, 10),
        referral: false,
        applicationUrl: job.url,
        skillsRequired: job.tags.slice(0, 8),
        notes: `Found on ${job.source}: ${job.sourceUrl}`,
        priority: 'medium',
        events: [{ id: generateId(), type: 'note', date: now.slice(0, 10), title: `Saved from ${job.source} job board` }],
        createdAt: now,
        updatedAt: now,
      };
      return { ...prev, savedJobIds: [...prev.savedJobIds, job.id], applications: [app, ...prev.applications] };
    });
  }, [update]);

  const isJobSaved = useCallback((jobId: string) => Boolean(state?.savedJobIds.includes(jobId)), [state]);

  const importState = useCallback((data: AppState) => {
    setState(data);
    saveState(data);
  }, []);

  const clearAllData = useCallback(() => {
    clearState();
    const fresh = createEmptyState();
    setState(fresh);
    saveState(fresh);
  }, []);

  const alerts = useMemo(() => (state ? deriveAlerts(state) : []), [state]);

  if (!state) {
    return (
      <div className="min-h-screen bg-[#0b0d10] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#2f6fed] border-t-transparent rounded-full animate-spin" aria-label="Loading" />
      </div>
    );
  }

  return (
    <AppContext.Provider value={{
      state,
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
