'use client';

import React, { useMemo, useState } from 'react';
import { ArrowRight, Download, FileSearch, Upload } from 'lucide-react';
import type { Language, UnifiedConfig, UnifiedTag } from '../lib/types';
import { formatPlural } from '../lib/i18n';
import { downloadFile } from '../lib/tiaExporter';
import { READER_SCRIPT_NAME, generateReaderScript } from '../lib/tiaReaderScript';
import { formatRate } from '../lib/calculator/sizingHelpers';
import { describeWorstCase } from '../lib/calculator/worstCase';
import { TiaSnapshot, checkTiaProject, parseTiaSnapshot } from '../lib/tiaProjectFile';
import { Modal } from './ui/Modal';
import { NumericInput } from './ui/NumericInput';
import { WarningsPanel } from './workbench/WarningsPanel';

interface TiaProjectModalProps {
  onClose: () => void;
  config: UnifiedConfig;
  lang: Language;
  onApply: (tags: UnifiedTag[], config: UnifiedConfig) => void;
}

const MAX_FILE_BYTES = 50 * 1024 * 1024;
const ADMIN_COMMAND = `powershell -ExecutionPolicy Bypass -File "$env:USERPROFILE\\Downloads\\${READER_SCRIPT_NAME}"`;

export const TiaProjectModal: React.FC<TiaProjectModalProps> = ({ onClose, config, lang, onApply }) => {
  const isRu = lang === 'ru';
  const [snapshot, setSnapshot] = useState<TiaSnapshot | null>(null);
  const [error, setError] = useState('');
  const [storageSizeGb, setStorageSizeGb] = useState(config.storageSizeGb);
  const [alarmsPerDay, setAlarmsPerDay] = useState(100);

  const check = useMemo(
    () => (snapshot ? checkTiaProject(snapshot, { storageSizeGb, alarmsPerDay }, config, lang) : null),
    [snapshot, storageSizeGb, alarmsPerDay, config, lang]
  );
  const size = (mb: number) => `${Math.round(mb).toLocaleString(isRu ? 'ru-RU' : 'en-US')} ${isRu ? 'МБ' : 'MB'}`;

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    const parsed = file.size <= MAX_FILE_BYTES ? parseTiaSnapshot(await file.text()) : null;
    setSnapshot(parsed);
    setError(
      parsed
        ? ''
        : isRu
          ? 'Это не файл скрипта чтения. Нужен WinCC_Logs_….json, который скрипт сохранил рядом с собой.'
          : 'This is not a file of the reader script. Choose the WinCC_Logs_….json that the script saved next to itself.'
    );
  };

  const steps = isRu
    ? [
        'Скачайте скрипт и откройте проект в TIA Portal V19. Для первого раза возьмите копию проекта.',
        'Нажмите на скачанный файл правой кнопкой, выберите «Выполнить с помощью PowerShell». В окне «Openness access» нажмите Yes.',
        'Скрипт сохранит рядом с собой файл WinCC_Logs_….json. Загрузите его ниже.',
      ]
    : [
        'Download the script and open the project in TIA Portal V19. Use a copy of the project the first time.',
        'Right-click the downloaded file and choose "Run with PowerShell". Press Yes in the "Openness access" window.',
        'The script saves WinCC_Logs_….json next to itself. Load it below.',
      ];

  return (
    <Modal
      isOpen
      onClose={onClose}
      titleId="tia-project-title"
      title={isRu ? 'Проверка проекта TIA' : 'Check a TIA project'}
      subtitle={
        isRu
          ? 'Журналы, пределы и теги архивации WinCC Unified из готового проекта'
          : 'Logs, limits and logging tags of WinCC Unified from an existing project'
      }
      icon={<FileSearch className="w-5 h-5 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />}
      closeLabel={isRu ? 'Закрыть' : 'Close'}
      footer={
        check ? (
          <button
            type="button"
            onClick={() => {
              onApply(check.tags, check.config);
              onClose();
            }}
            className="min-h-[40px] w-full sm:w-auto px-4 py-2 rounded-lg bg-[#00646E] hover:bg-[#004F57] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
            {isRu ? 'Открыть в калькуляторе' : 'Open in the calculator'}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => downloadFile(generateReaderScript(lang), READER_SCRIPT_NAME, 'text/plain;charset=utf-8')}
            className="min-h-[40px] w-full sm:w-auto px-4 py-2 rounded-lg bg-[#00646E] hover:bg-[#004F57] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            {isRu ? 'Скачать скрипт (.ps1)' : 'Download the script (.ps1)'}
          </button>
        )
      }
    >
      <div className="space-y-4 text-sm text-slate-700 dark:text-slate-300">
        {!check && (
          <ol className="list-decimal pl-5 space-y-1.5">
            {steps.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        )}

        <label
          htmlFor="tia-project-file"
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            void readFile(e.dataTransfer.files[0]);
          }}
          className="flex min-h-[48px] flex-wrap items-center justify-center gap-2 rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-700 hover:border-[#00646E] dark:hover:border-[#22C4D6] focus-within:border-[#00646E] dark:focus-within:border-[#22C4D6] bg-slate-50 dark:bg-[#0D1524] p-3 font-semibold text-slate-900 dark:text-slate-100 cursor-pointer"
        >
          <input
            id="tia-project-file"
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={(e) => {
              void readFile(e.target.files?.[0]);
              e.target.value = '';
            }}
          />
          <Upload className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
          {snapshot
            ? isRu
              ? 'Загрузить другой файл'
              : 'Load another file'
            : isRu
              ? 'Загрузить файл проекта (.json)'
              : 'Load the project file (.json)'}
        </label>

        {error && (
          <p role="alert" className="rounded-lg border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/35 p-3 text-red-900 dark:text-red-200">
            {error}
          </p>
        )}

        {snapshot && check ? (
          <>
            <div>
              <p className="font-semibold break-words text-slate-900 dark:text-slate-100">
                {[snapshot.project, snapshot.device, snapshot.model?.replace(/^u[cb]p_/, '').toUpperCase().replace('PC_RT', 'PC Runtime')]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              <p className="text-xs">
                {isRu
                  ? `Журналов данных ${snapshot.dataLogs.length}, журналов тревог ${snapshot.alarmLogs.length}, `
                  : `Data logs ${snapshot.dataLogs.length}, alarm logs ${snapshot.alarmLogs.length}, `}
                {formatPlural(snapshot.tags.length, lang, ['тег архивации', 'тега архивации', 'тегов архивации'], ['logging tag', 'logging tags'])}
                {isRu ? `. Нагрузка ${formatRate(check.result.totalEntriesPerSec)} зап/с.` : `. Load ${formatRate(check.result.totalEntriesPerSec)} rec/s.`}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <NumericInput
                id="tia-storage-size"
                label={isRu ? 'Объём карты или диска' : 'Size of the card or drive'}
                value={storageSizeGb}
                min={0.1}
                max={100000}
                unit={isRu ? 'ГБ' : 'GB'}
                onChange={setStorageSizeGb}
              />
              <NumericInput
                id="tia-alarms-per-day"
                label={isRu ? 'Тревог в сутки на журнал' : 'Alarms a day per log'}
                value={alarmsPerDay}
                min={0}
                max={10000000}
                integer
                onChange={setAlarmsPerDay}
              />
            </div>

            <div id="tia-project-issues" aria-live="polite">
              <WarningsPanel issues={check.issues} lang={lang} />
            </div>

            <ul className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
              {check.result.logItems
                .filter((log) => log.enabled)
                .map((log) => {
                  const worst = describeWorstCase(
                    check.worst.get(log.id),
                    { neededMb: log.totalLogMb, limitMb: log.tiaMaxLogMb, retentionDays: log.retentionDays },
                    lang
                  );
                  return (
                  <li key={log.id} className="p-3">
                    <p className="font-semibold break-words text-slate-900 dark:text-slate-100">{log.name}</p>
                    <p className="text-xs">
                      {isRu
                        ? `Срок ${log.retentionDays} дн, сегмент ${log.segmentHours} ч. По расчёту нужно ${size(log.totalLogMb)}, предел в TIA ${log.tiaMaxLogMb ? size(log.tiaMaxLogMb) : 'не задан'}.`
                        : `Retention ${log.retentionDays} d, segment ${log.segmentHours} h. Calculated ${size(log.totalLogMb)}, limit in TIA ${log.tiaMaxLogMb ? size(log.tiaMaxLogMb) : 'not set'}.`}
                    </p>
                    {worst && (
                      <p className={`text-xs ${worst.tooSmall ? 'font-semibold text-amber-800 dark:text-amber-300' : ''}`}>
                        {worst.text}
                      </p>
                    )}
                  </li>
                  );
                })}
            </ul>

            {check.assumptions.length > 0 && (
              <div className="text-xs space-y-1">
                <p className="font-semibold text-slate-900 dark:text-slate-100">{isRu ? 'Что принято в расчёте' : 'Assumptions'}</p>
                <ul className="list-disc pl-5 space-y-1">
                  {check.assumptions.map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              </div>
            )}
            <p className="text-xs">
              {isRu
                ? 'Теги и настройки калькулятора будут заменены данными проекта. Вернуть их можно отменой (Ctrl+Z).'
                : 'Tags and settings of the calculator will be replaced by the project. Undo (Ctrl+Z) brings them back.'}
            </p>
          </>
        ) : (
          <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            <p>
              {isRu
                ? 'Скрипт только читает проект: ничего не создаёт, не меняет и не сохраняет. Файл разбирается в браузере и никуда не отправляется.'
                : 'The script only reads the project: it creates, changes and saves nothing. The file is processed in your browser and is not sent anywhere.'}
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
        )}
      </div>
    </Modal>
  );
};
