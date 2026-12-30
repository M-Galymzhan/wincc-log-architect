'use client';

import React from 'react';
import { Language } from '../../lib/types';
import { formatCompactSize, formatGb } from '../../lib/calculator/sizingHelpers';

interface FlashWearChartProps {
  storageSizeGb: number;
  dailyWrittenGb: number;
  activePeCycles: number;
  lang: Language;
}

const NAND_BENCHMARKS = [
  { key: 'slc', label: 'SLC (60k)', pe: 60000 },
  { key: 'pslc', label: 'pSLC (20k)', pe: 20000 },
  { key: 'mlc', label: 'MLC (3k)', pe: 3000 },
  { key: 'tlc', label: '3D TLC (1k)', pe: 1000 },
  { key: 'qlc', label: 'QLC (300)', pe: 300 },
];

/**
 * Native SVG horizontal comparison chart of projected Flash endurance (years, capped at 30y)
 * across industrial and consumer NAND tiers at the current daily write workload.
 */
export const FlashWearChart: React.FC<FlashWearChartProps> = React.memo(
  ({ storageSizeGb, dailyWrittenGb, activePeCycles, lang }) => {
    const safeCap = Math.max(0.1, storageSizeGb);
    const maxScaleYears = 30;

    // The 2 GB SIMATIC card has its own figure in the data sheet and matches no NAND class
    const tiers = NAND_BENCHMARKS.some((tier) => tier.pe === activePeCycles)
      ? NAND_BENCHMARKS
      : [
          {
            key: 'datasheet',
            label: `${lang === 'ru' ? 'Карта' : 'Card'} (${Math.round(activePeCycles / 1000)}k)`,
            pe: activePeCycles,
          },
          ...NAND_BENCHMARKS,
        ];
    const chartHeight = tiers.length * 22 + 12;

    const rows = tiers.map((tier) => {
      const years =
        dailyWrittenGb > 0
          ? Math.min(maxScaleYears, (safeCap * tier.pe) / (dailyWrittenGb * 365))
          : maxScaleYears;
      const isActive = tier.pe === activePeCycles;
      return { ...tier, years, isActive };
    });

    const chartLabel =
      lang === 'ru'
        ? 'Сравнение ресурса Flash по типам памяти (годы)'
        : 'Projected Flash lifespan by NAND class (years)';

    return (
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            {lang === 'ru' ? 'Ресурс Flash, оценка' : 'Flash lifespan, estimate'}
          </span>
          <span className="text-xs font-mono num-tabular text-slate-600 dark:text-slate-400">
            {dailyWrittenGb >= 0.01
              ? `${formatGb(dailyWrittenGb, lang)}/${lang === 'ru' ? 'сут' : 'd'}`
              : `${formatCompactSize(dailyWrittenGb * 1024, lang)}/${lang === 'ru' ? 'сут' : 'd'}`}
          </span>
        </div>

        <svg
          viewBox={`0 0 340 ${chartHeight}`}
          className="w-full h-auto"
          role="img"
          aria-label={chartLabel}
        >
          {/* 5-year industrial threshold dashed marker */}
          <line
            x1={84 + (5 / maxScaleYears) * 196}
            y1={4}
            x2={84 + (5 / maxScaleYears) * 196}
            y2={chartHeight - 6}
            stroke="currentColor"
            className="text-slate-300 dark:text-slate-700"
            strokeWidth={1}
            strokeDasharray="3 2"
          />

          {rows.map((row, idx) => {
            const y = 8 + idx * 22;
            const barWidth = Math.max(4, (row.years / maxScaleYears) * 196);
            const barColor = row.isActive
              ? row.years < 3
                ? '#DC2626'
                : row.years < 5
                ? '#D97706'
                : '#008896'
              : row.years < 3
              ? '#FCA5A5'
              : '#94A3B8';

            return (
              <g key={row.key}>
                <text
                  x={0}
                  y={y + 11}
                  fontSize="10"
                  fontWeight={row.isActive ? '700' : '500'}
                  fill="currentColor"
                  className={
                    row.isActive
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }
                >
                  {row.label}
                </text>
                <rect
                  x={84}
                  y={y + 1}
                  width={196}
                  height={12}
                  rx={3}
                  fill="currentColor"
                  className="text-slate-100 dark:text-slate-800"
                />
                <rect x={84} y={y + 1} width={barWidth} height={12} rx={3} fill={barColor} />
                <text
                  x={288}
                  y={y + 11}
                  fontSize="10"
                  fontFamily="var(--font-mono)"
                  fontWeight={row.isActive ? '700' : '500'}
                  fill="currentColor"
                  className={
                    row.isActive
                      ? 'text-slate-900 dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }
                >
                  {row.years >= 30 ? '30+' : row.years.toFixed(1)} {lang === 'ru' ? 'лет' : 'y'}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
    );
  }
);

FlashWearChart.displayName = 'FlashWearChart';
