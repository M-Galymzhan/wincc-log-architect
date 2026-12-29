'use client';

import React from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { EngineIssue, Language } from '../../lib/types';

interface WarningsPanelProps {
  issues: EngineIssue[];
  lang: Language;
}

/** Colour of the main result: any critical issue makes it red, any other remark makes it amber. */
export function statusFromIssues(issues: EngineIssue[]): 'safe' | 'warning' | 'critical' {
  if (issues.some((issue) => issue.severity === 'critical')) return 'critical';
  return issues.length > 0 ? 'warning' : 'safe';
}

export const WarningsPanel: React.FC<WarningsPanelProps> = React.memo(({ issues, lang }) => {
  if (issues.length === 0) {
    return (
      <div className="p-3.5 rounded-lg border border-emerald-300 dark:border-emerald-800/70 bg-emerald-50 dark:bg-emerald-950/30 flex items-center gap-2.5">
        <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
        <p className="text-xs font-medium text-emerald-900 dark:text-emerald-200">
          {lang === 'ru'
            ? 'Параметры в пределах ограничений Siemens.'
            : 'Configuration is within Siemens system limits.'}
        </p>
      </div>
    );
  }

  const sorted = [
    ...issues.filter((issue) => issue.severity === 'critical'),
    ...issues.filter((issue) => issue.severity !== 'critical'),
  ];

  return (
    <div className="space-y-2" role="region" aria-label={lang === 'ru' ? 'Предупреждения' : 'Warnings'}>
      {sorted.map((issue) => {
        const isCritical = issue.severity === 'critical';
        const Icon = isCritical ? ShieldAlert : AlertTriangle;
        return (
          <div
            key={issue.message}
            className={`p-3 rounded-lg border flex items-start gap-2.5 text-xs leading-relaxed ${
              isCritical
                ? 'border-red-300 dark:border-red-800/70 bg-red-50 dark:bg-red-950/35 text-red-900 dark:text-red-200'
                : 'border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/35 text-amber-950 dark:text-amber-200'
            }`}
          >
            <Icon
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                isCritical ? 'text-red-700 dark:text-red-400' : 'text-amber-700 dark:text-amber-400'
              }`}
              aria-hidden="true"
            />
            <span className="min-w-0 break-words">
              <span className="sr-only">
                {isCritical
                  ? lang === 'ru'
                    ? 'Критично: '
                    : 'Critical: '
                  : lang === 'ru'
                    ? 'Внимание: '
                    : 'Warning: '}
              </span>
              {issue.message}
            </span>
          </div>
        );
      })}
    </div>
  );
});

WarningsPanel.displayName = 'WarningsPanel';
