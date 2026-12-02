import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { buildRouteMetadata } from '../../../lib/routeSeo';
import { RoutePageShell } from '../../../components/RoutePageShell';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  if (lang !== 'ru' && lang !== 'en') return {};
  return buildRouteMetadata(lang, 'master_tags');
}

export default async function MasterTagsRoutePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (lang !== 'ru' && lang !== 'en') notFound();
  return <RoutePageShell lang={lang} routeKey="master_tags" />;
}
