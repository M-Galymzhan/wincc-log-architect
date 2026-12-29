'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Download, ChevronDown, FileCode2, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { Language } from '../lib/types';
import { translations } from '../lib/i18n';
import type { TiaXlsxExportOptions } from '../lib/tiaExporter';

const CONN_STORAGE_KEY = 'wincc_tia_export_connection';

function readSavedConnection(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(CONN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

interface ExportTiaDropdownProps {
  onExportXlsx: (options?: TiaXlsxExportOptions) => void | Promise<void>;
  onExportCsv: () => void;
  /** Opens the TIA Openness script window; only WinCC Unified has it. */
  onOpenScript?: () => void;
  lang: Language;
  themeColor?: 'emerald' | 'amber' | 'cyan' | 'blue';
  buttonLabel?: string;
  tooltipTitle?: string;
  className?: string;
  align?: 'left' | 'right';
  /** False for alarm triggers: they are exported without PLC tags, so there is nothing to connect. */
  hasPlcTags?: boolean;
}

export const ExportTiaDropdown: React.FC<ExportTiaDropdownProps> = ({
  onExportXlsx,
  onExportCsv,
  onOpenScript,
  lang,
  themeColor = 'cyan',
  buttonLabel,
  tooltipTitle,
  className = '',
  align = 'right',
  hasPlcTags = true,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [connectionName, setConnectionName] = useState<string>(readSavedConnection);
  const [expandCount, setExpandCount] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const t = translations[lang];

  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const buttonBg =
    themeColor === 'amber'
      ? 'bg-amber-700 hover:bg-amber-800 text-white'
      : themeColor === 'blue'
        ? 'bg-sky-700 hover:bg-sky-800 text-white'
        : themeColor === 'emerald'
          ? 'bg-emerald-700 hover:bg-emerald-800 text-white'
          : 'bg-[#00646E] hover:bg-[#004F57] text-white';

  const label = buttonLabel || (lang === 'ru' ? 'Экспорт TIA' : 'Export TIA');
  const title = tooltipTitle || t.btnExportTia;

  const triggerXlsx = async () => {
    setIsOpen(false);
    setIsBusy(true);
    try {
      await onExportXlsx({
        connectionName: connectionName.trim() || undefined,
        expandCount,
      });
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className={`relative inline-block text-left ${className}`} ref={dropdownRef}>
      <button
        type="button"
        disabled={isBusy}
        onClick={() => setIsOpen((prev) => !prev)}
        className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-semibold ${buttonBg} inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0 disabled:opacity-60`}
        title={title}
        aria-haspopup="menu"
        aria-expanded={isOpen}
      >
        {isBusy ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none shrink-0" aria-hidden="true" />
        ) : (
          <Download className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )}
        <span>{label}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform ${isOpen ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label={t.exportTiaDropdownTitle}
          className={`absolute ${
            align === 'left' ? 'left-0' : 'right-0'
          } mt-1.5 w-80 max-w-[calc(100vw-2rem)] rounded-lg bg-white dark:bg-[#111827] shadow-xl border border-slate-200 dark:border-slate-700 p-2 z-50 space-y-2`}
        >
          <div className="px-2 py-1 border-b border-slate-200 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              {t.exportTiaDropdownTitle}
            </span>
          </div>

          {/* XLSX Export Settings */}
          <div className="px-2 py-2 rounded-md bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800 space-y-2">
            {hasPlcTags && (
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="tia-export-connection"
                  className="text-[11px] font-medium text-slate-700 dark:text-slate-300"
                >
                  {lang === 'ru' ? 'Подключение (Connection)' : 'PLC Connection'}
                </label>
                <input
                  id="tia-export-connection"
                  type="text"
                  value={connectionName}
                  onChange={(e) => {
                    setConnectionName(e.target.value);
                    try {
                      window.localStorage.setItem(CONN_STORAGE_KEY, e.target.value);
                    } catch {
                      // Ignore storage error
                    }
                  }}
                  placeholder={lang === 'ru' ? 'Не указано' : 'Not set'}
                  className="w-full min-h-[32px] px-2 py-1 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                />
                <p className="text-[11px] leading-snug text-slate-600 dark:text-slate-400">
                  {lang === 'ru'
                    ? 'Впишите имя точно как в проекте TIA (HMI → Connections), иначе TIA пропустит тип, цикл и комментарий. Пустое поле: теги станут внутренними, без адреса ПЛК'
                    : 'Enter the name exactly as in the TIA project (HMI → Connections), otherwise TIA skips the type, cycle and comment. Empty: tags become internal, without a PLC address'}
                </p>
              </div>
            )}

            <label className="flex items-start gap-2 text-[11px] text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={expandCount}
                onChange={(e) => setExpandCount(e.target.checked)}
                className="mt-0.5 w-3.5 h-3.5 accent-[#00646E] shrink-0"
              />
              <span>
                {lang === 'ru'
                  ? 'Развернуть Кол-во (xN) в отдельные строки тегов (Tag_1..Tag_N)'
                  : 'Expand Qty (xN) into individual tag rows (Tag_1..Tag_N)'}
              </span>
            </label>
          </div>

          <div className="space-y-1">
            <button
              type="button"
              role="menuitem"
              onClick={triggerXlsx}
              className="w-full flex items-start gap-2.5 p-2.5 rounded-md text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <div className="w-8 h-8 rounded-md bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    {t.exportTiaXlsxLabel}
                  </span>
                  <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-300 shrink-0">
                    {t.exportTiaXlsxBadge}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug mt-0.5">
                  {t.exportTiaXlsxDesc}
                </p>
              </div>
            </button>

            {onOpenScript && (
              <button
                type="button"
                role="menuitem"
                onClick={() => {
                  setIsOpen(false);
                  onOpenScript();
                }}
                className="w-full flex items-start gap-2.5 p-2.5 rounded-md text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <div className="w-8 h-8 rounded-md bg-[#E6F4F5] dark:bg-[#00646E]/30 text-[#00646E] dark:text-[#22C4D6] flex items-center justify-center shrink-0 mt-0.5">
                  <FileCode2 className="w-4 h-4" aria-hidden="true" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-semibold text-slate-900 dark:text-white">
                      {t.exportTiaScriptLabel}
                    </span>
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                      V19
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug mt-0.5">
                    {t.exportTiaScriptDesc}
                  </p>
                </div>
              </button>
            )}

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setIsOpen(false);
                onExportCsv();
              }}
              className="w-full flex items-start gap-2.5 p-2.5 rounded-md text-left hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
            >
              <div className="w-8 h-8 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0 mt-0.5">
                <FileText className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="text-xs font-semibold text-slate-900 dark:text-white">
                    {t.exportTiaCsvLabel}
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300 shrink-0">
                    {t.exportTiaCsvBadge}
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-snug mt-0.5">
                  {t.exportTiaCsvDesc}
                </p>
              </div>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
