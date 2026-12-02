'use client';

import React from 'react';
import { Copy, Check, ShieldCheck, AlertTriangle, ShieldAlert } from 'lucide-react';
import { Isa18AlarmAssessment, Language } from '../../lib/types';
import { useCopyFeedback } from '../../hooks/useCopyFeedback';

interface KpiMetricCardProps {
  label: string;
  value: string;
  sublabel?: string;
  status?: 'neutral' | 'safe' | 'warning' | 'critical';
  copyText?: string;
  lang: Language;
}

export const KpiMetricCard: React.FC<KpiMetricCardProps> = React.memo(
  ({ label, value, sublabel, status = 'neutral', copyText: textToCopy, lang }) => {
    const { copiedId, copyText } = useCopyFeedback();

    const borderClass =
      status === 'critical'
        ? 'border-red-300 dark:border-red-800/80'
        : status === 'warning'
          ? 'border-amber-300 dark:border-amber-800/80'
          : status === 'safe'
            ? 'border-emerald-300 dark:border-emerald-800/80'
            : 'border-slate-200 dark:border-slate-800';

    const valueClass =
      status === 'critical'
        ? 'text-red-700 dark:text-red-400'
        : status === 'warning'
          ? 'text-amber-700 dark:text-amber-400'
          : status === 'safe'
            ? 'text-emerald-700 dark:text-emerald-400'
            : 'text-slate-900 dark:text-white';

    return (
      <div className={`workbench-panel p-4 border ${borderClass}`}>
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-600 dark:text-slate-400">{label}</div>
            <div className={`mt-1 text-2xl font-bold font-mono num-tabular tracking-tight ${valueClass}`}>
              {value}
            </div>
            {sublabel && (
              <div className="mt-1 text-xs text-slate-600 dark:text-slate-400">{sublabel}</div>
            )}
          </div>
          {textToCopy && (
            <button
              type="button"
              onClick={() => copyText(textToCopy, 'kpi')}
              aria-label={lang === 'ru' ? `Копировать ${label}` : `Copy ${label}`}
              className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
            >
              {copiedId === 'kpi' ? (
                <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>
      </div>
    );
  }
);

KpiMetricCard.displayName = 'KpiMetricCard';

export interface KpiStatItem {
  label: string;
  value: string;
  tone?: 'default' | 'accent' | 'warning' | 'critical' | 'safe';
}

export const KpiStatGrid: React.FC<{ items: KpiStatItem[] }> = React.memo(({ items }) => (
  <div className="grid grid-cols-2 gap-2.5">
    {items.map((item, idx) => {
      const toneClass =
        item.tone === 'critical'
          ? 'text-red-700 dark:text-red-400'
          : item.tone === 'warning'
            ? 'text-amber-700 dark:text-amber-400'
            : item.tone === 'safe'
              ? 'text-emerald-700 dark:text-emerald-400'
              : item.tone === 'accent'
                ? 'text-[#00646E] dark:text-[#22C4D6]'
                : 'text-slate-900 dark:text-slate-100';

      return (
        <div
          key={idx}
          className="workbench-panel px-3 py-2.5 flex flex-col justify-between min-w-0"
        >
          <span className="text-[11px] text-slate-600 dark:text-slate-400 leading-tight">
            {item.label}
          </span>
          <span className={`mt-1 text-sm font-bold font-mono num-tabular truncate ${toneClass}`}>
            {item.value}
          </span>
        </div>
      );
    })}
  </div>
));

KpiStatGrid.displayName = 'KpiStatGrid';

export const Isa18StatusCard: React.FC<{
  assessment?: Isa18AlarmAssessment;
  lang: Language;
}> = React.memo(({ assessment, lang }) => {
  if (!assessment || assessment.totalAlarmsPerDay <= 0) return null;

  const styleMap = {
    acceptable: {
      box: 'border-emerald-300 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-200',
      icon: <ShieldCheck className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />,
    },
    manageable: {
      box: 'border-sky-300 dark:border-sky-800/70 bg-sky-50 dark:bg-sky-950/30 text-sky-950 dark:text-sky-200',
      icon: <ShieldCheck className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />,
    },
    demanding: {
      box: 'border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/35 text-amber-950 dark:text-amber-200',
      icon: <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />,
    },
    overload: {
      box: 'border-red-300 dark:border-red-800/70 bg-red-50 dark:bg-red-950/35 text-red-950 dark:text-red-200',
      icon: <ShieldAlert className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />,
    },
  }[assessment.status];

  return (
    <div className={`p-3 rounded-lg border flex items-start gap-2.5 text-xs ${styleMap.box}`}>
      {styleMap.icon}
      <div className="min-w-0 space-y-0.5">
        <div className="flex items-center justify-between gap-2 font-semibold">
          <span>ISA-18.2: {lang === 'ru' ? assessment.labelRu : assessment.labelEn}</span>
          <span className="font-mono num-tabular shrink-0">
            {assessment.alarmsPerHour.toFixed(1)}/{lang === 'ru' ? 'ч' : 'h'}
          </span>
        </div>
        <p className="leading-relaxed opacity-90">
          {lang === 'ru' ? assessment.descRu : assessment.descEn}
        </p>
      </div>
    </div>
  );
});

Isa18StatusCard.displayName = 'Isa18StatusCard';
