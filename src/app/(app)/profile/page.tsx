'use client';

import React, { useState } from 'react';
import { useApp } from '@/lib/context';
import { SectionHeader, ProgressRing, toast } from '@/components/ui';
import { cn, getInitials } from '@/lib/utils';
import { ROLE_PROFILES } from '@/lib/roles';
import { User, GraduationCap, Globe, Mail, Phone, CheckCircle2, Save, Terminal } from 'lucide-react';
import type { UserProfile } from '@/lib/types';

function GithubIcon({ size = 14, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
      <path d="M9 18c-4.51 2-5-2-7-2" />
    </svg>
  );
}

function LinkedinIcon({ size = 14, className }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className={className}>
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect width="4" height="12" x="2" y="9" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  );
}

export default function ProfilePage() {
  const { state, updateProfile } = useApp();
  const [profile, setProfile] = useState<UserProfile>(state.profile);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [activeTab, setActiveTab] = useState<'general' | 'academic' | 'portfolio' | 'metrics'>('general');

  // Calculate profile completeness
  const completeness = React.useMemo(() => {
    let score = 0;
    const checks = [
      Boolean(profile.name),
      Boolean(profile.email),
      Boolean(profile.phone),
      Boolean(profile.university),
      Boolean(profile.branch),
      Boolean(profile.cgpa && profile.cgpa > 0),
      Boolean(profile.graduationYear),
      profile.preferredRoles.length > 0,
      profile.preferredLocations.filter(Boolean).length > 0,
      Boolean(profile.github),
      Boolean(profile.linkedin),
      Boolean(profile.portfolio),
      profile.dsaSolved > 50,
      profile.projects > 1,
      profile.skills.length > 4,
    ];
    score = Math.round((checks.filter(Boolean).length / checks.length) * 100);
    return score;
  }, [profile]);

  const handleChange = <K extends keyof UserProfile>(field: K, value: UserProfile[K]) => {
    setProfile(prev => ({ ...prev, [field]: value }));
  };

  const handleSave = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    // Skills are edited on the Skills page; don't overwrite them from this form's snapshot.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { skills, ...rest } = profile;
    updateProfile({
      ...rest,
      preferredRoles: rest.preferredRoles.filter(Boolean),
      preferredLocations: rest.preferredLocations.map(l => l.trim()).filter(Boolean),
      cgpa: Math.min(10, Math.max(0, rest.cgpa || 0)),
    });
    setSavedSuccess(true);
    toast('Profile saved');
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="space-y-6 animate-fade-in max-w-6xl mx-auto">
      <SectionHeader
        title="Profile"
        subtitle="Your details power readiness scores, job matching and the applications you send on Offerline. Saved to your private account."
        action={
          <button
            onClick={() => handleSave()}
            className="btn-primary text-sm"
          >
            {savedSuccess ? <CheckCircle2 size={16} className="text-green-300" /> : <Save size={16} />}
            {savedSuccess ? 'Saved' : 'Save changes'}
          </button>
        }
      />

      {/* Header Profile Summary Card */}
      <div className="panel p-6">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            <div className="w-16 h-16 rounded-xl bg-[#050505] flex items-center justify-center font-semibold text-xl text-[#ECE6DC] flex-shrink-0">
              {getInitials(profile.name || '?')}
            </div>

            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-xl font-bold text-[#050505]">{profile.name}</h2>
                <span className="badge bg-[#E2DACD] text-slate-300 border-[#C9BFAE]">
                  Class of {profile.graduationYear}
                </span>
              </div>
              <p className="text-sm text-slate-300 mt-1">
                {[profile.degree && profile.branch ? `${profile.degree}, ${profile.branch}` : profile.degree || profile.branch, profile.university].filter(Boolean).join(' · ')}
              </p>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400 mt-2">
                {profile.email && <span className="flex items-center gap-1.5"><Mail size={16} className="text-slate-500" /> {profile.email}</span>}
                {profile.phone && <span className="flex items-center gap-1.5"><Phone size={16} className="text-slate-500" /> {profile.phone}</span>}
                {profile.cgpa > 0 && <span className="flex items-center gap-1.5 text-slate-300 font-medium">CGPA {profile.cgpa} / 10</span>}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-4 bg-[#E5DED2] p-4 rounded-lg border border-[#D6CDBE] w-full md:w-auto justify-between md:justify-start">
            <ProgressRing value={completeness} size={64} strokeWidth={6} label="Profile" />
            <div>
              <div className="text-xs font-semibold text-[#050505]">Profile Strength</div>
              <p className="text-[11px] text-slate-400 mt-0.5">
                {completeness >= 80 ? 'Well filled in' : 'Fill in the missing fields for better matching'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div role="tablist" aria-label="Profile sections" className="flex gap-2 border-b border-[#D6CDBE] pb-2 text-sm overflow-x-auto -mx-1 px-1">
        {[
          { id: 'general', label: 'Basic Info', icon: User },
          { id: 'academic', label: 'Academics', icon: GraduationCap },
          { id: 'metrics', label: 'DSA & Credentials', icon: Terminal },
          { id: 'portfolio', label: 'Links', icon: Globe },
        ].map(tab => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id as typeof activeTab)}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors text-xs whitespace-nowrap flex-shrink-0',
                activeTab === tab.id
                  ? 'bg-[#E2DACD] text-[#050505] border border-[#A89C88]'
                  : 'text-slate-400 hover:text-[#050505] hover:bg-[#E2DACD]'
              )}
            >
              <Icon size={16} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab Panels */}
      <div className="panel p-6">
        {/* Tab 1: General Info */}
        {activeTab === 'general' && (
          <form onSubmit={handleSave} className="space-y-6">
            <h3 className="text-sm font-semibold text-[#050505] flex items-center gap-2 pb-3 border-b border-[#D6CDBE]">
              <User size={16} className="text-violet-400" />
              Personal Information
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pf-1" className="text-xs font-medium text-slate-300 block mb-1.5">Full Name</label>
                <input id="pf-1"
                  type="text"
                  value={profile.name}
                  onChange={e => handleChange('name', e.target.value)}
                  className="input"
                />
              </div>

              <div>
                <label htmlFor="pf-2" className="text-xs font-medium text-slate-300 block mb-1.5">Email Address</label>
                <input id="pf-2"
                  type="email"
                  value={profile.email}
                  onChange={e => handleChange('email', e.target.value)}
                  className="input"
                />
              </div>

              <div>
                <label htmlFor="pf-3" className="text-xs font-medium text-slate-300 block mb-1.5">Phone Number</label>
                <input id="pf-3"
                  type="text"
                  value={profile.phone || ''}
                  onChange={e => handleChange('phone', e.target.value)}
                  placeholder="+91 98765 43210"
                  className="input"
                />
              </div>

              <div>
                <label htmlFor="pf-4" className="text-xs font-medium text-slate-300 block mb-1.5">Bio / Pitch</label>
                <input id="pf-4"
                  type="text"
                  value={profile.bio || ''}
                  onChange={e => handleChange('bio', e.target.value)}
                  placeholder="Passionate Full-Stack Developer & Problem Solver"
                  className="input"
                />
              </div>
            </div>

            <div className="pt-4 border-t border-[#D6CDBE]">
              <span className="text-xs font-medium text-slate-300 block mb-1.5">Target roles</span>
              <div className="flex flex-wrap gap-2">
                {ROLE_PROFILES.map(r => {
                  const on = profile.preferredRoles.includes(r.title);
                  return (
                    <button
                      key={r.id}
                      type="button"
                      aria-pressed={on}
                      onClick={() => handleChange('preferredRoles', on ? profile.preferredRoles.filter(x => x !== r.title) : [...profile.preferredRoles, r.title])}
                      className={cn('px-3 py-1.5 rounded-md text-sm border', on ? 'border-[#050505] bg-[#050505]/15 text-[#050505]' : 'border-[#C9BFAE] text-slate-400 hover:text-[#050505]')}
                    >
                      {r.title}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label htmlFor="pf-5" className="text-xs font-medium text-slate-300 block mb-1.5">Target Locations (comma separated)</label>
              <input id="pf-5"
                type="text"
                value={profile.preferredLocations.join(',')}
                onChange={e => handleChange('preferredLocations', e.target.value.split(','))}
                placeholder="Bengaluru, Hyderabad, Pune, Remote"
                className="input"
              />
            </div>
          </form>
        )}

        {/* Tab 2: Academic */}
        {activeTab === 'academic' && (
          <div className="space-y-6">
            <h3 className="text-sm font-semibold text-[#050505] flex items-center gap-2 pb-3 border-b border-[#D6CDBE]">
              <GraduationCap size={16} className="text-cyan-400" />
              University & Academic Records
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label htmlFor="pf-6" className="text-xs font-medium text-slate-300 block mb-1.5">University / Institute</label>
                <input id="pf-6"
                  type="text"
                  value={profile.university}
                  onChange={e => handleChange('university', e.target.value)}
                  className="input"
                />
              </div>

              <div>
                <label htmlFor="pf-7" className="text-xs font-medium text-slate-300 block mb-1.5">Degree Program</label>
                <input id="pf-7"
                  type="text"
                  value={profile.degree}
                  onChange={e => handleChange('degree', e.target.value)}
                  placeholder="B.Tech, B.E., M.Tech"
                  className="input"
                />
              </div>

              <div>
                <label htmlFor="pf-8" className="text-xs font-medium text-slate-300 block mb-1.5">Branch / Specialization</label>
                <input id="pf-8"
                  type="text"
                  value={profile.branch}
                  onChange={e => handleChange('branch', e.target.value)}
                  placeholder="Computer Science and Engineering"
                  className="input"
                />
              </div>

              <div>
                <label htmlFor="pf-9" className="text-xs font-medium text-slate-300 block mb-1.5">Graduation Year</label>
                <input id="pf-9"
                  type="number"
                  value={profile.graduationYear}
                  onChange={e => handleChange('graduationYear', parseInt(e.target.value) || 2026)}
                  className="input"
                />
              </div>

              <div>
                <label htmlFor="pf-10" className="text-xs font-medium text-slate-300 block mb-1.5">Cumulative Grade Point (CGPA)</label>
                <input id="pf-10"
                  type="number"
                  step="0.01"
                  min="0"
                  max="10"
                  value={profile.cgpa}
                  onChange={e => handleChange('cgpa', parseFloat(e.target.value) || 0)}
                  className="input"
                />
                <p className="text-[11px] text-slate-500 mt-1">Companies often filter cutoffs at 7.0, 7.5, or 8.0</p>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Metrics & Credentials */}
        {activeTab === 'metrics' && (
          <div className="space-y-6">
            <h3 className="text-sm font-semibold text-[#050505] flex items-center gap-2 pb-3 border-b border-[#D6CDBE]">
              <Terminal size={16} className="text-emerald-400" />
              DSA & Placement Track Record
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              <div>
                <label htmlFor="pf-11" className="text-xs font-medium text-slate-300 block mb-1.5">DSA Problems Solved</label>
                <input id="pf-11"
                  type="number"
                  value={profile.dsaSolved}
                  onChange={e => handleChange('dsaSolved', parseInt(e.target.value) || 0)}
                  className="input"
                />
                <p className="text-[11px] text-slate-500 mt-1">LeetCode, GFG, Codeforces</p>
              </div>

              <div>
                <label htmlFor="pf-12" className="text-xs font-medium text-slate-300 block mb-1.5">Projects Built</label>
                <input id="pf-12"
                  type="number"
                  value={profile.projects}
                  onChange={e => handleChange('projects', parseInt(e.target.value) || 0)}
                  className="input"
                />
                <p className="text-[11px] text-slate-500 mt-1">Full stack & end-to-end applications</p>
              </div>

              <div>
                <label htmlFor="pf-13" className="text-xs font-medium text-slate-300 block mb-1.5">Internships Completed</label>
                <input id="pf-13"
                  type="number"
                  value={profile.internships}
                  onChange={e => handleChange('internships', parseInt(e.target.value) || 0)}
                  className="input"
                />
                <p className="text-[11px] text-slate-500 mt-1">Prior corporate/startup experience</p>
              </div>

              <div>
                <label htmlFor="pf-14" className="text-xs font-medium text-slate-300 block mb-1.5">Hackathons Won / Participated</label>
                <input id="pf-14"
                  type="number"
                  value={profile.hackathons}
                  onChange={e => handleChange('hackathons', parseInt(e.target.value) || 0)}
                  className="input"
                />
              </div>

              <div>
                <label htmlFor="pf-15" className="text-xs font-medium text-slate-300 block mb-1.5">Certifications</label>
                <input id="pf-15"
                  type="number"
                  value={profile.certifications}
                  onChange={e => handleChange('certifications', parseInt(e.target.value) || 0)}
                  className="input"
                />
                <p className="text-[11px] text-slate-500 mt-1">AWS, GCP, Coursera certificates</p>
              </div>

              <div>
                <label htmlFor="pf-16" className="text-xs font-medium text-slate-300 block mb-1.5">Communication Rating (1-10)</label>
                <input id="pf-16"
                  type="number"
                  min="1"
                  max="10"
                  value={profile.communicationRating}
                  onChange={e => handleChange('communicationRating', parseInt(e.target.value) || 1)}
                  className="input"
                />
                <p className="text-[11px] text-slate-500 mt-1">Self / mock interview assessment</p>
              </div>
            </div>
          </div>
        )}

        {/* Tab 4: Portfolio & Links */}
        {activeTab === 'portfolio' && (
          <div className="space-y-6">
            <h3 className="text-sm font-semibold text-[#050505] flex items-center gap-2 pb-3 border-b border-[#D6CDBE]">
              <Globe size={16} className="text-amber-400" />
              Online Presence & Profiles
            </h3>

            <div className="space-y-4">
              <div>
                <label htmlFor="pf-17" className="text-xs font-medium text-slate-300 block mb-1.5 flex items-center gap-1.5">
                  <GithubIcon size={16} className="text-slate-400" /> GitHub URL
                </label>
                <input id="pf-17"
                  type="url"
                  value={profile.github || ''}
                  onChange={e => handleChange('github', e.target.value)}
                  placeholder="https://github.com/username"
                  className="input"
                />
              </div>

              <div>
                <label htmlFor="pf-18" className="text-xs font-medium text-slate-300 block mb-1.5 flex items-center gap-1.5">
                  <LinkedinIcon size={16} className="text-blue-400" /> LinkedIn Profile
                </label>
                <input id="pf-18"
                  type="url"
                  value={profile.linkedin || ''}
                  onChange={e => handleChange('linkedin', e.target.value)}
                  placeholder="https://linkedin.com/in/username"
                  className="input"
                />
              </div>

              <div>
                <label htmlFor="pf-19" className="text-xs font-medium text-slate-300 block mb-1.5 flex items-center gap-1.5">
                  <Globe size={16} className="text-cyan-400" /> Portfolio Website
                </label>
                <input id="pf-19"
                  type="url"
                  value={profile.portfolio || ''}
                  onChange={e => handleChange('portfolio', e.target.value)}
                  placeholder="https://myportfolio.dev"
                  className="input"
                />
              </div>
            </div>
          </div>
        )}

        <div className="flex justify-end pt-6 mt-6 border-t border-[#D6CDBE]">
          <button
            onClick={() => handleSave()}
            className="btn btn-primary text-xs flex items-center gap-2 px-6 py-2.5"
          >
            {savedSuccess ? <CheckCircle2 size={16} className="text-green-300" /> : <Save size={16} />}
            {savedSuccess ? 'Profile Saved!' : 'Save Profile Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}
