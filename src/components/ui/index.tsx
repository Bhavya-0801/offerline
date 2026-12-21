'use client';

import React, { useEffect, useRef, useState } from 'react';
import { cn, scoreColor } from '@/lib/utils';
import { Info, CheckCircle2, AlertTriangle, Lightbulb } from 'lucide-react';

interface AnimatedNumberProps {
  value: number;
  duration?: number;
  className?: string;
  suffix?: string;
  prefix?: string;
}

export function AnimatedNumber({ value, duration = 1000, className, suffix = '', prefix = '', style }: AnimatedNumberProps & { style?: React.CSSProperties }) {
  const [displayed, setDisplayed] = useState(0);
  const frameRef = useRef<number | null>(null);

  useEffect(() => {
    const start = performance.now();
    const animate = (now: number) => {
      const elapsed = now - start;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplayed(Math.round(eased * value));
      if (progress < 1) {
        frameRef.current = requestAnimationFrame(animate);
      }
    };
    frameRef.current = requestAnimationFrame(animate);
    return () => { if (frameRef.current) cancelAnimationFrame(frameRef.current); };
  }, [value, duration]);

  return (
    <span className={className} style={style}>
      {prefix}{displayed}{suffix}
    </span>
  );
}

interface ProgressRingProps {
  value: number;
  size?: number;
  strokeWidth?: number;
  className?: string;
  label?: string;
  animate?: boolean;
}

export function ProgressRing({ value, size = 120, strokeWidth = 8, className, label, animate = true }: ProgressRingProps) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const [current, setCurrent] = useState(animate ? 0 : value);

  useEffect(() => {
    if (!animate) return;
    const timeout = setTimeout(() => setCurrent(value), 100);
    return () => clearTimeout(timeout);
  }, [value, animate]);

  const offset = circumference - (current / 100) * circumference;

  return (
    <div className={cn('relative inline-flex items-center justify-center', className)}>
      <svg width={size} height={size} className="-rotate-90" role="img" aria-label={`${value}%${label ? ` ${label}` : ''}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke="#DCD3C4"
          strokeWidth={strokeWidth}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          stroke={value >= 75 ? '#1F7A4D' : value >= 50 ? '#B87A0A' : value > 0 ? '#B42318' : '#D6CDBE'}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 1.2s ease' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <AnimatedNumber
          value={value}
          suffix="%"
          className={cn('font-bold leading-none tabular-nums', scoreColor(value))}
          style={{ fontSize: Math.max(11, Math.round((size - strokeWidth * 2) * 0.27)) }}
          duration={1200}
        />
        {label && size >= 96 && <span className="text-xs text-slate-400 mt-1">{label}</span>}
      </div>
    </div>
  );
}

interface ScoreBarProps {
  label: string;
  value: number;
  className?: string;
  animate?: boolean;
}

export function ScoreBar({ label, value, className, animate = true }: ScoreBarProps) {
  const [width, setWidth] = useState(animate ? 0 : value);

  useEffect(() => {
    if (!animate) return;
    const t = setTimeout(() => setWidth(value), 100);
    return () => clearTimeout(t);
  }, [value, animate]);

  return (
    <div className={cn('space-y-1.5', className)}>
      <div className="flex items-center justify-between">
        <span className="text-sm text-slate-300">{label}</span>
        <span className={cn('text-sm font-semibold', scoreColor(value))}>{value}</span>
      </div>
      <div className="progress-bar">
        <div
          className="progress-fill"
          style={{ width: `${width}%`, transition: 'width 1s ease' }}
        />
      </div>
    </div>
  );
}

interface StatCardProps {
  label: string;
  value: number | string;
  icon: React.ReactNode;
  trend?: string;
  trendUp?: boolean;
  accent?: string;
  animate?: boolean;
}

export function StatCard({ label, value, icon, trend, trendUp, accent = 'violet', animate = true }: StatCardProps) {
  const accentColors: Record<string, string> = {
    violet: 'bg-violet-500/10 text-violet-400',
    cyan: 'bg-cyan-500/10 text-cyan-400',
    green: 'bg-green-500/10 text-green-400',
    amber: 'bg-amber-500/10 text-amber-400',
  };

  return (
    <div className="stat-card animate-slide-up">
      <div className="flex items-start justify-between mb-3">
        <div className={cn('p-2 rounded-lg', accentColors[accent] || accentColors.violet)}>{icon}</div>
        {trend && (
          <span className={cn('text-xs font-medium', trendUp ? 'text-green-400' : 'text-red-400')}>
            {trend}
          </span>
        )}
      </div>
      <div className="text-2xl font-semibold text-[#050505] mb-1 tabular-nums">
        {typeof value === 'number' && animate
          ? <AnimatedNumber value={value} />
          : value}
      </div>
      <p className="text-sm text-slate-400">{label}</p>
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      {icon && <div className="mb-4 text-slate-500">{icon}</div>}
      <h3 className="text-lg font-semibold text-slate-300 mb-2">{title}</h3>
      {description && <p className="text-sm text-slate-500 max-w-sm mb-6">{description}</p>}
      {action}
    </div>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const configs: Record<string, { label: string; className: string }> = {
    saved: { label: 'Saved', className: 'text-slate-400 bg-slate-400/10 border-slate-400/20' },
    applied: { label: 'Applied', className: 'text-blue-400 bg-blue-400/10 border-blue-400/20' },
    assessment: { label: 'Assessment', className: 'text-yellow-400 bg-yellow-400/10 border-yellow-400/20' },
    'oa-cleared': { label: 'OA Cleared', className: 'text-cyan-400 bg-cyan-400/10 border-cyan-400/20' },
    interview: { label: 'Interview', className: 'text-purple-400 bg-purple-400/10 border-purple-400/20' },
    hr: { label: 'HR Round', className: 'text-pink-400 bg-pink-400/10 border-pink-400/20' },
    offer: { label: 'Offer', className: 'text-green-400 bg-green-400/10 border-green-400/20' },
    rejected: { label: 'Rejected', className: 'text-red-400 bg-red-400/10 border-red-400/20' },
    ghosted: { label: 'No response', className: 'text-gray-400 bg-gray-400/10 border-gray-400/20' },
  };

  const config = configs[status] || configs.saved;
  return (
    <span className={cn('badge', config.className)}>
      {config.label}
    </span>
  );
}

export function LoadingSpinner({ size = 24 }: { size?: number }) {
  return (
    <div
      className="border-2 border-[#050505] border-t-transparent rounded-full animate-spin" role="status" aria-label="Loading"
      style={{ width: size, height: size }}
    />
  );
}

export function SectionHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4 mb-6">
      <div>
        <h2 className="text-xl font-semibold text-[#050505] tracking-tight">{title}</h2>
        {subtitle && <p className="text-sm text-slate-400 mt-1">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function TabBar({
  tabs,
  active,
  onChange,
}: {
  tabs: { id: string; label: string; icon?: React.ReactNode }[];
  active: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1 p-1 bg-[#E5DED2] rounded-lg border border-[#D6CDBE] w-fit">
      {tabs.map(tab => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={cn(
            'flex items-center gap-2 px-3.5 py-1.5 rounded-[4px] text-sm font-medium transition-colors',
            active === tab.id
              ? 'bg-[#E2DACD] text-[#050505] border border-[#C9BFAE]'
              : 'text-slate-400 hover:text-[#050505] border border-transparent'
          )}
        >
          {tab.icon}
          {tab.label}
        </button>
      ))}
    </div>
  );
}

export function Modal({
  open,
  onClose,
  title,
  children,
  size = 'md',
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = React.useId();

  useEffect(() => {
    if (!open) return;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    // Focus the first field, or the dialog itself
    const first = panel?.querySelector<HTMLElement>('input, select, textarea, button:not([aria-label="Close"]), [href]');
    (first || panel)?.focus();

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.stopPropagation(); onClose(); return; }
      if (e.key !== 'Tab' || !panel) return;
      // Keep keyboard focus inside the dialog
      const items = Array.from(panel.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])'));
      if (items.length === 0) return;
      const firstEl = items[0];
      const lastEl = items[items.length - 1];
      if (e.shiftKey && document.activeElement === firstEl) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); firstEl.focus(); }
    };
    document.addEventListener('keydown', onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      previouslyFocused?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  const widths = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-2xl', xl: 'max-w-4xl' };

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-50 animate-fade-in" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className={cn(
          'fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full bg-[#F5F1EA] border border-[#C9BFAE] rounded-xl shadow-2xl z-50 overflow-hidden animate-pop max-w-[calc(100vw-2rem)] outline-none',
          widths[size]
        )}
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#D6CDBE]">
          <h2 id={titleId} className="text-lg font-semibold text-[#050505]">{title}</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-[#050505] p-1 rounded-md" aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>
        <div className="p-6 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </>
  );
}

/* ---------- Toasts: short, animated confirmation of what just happened ---------- */

type ToastItem = { id: number; message: string; tone: 'success' | 'error' | 'info' };
const TOAST_EVENT = 'offerline:toast';

export function toast(message: string, tone: ToastItem['tone'] = 'success') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(TOAST_EVENT, { detail: { message, tone } }));
}

export function ToastProvider() {
  const [items, setItems] = useState<ToastItem[]>([]);
  useEffect(() => {
    let n = 0;
    const onToast = (e: Event) => {
      const { message, tone } = (e as CustomEvent).detail as Omit<ToastItem, 'id'>;
      const id = ++n;
      setItems(prev => [...prev.slice(-2), { id, message, tone }]);
      setTimeout(() => setItems(prev => prev.filter(t => t.id !== id)), 3200);
    };
    window.addEventListener(TOAST_EVENT, onToast);
    return () => window.removeEventListener(TOAST_EVENT, onToast);
  }, []);
  return (
    <div className="fixed bottom-20 md:bottom-6 right-4 z-[200] flex flex-col gap-2" role="status" aria-live="polite">
      {items.map(t => (
        <div key={t.id} className={cn(
          'animate-pop px-4 py-2.5 rounded-lg text-sm shadow-lg border max-w-xs',
          t.tone === 'error' ? 'bg-[#FBEAE8] border-red-500/30 text-red-400' : t.tone === 'info' ? 'bg-[#F5F1EA] border-[#C9BFAE] text-[#050505]' : 'bg-[#050505] border-[#050505] text-[#ECE6DC]'
        )}>
          {t.message}
        </div>
      ))}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden="true" />;
}

export function InsightCard({
  title,
  description,
  type = 'info',
}: {
  title: string;
  description: string;
  type?: 'info' | 'success' | 'warning' | 'tip';
}) {
  const styles = {
    info: 'border-blue-500/20 bg-blue-500/5 text-blue-300',
    success: 'border-green-500/20 bg-green-500/5 text-green-300',
    warning: 'border-amber-500/20 bg-amber-500/5 text-amber-300',
    tip: 'border-violet-500/20 bg-violet-500/5 text-violet-300',
  };
  const Icon = { info: Info, success: CheckCircle2, warning: AlertTriangle, tip: Lightbulb }[type];

  return (
    <div className={cn('border rounded-lg p-4', styles[type])}>
      <div className="flex items-start gap-3">
        <Icon size={16} className="mt-0.5 flex-shrink-0" />
        <div>
          <p className="font-semibold text-sm mb-1">{title}</p>
          <p className="text-xs opacity-80">{description}</p>
        </div>
      </div>
    </div>
  );
}
