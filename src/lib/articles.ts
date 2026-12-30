import type { Language } from './types';
import { ARTICLE_PUBLISHED, ARTICLE_SEGMENT, ArticleContent, RETENTION_ARTICLE } from './retentionArticle';
import { SD_CARD_ARTICLE } from './sdCardArticle';

export interface Article {
  segment: string;
  published: string;
  content: Record<Language, ArticleContent>;
}

/** Every article page. A new one also needs a route folder, `public/sw.js` and `next.config.ts`. */
export const ARTICLES = {
  retention: { segment: ARTICLE_SEGMENT, published: ARTICLE_PUBLISHED, content: RETENTION_ARTICLE },
  sdCard: { segment: 'unified-sd-card-full', published: '2026-12-30', content: SD_CARD_ARTICLE },
} satisfies Record<string, Article>;
