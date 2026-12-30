'use client';

import React, { useState, useMemo, useCallback } from 'react';
import {
  MasterLoggingTag,
  Language,
  LoggingMode,
  TriggerMode,
  LimitScope,
  SmoothingMode,
  CompressionMode,
  TagDataType,
  UnifiedDataLogConfig,
  ComfortDataLogConfig,
  ToastMessage,
  createId,
} from '../../lib/types';
import {
  smoothingSavedPct,
  checkTagCompatibility,
} from '../../lib/calculator/smoothingEngine';
import { translations } from '../../lib/i18n';
import { getHighLimit, getLowLimit } from '../../lib/tiaSchema';
import type { ProjectContextValue } from '../../hooks/useProjectStore';
import { ImportTagsModal } from '../ImportTagsModal';
import { BulkAddModal } from '../BulkAddModal';
import { SelectDataLogModal } from '../SelectDataLogModal';
import { ConfirmModal } from '../ConfirmModal';
import { ExportTiaDropdown } from '../ExportTiaDropdown';
import { Drawer } from '../ui/Drawer';
import { Modal } from '../ui/Modal';
import { NumericInput } from '../ui/NumericInput';
import { WorkbenchLayout } from '../workbench/WorkbenchLayout';
import { TagDataTable, TagDataTableColumn } from '../workbench/TagDataTable';
import { KpiMetricCard, KpiStatGrid } from '../workbench/KpiRail';
import { SmoothingImpactChart } from '../charts/SmoothingImpactChart';
import { convertToMasterTags, ParsedTagItem } from '../../lib/tagImporter';
import { buildBulkRows } from '../../lib/bulkTags';
import { masterBaseRate, masterLoggingRate } from '../../lib/calculator/loggingRates';
import {
  formatRate,
  rateUnit,
} from '../../lib/calculator/sizingHelpers';
import { importToast } from '../ImportTagsModal';
import { StarterNotice } from '../workbench/StarterNotice';
import { createDefaultMasterTags } from '../../lib/projectDefaults';
import { isStarterList } from '../../lib/starterExample';
import {
  generateTiaPortalCsv,
  generateTiaPortalXlsx,
  downloadFile,
  downloadXlsxFile,
  TiaXlsxExportOptions,
} from '../../lib/tiaExporter';
import {
  SlidersHorizontal,
  Plus,
  Trash2,
  ArrowRightLeft,
  Upload,
  AlertTriangle,
  Pencil,
} from 'lucide-react';

interface MasterTagsTabProps {
  masterTags: MasterLoggingTag[];
  setMasterTags: React.Dispatch<React.SetStateAction<MasterLoggingTag[]>>;
  onPushToUnified: (tags: MasterLoggingTag[], targetDataLogId?: string) => void;
  onPushToComfort: (tags: MasterLoggingTag[], targetDataLogId?: string) => void;
  onPushToProfessional: (tags: MasterLoggingTag[]) => void;
  onPullFromRuntime: (runtime: 'unified' | 'comfort' | 'professional') => void;
  unifiedDataLogs: UnifiedDataLogConfig[];
  comfortDataLogs: ComfortDataLogConfig[];
  lang: Language;
  onShowToast: (message: string, type?: ToastMessage['type']) => void;
  /** Changes the project in one undo step and offers to undo it in the toast. */
  onApply: ProjectContextValue['updateProject'];
}

const DATA_TYPES: TagDataType[] = ['Real', 'LReal', 'DInt', 'Int', 'Bool', 'String'];

export const MasterTagsTab: React.FC<MasterTagsTabProps> = React.memo(
  ({
    masterTags,
    setMasterTags,
    onPushToUnified,
    onPushToComfort,
    onPushToProfessional,
    onPullFromRuntime,
    unifiedDataLogs,
    comfortDataLogs,
    lang,
    onShowToast,
    onApply,
  }) => {
    const t = translations[lang];
    const applyTags = useCallback(
      (
        updater: (prev: MasterLoggingTag[]) => MasterLoggingTag[],
        message: string,
        type?: ToastMessage['type']
      ) => onApply((p) => ({ ...p, masterTags: updater(p.masterTags) }), message, type),
      [onApply]
    );
    const [modeFilter, setModeFilter] = useState<string>('all');
    const [smoothingFilter, setSmoothingFilter] = useState<string>('all');
    const [editingId, setEditingId] = useState<string | null>(null);
    const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [isClearConfirmOpen, setIsClearConfirmOpen] = useState(false);
    const [dataLogModal, setDataLogModal] = useState<{
      open: boolean;
      target: 'unified' | 'comfort';
    }>({ open: false, target: 'unified' });
    const [comfortCompatModal, setComfortCompatModal] = useState<{
      open: boolean;
      warnings: string[];
    }>({ open: false, warnings: [] });

    const editingTag = useMemo(
      () => masterTags.find((tag) => tag.id === editingId) || null,
      [masterTags, editingId]
    );

    const handleUpdateTag = useCallback(
      (id: string, patch: Partial<MasterLoggingTag>) => {
        setMasterTags((prev) => prev.map((tag) => (tag.id === id ? { ...tag, ...patch } : tag)));
      },
      [setMasterTags]
    );

    const handleDeleteTag = useCallback(
      (id: string) => {
        if (editingId === id) setEditingId(null);
        applyTags(
          (prev) => prev.filter((tag) => tag.id !== id),
          lang === 'ru' ? 'Тег удалён' : 'Tag removed',
          'info'
        );
      },
      [applyTags, editingId, lang]
    );

    const handleAddTag = () => {
      const next: MasterLoggingTag = {
        id: createId('mt'),
        name: `Log_Tag_${masterTags.length + 1}`,
        processTag: '',
        description: '',
        dataType: 'Real',
        loggingMode: 'cyclic',
        cycleSec: 1,
        cycleFactor: 1,
        smoothingMode: 'no_smoothing',
        limitScope: 'no_limits',
        compressionMode: 'no_compression',
        count: 1,
        targetLogName: unifiedDataLogs[0]?.name || 'Process_DataLog',
      };
      setMasterTags((prev) => [...prev, next]);
      setEditingId(next.id);
    };

    const isStarter = useMemo(
      () => isStarterList(masterTags, createDefaultMasterTags(lang)),
      [masterTags, lang]
    );
    const handleClearStarter = () =>
      onApply(
        (project) => ({ ...project, masterTags: [] }),
        lang === 'ru' ? 'Пример убран' : 'Example removed',
        'info'
      );

    const handleImportTags = (parsed: ParsedTagItem[], mode: 'append' | 'replace') => {
      const converted = convertToMasterTags(parsed);
      applyTags(
        (prev) => (mode === 'replace' ? converted : [...prev, ...converted]),
        importToast(converted.length, [], lang)
      );
    };

    const handleBulkAdd = (params: {
      count: number;
      prefix: string;
      cycleSec: number;
      mode: 'cyclic' | 'onchange';
      dataType?: TagDataType;
      asGroup?: boolean;
    }) => {
      const targetLogName = unifiedDataLogs[0]?.name || 'Process_DataLog';
      const rows = buildBulkRows<MasterLoggingTag>(params, ({ name, count }) => ({
        id: createId('mt'),
        name,
        processTag: '',
        description: '',
        dataType: params.dataType || 'Real',
        loggingMode: params.mode,
        cycleSec: params.cycleSec,
        cycleFactor: 1,
        smoothingMode: 'no_smoothing',
        limitScope: 'no_limits',
        compressionMode: 'no_compression',
        count,
        targetLogName,
      }));
      const added = rows.reduce((sum, row) => sum + row.count, 0);
      applyTags(
        (prev) => [...prev, ...rows],
        lang === 'ru' ? `Добавлено мастер-тегов: ${added}` : `Added ${added} master tags`
      );
    };

    const initiateComfortPush = () => {
      const allWarnings: string[] = [];
      masterTags.forEach((tag) => {
        const compat = checkTagCompatibility(tag, 'comfort');
        if (compat.status !== 'full') {
          const reason = lang === 'ru' ? compat.reasonsRu[0] : compat.reasonsEn[0];
          if (reason) allWarnings.push(`${tag.name}: ${reason}`);
        }
      });
      if (allWarnings.length > 0) {
        setComfortCompatModal({ open: true, warnings: allWarnings.slice(0, 8) });
      } else {
        setDataLogModal({ open: true, target: 'comfort' });
      }
    };

    const stats = useMemo(() => {
      let totalInstances = 0;
      let rawRate = 0;
      let effectiveRate = 0;
      let smoothedCount = 0;
      let comfortIssueCount = 0;

      masterTags.forEach((tag) => {
        const qty = Math.max(1, tag.count || 1);
        totalInstances += qty;
        rawRate += masterBaseRate(tag) * qty;
        effectiveRate += masterLoggingRate(tag) * qty;
        if (
          (tag.smoothingMode && tag.smoothingMode !== 'no_smoothing') ||
          (tag.limitScope && tag.limitScope !== 'no_limits')
        ) {
          smoothedCount += qty;
        }
        const compat = checkTagCompatibility(tag, 'comfort');
        if (compat.status !== 'full') comfortIssueCount += 1;
      });

      const savedPct = rawRate > 0 ? Math.max(0, Math.round((1 - effectiveRate / rawRate) * 100)) : 0;
      return { totalInstances, rawRate, effectiveRate, smoothedCount, comfortIssueCount, savedPct };
    }, [masterTags]);

    const filteredTags = useMemo(() => {
      return masterTags.filter((tag) => {
        if (modeFilter !== 'all' && tag.loggingMode !== modeFilter) return false;
        if (smoothingFilter === 'smoothed' && (!tag.smoothingMode || tag.smoothingMode === 'no_smoothing')) {
          return false;
        }
        if (smoothingFilter === 'raw' && tag.smoothingMode && tag.smoothingMode !== 'no_smoothing') {
          return false;
        }
        return true;
      });
    }, [masterTags, modeFilter, smoothingFilter]);

    const columns: TagDataTableColumn<MasterLoggingTag>[] = useMemo(
      () => [
        {
          key: 'name',
          header: lang === 'ru' ? 'Имя тега / Описание' : 'Tag Name / Description',
          widthClass: 'min-w-[180px]',
          render: (tag) => (
            <div className="min-w-0">
              <div className="font-mono font-semibold text-slate-900 dark:text-slate-100 truncate">
                {tag.name}
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate">
                {tag.description || tag.processTag}
              </div>
            </div>
          ),
        },
        {
          key: 'dataType',
          header: lang === 'ru' ? 'Тип' : 'Type',
          widthClass: 'w-24 min-w-[92px]',
          render: (tag) => (
            <select
              value={tag.dataType}
              onChange={(e) => handleUpdateTag(tag.id, { dataType: e.target.value as TagDataType })}
              aria-label={lang === 'ru' ? 'Тип данных' : 'Data type'}
              className="w-full min-h-[34px] px-1.5 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-800 dark:text-slate-200"
            >
              {DATA_TYPES.map((dt) => (
                <option key={dt} value={dt}>
                  {dt}
                </option>
              ))}
            </select>
          ),
        },
        {
          key: 'cycle',
          header: lang === 'ru' ? 'Цикл / Режим' : 'Cycle / Mode',
          widthClass: 'w-32',
          render: (tag) => (
            <div className="space-y-0.5">
              {tag.loggingMode === 'cyclic' ? (
                <NumericInput
                  compact
                  ariaLabel={lang === 'ru' ? 'Цикл в секундах' : 'Cycle in seconds'}
                  value={tag.cycleSec}
                  min={0.01}
                  unit={lang === 'ru' ? 'с' : 's'}
                  onChange={(val) => handleUpdateTag(tag.id, { cycleSec: val })}
                />
              ) : (
                <div className="font-mono text-[11px] font-medium text-slate-700 dark:text-slate-300">
                  {tag.loggingMode === 'ondemand'
                    ? lang === 'ru'
                      ? 'По триггеру'
                      : 'On demand'
                    : t.modeOnChange}
                </div>
              )}
              {tag.loggingMode === 'cyclic' && tag.cycleFactor && tag.cycleFactor > 1 && (
                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">
                  x{tag.cycleFactor}
                </div>
              )}
            </div>
          ),
        },
        {
          key: 'count',
          header: lang === 'ru' ? 'Кол-во' : 'Qty',
          widthClass: 'w-24 min-w-[92px]',
          render: (tag) => (
            <NumericInput
              compact
              ariaLabel={lang === 'ru' ? 'Количество' : 'Quantity'}
              value={tag.count}
              min={1}
              integer
              onChange={(val) => handleUpdateTag(tag.id, { count: val })}
            />
          ),
        },
        {
          key: 'smoothing',
          header: lang === 'ru' ? 'Сглаживание' : 'Smoothing',
          widthClass: 'w-32',
          render: (tag) => {
            const pct = smoothingSavedPct(tag);
            return (
              <button
                type="button"
                onClick={() => setEditingId(tag.id)}
                className="text-left text-xs hover:underline cursor-pointer"
              >
                <div className="font-medium text-slate-800 dark:text-slate-200">
                  {tag.smoothingMode === 'swinging_door'
                    ? 'Swinging Door'
                    : tag.smoothingMode === 'relative_value'
                      ? lang === 'ru'
                        ? 'Отн. %'
                        : 'Relative %'
                      : tag.smoothingMode === 'value'
                        ? lang === 'ru'
                          ? 'Абс. дельта'
                          : 'Abs. delta'
                        : tag.smoothingMode === 'compare_values'
                          ? lang === 'ru'
                            ? 'Сравнение'
                            : 'Compare'
                          : lang === 'ru'
                            ? 'Нет'
                            : 'None'}
                </div>
                {pct > 0 && (
                  <div className="text-[11px] font-mono num-tabular text-emerald-700 dark:text-emerald-400">
                    -{pct}%
                  </div>
                )}
              </button>
            );
          },
        },
        {
          key: 'compat',
          header: lang === 'ru' ? 'Совместимость' : 'Platforms',
          widthClass: 'w-32',
          render: (tag) => {
            return (
              <div className="flex items-center gap-1 font-mono text-[10px] font-semibold">
                {(['unified', 'comfort', 'professional'] as const).map((platform) => {
                  const compat = checkTagCompatibility(tag, platform);
                  const isFull = compat.status === 'full';
                  const short = { unified: 'UNI', comfort: 'CMF', professional: 'PRO' }[platform];
                  const reasons = lang === 'ru' ? compat.reasonsRu : compat.reasonsEn;
                  return (
                    <span
                      key={platform}
                      title={isFull ? `${short}: OK` : reasons.join(' ')}
                      className={`px-1.5 py-0.5 rounded ${
                        isFull
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                          : 'bg-amber-100 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300'
                      }`}
                    >
                      {isFull ? short : `${short}!`}
                    </span>
                  );
                })}
              </div>
            );
          },
        },
        {
          key: 'actions',
          header: '',
          widthClass: 'w-20',
          align: 'right',
          render: (tag) => (
            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                onClick={() => setEditingId(tag.id)}
                aria-label={lang === 'ru' ? `Редактировать ${tag.name}` : `Edit ${tag.name}`}
                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md text-slate-600 hover:text-[#00646E] dark:text-slate-300 dark:hover:text-[#22C4D6] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Pencil className="w-4 h-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => handleDeleteTag(tag.id)}
                aria-label={lang === 'ru' ? `Удалить ${tag.name}` : `Delete ${tag.name}`}
                className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          ),
        },
      ],
      [lang, t.modeOnChange, handleUpdateTag, handleDeleteTag]
    );

    const kpiRail = (
      <>
        <KpiMetricCard
          lang={lang}
          label={lang === 'ru' ? 'Эффективная скорость записи' : 'Effective Write Rate'}
          value={`${formatRate(stats.effectiveRate)} ${lang === 'ru' ? 'зап/с' : 'rec/s'}`}
          sublabel={
            lang === 'ru'
              ? `Сглаживание и пределы: -${stats.savedPct}%, оценка (от ${formatRate(stats.rawRate)} зап/с)`
              : `Smoothing and limits: -${stats.savedPct}%, estimate (from ${formatRate(stats.rawRate)} rec/s)`
          }
          status="safe"
        />

        <KpiStatGrid
          items={[
            {
              label: lang === 'ru' ? 'Всего экземпляров' : 'Total Tag Instances',
              value: stats.totalInstances.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US'),
              tone: 'accent',
            },
            {
              label: lang === 'ru' ? 'Тегов со сглаживанием' : 'Smoothed Tags',
              value: stats.smoothedCount.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US'),
            },
            {
              label: lang === 'ru' ? 'Строк в таблице' : 'Master Rows',
              value: String(masterTags.length),
            },
            {
              label: lang === 'ru' ? 'Замечаний Comfort' : 'Comfort Downgrades',
              value: String(stats.comfortIssueCount),
              tone: stats.comfortIssueCount > 0 ? 'warning' : 'safe',
            },
          ]}
        />

        <div className="workbench-panel p-4">
          <SmoothingImpactChart
            rawRatePerSec={stats.rawRate}
            effectiveRatePerSec={stats.effectiveRate}
            lang={lang}
          />
        </div>
      </>
    );

    return (
      <>
        <WorkbenchLayout
          lang={lang}
          kpiRail={kpiRail}
          mobileSummaryPrimaryLabel={lang === 'ru' ? 'Эфф. скорость' : 'Effective Rate'}
          mobileSummaryPrimaryValue={`${formatRate(stats.effectiveRate)} ${rateUnit(lang)}`}
          mobileSummarySecondaryLabel={lang === 'ru' ? 'Экономия' : 'Saved'}
          mobileSummarySecondaryValue={`-${stats.savedPct}%`}
          warningCount={stats.comfortIssueCount}
        >
          {isStarter && (
            <StarterNotice
              lang={lang}
              tagCount={masterTags.reduce((sum, tag) => sum + tag.count, 0)}
              onImport={() => setIsImportModalOpen(true)}
              onClear={handleClearStarter}
            />
          )}

          {/* 1. Sync & Direct Export Bar */}
          <section className="workbench-panel p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'ru'
                    ? 'Синхронизация с калькуляторами и экспорт TIA Portal'
                    : 'Calculator Synchronization & TIA Portal Export'}
                </h2>
              </div>

              <ExportTiaDropdown
                lang={lang}
                onExportXlsx={async (opts?: TiaXlsxExportOptions) => {
                  const bytes = await generateTiaPortalXlsx(
                    'master_tags',
                    masterTags,
                    'Process_DataLog',
                    undefined,
                    opts
                  );
                  downloadXlsxFile(bytes, 'TIA_Master_Logging_Tags.xlsx');
                  onShowToast(t.toastExportXlsx, 'success');
                }}
                onExportCsv={() => {
                  const csv = generateTiaPortalCsv('master_tags', masterTags, 'Process_DataLog');
                  downloadFile(csv, 'TIA_Master_Logging_Tags.csv');
                  onShowToast(t.toastExportCsv, 'success');
                }}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {lang === 'ru' ? 'Отправить мастер-теги в расчет:' : 'Push master tags to calculator:'}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={masterTags.length === 0}
                    onClick={() => setDataLogModal({ open: true, target: 'unified' })}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-[#00646E] hover:bg-[#004F57] text-white font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    &rarr; Unified
                  </button>
                  <button
                    type="button"
                    disabled={masterTags.length === 0}
                    onClick={initiateComfortPush}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    &rarr; Comfort
                  </button>
                  <button
                    type="button"
                    disabled={masterTags.length === 0}
                    onClick={() => onPushToProfessional(masterTags)}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    &rarr; Professional
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800 space-y-2">
                <div className="font-semibold text-slate-800 dark:text-slate-200">
                  {lang === 'ru' ? 'Загрузить теги из вкладки:' : 'Pull tags from calculator:'}
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => onPullFromRuntime('unified')}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium cursor-pointer"
                  >
                    &larr; Unified
                  </button>
                  <button
                    type="button"
                    onClick={() => onPullFromRuntime('comfort')}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium cursor-pointer"
                  >
                    &larr; Comfort
                  </button>
                  <button
                    type="button"
                    onClick={() => onPullFromRuntime('professional')}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 font-medium cursor-pointer"
                  >
                    &larr; Professional
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Master Tags Table */}
          <section className="workbench-panel p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'ru' ? 'Таблица мастер-тегов архивации' : 'Master Logging Tags Table'} ({masterTags.length})
                </h2>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleAddTag}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#00646E] hover:bg-[#004F57] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                  <span>{lang === 'ru' ? 'Добавить тег' : 'Add tag'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsBulkModalOpen(true)}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                >
                  {lang === 'ru' ? 'Пакет +N' : 'Bulk +N'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsImportModalOpen(true)}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'ru' ? 'Импорт TIA' : 'Import TIA'}</span>
                </button>
                {masterTags.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsClearConfirmOpen(true)}
                    className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                  >
                    {lang === 'ru' ? 'Очистить' : 'Clear'}
                  </button>
                )}
              </div>
            </div>

            <TagDataTable
              lang={lang}
              items={filteredTags}
              columns={columns}
              getSearchText={(tag) => `${tag.name} ${tag.processTag} ${tag.description} ${tag.dataType}`}
              emptyMessage={
                lang === 'ru'
                  ? 'Мастер-таблица пуста. Добавьте тег, импортируйте из TIA или загрузите из вкладки.'
                  : 'Master tag list is empty. Add a tag, import from TIA, or pull from a calculator tab.'
              }
              filters={[
                {
                  id: 'mode',
                  label: lang === 'ru' ? 'Режим' : 'Mode',
                  value: modeFilter,
                  onChange: setModeFilter,
                  options: [
                    { value: 'all', label: lang === 'ru' ? 'Все режимы' : 'All modes' },
                    { value: 'cyclic', label: t.modeCyclic },
                    { value: 'onchange', label: t.modeOnChange },
                    { value: 'ondemand', label: lang === 'ru' ? 'По триггеру' : 'On demand' },
                  ],
                },
                {
                  id: 'smoothing',
                  label: lang === 'ru' ? 'Сглаживание' : 'Smoothing',
                  value: smoothingFilter,
                  onChange: setSmoothingFilter,
                  options: [
                    { value: 'all', label: lang === 'ru' ? 'Любое сглаживание' : 'Any smoothing' },
                    { value: 'smoothed', label: lang === 'ru' ? 'Со сглаживанием' : 'Smoothed only' },
                    { value: 'raw', label: lang === 'ru' ? 'Без сглаживания' : 'Unsmoothed only' },
                  ],
                },
              ]}
              modeOptions={[
                { value: 'cyclic', label: t.modeCyclic },
                { value: 'onchange', label: t.modeOnChange },
                { value: 'ondemand', label: lang === 'ru' ? 'По триггеру' : 'On demand' },
              ]}
              onBulkSetCycle={(ids, cycleSec) => {
                const idSet = new Set(ids);
                setMasterTags((prev) =>
                  prev.map((tag) => (idSet.has(tag.id) ? { ...tag, cycleSec } : tag))
                );
              }}
              onBulkSetMode={(ids, mode) => {
                const idSet = new Set(ids);
                setMasterTags((prev) =>
                  prev.map((tag) =>
                    idSet.has(tag.id) ? { ...tag, loggingMode: mode as LoggingMode } : tag
                  )
                );
              }}
              onBulkSetDataType={(ids, dataType) => {
                const idSet = new Set(ids);
                setMasterTags((prev) =>
                  prev.map((tag) => (idSet.has(tag.id) ? { ...tag, dataType } : tag))
                );
              }}
              onBulkDelete={(ids) => {
                const idSet = new Set(ids);
                applyTags(
                  (prev) => prev.filter((tag) => !idSet.has(tag.id)),
                  lang === 'ru' ? `Удалено строк: ${ids.length}` : `Deleted ${ids.length} rows`,
                  'info'
                );
              }}
            />
          </section>
        </WorkbenchLayout>

        {/* Accessible Slide-Over Tag Inspector Drawer */}
        <Drawer
          isOpen={Boolean(editingTag)}
          onClose={() => setEditingId(null)}
          titleId="master-tag-inspector-title"
          title={editingTag?.name || (lang === 'ru' ? 'Параметры тега' : 'Tag Inspector')}
          subtitle={lang === 'ru' ? 'Свойства архивирования TIA Portal' : 'TIA Portal Logging Properties'}
          closeLabel={lang === 'ru' ? 'Закрыть инспектор' : 'Close inspector'}
          widthClass="max-w-lg"
        >
          {editingTag && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="mt-name" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'ru' ? 'Имя тега архива' : 'Logging tag name'}
                  </label>
                  <input
                    id="mt-name"
                    type="text"
                    value={editingTag.name}
                    onChange={(e) => handleUpdateTag(editingTag.id, { name: e.target.value })}
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="mt-process" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'ru' ? 'Тег ПЛК (Process tag)' : 'Process tag (PLC)'}
                  </label>
                  <input
                    id="mt-process"
                    type="text"
                    value={editingTag.processTag}
                    onChange={(e) => handleUpdateTag(editingTag.id, { processTag: e.target.value })}
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-1">
                <label htmlFor="mt-desc" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {lang === 'ru' ? 'Описание / комментарий' : 'Description / comment'}
                </label>
                <input
                  id="mt-desc"
                  type="text"
                  value={editingTag.description}
                  onChange={(e) => handleUpdateTag(editingTag.id, { description: e.target.value })}
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="mt-type" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'ru' ? 'Тип данных' : 'Data type'}
                  </label>
                  <select
                    id="mt-type"
                    value={editingTag.dataType}
                    onChange={(e) => handleUpdateTag(editingTag.id, { dataType: e.target.value as TagDataType })}
                    className="w-full min-h-[40px] px-2.5 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524]"
                  >
                    {DATA_TYPES.map((dt) => (
                      <option key={dt} value={dt}>
                        {dt}
                      </option>
                    ))}
                  </select>
                </div>

                <NumericInput
                  label={lang === 'ru' ? 'Кол-во' : 'Count'}
                  value={editingTag.count}
                  min={1}
                  integer
                  onChange={(val) => handleUpdateTag(editingTag.id, { count: val })}
                />

                <div className="flex flex-col gap-1">
                  <label htmlFor="mt-log" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'ru' ? 'Журнал' : 'Data log'}
                  </label>
                  <input
                    id="mt-log"
                    type="text"
                    list="mt-log-names"
                    value={editingTag.targetLogName ?? ''}
                    onChange={(e) => handleUpdateTag(editingTag.id, { targetLogName: e.target.value })}
                    className="w-full min-h-[40px] px-3 py-2 text-sm font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
                  />
                  <datalist id="mt-log-names">
                    {[...new Set([...unifiedDataLogs, ...comfortDataLogs].map((log) => log.name))].map((name) => (
                      <option key={name} value={name} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="mt-mode" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'ru' ? 'Режим архивирования' : 'Logging mode'}
                  </label>
                  <select
                    id="mt-mode"
                    value={editingTag.loggingMode}
                    onChange={(e) =>
                      handleUpdateTag(editingTag.id, { loggingMode: e.target.value as LoggingMode })
                    }
                    className="w-full min-h-[40px] px-2.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524]"
                  >
                    <option value="cyclic">{t.modeCyclic}</option>
                    <option value="onchange">{t.modeOnChange}</option>
                    <option value="ondemand">{lang === 'ru' ? 'По триггеру (On demand)' : 'On demand'}</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="mt-smoothing" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'ru' ? 'Сглаживание (Smoothing)' : 'Smoothing mode'}
                  </label>
                  <select
                    id="mt-smoothing"
                    value={editingTag.smoothingMode || 'no_smoothing'}
                    onChange={(e) =>
                      handleUpdateTag(editingTag.id, {
                        smoothingMode: e.target.value as SmoothingMode,
                        smoothingDelta: editingTag.smoothingDelta ?? 1,
                      })
                    }
                    className="w-full min-h-[40px] px-2.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524]"
                  >
                    <option value="no_smoothing">{lang === 'ru' ? 'Без сглаживания' : 'No smoothing'}</option>
                    <option value="compare_values">{lang === 'ru' ? 'Сравнение значений' : 'Compare values'}</option>
                    <option value="value">{lang === 'ru' ? 'Абсолютная дельта' : 'Absolute delta'}</option>
                    <option value="relative_value">{lang === 'ru' ? 'Относительная дельта (%)' : 'Relative delta (%)'}</option>
                    <option value="swinging_door">Swinging Door</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <NumericInput
                  label={
                    editingTag.loggingMode === 'cyclic'
                      ? lang === 'ru'
                        ? 'Цикл архивации'
                        : 'Logging cycle'
                      : lang === 'ru'
                        ? 'Цикл опроса'
                        : 'Acquisition cycle'
                  }
                  value={editingTag.cycleSec || 1}
                  min={0.01}
                  unit={lang === 'ru' ? 'с' : 's'}
                  onChange={(val) => handleUpdateTag(editingTag.id, { cycleSec: val })}
                />
                {editingTag.loggingMode === 'cyclic' ? (
                  <NumericInput
                    label={lang === 'ru' ? 'Множитель цикла' : 'Cycle factor'}
                    value={editingTag.cycleFactor ?? 1}
                    min={1}
                    max={32767}
                    integer
                    onChange={(val) => handleUpdateTag(editingTag.id, { cycleFactor: val })}
                  />
                ) : (
                  <NumericInput
                    label={
                      editingTag.loggingMode === 'onchange'
                        ? lang === 'ru'
                          ? 'Изменений в секунду'
                          : 'Changes per second'
                        : lang === 'ru'
                          ? 'Срабатываний в секунду'
                          : 'Triggers per second'
                    }
                    value={masterBaseRate(editingTag)}
                    min={0}
                    unit={lang === 'ru' ? '/с' : '/s'}
                    helperText={
                      editingTag.changeRatePerSec
                        ? undefined
                        : lang === 'ru'
                          ? 'Оценка, замените своим значением'
                          : 'Estimate, enter your own value'
                    }
                    onChange={(val) =>
                      handleUpdateTag(editingTag.id, { changeRatePerSec: val > 0 ? val : undefined })
                    }
                  />
                )}
              </div>

              {editingTag.loggingMode !== 'ondemand' && (
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    {editingTag.smoothingMode &&
                      !['no_smoothing', 'compare_values'].includes(editingTag.smoothingMode) && (
                        <NumericInput
                          compact
                          label={lang === 'ru' ? 'Зона нечувств. (Delta)' : 'Deadband (Delta)'}
                          value={editingTag.smoothingDelta ?? 1}
                          min={0}
                          onChange={(val) => handleUpdateTag(editingTag.id, { smoothingDelta: val })}
                        />
                      )}
                    <NumericInput
                      compact
                      label={lang === 'ru' ? 'Мин. интервал (с)' : 'Min time (s)'}
                      value={editingTag.minTimeSec ?? 0}
                      min={0}
                      onChange={(val) =>
                        handleUpdateTag(editingTag.id, { minTimeSec: val > 0 ? val : undefined })
                      }
                    />
                    <NumericInput
                      compact
                      label={lang === 'ru' ? 'Макс. интервал (с)' : 'Max time (s)'}
                      value={editingTag.maxTimeSec ?? 0}
                      min={0}
                      onChange={(val) =>
                        handleUpdateTag(editingTag.id, { maxTimeSec: val > 0 ? val : undefined })
                      }
                    />
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                    {lang === 'ru'
                      ? `0 отключает интервал. В журнал попадёт около ${formatRate(masterLoggingRate(editingTag))} зап/с на тег. Доля после сглаживания принята как оценка: точная зависит от шума сигнала.`
                      : `0 disables the interval. About ${formatRate(masterLoggingRate(editingTag))} rec/s per tag reach the log. The share left after smoothing is an estimate and depends on signal noise.`}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="flex flex-col gap-1">
                  <label htmlFor="mt-limits" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'ru' ? 'Фильтр пределов (Limits)' : 'Limit scope'}
                  </label>
                  <select
                    id="mt-limits"
                    value={editingTag.limitScope || 'no_limits'}
                    onChange={(e) =>
                      handleUpdateTag(editingTag.id, { limitScope: e.target.value as LimitScope })
                    }
                    className="w-full min-h-[40px] px-2.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524]"
                  >
                    <option value="no_limits">{lang === 'ru' ? 'Без ограничений' : 'No limits'}</option>
                    <option value="within_limits">{lang === 'ru' ? 'Внутри диапазона' : 'Within limits'}</option>
                    <option value="within_or_equal">{lang === 'ru' ? 'Внутри, включая границы' : 'Within or equal'}</option>
                    <option value="outside_limits">{lang === 'ru' ? 'Вне диапазона' : 'Outside limits'}</option>
                    <option value="outside_or_equal">{lang === 'ru' ? 'Вне, включая границы' : 'Outside or equal'}</option>
                    <option value="greater">{lang === 'ru' ? 'Больше порога' : 'Greater than'}</option>
                    <option value="greater_or_equal">{lang === 'ru' ? 'Больше или равно' : 'Greater or equal'}</option>
                    <option value="less">{lang === 'ru' ? 'Меньше порога' : 'Less than'}</option>
                    <option value="less_or_equal">{lang === 'ru' ? 'Меньше или равно' : 'Less or equal'}</option>
                  </select>
                </div>

                <div className="flex flex-col gap-1">
                  <label htmlFor="mt-compression" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'ru' ? 'Агрегация (Compression)' : 'Compression mode'}
                  </label>
                  <select
                    id="mt-compression"
                    value={editingTag.compressionMode || 'no_compression'}
                    onChange={(e) =>
                      handleUpdateTag(editingTag.id, {
                        compressionMode: e.target.value as CompressionMode,
                      })
                    }
                    className="w-full min-h-[40px] px-2.5 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524]"
                  >
                    <option value="no_compression">{lang === 'ru' ? 'Нет' : 'None'}</option>
                    <option value="average">{lang === 'ru' ? 'Среднее (Average)' : 'Average'}</option>
                    <option value="time_average_stepped">Time average stepped</option>
                    <option value="minimum">Minimum</option>
                    <option value="min_with_timestamp">Minimum with time stamp</option>
                    <option value="maximum">Maximum</option>
                    <option value="max_with_timestamp">Maximum with time stamp</option>
                    <option value="sum">Sum</option>
                    <option value="end">End</option>
                  </select>
                </div>
              </div>

              {editingTag.limitScope && editingTag.limitScope !== 'no_limits' && (
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800 space-y-2.5">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-800 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(editingTag.useTagLimits)}
                      onChange={(e) => handleUpdateTag(editingTag.id, { useTagLimits: e.target.checked })}
                      className="w-4 h-4 accent-[#00646E]"
                    />
                    <span>{lang === 'ru' ? 'Брать пределы из тега HMI' : 'Use the limits of the HMI tag'}</span>
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {!editingTag.limitScope.startsWith('less') && (
                      <NumericInput
                        compact
                        label={lang === 'ru' ? 'Нижний предел' : 'Low limit'}
                        value={getLowLimit(editingTag) ?? 0}
                        onChange={(val) => handleUpdateTag(editingTag.id, { lowLimit: val })}
                      />
                    )}
                    {!editingTag.limitScope.startsWith('greater') && (
                      <NumericInput
                        compact
                        label={lang === 'ru' ? 'Верхний предел' : 'High limit'}
                        value={getHighLimit(editingTag) ?? 0}
                        onChange={(val) => handleUpdateTag(editingTag.id, { highLimit: val })}
                      />
                    )}
                  </div>
                </div>
              )}

              {editingTag.compressionMode && editingTag.compressionMode !== 'no_compression' && (
                <div className="p-3 rounded-lg bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="flex flex-col gap-1">
                      <label htmlFor="mt-source-log" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                        {lang === 'ru' ? 'Исходный тег архива' : 'Source logging tag'}
                      </label>
                      <input
                        id="mt-source-log"
                        type="text"
                        value={editingTag.sourceLog || ''}
                        onChange={(e) => handleUpdateTag(editingTag.id, { sourceLog: e.target.value })}
                        className="w-full min-h-[34px] px-2.5 py-1 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                      />
                    </div>
                    <NumericInput
                      compact
                      label={lang === 'ru' ? 'Задержка (с)' : 'Delay (s)'}
                      value={editingTag.compressionDelaySec ?? 0}
                      min={0}
                      onChange={(val) =>
                        handleUpdateTag(editingTag.id, { compressionDelaySec: val > 0 ? val : undefined })
                      }
                    />
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-600 dark:text-slate-400">
                    {lang === 'ru'
                      ? 'Агрегация меняет записываемое значение, а не число записей: оно зависит от цикла. Чтобы журнал стал меньше, увеличьте цикл агрегированного тега.'
                      : 'Aggregation changes the logged value, not the number of records: that depends on the cycle. Use a longer cycle for the aggregated tag to make the log smaller.'}
                  </p>
                </div>
              )}

              {editingTag.loggingMode === 'ondemand' && (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="mt-trigger-mode" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {lang === 'ru' ? 'Условие триггера' : 'Trigger edge'}
                    </label>
                    <select
                      id="mt-trigger-mode"
                      value={editingTag.triggerMode || 'rising_edge'}
                      onChange={(e) =>
                        handleUpdateTag(editingTag.id, { triggerMode: e.target.value as TriggerMode })
                      }
                      className="w-full min-h-[36px] px-2 py-1 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    >
                      <option value="rising_edge">{lang === 'ru' ? 'Передний фронт' : 'Rising edge'}</option>
                      <option value="falling_edge">{lang === 'ru' ? 'Задний фронт' : 'Falling edge'}</option>
                      <option value="change">{lang === 'ru' ? 'Любое изменение' : 'On change'}</option>
                    </select>
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="mt-trigger-tag" className="text-xs font-medium text-slate-700 dark:text-slate-300">
                      {lang === 'ru' ? 'Триггерный тег' : 'Trigger tag'}
                    </label>
                    <input
                      id="mt-trigger-tag"
                      type="text"
                      value={editingTag.triggerTag || ''}
                      onChange={(e) => handleUpdateTag(editingTag.id, { triggerTag: e.target.value })}
                      className="w-full min-h-[36px] px-2.5 py-1 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                    />
                  </div>
                  <NumericInput
                    compact
                    label={lang === 'ru' ? 'Бит триггера' : 'Trigger bit'}
                    value={editingTag.triggerBit ?? 0}
                    min={0}
                    max={63}
                    integer
                    onChange={(val) => handleUpdateTag(editingTag.id, { triggerBit: val })}
                  />
                </div>
              )}
            </div>
          )}
        </Drawer>

        <SelectDataLogModal
          isOpen={dataLogModal.open}
          onClose={() => setDataLogModal((s) => ({ ...s, open: false }))}
          targetRuntime={dataLogModal.target}
          dataLogs={dataLogModal.target === 'unified' ? unifiedDataLogs : comfortDataLogs}
          tagsCount={masterTags.length}
          lang={lang}
          onConfirm={(selectedLogId) => {
            const logArg = selectedLogId === 'keep_config' ? undefined : selectedLogId;
            if (dataLogModal.target === 'unified') onPushToUnified(masterTags, logArg);
            else onPushToComfort(masterTags, logArg);
          }}
        />

        <Modal
          isOpen={comfortCompatModal.open}
          onClose={() => setComfortCompatModal({ open: false, warnings: [] })}
          titleId="comfort-compat-title"
          title={lang === 'ru' ? 'Ограничения WinCC Comfort' : 'WinCC Comfort Compatibility Notes'}
          closeLabel={t.btnCancel}
          maxWidthClass="max-w-lg"
          icon={
            <div className="w-9 h-9 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-400 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            </div>
          }
          footer={
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setComfortCompatModal({ open: false, warnings: [] })}
                className="min-h-[38px] px-4 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
              >
                {t.btnCancel}
              </button>
              <button
                type="button"
                onClick={() => {
                  setComfortCompatModal({ open: false, warnings: [] });
                  setDataLogModal({ open: true, target: 'comfort' });
                }}
                className="min-h-[38px] px-4 py-1.5 rounded-lg bg-[#00646E] hover:bg-[#004F57] text-white text-xs font-semibold cursor-pointer"
              >
                {lang === 'ru' ? 'Продолжить перенос' : 'Continue push'}
              </button>
            </div>
          }
        >
          <div className="space-y-2 text-xs text-slate-700 dark:text-slate-300">
            <p>
              {lang === 'ru'
                ? 'Панели WinCC Comfort не поддерживают расширенное сглаживание (Swinging Door) и режим On demand. При переносе параметры будут адаптированы:'
                : 'WinCC Comfort panels do not support Swinging Door smoothing or On-demand logging. Incompatible properties will be downgraded:'}
            </p>
            <ul className="list-disc pl-5 space-y-1">
              {comfortCompatModal.warnings.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ul>
          </div>
        </Modal>

        <BulkAddModal
          isOpen={isBulkModalOpen}
          onClose={() => setIsBulkModalOpen(false)}
          onAdd={handleBulkAdd}
          tab="master_tags"
          lang={lang}
        />

        <ImportTagsModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          onImport={handleImportTags}
          replaceByDefault={isStarter}
          tab="master_tags"
          lang={lang}
        />

        <ConfirmModal
          isOpen={isClearConfirmOpen}
          onClose={() => setIsClearConfirmOpen(false)}
          title={lang === 'ru' ? 'Очистить все мастер-теги?' : 'Clear all master tags?'}
          message={
            lang === 'ru'
              ? 'Мастер-таблица будет очищена. Действие можно вернуть через Ctrl+Z.'
              : 'The master tag table will be cleared. You can restore it via Ctrl+Z.'
          }
          confirmLabel={lang === 'ru' ? 'Очистить' : 'Clear'}
          cancelLabel={t.btnCancel}
          onConfirm={() => {
            setEditingId(null);
            applyTags(() => [], lang === 'ru' ? 'Мастер-теги очищены' : 'Master tags cleared', 'info');
          }}
        />
      </>
    );
  }
);

MasterTagsTab.displayName = 'MasterTagsTab';
