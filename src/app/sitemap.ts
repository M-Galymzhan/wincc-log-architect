import { MetadataRoute } from 'next';
import { ARTICLE_PUBLISHED, ARTICLE_SEGMENT } from '../lib/retentionArticle';
import { SITE_URL } from '../lib/routeSeo';

const SEGMENTS = ['', '/unified', '/comfort', '/professional', '/master-tags', `/${ARTICLE_SEGMENT}`] as const;

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date(`${ARTICLE_PUBLISHED}T00:00:00Z`);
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
