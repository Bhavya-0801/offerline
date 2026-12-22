'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ArrowLeft, Loader2, ShieldCheck } from 'lucide-react';
import { getSupabase } from '@/lib/supabase/client';
import { useOrg } from '@/lib/org-context';
import {
  MIN_DESCRIPTION, addDays, dbErrorMessage, draftFromPosting, emptyDraft, todayIST, validatePosting,
  type OrgPosting, type PostingDraft, type PostingErrors,
} from '@/lib/org';
import { toast } from '@/components/ui';

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return <p id={id} className="text-xs text-red-400 mt-1.5">{message}</p>;
}

function PostingForm() {
  const params = useSearchParams();
  const router = useRouter();
  const editId = params.get('id');
  const { org } = useOrg();
  const [draft, setDraft] = useState<PostingDraft>(() => emptyDraft());
  const [errors, setErrors] = useState<PostingErrors>({});
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(Boolean(editId));
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState<'open' | 'closed'>('open');

  useEffect(() => {
    if (!editId) return;
    let alive = true;
    getSupabase().from('org_postings').select('*').eq('id', editId).maybeSingle().then(({ data }) => {
      if (!alive) return;
      if (data) {
        setDraft(draftFromPosting(data as OrgPosting));
        setStatus((data as OrgPosting).status);
      } else setFormError('That posting was not found.');
      setLoading(false);
    });
    return () => { alive = false; };
  }, [editId]);

  const set = <K extends keyof PostingDraft>(key: K, value: PostingDraft[K]) => {
    setDraft((d) => ({ ...d, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!org) return;
    const { errors: errs, row } = validatePosting(draft);
    setErrors(errs);
    if (!row) {
      setFormError('Fix the highlighted fields.');
      const first = document.querySelector<HTMLElement>('[aria-invalid="true"]');
      first?.focus();
      return;
    }
    setSaving(true);
    setFormError('');
    const sb = getSupabase();
    const res = editId
      ? await sb.from('org_postings').update(row).eq('id', editId)
      : await sb.from('org_postings').insert({ ...row, org_id: org.id, status: 'open' });
    setSaving(false);
    if (res.error) return setFormError(dbErrorMessage(res.error.message));
    toast(editId ? 'Posting updated' : 'Posting published. It will be on the job board in a few seconds.');
    router.push('/org');
  };

  if (loading) return <p className="text-sm text-slate-500 flex items-center gap-2" role="status"><Loader2 size={16} className="animate-spin" /> Loading posting…</p>;

  const isIntern = draft.employment_type === 'internship';
  const today = todayIST();
  const descLen = draft.description.trim().length;
  const inv = (k: keyof PostingDraft) => (errors[k] ? { 'aria-invalid': true as const, 'aria-describedby': `err-${k}` } : {});

  return (
    <div className="max-w-3xl">
      <Link href="/org" className="text-sm text-slate-400 hover:text-[#050505] inline-flex items-center gap-1"><ArrowLeft size={16} /> Postings</Link>
      <h1 className="text-2xl font-semibold text-[#050505] tracking-tight mt-3">{editId ? 'Edit posting' : 'New posting'}</h1>
      <p className="text-sm text-slate-400 mt-1">
        {editId && status === 'closed' ? 'This posting is closed. Saving keeps it closed; reopen it from Postings.' : 'Goes live on the Offerline job board for students in India as soon as you publish.'}
      </p>

      <form onSubmit={submit} noValidate className="mt-6 space-y-6">
        {formError && <p role="alert" className="text-sm text-red-400 bg-[#FBEAE8] border border-red-500/25 rounded-md px-3 py-2">{formError}</p>}

        <section className="panel p-6 space-y-4" aria-labelledby="sec-role">
          <h2 id="sec-role" className="text-sm font-semibold text-[#050505]">Role</h2>
          <div>
            <label className="input-label" htmlFor="p-title">Job title</label>
            <input id="p-title" className="input" value={draft.title} onChange={(e) => set('title', e.target.value)} maxLength={140} placeholder="e.g. Backend Developer Intern" {...inv('title')} />
            <FieldError id="err-title" message={errors.title} />
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="input-label" htmlFor="p-type">Type</label>
              <select id="p-type" className="input" value={draft.employment_type} onChange={(e) => {
                const v = e.target.value as PostingDraft['employment_type'];
                setDraft((d) => ({ ...d, employment_type: v, level: v === 'internship' ? 'intern' : d.level === 'intern' ? 'entry' : d.level }));
              }}>
                <option value="internship">Internship</option>
                <option value="full_time">Full-time job</option>
                <option value="part_time">Part-time</option>
                <option value="contract">Contract</option>
              </select>
            </div>
            <div>
              <label className="input-label" htmlFor="p-level">Experience</label>
              <select id="p-level" className="input" value={isIntern ? 'intern' : draft.level} disabled={isIntern} onChange={(e) => set('level', e.target.value as PostingDraft['level'])}>
                {isIntern && <option value="intern">Student / intern</option>}
                <option value="entry">Fresher (0–1 yr)</option>
                <option value="mid">1–3 years</option>
                <option value="senior">3+ years</option>
              </select>
            </div>
            <div>
              <label className="input-label" htmlFor="p-openings">Openings</label>
              <input id="p-openings" type="number" min={1} max={1000} className="input" value={draft.openings} onChange={(e) => set('openings', e.target.value)} {...inv('openings')} />
              <FieldError id="err-openings" message={errors.openings} />
            </div>
          </div>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="input-label" htmlFor="p-mode">Work mode</label>
              <select id="p-mode" className="input" value={draft.work_mode} onChange={(e) => set('work_mode', e.target.value as PostingDraft['work_mode'])}>
                <option value="onsite">On-site</option>
                <option value="hybrid">Hybrid</option>
                <option value="remote">Remote</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="input-label" htmlFor="p-location">{draft.work_mode === 'remote' ? 'Location (optional)' : 'Location'}</label>
              <input id="p-location" className="input" value={draft.location} onChange={(e) => set('location', e.target.value)} placeholder="e.g. Pune, Maharashtra" maxLength={160} {...inv('location')} />
              <FieldError id="err-location" message={errors.location} />
            </div>
          </div>
        </section>

        <section className="panel p-6 space-y-4" aria-labelledby="sec-pay">
          <h2 id="sec-pay" className="text-sm font-semibold text-[#050505]">{isIntern ? 'Stipend' : 'Salary'}</h2>
          <label className="flex items-center gap-2 text-sm text-slate-300">
            <input type="checkbox" className="accent-[#050505] w-4 h-4" checked={draft.unpaid} onChange={(e) => set('unpaid', e.target.checked)} />
            This role is unpaid
          </label>
          {!draft.unpaid && (
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="input-label" htmlFor="p-min">Minimum (₹)</label>
                <input id="p-min" type="number" min={0} inputMode="numeric" className="input" value={draft.salary_min} onChange={(e) => set('salary_min', e.target.value)} placeholder={isIntern ? '10000' : '400000'} {...inv('salary_min')} />
              </div>
              <div>
                <label className="input-label" htmlFor="p-max">Maximum (₹)</label>
                <input id="p-max" type="number" min={0} inputMode="numeric" className="input" value={draft.salary_max} onChange={(e) => set('salary_max', e.target.value)} placeholder={isIntern ? '20000' : '600000'} {...inv('salary_max')} />
              </div>
              <div>
                <label className="input-label" htmlFor="p-period">Per</label>
                <select id="p-period" className="input" value={draft.salary_period} onChange={(e) => set('salary_period', e.target.value as 'month' | 'year')}>
                  <option value="month">Month</option>
                  <option value="year">Year (CTC)</option>
                </select>
              </div>
              <div className="sm:col-span-3">
                <FieldError id="err-salary_min" message={errors.salary_min} />
                <FieldError id="err-salary_max" message={errors.salary_max} />
              </div>
            </div>
          )}
        </section>

        <section className="panel p-6 space-y-4" aria-labelledby="sec-details">
          <h2 id="sec-details" className="text-sm font-semibold text-[#050505]">Details</h2>
          <div>
            <label className="input-label" htmlFor="p-desc">Description</label>
            <textarea id="p-desc" className="input min-h-[200px]" value={draft.description} onChange={(e) => set('description', e.target.value)} maxLength={6000}
              placeholder="What they'll work on, the skills you need, hours and duration, how selection works, and what they get (certificate, PPO, mentorship)." {...inv('description')} />
            <p className={descLen < MIN_DESCRIPTION ? 'text-xs text-slate-500 mt-1' : 'text-xs text-[#17603C] mt-1'}>{descLen}/{MIN_DESCRIPTION} minimum · 6000 max</p>
            <FieldError id="err-description" message={errors.description} />
          </div>
          <div>
            <label className="input-label" htmlFor="p-skills">Skills (comma separated)</label>
            <input id="p-skills" className="input" value={draft.skills} onChange={(e) => set('skills', e.target.value)} placeholder="Node.js, PostgreSQL, Git" />
            <p className="text-xs text-slate-500 mt-1">Students see how many of these they have, so list the ones that matter.</p>
          </div>
          <div>
            <label className="input-label" htmlFor="p-elig">Who can apply (optional, comma separated)</label>
            <input id="p-elig" className="input" value={draft.eligibility} onChange={(e) => set('eligibility', e.target.value)} placeholder="B.Tech CSE/IT, 2026 and 2027 batch" />
          </div>
          <div className="flex gap-3 text-xs text-slate-400 bg-[#E5DED2] rounded-lg p-3">
            <ShieldCheck size={16} className="flex-shrink-0 mt-0.5 text-[#17603C]" aria-hidden />
            <p>Every posting gets the same trust check students see. Asking for fees or deposits, contact only on WhatsApp or Telegram, or ID documents up front will flag or hide your listing.</p>
          </div>
        </section>

        <section className="panel p-6 space-y-4" aria-labelledby="sec-apply">
          <h2 id="sec-apply" className="text-sm font-semibold text-[#050505]">Applications</h2>
          <fieldset className="space-y-2">
            <legend className="sr-only">How students apply</legend>
            <label className="flex items-start gap-2.5 text-sm text-slate-300">
              <input type="radio" name="apply" className="mt-1 accent-[#050505]" checked={draft.apply_mode === 'offerline'} onChange={() => set('apply_mode', 'offerline')} />
              <span><strong className="text-[#050505]">Receive applications on Offerline.</strong> Students apply with their profile and resume link; you shortlist them here.</span>
            </label>
            <label className="flex items-start gap-2.5 text-sm text-slate-300">
              <input type="radio" name="apply" className="mt-1 accent-[#050505]" checked={draft.apply_mode === 'external'} onChange={() => set('apply_mode', 'external')} />
              <span><strong className="text-[#050505]">Send students to my own application page.</strong></span>
            </label>
          </fieldset>
          {draft.apply_mode === 'external' && (
            <div>
              <label className="input-label" htmlFor="p-url">Application link</label>
              <input id="p-url" className="input" type="url" value={draft.apply_url} onChange={(e) => set('apply_url', e.target.value)} placeholder="https://acme.com/careers/backend-intern" {...inv('apply_url')} />
              <FieldError id="err-apply_url" message={errors.apply_url} />
            </div>
          )}
          <div className="max-w-xs">
            <label className="input-label" htmlFor="p-deadline">Apply by</label>
            <input id="p-deadline" type="date" className="input" min={today} max={addDays(today, 120)} value={draft.deadline} onChange={(e) => set('deadline', e.target.value)} {...inv('deadline')} />
            <FieldError id="err-deadline" message={errors.deadline} />
          </div>
        </section>

        <div className="flex gap-2">
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving && <Loader2 size={16} className="animate-spin" />} {editId ? 'Save changes' : 'Publish posting'}
          </button>
          <Link href="/org" className="btn-secondary">Cancel</Link>
        </div>
      </form>
    </div>
  );
}

export default function PostPage() {
  return <Suspense fallback={null}><PostingForm /></Suspense>;
}
