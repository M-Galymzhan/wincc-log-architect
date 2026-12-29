'use client';

import React, { useState } from 'react';
import { ChevronUp, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Language } from '../../lib/types';
import { Drawer } from '../ui/Drawer';

interface WorkbenchLayoutProps {
  lang: Language;
  children: React.ReactNode;
  kpiRail: React.ReactNode;
  mobileSummaryPrimaryLabel: string;
  mobileSummaryPrimaryValue: string;
  mobileSummarySecondaryLabel: string;
  mobileSummarySecondaryValue: string;
  warningCount: number;
}

/**
 * Swiss/CAD asymmetric two-column layout:
 * - Desktop (>= 1280px): Configuration & tables on left; sticky 360-410px KPI & SVG chart rail on right.
 * - Smaller screens: Full-width configuration + compact sticky bottom bar expanding into full KPI drawer.
 */
export const WorkbenchLayout: React.FC<WorkbenchLayoutProps> = ({
  lang,
  children,
  kpiRail,
  mobileSummaryPrimaryLabel,
  mobileSummaryPrimaryValue,
  mobileSummarySecondaryLabel,
  mobileSummarySecondaryValue,
  warningCount,
}) => {
  const [isMobileRailOpen, setIsMobileRailOpen] = useState(false);

  return (
    <>
      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_360px] min-[1400px]:grid-cols-[minmax(0,1fr)_410px] gap-6 items-start pb-20 xl:pb-0">
        <div className="min-w-0 space-y-5">{children}</div>

        <aside
          aria-label={lang === 'ru' ? 'Итоговые результаты расчета' : 'Live calculation summary'}
          className="hidden xl:block sticky top-[76px] space-y-4 max-h-[calc(100vh-92px)] overflow-y-auto pr-0.5"
        >
          {kpiRail}
        </aside>
      </div>

      {/* Mobile sticky bottom KPI bar (< 1280px) */}
      <div className="xl:hidden fixed bottom-0 inset-x-0 z-30 bg-white dark:bg-[#111827] border-t border-slate-300 dark:border-slate-700 px-3 py-2 shadow-lg no-print">
        <div className="max-w-3xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="min-w-0">
              <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                {mobileSummaryPrimaryLabel}
              </div>
              <div className="text-sm font-bold font-mono num-tabular text-slate-900 dark:text-white truncate">
                {mobileSummaryPrimaryValue}
              </div>
            </div>
            <div className="h-7 w-px bg-slate-200 dark:bg-slate-700 shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                {mobileSummarySecondaryLabel}
              </div>
              <div className="text-sm font-bold font-mono num-tabular text-[#00646E] dark:text-[#22C4D6] truncate">
                {mobileSummarySecondaryValue}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsMobileRailOpen(true)}
            className="min-h-[44px] px-3.5 py-2 rounded-lg bg-[#00646E] hover:bg-[#004F57] text-white text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
          >
            {warningCount > 0 ? (
              <AlertTriangle className="w-4 h-4 text-amber-300" aria-hidden="true" />
            ) : (
              <CheckCircle2 className="w-4 h-4 text-emerald-300" aria-hidden="true" />
            )}
            <span>
              {lang === 'ru' ? 'Итоги' : 'Summary'}
              {warningCount > 0 ? ` (${warningCount})` : ''}
            </span>
            <ChevronUp className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      <Drawer
        isOpen={isMobileRailOpen}
        onClose={() => setIsMobileRailOpen(false)}
        titleId="mobile-kpi-drawer-title"
        title={lang === 'ru' ? 'Результаты расчета и графики' : 'Calculation Summary & Charts'}
        closeLabel={lang === 'ru' ? 'Закрыть сводку' : 'Close summary'}
        widthClass="max-w-md"
      >
        <div className="space-y-4">{kpiRail}</div>
      </Drawer>
    </>
  );
};
