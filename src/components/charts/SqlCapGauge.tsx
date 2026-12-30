'use client';

import React from 'react';
import { Language } from '../../lib/types';
import { formatCapacity } from '../../lib/calculator/sizingHelpers';

interface SqlCapGaugeProps {
  maxSegmentMdfGb: number;
  /** Database size limit of the SQL Server edition, Infinity when there is none. */
  limitGb: number;
  totalAttachedSegments: number;
  maxAttachedSegments: number;
  lang: Language;
}

/**
 * Native SVG gauge comparing the largest .mdf segment with the limit of SQL Server Express
 * and the number of attached segments with the recommended maximum.
 */
export const SqlCapGauge: React.FC<SqlCapGaugeProps> = React.memo(
  ({
    maxSegmentMdfGb,
    limitGb,
    totalAttachedSegments,
    maxAttachedSegments,
    lang,
  }) => {
    const isExpress = Number.isFinite(limitGb);
    const expressPct = isExpress ? Math.min(100, (maxSegmentMdfGb / limitGb) * 100) : 0;
    const expressOver = maxSegmentMdfGb > limitGb;
    const expressNear = maxSegmentMdfGb > limitGb * 0.85;
    const segNear = totalAttachedSegments > maxAttachedSegments * 0.75;
    const segPct = Math.min(100, (totalAttachedSegments / maxAttachedSegments) * 100);
    const segOver = totalAttachedSegments > maxAttachedSegments;

    return (
      <div className="space-y-3">
        {isExpress && (
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {lang === 'ru' ? 'Самый большой сегмент .mdf (предел Express)' : 'Largest .mdf segment (Express limit)'}
              </span>
              <span
                className={`font-mono num-tabular font-semibold ${
                  expressOver
                    ? 'text-red-700 dark:text-red-400'
                    : expressNear
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {maxSegmentMdfGb.toFixed(2)} / {formatCapacity(limitGb, lang)}
              </span>
            </div>
            <svg
              viewBox="0 0 320 10"
              preserveAspectRatio="none"
              className="w-full h-2.5 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800"
              role="img"
              aria-label={`Max MDF: ${maxSegmentMdfGb.toFixed(2)} / ${formatCapacity(limitGb, lang)}`}
            >
              <rect
                x={0}
                y={0}
                width={(expressPct / 100) * 320}
                height={10}
                fill={expressOver ? '#DC2626' : expressNear ? '#D97706' : '#008896'}
              />
            </svg>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex items-baseline justify-between text-xs">
            <span className="font-medium text-slate-700 dark:text-slate-300">
              {lang === 'ru' ? 'Подключённые сегменты SQL' : 'Attached SQL segments'}
            </span>
            <span
              className={`font-mono num-tabular font-semibold ${
                segOver
                  ? 'text-red-700 dark:text-red-400'
                  : segNear
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {totalAttachedSegments} / {maxAttachedSegments}
            </span>
          </div>
          <svg
            viewBox="0 0 320 10"
              preserveAspectRatio="none"
            className="w-full h-2.5 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800"
            role="img"
            aria-label={`Attached SQL segments ${totalAttachedSegments} of ${maxAttachedSegments}`}
          >
            <rect
              x={0}
              y={0}
              width={(segPct / 100) * 320}
              height={10}
              fill={segOver ? '#DC2626' : segNear ? '#D97706' : '#0284C7'}
            />
          </svg>
        </div>
      </div>
    );
  }
);

SqlCapGauge.displayName = 'SqlCapGauge';
