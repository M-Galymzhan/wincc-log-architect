'use client';

import React from 'react';
import { Language } from '../../lib/types';
import { formatCompactSize } from '../../lib/calculator/sizingHelpers';

export interface StorageSlice {
  id: string;
  labelRu: string;
  labelEn: string;
  mb: number;
  color: string;
}

interface StorageBreakdownBarProps {
  slices: StorageSlice[];
  capacityMb: number;
  lang: Language;
  titleRu?: string;
  titleEn?: string;
}

/**
 * Native inline SVG segmented bar showing exact storage composition vs total medium capacity.
 */
export const StorageBreakdownBar: React.FC<StorageBreakdownBarProps> = React.memo(
  ({
    slices,
    capacityMb,
    lang,
    titleRu = 'Структура занятого места',
    titleEn = 'Storage Composition',
  }) => {
    const safeCap = Math.max(1, capacityMb);
    const nonZero = slices.filter((s) => s.mb > 0);
    const totalUsedMb = nonZero.reduce((sum, s) => sum + s.mb, 0);
    const occupancyPct = (totalUsedMb / safeCap) * 100;
    const isOverflow = totalUsedMb > safeCap;
    const denominator = isOverflow ? totalUsedMb : safeCap;

    let cursorX = 0;
    const segments = nonZero.map((s) => {
      const widthPct = (s.mb / denominator) * 100;
      const seg = { ...s, xPct: cursorX, widthPct };
      cursorX += widthPct;
      return seg;
    });

    const summaryAria = `${lang === 'ru' ? titleRu : titleEn}: ${formatCompactSize(totalUsedMb, lang)} / ${formatCompactSize(safeCap, lang)} (${occupancyPct.toFixed(1)}%)`;

    return (
      <div className="space-y-2.5">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            {lang === 'ru' ? titleRu : titleEn}
          </span>
          <span
            className={`text-xs font-mono num-tabular font-semibold ${
              isOverflow
                ? 'text-red-700 dark:text-red-400'
                : occupancyPct > 85
                ? 'text-amber-700 dark:text-amber-400'
                : 'text-emerald-700 dark:text-emerald-400'
            }`}
          >
            {formatCompactSize(totalUsedMb, lang)} / {formatCompactSize(safeCap, lang)} ({occupancyPct.toFixed(1)}%)
          </span>
        </div>

        <svg
          viewBox="0 0 360 16"
          preserveAspectRatio="none"
          className="w-full h-4 rounded-md overflow-hidden bg-slate-200 dark:bg-slate-800"
          role="img"
          aria-label={summaryAria}
        >
          {segments.map((seg) => (
            <rect
              key={seg.id}
              x={(seg.xPct / 100) * 360}
              y={0}
              width={Math.max(2, (seg.widthPct / 100) * 360)}
              height={16}
              fill={seg.color}
            />
          ))}
          {isOverflow && (
            <line
              x1={(safeCap / denominator) * 360}
              y1={0}
              x2={(safeCap / denominator) * 360}
              y2={16}
              stroke="#FFFFFF"
              strokeWidth={2}
              strokeDasharray="3 2"
            />
          )}
        </svg>

        <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs">
          {nonZero.map((s) => (
            <div key={s.id} className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0"
                style={{ backgroundColor: s.color }}
                aria-hidden="true"
              />
              <span className="text-slate-700 dark:text-slate-300">
                {lang === 'ru' ? s.labelRu : s.labelEn}:
              </span>
              <span className="font-mono num-tabular font-medium text-slate-900 dark:text-slate-100">
                {formatCompactSize(s.mb, lang)}
              </span>
            </div>
          ))}
          {!isOverflow && (
            <div className="inline-flex items-center gap-1.5">
              <span
                className="w-2.5 h-2.5 rounded-xs shrink-0 bg-slate-300 dark:bg-slate-700"
                aria-hidden="true"
              />
              <span className="text-slate-600 dark:text-slate-400">
                {lang === 'ru' ? 'Свободно' : 'Free'}:
              </span>
              <span className="font-mono num-tabular text-slate-700 dark:text-slate-300">
                {formatCompactSize(Math.max(0, safeCap - totalUsedMb), lang)}
              </span>
            </div>
          )}
        </div>
      </div>
    );
  }
);

StorageBreakdownBar.displayName = 'StorageBreakdownBar';
