'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Download, ChevronDown, FileSpreadsheet, FileText, Loader2 } from 'lucide-react';
import { Language } from '../lib/types';
import { translations } from '../lib/i18n';

interface ExportTiaDropdownProps {
  onExportXlsx: () => void | Promise<void>;
  onExportCsv: () => void;
  lang: Language;
  themeColor?: 'emerald' | 'amber' | 'cyan' | 'blue';
  buttonLabel?: string;
  tooltipTitle?: string;
  className?: string;
  align?: 'left' | 'right';
}

export const ExportTiaDropdown: React.FC<ExportTiaDropdownProps> = ({
  onExportXlsx,
  onExportCsv,
  lang,
  themeColor = 'cyan',
  buttonLabel,
  tooltipTitle,
  className = '',
  align = 'right',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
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
      await onExportXlsx();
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
          } mt-1.5 w-72 max-w-[calc(100vw-2rem)] rounded-lg bg-white dark:bg-[#111827] shadow-xl border border-slate-200 dark:border-slate-700 p-1.5 z-50`}
        >
          <div className="px-2.5 py-1.5 border-b border-slate-200 dark:border-slate-800">
            <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">
              {t.exportTiaDropdownTitle}
            </span>
          </div>

          <div className="pt-1 space-y-1">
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
