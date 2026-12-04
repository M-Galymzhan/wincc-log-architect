'use client';

import React, { useState, useId } from 'react';
import { Language } from '../../lib/types';
import { formatTiaTimeSpan } from '../../lib/calculator/sizingHelpers';

export const SEGMENT_HOUR_PRESETS = [
  { hours: 6, labelRu: '6 ч', labelEn: '6 h' },
  { hours: 12, labelRu: '12 ч', labelEn: '12 h' },
  { hours: 24, labelRu: '1 дн', labelEn: '1 d' },
  { hours: 168, labelRu: '7 дн', labelEn: '7 d' },
  { hours: 336, labelRu: '14 дн', labelEn: '14 d' },
  { hours: 720, labelRu: '30 дн', labelEn: '30 d' },
] as const;

interface SegmentDurationInputProps {
  id?: string;
  label?: string;
  ariaLabel?: string;
  hours: number;
  onChangeHours: (nextHours: number) => void;
  lang: Language;
  compact?: boolean;
  showPresets?: boolean;
  showTiaFormat?: boolean;
  inherited?: boolean;
}

/**
 * Duration control allowing engineers to enter segment periods in either Days (d) or Hours (h)
 * without manually multiplying 7 * 24, while persisting canonical hours underneath.
 */
export const SegmentDurationInput: React.FC<SegmentDurationInputProps> = ({
  id: externalId,
  label,
  ariaLabel,
  hours,
  onChangeHours,
  lang,
  compact = false,
  showPresets = false,
  showTiaFormat = false,
  inherited = false,
}) => {
  const autoId = useId();
  const inputId = externalId || autoId;

  const [preferredUnit, setPreferredUnit] = useState<'h' | 'd'>(() =>
    hours >= 24 && hours % 24 === 0 ? 'd' : 'h'
  );
  const [isFocused, setIsFocused] = useState(false);
  const [draft, setDraft] = useState('');

  // If external value becomes non-multiple of 24 (e.g. preset 6h clicked), fall back to hours cleanly
  const activeUnit: 'h' | 'd' =
    preferredUnit === 'd' && hours % 24 === 0 && hours >= 24 ? 'd' : preferredUnit === 'd' && isFocused ? 'd' : preferredUnit === 'd' && hours % 24 !== 0 ? 'h' : preferredUnit;

  const numericDisplay = activeUnit === 'd' ? hours / 24 : hours;
  const displayValue = isFocused ? draft : String(numericDisplay);

  const handleFocus = () => {
    setIsFocused(true);
    setDraft(String(numericDisplay));
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    setDraft(raw);
    if (raw.trim() === '') return;
    const parsed = parseFloat(raw.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    const nextHours = Math.max(1, Math.round(activeUnit === 'd' ? parsed * 24 : parsed));
    onChangeHours(nextHours);
  };

  const handleBlur = () => {
    setIsFocused(false);
    const parsed = parseFloat(draft.replace(',', '.').trim());
    if (!Number.isFinite(parsed) || parsed <= 0) return;
    const nextHours = Math.max(1, Math.round(activeUnit === 'd' ? parsed * 24 : parsed));
    onChangeHours(nextHours);
  };

  const handleUnitSwitch = (unit: 'h' | 'd') => {
    setPreferredUnit(unit);
    if (unit === 'd' && hours < 24) {
      onChangeHours(24);
    } else if (unit === 'd' && hours % 24 !== 0) {
      onChangeHours(Math.max(1, Math.round(hours / 24)) * 24);
    }
  };

  return (
    <div className={compact ? 'flex flex-col gap-1 min-w-0 w-full' : 'flex flex-col gap-1.5 min-w-0 w-full'}>
      {label && (
        <div className="flex items-center justify-between gap-1">
          <label
            htmlFor={inputId}
            className={`${compact ? 'text-[11px] text-slate-600 dark:text-slate-400' : 'text-xs font-medium text-slate-700 dark:text-slate-300'}`}
          >
            {label}
          </label>
          {inherited && (
            <span className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
              {lang === 'ru' ? 'глоб.' : 'global'}
            </span>
          )}
        </div>
      )}

      <div className="flex items-stretch w-full min-w-0">
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          autoComplete="off"
          spellCheck={false}
          aria-label={!label ? ariaLabel : undefined}
          value={displayValue}
          onFocus={handleFocus}
          onChange={handleChange}
          onBlur={handleBlur}
          onKeyDown={(e) => {
            if (e.key === 'Enter') (e.currentTarget as HTMLInputElement).blur();
          }}
          className={`w-full min-w-0 font-mono num-tabular rounded-l-lg border border-r-0 border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100 ${
            compact ? 'px-2 py-1 text-xs min-h-[34px]' : 'px-3 py-2 text-sm min-h-[40px]'
          }`}
        />
        <div
          role="group"
          aria-label={lang === 'ru' ? 'Единицы периода сегмента' : 'Segment duration unit'}
          className="inline-flex rounded-r-lg border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 overflow-hidden shrink-0"
        >
          <button
            type="button"
            onClick={() => handleUnitSwitch('h')}
            aria-pressed={activeUnit === 'h'}
            className={`${
              compact ? 'px-1.5 text-[11px] min-h-[34px]' : 'px-2.5 text-xs min-h-[40px]'
            } font-semibold transition-colors cursor-pointer ${
              activeUnit === 'h'
                ? 'bg-[#00646E] text-white'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {lang === 'ru' ? 'ч' : 'h'}
          </button>
          <button
            type="button"
            onClick={() => handleUnitSwitch('d')}
            aria-pressed={activeUnit === 'd'}
            className={`${
              compact ? 'px-1.5 text-[11px] min-h-[34px]' : 'px-2.5 text-xs min-h-[40px]'
            } font-semibold transition-colors cursor-pointer ${
              activeUnit === 'd'
                ? 'bg-[#00646E] text-white'
                : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-800'
            }`}
          >
            {lang === 'ru' ? 'дн' : 'd'}
          </button>
        </div>
      </div>

      {showTiaFormat && (
        <div className="text-[11px] font-mono num-tabular text-slate-600 dark:text-slate-400">
          TIA: {formatTiaTimeSpan(hours)} ({hours} {lang === 'ru' ? 'ч' : 'h'})
        </div>
      )}

      {showPresets && (
        <div className="flex flex-wrap gap-1 pt-0.5">
          {SEGMENT_HOUR_PRESETS.map((p) => (
            <button
              key={p.hours}
              type="button"
              onClick={() => {
                setPreferredUnit(p.hours >= 24 ? 'd' : 'h');
                onChangeHours(p.hours);
              }}
              className={`min-h-[26px] px-2 py-0.5 rounded text-[11px] font-mono num-tabular border transition-colors cursor-pointer ${
                hours === p.hours
                  ? 'border-[#00646E] bg-[#00646E] text-white'
                  : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-400'
              }`}
            >
              {lang === 'ru' ? p.labelRu : p.labelEn}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
