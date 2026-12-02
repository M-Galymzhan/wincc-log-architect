'use client';

import React from 'react';
import { Language } from '../../lib/types';

interface SqlCapGaugeProps {
  maxSegmentMdfGb: number;
  isExpress: boolean;
  totalAttachedSegments: number;
  maxAttachedSegments?: number;
  lang: Language;
}

/**
 * Native SVG gauge comparing largest .mdf segment against SQL Server Express 10 GB limit
 * and attached segment count against Siemens recommended 200-segment ceiling.
 */
export const SqlCapGauge: React.FC<SqlCapGaugeProps> = React.memo(
  ({
    maxSegmentMdfGb,
    isExpress,
    totalAttachedSegments,
    maxAttachedSegments = 200,
    lang,
  }) => {
    const expressPct = Math.min(100, (maxSegmentMdfGb / 10) * 100);
    const expressOver = isExpress && maxSegmentMdfGb > 10;
    const segPct = Math.min(100, (totalAttachedSegments / maxAttachedSegments) * 100);
    const segOver = totalAttachedSegments > maxAttachedSegments;

    return (
      <div className="space-y-3">
        {isExpress && (
          <div className="space-y-1.5">
            <div className="flex items-baseline justify-between text-xs">
              <span className="font-medium text-slate-700 dark:text-slate-300">
                {lang === 'ru' ? 'Макс. сегмент .mdf (лимит Express 10 GB)' : 'Max .mdf segment (Express 10 GB cap)'}
              </span>
              <span
                className={`font-mono num-tabular font-semibold ${
                  expressOver
                    ? 'text-red-700 dark:text-red-400'
                    : maxSegmentMdfGb > 8.5
                    ? 'text-amber-700 dark:text-amber-400'
                    : 'text-emerald-700 dark:text-emerald-400'
                }`}
              >
                {maxSegmentMdfGb.toFixed(2)} / 10 GB
              </span>
            </div>
            <svg
              viewBox="0 0 320 10"
              className="w-full h-2.5 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800"
              role="img"
              aria-label={`Max MDF segment ${maxSegmentMdfGb.toFixed(2)} of 10 GB`}
            >
              <rect
                x={0}
                y={0}
                width={(expressPct / 100) * 320}
                height={10}
                fill={expressOver ? '#DC2626' : maxSegmentMdfGb > 8.5 ? '#D97706' : '#008896'}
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
                  : totalAttachedSegments > 150
                  ? 'text-amber-700 dark:text-amber-400'
                  : 'text-slate-900 dark:text-slate-100'
              }`}
            >
              {totalAttachedSegments} / {maxAttachedSegments}
            </span>
          </div>
          <svg
            viewBox="0 0 320 10"
            className="w-full h-2.5 rounded-full overflow-hidden bg-slate-200 dark:bg-slate-800"
            role="img"
            aria-label={`Attached SQL segments ${totalAttachedSegments} of ${maxAttachedSegments}`}
          >
            <rect
              x={0}
              y={0}
              width={(segPct / 100) * 320}
              height={10}
              fill={segOver ? '#DC2626' : totalAttachedSegments > 150 ? '#D97706' : '#0284C7'}
            />
          </svg>
        </div>
      </div>
    );
  }
);

SqlCapGauge.displayName = 'SqlCapGauge';
