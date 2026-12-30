'use client';

import React from 'react';
import { Trash2 } from 'lucide-react';
import { Language } from '../../lib/types';
import { NumericInput } from '../ui/NumericInput';
import { MAX_OPEN_ROWS } from './TagDataTable';

export interface AlarmSignal {
  id: string;
  name: string;
  alarmClass?: 'Alarm' | 'Warning' | 'Event';
  eventsPerDay: number;
  count?: number;
  alarmLogId?: string;
}

interface AlarmSignalsTableProps<T extends AlarmSignal> {
  lang: Language;
  alarms: T[];
  /** Omitted for WinCC Professional, which has a single alarm archive. */
  alarmLogs?: { id: string; name: string }[];
  emptyMessage: string;
  onChange: (updater: (prev: T[]) => T[]) => void;
  onDelete: (id: string) => void;
}

const SELECT_CLASS =
  'w-full min-h-[34px] px-1.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-800 dark:text-slate-200';

/** Alarm signals of any platform: one table instead of three copies. */
export function AlarmSignalsTable<T extends AlarmSignal>({
  lang,
  alarms,
  alarmLogs,
  emptyMessage,
  onChange,
  onDelete,
}: AlarmSignalsTableProps<T>) {
  const isRu = lang === 'ru';
  const patch = (id: string, change: Partial<AlarmSignal>) =>
    onChange((prev) => prev.map((item) => (item.id === id ? { ...item, ...change } : item)));
  const headers = [
    isRu ? 'Сигнал тревоги' : 'Alarm signal',
    isRu ? 'Класс' : 'Class',
    isRu ? 'Соб./сут' : 'Events/day',
    isRu ? 'Кол-во' : 'Qty',
    ...(alarmLogs ? [isRu ? 'Журнал' : 'Alarm log'] : []),
  ];

  return (
    <div
      className={`relative overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800 ${
        alarms.length > MAX_OPEN_ROWS ? 'max-h-[70svh] md:max-h-[520px] overflow-y-auto' : ''
      }`}
    >
      <table className="card-table w-full text-left text-xs min-w-[680px]">
        <thead className="sticky top-0 z-10 bg-slate-100 dark:bg-[#0D1524] border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
          <tr>
            {headers.map((header) => (
              <th key={header} scope="col" className="px-2 py-2.5 font-semibold">
                {header}
              </th>
            ))}
            <th scope="col" className="px-2 py-2.5">
              <span className="sr-only">{isRu ? 'Действия' : 'Actions'}</span>
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
          {alarms.length === 0 && (
            <tr>
              <td
                colSpan={headers.length + 1}
                className="px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-400"
              >
                {emptyMessage}
              </td>
            </tr>
          )}
          {alarms.map((alarm) => {
            const logId = alarmLogs?.some((log) => log.id === alarm.alarmLogId)
              ? alarm.alarmLogId
              : alarmLogs?.[0]?.id;
            return (
              <tr key={alarm.id} data-card>
                <td data-cell="title" className="px-2 py-2 min-w-[210px]">
                  <input
                    type="text"
                    value={alarm.name}
                    aria-label={isRu ? 'Имя тревоги' : 'Alarm name'}
                    onChange={(e) => patch(alarm.id, { name: e.target.value })}
                    className="w-full min-h-[34px] px-2 py-1 font-mono text-xs rounded border border-slate-200 dark:border-slate-700 bg-transparent text-slate-900 dark:text-slate-100"
                  />
                </td>
                <td data-label={headers[1]} className="px-2 py-2 w-28 min-w-[104px]">
                  <select
                    value={alarm.alarmClass || 'Alarm'}
                    aria-label={isRu ? 'Класс тревоги' : 'Alarm class'}
                    onChange={(e) =>
                      patch(alarm.id, { alarmClass: e.target.value as AlarmSignal['alarmClass'] })
                    }
                    className={SELECT_CLASS}
                  >
                    <option value="Alarm">Alarm</option>
                    <option value="Warning">Warning</option>
                    <option value="Event">Event</option>
                  </select>
                </td>
                <td data-label={headers[2]} className="px-2 py-2 w-28 min-w-[92px]">
                  <NumericInput
                    compact
                    ariaLabel={isRu ? 'Событий в сутки' : 'Events per day'}
                    value={alarm.eventsPerDay}
                    min={0}
                    onChange={(val) => patch(alarm.id, { eventsPerDay: val })}
                  />
                </td>
                <td data-label={headers[3]} className="px-2 py-2 w-24 min-w-[76px]">
                  <NumericInput
                    compact
                    ariaLabel={isRu ? 'Количество' : 'Quantity'}
                    value={alarm.count ?? 1}
                    min={1}
                    integer
                    onChange={(val) => patch(alarm.id, { count: val })}
                  />
                </td>
                {alarmLogs && (
                  <td data-label={headers[4]} className="px-2 py-2 w-40 min-w-[124px]">
                    <select
                      value={logId ?? ''}
                      aria-label={isRu ? 'Журнал тревог' : 'Alarm log'}
                      onChange={(e) => patch(alarm.id, { alarmLogId: e.target.value })}
                      className={`${SELECT_CLASS} font-mono`}
                    >
                      {alarmLogs.length === 0 && (
                        <option value="">{isRu ? 'Нет журнала' : 'No log'}</option>
                      )}
                      {alarmLogs.map((log) => (
                        <option key={log.id} value={log.id}>
                          {log.name}
                        </option>
                      ))}
                    </select>
                  </td>
                )}
                <td data-cell="actions" className="px-2 py-2 text-right">
                  <button
                    type="button"
                    onClick={() => onDelete(alarm.id)}
                    aria-label={isRu ? `Удалить ${alarm.name}` : `Delete ${alarm.name}`}
                    className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
