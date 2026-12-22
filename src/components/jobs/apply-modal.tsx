'use client';

import React, { useState } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { Modal, toast } from '@/components/ui';
import { getSupabase } from '@/lib/supabase/client';
import { dbErrorMessage, splitList } from '@/lib/org';
import type { JobListing, UserProfile } from '@/lib/types';

const httpsOrEmpty = (v: string) => !v.trim() || /^https:\/\/[^\s]+\.[^\s]+$/.test(v.trim());

/** Apply to an organisation's posting on Offerline. */
export function ApplyModal({ job, profile, onClose, onApplied }: {
  job: JobListing;
  profile: UserProfile;
  onClose: () => void;
  onApplied: () => void;
}) {
  const [name, setName] = useState(profile.name);
  const [phone, setPhone] = useState(profile.phone ?? '');
  const [college, setCollege] = useState(profile.university);
  const [degree, setDegree] = useState([profile.degree, profile.branch].filter(Boolean).join(', '));
  const [gradYear, setGradYear] = useState(profile.graduationYear ? String(profile.graduationYear) : '');
  const [skills, setSkills] = useState(profile.skills.map((s) => s.name).join(', '));
  const [resume, setResume] = useState('');
  const [links, setLinks] = useState([profile.github, profile.linkedin, profile.portfolio].filter((l): l is string => Boolean(l && l.startsWith('https://'))).join('\n'));
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (name.trim().length < 2) return setError('Enter your full name.');
    if (!httpsOrEmpty(resume)) return setError('The resume link must start with https:// (for example a Google Drive link set to “Anyone with the link”).');
    const linkList = links.split(/\s+/).map((l) => l.trim()).filter(Boolean);
    if (linkList.some((l) => !httpsOrEmpty(l))) return setError('Each link must start with https://');
    const year = gradYear ? Number(gradYear) : null;
    if (year != null && (!Number.isInteger(year) || year < 2000 || year > 2040)) return setError('Enter a valid graduation year.');
    const sb = getSupabase();
    const { data: { user } } = await sb.auth.getUser();
    if (!user) return setError('Your session ended. Sign in again to apply.');
    setSaving(true);
    setError('');
    const { error: err } = await sb.from('job_applications').insert({
      posting_id: job.id.replace(/^offerline:/, ''),
      applicant_id: user.id,
      name: name.trim(),
      phone: phone.trim().slice(0, 20),
      college: college.trim().slice(0, 150),
      degree: degree.trim().slice(0, 100),
      grad_year: year,
      skills: splitList(skills, 25),
      resume_url: resume.trim() || null,
      links: linkList.slice(0, 4),
      cover_note: note.trim().slice(0, 2000),
    });
    setSaving(false);
    if (err) return setError(dbErrorMessage(err.message));
    toast(`Applied to ${job.company}. Track it in Applications.`);
    onApplied();
  };

  return (
    <Modal open onClose={onClose} title={`Apply to ${job.company}`} size="lg">
      <form onSubmit={submit} noValidate className="space-y-4">
        <p className="text-sm text-slate-400">{job.title} · {job.location}</p>
        {error && <p role="alert" className="text-sm text-red-400 bg-[#FBEAE8] border border-red-500/25 rounded-md px-3 py-2">{error}</p>}
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="input-label" htmlFor="ap-name">Full name</label>
            <input id="ap-name" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={100} required autoComplete="name" />
          </div>
          <div>
            <label className="input-label" htmlFor="ap-phone">Phone (optional)</label>
            <input id="ap-phone" className="input" value={phone} onChange={(e) => setPhone(e.target.value)} maxLength={20} inputMode="tel" autoComplete="tel" />
          </div>
          <div>
            <label className="input-label" htmlFor="ap-college">College</label>
            <input id="ap-college" className="input" value={college} onChange={(e) => setCollege(e.target.value)} maxLength={150} />
          </div>
          <div>
            <label className="input-label" htmlFor="ap-degree">Degree and branch</label>
            <input id="ap-degree" className="input" value={degree} onChange={(e) => setDegree(e.target.value)} maxLength={100} />
          </div>
          <div>
            <label className="input-label" htmlFor="ap-year">Graduation year</label>
            <input id="ap-year" className="input" type="number" min={2000} max={2040} value={gradYear} onChange={(e) => setGradYear(e.target.value)} />
          </div>
          <div>
            <label className="input-label" htmlFor="ap-resume">Resume link</label>
            <input id="ap-resume" className="input" type="url" value={resume} onChange={(e) => setResume(e.target.value)} placeholder="https://drive.google.com/…" />
          </div>
        </div>
        <div>
          <label className="input-label" htmlFor="ap-skills">Skills (comma separated)</label>
          <input id="ap-skills" className="input" value={skills} onChange={(e) => setSkills(e.target.value)} />
        </div>
        <div>
          <label className="input-label" htmlFor="ap-links">GitHub, LinkedIn or portfolio links (one per line, optional)</label>
          <textarea id="ap-links" className="input min-h-[70px]" value={links} onChange={(e) => setLinks(e.target.value)} />
        </div>
        <div>
          <label className="input-label" htmlFor="ap-note">Why you’re a good fit (optional)</label>
          <textarea id="ap-note" className="input min-h-[100px]" value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} />
          <p className="text-xs text-slate-500 mt-1">{note.length}/2000</p>
        </div>
        <p className="flex gap-2 text-xs text-slate-400 bg-[#E5DED2] rounded-lg p-3">
          <ShieldCheck size={16} className="flex-shrink-0 text-[#17603C]" aria-hidden />
          <span>These details and your account email go only to {job.company}. Offerline never charges to apply, and a real employer won’t either.</span>
        </p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving && <Loader2 size={16} className="animate-spin" />} Send application
          </button>
        </div>
      </form>
    </Modal>
  );
}
