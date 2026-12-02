'use client';

import React, { useState } from 'react';
import { Database, Check, Layers, HardDrive } from 'lucide-react';
import { Language } from '../lib/types';
import { translations } from '../lib/i18n';
import { Modal } from './ui/Modal';

interface SelectDataLogModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (selectedLogId: string) => void;
  targetRuntime: 'unified' | 'comfort';
  dataLogs: { id: string; name: string }[];
  tagsCount: number;
  lang: Language;
}

export const SelectDataLogModal: React.FC<SelectDataLogModalProps> = ({
  isOpen,
  onClose,
  onConfirm,
  targetRuntime,
  dataLogs,
  tagsCount,
  lang,
}) => {
  const t = translations[lang];
  const [selectedOption, setSelectedOption] = useState<string>('keep_config');

  const runtimeLabel = targetRuntime === 'unified' ? 'WinCC Unified' : 'WinCC Comfort';
  const runtimeIcon =
    targetRuntime === 'unified' ? (
      <div className="w-9 h-9 rounded-lg bg-[#E6F4F5] dark:bg-[#00646E]/30 text-[#00646E] dark:text-[#22C4D6] flex items-center justify-center">
        <Layers className="w-5 h-5" aria-hidden="true" />
      </div>
    ) : (
      <div className="w-9 h-9 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
        <HardDrive className="w-5 h-5" aria-hidden="true" />
      </div>
    );

  const handleConfirm = () => {
    onConfirm(selectedOption);
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      titleId="select-datalog-title"
      title={t.selectDataLogModalTitle}
      subtitle={`${runtimeLabel} / ${t.selectDataLogModalDesc.replace('{n}', String(dataLogs.length))}`}
      closeLabel={t.selectDataLogBtnCancel}
      maxWidthClass="max-w-lg"
      icon={runtimeIcon}
      footer={
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
          >
            {t.selectDataLogBtnCancel}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="min-h-[40px] px-4 py-2 rounded-lg text-xs font-semibold bg-[#00646E] hover:bg-[#004F57] text-white inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" aria-hidden="true" />
            <span>
              {t.selectDataLogBtnConfirm} ({tagsCount})
            </span>
          </button>
        </div>
      }
    >
      <div className="space-y-3">
        <label
          className={`flex items-start gap-3 p-3.5 rounded-lg border cursor-pointer transition-colors ${
            selectedOption === 'keep_config'
              ? 'border-[#00646E] dark:border-[#22C4D6] bg-[#E6F4F5]/70 dark:bg-[#00646E]/20'
              : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
          }`}
        >
          <input
            type="radio"
            name="datalog_choice"
            value="keep_config"
            checked={selectedOption === 'keep_config'}
            onChange={() => setSelectedOption('keep_config')}
            className="mt-1 accent-[#00646E]"
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {t.selectDataLogKeepConfig}
              </span>
              <span className="text-[11px] px-2 py-0.5 rounded bg-[#E6F4F5] dark:bg-[#00646E]/40 text-[#00646E] dark:text-[#22C4D6] font-medium">
                {lang === 'ru' ? 'По умолчанию' : 'Recommended'}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
              {lang === 'ru'
                ? 'Теги распределяются по журналам согласно полю Data log каждого тега. Неизвестные журналы перенаправляются в основной.'
                : 'Tags route according to each tag Data log property. Unmatched names fall back to the primary log.'}
            </p>
          </div>
        </label>

        <div className="space-y-2 pt-1">
          <div className="text-xs font-medium text-slate-600 dark:text-slate-400">
            {t.selectDataLogAllTo}
          </div>
          {dataLogs.map((log) => (
            <label
              key={log.id}
              className={`flex items-center justify-between gap-2 p-3 rounded-lg border cursor-pointer transition-colors ${
                selectedOption === log.id
                  ? 'border-[#00646E] dark:border-[#22C4D6] bg-[#E6F4F5]/70 dark:bg-[#00646E]/20'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <input
                  type="radio"
                  name="datalog_choice"
                  value={log.id}
                  checked={selectedOption === log.id}
                  onChange={() => setSelectedOption(log.id)}
                  className="accent-[#00646E]"
                />
                <Database className="w-4 h-4 text-slate-500 dark:text-slate-400 shrink-0" aria-hidden="true" />
                <span className="text-xs font-semibold font-mono text-slate-900 dark:text-slate-100 truncate">
                  {log.name}
                </span>
              </div>
              <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400 shrink-0">
                {log.id}
              </span>
            </label>
          ))}
        </div>
      </div>
    </Modal>
  );
};
