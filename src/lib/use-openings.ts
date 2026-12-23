'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { getSupabase } from '@/lib/supabase/client';
import { openingMatches } from '@/lib/targets';
import type { RoleOpening, Target } from '@/lib/types';

interface Row { id: string; title: string; company: string; location: string; url: string; source: string; posted_at: string; deadline: string | null }

const toOpening = (r: Row): RoleOpening => ({
  id: r.id, title: r.title, company: r.company, location: r.location, url: r.url, source: r.source, postedAt: r.posted_at, deadline: r.deadline ?? undefined,
});

/**
 * Live openings for each target from Offerline's job feed (Unstop and 35
 * companies' careers sites, refreshed every 10–30 minutes), plus Realtime
 * updates while the page is open.
 */
export function useOpenings(targets: Target[]) {
  const [byTarget, setByTarget] = useState<Record<string, RoleOpening[]>>({});
  const [checkedAt, setCheckedAt] = useState<string | null>(null);
  const key = useMemo(() => targets.map((t) => `${t.id}:${t.company}:${t.role}`).join('|'), [targets]);

  const check = useCallback(async () => {
    if (!targets.length) return;
    const sb = getSupabase();
    const next: Record<string, RoleOpening[]> = {};
    await Promise.all(targets.map(async (t) => {
      const term = t.company.replace(/[,()*%\\:"']/g, ' ').trim().slice(0, 60);
      const { data } = await sb.from('jobs').select('id,title,company,location,url,source,posted_at,deadline')
        .eq('is_active', true).ilike('company', `%${term}%`).order('posted_at', { ascending: false }).limit(100);
      next[t.id] = ((data ?? []) as Row[]).filter((r) => openingMatches(t, r)).slice(0, 5).map(toOpening);
    }));
    setByTarget(next);
    setCheckedAt(new Date().toISOString());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  useEffect(() => {
    const t = setTimeout(check, 0);
    return () => clearTimeout(t);
  }, [check]);

  useEffect(() => {
    if (!targets.length) return;
    const sb = getSupabase();
    const ch = sb
      .channel('target-openings')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'jobs' }, (payload) => {
        const r = payload.new as Row;
        const hits = targets.filter((t) => openingMatches(t, r));
        if (!hits.length) return;
        setByTarget((prev) => {
          const copy = { ...prev };
          for (const t of hits) copy[t.id] = [toOpening(r), ...(copy[t.id] ?? []).filter((o) => o.id !== r.id)].slice(0, 5);
          return copy;
        });
      })
      .subscribe();
    return () => { sb.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  /** Openings the student hasn't seen yet, per target. */
  const fresh = useMemo(() => {
    const out: Record<string, RoleOpening[]> = {};
    for (const t of targets) out[t.id] = (byTarget[t.id] ?? []).filter((o) => !t.seenOpeningIds.includes(o.id));
    return out;
  }, [byTarget, targets]);

  return { byTarget, fresh, checkedAt, recheck: check };
}
