'use client';

import React from 'react';
import { Database, Bell, ShieldCheck, Plus, Trash2 } from 'lucide-react';
import {
  ComfortAlarmLogConfig,
  ComfortDataLogConfig,
  ComfortLogFormat,
  Language,
  UnifiedAlarmLogConfig,
  UnifiedDataLogConfig,
  createId,
} from '../../lib/types';
import { NumericInput } from '../ui/NumericInput';

interface UnifiedLogManagerProps {
  lang: Language;
  dataLogs: UnifiedDataLogConfig[];
  alarmLogs: UnifiedAlarmLogConfig[];
  defaultRetentionDays: number;
  defaultSegmentHours: number;
  includeAudit: boolean;
  auditEntriesPerDay: number;
  onChangeDataLogs: (next: UnifiedDataLogConfig[]) => void;
  onChangeAlarmLogs: (next: UnifiedAlarmLogConfig[]) => void;
  onChangeAudit: (include: boolean, entriesPerDay: number) => void;
}

export const UnifiedLogManager: React.FC<UnifiedLogManagerProps> = React.memo(
  ({
    lang,
    dataLogs,
    alarmLogs,
    defaultRetentionDays,
    defaultSegmentHours,
    includeAudit,
    auditEntriesPerDay,
    onChangeDataLogs,
    onChangeAlarmLogs,
    onChangeAudit,
  }) => {
    const addDataLog = () => {
      onChangeDataLogs([
        ...dataLogs,
        {
          id: createId('dl'),
          name: `DataLog_${dataLogs.length + 1}`,
          retentionDays: defaultRetentionDays,
          segmentHours: defaultSegmentHours,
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
          entriesPerDay: 250,
          retentionDays: defaultRetentionDays,
          segmentHours: defaultSegmentHours,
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
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={addDataLog}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'ru' ? 'Data Log' : 'Data Log'}</span>
            </button>
            <button
              type="button"
              onClick={addAlarmLog}
              className="min-h-[36px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{lang === 'ru' ? 'Alarm Log' : 'Alarm Log'}</span>
            </button>
          </div>
        </div>

        {/* Data Logs */}
        <div className="space-y-2">
          <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {lang === 'ru' ? 'Журналы тегов (Data Logs)' : 'Data Logs'} ({dataLogs.length})
          </h3>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
            {dataLogs.map((log) => (
              <div
                key={log.id}
                className="p-3 grid grid-cols-1 sm:grid-cols-[auto_minmax(0,1.4fr)_110px_110px_auto] gap-2.5 items-end"
              >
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
                    className="text-[11px] text-slate-600 dark:text-slate-400"
                  >
                    {lang === 'ru' ? 'Имя журнала (TIA)' : 'Log name (TIA)'}
                  </label>
                  <input
                    id={`udl-name-${log.id}`}
                    type="text"
                    value={log.name}
                    onChange={(e) =>
                      onChangeDataLogs(
                        dataLogs.map((item) =>
                          item.id === log.id ? { ...item, name: e.target.value } : item
                        )
                      )
                    }
                    className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
                  />
                </div>

                <NumericInput
                  compact
                  label={lang === 'ru' ? 'Глубина (дн)' : 'Days'}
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

                <NumericInput
                  compact
                  label={lang === 'ru' ? 'Сегмент (ч)' : 'Segment (h)'}
                  value={log.segmentHours ?? defaultSegmentHours}
                  min={1}
                  integer
                  onChange={(val) =>
                    onChangeDataLogs(
                      dataLogs.map((item) =>
                        item.id === log.id ? { ...item, segmentHours: val } : item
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
            ))}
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
              {lang === 'ru'
                ? 'Журналы тревог не добавлены.'
                : 'No alarm logs configured.'}
            </p>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
              {alarmLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 grid grid-cols-1 sm:grid-cols-[auto_minmax(0,1.2fr)_110px_96px_96px_auto] gap-2.5 items-end"
                >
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
                      className="text-[11px] text-slate-600 dark:text-slate-400"
                    >
                      {lang === 'ru' ? 'Имя журнала' : 'Alarm log name'}
                    </label>
                    <input
                      id={`ual-name-${log.id}`}
                      type="text"
                      value={log.name}
                      onChange={(e) =>
                        onChangeAlarmLogs(
                          alarmLogs.map((item) =>
                            item.id === log.id ? { ...item, name: e.target.value } : item
                          )
                        )
                      }
                      className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <NumericInput
                    compact
                    label={lang === 'ru' ? 'Соб./сутки' : 'Events/day'}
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
                    label={lang === 'ru' ? 'Дней' : 'Days'}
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

                  <NumericInput
                    compact
                    label={lang === 'ru' ? 'Сегм. (ч)' : 'Seg (h)'}
                    value={log.segmentHours ?? defaultSegmentHours}
                    min={1}
                    integer
                    onChange={(val) =>
                      onChangeAlarmLogs(
                        alarmLogs.map((item) =>
                          item.id === log.id ? { ...item, segmentHours: val } : item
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
              ))}
            </div>
          )}
        </div>

        {/* Audit Trail */}
        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
  defaultRetentionDays: number;
  defaultRecordsPerLog: number;
  defaultFormat: ComfortLogFormat;
  defaultMethod: 'circular' | 'segmented';
  maxModelRecords: number;
  includeAudit: boolean;
  auditEntriesPerDay: number;
  onChangeDataLogs: (next: ComfortDataLogConfig[]) => void;
  onChangeAlarmLogs: (next: ComfortAlarmLogConfig[]) => void;
  onChangeAudit: (include: boolean, entriesPerDay: number) => void;
}

export const ComfortLogManager: React.FC<ComfortLogManagerProps> = React.memo(
  ({
    lang,
    dataLogs,
    alarmLogs,
    defaultRetentionDays,
    defaultRecordsPerLog,
    defaultFormat,
    defaultMethod,
    maxModelRecords,
    includeAudit,
    auditEntriesPerDay,
    onChangeDataLogs,
    onChangeAlarmLogs,
    onChangeAudit,
  }) => {
    const addDataLog = () => {
      onChangeDataLogs([
        ...dataLogs,
        {
          id: createId('cdl'),
          name: `Data_log_${dataLogs.length + 1}`,
          recordsPerLog: defaultRecordsPerLog,
          logMethod: defaultMethod,
          format: defaultFormat,
          retentionDays: defaultRetentionDays,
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
          entriesPerDay: 200,
          recordsPerLog: Math.min(10000, maxModelRecords),
          logMethod: defaultMethod,
          format: defaultFormat,
          retentionDays: defaultRetentionDays,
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
          <div className="flex items-center gap-2">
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
            {dataLogs.map((log) => (
              <div
                key={log.id}
                className="p-3 grid grid-cols-1 sm:grid-cols-[auto_minmax(0,1.2fr)_120px_100px_110px_auto] gap-2.5 items-end"
              >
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
                    className="text-[11px] text-slate-600 dark:text-slate-400"
                  >
                    {lang === 'ru' ? 'Имя файла' : 'Log name'}
                  </label>
                  <input
                    id={`cdl-name-${log.id}`}
                    type="text"
                    value={log.name}
                    onChange={(e) =>
                      onChangeDataLogs(
                        dataLogs.map((item) =>
                          item.id === log.id ? { ...item, name: e.target.value } : item
                        )
                      )
                    }
                    className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
                  />
                </div>

                <NumericInput
                  compact
                  label={lang === 'ru' ? 'Зап./файл' : 'Recs/file'}
                  value={log.recordsPerLog}
                  min={100}
                  max={maxModelRecords}
                  softMaxWarning={
                    lang === 'ru'
                      ? `Лимит модели: ${maxModelRecords.toLocaleString('ru-RU')}`
                      : `Model limit: ${maxModelRecords.toLocaleString('en-US')}`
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
                  label={lang === 'ru' ? 'Дней' : 'Days'}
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
                    className="text-[11px] text-slate-600 dark:text-slate-400"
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
                    className="w-full min-h-[34px] px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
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
            ))}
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
              {alarmLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 grid grid-cols-1 sm:grid-cols-[auto_minmax(0,1.2fr)_105px_110px_96px_auto] gap-2.5 items-end"
                >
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
                      className="text-[11px] text-slate-600 dark:text-slate-400"
                    >
                      {lang === 'ru' ? 'Имя файла' : 'Alarm log name'}
                    </label>
                    <input
                      id={`cal-name-${log.id}`}
                      type="text"
                      value={log.name}
                      onChange={(e) =>
                        onChangeAlarmLogs(
                          alarmLogs.map((item) =>
                            item.id === log.id ? { ...item, name: e.target.value } : item
                          )
                        )
                      }
                      className="w-full min-h-[36px] px-2.5 py-1.5 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
                    />
                  </div>

                  <NumericInput
                    compact
                    label={lang === 'ru' ? 'Соб./сут' : 'Ev./day'}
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
                    label={lang === 'ru' ? 'Зап./файл' : 'Recs/file'}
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
                    label={lang === 'ru' ? 'Дней' : 'Days'}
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
              ))}
            </div>
          </div>
        )}

        <div className="pt-2 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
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
