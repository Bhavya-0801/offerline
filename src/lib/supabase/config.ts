/*
 * Supabase project settings.
 *
 * The URL and publishable key are public by design: they are shipped to every browser and give
 * no access on their own. Row-level security in the database decides what each signed-in user
 * can read or change. Never put a service-role (secret) key in this repo or in NEXT_PUBLIC_ vars.
 */
export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://cbbnclatyfjawkyrbjdh.supabase.co';
export const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_1v5oVZOuZr82Gu_Lk-QSrg_LYtVJVCR';

export const LEGAL_VERSION = '2026-12-21';
export const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://placement-os-zeta.vercel.app';
