import { MetadataRoute } from 'next';
import { SITE_URL } from '../lib/routeSeo';

const SEGMENTS = ['', '/unified', '/comfort', '/professional', '/master-tags'] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date('2026-12-02T00:00:00Z');
  const entries: MetadataRoute.Sitemap = [];

  for (const segment of SEGMENTS) {
    const priority = segment === '' ? 1.0 : 0.95;
    const ruUrl = `${SITE_URL}/ru${segment}`;
    const enUrl = `${SITE_URL}/en${segment}`;
    const alternates = {
      languages: {
        ru: ruUrl,
        en: enUrl,
        'x-default': enUrl,
      },
    };

    entries.push({
      url: ruUrl,
      lastModified,
      changeFrequency: 'weekly',
      priority,
      alternates,
    });

    entries.push({
      url: enUrl,
      lastModified,
      changeFrequency: 'weekly',
      priority,
      alternates,
    });
  }

  return entries;
}
