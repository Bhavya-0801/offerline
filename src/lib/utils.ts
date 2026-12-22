import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function formatDateShort(dateStr: string): string {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function daysAgo(dateStr: string): number {
  const date = new Date(dateStr);
  const now = new Date();
  return Math.floor((now.getTime() - date.getTime()) / (1000 * 60 * 60 * 24));
}

export function daysUntil(dateStr: string): number {
  const date = new Date(dateStr);
  const now = new Date();
  return Math.ceil((date.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
}

export function getStatusColor(status: string): string {
  const colors: Record<string, string> = {
    saved: 'text-slate-400 bg-slate-400/10 border-slate-400/20',
    applied: 'text-blue-400 bg-blue-400/10 border-blue-400/20',
    assessment: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20',
    'oa-cleared': 'text-cyan-400 bg-cyan-400/10 border-cyan-400/20',
    interview: 'text-purple-400 bg-purple-400/10 border-purple-400/20',
    hr: 'text-pink-400 bg-pink-400/10 border-pink-400/20',
    offer: 'text-green-400 bg-green-400/10 border-green-400/20',
    rejected: 'text-red-400 bg-red-400/10 border-red-400/20',
    ghosted: 'text-gray-400 bg-gray-400/10 border-gray-400/20',
  };
  return colors[status] || 'text-slate-400 bg-slate-400/10 border-slate-400/20';
}

export function getStatusLabel(status: string): string {
  const labels: Record<string, string> = {
    saved: 'Saved',
    applied: 'Applied',
    assessment: 'Assessment',
    'oa-cleared': 'OA Cleared',
    interview: 'Interview',
    hr: 'HR Round',
    offer: 'Offer',
    rejected: 'Rejected',
    ghosted: 'No response',
  };
  return labels[status] || status;
}

export function getPriorityColor(priority: string): string {
  const colors: Record<string, string> = {
    high: 'text-red-400',
    medium: 'text-yellow-400',
    low: 'text-slate-400',
  };
  return colors[priority] || 'text-slate-400';
}

export function getSourceLabel(source: string): string {
  const labels: Record<string, string> = {
    linkedin: 'LinkedIn',
    'company-career': 'Company Career',
    referral: 'Referral',
    internshala: 'Internshala',
    unstop: 'Unstop',
    offerline: 'Offerline',
    naukri: 'Naukri',
    indeed: 'Indeed',
    campus: 'Campus',
    other: 'Other',
  };
  return labels[source] || source;
}

export function generateId(): string {
  return Math.random().toString(36).substring(2) + Date.now().toString(36);
}

export function getInitials(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean).map(w => w[0]).join('').toUpperCase().slice(0, 2) || '?';
}

export function scoreColor(score: number): string {
  if (score >= 75) return 'text-green-400';
  if (score >= 50) return 'text-yellow-400';
  return 'text-red-400';
}

export function scoreBg(score: number): string {
  if (score >= 75) return 'bg-green-500';
  if (score >= 50) return 'bg-yellow-500';
  return 'bg-red-500';
}

// Muted tints that keep ink (#050505) text above 7:1 contrast
const COMPANY_PALETTE = ['#D8C7AE', '#C6D1BF', '#C9D3DB', '#DCCFC0', '#D4C9D8', '#E0D3A8', '#CBD8D2', '#DDC3B8'];

/** Stable colour for a company name (used for its initials avatar). */
export function companyColor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return COMPANY_PALETTE[h % COMPANY_PALETTE.length];
}

export function todayISO(): string {
  const d = new Date();
  const off = d.getTimezoneOffset();
  return new Date(d.getTime() - off * 60000).toISOString().slice(0, 10);
}
