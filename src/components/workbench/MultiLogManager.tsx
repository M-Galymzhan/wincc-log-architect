'use client';

import React from 'react';
import { Database, Bell, ShieldCheck, Plus, Trash2, RotateCcw, AlertTriangle } from 'lucide-react';
import {
  CalculatedComfortLogItem,
  CalculatedLogItem,
  ComfortAlarmLogConfig,
  ComfortDataLogConfig,
  Language,
  UnifiedAlarmLogConfig,
  UnifiedDataLogConfig,
  createId,
} from '../../lib/types';
import {
  formatCompactSize,
  isValidTiaAsciiName,
} from '../../lib/calculator/sizingHelpers';
import { formatRetention } from '../../lib/calculator/common';
import { NumericInput } from '../ui/NumericInput';
import { SegmentDurationInput } from '../ui/SegmentDurationInput';

interface UnifiedLogManagerProps {
  lang: Language;
  dataLogs: UnifiedDataLogConfig[];
  alarmLogs: UnifiedAlarmLogConfig[];
  calculatedLogs?: CalculatedLogItem[];
  alarmTagSummaryByLog?: Record<string, { tagCount: number; eventsPerDay: number }>;
  defaultRetentionDays: number;
  defaultSegmentHours: number;
  includeAudit: boolean;
  auditEntriesPerDay: number;
  onChangeDataLogs: (next: UnifiedDataLogConfig[]) => void;
  onChangeAlarmLogs: (next: UnifiedAlarmLogConfig[]) => void;
  onChangeAudit: (include: boolean, entriesPerDay: number) => void;
  alarmText: { chars: number; languages: number; cyrillic: boolean };
  alarmEntryBytes: number;
  isMssql: boolean;
  onChangeAlarmText: (next: { chars: number; languages: number; cyrillic: boolean }) => void;
  onResetAllOverrides?: () => void;
}

export const UnifiedLogManager: React.FC<UnifiedLogManagerProps> = React.memo(
  ({
    lang,
    dataLogs,
    alarmLogs,
    calculatedLogs = [],
    alarmTagSummaryByLog = {},
    defaultRetentionDays,
    defaultSegmentHours,
    includeAudit,
    auditEntriesPerDay,
    onChangeDataLogs,
    onChangeAlarmLogs,
    onChangeAudit,
    alarmText,
    alarmEntryBytes,
    isMssql,
    onChangeAlarmText,
    onResetAllOverrides,
  }) => {
    const calcById = new Map(calculatedLogs.map((l) => [l.id, l]));

    const hasAnyOverride =
      dataLogs.some((l) => l.retentionDays !== undefined || l.segmentHours !== undefined) ||
      alarmLogs.some((l) => l.retentionDays !== undefined || l.segmentHours !== undefined);

    const addDataLog = () => {
      onChangeDataLogs([
        ...dataLogs,
        {
          id: createId('dl'),
          name: `DataLog_${dataLogs.length + 1}`,
          enabled: true,
        },
      ]);
    };

    const addAlarmLog = () => {
      onChangeAlarmLogs([
        ...alarmLogs,
        {
          id: createId('al'),
          name: `AlarmLog_${alarmLogs.length + 1}`,
          entriesPerDay: 100,
          enabled: true,
        },
      ]);
    };

    return (
      <section className="workbench-panel p-4 sm:p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'ru' ? 'Журналы данных, тревог и Audit Trail' : 'Data Logs, Alarm Logs & Audit Trail'}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasAnyOverride && onResetAllOverrides && (
              <button
                type="button"
                onClick={onResetAllOverrides}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-[#00646E] dark:text-[#22C4D6] inline-flex items-center gap-1 cursor-pointer"
                title={
                  lang === 'ru'
                    ? 'Сбросить индивидуальные сроки/сегменты всех логов к глобальным настройкам'
                    : 'Reset all log overrides to inherit global retention and segment settings'
                }
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'ru' ? 'Синхр. с глобальными' : 'Sync to global'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={addDataLog}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Data Log</span>
            </button>
            <button
              type="button"
              onClick={addAlarmLog}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Alarm Log</span>
            </button>
          </div>
        </div>

        {/* Data Logs */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {lang === 'ru' ? 'Журналы тегов (Data Logs)' : 'Data Logs'} ({dataLogs.length})
          </h3>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
            {dataLogs.map((log) => {
              const calc = calcById.get(log.id);
              const nameValid = isValidTiaAsciiName(log.name);
              const retInherited = log.retentionDays === undefined;
              const segInherited = log.segmentHours === undefined;

              return (
                <div key={log.id} className="p-3 space-y-2">
                  <div className="grid grid-cols-1 md:grid-cols-[auto_minmax(0,1.2fr)_104px_156px_auto] gap-2.5 items-end">
                    <label className="inline-flex items-center gap-2 min-h-[38px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={log.enabled}
                        onChange={(e) =>
                          onChangeDataLogs(
                            dataLogs.map((item) =>
                              item.id === log.id ? { ...item, enabled: e.target.checked } : item
                            )
                          )
                        }
                        className="w-4 h-4 accent-[#00646E]"
                      />
                      <span className="sr-only">
                        {lang === 'ru' ? `Включить ${log.name}` : `Enable ${log.name}`}
                      </span>
                    </label>

                    <div className="flex flex-col gap-1 min-w-0">
                      <label
                        htmlFor={`udl-name-${log.id}`}
                        className="text-xs text-slate-600 dark:text-slate-400"
                      >
                        {lang === 'ru' ? 'Имя журнала (TIA)' : 'Log name (TIA)'}
                      </label>
                      <input
                        id={`udl-name-${log.id}`}
                        type="text"
                        value={log.name}
                        aria-invalid={!nameValid}
                        onChange={(e) =>
                          onChangeDataLogs(
                            dataLogs.map((item) =>
                              item.id === log.id ? { ...item, name: e.target.value } : item
                            )
                          )
                        }
                        className={`w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono rounded-lg border bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100 ${
                          nameValid
                            ? 'border-slate-300 dark:border-slate-700'
                            : 'border-amber-600 dark:border-amber-400'
                        }`}
                      />
                    </div>

                    <NumericInput
                      compact
                      label={
                        retInherited
                          ? lang === 'ru'
                            ? 'Дней (глоб.)'
                            : 'Days (glob.)'
                          : lang === 'ru'
                            ? 'Дней (свои)'
                            : 'Days (own)'
                      }
                      value={log.retentionDays ?? defaultRetentionDays}
                      min={1}
                      integer
                      onChange={(val) =>
                        onChangeDataLogs(
                          dataLogs.map((item) =>
                            item.id === log.id ? { ...item, retentionDays: val } : item
                          )
                        )
                      }
                    />

                    <SegmentDurationInput
                      compact
                      lang={lang}
                      label={lang === 'ru' ? 'Сегмент' : 'Segment'}
                      inherited={segInherited}
                      hours={log.segmentHours ?? defaultSegmentHours}
                      onChangeHours={(nextHours) =>
                        onChangeDataLogs(
                          dataLogs.map((item) =>
                            item.id === log.id ? { ...item, segmentHours: nextHours } : item
                          )
                        )
                      }
                    />

                    <button
                      type="button"
                      disabled={dataLogs.length <= 1}
                      onClick={() => onChangeDataLogs(dataLogs.filter((item) => item.id !== log.id))}
                      aria-label={lang === 'ru' ? `Удалить журнал ${log.name}` : `Delete log ${log.name}`}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  {/* Live calculated metrics strip + ASCII warning */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pl-0 sm:pl-7 text-xs">
                    {calc && log.enabled ? (
                      <div className="flex flex-wrap items-center gap-2 font-mono num-tabular text-slate-700 dark:text-slate-300">
                        <span className="px-1.5 py-0.5 rounded bg-[#E6F4F5] dark:bg-[#00646E]/30 text-[#00646E] dark:text-[#22C4D6] font-semibold">
                          Max seg: {formatCompactSize(calc.sqliteSegmentMb, lang)}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold">
                          Max log: {formatCompactSize(calc.totalLogMb, lang)}
                        </span>
                        <span className="text-slate-600 dark:text-slate-400">
                          {calc.totalSegments} {lang === 'ru' ? 'сегм.' : 'segs'} · {calc.tagCount ?? 0}{' '}
                          {lang === 'ru' ? 'тег.' : 'tags'}
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400">
                        {lang === 'ru' ? 'Журнал отключен' : 'Log disabled'}
                      </span>
                    )}

                    {!nameValid && (
                      <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        {lang === 'ru'
                          ? 'Имя для TIA: только латиница, цифры и _ (без пробелов)'
                          : 'TIA name must use Latin letters, digits, and _ only'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Alarm Logs */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
            <Bell className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
            <span>
              {lang === 'ru' ? 'Журналы тревог (Alarm Logs)' : 'Alarm Logs'} ({alarmLogs.length})
            </span>
          </h3>
          {alarmLogs.length === 0 ? (
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {lang === 'ru' ? 'Журналы тревог не добавлены.' : 'No alarm logs configured.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
              {alarmLogs.map((log) => {
                const calc = calcById.get(log.id);
                const nameValid = isValidTiaAsciiName(log.name);
                const retInherited = log.retentionDays === undefined;
                const segInherited = log.segmentHours === undefined;
                const linkedAlarms = alarmTagSummaryByLog[log.id] || { tagCount: 0, eventsPerDay: 0 };

                return (
                  <div key={log.id} className="p-3 space-y-2">
                    <div className="grid grid-cols-1 md:grid-cols-[auto_minmax(0,1fr)_96px_96px_156px_auto] gap-2.5 items-end">
                      <label className="inline-flex items-center gap-2 min-h-[38px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={log.enabled}
                          onChange={(e) =>
                            onChangeAlarmLogs(
                              alarmLogs.map((item) =>
                                item.id === log.id ? { ...item, enabled: e.target.checked } : item
                              )
                            )
                          }
                          className="w-4 h-4 accent-[#00646E]"
                        />
                        <span className="sr-only">
                          {lang === 'ru' ? `Включить ${log.name}` : `Enable ${log.name}`}
                        </span>
                      </label>

                      <div className="flex flex-col gap-1 min-w-0">
                        <label
                          htmlFor={`ual-name-${log.id}`}
                          className="text-xs text-slate-600 dark:text-slate-400"
                        >
                          {lang === 'ru' ? 'Имя журнала' : 'Alarm log name'}
                        </label>
                        <input
                          id={`ual-name-${log.id}`}
                          type="text"
                          value={log.name}
                          aria-invalid={!nameValid}
                          onChange={(e) =>
                            onChangeAlarmLogs(
                              alarmLogs.map((item) =>
                                item.id === log.id ? { ...item, name: e.target.value } : item
                              )
                            )
                          }
                          className={`w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono rounded-lg border bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100 ${
                            nameValid
                              ? 'border-slate-300 dark:border-slate-700'
                              : 'border-amber-600 dark:border-amber-400'
                          }`}
                        />
                      </div>

                      <NumericInput
                        compact
                        label={lang === 'ru' ? 'База / сут' : 'Base / day'}
                        value={log.entriesPerDay}
                        min={0}
                        integer
                        onChange={(val) =>
                          onChangeAlarmLogs(
                            alarmLogs.map((item) =>
                              item.id === log.id ? { ...item, entriesPerDay: val } : item
                            )
                          )
                        }
                      />

                      <NumericInput
                        compact
                        label={
                          retInherited
                            ? lang === 'ru'
                              ? 'Дней (глоб.)'
                              : 'Days (glob.)'
                            : lang === 'ru'
                              ? 'Дней (свои)'
                              : 'Days (own)'
                        }
                        value={log.retentionDays ?? defaultRetentionDays}
                        min={1}
                        integer
                        onChange={(val) =>
                          onChangeAlarmLogs(
                            alarmLogs.map((item) =>
                              item.id === log.id ? { ...item, retentionDays: val } : item
                            )
                          )
                        }
                      />

                      <SegmentDurationInput
                        compact
                        lang={lang}
                        label={lang === 'ru' ? 'Сегмент' : 'Segment'}
                        inherited={segInherited}
                        hours={log.segmentHours ?? defaultSegmentHours}
                        onChangeHours={(nextHours) =>
                          onChangeAlarmLogs(
                            alarmLogs.map((item) =>
                              item.id === log.id ? { ...item, segmentHours: nextHours } : item
                            )
                          )
                        }
                      />

                      <button
                        type="button"
                        onClick={() => onChangeAlarmLogs(alarmLogs.filter((item) => item.id !== log.id))}
                        aria-label={lang === 'ru' ? `Удалить журнал ${log.name}` : `Delete log ${log.name}`}
                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pl-0 sm:pl-7 text-xs">
                      {calc && log.enabled ? (
                        <div className="flex flex-wrap items-center gap-2 font-mono num-tabular text-slate-700 dark:text-slate-300">
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 font-semibold">
                            Max seg: {formatCompactSize(calc.sqliteSegmentMb, lang)}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold">
                            Max log: {formatCompactSize(calc.totalLogMb, lang)}
                          </span>
                          <span className="text-slate-600 dark:text-slate-400 font-sans">
                            {linkedAlarms.eventsPerDay > 0
                              ? lang === 'ru'
                                ? `Итого: ${log.entriesPerDay} база + ${Math.round(linkedAlarms.eventsPerDay)} из таблицы тревог = ${calc.entriesPerDay} соб./сут`
                                : `Total: ${log.entriesPerDay} base + ${Math.round(linkedAlarms.eventsPerDay)} from alarm table = ${calc.entriesPerDay} ev/d`
                              : lang === 'ru'
                                ? `${calc.entriesPerDay} соб./сут · ${calc.totalSegments} сегм.`
                                : `${calc.entriesPerDay} ev/d · ${calc.totalSegments} segs`}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">
                          {lang === 'ru' ? 'Журнал отключен' : 'Log disabled'}
                        </span>
                      )}

                      {!nameValid && (
                        <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          {lang === 'ru'
                            ? 'Только латиница, цифры и _'
                            : 'Latin letters, digits, and _ only'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
          {alarmLogs.length > 0 && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-[1fr_1fr_auto] gap-3 sm:items-end">
                <NumericInput
                  id="alarm-text-chars"
                  label={lang === 'ru' ? 'Символов в тексте тревоги' : 'Characters per alarm text'}
                  value={alarmText.chars}
                  min={0}
                  max={5120}
                  integer
                  onChange={(chars) => onChangeAlarmText({ ...alarmText, chars })}
                />
                <NumericInput
                  id="alarm-languages"
                  label={lang === 'ru' ? 'Языков в Runtime' : 'Runtime languages'}
                  value={alarmText.languages}
                  min={1}
                  max={32}
                  integer
                  onChange={(languages) => onChangeAlarmText({ ...alarmText, languages })}
                />
                {!isMssql && (
                  <label className="inline-flex items-center gap-2 min-h-[40px] text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={alarmText.cyrillic}
                      onChange={(e) => onChangeAlarmText({ ...alarmText, cyrillic: e.target.checked })}
                      className="w-4 h-4 accent-[#00646E]"
                    />
                    {lang === 'ru' ? 'Тексты на кириллице' : 'Cyrillic texts'}
                  </label>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                {lang === 'ru'
                  ? `Одна тревога займёт около ${alarmEntryBytes.toLocaleString('ru-RU')} Б. Если у тревоги несколько текстов, сложите их длину.${isMssql ? '' : ' 2 байта на символ кириллицы: оценка.'}`
                  : `One alarm takes about ${alarmEntryBytes.toLocaleString('en-US')} B. Add up the texts if an alarm has several.${isMssql ? '' : ' 2 bytes per Cyrillic character are an estimate.'}`}
              </p>
            </div>
          )}
        </div>

        {/* Audit Trail */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <label className="inline-flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeAudit}
                onChange={(e) => onChangeAudit(e.target.checked, auditEntriesPerDay)}
                className="w-4 h-4 accent-[#00646E]"
              />
              <ShieldCheck className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
              <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                {lang === 'ru'
                  ? 'Включить Audit Trail (GMP / 21 CFR Part 11)'
                  : 'Enable Audit Trail (GMP / 21 CFR Part 11)'}
              </span>
            </label>
            {includeAudit && calcById.get('audit_trail') && (
              <div className="pl-6 text-xs font-mono num-tabular text-slate-600 dark:text-slate-400">
                Max seg: {formatCompactSize(calcById.get('audit_trail')!.sqliteSegmentMb, lang)} · Max log:{' '}
                {formatCompactSize(calcById.get('audit_trail')!.totalLogMb, lang)}
              </div>
            )}
          </div>
          {includeAudit && (
            <div className="w-full sm:w-44">
              <NumericInput
                compact
                ariaLabel={lang === 'ru' ? 'Записей Audit в сутки' : 'Audit entries per day'}
                value={auditEntriesPerDay}
                min={0}
                integer
                unit={lang === 'ru' ? '/сут' : '/day'}
                onChange={(val) => onChangeAudit(includeAudit, val)}
              />
            </div>
          )}
        </div>
      </section>
    );
  }
);

UnifiedLogManager.displayName = 'UnifiedLogManager';

interface ComfortLogManagerProps {
  lang: Language;
  dataLogs: ComfortDataLogConfig[];
  alarmLogs: ComfortAlarmLogConfig[];
  calculatedLogs?: CalculatedComfortLogItem[];
  alarmTagSummaryByLog?: Record<string, { tagCount: number; eventsPerDay: number }>;
  defaultRetentionDays: number;
  defaultRecordsPerLog: number;
  /** Records per segment for a new alarm log. */
  defaultAlarmRecords: number;
  defaultMethod: 'circular' | 'segmented';
  maxModelRecords: number;
  includeAudit: boolean;
  auditEntriesPerDay: number;
  onChangeDataLogs: (next: ComfortDataLogConfig[]) => void;
  onChangeAlarmLogs: (next: ComfortAlarmLogConfig[]) => void;
  onChangeAudit: (include: boolean, entriesPerDay: number) => void;
  onResetAllOverrides?: () => void;
}

export const ComfortLogManager: React.FC<ComfortLogManagerProps> = React.memo(
  ({
    lang,
    dataLogs,
    alarmLogs,
    calculatedLogs = [],
    alarmTagSummaryByLog = {},
    defaultRetentionDays,
    defaultRecordsPerLog,
    defaultAlarmRecords,
    defaultMethod,
    maxModelRecords,
    includeAudit,
    auditEntriesPerDay,
    onChangeDataLogs,
    onChangeAlarmLogs,
    onChangeAudit,
    onResetAllOverrides,
  }) => {
    const calcById = new Map(calculatedLogs.map((l) => [l.id, l]));
    const hasAnyOverride =
      dataLogs.some((l) => l.retentionDays !== undefined || l.logMethod !== undefined) ||
      alarmLogs.some((l) => l.retentionDays !== undefined);

    const addDataLog = () => {
      onChangeDataLogs([
        ...dataLogs,
        {
          id: createId('cdl'),
          name: `Data_log_${dataLogs.length + 1}`,
          recordsPerLog: defaultRecordsPerLog,
          enabled: true,
        },
      ]);
    };

    const addAlarmLog = () => {
      onChangeAlarmLogs([
        ...alarmLogs,
        {
          id: createId('cal'),
          name: `Alarm_log_${alarmLogs.length + 1}`,
          entriesPerDay: 100,
          recordsPerLog: defaultAlarmRecords,
          enabled: true,
        },
      ]);
    };

    return (
      <section className="workbench-panel p-4 sm:p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'ru' ? 'Файлы журналов (Data / Alarm / Audit)' : 'Log Files (Data / Alarm / Audit)'}
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {hasAnyOverride && onResetAllOverrides && (
              <button
                type="button"
                onClick={onResetAllOverrides}
                className="min-h-[34px] px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-[#00646E] dark:text-[#22C4D6] inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'ru' ? 'Синхр. с глобальными' : 'Sync to global'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={addDataLog}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Data Log</span>
            </button>
            <button
              type="button"
              onClick={addAlarmLog}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Alarm Log</span>
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {lang === 'ru' ? 'Журналы данных (Data Logs)' : 'Data Logs'} ({dataLogs.length})
          </h3>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
            {dataLogs.map((log) => {
              const calc = calcById.get(log.id);
              const nameValid = isValidTiaAsciiName(log.name);

              return (
                <div key={log.id} className="p-3 space-y-2">
                  <div className="grid grid-cols-1 md:grid-cols-[auto_minmax(0,1.2fr)_120px_100px_110px_auto] gap-2.5 items-end">
                    <label className="inline-flex items-center gap-2 min-h-[38px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={log.enabled}
                        onChange={(e) =>
                          onChangeDataLogs(
                            dataLogs.map((item) =>
                              item.id === log.id ? { ...item, enabled: e.target.checked } : item
                            )
                          )
                        }
                        className="w-4 h-4 accent-[#00646E]"
                      />
                      <span className="sr-only">
                        {lang === 'ru' ? `Включить ${log.name}` : `Enable ${log.name}`}
                      </span>
                    </label>

                    <div className="flex flex-col gap-1 min-w-0">
                      <label
                        htmlFor={`cdl-name-${log.id}`}
                        className="text-xs text-slate-600 dark:text-slate-400"
                      >
                        {lang === 'ru' ? 'Имя файла' : 'Log name'}
                      </label>
                      <input
                        id={`cdl-name-${log.id}`}
                        type="text"
                        value={log.name}
                        aria-invalid={!nameValid}
                        onChange={(e) =>
                          onChangeDataLogs(
                            dataLogs.map((item) =>
                              item.id === log.id ? { ...item, name: e.target.value } : item
                            )
                          )
                        }
                        className={`w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono rounded-lg border bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100 ${
                          nameValid
                            ? 'border-slate-300 dark:border-slate-700'
                            : 'border-amber-600 dark:border-amber-400'
                        }`}
                      />
                    </div>

                    <NumericInput
                      compact
                      label={lang === 'ru' ? 'Зап./сегм.' : 'Recs/segment'}
                      value={log.recordsPerLog}
                      min={100}
                      max={maxModelRecords}
                      softMaxWarning={
                        lang === 'ru'
                          ? `Лимит: ${maxModelRecords.toLocaleString('ru-RU')}`
                          : `Limit: ${maxModelRecords.toLocaleString('en-US')}`
                      }
                      integer
                      onChange={(val) =>
                        onChangeDataLogs(
                          dataLogs.map((item) =>
                            item.id === log.id ? { ...item, recordsPerLog: val } : item
                          )
                        )
                      }
                    />

                    <NumericInput
                      compact
                      label={
                        log.retentionDays === undefined
                          ? lang === 'ru'
                            ? 'Дней (глоб.)'
                            : 'Days (glob.)'
                          : lang === 'ru'
                            ? 'Дней (свои)'
                            : 'Days (own)'
                      }
                      value={log.retentionDays ?? defaultRetentionDays}
                      min={1}
                      integer
                      onChange={(val) =>
                        onChangeDataLogs(
                          dataLogs.map((item) =>
                            item.id === log.id ? { ...item, retentionDays: val } : item
                          )
                        )
                      }
                    />

                    <div className="flex flex-col gap-1">
                      <label
                        htmlFor={`cdl-method-${log.id}`}
                        className="text-xs text-slate-600 dark:text-slate-400"
                      >
                        {lang === 'ru' ? 'Метод' : 'Method'}
                      </label>
                      <select
                        id={`cdl-method-${log.id}`}
                        value={log.logMethod || defaultMethod}
                        onChange={(e) =>
                          onChangeDataLogs(
                            dataLogs.map((item) =>
                              item.id === log.id
                                ? { ...item, logMethod: e.target.value as 'circular' | 'segmented' }
                                : item
                            )
                          )
                        }
                        className="w-full h-9 px-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
                      >
                        <option value="segmented">{lang === 'ru' ? 'Сегмент.' : 'Segmented'}</option>
                        <option value="circular">{lang === 'ru' ? 'Кольц.' : 'Circular'}</option>
                      </select>
                    </div>

                    <button
                      type="button"
                      disabled={dataLogs.length <= 1}
                      onClick={() => onChangeDataLogs(dataLogs.filter((item) => item.id !== log.id))}
                      aria-label={lang === 'ru' ? `Удалить журнал ${log.name}` : `Delete log ${log.name}`}
                      className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pl-0 sm:pl-7 text-xs">
                    {calc && log.enabled ? (
                      <div className="flex flex-wrap items-center gap-2 font-mono num-tabular text-slate-700 dark:text-slate-300">
                        <span className="px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-300 font-semibold">
                          {calc.recommendedLogFiles} {lang === 'ru' ? 'сегм.' : 'segs'}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold">
                          {formatCompactSize(calc.totalLogMb, lang)}
                        </span>
                        <span
                          className={
                            calc.retentionLimited
                              ? 'font-semibold text-red-700 dark:text-red-400'
                              : 'text-slate-600 dark:text-slate-400'
                          }
                        >
                          {lang === 'ru' ? 'хранится' : 'keeps'} {formatRetention(calc.actualRetentionDays, lang)}
                        </span>
                      </div>
                    ) : (
                      <span className="text-slate-500 dark:text-slate-400">
                        {lang === 'ru' ? 'Журнал отключен' : 'Log disabled'}
                      </span>
                    )}

                    {!nameValid && (
                      <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                        {lang === 'ru' ? 'Только латиница, цифры и _' : 'Latin letters, digits, and _ only'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {alarmLogs.length > 0 && (
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
              <Bell className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400" aria-hidden="true" />
              <span>
                {lang === 'ru' ? 'Журналы тревог (Alarm Logs)' : 'Alarm Logs'} ({alarmLogs.length})
              </span>
            </h3>
            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
              {alarmLogs.map((log) => {
                const calc = calcById.get(log.id);
                const nameValid = isValidTiaAsciiName(log.name);
                const linkedAlarms = alarmTagSummaryByLog[log.id] || { tagCount: 0, eventsPerDay: 0 };

                return (
                  <div key={log.id} className="p-3 space-y-2">
                    <div className="grid grid-cols-1 md:grid-cols-[auto_minmax(0,1.2fr)_105px_110px_96px_auto] gap-2.5 items-end">
                      <label className="inline-flex items-center gap-2 min-h-[38px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={log.enabled}
                          onChange={(e) =>
                            onChangeAlarmLogs(
                              alarmLogs.map((item) =>
                                item.id === log.id ? { ...item, enabled: e.target.checked } : item
                              )
                            )
                          }
                          className="w-4 h-4 accent-[#00646E]"
                        />
                        <span className="sr-only">
                          {lang === 'ru' ? `Включить ${log.name}` : `Enable ${log.name}`}
                        </span>
                      </label>

                      <div className="flex flex-col gap-1 min-w-0">
                        <label
                          htmlFor={`cal-name-${log.id}`}
                          className="text-xs text-slate-600 dark:text-slate-400"
                        >
                          {lang === 'ru' ? 'Имя файла' : 'Alarm log name'}
                        </label>
                        <input
                          id={`cal-name-${log.id}`}
                          type="text"
                          value={log.name}
                          aria-invalid={!nameValid}
                          onChange={(e) =>
                            onChangeAlarmLogs(
                              alarmLogs.map((item) =>
                                item.id === log.id ? { ...item, name: e.target.value } : item
                              )
                            )
                          }
                          className={`w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono rounded-lg border bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100 ${
                            nameValid
                              ? 'border-slate-300 dark:border-slate-700'
                              : 'border-amber-600 dark:border-amber-400'
                          }`}
                        />
                      </div>

                      <NumericInput
                        compact
                        label={lang === 'ru' ? 'База / сут' : 'Base / day'}
                        value={log.entriesPerDay}
                        min={0}
                        integer
                        onChange={(val) =>
                          onChangeAlarmLogs(
                            alarmLogs.map((item) =>
                              item.id === log.id ? { ...item, entriesPerDay: val } : item
                            )
                          )
                        }
                      />

                      <NumericInput
                        compact
                        label={lang === 'ru' ? 'Зап./сегм.' : 'Recs/segment'}
                        value={log.recordsPerLog}
                        min={100}
                        max={maxModelRecords}
                        integer
                        onChange={(val) =>
                          onChangeAlarmLogs(
                            alarmLogs.map((item) =>
                              item.id === log.id ? { ...item, recordsPerLog: val } : item
                            )
                          )
                        }
                      />

                      <NumericInput
                        compact
                        label={
                          log.retentionDays === undefined
                            ? lang === 'ru'
                              ? 'Дней (глоб.)'
                              : 'Days (glob.)'
                            : lang === 'ru'
                              ? 'Дней (свои)'
                              : 'Days (own)'
                        }
                        value={log.retentionDays ?? defaultRetentionDays}
                        min={1}
                        integer
                        onChange={(val) =>
                          onChangeAlarmLogs(
                            alarmLogs.map((item) =>
                              item.id === log.id ? { ...item, retentionDays: val } : item
                            )
                          )
                        }
                      />

                      <button
                        type="button"
                        onClick={() => onChangeAlarmLogs(alarmLogs.filter((item) => item.id !== log.id))}
                        aria-label={lang === 'ru' ? `Удалить журнал ${log.name}` : `Delete log ${log.name}`}
                        className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pl-0 sm:pl-7 text-xs">
                      {calc && log.enabled ? (
                        <div className="flex flex-wrap items-center gap-2 font-mono num-tabular text-slate-700 dark:text-slate-300">
                          <span className="px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 font-semibold">
                            {calc.recommendedLogFiles} {lang === 'ru' ? 'сегм.' : 'segs'}
                          </span>
                          <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-semibold">
                            {formatCompactSize(calc.totalLogMb, lang)}
                          </span>
                          <span className="font-sans text-slate-600 dark:text-slate-400">
                            {linkedAlarms.eventsPerDay > 0
                              ? lang === 'ru'
                                ? `${log.entriesPerDay} база + ${Math.round(linkedAlarms.eventsPerDay)} из таблицы = ${calc.entriesPerDay} соб./сут`
                                : `${log.entriesPerDay} base + ${Math.round(linkedAlarms.eventsPerDay)} from table = ${calc.entriesPerDay} ev/d`
                              : `${calc.entriesPerDay} ${lang === 'ru' ? 'соб./сут' : 'ev/d'}`}
                          </span>
                        </div>
                      ) : (
                        <span className="text-slate-500 dark:text-slate-400">
                          {lang === 'ru' ? 'Журнал отключен' : 'Log disabled'}
                        </span>
                      )}

                      {!nameValid && (
                        <span className="inline-flex items-center gap-1 text-amber-800 dark:text-amber-300 font-medium">
                          <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          {lang === 'ru' ? 'Только латиница, цифры и _' : 'Latin letters, digits, and _ only'}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-1">
            <label className="inline-flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeAudit}
                onChange={(e) => onChangeAudit(e.target.checked, auditEntriesPerDay)}
                className="w-4 h-4 accent-[#00646E]"
              />
              <ShieldCheck className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
              <span className="text-xs font-medium text-slate-800 dark:text-slate-200">
                {lang === 'ru' ? 'Включить Audit Trail (SIMATIC Audit)' : 'Enable Audit Trail (SIMATIC Audit)'}
              </span>
            </label>
            {includeAudit && calcById.get('audit_trail') && (
              <div className="pl-6 text-xs font-mono num-tabular text-slate-600 dark:text-slate-400">
                {calcById.get('audit_trail')!.recommendedLogFiles} {lang === 'ru' ? 'сегм.' : 'segs'} ·{' '}
                {formatCompactSize(calcById.get('audit_trail')!.totalLogMb, lang)}
              </div>
            )}
          </div>
          {includeAudit && (
            <div className="w-full sm:w-44">
              <NumericInput
                compact
                ariaLabel={lang === 'ru' ? 'Записей Audit в сутки' : 'Audit entries per day'}
                value={auditEntriesPerDay}
                min={0}
                integer
                unit={lang === 'ru' ? '/сут' : '/day'}
                onChange={(val) => onChangeAudit(includeAudit, val)}
              />
            </div>
          )}
        </div>
      </section>
    );
  }
);

ComfortLogManager.displayName = 'ComfortLogManager';
