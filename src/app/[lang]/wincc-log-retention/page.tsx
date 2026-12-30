import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ArticlePage } from '../../../components/ArticlePage';
import { ARTICLES } from '../../../lib/articles';
import { buildPageMetadata } from '../../../lib/routeSeo';

const ARTICLE = ARTICLES.retention;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (lang !== 'ru' && lang !== 'en') return {};
  const { title, description } = ARTICLE.content[lang];
  const metadata = buildPageMetadata(lang, ARTICLE.segment, title, description);
  return {
    ...metadata,
    openGraph: { ...metadata.openGraph, type: 'article', publishedTime: ARTICLE.published },
  };
}

export default async function RetentionArticlePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (lang !== 'ru' && lang !== 'en') notFound();
  return <ArticlePage lang={lang} article={ARTICLE} />;
}
