'use client';

import React from 'react';
import { BookOpen, ExternalLink, MessageSquareWarning } from 'lucide-react';
import { ActiveTab, Language } from '../../lib/types';
import { translations } from '../../lib/i18n';
import { feedbackUrl } from '../../lib/version';
import { LIMIT_REFERENCES, SOURCE_DOCUMENTS } from '../../lib/calculator/siemensLimits';

/** Every limit the calculator uses, with the document it was taken from. */
export const LimitSourcesPanel: React.FC<{ lang: Language; activeTab: ActiveTab; page: string }> = React.memo(
  ({ lang, activeTab, page }) => {
    const isRu = lang === 'ru';
    const t = translations[lang];
    const rows = LIMIT_REFERENCES.filter(
      (row) => activeTab === 'master_tags' || row.platform === activeTab
    );

    return (
      <>
      <details className="workbench-panel mt-6 group no-print">
        <summary className="px-4 sm:px-5 py-3.5 flex items-center gap-2 cursor-pointer text-sm font-semibold text-slate-900 dark:text-slate-100">
          <BookOpen className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
          <h2>{isRu ? 'Лимиты в расчёте и их источники' : 'Limits used in the calculation and their sources'}</h2>
        </summary>
        <div className="px-4 sm:px-5 pb-4 relative overflow-x-auto">
          <table className="w-full text-left text-xs min-w-[620px]">
            <thead className="text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800">
              <tr>
                <th scope="col" className="py-2 pr-3 font-semibold">{isRu ? 'Параметр' : 'Parameter'}</th>
                <th scope="col" className="py-2 pr-3 font-semibold">{isRu ? 'Значение' : 'Value'}</th>
                <th scope="col" className="py-2 font-semibold">{isRu ? 'Источник' : 'Source'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {rows.map((row) => {
                const source = SOURCE_DOCUMENTS[row.source];
                const title = isRu ? source.titleRu : source.titleEn;
                return (
                  <tr key={`${row.platform}-${row.labelEn}`} className="align-top">
                    <td className="py-2 pr-3 text-slate-800 dark:text-slate-200">
                      {isRu ? row.labelRu : row.labelEn}
                    </td>
                    <td className="py-2 pr-3 font-mono num-tabular text-slate-900 dark:text-slate-100">
                      {isRu ? row.valueRu : row.valueEn}
                    </td>
                    <td className="py-2 text-slate-600 dark:text-slate-400">
                      {source.url ? (
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-start gap-1 underline text-[#00646E] dark:text-[#22C4D6]"
                        >
                          <span>{title}</span>
                          <ExternalLink className="w-3 h-3 mt-0.5 shrink-0" aria-hidden="true" />
                        </a>
                      ) : (
                        title
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </details>
      <div className="mt-3 px-1 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600 dark:text-slate-400 no-print">
        <a
          href={feedbackUrl(lang, page)}
          target="_blank"
          rel="noopener noreferrer"
          className="min-h-[36px] px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 font-semibold inline-flex items-center gap-1.5"
        >
          <MessageSquareWarning className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
          {t.feedbackBtn}
        </a>
        <span>{t.feedbackHint}</span>
      </div>
      </>
    );
  }
);

LimitSourcesPanel.displayName = 'LimitSourcesPanel';
