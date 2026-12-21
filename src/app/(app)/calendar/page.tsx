'use client';

import React, { useState, useMemo } from 'react';
import { useApp } from '@/lib/context';
import { SectionHeader, Modal } from '@/components/ui';
import { cn, todayISO } from '@/lib/utils';
import {
  Calendar as CalendarIcon, Clock, Plus, CheckCircle2, Circle, Trash2,
  ChevronLeft, ChevronRight, Briefcase, Download, Bell
} from 'lucide-react';
import type { CalendarEvent } from '@/lib/types';

type EventType = 'all' | 'interview' | 'oa' | 'deadline' | 'follow-up' | 'task';

const EVENT_TYPE_CONFIG: Record<string, { label: string; color: string; bg: string; border: string }> = {
  interview: { label: 'Interview', color: 'text-purple-400', bg: 'bg-purple-500/10', border: 'border-purple-500/30' },
  oa: { label: 'Online Assessment', color: 'text-cyan-400', bg: 'bg-cyan-500/10', border: 'border-cyan-500/30' },
  deadline: { label: 'Application Deadline', color: 'text-amber-400', bg: 'bg-amber-500/10', border: 'border-amber-500/30' },
  'follow-up': { label: 'Follow Up', color: 'text-blue-400', bg: 'bg-blue-500/10', border: 'border-blue-500/30' },
  task: { label: 'Prep Task', color: 'text-emerald-400', bg: 'bg-emerald-500/10', border: 'border-emerald-500/30' },
  other: { label: 'Other', color: 'text-slate-400', bg: 'bg-slate-500/10', border: 'border-slate-500/30' },
};

export default function CalendarPage() {
  const { state, addCalendarEvent, updateCalendarEvent, deleteCalendarEvent } = useApp();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [selectedDate, setSelectedDate] = useState<string>(todayISO());
  const [filterType, setFilterType] = useState<EventType>('all');
  const [addModalOpen, setAddModalOpen] = useState(false);

  // Form state
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(selectedDate);
  const [time, setTime] = useState('10:00');
  const [type, setType] = useState<CalendarEvent['type']>('interview');
  const [company, setCompany] = useState('');
  const [description, setDescription] = useState('');

  // Combine calendar events + application events
  const allEvents = useMemo(() => {
    const list: CalendarEvent[] = [...state.calendarEvents];
    
    // Also include application deadlines if not already present
    state.applications.forEach(app => {
      if (app.deadline) {
        const deadlineDate = app.deadline.split('T')[0];
        const exists = list.some(e => e.applicationId === app.id && e.type === 'deadline');
        if (!exists) {
          list.push({
            id: `app-deadline-${app.id}`,
            title: `${app.company} Deadline: ${app.role}`,
            date: deadlineDate,
            type: 'deadline',
            company: app.company,
            applicationId: app.id,
            completed: app.status !== 'saved',
            description: `Application deadline for ${app.role} at ${app.company}`,
          });
        }
      }
    });

    return list.sort((a, b) => a.date.localeCompare(b.date));
  }, [state.calendarEvents, state.applications]);

  const filteredEvents = useMemo(() => {
    return allEvents.filter(e => {
      if (filterType !== 'all' && e.type !== filterType) return false;
      return true;
    });
  }, [allEvents, filterType]);

  const selectedDateEvents = useMemo(() => {
    return filteredEvents.filter(e => e.date === selectedDate);
  }, [filteredEvents, selectedDate]);

  // Calendar month generation
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();

  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayIndex = new Date(year, month, 1).getDay(); // 0 is Sunday

  const prevMonth = () => {
    setCurrentDate(new Date(year, month - 1, 1));
  };

  const nextMonth = () => {
    setCurrentDate(new Date(year, month + 1, 1));
  };

  const goToToday = () => {
    const today = new Date();
    setCurrentDate(today);
    setSelectedDate(todayISO());
  };

  const monthName = currentDate.toLocaleString('default', { month: 'long' });

  const handleCreateEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title || !date) return;

    addCalendarEvent({
      title,
      date,
      time,
      type,
      company: company || undefined,
      description: description || undefined,
      completed: false,
    });

    setAddModalOpen(false);
    setTitle('');
    setCompany('');
    setDescription('');
  };

  const exportIcal = () => {
    const esc = (v: string) => v.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    const stamp = new Date().toISOString().replace(/[-:]/g, '').split('.')[0] + 'Z';
    const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Offerline//Placement Calendar//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Offerline'];

    allEvents.forEach(evt => {
      const d = evt.date.slice(0, 10).replace(/-/g, '');
      lines.push('BEGIN:VEVENT', `UID:${evt.id}@offerline`, `DTSTAMP:${stamp}`);
      if (evt.time && /^\d{2}:\d{2}$/.test(evt.time)) {
        const [h, m] = evt.time.split(':').map(Number);
        const endH = String(Math.min(23, h + 1)).padStart(2, '0');
        lines.push(`DTSTART:${d}T${evt.time.replace(':', '')}00`, `DTEND:${d}T${endH}${String(m).padStart(2, '0')}00`);
      } else {
        lines.push(`DTSTART;VALUE=DATE:${d}`);
      }
      lines.push(`SUMMARY:${esc(evt.title)}`);
      if (evt.description) lines.push(`DESCRIPTION:${esc(evt.description)}`);
      if (evt.type === 'interview' || evt.type === 'oa') lines.push('BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', `DESCRIPTION:${esc(evt.title)}`, 'END:VALARM');
      lines.push('END:VEVENT');
    });
    lines.push('END:VCALENDAR');

    const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'offerline-calendar.ics';
    link.click();
    URL.revokeObjectURL(url);
  };

  // Metrics
  const interviewsCount = allEvents.filter(e => e.type === 'interview').length;
  const oaCount = allEvents.filter(e => e.type === 'oa').length;
  const pendingTasks = allEvents.filter(e => !e.completed).length;

  return (
    <div className="space-y-6 animate-fade-in">
      <SectionHeader
        title="Calendar"
        subtitle="Interviews, assessments, deadlines and prep tasks. Export to Google or Apple Calendar."
        action={
          <div className="flex items-center gap-3">
            <button
              onClick={exportIcal}
              className="btn-secondary text-xs flex items-center gap-2"
              title="Download iCal file for Google Calendar / Apple Calendar"
            >
              <Download size={16} />
              Export .ics
            </button>
            <button
              onClick={() => {
                setDate(selectedDate);
                setAddModalOpen(true);
              }}
              className="btn-primary text-xs flex items-center gap-2"
            >
              <Plus size={16} />
              Add Event
            </button>
          </div>
        }
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-purple-400 uppercase tracking-wider">Interviews</span>
            <span className="p-2 rounded-lg bg-purple-500/10 text-purple-400">
              <Briefcase size={16} />
            </span>
          </div>
          <div className="text-2xl font-bold text-[#050505] mt-2">{interviewsCount}</div>
          <div className="text-xs text-slate-400 mt-1">Interview rounds on your calendar</div>
        </div>

        <div className="panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-cyan-400 uppercase tracking-wider">Assessments (OA)</span>
            <span className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400">
              <CalendarIcon size={16} />
            </span>
          </div>
          <div className="text-2xl font-bold text-[#050505] mt-2">{oaCount}</div>
          <div className="text-xs text-slate-400 mt-1">Online tests & coding challenges</div>
        </div>

        <div className="panel p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider">Open items</span>
            <span className="p-2 rounded-lg bg-amber-500/10 text-amber-400">
              <Bell size={16} />
            </span>
          </div>
          <div className="text-2xl font-bold text-[#050505] mt-2">{pendingTasks}</div>
          <div className="text-xs text-slate-400 mt-1">Pending actions and deadlines</div>
        </div>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 panel">
        <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
          {(['all', 'interview', 'oa', 'deadline', 'task', 'follow-up'] as EventType[]).map(t => (
            <button
              key={t}
              onClick={() => setFilterType(t)}
              className={cn(
                'px-3 py-1.5 rounded-lg font-medium transition-colors capitalize whitespace-nowrap',
                filterType === t
                  ? 'bg-violet-600 text-[#ECE6DC]'
                  : 'text-slate-400 hover:text-[#050505] hover:bg-black/5'
              )}
            >
              {t === 'all' ? 'All Events' : t === 'oa' ? 'OA Tests' : t}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={goToToday}
            className="px-3 py-1.5 text-xs text-slate-300 hover:text-[#050505] bg-black/5 rounded-lg border border-black/10"
          >
            Today
          </button>
          <div className="flex items-center gap-1">
            <button
              onClick={prevMonth}
              className="p-1.5 text-slate-400 hover:text-[#050505] hover:bg-black/5 rounded-lg"
              title="Previous Month"
            >
              <ChevronLeft size={16} />
            </button>
            <span className="text-xs font-semibold text-[#050505] px-2 min-w-[110px] text-center">
              {monthName} {year}
            </span>
            <button
              onClick={nextMonth}
              className="p-1.5 text-slate-400 hover:text-[#050505] hover:bg-black/5 rounded-lg"
              title="Next Month"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Calendar Grid + Side Schedule View */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Month Grid */}
        <div className="lg:col-span-2 panel p-5 space-y-4">
          <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-slate-500 py-1">
            <span>Sun</span>
            <span>Mon</span>
            <span>Tue</span>
            <span>Wed</span>
            <span>Thu</span>
            <span>Fri</span>
            <span>Sat</span>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {/* Empty slots for month start offset */}
            {Array.from({ length: firstDayIndex }).map((_, i) => (
              <div key={`empty-${i}`} className="min-h-[80px] p-1 rounded-xl bg-black/[0.01] opacity-20" />
            ))}

            {/* Days in Month */}
            {Array.from({ length: daysInMonth }).map((_, i) => {
              const dayNum = i + 1;
              const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
              const dayEvents = filteredEvents.filter(e => e.date === dateStr);
              const isSelected = selectedDate === dateStr;
              const isToday = todayISO() === dateStr;

              return (
                <div
                  key={dateStr}
                  onClick={() => setSelectedDate(dateStr)}
                  className={cn(
                    'min-h-[85px] p-2 rounded-lg border transition-all cursor-pointer flex flex-col justify-between text-left group',
                    isSelected
                      ? 'border-[#050505] bg-[#050505]/10'
                      : 'border-black/5 bg-black/[0.02] hover:border-black/20 hover:bg-black/[0.04]',
                    isToday && !isSelected && 'border-[#A89C88]'
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={cn(
                        'text-xs font-semibold rounded-full w-6 h-6 flex items-center justify-center',
                        isToday
                          ? 'bg-[#050505] text-[#ECE6DC] font-bold'
                          : isSelected
                          ? 'bg-violet-600 text-[#ECE6DC]'
                          : 'text-slate-300'
                      )}
                    >
                      {dayNum}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-black/10 text-slate-300 font-mono">
                        {dayEvents.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 mt-1 overflow-hidden">
                    {dayEvents.slice(0, 2).map(evt => {
                      const cfg = EVENT_TYPE_CONFIG[evt.type] || EVENT_TYPE_CONFIG.other;
                      return (
                        <div
                          key={evt.id}
                          className={cn(
                            'text-[10px] px-1.5 py-0.5 rounded truncate font-medium border',
                            cfg.bg,
                            cfg.color,
                            cfg.border
                          )}
                          title={evt.title}
                        >
                          {evt.title}
                        </div>
                      );
                    })}
                    {dayEvents.length > 2 && (
                      <div className="text-[9px] text-slate-500 font-medium pl-1">
                        +{dayEvents.length - 2} more
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Day Agenda */}
        <div className="panel p-5 flex flex-col h-full">
          <div className="flex items-center justify-between pb-3 border-b border-black/5">
            <div>
              <h3 className="text-sm font-semibold text-[#050505]">
                {new Date(selectedDate + 'T00:00:00').toLocaleDateString('default', {
                  weekday: 'short',
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric',
                })}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {selectedDateEvents.length} {selectedDateEvents.length === 1 ? 'event' : 'events'} scheduled
              </p>
            </div>
            <button
              onClick={() => {
                setDate(selectedDate);
                setAddModalOpen(true);
              }}
              className="p-1.5 text-violet-400 hover:text-[#050505] hover:bg-violet-600/20 rounded-lg transition-colors"
              title="Add event for this day"
            >
              <Plus size={16} />
            </button>
          </div>

          <div className="flex-1 mt-4 space-y-3 overflow-y-auto max-h-[500px] pr-1">
            {selectedDateEvents.length === 0 ? (
              <div className="text-center py-12 text-slate-500">
                <CalendarIcon size={32} className="mx-auto mb-2 opacity-30" />
                <p className="text-sm font-medium">No events for this date</p>
                <p className="text-xs text-slate-600 mt-1">Click &quot;Add Event&quot; to schedule interview rounds or prep tasks.</p>
              </div>
            ) : (
              selectedDateEvents.map(evt => {
                const cfg = EVENT_TYPE_CONFIG[evt.type] || EVENT_TYPE_CONFIG.other;
                const isCustomEvent = !evt.id.startsWith('app-deadline-');

                return (
                  <div
                    key={evt.id}
                    className={cn(
                      'p-3 rounded-xl border transition-all',
                      evt.completed ? 'opacity-50 bg-black/[0.01]' : 'bg-black/[0.03]',
                      cfg.border
                    )}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5">
                        {isCustomEvent && (
                          <button
                            onClick={() => updateCalendarEvent(evt.id, { completed: !evt.completed })}
                            className="mt-0.5 text-slate-400 hover:text-violet-400 transition-colors"
                          >
                            {evt.completed ? (
                              <CheckCircle2 size={16} className="text-green-400" />
                            ) : (
                              <Circle size={16} />
                            )}
                          </button>
                        )}
                        <div>
                          <p className={cn('text-sm font-semibold text-[#050505]', evt.completed && 'line-through text-slate-400')}>
                            {evt.title}
                          </p>
                          {evt.company && (
                            <span className="text-xs text-violet-300 font-medium">{evt.company}</span>
                          )}
                        </div>
                      </div>

                      {isCustomEvent && (
                        <button
                          onClick={() => deleteCalendarEvent(evt.id)}
                          className="text-slate-500 hover:text-red-400 p-1 transition-colors"
                          title="Delete event"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>

                    {evt.time && (
                      <div className="flex items-center gap-1.5 text-xs text-slate-400 mt-2">
                        <Clock size={14} />
                        <span>{evt.time}</span>
                      </div>
                    )}

                    {evt.description && (
                      <p className="text-xs text-slate-400 mt-2 bg-black/5 p-2 rounded-lg">
                        {evt.description}
                      </p>
                    )}

                    <div className="mt-3 flex items-center justify-between">
                      <span className={cn('text-[10px] px-2 py-0.5 rounded-full font-medium border', cfg.bg, cfg.color, cfg.border)}>
                        {cfg.label}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Add Event Modal */}
      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title="Schedule Calendar Event"
        size="md"
      >
        <form onSubmit={handleCreateEvent} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">Event Title *</label>
            <input
              type="text"
              required
              placeholder="e.g. Amazon Round 2 Technical Interview"
              value={title}
              onChange={e => setTitle(e.target.value)}
              className="w-full input"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Date *</label>
              <input
                type="date"
                required
                value={date}
                onChange={e => setDate(e.target.value)}
                className="w-full input"
              />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Time</label>
              <input
                type="time"
                value={time}
                onChange={e => setTime(e.target.value)}
                className="w-full input"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Event Type</label>
              <select
                value={type}
                onChange={e => setType(e.target.value as CalendarEvent['type'])}
                className="w-full input"
              >
                <option value="interview">Interview</option>
                <option value="oa">Online Assessment</option>
                <option value="deadline">Deadline</option>
                <option value="follow-up">Follow-up</option>
                <option value="task">Prep Task</option>
                <option value="other">Other</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1">Company (Optional)</label>
              <input
                type="text"
                placeholder="e.g. Google, Microsoft"
                value={company}
                onChange={e => setCompany(e.target.value)}
                className="w-full input"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-semibold text-slate-300 block mb-1">Notes / Description</label>
            <textarea
              rows={3}
              placeholder="e.g. Topics: Binary Trees, System Design. Interviewer: Senior SDE 2"
              value={description}
              onChange={e => setDescription(e.target.value)}
              className="w-full input"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-black/5">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="px-4 py-2 rounded-xl text-xs text-slate-400 hover:text-[#050505] bg-black/5"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn-primary text-xs px-5 py-2"
            >
              Save Event
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
