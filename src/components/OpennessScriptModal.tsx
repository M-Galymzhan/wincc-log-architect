'use client';

import React, { useMemo, useState } from 'react';
import { Download, FileCode2 } from 'lucide-react';
import type { CalculatedLogItem, Language, UnifiedConfig, UnifiedTag } from '../lib/types';
import { downloadFile } from '../lib/tiaExporter';
import { OPENNESS_SCRIPT_NAME, buildOpennessPlan, generateOpennessScript } from '../lib/tiaOpenness';
import { withWorstCase, worstCaseLogs } from '../lib/calculator/worstCase';
import { Modal } from './ui/Modal';

interface OpennessScriptModalProps {
  isOpen: boolean;
  onClose: () => void;
  tags: UnifiedTag[];
  config: UnifiedConfig;
  logItems: CalculatedLogItem[];
  lang: Language;
  onDownloaded: () => void;
}

const ADMIN_COMMAND = `powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\\Downloads\\${OPENNESS_SCRIPT_NAME}"`;

export const OpennessScriptModal: React.FC<OpennessScriptModalProps> = ({
  isOpen,
  onClose,
  tags,
  config,
  logItems,
  lang,
  onDownloaded,
}) => {
  const isRu = lang === 'ru';
  const [isWorst, setIsWorst] = useState(false);
  const worstItems = useMemo(() => withWorstCase(logItems, worstCaseLogs(tags, config)), [tags, config, logItems]);
  const hasWorst = worstItems.some((item, index) => item !== logItems[index]);
  const plan = useMemo(
    () => buildOpennessPlan(tags, config, isWorst ? worstItems : logItems),
    [tags, config, logItems, worstItems, isWorst]
  );
  const num = (value: number) => value.toLocaleString(isRu ? 'ru-RU' : 'en-US');
  const isEmpty = plan.dataLogs.length + plan.alarmLogs.length === 0;

  const steps = isRu
    ? [
        'Сделайте копию проекта и откройте её в TIA Portal V19.',
        'Если теги связаны с ПЛК, сначала импортируйте их файлом Excel в HMI tags → Show all tags. Для строк с количеством xN включите при экспорте «Развернуть Кол-во». Теги, которых нет в проекте, скрипт создаст как внутренние.',
        'Нажмите на скачанный файл правой кнопкой и выберите «Выполнить с помощью PowerShell».',
        'В окне «Openness access» нажмите Yes, проверьте имя проекта и подтвердите изменения.',
        'В Runtime settings → Storage system выберите основную базу для тегов и для тревог на том же носителе, что и журналы.',
        'Проверьте HMI → Logs, скомпилируйте и сохраните проект сами: скрипт его не сохраняет.',
      ]
    : [
        'Make a copy of the project and open it in TIA Portal V19.',
        'If the tags belong to a PLC, import them from the Excel file in HMI tags → Show all tags first. For rows with quantity xN turn on "Expand Qty" in the export. Tags missing in the project are created as internal ones.',
        'Right-click the downloaded file and choose "Run with PowerShell".',
        'Press Yes in the "Openness access" window, check the project name and confirm the changes.',
        'In Runtime settings → Storage system set the main database for tags and for alarms to the same medium as the logs.',
        'Check HMI → Logs, compile and save the project yourself: the script does not save it.',
      ];

  const { notes } = plan;
  const remarks = [
    !notes.verifiedDevice &&
      (isRu
        ? 'Скрипт проверен на Unified Comfort. На Unified Basic и PC Runtime он ещё не проверялся.'
        : 'The script was checked on Unified Comfort. It has not been checked on Unified Basic and PC Runtime yet.'),
    notes.roundedCycles > 0 &&
      (isRu
        ? `Циклы, не кратные 0,5 с, округлены: TIA Portal их не принимает. Тегов: ${num(notes.roundedCycles)}.`
        : `Cycles that are not a multiple of 0.5 s were rounded: TIA Portal does not accept them. Tags: ${num(notes.roundedCycles)}.`),
    notes.auditTrail &&
      (isRu ? 'Audit Trail не переносится, настройте его вручную.' : 'The Audit Trail is not transferred, set it up manually.'),
    notes.aggregation > 0 &&
      (isRu
        ? `Агрегация не переносится. Тегов с агрегацией: ${num(notes.aggregation)}.`
        : `Aggregation is not transferred. Tags with aggregation: ${num(notes.aggregation)}.`),
    notes.tagLimits > 0 &&
      (isRu
        ? `Настройка «Брать пределы из тега HMI» не переносится. Тегов: ${num(notes.tagLimits)}.`
        : `"Use the limits of the HMI tag" is not transferred. Tags: ${num(notes.tagLimits)}.`),
  ].filter((remark): remark is string => Boolean(remark));

  const handleDownload = () => {
    downloadFile(generateOpennessScript(plan, lang), OPENNESS_SCRIPT_NAME, 'text/plain;charset=utf-8');
    onDownloaded();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      titleId="openness-script-title"
      title={isRu ? 'Скрипт для TIA Portal V19' : 'Script for TIA Portal V19'}
      subtitle={
        isRu
          ? 'Создаёт журналы, сегменты и теги архивации в открытом проекте'
          : 'Creates logs, segments and logging tags in the open project'
      }
      icon={<FileCode2 className="w-5 h-5 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />}
      closeLabel={isRu ? 'Закрыть' : 'Close'}
      footer={
        <button
          type="button"
          onClick={handleDownload}
          disabled={isEmpty}
          className="min-h-[40px] w-full sm:w-auto px-4 py-2 rounded-lg bg-[#00646E] hover:bg-[#004F57] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
        >
          <Download className="w-4 h-4" aria-hidden="true" />
          {isRu ? 'Скачать скрипт (.ps1)' : 'Download the script (.ps1)'}
        </button>
      }
    >
      <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300">
        <p className="font-medium text-slate-900 dark:text-slate-100">
          {isRu
            ? `В скрипте: журналов данных ${num(plan.dataLogs.length)}, журналов тревог ${num(plan.alarmLogs.length)}, тегов архивации ${num(plan.tags.length)}.`
            : `In the script: data logs ${num(plan.dataLogs.length)}, alarm logs ${num(plan.alarmLogs.length)}, logging tags ${num(plan.tags.length)}.`}
        </p>

        {hasWorst && (
          <fieldset className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
            <legend className="px-1 text-xs font-semibold text-slate-900 dark:text-slate-100">
              {isRu ? 'Размер журналов данных в TIA' : 'Size of the data logs in TIA'}
            </legend>
            {[false, true].map((value) => {
              const total = (value ? worstItems : logItems)
                .filter((item) => item.enabled)
                .reduce((sum, item) => sum + Math.ceil(item.totalLogMb), 0);
              const title = value
                ? isRu
                  ? 'Худший случай: теги пишут так часто, как позволяют настройки'
                  : 'Worst case: tags write as often as their settings allow'
                : isRu
                  ? 'Обычная работа по расчёту'
                  : 'Usual load as calculated';
              return (
                <label key={String(value)} className="flex min-h-[32px] items-center gap-2 cursor-pointer">
                  <input
                    type="radio"
                    name="log-size"
                    checked={isWorst === value}
                    onChange={() => setIsWorst(value)}
                    className="accent-[#00646E]"
                  />
                  <span>
                    {title}. {isRu ? `Все журналы: ${num(total)} МБ.` : `All logs: ${num(total)} MB.`}
                  </span>
                </label>
              );
            })}
          </fieldset>
        )}

        <ol className="list-decimal pl-5 space-y-1.5">
          {steps.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>

        {remarks.length > 0 && (
          <ul className="list-disc rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 py-2.5 pr-3 pl-8 space-y-1">
            {remarks.map((remark) => (
              <li key={remark}>{remark}</li>
            ))}
          </ul>
        )}

        <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
          <p>
            {isRu
              ? 'Существующие журналы, теги и теги архивации скрипт не меняет. При ошибке все изменения отменяются. Строка с количеством xN превращается в N тегов: Tag_1..Tag_N. Тревоги Event назначаются классу Information.'
              : 'Existing logs, tags and logging tags are not changed. On an error every change is rolled back. A row with quantity xN becomes N tags: Tag_1..Tag_N. Event alarms go to the Information class.'}
          </p>
          <p>
            {isRu
              ? 'Нужен доступ к Openness: пользователь должен состоять в группе Windows «Siemens TIA Openness». Если TIA Portal запущен от имени администратора, откройте PowerShell тоже от имени администратора и выполните:'
              : 'Openness access is required: the user must belong to the Windows group "Siemens TIA Openness". If TIA Portal runs as administrator, open PowerShell as administrator too and run:'}
          </p>
          <code className="block overflow-x-auto whitespace-pre rounded-md bg-slate-100 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800 px-2.5 py-2 font-mono text-xs text-slate-800 dark:text-slate-200">
            {ADMIN_COMMAND}
          </code>
        </div>
      </div>
    </Modal>
  );
};
