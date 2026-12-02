'use client';

import React, { useState } from 'react';
import { Language, UnifiedAlarmTag } from '../lib/types';
import { translations } from '../lib/i18n';
import { Bell, Plus } from 'lucide-react';
import { Modal } from './ui/Modal';
import { NumericInput } from './ui/NumericInput';

interface BulkAddAlarmModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (params: {
    count: number;
    prefix: string;
    alarmClass: UnifiedAlarmTag['alarmClass'];
    triggerType: UnifiedAlarmTag['triggerType'];
    eventsPerDay: number;
    alarmLogId: string;
  }) => void;
  alarmLogs: Array<{ id: string; name: string }>;
  defaultAlarmLogId?: string;
  lang: Language;
  tab?: 'unified' | 'comfort' | 'professional';
}

export const BulkAddAlarmModal: React.FC<BulkAddAlarmModalProps> = ({
  isOpen,
  onClose,
  onAdd,
  alarmLogs,
  defaultAlarmLogId,
  lang,
  tab = 'unified',
}) => {
  const t = translations[lang];
  const [count, setCount] = useState<number>(10);
  const [prefix, setPrefix] = useState<string>('Alarm_M');
  const [selectedAlarmLogId, setSelectedAlarmLogId] = useState<string | null>(null);
  const activeAlarmLogId = selectedAlarmLogId ?? (defaultAlarmLogId || alarmLogs[0]?.id || 'alarms_log');
  const [alarmClass, setAlarmClass] = useState<UnifiedAlarmTag['alarmClass']>('Alarm');
  const [triggerType, setTriggerType] = useState<UnifiedAlarmTag['triggerType']>('digital');
  const [eventsPerDay, setEventsPerDay] = useState<number>(5);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onAdd({
      count: Math.max(1, Math.min(5000, Math.round(count) || 1)),
      prefix: prefix.trim() || 'Alarm_',
      alarmClass,
      triggerType,
      eventsPerDay: Math.max(0, eventsPerDay || 0),
      alarmLogId: activeAlarmLogId,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      titleId="bulk-add-alarm-modal-title"
      title={t.modalBulkAlarmTitle}
      subtitle={
        tab === 'professional'
          ? 'WinCC Professional SCADA (SQL Server Alarm Logging)'
          : tab === 'comfort'
            ? 'WinCC Comfort / Advanced Historical Alarms'
            : 'WinCC Unified Alarm Logs'
      }
      closeLabel={t.btnCancel}
      maxWidthClass="max-w-lg"
      icon={
        <div className="w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center">
          <Bell className="w-5 h-5" aria-hidden="true" />
        </div>
      }
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {t.btnCancel}
          </button>
          <button
            type="submit"
            form="bulk-alarm-form"
            className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg bg-amber-700 hover:bg-amber-800 text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{t.bulkAlarmBtnSubmit}</span>
          </button>
        </div>
      }
    >
      <form id="bulk-alarm-form" onSubmit={handleSubmit} className="space-y-4">
        {alarmLogs.length > 1 && (
          <div className="flex flex-col gap-1">
            <label
              htmlFor="bulk-alarm-log-select"
              className="text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {t.bulkAlarmLog}
            </label>
            <select
              id="bulk-alarm-log-select"
              value={activeAlarmLogId}
              onChange={(e) => setSelectedAlarmLogId(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
            >
              {alarmLogs.map((al) => (
                <option key={al.id} value={al.id}>
                  {al.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.bulkAlarmCount}
            </span>
            <div className="flex items-center gap-1">
              {[5, 10, 25, 50].map((num) => (
                <button
                  key={num}
                  type="button"
                  onClick={() => setCount(num)}
                  className={`min-h-[28px] px-2 py-0.5 text-xs font-mono rounded border cursor-pointer ${
                    count === num
                      ? 'bg-amber-700 text-white border-amber-700'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {num}
                </button>
              ))}
            </div>
          </div>
          <NumericInput
            ariaLabel={t.bulkAlarmCount}
            value={count}
            onChange={setCount}
            min={1}
            max={5000}
            integer
          />
        </div>

        <div className="flex flex-col gap-1">
          <label
            htmlFor="bulk-alarm-prefix"
            className="text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            {t.bulkAlarmPrefix}
          </label>
          <input
            id="bulk-alarm-prefix"
            type="text"
            required
            value={prefix}
            onChange={(e) => setPrefix(e.target.value)}
            className="w-full min-h-[40px] px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label
              htmlFor="bulk-alarm-class"
              className="text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {t.bulkAlarmClass}
            </label>
            <select
              id="bulk-alarm-class"
              value={alarmClass}
              onChange={(e) => setAlarmClass(e.target.value as UnifiedAlarmTag['alarmClass'])}
              className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
            >
              <option value="Alarm">{t.alarmClassAlarm}</option>
              <option value="Warning">{t.alarmClassWarning}</option>
              <option value="Event">{t.alarmClassEvent}</option>
            </select>
          </div>

          <div className="flex flex-col gap-1">
            <label
              htmlFor="bulk-alarm-trigger"
              className="text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {t.bulkAlarmTrigger}
            </label>
            <select
              id="bulk-alarm-trigger"
              value={triggerType}
              onChange={(e) => setTriggerType(e.target.value as UnifiedAlarmTag['triggerType'])}
              className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
            >
              <option value="digital">{t.triggerDigital}</option>
              <option value="analog">{t.triggerAnalog}</option>
            </select>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.bulkAlarmEventsPerDay}
            </span>
            <div className="flex items-center gap-1">
              {[1, 2, 5, 10, 20].map((ev) => (
                <button
                  key={ev}
                  type="button"
                  onClick={() => setEventsPerDay(ev)}
                  className={`min-h-[28px] px-2 py-0.5 text-xs font-mono rounded border cursor-pointer ${
                    eventsPerDay === ev
                      ? 'bg-amber-700 text-white border-amber-700'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {ev}
                </button>
              ))}
            </div>
          </div>
          <NumericInput
            ariaLabel={t.bulkAlarmEventsPerDay}
            value={eventsPerDay}
            onChange={setEventsPerDay}
            min={0}
            unit={lang === 'ru' ? '/сут' : '/day'}
          />
        </div>
      </form>
    </Modal>
  );
};
