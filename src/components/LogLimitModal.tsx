'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, HardDrive, TriangleAlert } from 'lucide-react';
import type { CalculatedLogItem, Language } from '../lib/types';
import { checkLogLimits } from '../lib/calculator/logLimitCheck';
import { WorstCase, describeWorstCase } from '../lib/calculator/worstCase';
import { formatRetention } from '../lib/calculator/common';
import { TIA_DEFAULT_MAX_LOG_MB } from '../lib/calculator/siemensLimits';
import { formatCapacity } from '../lib/calculator/sizingHelpers';
import { Modal } from './ui/Modal';
import { NumericInput } from './ui/NumericInput';

interface LogLimitModalProps {
  onClose: () => void;
  logItems: CalculatedLogItem[];
  storageSizeGb: number;
  /** Worst case of the data logs by log id. */
  worst: Map<string, WorstCase>;
  lang: Language;
  /** An empty object removes the limits from the project. */
  onSave: (limits: Record<string, number>) => void;
}

export const LogLimitModal: React.FC<LogLimitModalProps> = ({
  onClose,
  logItems,
  storageSizeGb,
  worst,
  lang,
  onSave,
}) => {
  const isRu = lang === 'ru';
  const [limits, setLimits] = useState<Record<string, number>>({});
  const check = useMemo(
    () =>
      checkLogLimits(
        logItems.map((log) => ({ ...log, tiaMaxLogMb: limits[log.id] ?? log.tiaMaxLogMb })),
        storageSizeGb
      ),
    [logItems, limits, storageSizeGb]
  );
  const size = (mb: number) => `${Math.round(mb).toLocaleString(isRu ? 'ru-RU' : 'en-US')} ${isRu ? 'МБ' : 'MB'}`;
  const worstLimit = (row: { id: string; neededMb: number }) =>
    Math.ceil(Math.max(row.neededMb, worst.get(row.id)?.sizeMb ?? 0));
  const hasWorst = check.rows.some((row) => worstLimit(row) > row.neededMb);
  const shortLogs = check.rows.filter((row) => row.tooSmall);
  const isSaved = logItems.some((log) => log.tiaMaxLogMb !== undefined);
  const isGood = check.status === 'ok' && shortLogs.length === 0;

  const verdict = {
    ok:
      shortLogs.length > 0
        ? isRu
          ? `Журналы поместятся, но весь срок не сохранят: ${shortLogs.map((row) => row.name).join(', ')}.`
          : `The logs fit, but these will not keep the full retention: ${shortLogs.map((row) => row.name).join(', ')}.`
        : isRu
          ? 'Все журналы поместятся, даже если дорастут до пределов.'
          : 'All logs fit, even at their limits.',
    tight: isRu
      ? 'Журналы поместятся, но свободного места почти не останется.'
      : 'The logs fit, but almost no space is left.',
    overflow: isRu
      ? 'Носитель может заполниться: пределы журналов вместе больше его объёма.'
      : 'The medium can fill up: the log limits together exceed its size.',
  }[check.status];

  return (
    <Modal
      isOpen
      onClose={onClose}
      titleId="log-limit-title"
      title={isRu ? 'Заполнится ли носитель' : 'Will the medium fill up?'}
      subtitle={
        isRu
          ? 'Введите «Maximum log size» каждого журнала из TIA Portal.'
          : 'Enter the "Maximum log size" of each log from TIA Portal.'
      }
      icon={<HardDrive className="w-5 h-5 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />}
      closeLabel={isRu ? 'Закрыть' : 'Close'}
      maxWidthClass="max-w-xl"
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          {isSaved && (
            <button
              type="button"
              onClick={() => {
                onSave({});
                onClose();
              }}
              className="min-h-[40px] px-3 py-2 rounded-lg text-red-700 dark:text-red-400 text-sm font-medium cursor-pointer"
            >
              {isRu ? 'Убрать пределы' : 'Remove limits'}
            </button>
          )}
          <button
            type="button"
            onClick={() => setLimits(Object.fromEntries(check.rows.map((row) => [row.id, row.neededMb])))}
            disabled={check.rows.length === 0}
            className="min-h-[40px] px-3 py-2 rounded-lg border border-[#00646E]/40 dark:border-[#22C4D6]/40 text-[#00646E] dark:text-[#22C4D6] text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {isRu ? 'Подставить расчётные' : 'Use calculated sizes'}
          </button>
          {hasWorst && (
            <button
              type="button"
              onClick={() => setLimits(Object.fromEntries(check.rows.map((row) => [row.id, worstLimit(row)])))}
              className="min-h-[40px] px-3 py-2 rounded-lg border border-amber-600/50 dark:border-amber-400/50 text-amber-800 dark:text-amber-300 text-sm font-semibold cursor-pointer"
            >
              {isRu ? 'По худшему случаю' : 'Use the worst case'}
            </button>
          )}
          <button
            type="button"
            disabled={check.rows.length === 0}
            onClick={() => {
              onSave(Object.fromEntries(check.rows.map((row) => [row.id, row.limitMb])));
              onClose();
            }}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#00646E] hover:bg-[#004F57] text-white text-sm font-semibold cursor-pointer disabled:opacity-50"
          >
            {isRu ? 'Сохранить в проект' : 'Save to the project'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {check.rows.length === 0 ? (
          <p className="text-sm text-slate-700 dark:text-slate-300">
            {isRu ? 'В проекте нет журналов с записями.' : 'The project has no logs with entries.'}
          </p>
        ) : (
          <>
            <div
              id="limit-result"
              aria-live="polite"
              className={`rounded-lg border p-3 space-y-1.5 ${
                check.status === 'overflow'
                  ? 'border-red-300 dark:border-red-800/70 bg-red-50 dark:bg-red-950/35'
                  : isGood
                    ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30'
                    : 'border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30'
              }`}
            >
              <p className="flex items-start gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                {isGood ? (
                  <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                )}
                <span>{verdict}</span>
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                {isRu
                  ? `Сумма пределов ${size(check.limitsMb)}, на носителе ${formatCapacity(storageSizeGb, lang)} около ${size(check.capacityMb)}. При нагрузке проекта журналы займут ${size(check.expectedMb)}.`
                  : `The limits add up to ${size(check.limitsMb)}; a ${formatCapacity(storageSizeGb, lang)} medium holds about ${size(check.capacityMb)}. With the load of the project the logs take ${size(check.expectedMb)}.`}
              </p>
              {!check.recommendedFits && (
                <p className="text-xs text-slate-700 dark:text-slate-300">
                  {isRu
                    ? `Чтобы сохранить весь срок, нужно ${size(check.neededMb)}: возьмите носитель больше или воспользуйтесь кнопкой «Подобрать под срок».`
                    : `Keeping the full retention takes ${size(check.neededMb)}: use a larger medium or "Find settings for a retention".`}
                </p>
              )}
            </div>

            <ul className="space-y-3">
              {check.rows.map((row) => {
                const worstLine = describeWorstCase(worst.get(row.id), row, lang);
                return (
                <li
                  key={row.id}
                  className="grid grid-cols-1 sm:grid-cols-[1fr_10rem] gap-2 sm:items-center rounded-lg border border-slate-200 dark:border-slate-800 p-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold break-words text-slate-900 dark:text-slate-100">{row.name}</p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      {isRu
                        ? `По расчёту на ${row.retentionDays} дн нужно ${size(row.neededMb)}.`
                        : `${row.retentionDays} d need ${size(row.neededMb)}.`}
                    </p>
                    {row.tooSmall && (
                      <p className="text-xs font-semibold text-amber-800 dark:text-amber-300">
                        {isRu
                          ? `Предел мал: сохранится около ${formatRetention(row.keptDays, 'ru')}.`
                          : `Limit too small: about ${formatRetention(row.keptDays, 'en')} will be kept.`}
                      </p>
                    )}
                    {worstLine && (
                      <p className={`text-xs ${worstLine.tooSmall ? 'text-amber-800 dark:text-amber-300' : 'text-slate-600 dark:text-slate-400'}`}>
                        {worstLine.text}
                      </p>
                    )}
                  </div>
                  <NumericInput
                    ariaLabel={isRu ? `Предел журнала ${row.name}` : `Limit of ${row.name}`}
                    value={row.limitMb}
                    min={1}
                    max={4194304}
                    integer
                    unit={isRu ? 'МБ' : 'MB'}
                    onChange={(value) => setLimits((prev) => ({ ...prev, [row.id]: value }))}
                  />
                </li>
                );
              })}
            </ul>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {isRu
                ? `Для журнала без сохранённого предела подставлено ${TIA_DEFAULT_MAX_LOG_MB} МБ: столько TIA Portal V19 задаёт новому журналу. Другие файлы на носителе не учтены.`
                : `A log without a saved limit shows ${TIA_DEFAULT_MAX_LOG_MB} MB, the value TIA Portal V19 gives a new log. Other files on the medium are not counted.`}
            </p>
          </>
        )}
      </div>
    </Modal>
  );
};
