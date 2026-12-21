import type { AppState } from './types';

export const STORAGE_KEY = 'offerline_state';
const LEGACY_KEY = 'placementos_state';
export const SCHEMA_VERSION = 2;

function generateId(): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

export function createEmptyState(): AppState {
  return {
    profile: {
      id: generateId(),
      name: '',
      email: '',
      university: '',
      degree: 'B.Tech',
      branch: '',
      graduationYear: new Date().getFullYear() + 1,
      cgpa: 0,
      preferredRoles: [],
      preferredLocations: [],
      skills: [],
      dsaSolved: 0,
      internships: 0,
      projects: 0,
      hackathons: 0,
      openSourceContributions: 0,
      certifications: 0,
      communicationRating: 6,
    },
    applications: [],
    resumes: [],
    interviewSessions: [],
    resumeAnalyses: [],
    calendarEvents: [],
    notifications: [],
    ghostedThreshold: 14,
    onboarded: false,
    practiceProgress: {},
    savedJobIds: [],
    schemaVersion: SCHEMA_VERSION,
  };
}

/** Fill in fields that older saved states don't have. */
function normalise(raw: Partial<AppState> & Record<string, unknown>): AppState {
  const base = createEmptyState();
  return {
    ...base,
    ...raw,
    profile: { ...base.profile, ...(raw.profile || {}) },
    applications: Array.isArray(raw.applications) ? raw.applications : [],
    resumes: Array.isArray(raw.resumes) ? raw.resumes : [],
    interviewSessions: Array.isArray(raw.interviewSessions) ? raw.interviewSessions : [],
    resumeAnalyses: Array.isArray(raw.resumeAnalyses) ? raw.resumeAnalyses : [],
    calendarEvents: Array.isArray(raw.calendarEvents) ? raw.calendarEvents : [],
    notifications: [],
    practiceProgress: (raw.practiceProgress as AppState['practiceProgress']) || {},
    savedJobIds: Array.isArray(raw.savedJobIds) ? raw.savedJobIds : [],
    ghostedThreshold: typeof raw.ghostedThreshold === 'number' ? raw.ghostedThreshold : 14,
    onboarded: typeof raw.onboarded === 'boolean' ? raw.onboarded : Boolean(raw.profile?.name),
    schemaVersion: SCHEMA_VERSION,
  };
}

export function parseState(raw: unknown): AppState | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  if (!obj.profile || !Array.isArray(obj.applications)) return null;
  return normalise(obj as Partial<AppState> & Record<string, unknown>);
}

export function loadState(): AppState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return parseState(JSON.parse(raw));

    // Migrate from PlacementOS. The old app seeded a fake demo student; that data is discarded.
    const legacy = localStorage.getItem(LEGACY_KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy) as Record<string, unknown>;
      localStorage.removeItem(LEGACY_KEY);
      if (parsed && parsed.demoMode === false) {
        const migrated = parseState(parsed);
        if (migrated) {
          saveState(migrated);
          return migrated;
        }
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function saveState(state: AppState): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    console.warn('Offerline: could not save to localStorage (storage full or blocked).');
  }
}

export function clearState(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    /* ignore */
  }
}

export { generateId };
