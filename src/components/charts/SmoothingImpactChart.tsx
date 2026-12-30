'use client';

import React from 'react';
import { Language } from '../../lib/types';
import { formatRate, rateUnit } from '../../lib/calculator/sizingHelpers';

interface SmoothingImpactChartProps {
  rawRatePerSec: number;
  effectiveRatePerSec: number;
  lang: Language;
}

/**
 * Native SVG before/after comparison of raw cyclic write rate vs smoothed/filtered rate.
 */
export const SmoothingImpactChart: React.FC<SmoothingImpactChartProps> = React.memo(
  ({ rawRatePerSec, effectiveRatePerSec, lang }) => {
    const safeRaw = Math.max(0.0001, rawRatePerSec);
    const effRatio = Math.min(1, Math.max(0, effectiveRatePerSec / safeRaw));
    const savedPct = rawRatePerSec > 0 ? Math.max(0, Math.round((1 - effRatio) * 100)) : 0;

    return (
      <div className="space-y-2">
        <div className="flex items-baseline justify-between text-xs">
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            {lang === 'ru' ? 'Эффект сглаживания и фильтров' : 'Smoothing & Filter Savings'}
          </span>
          <span className="font-mono num-tabular font-semibold text-emerald-700 dark:text-emerald-400">
            -{savedPct}%
          </span>
        </div>

        <svg
          viewBox="0 0 340 48"
          className="w-full h-auto"
          role="img"
          aria-label={`Raw ${rawRatePerSec.toFixed(1)} vs Effective ${effectiveRatePerSec.toFixed(1)} records per second (${savedPct}% saved)`}
        >
          <text x={0} y={13} fontSize="10" fill="currentColor" className="text-slate-600 dark:text-slate-400">
            {lang === 'ru' ? 'Без сжатия' : 'Raw cyclic'}
          </text>
          <rect x={84} y={4} width={186} height={11} rx={3} fill="#94A3B8" />
          <text
            x={278}
            y={13}
            fontSize="10"
            fontFamily="var(--font-mono)"
            fill="currentColor"
            className="text-slate-700 dark:text-slate-300"
          >
            {formatRate(rawRatePerSec)} {rateUnit(lang)}
          </text>

          <text x={0} y={37} fontSize="10" fontWeight="600" fill="currentColor" className="text-slate-900 dark:text-slate-100">
            {lang === 'ru' ? 'Факт записи' : 'Effective'}
          </text>
          <rect x={84} y={28} width={186} height={11} rx={3} fill="currentColor" className="text-slate-100 dark:text-slate-800" />
          <rect
            x={84}
            y={28}
            width={Math.max(4, effRatio * 186)}
            height={11}
            rx={3}
            fill="#008896"
          />
          <text
            x={278}
            y={37}
            fontSize="10"
            fontWeight="700"
            fontFamily="var(--font-mono)"
            fill="currentColor"
            className="text-slate-900 dark:text-slate-100"
          >
            {formatRate(effectiveRatePerSec)} {rateUnit(lang)}
          </text>
        </svg>
      </div>
    );
  }
);

SmoothingImpactChart.displayName = 'SmoothingImpactChart';
