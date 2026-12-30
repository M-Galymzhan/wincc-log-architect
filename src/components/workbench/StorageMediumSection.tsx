'use client';

import React from 'react';
import { HardDrive, Copy, Check, Info } from 'lucide-react';
import { Language, NandClass, StorageMediumKey } from '../../lib/types';
import {
  SIEMENS_STORAGE_CATALOG,
  getArticleRecommendation,
  getSiemensArticle,
  normalizeStorageMedium,
} from '../../lib/calculator/mlfbCatalog';
import { hasDatasheetEndurance } from '../../lib/calculator/flashEndurance';
import {
  formatCapacity,
  getStorageMountPath,
} from '../../lib/calculator/sizingHelpers';
import { NumericInput } from '../ui/NumericInput';
import { useCopyFeedback } from '../../hooks/useCopyFeedback';

interface StorageMediumSectionProps {
  lang: Language;
  platform: 'unified' | 'comfort';
  isPcRt: boolean;
  isBasicPanel?: boolean;
  isMssql?: boolean;
  storageMedium: StorageMediumKey;
  storageSizeGb: number;
  nandClass: NandClass;
  /** The NAND class returns to the default of the new medium. */
  onChangeMedium: (medium: StorageMediumKey, defaultSizeGb?: number) => void;
  onChangeSizeGb: (gb: number) => void;
  onChangeNandClass: (nand: NandClass) => void;
  /** Opens the check of the log limits; not offered where logs are limited by records. */
  onCheckLimits?: () => void;
}

const NAND_OPTIONS: { value: NandClass; labelRu: string; labelEn: string; cycles: string }[] = [
  { value: 'slc', labelRu: 'SLC (Industrial)', labelEn: 'SLC (Industrial)', cycles: '60k P/E' },
  { value: 'pslc', labelRu: 'pSLC (High End.)', labelEn: 'pSLC (High End.)', cycles: '20k P/E' },
  { value: 'mlc', labelRu: 'MLC', labelEn: 'MLC', cycles: '3k P/E' },
  { value: 'tlc', labelRu: '3D TLC', labelEn: '3D TLC', cycles: '1k P/E' },
  { value: 'qlc', labelRu: 'QLC', labelEn: 'QLC', cycles: '300 P/E' },
];

export const StorageMediumSection: React.FC<StorageMediumSectionProps> = React.memo(
  ({
    lang,
    platform,
    isPcRt,
    isBasicPanel = false,
    isMssql = false,
    storageMedium,
    storageSizeGb,
    nandClass,
    onChangeMedium,
    onChangeSizeGb,
    onChangeNandClass,
    onCheckLimits,
  }) => {
    const { copiedId, copyText } = useCopyFeedback();
    const normalized = normalizeStorageMedium(storageMedium);
    const currentArticle = getSiemensArticle(normalized);
    const mountPath = getStorageMountPath(platform, normalized, isPcRt, isMssql);

    const availableKeys: StorageMediumKey[] = isPcRt
      ? ['ssd_custom']
      : platform === 'unified'
        ? isBasicPanel
          ? ['usb_16g', 'usb_custom']
          : ['sd_32g_indoor', 'sd_32g_outdoor', 'sd_custom_x51', 'usb_16g', 'usb_custom']
        : ['sd_2g', 'sd_custom', 'usb_16g', 'usb_custom'];

    const isCustomMedium =
      normalized === 'sd_custom_x51' ||
      normalized === 'sd_custom' ||
      normalized === 'usb_custom' ||
      normalized === 'ssd_custom';

    const sizePresets = isPcRt
      ? [128, 256, 512, 1024, 2048]
      : platform === 'comfort' && normalized.startsWith('sd')
        ? [2, 4, 8, 16, 32]
        : [8, 16, 32, 64, 128];

    const handleSelectMedium = (key: StorageMediumKey) => {
      onChangeMedium(key, SIEMENS_STORAGE_CATALOG[key]?.capacityGb);
    };

    return (
      <section className="workbench-panel p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <HardDrive className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {lang === 'ru' ? 'Носитель архива и ресурс памяти' : 'Storage Medium & Flash Endurance'}
            </h2>
          </div>
          <span className="text-xs font-mono num-tabular px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-700 dark:text-slate-300">
            {storageSizeGb} {lang === 'ru' ? 'ГБ' : 'GB'}
          </span>
        </div>

        {onCheckLimits && (
          <button
            type="button"
            onClick={onCheckLimits}
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-[#00646E]/40 dark:border-[#22C4D6]/40 bg-[#E6F4F5] dark:bg-[#00646E]/25 text-[#00646E] dark:text-[#22C4D6] text-xs font-semibold cursor-pointer"
          >
            {lang === 'ru' ? 'Проверить, заполнится ли носитель' : 'Check if the medium will fill up'}
          </button>
        )}

        {isBasicPanel && (
          <div className="p-3 rounded-lg border border-sky-300 dark:border-sky-800 bg-sky-50 dark:bg-sky-950/30 flex items-start gap-2 text-xs text-sky-950 dark:text-sky-200">
            <Info className="w-4 h-4 text-sky-700 dark:text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              {lang === 'ru'
                ? 'Панели Unified Basic (MTP400-1200) не оснащены слотом SD-карт. Архивация выполняется только на USB-накопитель.'
                : 'Unified Basic Panels (MTP400-1200) have no SD card slot. Logging is supported on USB flash storage only.'}
            </span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1">
            <label
              htmlFor={`storage-medium-${platform}`}
              className="text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              {lang === 'ru' ? 'Модель носителя' : 'Storage medium'}
            </label>
            <select
              id={`storage-medium-${platform}`}
              value={availableKeys.includes(normalized) ? normalized : availableKeys[0]}
              onChange={(e) => handleSelectMedium(e.target.value as StorageMediumKey)}
              className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
            >
              {availableKeys.map((key) => {
                const item = SIEMENS_STORAGE_CATALOG[key];
                if (!item) return null;
                return (
                  <option key={key} value={key}>
                    {item.name}
                    {item.verifiedSiemensMlfb ? ` (${item.mlfb})` : ''}
                  </option>
                );
              })}
            </select>
          </div>

          <NumericInput
            id={`storage-size-${platform}`}
            label={lang === 'ru' ? 'Объем носителя' : 'Medium capacity'}
            value={storageSizeGb}
            onChange={onChangeSizeGb}
            min={0.5}
            max={platform === 'comfort' && !isPcRt && normalized.startsWith('sd') ? 32 : 65536}
            softMaxWarning={
              platform === 'comfort' && !isPcRt && normalized.startsWith('sd')
                ? lang === 'ru'
                  ? 'Панели Comfort (WinCE 6.0) поддерживают SDHC до 32 ГБ (FAT32).'
                  : 'Comfort Panels (WinCE 6.0) support SDHC up to 32 GB (FAT32).'
                : undefined
            }
            unit={lang === 'ru' ? 'ГБ' : 'GB'}
            disabled={!isCustomMedium}
          />
        </div>

        {isCustomMedium && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-slate-600 dark:text-slate-400 mr-1">
              {lang === 'ru' ? 'Быстрый выбор:' : 'Presets:'}
            </span>
            {sizePresets.map((gb) => (
              <button
                key={gb}
                type="button"
                onClick={() => onChangeSizeGb(gb)}
                className={`min-h-[34px] px-2.5 py-1 rounded text-xs font-mono num-tabular border transition-colors cursor-pointer ${
                  storageSizeGb === gb
                    ? 'border-[#00646E] bg-[#00646E] text-white dark:border-[#22C4D6] dark:bg-[#00646E]'
                    : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-500'
                }`}
              >
                {formatCapacity(gb, lang)}
              </button>
            ))}
          </div>
        )}

        {!isPcRt && hasDatasheetEndurance(normalized) && (
          <p className="text-xs text-slate-600 dark:text-slate-400">
            {lang === 'ru'
              ? 'Ресурс взят из паспорта карты: более 100 000 циклов на ячейку.'
              : 'Endurance comes from the card data sheet: over 100,000 cycles per cell.'}
          </p>
        )}

        {!isPcRt && !hasDatasheetEndurance(normalized) && (
          <div className="space-y-1.5">
            <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              {lang === 'ru' ? 'Класс памяти NAND (ресурс циклов перезаписи)' : 'NAND Flash Class (P/E endurance)'}
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5" role="radiogroup" aria-label={lang === 'ru' ? 'Класс памяти NAND' : 'NAND class'}>
              {NAND_OPTIONS.map((opt) => {
                const active = nandClass === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => onChangeNandClass(opt.value)}
                    className={`min-h-[44px] px-2 py-1.5 rounded-lg border text-left transition-colors cursor-pointer ${
                      active
                        ? 'border-[#00646E] bg-[#E6F4F5] dark:bg-[#00646E]/25 dark:border-[#22C4D6] text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#0D1524] text-slate-700 dark:text-slate-300 hover:border-slate-400 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="text-xs font-semibold truncate">
                      {lang === 'ru' ? opt.labelRu : opt.labelEn}
                    </div>
                    <div className="text-[11px] font-mono num-tabular text-slate-600 dark:text-slate-400">
                      {opt.cycles}
                    </div>
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {currentArticle.verifiedSiemensMlfb
                ? lang === 'ru'
                  ? 'Siemens не публикует ресурс этого носителя. Срок службы ниже считается по выбранному классу и остаётся оценкой.'
                  : 'Siemens does not publish the endurance of this medium. The lifespan follows the selected class and is an estimate.'
                : lang === 'ru'
                  ? 'Класс памяти и число циклов смотрите в паспорте накопителя.'
                  : 'See the data sheet of the drive for its memory class and cycle count.'}
            </p>
          </div>
        )}

        <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                {currentArticle.name}
              </span>
              <span className="text-xs font-mono text-[#00646E] dark:text-[#22C4D6]">
                {currentArticle.mlfb}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {lang === 'ru' ? currentArticle.descriptionRu : currentArticle.descriptionEn}
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-400">
              {lang === 'ru' ? 'Применение: ' : 'Recommended for: '}
              <span className="font-medium text-slate-800 dark:text-slate-200">
                {getArticleRecommendation(currentArticle, lang)}
              </span>
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
              <span className="text-slate-600 dark:text-slate-400">
                {lang === 'ru' ? 'Путь в TIA Portal:' : 'TIA Portal path:'}
              </span>
              <button
                type="button"
                onClick={() => copyText(mountPath, 'mount-path')}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-mono text-slate-900 dark:text-slate-100 hover:border-[#00646E] cursor-pointer"
                title={lang === 'ru' ? 'Копировать путь' : 'Copy mount path'}
              >
                <span>{mountPath}</span>
                {copiedId === 'mount-path' ? (
                  <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                ) : (
                  <Copy className="w-3 h-3 opacity-60" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>

          {currentArticle.verifiedSiemensMlfb && (
            <button
              type="button"
              onClick={() => copyText(currentArticle.mlfb, 'mlfb')}
              className="min-h-[40px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
            >
              {copiedId === 'mlfb' ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>{lang === 'ru' ? 'Скопировано' : 'Copied'}</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'ru' ? 'Копировать MLFB' : 'Copy MLFB'}</span>
                </>
              )}
            </button>
          )}
        </div>
      </section>
    );
  }
);

StorageMediumSection.displayName = 'StorageMediumSection';
