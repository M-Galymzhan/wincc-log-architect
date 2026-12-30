'use client';

import React from 'react';
import { Info, Upload } from 'lucide-react';
import { Language } from '../../lib/types';
import { formatPlural } from '../../lib/i18n';

interface StarterNoticeProps {
  lang: Language;
  tagCount: number;
  onImport: () => void;
  onClear: () => void;
}

/** Tells a new visitor that the numbers belong to an example and how to replace it. */
export const StarterNotice: React.FC<StarterNoticeProps> = ({ lang, tagCount, onImport, onClear }) => {
  const isRu = lang === 'ru';
  const count = formatPlural(tagCount, lang, ['тег', 'тега', 'тегов'], ['tag', 'tags']);
  return (
    <section
      aria-label={isRu ? 'Пример расчёта' : 'Example calculation'}
      className="rounded-lg border border-[#00646E]/40 dark:border-[#22C4D6]/40 bg-[#E6F4F5] dark:bg-[#00646E]/20 p-3 sm:px-4 flex flex-col sm:flex-row sm:items-center gap-3 no-print"
    >
      <p className="flex-1 flex items-start gap-2 text-sm text-slate-800 dark:text-slate-100">
        <Info className="w-4 h-4 mt-0.5 shrink-0 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
        <span>
          <strong className="font-semibold">{isRu ? 'Это пример' : 'This is an example'}</strong>
          {isRu
            ? `: ${count}. Загрузите свои теги или начните с пустого списка.`
            : `: ${count}. Load your own tags or start with an empty list.`}
        </span>
      </p>
      <div className="flex flex-wrap gap-2 shrink-0">
        <button
          type="button"
          onClick={onImport}
          className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#00646E] hover:bg-[#004F57] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{isRu ? 'Импорт из TIA' : 'Import from TIA'}</span>
        </button>
        <button
          type="button"
          onClick={onClear}
          className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100 cursor-pointer"
        >
          {isRu ? 'Начать с нуля' : 'Start from scratch'}
        </button>
      </div>
    </section>
  );
};
