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
  'block w-full px-2 rounded border border-transparent hover:border-slate-300 dark:hover:border-slate-600 focus:border-[#00646E] dark:focus:border-[#22C4D6] bg-transparent';

/** Characters of a name that fit into the narrowest column. */
const ONE_LINE_CHARS = 22;

/** The name goes to TIA Portal, the description goes to the comment. */
export const TagIdentityCell: React.FC<TagIdentityCellProps> = ({
  lang,
  name,
  description,
  onChange,
}) => (
  <div className="min-w-[188px] py-0.5">
    {/* A long name wraps to a second line inside the same height, so TAG_ROW_HEIGHT holds */}
    <textarea
      rows={1}
      value={name ?? ''}
      title={name || undefined}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.preventDefault();
      }}
      placeholder={sanitizeName(description)}
      onChange={(e) => onChange({ name: e.target.value.replace(/[\r\n]+/g, '') })}
      aria-label={lang === 'ru' ? 'Имя тега' : 'Tag name'}
      className={`${INPUT_CLASS} h-7 resize-none break-all ${
        (name?.length ?? 0) > ONE_LINE_CHARS ? 'pr-0 text-[11px] leading-[13px] tracking-[-0.5px] [scrollbar-width:none]' : 'overflow-hidden py-[5px] text-xs leading-4'
      } font-mono font-semibold text-slate-900 dark:text-slate-100 placeholder:font-normal placeholder:text-slate-500 dark:placeholder:text-slate-400`}
    />
    <input
      type="text"
      value={description}
      placeholder={lang === 'ru' ? 'Описание' : 'Description'}
      onChange={(e) => onChange({ description: e.target.value })}
      aria-label={lang === 'ru' ? 'Описание тега' : 'Tag description'}
      className={`${INPUT_CLASS} h-7 text-xs text-slate-600 dark:text-slate-400 placeholder:text-slate-500 dark:placeholder:text-slate-500`}
    />
  </div>
);
