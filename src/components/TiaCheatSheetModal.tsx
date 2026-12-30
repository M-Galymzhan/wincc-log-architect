'use client';

import React, { useState } from 'react';
import {
  ActiveTab,
  Language,
  UnifiedResult,
  UnifiedConfig,
  ComfortResult,
  ComfortConfig,
  ProfessionalResult,
  ProfessionalConfig,
  ToastMessage,
} from '../lib/types';
import { translations } from '../lib/i18n';
import { useCopyFeedback } from '../hooks/useCopyFeedback';
import {
  formatGb,
  formatSegmentHuman,
  formatTiaDaysSpan,
  formatTiaTimeSpan,
  getStorageMountPath,
} from '../lib/calculator/sizingHelpers';
import { normalizeStorageMedium } from '../lib/calculator/mlfbCatalog';
import { Copy, Check, RotateCcw, ShieldCheck, Sliders, ClipboardList } from 'lucide-react';
import { Modal } from './ui/Modal';

interface TiaCheatSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  activeTab: ActiveTab;
  lang: Language;
  unifiedData: { config: UnifiedConfig; result: UnifiedResult };
  comfortData: { config: ComfortConfig; result: ComfortResult };
  proData: { config: ProfessionalConfig; result: ProfessionalResult };
  onShowToast?: (message: string, type?: ToastMessage['type']) => void;
}

export const TiaCheatSheetModal: React.FC<TiaCheatSheetModalProps> = ({
  isOpen,
  onClose,
  activeTab,
  lang,
  unifiedData,
  comfortData,
  proData,
  onShowToast,
}) => {
  const t = translations[lang];
  const { copiedId: copiedKey, copyText } = useCopyFeedback();
  const [modalView, setModalView] = useState<'properties' | 'checklist'>('properties');
  const [targetPlatform, setTargetPlatform] = useState<'unified' | 'comfort' | 'professional'>('unified');
  const [checkedRules, setCheckedRules] = useState<Record<number, boolean>>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('wincc_storage_checklist');
        if (saved) return JSON.parse(saved);
      } catch {
        // Ignore storage errors
      }
    }
    return {};
  });

  const effectiveTab: 'unified' | 'comfort' | 'professional' =
    activeTab === 'master_tags' ? targetPlatform : activeTab;

  const toggleRule = (ruleNum: number) => {
    setCheckedRules((prev) => {
      const next = { ...prev, [ruleNum]: !prev[ruleNum] };
      try {
        localStorage.setItem('wincc_storage_checklist', JSON.stringify(next));
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  };

  const handleCheckAll = () => {
    const allChecked = { 1: true, 2: true, 3: true, 4: true, 5: true, 6: true };
    setCheckedRules(allChecked);
    try {
      localStorage.setItem('wincc_storage_checklist', JSON.stringify(allChecked));
    } catch {
      // Ignore storage errors
    }
    onShowToast?.(lang === 'ru' ? 'Все 6 правил отмечены' : 'All 6 rules checked', 'info');
  };

  const handleResetChecklist = () => {
    setCheckedRules({});
    try {
      localStorage.removeItem('wincc_storage_checklist');
    } catch {
      // Ignore storage errors
    }
    onShowToast?.(lang === 'ru' ? 'Отметки чек-листа сброшены' : 'Checklist reset', 'info');
  };

  const copyToClipboard = async (key: string, value: string) => {
    if (await copyText(value, key)) onShowToast?.(t.toastCopied, 'success');
    else onShowToast?.(lang === 'ru' ? 'Браузер запретил копирование' : 'The browser blocked copying', 'error');
  };

  let subtitle = '';
  /** `copy` is the bare number TIA Portal accepts, without units and digit grouping. */
  const items: { label: string; value: string; tip: string; copy?: string }[] = [];

  if (effectiveTab === 'unified') {
    subtitle =
      lang === 'ru'
        ? 'WinCC Unified: свойства Data Logs и Alarm Logs в TIA Portal'
        : 'WinCC Unified: Data Logs & Alarm Logs Properties in TIA Portal';

    const normMedium = normalizeStorageMedium(unifiedData.config.storageMedium);
    const isUsb = normMedium === 'usb_16g' || normMedium === 'usb_custom';
    const isPcRt = unifiedData.result.deviceModel === 'pc_rt';
    const isMssql = unifiedData.result.storageBackend === 'mssql';
    const path = getStorageMountPath('unified', normMedium, isPcRt, isMssql);

    unifiedData.result.logItems.filter((log) => log.enabled).forEach((log) => {
      const segTimeStr = formatTiaTimeSpan(log.segmentHours);
      items.push({
        label: `[${log.name}] Maximum segment size (MB)`,
        value: `${Math.ceil(log.sqliteSegmentMb)} ${lang === 'ru' ? 'МБ' : 'MB'}`,
        copy: String(Math.ceil(log.sqliteSegmentMb)),
        tip: `${lang === 'ru' ? log.categoryNameRu : log.categoryNameEn}${isMssql ? '' : ` / ${t.cheatTipMultiple4Mb}`}`,
      });
      items.push({
        label: `[${log.name}] Maximum log size (MB)`,
        value: `${Math.ceil(log.totalLogMb)} ${lang === 'ru' ? 'МБ' : 'MB'}`,
        copy: String(Math.ceil(log.totalLogMb)),
        tip: `${lang === 'ru' ? log.categoryNameRu : log.categoryNameEn} / ${t.cheatTipTotalLog}`,
      });
      items.push({
        label: `[${log.name}] Segment time period`,
        value: `${segTimeStr} · ${formatSegmentHuman(log.segmentHours, lang)}`,
        copy: segTimeStr,
        tip: t.cheatTipSegmentPeriod,
      });
      items.push({
        label: `[${log.name}] Log time period`,
        value: `${formatTiaDaysSpan(log.retentionDays)} (${log.retentionDays} ${lang === 'ru' ? 'дн' : 'd'})`,
        copy: formatTiaDaysSpan(log.retentionDays),
        tip: t.cheatTipRetention,
      });
    });

    items.push({
      label: 'Storage location (Path)',
      value: path,
      tip: isPcRt
        ? t.cheatTipStoragePathPc
        : isUsb
          ? lang === 'ru'
            ? 'USB-порт X61-X64 (поддерживаются FAT32, NTFS и exFAT).'
            : 'USB port X61-X64 (FAT32, NTFS, and exFAT supported).'
          : lang === 'ru'
            ? 'Слот X51 (Data SD Card) на панели Unified Comfort. Слот X50 зарезервирован для системной карты.'
            : 'Slot X51 (Data SD Card) on Unified Comfort Panel. Slot X50 is reserved for the system card.',
    });
  } else if (effectiveTab === 'comfort') {
    subtitle =
      lang === 'ru'
        ? 'WinCC Comfort / Advanced: свойства Historical Data в TIA Portal'
        : 'WinCC Comfort / Advanced: Historical Data Properties in TIA Portal';

    comfortData.result.logItems.filter((log) => log.enabled).forEach((log) => {
      items.push({
        label: `[${log.name}] Data records per log`,
        value: log.recordsPerLog.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US'),
        copy: String(log.recordsPerLog),
        tip: `${lang === 'ru' ? log.categoryNameRu : log.categoryNameEn} / ${t.cheatTipRecordsPerLog}`,
      });
      items.push({
        label: `[${log.name}] Number of log segments`,
        value: String(log.recommendedLogFiles),
        tip: `${lang === 'ru' ? log.categoryNameRu : log.categoryNameEn} / ${t.cheatTipSequenceFiles}`,
      });
      items.push({
        label: `[${log.name}] Log type / Path`,
        value: `${log.format === 'rdb' ? 'RDB' : 'CSV'} (${log.path})`,
        tip: t.cheatTipFormat,
      });
    });

    if (comfortData.config.deviceType === 'comfort_panel') {
      items.push({
        label: 'Storage medium requirement',
        value: 'FAT32 (Max 32 GB SDHC / MBR)',
        tip: t.comfortHardwareLimitText,
      });
    }
  } else {
    subtitle =
      lang === 'ru'
        ? 'WinCC Professional / V7-V8: свойства Tag Logging и SQL Server'
        : 'WinCC Professional / V7-V8: Tag Logging & SQL Server Properties';

    items.push({
      label: 'Total SQL Storage (MDF + LDF)',
      value: formatGb(proData.result.totalStorageGb, lang),
      tip: t.cheatTipProTotalDb,
    });
    items.push({
      label: 'Attached SQL Segments',
      value: `${proData.result.totalAttachedSegments} / ${proData.result.maxAttachedSegments}`,
      tip:
        lang === 'ru'
          ? 'Рекомендация Siemens (SIOS 34473263): не больше 200 одновременно подключённых сегментов.'
          : 'Siemens recommendation (SIOS 34473263): at most 200 attached segments.',
    });

    proData.result.archiveItems.forEach((arch) => {
      const segLabel =
        arch.segmentPeriod === 'day'
          ? t.proPeriodDay
          : arch.segmentPeriod === 'week'
            ? t.proPeriodWeek
            : t.proPeriodMonth;
      items.push({
        label: `[${arch.name}] Segment period / Single MDF`,
        value: `${segLabel} / ${formatGb(arch.segmentMdfGb, lang)}`,
        tip: `${lang === 'ru' ? arch.nameRu : arch.nameEn} (${arch.segmentCount} seg.)`,
      });
      items.push({
        label: `[${arch.name}] Max size of all segments`,
        value: formatGb(arch.sizeGb, lang),
        tip: arch.path,
      });
    });
  }

  const checklistRules = [
    { num: 1, title: t.storageChecklistRule1Title, badge: t.storageChecklistRule1Badge, desc: t.storageChecklistRule1Desc },
    { num: 2, title: t.storageChecklistRule2Title, badge: t.storageChecklistRule2Badge, desc: t.storageChecklistRule2Desc },
    { num: 3, title: t.storageChecklistRule3Title, badge: t.storageChecklistRule3Badge, desc: t.storageChecklistRule3Desc },
    { num: 4, title: t.storageChecklistRule4Title, badge: t.storageChecklistRule4Badge, desc: t.storageChecklistRule4Desc },
    { num: 5, title: t.storageChecklistRule5Title, badge: t.storageChecklistRule5Badge, desc: t.storageChecklistRule5Desc },
    { num: 6, title: t.storageChecklistRule6Title, badge: t.storageChecklistRule6Badge, desc: t.storageChecklistRule6Desc },
  ];

  const checkedCount = Object.values(checkedRules).filter(Boolean).length;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      titleId="cheat-sheet-title"
      title={t.cheatTitle}
      subtitle={subtitle}
      closeLabel={t.btnCancel}
      maxWidthClass="max-w-2xl"
      icon={
        <div className="w-9 h-9 rounded-lg bg-[#E6F4F5] dark:bg-[#00646E]/30 text-[#00646E] dark:text-[#22C4D6] flex items-center justify-center">
          <ClipboardList className="w-5 h-5" aria-hidden="true" />
        </div>
      }
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (modalView === 'properties') {
                copyToClipboard('ALL', items.map((i) => `${i.label}: ${i.value}`).join('\n'));
              } else {
                const text = [
                  `=== ${t.storageChecklistTitle} ===`,
                  `Status: ${checkedCount}/6`,
                  ...checklistRules.map((r) => `[${checkedRules[r.num] ? 'X' : ' '}] ${r.title}: ${r.desc}`),
                ].join('\n');
                copyToClipboard('CHECKLIST', text);
              }
            }}
            className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#00646E] hover:bg-[#004F57] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copiedKey === 'ALL' || copiedKey === 'CHECKLIST' ? (
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
            ) : (
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            )}
            <span>{lang === 'ru' ? 'Скопировать все' : 'Copy all'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            {lang === 'ru' ? 'Закрыть' : 'Close'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setModalView('properties')}
            className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              modalView === 'properties'
                ? 'bg-white dark:bg-[#111827] text-[#00646E] dark:text-[#22C4D6] shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <Sliders className="w-4 h-4" aria-hidden="true" />
            <span>{t.cheatTabProperties}</span>
          </button>
          <button
            type="button"
            onClick={() => setModalView('checklist')}
            className={`min-h-[38px] px-3 py-1.5 rounded-md text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              modalView === 'checklist'
                ? 'bg-white dark:bg-[#111827] text-[#00646E] dark:text-[#22C4D6] shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            <ShieldCheck className="w-4 h-4" aria-hidden="true" />
            <span>
              {t.cheatTabChecklist} ({checkedCount}/6)
            </span>
          </button>
        </div>

        {modalView === 'properties' && activeTab === 'master_tags' && (
          <div className="flex items-center gap-2 text-xs">
            <span className="text-slate-600 dark:text-slate-400">
              {lang === 'ru' ? 'Платформа:' : 'Platform:'}
            </span>
            {(['unified', 'comfort', 'professional'] as const).map((plat) => (
              <button
                key={plat}
                type="button"
                onClick={() => setTargetPlatform(plat)}
                className={`min-h-[32px] px-2.5 py-1 rounded border text-xs font-medium cursor-pointer ${
                  targetPlatform === plat
                    ? 'border-[#00646E] bg-[#00646E] text-white'
                    : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {plat === 'unified' ? 'Unified' : plat === 'comfort' ? 'Comfort' : 'Professional'}
              </button>
            ))}
          </div>
        )}

        {modalView === 'properties' ? (
          <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-lg border border-slate-200 dark:border-slate-800">
            {items.map((item, idx) => (
              <div key={idx} className="p-3 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {item.label}
                  </div>
                  <div className="text-xs font-mono num-tabular font-semibold text-[#00646E] dark:text-[#22C4D6] mt-0.5 break-all">
                    {item.value}
                  </div>
                  <div className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                    {item.tip}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => copyToClipboard(`item-${idx}`, item.copy ?? item.value)}
                  aria-label={lang === 'ru' ? `Копировать ${item.label}` : `Copy ${item.label}`}
                  className="min-h-[36px] min-w-[36px] inline-flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0 cursor-pointer"
                >
                  {copiedKey === `item-${idx}` ? (
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  ) : (
                    <Copy className="w-4 h-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-600 dark:text-slate-400">{t.storageChecklistSubtitle}</span>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleCheckAll}
                  className="text-xs font-medium text-[#00646E] dark:text-[#22C4D6] hover:underline cursor-pointer"
                >
                  {lang === 'ru' ? 'Отметить все' : 'Check all'}
                </button>
                <button
                  type="button"
                  onClick={handleResetChecklist}
                  className="inline-flex items-center gap-1 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'ru' ? 'Сброс' : 'Reset'}</span>
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {checklistRules.map((rule) => {
                const isChecked = Boolean(checkedRules[rule.num]);
                return (
                  <label
                    key={rule.num}
                    className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-colors ${
                      isChecked
                        ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50/70 dark:bg-emerald-950/25'
                        : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggleRule(rule.num)}
                      className="mt-1 w-4 h-4 accent-[#00646E] shrink-0"
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                          {rule.title}
                        </span>
                        <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {rule.badge}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {rule.desc}
                      </p>
                    </div>
                  </label>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
