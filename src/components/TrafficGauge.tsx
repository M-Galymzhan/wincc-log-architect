'use client';

import React from 'react';
import { Language } from '../lib/types';
import { formatRate } from '../lib/calculator/sizingHelpers';

interface TrafficGaugeProps {
  rate: number;
  warnThreshold: number;
  critThreshold: number;
  lang: Language;
}

export const TrafficGauge: React.FC<TrafficGaugeProps> = React.memo(
  ({ rate, warnThreshold, critThreshold, lang }) => {
    const isRu = lang === 'ru';
    const locale = isRu ? 'ru-RU' : 'en-US';
    const num = (value: number) => value.toLocaleString(locale);
    const safeRate = Number.isFinite(rate) && rate > 0 ? rate : 0;
    const maxRate = critThreshold * 1.25;
    const position = (value: number) => Math.min(100, (value / maxRate) * 100);

    const level = safeRate > critThreshold ? 'critical' : safeRate > warnThreshold ? 'warning' : 'safe';
    const view = {
      safe: {
        color: '#047857',
        text: 'text-emerald-800 dark:text-emerald-400',
        label: isRu ? `Нагрузка в норме (до ${num(warnThreshold)})` : `Normal load (up to ${num(warnThreshold)})`,
      },
      warning: {
        color: '#B45309',
        text: 'text-amber-800 dark:text-amber-400',
        label: isRu
          ? `Повышенная нагрузка (${num(warnThreshold)}-${num(critThreshold)})`
          : `Elevated load (${num(warnThreshold)}-${num(critThreshold)})`,
      },
      critical: {
        color: '#B91C1C',
        text: 'text-red-800 dark:text-red-400',
        label: isRu ? `Перегрузка (выше ${num(critThreshold)})` : `Overload (above ${num(critThreshold)})`,
      },
    }[level];

    return (
      <div className="workbench-panel p-4 flex flex-col gap-2 w-full">
        <div className="flex justify-between items-center gap-2 text-xs">
          <span className={`font-semibold flex items-center gap-1.5 ${view.text}`}>
            <span
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: view.color }}
              aria-hidden="true"
            />
            {view.label}
          </span>
          <span className="font-mono num-tabular text-slate-700 dark:text-slate-300 font-medium whitespace-nowrap">
            {formatRate(safeRate)} {isRu ? 'зап/с' : 'rec/s'}
          </span>
        </div>

        <div
          role="meter"
          aria-label={isRu ? 'Скорость записи архива' : 'Archive write throughput'}
          aria-valuenow={Math.min(maxRate, Math.round(safeRate))}
          aria-valuetext={`${formatRate(safeRate)} ${isRu ? 'записей в секунду' : 'records per second'}, ${view.label}`}
          aria-valuemin={0}
          aria-valuemax={maxRate}
          className="h-2.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden"
        >
          <div
            className="h-full rounded-full transition-[width] duration-300 motion-reduce:transition-none"
            style={{ width: `${position(safeRate)}%`, backgroundColor: view.color }}
          />
        </div>

        <div className="relative h-4 text-[11px] text-slate-600 dark:text-slate-400 font-mono num-tabular" aria-hidden="true">
          <span className="absolute left-0">0</span>
          <span className="absolute -translate-x-1/2" style={{ left: `${position(warnThreshold)}%` }}>
            {num(warnThreshold)}
          </span>
          <span className="absolute -translate-x-1/2" style={{ left: `${position(critThreshold)}%` }}>
            {num(critThreshold)}
          </span>
        </div>
      </div>
    );
  }
);

TrafficGauge.displayName = 'TrafficGauge';
