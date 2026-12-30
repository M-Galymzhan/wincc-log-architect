'use client';

import React, { useMemo, useState } from 'react';
import { CheckCircle2, Target, TriangleAlert } from 'lucide-react';
import type { Language, TagDataType } from '../lib/types';
import type { PlanBlocker, SizingPlan } from '../lib/calculator/sizingPlan';
import { formatCapacity, formatCompactSize, formatRate, rateUnit } from '../lib/calculator/sizingHelpers';
import { formatPlural } from '../lib/i18n';
import { Modal } from './ui/Modal';
import { NumericInput } from './ui/NumericInput';

export interface PlanInput {
  source: 'project' | 'quick';
  retentionDays: number;
  /** Comfort only: data and alarm logs together. */
  maxLogs: number;
  count: number;
  dataType: TagDataType;
  cycleSec: number;
}

interface SizingPlanModalProps<Tag, Config> {
  onClose: () => void;
  lang: Language;
  projectTagCount: number;
  retentionDays: number;
  storageSizeGb: number;
  minCycleSec: number;
  /** Set for devices where the number of logs decides how much is kept. */
  logCount?: { initial: number; max: number };
  buildPlan: (input: PlanInput) => SizingPlan<Tag, Config>;
  /** Log settings of the plan as TIA Portal names them. */
  describe: (plan: SizingPlan<Tag, Config>) => { label: string; value: string }[];
  onApply: (plan: SizingPlan<Tag, Config>, input: PlanInput) => void;
}

const DATA_TYPES: TagDataType[] = ['Real', 'LReal', 'DInt', 'Int', 'Bool', 'String'];

const BLOCKERS: Record<PlanBlocker, { ru: string; en: string }> = {
  storage: {
    ru: 'архив занимает больше 85% носителя',
    en: 'the archive takes more than 85% of the medium',
  },
  rate: {
    ru: 'слишком много записей в секунду для этого устройства',
    en: 'too many records per second for this device',
  },
  log_limit: { ru: 'журнал не вмещает заданный срок', en: 'a log cannot hold the wanted retention' },
  segments: { ru: 'сегментов больше, чем рекомендуется или разрешено', en: 'more segments than recommended or allowed' },
  log_count: { ru: 'журналов больше заданного числа', en: 'more logs than the number you set' },
  tag_count: { ru: 'тегов больше, чем допускает устройство', en: 'more tags than the device allows' },
};

export function SizingPlanModal<Tag, Config>({
  onClose,
  lang,
  projectTagCount,
  retentionDays,
  storageSizeGb,
  minCycleSec,
  logCount,
  buildPlan,
  describe,
  onApply,
}: SizingPlanModalProps<Tag, Config>) {
  const isRu = lang === 'ru';
  const [input, setInput] = useState<PlanInput>({
    source: projectTagCount > 0 ? 'project' : 'quick',
    retentionDays,
    maxLogs: logCount?.initial ?? 1,
    count: Math.max(1, projectTagCount || 100),
    dataType: 'Real',
    cycleSec: Math.max(1, minCycleSec),
  });
  const patch = (next: Partial<PlanInput>) => setInput((prev) => ({ ...prev, ...next }));
  const plan = useMemo(() => buildPlan(input), [buildPlan, input]);
  const reasons = plan.blockers.map((key) => BLOCKERS[key][lang]).join(', ');
  const cycleText = `${plan.cycleSec.toLocaleString(isRu ? 'ru-RU' : 'en-US')} ${isRu ? 'с' : 's'}`;

  const rows = plan.ok
    ? [
        {
          label: isRu ? 'Цикл записи' : 'Logging cycle',
          value:
            plan.slowedTags > 0
              ? isRu
                ? `${cycleText} и дольше`
                : `${cycleText} or longer`
              : isRu
                ? 'без изменений'
                : 'unchanged',
        },
        ...describe(plan),
        {
          label: isRu ? 'Размер архива' : 'Archive size',
          value: `${formatCompactSize(plan.usedMb, lang)}, ${plan.occupancyPct.toFixed(1)}% ${isRu ? 'от' : 'of'} ${formatCapacity(storageSizeGb, lang)}`,
        },
        {
          label: isRu ? 'Нагрузка' : 'Write rate',
          value: `${formatRate(plan.ratePerSec)} ${rateUnit(lang)}`,
        },
      ]
    : [];

  return (
    <Modal
      isOpen
      onClose={onClose}
      titleId="sizing-plan-title"
      title={isRu ? 'Подобрать под срок' : 'Find settings for a retention'}
      subtitle={
        isRu
          ? 'Задайте срок хранения. Калькулятор найдёт самый быстрый цикл и настройки журналов, при которых архив поместится.'
          : 'Set the retention. The calculator finds the fastest cycle and the log settings that fit.'
      }
      icon={<Target className="w-5 h-5 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />}
      closeLabel={isRu ? 'Закрыть' : 'Close'}
      maxWidthClass="max-w-xl"
      footer={
        <div className="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
          >
            {isRu ? 'Отмена' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={!plan.ok}
            onClick={() => {
              onApply(plan, input);
              onClose();
            }}
            className="min-h-[40px] px-4 py-2 rounded-lg bg-[#00646E] hover:bg-[#004F57] text-white text-sm font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {input.source === 'quick' && projectTagCount > 0
              ? isRu
                ? 'Заменить теги и применить'
                : 'Replace tags and apply'
              : isRu
                ? 'Применить'
                : 'Apply'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <fieldset className="space-y-2">
          <legend className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5">
            {isRu ? 'Для каких тегов считать' : 'Tags to size'}
          </legend>
          {projectTagCount > 0 && (
            <label className="flex items-center gap-2 text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
              <input
                type="radio"
                name="plan-source"
                checked={input.source === 'project'}
                onChange={() => patch({ source: 'project' })}
              />
              {isRu
                ? `Мой список (${formatPlural(projectTagCount, lang, ['тег', 'тега', 'тегов'], ['tag', 'tags'])})`
                : `My list (${formatPlural(projectTagCount, lang, ['тег', 'тега', 'тегов'], ['tag', 'tags'])})`}
            </label>
          )}
          <label className="flex items-center gap-2 text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
            <input
              type="radio"
              name="plan-source"
              checked={input.source === 'quick'}
              onChange={() => patch({ source: 'quick' })}
            />
            {isRu ? 'Списка пока нет, знаю только количество' : 'No list yet, I only know the number'}
          </label>
        </fieldset>

        {input.source === 'quick' && (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <NumericInput
              id="plan-count"
              label={isRu ? 'Тегов' : 'Tags'}
              value={input.count}
              min={1}
              max={100000}
              integer
              onChange={(count) => patch({ count })}
            />
            <div className="flex flex-col gap-1">
              <label htmlFor="plan-type" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                {isRu ? 'Тип данных' : 'Data type'}
              </label>
              <select
                id="plan-type"
                value={input.dataType}
                onChange={(e) => patch({ dataType: e.target.value as TagDataType })}
                className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
              >
                {DATA_TYPES.map((type) => (
                  <option key={type}>{type}</option>
                ))}
              </select>
            </div>
            <NumericInput
              id="plan-cycle"
              label={isRu ? 'Желаемый цикл' : 'Wanted cycle'}
              value={input.cycleSec}
              min={minCycleSec}
              max={86400}
              unit={isRu ? 'с' : 's'}
              onChange={(cycleSec) => patch({ cycleSec })}
            />
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <NumericInput
            id="plan-retention"
            label={isRu ? 'Хранить' : 'Keep for'}
            value={input.retentionDays}
            min={1}
            max={36500}
            integer
            unit={isRu ? 'дн' : 'd'}
            onChange={(days) => patch({ retentionDays: days })}
          />
          {logCount && (
            <NumericInput
              id="plan-logs"
              label={isRu ? 'Журналов не больше' : 'At most this many logs'}
              value={input.maxLogs}
              min={1}
              max={logCount.max}
              integer
              helperText={isRu ? 'Вместе с журналами тревог' : 'Alarm logs included'}
              onChange={(maxLogs) => patch({ maxLogs })}
            />
          )}
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          {isRu
            ? `Носитель: ${formatCapacity(storageSizeGb, lang)}, меняется в блоке «Носитель архива». Тревоги берутся из проекта.`
            : `Medium: ${formatCapacity(storageSizeGb, lang)}, set in "Storage Medium". Alarms are taken from the project.`}
        </p>

        <div
          id="plan-result"
          aria-live="polite"
          className={`rounded-lg border p-3 space-y-3 ${
            plan.ok
              ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30'
              : 'border-red-300 dark:border-red-800/70 bg-red-50 dark:bg-red-950/35'
          }`}
        >
          <p className="flex items-start gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            {plan.ok ? (
              <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
            ) : (
              <TriangleAlert className="w-4 h-4 mt-0.5 shrink-0 text-red-700 dark:text-red-400" aria-hidden="true" />
            )}
            <span>
              {!plan.ok
                ? isRu
                  ? `Подобрать не удалось: ${reasons}.`
                  : `No settings found: ${reasons}.`
                : plan.slowedTags > 0
                  ? isRu
                    ? `Поместится, если писать реже. С исходным циклом ${reasons}.`
                    : `Fits with slower logging. With the original cycle: ${reasons}.`
                  : isRu
                    ? 'Поместится с текущими циклами.'
                    : 'Fits with the current cycles.'}
            </span>
          </p>

          {rows.length > 0 && (
            <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
              {rows.map((row) => (
                <React.Fragment key={row.label}>
                  <dt className="text-slate-600 dark:text-slate-400">{row.label}</dt>
                  <dd className="font-semibold num-tabular text-slate-900 dark:text-slate-100">{row.value}</dd>
                </React.Fragment>
              ))}
            </dl>
          )}

          {plan.ok && plan.slowedTags > 0 && (
            <p className="text-xs text-slate-700 dark:text-slate-300">
              {isRu
                ? `Цикл изменится у ${formatPlural(plan.slowedTags, lang, ['тега', 'тегов', 'тегов'], ['tag', 'tags'])}. Проверьте, что для процесса этого достаточно.`
                : `The cycle changes for ${formatPlural(plan.slowedTags, lang, ['тега', 'тегов', 'тегов'], ['tag', 'tags'])}. Make sure it is fast enough for the process.`}
              {plan.storageGbForWantedCycles !== null &&
                (isRu
                  ? ` Без смены циклов нужен носитель от ${formatCapacity(plan.storageGbForWantedCycles, lang)}.`
                  : ` To keep the cycles you need a medium of at least ${formatCapacity(plan.storageGbForWantedCycles, lang)}.`)}
            </p>
          )}
          {!plan.ok && (
            <p className="text-xs text-slate-700 dark:text-slate-300">
              {isRu
                ? 'Проверены циклы до 1 часа. Уменьшите срок или число тегов, возьмите носитель больше или пишите часть тегов по изменению.'
                : 'Cycles up to 1 hour were tried. Use a shorter retention, fewer tags or a larger medium, or log some tags on change.'}
            </p>
          )}
          {plan.ownRetentionLogs.length > 0 && (
            <p className="text-xs text-slate-700 dark:text-slate-300">
              {isRu
                ? `Со своим сроком, он не меняется: ${plan.ownRetentionLogs.join(', ')}.`
                : `Own retention, left as it is: ${plan.ownRetentionLogs.join(', ')}.`}
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
}
