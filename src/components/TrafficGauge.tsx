'use client';

import React from 'react';
import { Language } from '../lib/types';
import { translations } from '../lib/i18n';

interface TrafficGaugeProps {
  rate: number;
  maxRate?: number;
  warnThreshold?: number;
  critThreshold?: number;
  lang?: Language;
}

export const TrafficGauge: React.FC<TrafficGaugeProps> = React.memo(
  ({ rate, maxRate = 800, warnThreshold = 300, critThreshold = 500, lang = 'ru' }) => {
    const t = translations[lang] || translations.ru;
    const safeRate = Number.isFinite(rate) && rate > 0 ? rate : 0;
    const percentage = Math.min(100, Math.max(0, (safeRate / maxRate) * 100));

    let barColor = '#047857';
    let textClass = 'text-emerald-800 dark:text-emerald-400';
    let statusText =
      warnThreshold === 300
        ? t.trafficSafe
        : `${lang === 'ru' ? 'Норма' : 'Normal'} (< ${warnThreshold})`;

    if (safeRate > critThreshold) {
      barColor = '#B91C1C';
      textClass = 'text-red-800 dark:text-red-400';
      statusText =
        critThreshold === 500
          ? t.trafficCrit
          : `${lang === 'ru' ? 'Критично' : 'Critical'} (> ${critThreshold})`;
    } else if (safeRate > warnThreshold) {
      barColor = '#B45309';
      textClass = 'text-amber-800 dark:text-amber-400';
      statusText =
        warnThreshold === 300 && critThreshold === 500
          ? t.trafficWarn
          : `${lang === 'ru' ? 'Повышенная' : 'Warning'} (${warnThreshold}-${critThreshold})`;
    }

    return (
      <div className="workbench-panel p-4 flex flex-col gap-2 w-full">
        <div className="flex justify-between items-center gap-2 text-xs">
          <span className={`font-semibold flex items-center gap-1.5 ${textClass}`}>
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: barColor }}
              aria-hidden="true"
            />
            {statusText}
          </span>
          <span className="font-mono num-tabular text-slate-700 dark:text-slate-300 font-medium">
            {safeRate.toFixed(1)} / {maxRate} {lang === 'ru' ? 'зап/с' : 'rec/s'}
          </span>
        </div>

        <div
          role="meter"
          aria-label={lang === 'ru' ? 'Скорость записи архива' : 'Archive write throughput'}
          aria-valuenow={Math.round(safeRate)}
          aria-valuemin={0}
          aria-valuemax={maxRate}
          className="h-2.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden"
        >
          <div
            className="h-full rounded-full transition-[width] duration-300"
            style={{ width: `${percentage}%`, backgroundColor: barColor }}
          />
        </div>

        <div className="flex justify-between text-[11px] text-slate-600 dark:text-slate-400 font-mono num-tabular">
          <span>0</span>
          <span>{warnThreshold}</span>
          <span>{critThreshold}</span>
          <span>{maxRate}+</span>
        </div>
      </div>
    );
  }
);

TrafficGauge.displayName = 'TrafficGauge';
