import React from 'react';
import { notFound } from 'next/navigation';
import { Language } from '../../lib/types';
import { ProjectProvider } from '../../hooks/useProjectStore';

export function generateStaticParams() {
  return [{ lang: 'ru' }, { lang: 'en' }];
}

export default async function LangLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (lang !== 'ru' && lang !== 'en') {
    notFound();
  }

  const resolvedLang: Language = lang;

  return <ProjectProvider initialLang={resolvedLang}>{children}</ProjectProvider>;
}
