import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArticlePage } from '../../../components/ArticlePage';
import { ARTICLE_PUBLISHED, ARTICLE_SEGMENT, RETENTION_ARTICLE } from '../../../lib/retentionArticle';
import { buildPageMetadata } from '../../../lib/routeSeo';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (lang !== 'ru' && lang !== 'en') return {};
  const { title, description } = RETENTION_ARTICLE[lang];
  const metadata = buildPageMetadata(lang, ARTICLE_SEGMENT, title, description);
  return {
    ...metadata,
    openGraph: { ...metadata.openGraph, type: 'article', publishedTime: ARTICLE_PUBLISHED },
  };
}

export default async function RetentionArticlePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (lang !== 'ru' && lang !== 'en') notFound();
  return <ArticlePage lang={lang} />;
}
