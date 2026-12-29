'use client';

import React from 'react';
import { Language } from '../../lib/types';
import { sanitizeName } from '../../lib/tiaExporter';

interface TagIdentityCellProps {
  lang: Language;
  name: string | undefined;
  description: string;
  onChange: (patch: { name?: string; description?: string }) => void;
}

/** Height of a table row that holds this cell; the virtualized table needs a fixed value. */
export const TAG_ROW_HEIGHT = 78;

const INPUT_CLASS =
  'block w-full px-2 text-xs rounded border border-transparent hover:border-slate-300 dark:hover:border-slate-600 focus:border-[#00646E] dark:focus:border-[#22C4D6] bg-transparent';

/** The name goes to TIA Portal, the description goes to the comment. */
export const TagIdentityCell: React.FC<TagIdentityCellProps> = ({
  lang,
  name,
  description,
  onChange,
}) => (
  <div className="min-w-[180px] py-0.5">
    <input
      type="text"
      value={name ?? ''}
      placeholder={sanitizeName(description)}
      onChange={(e) => onChange({ name: e.target.value })}
      aria-label={lang === 'ru' ? 'Имя тега' : 'Tag name'}
      className={`${INPUT_CLASS} h-7 font-mono font-semibold text-slate-900 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-500 dark:placeholder:text-slate-400`}
    />
    <input
      type="text"
      value={description}
      placeholder={lang === 'ru' ? 'Описание' : 'Description'}
      onChange={(e) => onChange({ description: e.target.value })}
      aria-label={lang === 'ru' ? 'Описание тега' : 'Tag description'}
      className={`${INPUT_CLASS} h-7 text-slate-600 dark:text-slate-400 placeholder:text-slate-500 dark:placeholder:text-slate-500`}
    />
  </div>
);
