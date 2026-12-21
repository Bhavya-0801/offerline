import type { AppState } from './types';
import { daysAgo, daysUntil } from './utils';

export interface Alert {
  id: string;
  title: string;
  message: string;
  type: 'info' | 'warning' | 'success' | 'error';
  link?: string;
}

const ACTIVE = new Set(['applied', 'assessment', 'oa-cleared', 'interview', 'hr']);

/** Alerts are computed from the user's own data every render; nothing is stored or faked. */
export function deriveAlerts(state: AppState): Alert[] {
  const alerts: Alert[] = [];

  for (const e of state.calendarEvents) {
    if (e.completed) continue;
    const d = daysUntil(e.date);
    if (d >= 0 && d <= 3) {
      alerts.push({
        id: `cal-${e.id}`,
        title: d === 0 ? `Today: ${e.title}` : d === 1 ? `Tomorrow: ${e.title}` : `In ${d} days: ${e.title}`,
        message: [e.company, e.time].filter(Boolean).join(' · ') || 'On your calendar',
        type: e.type === 'interview' || e.type === 'oa' ? 'warning' : 'info',
        link: '/calendar',
      });
    }
  }

  for (const a of state.applications) {
    if (a.deadline && a.status === 'saved') {
      const d = daysUntil(a.deadline);
      if (d >= 0 && d <= 5) {
        alerts.push({
          id: `deadline-${a.id}`,
          title: `${a.company} closes ${d === 0 ? 'today' : `in ${d} day${d === 1 ? '' : 's'}`}`,
          message: `${a.role} is still in your shortlist`,
          type: 'warning',
          link: '/applications',
        });
      }
    }
    if (ACTIVE.has(a.status) && daysAgo(a.updatedAt) >= state.ghostedThreshold) {
      alerts.push({
        id: `stale-${a.id}`,
        title: `No update from ${a.company} in ${daysAgo(a.updatedAt)} days`,
        message: 'Consider sending a follow-up',
        type: 'info',
        link: '/insights',
      });
    }
  }

  return alerts.slice(0, 20);
}
