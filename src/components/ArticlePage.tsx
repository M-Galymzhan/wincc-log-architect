import React from 'react';
import Link from 'next/link';
import { Calculator, Coffee, MessageSquareWarning } from 'lucide-react';
import { SOURCE_DOCUMENTS, SourceId } from '../lib/calculator/siemensLimits';
import { translations } from '../lib/i18n';
import type { Article } from '../lib/articles';
import type { ArticleBlock } from '../lib/retentionArticle';
import { SITE_URL } from '../lib/routeSeo';
import type { Language } from '../lib/types';
import { APP_VERSION, SUPPORT_URL, feedbackUrl } from '../lib/version';

const LINK_CLASS = 'text-[#00646E] dark:text-[#22C4D6] underline underline-offset-2 hover:no-underline';
const INLINE = /(\*\*.+?\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/;

/** Turns the small inline markup of the article into elements. */
function inline(text: string, lang: Language): React.ReactNode[] {
  return text.split(INLINE).map((part, idx) => {
    if (part.startsWith('**')) return <strong key={idx}>{inline(part.slice(2, -2), lang)}</strong>;
    if (part.startsWith('`')) {
      return (
        <code key={idx} className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono text-[0.9em]">
          {part.slice(1, -1)}
        </code>
      );
    }
    const link = /^\[(.+)\]\((.+)\)$/.exec(part);
    if (!link) return part;
    const [, label, target] = link;
    if (target.startsWith('/')) {
      return (
        <Link key={idx} href={`/${lang}${target}`} className={LINK_CLASS}>
          {label}
        </Link>
      );
    }
    return (
      <a
        key={idx}
        href={SOURCE_DOCUMENTS[target.slice(1) as SourceId].url}
        target="_blank"
        rel="noopener noreferrer"
        className={LINK_CLASS}
      >
        {label}
      </a>
    );
  });
}

function Block({ block, lang }: { block: ArticleBlock; lang: Language }) {
  switch (block.type) {
    case 'h2':
      return (
        <h2 id={block.id} className="pt-6 text-xl sm:text-2xl font-bold tracking-tight scroll-mt-4">
          {block.text}
        </h2>
      );
    case 'p':
      return <p>{inline(block.text, lang)}</p>;
    case 'code':
      return (
        <pre className="workbench-panel p-4 whitespace-pre-wrap font-mono text-sm leading-relaxed">
          {block.text}
        </pre>
      );
    case 'list': {
      const List = block.ordered ? 'ol' : 'ul';
      return (
        <List className={`pl-6 space-y-2 ${block.ordered ? 'list-decimal' : 'list-disc'}`}>
          {block.items.map((item) => (
            <li key={item}>{inline(item, lang)}</li>
          ))}
        </List>
      );
    }
    case 'table':
      return (
        <div
          role="region"
          aria-label={block.caption}
          tabIndex={0}
          className="workbench-panel overflow-x-auto"
        >
          <table className="w-full text-[13px] sm:text-sm">
            <caption className="px-1.5 sm:px-4 pt-3 pb-2 text-left font-semibold">{block.caption}</caption>
            <thead>
              <tr className="border-y border-slate-200 dark:border-slate-800">
                {block.head.map((cell) => (
                  <th key={cell} scope="col" className="px-1.5 sm:px-4 py-2 text-left font-semibold">
                    {cell}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row) => (
                <tr key={row[0]} className="border-b last:border-b-0 border-slate-200 dark:border-slate-800">
                  {row.map((cell, idx) =>
                    idx === 0 ? (
                      <th key={idx} scope="row" className="px-1.5 sm:px-4 py-2 text-left font-medium">
                        {cell}
                      </th>
                    ) : (
                      <td key={idx} className="px-1.5 sm:px-4 py-2 tabular-nums whitespace-nowrap">
                        {cell}
                      </td>
                    )
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
  }
}

export function ArticlePage({ lang, article: page }: { lang: Language; article: Article }) {
  const article = page.content[lang];
  const t = translations[lang];
  const isRu = lang === 'ru';
  const other = isRu ? 'en' : 'ru';
  const home = `${SITE_URL}/${lang}`;
  const url = `${home}/${page.segment}`;
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'TechArticle',
        headline: article.h1,
        description: article.description,
        inLanguage: lang,
        url,
        mainEntityOfPage: url,
        image: `${SITE_URL}/opengraph-image`,
        datePublished: page.published,
        dateModified: page.published,
        author: { '@type': 'Person', name: 'M-Galymzhan', url: 'https://github.com/M-Galymzhan' },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: isRu ? 'Главная' : 'Home', item: home },
          { '@type': 'ListItem', position: 2, name: article.h1, item: url },
        ],
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <header className="border-b border-slate-200 dark:border-slate-800 no-print">
        <div className="max-w-3xl mx-auto px-4 min-h-[56px] flex items-center justify-between gap-4">
          <Link href={`/${lang}`} className="min-h-[44px] inline-flex items-center gap-2 font-bold">
            <Calculator className="w-5 h-5 shrink-0 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
            {isRu ? 'Калькулятор архивов WinCC' : 'WinCC log calculator'}
          </Link>
          <Link
            href={`/${other}/${page.segment}`}
            hrefLang={other}
            lang={other}
            className="min-h-[44px] px-2 inline-flex items-center text-sm font-semibold hover:underline"
          >
            {isRu ? 'English' : 'Русский'}
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8 sm:py-10">
        <article className="space-y-4 text-base leading-relaxed text-slate-800 dark:text-slate-200">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {article.h1}
          </h1>
          {article.blocks.map((block, idx) => (
            <Block key={idx} block={block} lang={lang} />
          ))}
        </article>

        <div className="mt-10 pt-6 border-t border-slate-200 dark:border-slate-800 flex flex-wrap gap-3 text-sm font-semibold no-print">
          <Link
            href={`/${lang}`}
            className="min-h-[44px] px-4 rounded-lg bg-[#00646E] hover:bg-[#004F57] text-white inline-flex items-center gap-2"
          >
            <Calculator className="w-4 h-4" aria-hidden="true" />
            {isRu ? 'Открыть калькулятор' : 'Open the calculator'}
          </Link>
          <a
            href={feedbackUrl(lang, page.segment)}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 rounded-lg border border-slate-300 dark:border-slate-700 inline-flex items-center gap-2"
          >
            <MessageSquareWarning className="w-4 h-4" aria-hidden="true" />
            {t.feedbackBtn}
          </a>
          <a
            href={SUPPORT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="min-h-[44px] px-4 rounded-lg bg-[#C7372F] hover:bg-[#A92C25] text-white inline-flex items-center gap-2"
          >
            <Coffee className="w-4 h-4" aria-hidden="true" />
            {t.supportBtn}
          </a>
        </div>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 py-5 px-4 text-xs text-slate-600 dark:text-slate-400 no-print">
        <p className="max-w-3xl mx-auto">
          Siemens WinCC Log &amp; Storage Architect v{APP_VERSION} |{' '}
          {isRu
            ? 'Независимый инженерный инструмент (не аффилирован с Siemens AG)'
            : 'Independent engineering tool (not affiliated with Siemens AG)'}
        </p>
      </footer>
    </>
  );
}
