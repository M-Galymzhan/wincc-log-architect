'use client';

import React from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import { Language } from '../../lib/types';

interface WarningsPanelProps {
  warnings: string[];
  lang: Language;
}

export const WarningsPanel: React.FC<WarningsPanelProps> = React.memo(({ warnings, lang }) => {
  if (warnings.length === 0) {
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

  return (
    <div className="space-y-2" role="region" aria-label={lang === 'ru' ? 'Предупреждения' : 'Warnings'}>
      {warnings.map((warn, idx) => {
        const isCritical =
          /критично|превышен|critical|exceeded|нарушено/i.test(warn);
        return (
          <div
            key={idx}
            className={`p-3 rounded-lg border flex items-start gap-2.5 text-xs leading-relaxed ${
              isCritical
                ? 'border-red-300 dark:border-red-800/70 bg-red-50 dark:bg-red-950/35 text-red-900 dark:text-red-200'
                : 'border-amber-300 dark:border-amber-800/70 bg-amber-50 dark:bg-amber-950/35 text-amber-950 dark:text-amber-200'
            }`}
          >
            {isCritical ? (
              <ShieldAlert className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <span>{warn}</span>
          </div>
        );
      })}
    </div>
  );
});

WarningsPanel.displayName = 'WarningsPanel';
