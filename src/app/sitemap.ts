import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/supabase/config';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  return [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: 'weekly', priority: 1 },
    { url: `${SITE_URL}/signup`, lastModified: now, priority: 0.8 },
    { url: `${SITE_URL}/signup?as=org`, lastModified: now, priority: 0.7 },
    { url: `${SITE_URL}/privacy`, lastModified: now, priority: 0.3 },
    { url: `${SITE_URL}/terms`, lastModified: now, priority: 0.3 },
  ];
}
