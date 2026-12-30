'use client';

import React, { useState } from 'react';
import { ActiveTab, Language, UnifiedTag } from '../lib/types';
import { translations } from '../lib/i18n';
import { Layers, Plus } from 'lucide-react';
import { Modal } from './ui/Modal';
import { NumericInput } from './ui/NumericInput';

interface BulkAddModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (params: {
    count: number;
    prefix: string;
    cycleSec: number;
    mode: 'cyclic' | 'onchange';
    dataType?: UnifiedTag['dataType'];
    archiveType?: 'fast' | 'slow';
    asGroup?: boolean;
  }) => void;
  tab: ActiveTab;
  lang: Language;
}

export const BulkAddModal: React.FC<BulkAddModalProps> = ({
  isOpen,
  onClose,
  onAdd,
  tab,
  lang,
}) => {
  const t = translations[lang];
  const [count, setCount] = useState<number>(50);
  const [customPrefix, setCustomPrefix] = useState<string | null>(null);
  const defaultPrefix =
    tab === 'unified'
      ? 'Unified_Sensor_'
      : tab === 'comfort'
        ? 'Comfort_Tag_'
        : tab === 'professional'
          ? 'SCADA_Signal_'
          : 'Master_Tag_';
  const prefix = customPrefix !== null ? customPrefix : defaultPrefix;
  const [cycleSec, setCycleSec] = useState<number>(2);
  const [mode, setMode] = useState<'cyclic' | 'onchange'>('cyclic');
  const [dataType, setDataType] = useState<UnifiedTag['dataType']>('Real');
  const [archiveType, setArchiveType] = useState<'fast' | 'slow'>('fast');
  const [asGroup, setAsGroup] = useState<boolean>(true);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const safeCount = Math.max(1, Math.min(10000, Math.round(count) || 1));
    const safeCycle = Math.max(0.01, cycleSec || 1);
    onAdd({
      count: safeCount,
      prefix: prefix.trim() || 'Tag_',
      cycleSec: safeCycle,
      mode,
      dataType,
      archiveType: tab === 'professional' ? archiveType : undefined,
      asGroup,
    });
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      titleId="bulk-add-modal-title"
      title={t.modalBulkTitle}
      subtitle={
        tab === 'unified'
          ? 'WinCC Unified (SQLite / MS SQL)'
          : tab === 'comfort'
            ? 'WinCC Comfort / Advanced (RDB / CSV)'
            : tab === 'professional'
              ? 'WinCC Professional (SQL Server)'
              : 'Master Logging Tags'
      }
      closeLabel={t.btnCancel}
      maxWidthClass="max-w-lg"
      icon={
        <div className="w-9 h-9 rounded-lg bg-[#E6F4F5] dark:bg-[#00646E]/30 text-[#00646E] dark:text-[#22C4D6] flex items-center justify-center">
          <Layers className="w-5 h-5" aria-hidden="true" />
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
            form="bulk-add-form"
            className="min-h-[40px] px-4 py-2 text-xs font-semibold rounded-lg bg-[#00646E] hover:bg-[#004F57] text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{t.bulkBtnAdd}</span>
          </button>
        </div>
      }
    >
      <form id="bulk-add-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.bulkCount}
            </span>
            <div className="flex items-center gap-1">
              {[10, 50, 100, 200].map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setCount(preset)}
                  className={`min-h-[28px] px-2 py-0.5 text-xs font-mono num-tabular rounded border cursor-pointer ${
                    count === preset
                      ? 'bg-[#00646E] text-white border-[#00646E]'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  +{preset}
                </button>
              ))}
            </div>
          </div>
          <NumericInput
            ariaLabel={t.bulkCount}
            value={count}
            onChange={setCount}
            min={1}
            max={10000}
            integer
          />
        </div>

        {/* Grouped vs Individual creation choice */}
        <fieldset className="space-y-1.5">
          <legend className="text-xs font-medium text-slate-700 dark:text-slate-300">
            {lang === 'ru' ? 'Способ добавления в таблицу' : 'Row creation mode'}
          </legend>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <label
              className={`flex items-start gap-2 p-2.5 rounded-lg border text-xs cursor-pointer ${
                asGroup
                  ? 'border-[#00646E] bg-[#E6F4F5]/70 dark:bg-[#00646E]/20 dark:border-[#22C4D6]'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <input
                type="radio"
                name="bulk_creation_mode"
                checked={asGroup}
                onChange={() => setAsGroup(true)}
                className="mt-0.5 accent-[#00646E]"
              />
              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'ru' ? `1 группа (x${count})` : `1 grouped row (x${count})`}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {lang === 'ru'
                    ? 'Компактная строка для расчетов и пакетного экспорта'
                    : 'Compact row for sizing and bulk export'}
                </div>
              </div>
            </label>

            <label
              className={`flex items-start gap-2 p-2.5 rounded-lg border text-xs cursor-pointer ${
                !asGroup
                  ? 'border-[#00646E] bg-[#E6F4F5]/70 dark:bg-[#00646E]/20 dark:border-[#22C4D6]'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <input
                type="radio"
                name="bulk_creation_mode"
                checked={!asGroup}
                onChange={() => setAsGroup(false)}
                className="mt-0.5 accent-[#00646E]"
              />
              <div>
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'ru' ? `${Math.min(count, 500)} отдельных строк` : `${Math.min(count, 500)} individual rows`}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {lang === 'ru'
                    ? `${prefix}1, ${prefix}2 ... (лимит 500 строк за раз)`
                    : `${prefix}1, ${prefix}2 ... (up to 500 rows per batch)`}
                </div>
              </div>
            </label>
          </div>
        </fieldset>

        <div className="flex flex-col gap-1">
          <label
            htmlFor="bulk-prefix-input"
            className="text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            {t.bulkNamePrefix}
          </label>
          <input
            id="bulk-prefix-input"
            type="text"
            required
            value={prefix}
            onChange={(e) => setCustomPrefix(e.target.value)}
            className="w-full min-h-[40px] px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
              {t.bulkCycle} {mode === 'onchange' ? `(${t.modeOnChange})` : ''}
            </span>
            <div className="flex items-center gap-1">
              {[0.5, 1, 2, 5, 10, 60].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  disabled={mode === 'onchange'}
                  onClick={() => {
                    setCycleSec(sec);
                    if (tab === 'professional') setArchiveType(sec <= 60 ? 'fast' : 'slow');
                  }}
                  className={`min-h-[28px] px-2 py-0.5 text-xs font-mono num-tabular rounded border cursor-pointer disabled:opacity-40 ${
                    cycleSec === sec
                      ? 'bg-[#00646E] text-white border-[#00646E]'
                      : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>
          </div>
          <NumericInput
            ariaLabel={t.bulkCycle}
            value={cycleSec}
            onChange={(val) => {
              setCycleSec(val);
              if (tab === 'professional' && val > 0) {
                setArchiveType(val <= 60 ? 'fast' : 'slow');
              }
            }}
            min={0.01}
            unit={lang === 'ru' ? 'с' : 's'}
            disabled={mode === 'onchange'}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {tab !== 'professional' && (
            <div className="flex flex-col gap-1">
              <label
                htmlFor="bulk-mode-select"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {t.bulkMode}
              </label>
              <select
                id="bulk-mode-select"
                value={mode}
                onChange={(e) => setMode(e.target.value as 'cyclic' | 'onchange')}
                className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
              >
                <option value="cyclic">{t.modeCyclic}</option>
                <option value="onchange">{t.modeOnChange}</option>
              </select>
            </div>
          )}

          <div className="flex flex-col gap-1">
            <label
              htmlFor="bulk-datatype-select"
              className="text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {t.bulkDataType}
            </label>
            <select
              id="bulk-datatype-select"
              value={dataType}
              onChange={(e) => setDataType(e.target.value as UnifiedTag['dataType'])}
              className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
            >
              <option value="Real">Real (4 B)</option>
              <option value="LReal">LReal (8 B)</option>
              <option value="DInt">DInt (4 B)</option>
              <option value="Int">Int (2 B)</option>
              <option value="Bool">Bool (1 B)</option>
              <option value="String">String</option>
            </select>
          </div>

          {tab === 'professional' && (
            <div className="flex flex-col gap-1">
              <label
                htmlFor="bulk-archive-select"
                className="text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {lang === 'ru' ? 'Тип архива' : 'Archive type'}
              </label>
              <select
                id="bulk-archive-select"
                value={archiveType}
                onChange={(e) => setArchiveType(e.target.value as 'fast' | 'slow')}
                className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
              >
                <option value="fast">TagLoggingFast (&lt;= 60s)</option>
                <option value="slow">TagLoggingSlow (&gt; 60s)</option>
              </select>
            </div>
          )}
        </div>
      </form>
    </Modal>
  );
};
