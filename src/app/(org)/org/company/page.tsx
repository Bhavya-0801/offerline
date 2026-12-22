'use client';

import React, { useState } from 'react';
import { BadgeCheck, Info, Loader2 } from 'lucide-react';
import { useOrg } from '@/lib/org-context';
import { OrgProfileForm } from '@/components/org/org-profile-form';
import { Modal } from '@/components/ui';

export default function OrgCompanyPage() {
  const { org, userEmail, emailConfirmed, deleteAccount } = useOrg();
  const [confirming, setConfirming] = useState(false);
  const [typed, setTyped] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');
  if (!org) return null;
  const domain = org.website.replace(/^https:\/\/(www\.)?/, '').replace(/\/.*$/, '');

  const doDelete = async () => {
    setDeleting(true);
    const err = await deleteAccount();
    setDeleting(false);
    if (err) setError(err);
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-[#050505] tracking-tight">Organisation</h1>
        <p className="text-sm text-slate-400 mt-1">These details appear on your postings.</p>
      </div>

      <section className="panel p-5 flex gap-3 text-sm" aria-label="Verification">
        {org.domain_verified
          ? <BadgeCheck size={20} className="text-[#17603C] flex-shrink-0" aria-hidden />
          : <Info size={20} className="text-[#8A5A00] flex-shrink-0" aria-hidden />}
        <div className="text-slate-300 space-y-1">
          <p className="font-semibold text-[#050505]">{org.domain_verified ? 'Verified organisation' : 'Not verified yet'}</p>
          <p>
            {org.domain_verified
              ? `Your confirmed sign-in email is on ${domain}, so students see a Verified badge on your postings.`
              : !emailConfirmed
                ? 'Confirm your email address using the link we sent you. Verification is checked again when you save below.'
                : `Your sign-in email (${userEmail}) isn't on ${domain}. Students see your postings marked unverified. Create the account with an email on ${domain} to get the Verified badge.`}
          </p>
        </div>
      </section>

      <section className="panel p-6" aria-label="Details">
        <OrgProfileForm />
      </section>

      <section className="panel p-6" aria-labelledby="danger">
        <h2 id="danger" className="text-sm font-semibold text-[#050505]">Delete organisation account</h2>
        <p className="text-sm text-slate-400 mt-1">Removes your organisation, every posting and every application you received. This can’t be undone.</p>
        <button className="btn-secondary text-[#B42318] mt-4" onClick={() => { setConfirming(true); setTyped(''); setError(''); }}>Delete account</button>
      </section>

      <Modal open={confirming} onClose={() => setConfirming(false)} title="Delete organisation account?" size="sm">
        <p className="text-sm text-slate-300">Type <strong>{org.name}</strong> to confirm. All postings and applications are deleted permanently.</p>
        <label className="sr-only" htmlFor="confirm-name">Organisation name</label>
        <input id="confirm-name" className="input mt-3" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
        {error && <p role="alert" className="text-sm text-red-400 mt-2">{error}</p>}
        <div className="flex justify-end gap-2 mt-5">
          <button className="btn-secondary" onClick={() => setConfirming(false)}>Cancel</button>
          <button className="btn-primary bg-[#B42318] border-[#B42318]" disabled={typed.trim() !== org.name || deleting} onClick={doDelete}>
            {deleting && <Loader2 size={16} className="animate-spin" />} Delete permanently
          </button>
        </div>
      </Modal>
    </div>
  );
}
