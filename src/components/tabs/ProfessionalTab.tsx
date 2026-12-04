'use client';

import React, { useState, useMemo, useCallback } from 'react';
import {
  ProfessionalTag,
  ProfessionalConfig,
  ProfessionalResult,
  ProfessionalAlarmTag,
  SqlServerEdition,
  TagDataType,
  Language,
  ToastMessage,
  createId,
} from '../../lib/types';
import { translations, formatPlural } from '../../lib/i18n';
import { NetworkBandwidthCard } from '../NetworkBandwidthCard';
import { BulkAddModal } from '../BulkAddModal';
import { BulkAddAlarmModal } from '../BulkAddAlarmModal';
import { ConfirmModal } from '../ConfirmModal';
import { ImportTagsModal } from '../ImportTagsModal';
import { ExportTiaDropdown } from '../ExportTiaDropdown';
import { NumericInput } from '../ui/NumericInput';
import { WorkbenchLayout } from '../workbench/WorkbenchLayout';
import { TagDataTable, TagDataTableColumn } from '../workbench/TagDataTable';
import { KpiMetricCard, KpiStatGrid, Isa18StatusCard } from '../workbench/KpiRail';
import { WarningsPanel } from '../workbench/WarningsPanel';
import { StorageBreakdownBar } from '../charts/StorageBreakdownBar';
import { SqlCapGauge } from '../charts/SqlCapGauge';
import {
  generateTiaPortalCsv,
  generateTiaPortalXlsx,
  generateTiaPortalAlarmCsv,
  generateTiaPortalAlarmXlsx,
  downloadFile,
  downloadXlsxFile,
  TiaXlsxExportOptions,
} from '../../lib/tiaExporter';
import {
  estimateMaxRetentionDays,
  estimateProTagRowMetrics,
  formatCompactSize,
} from '../../lib/calculator/sizingHelpers';
import { convertToProfessionalTags, ParsedTagItem } from '../../lib/tagImporter';
import {
  Plus,
  Trash2,
  Database,
  Server,
  Bell,
  ShieldCheck,
  Upload,
  Layers,
  Copy,
  Check,
} from 'lucide-react';

interface ProfessionalTabProps {
  tags: ProfessionalTag[];
  setTags: React.Dispatch<React.SetStateAction<ProfessionalTag[]>>;
  config: ProfessionalConfig;
  setConfig: React.Dispatch<React.SetStateAction<ProfessionalConfig>>;
  result: ProfessionalResult;
  lang: Language;
  onShowToast?: (message: string, type?: ToastMessage['type'], undoAction?: () => void) => void;
  onUndo?: () => void;
}

const DATA_TYPES: TagDataType[] = ['Real', 'LReal', 'DInt', 'Int', 'Bool', 'String'];
const PRO_RETENTION_PRESETS = [
  { days: 30, labelRu: '30 дн', labelEn: '30 d' },
  { days: 90, labelRu: '90 дн', labelEn: '90 d' },
  { days: 180, labelRu: '180 дн', labelEn: '180 d' },
  { days: 365, labelRu: '1 год', labelEn: '1 yr' },
  { days: 1095, labelRu: '3 года', labelEn: '3 yrs' },
  { days: 1825, labelRu: '5 лет', labelEn: '5 yrs' },
];
const ALARM_CLASSES: Array<'Alarm' | 'Warning' | 'Event'> = ['Alarm', 'Warning', 'Event'];

export const ProfessionalTab: React.FC<ProfessionalTabProps> = React.memo(
  ({ tags, setTags, config, setConfig, result, lang, onShowToast, onUndo }) => {
    const t = translations[lang];
    const [activeCategory, setActiveCategory] = useState<'data' | 'alarm'>('data');
    const [archiveFilter, setArchiveFilter] = useState<string>('all');
    const [typeFilter, setTypeFilter] = useState<string>('all');
    const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
    const [isBulkAlarmModalOpen, setIsBulkAlarmModalOpen] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [copiedKey, setCopiedKey] = useState<string | null>(null);
    const [confirmState, setConfirmState] = useState<{
      open: boolean;
      kind: 'clear_tags' | 'clear_alarms';
    }>({ open: false, kind: 'clear_tags' });

    const alarmTags: ProfessionalAlarmTag[] = useMemo(() => config.alarmTags || [], [config.alarmTags]);
    const diskCapGb = config.diskCapacityGb || 500;

    const handleCopyValue = useCallback(
      (key: string, value: string) => {
        if (typeof navigator !== 'undefined' && navigator.clipboard) {
          navigator.clipboard.writeText(value).then(() => {
            setCopiedKey(key);
            window.setTimeout(() => setCopiedKey(null), 1500);
          });
        }
      },
      []
    );

    const handleAddSingleAlarm = () => {
      setConfig((prev) => ({
        ...prev,
        includeAlarmLogging: true,
        alarmTags: [
          ...(prev.alarmTags || []),
          {
            id: createId('pat'),
            name: `SCADA_Alarm_${(prev.alarmTags || []).length + 1}`,
            alarmClass: 'Alarm',
            triggerType: 'digital',
            eventsPerDay: 10,
            count: 1,
            alarmLogId: 'alarm_logging',
          },
        ],
      }));
      onShowToast?.(lang === 'ru' ? 'Тревога добавлена' : 'Alarm added', 'success', onUndo);
    };

    const handleUpdateTag = useCallback(
      (id: string, patch: Partial<ProfessionalTag>) => {
        setTags((prev) =>
          prev.map((tag) => {
            if (tag.id !== id) return tag;
            const merged = { ...tag, ...patch };
            if (patch.cycleSec !== undefined && patch.archiveType === undefined) {
              merged.archiveType = patch.cycleSec <= 60 ? 'fast' : 'slow';
            }
            return merged;
          })
        );
      },
      [setTags]
    );

    const handleDeleteTag = useCallback(
      (id: string) => {
        setTags((prev) => prev.filter((tag) => tag.id !== id));
        onShowToast?.(lang === 'ru' ? 'Тег удален' : 'Tag removed', 'info', onUndo);
      },
      [setTags, onShowToast, lang, onUndo]
    );

    const handleAddTag = () => {
      setTags((prev) => [
        ...prev,
        {
          id: createId('pt'),
          description: `SCADA_Tag_${prev.length + 1}`,
          cycleSec: 2,
          count: 1,
          archiveType: 'fast',
          dataType: 'Real',
        },
      ]);
      onShowToast?.(lang === 'ru' ? 'Тег добавлен' : 'Tag added', 'success');
    };

    const handleBulkAdd = (params: {
      count: number;
      prefix: string;
      cycleSec: number;
      archiveType?: 'fast' | 'slow';
      dataType?: TagDataType;
      asGroup?: boolean;
    }) => {
      const archiveType = params.archiveType || (params.cycleSec <= 60 ? 'fast' : 'slow');
      if (params.asGroup !== false) {
        setTags((prev) => [
          ...prev,
          {
            id: createId('pt'),
            description: `${params.prefix} (${params.count}x)`,
            cycleSec: params.cycleSec,
            count: params.count,
            archiveType,
            dataType: params.dataType || 'Real',
          },
        ]);
      } else {
        const limit = Math.min(params.count, 500);
        const batch: ProfessionalTag[] = Array.from({ length: limit }, (_, idx) => ({
          id: createId('pt'),
          description: `${params.prefix}${idx + 1}`,
          cycleSec: params.cycleSec,
          count: 1,
          archiveType,
          dataType: params.dataType || 'Real',
        }));
        setTags((prev) => [...prev, ...batch]);
      }
      onShowToast?.(
        lang === 'ru' ? `Добавлено тегов: ${params.count}` : `Added ${params.count} tags`,
        'success',
        onUndo
      );
    };

    const handleImportTags = (parsed: ParsedTagItem[], mode: 'append' | 'replace') => {
      const converted = convertToProfessionalTags(parsed);
      setTags((prev) => (mode === 'replace' ? converted : [...prev, ...converted]));
      onShowToast?.(t.importToastSuccess.replace('{n}', String(converted.length)), 'success', onUndo);
    };

    const filteredTags = useMemo(() => {
      return tags.filter((tag) => {
        const effectiveType = tag.cycleSec <= 60 ? 'fast' : 'slow';
        if (archiveFilter !== 'all' && effectiveType !== archiveFilter) return false;
        if (typeFilter !== 'all' && (tag.dataType || 'Real') !== typeFilter) return false;
        return true;
      });
    }, [tags, archiveFilter, typeFilter]);

    const columns: TagDataTableColumn<ProfessionalTag>[] = useMemo(
      () => [
        {
          key: 'description',
          header: lang === 'ru' ? 'Имя / Описание тега' : 'Tag Name / Description',
          widthClass: 'min-w-[180px]',
          render: (tag) => (
            <input
              type="text"
              value={tag.description}
              onChange={(e) => handleUpdateTag(tag.id, { description: e.target.value })}
              aria-label={lang === 'ru' ? 'Описание тега' : 'Tag description'}
              className="w-full min-h-[34px] px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-transparent text-slate-900 dark:text-slate-100"
            />
          ),
        },
        {
          key: 'dataType',
          header: lang === 'ru' ? 'Тип' : 'Type',
          widthClass: 'w-24',
          render: (tag) => (
            <select
              value={tag.dataType || 'Real'}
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
          header: lang === 'ru' ? 'Цикл (с)' : 'Cycle (s)',
          widthClass: 'w-28',
          render: (tag) => (
            <NumericInput
              compact
              ariaLabel={lang === 'ru' ? 'Цикл архивации в секундах' : 'Logging cycle in seconds'}
              value={tag.cycleSec}
              min={0.1}
              unit="s"
              onChange={(val) => handleUpdateTag(tag.id, { cycleSec: val })}
            />
          ),
        },
        {
          key: 'count',
          header: lang === 'ru' ? 'Кол-во' : 'Qty',
          widthClass: 'w-24',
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
          key: 'archive',
          header: lang === 'ru' ? 'Архив SQL' : 'SQL Archive',
          widthClass: 'w-32',
          render: (tag) => {
            const isFast = tag.cycleSec <= 60;
            return (
              <span
                className={`inline-block px-2 py-0.5 rounded font-mono text-[11px] font-semibold ${
                  isFast
                    ? 'bg-[#E6F4F5] dark:bg-[#00646E]/30 text-[#00646E] dark:text-[#22C4D6]'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                {isFast ? 'Fast (<=60s)' : 'Slow (>60s)'}
              </span>
            );
          },
        },
        {
          key: 'impact',
          header: lang === 'ru' ? 'Вклад' : 'Impact',
          widthClass: 'w-28',
          align: 'right',
          render: (tag) => {
            const m = estimateProTagRowMetrics(
              tag,
              config.retentionDays,
              config.databaseHeadroomPct
            );
            return (
              <div className="font-mono num-tabular text-right leading-tight">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  {formatCompactSize(m.totalMb)}
                </div>
                <div className="text-[10px] text-slate-600 dark:text-slate-400">
                  {m.ratePerSec >= 10
                    ? `${Math.round(m.ratePerSec)}`
                    : m.ratePerSec.toFixed(1)}{' '}
                  {lang === 'ru' ? 'зап/с' : 'rec/s'}
                </div>
              </div>
            );
          },
        },
        {
          key: 'actions',
          header: '',
          widthClass: 'w-12',
          align: 'right',
          render: (tag) => (
            <button
              type="button"
              onClick={() => handleDeleteTag(tag.id)}
              aria-label={lang === 'ru' ? `Удалить ${tag.description}` : `Delete ${tag.description}`}
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md text-slate-500 hover:text-red-700 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          ),
        },
      ],
      [lang, config.retentionDays, config.databaseHeadroomPct, handleUpdateTag, handleDeleteTag]
    );

    const breakdownSlices = useMemo(
      () => [
        { id: 'fast', labelRu: 'TagLoggingFast', labelEn: 'TagLoggingFast', mb: result.fastDatabaseSizeGb * 1024, color: '#00646E' },
        { id: 'slow', labelRu: 'TagLoggingSlow', labelEn: 'TagLoggingSlow', mb: result.slowDatabaseSizeGb * 1024, color: '#0284C7' },
        { id: 'alarm', labelRu: 'AlarmLogging', labelEn: 'AlarmLogging', mb: result.alarmDatabaseSizeGb * 1024, color: '#D97706' },
        { id: 'audit', labelRu: 'AuditTrail', labelEn: 'AuditTrail', mb: result.auditDatabaseSizeGb * 1024, color: '#047857' },
        { id: 'ldf', labelRu: 'Transaction LDF', labelEn: 'Transaction LDF', mb: result.estimatedLdfSizeGb * 1024, color: '#64748B' },
      ],
      [
        result.fastDatabaseSizeGb,
        result.slowDatabaseSizeGb,
        result.alarmDatabaseSizeGb,
        result.auditDatabaseSizeGb,
        result.estimatedLdfSizeGb,
      ]
    );

    const totalTags = result.fastTagsCount + result.slowTagsCount;
    const primaryDiskStr = `${result.totalStorageGb.toFixed(2)} GB`;
    const maxFitDays = useMemo(
      () => estimateMaxRetentionDays(diskCapGb, result.totalStorageGb, config.retentionDays, 0.85),
      [diskCapGb, result.totalStorageGb, config.retentionDays]
    );
    const alarmTableEvPerDay = useMemo(
      () =>
        Math.round(
          alarmTags.reduce(
            (sum, at) => sum + Math.max(0, at.eventsPerDay || 0) * Math.max(1, at.count || 1),
            0
          )
        ),
      [alarmTags]
    );

    const kpiRail = (
      <>
        <KpiMetricCard
          lang={lang}
          label={lang === 'ru' ? 'Требуемое место на диске (MDF + LDF)' : 'Total SQL Disk Footprint (MDF + LDF)'}
          value={primaryDiskStr}
          sublabel={
            `${result.storageOccupancyPct.toFixed(1)}% ${lang === 'ru' ? 'от' : 'of'} ${diskCapGb} GB · ${formatPlural(totalTags, lang, ['тег', 'тега', 'тегов'], ['tag', 'tags'])}` +
            (maxFitDays
              ? ` · ${lang === 'ru' ? `хватит на ~${maxFitDays} дн` : `fits ~${maxFitDays} d`}`
              : '')
          }
          status={
            result.expressLimitExceeded || result.segmentLimitExceeded || result.storageOccupancyPct > 90
              ? 'critical'
              : result.warnings.length > 0
                ? 'warning'
                : 'safe'
          }
          copyText={primaryDiskStr}
        />

        <KpiStatGrid
          items={[
            {
              label: lang === 'ru' ? 'Макс. 1 сегмент .mdf' : 'Max Single .mdf',
              value: `${result.maxSegmentMdfGb.toFixed(2)} GB`,
              tone: result.expressLimitExceeded ? 'critical' : 'accent',
            },
            {
              label: lang === 'ru' ? 'Сегментов подключено' : 'Attached Segments',
              value: `${result.totalAttachedSegments} / 200`,
              tone: result.segmentLimitExceeded ? 'critical' : 'default',
            },
            {
              label: lang === 'ru' ? 'Нагрузка IOPS (SQL)' : 'Required SQL IOPS',
              value: `${result.requiredIops} IOPS`,
            },
            {
              label: lang === 'ru' ? 'Интенсивность записи' : 'Write Rate',
              value: `${result.totalRatePerSec.toFixed(1)} ${lang === 'ru' ? 'зап/с' : 'rec/s'}`,
            },
          ]}
        />

        <div className="workbench-panel p-4 space-y-4">
          <SqlCapGauge
            maxSegmentMdfGb={result.maxSegmentMdfGb}
            isExpress={config.sqlEdition === 'express'}
            totalAttachedSegments={result.totalAttachedSegments}
            lang={lang}
          />
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
            <StorageBreakdownBar
              slices={breakdownSlices}
              capacityMb={diskCapGb * 1024}
              lang={lang}
            />
          </div>
        </div>

        <Isa18StatusCard assessment={result.isa18AlarmAssessment} lang={lang} />
        <NetworkBandwidthCard network={result.network} lang={lang} />
        <WarningsPanel warnings={result.warnings} lang={lang} />
      </>
    );

    return (
      <>
        <WorkbenchLayout
          lang={lang}
          kpiRail={kpiRail}
          mobileSummaryPrimaryLabel={lang === 'ru' ? 'Диск SQL' : 'SQL Disk'}
          mobileSummaryPrimaryValue={primaryDiskStr}
          mobileSummarySecondaryLabel={lang === 'ru' ? 'Сегменты' : 'Segments'}
          mobileSummarySecondaryValue={`${result.totalAttachedSegments}/200`}
          warningCount={result.warnings.length}
        >
          {/* 1. SQL Server Parameters */}
          <section className="workbench-panel p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'ru' ? 'Конфигурация Microsoft SQL Server (WinCC Pro / V7-V8)' : 'Microsoft SQL Server Settings (WinCC Pro / V7-V8)'}
                </h2>
              </div>
              <span className="text-xs font-mono text-slate-600 dark:text-slate-400">
                Fast &lt;= 60s (~16 B) / Slow &gt; 60s (~48 B)
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="pro-sql-edition"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {lang === 'ru' ? 'Редакция SQL Server' : 'SQL Server edition'}
                </label>
                <select
                  id="pro-sql-edition"
                  value={config.sqlEdition}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, sqlEdition: e.target.value as SqlServerEdition }))
                  }
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
                >
                  <option value="standard_enterprise">SQL Server Standard / Enterprise</option>
                  <option value="express">SQL Server Express (10 GB / segment)</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="pro-segment-period"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {lang === 'ru' ? 'Период 1 сегмента (.mdf)' : 'Single segment period (.mdf)'}
                </label>
                <select
                  id="pro-segment-period"
                  value={config.segmentPeriod}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      segmentPeriod: e.target.value as 'day' | 'week' | 'month',
                    }))
                  }
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
                >
                  <option value="day">{t.proPeriodDay}</option>
                  <option value="week">{t.proPeriodWeek}</option>
                  <option value="month">{t.proPeriodMonth}</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="pro-disk-type"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {lang === 'ru' ? 'Дисковая подсистема сервера' : 'Server storage array'}
                </label>
                <select
                  id="pro-disk-type"
                  value={config.storageDiskType || 'nvme_ssd'}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      storageDiskType: e.target.value as ProfessionalConfig['storageDiskType'],
                    }))
                  }
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
                >
                  <option value="nvme_ssd">NVMe SSD (RAID 10)</option>
                  <option value="sata_ssd">SATA / SAS SSD (RAID 1)</option>
                  <option value="hdd_raid1">HDD 7.2k RPM (RAID 1)</option>
                  <option value="custom">{lang === 'ru' ? 'Другой массив' : 'Custom array'}</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-1.5">
                <NumericInput
                  label={lang === 'ru' ? 'Глубина архива' : 'Retention period'}
                  value={config.retentionDays}
                  min={1}
                  integer
                  unit={lang === 'ru' ? 'дн' : 'd'}
                  onChange={(val) => setConfig((prev) => ({ ...prev, retentionDays: val }))}
                />
                <div className="flex flex-wrap gap-1">
                  {PRO_RETENTION_PRESETS.map((p) => (
                    <button
                      key={p.days}
                      type="button"
                      onClick={() => setConfig((prev) => ({ ...prev, retentionDays: p.days }))}
                      className={`min-h-[24px] px-1.5 py-0.5 rounded border text-[10px] font-mono num-tabular cursor-pointer ${
                        config.retentionDays === p.days
                          ? 'bg-[#00646E] text-white border-[#00646E]'
                          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {lang === 'ru' ? p.labelRu : p.labelEn}
                    </button>
                  ))}
                </div>
              </div>
              <NumericInput
                label={lang === 'ru' ? 'Объем раздела БД' : 'Database volume size'}
                value={diskCapGb}
                min={10}
                integer
                unit="GB"
                onChange={(val) => setConfig((prev) => ({ ...prev, diskCapacityGb: val }))}
              />
              <NumericInput
                label={lang === 'ru' ? 'Инженерный запас' : 'Headroom'}
                value={config.databaseHeadroomPct}
                min={0}
                max={200}
                integer
                unit="%"
                onChange={(val) => setConfig((prev) => ({ ...prev, databaseHeadroomPct: val }))}
              />
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200">
                    <input
                      type="checkbox"
                      checked={config.includeAlarmLogging}
                      onChange={(e) =>
                        setConfig((prev) => ({ ...prev, includeAlarmLogging: e.target.checked }))
                      }
                      className="w-4 h-4 accent-[#00646E]"
                    />
                    <Bell className="w-4 h-4 text-amber-700 dark:text-amber-400" aria-hidden="true" />
                    <span>Alarm Logging</span>
                  </label>
                  {config.includeAlarmLogging && (
                    <div className="w-36">
                      <NumericInput
                        compact
                        ariaLabel={lang === 'ru' ? 'Тревог в час' : 'Alarms per hour'}
                        value={config.alarmsPerHour}
                        min={0}
                        unit={lang === 'ru' ? '/ч' : '/h'}
                        onChange={(val) => setConfig((prev) => ({ ...prev, alarmsPerHour: val }))}
                      />
                    </div>
                  )}
                </div>
                {config.includeAlarmLogging && alarmTags.length > 0 && (
                  <p className="text-[11px] font-mono num-tabular text-amber-800 dark:text-amber-300">
                    {lang === 'ru'
                      ? `Активна таблица тревог (${alarmTags.length}): ${(alarmTableEvPerDay / 24).toFixed(1)} соб/ч (${alarmTableEvPerDay.toLocaleString()} /сут)`
                      : `Detailed alarm table active (${alarmTags.length}): ${(alarmTableEvPerDay / 24).toFixed(1)} ev/h (${alarmTableEvPerDay.toLocaleString()} /d)`}
                  </p>
                )}
              </div>

              <div className="flex items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-800 dark:text-slate-200">
                  <input
                    type="checkbox"
                    checked={Boolean(config.includeAudit)}
                    onChange={(e) =>
                      setConfig((prev) => ({ ...prev, includeAudit: e.target.checked }))
                    }
                    className="w-4 h-4 accent-[#00646E]"
                  />
                  <ShieldCheck className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
                  <span>Audit Trail (GMP)</span>
                </label>
                {config.includeAudit && (
                  <div className="w-36">
                    <NumericInput
                      compact
                      ariaLabel={lang === 'ru' ? 'Записей Audit в сутки' : 'Audit entries per day'}
                      value={config.auditEntriesPerDay || 50}
                      min={0}
                      integer
                      unit={lang === 'ru' ? '/сут' : '/d'}
                      onChange={(val) => setConfig((prev) => ({ ...prev, auditEntriesPerDay: val }))}
                    />
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* 2. SQL Server Archives Breakdown */}
          {result.archiveItems.length > 0 && (
            <section className="workbench-panel p-4 sm:p-5 space-y-3">
              <div className="flex items-center gap-2">
                <Database className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'ru' ? 'Сегментация баз данных SQL Server' : 'SQL Server Archive Segmentation'}
                </h2>
              </div>
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs min-w-[540px]">
                  <thead className="bg-slate-100 dark:bg-[#0D1524] border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                    <tr>
                      <th scope="col" className="px-3 py-2 font-semibold">{lang === 'ru' ? 'База / Архив' : 'Archive DB'}</th>
                      <th scope="col" className="px-3 py-2 font-semibold">{lang === 'ru' ? 'Сегментов' : 'Segments'}</th>
                      <th scope="col" className="px-3 py-2 font-semibold">{lang === 'ru' ? '1 сегмент .mdf' : 'Single .mdf'}</th>
                      <th scope="col" className="px-3 py-2 font-semibold">{lang === 'ru' ? 'Всего MDF' : 'Total MDF'}</th>
                      <th scope="col" className="px-3 py-2 font-semibold">{lang === 'ru' ? 'Путь' : 'Path'}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800 font-mono num-tabular">
                    {result.archiveItems.map((arch) => {
                      const mdfVal = `${arch.segmentMdfGb.toFixed(2)} GB`;
                      const totVal = `${arch.sizeGb.toFixed(2)} GB`;
                      return (
                        <tr key={arch.id}>
                          <td className="px-3 py-2 font-semibold text-slate-900 dark:text-slate-100">
                            {arch.name}
                          </td>
                          <td className="px-3 py-2">{arch.segmentCount}</td>
                          <td
                            className={`px-3 py-2 font-semibold ${
                              arch.expressSegmentExceeded
                                ? 'text-red-700 dark:text-red-400'
                                : 'text-[#00646E] dark:text-[#22C4D6]'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleCopyValue(`${arch.id}-mdf`, mdfVal)}
                              title={lang === 'ru' ? 'Копировать размер сегмента' : 'Copy segment size'}
                              className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                            >
                              <span>{mdfVal}</span>
                              {copiedKey === `${arch.id}-mdf` ? (
                                <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                              ) : (
                                <Copy className="w-3 h-3 opacity-60" aria-hidden="true" />
                              )}
                            </button>
                          </td>
                          <td className="px-3 py-2 font-semibold">
                            <button
                              type="button"
                              onClick={() => handleCopyValue(`${arch.id}-tot`, totVal)}
                              title={lang === 'ru' ? 'Копировать общий объем' : 'Copy total size'}
                              className="inline-flex items-center gap-1 hover:underline cursor-pointer"
                            >
                              <span>{totVal}</span>
                              {copiedKey === `${arch.id}-tot` ? (
                                <Check className="w-3 h-3 text-emerald-600" aria-hidden="true" />
                              ) : (
                                <Copy className="w-3 h-3 opacity-60" aria-hidden="true" />
                              )}
                            </button>
                          </td>
                          <td className="px-3 py-2 text-[11px] text-slate-600 dark:text-slate-400 max-w-[220px]">
                            <button
                              type="button"
                              onClick={() => handleCopyValue(`${arch.id}-path`, arch.path)}
                              title={arch.path}
                              className="inline-flex items-center gap-1 max-w-full hover:text-slate-900 dark:hover:text-slate-200 cursor-pointer"
                            >
                              <span className="truncate">{arch.path}</span>
                              {copiedKey === `${arch.id}-path` ? (
                                <Check className="w-3 h-3 shrink-0 text-emerald-600" aria-hidden="true" />
                              ) : (
                                <Copy className="w-3 h-3 shrink-0 opacity-60" aria-hidden="true" />
                              )}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* 3. Tags & Alarms Workbench */}
          <section className="workbench-panel p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="inline-flex rounded-lg p-0.5 bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActiveCategory('data')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-md inline-flex items-center gap-1.5 cursor-pointer ${
                    activeCategory === 'data'
                      ? 'bg-[#00646E] text-white'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {lang === 'ru' ? 'Теги Tag Logging' : 'Tag Logging'} ({totalTags})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveCategory('alarm')}
                  className={`min-h-[36px] px-3 py-1.5 rounded-md inline-flex items-center gap-1.5 cursor-pointer ${
                    activeCategory === 'alarm'
                      ? 'bg-[#00646E] text-white'
                      : 'text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>
                    {lang === 'ru' ? 'Тревоги' : 'Alarms'} ({alarmTags.reduce((s, a) => s + (a.count || 1), 0)})
                  </span>
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {activeCategory === 'data' ? (
                  <>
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
                    <ExportTiaDropdown
                      lang={lang}
                      themeColor="blue"
                      onExportXlsx={async (opts?: TiaXlsxExportOptions) => {
                        const bytes = await generateTiaPortalXlsx(
                          'professional',
                          tags,
                          'TagLoggingFast',
                          undefined,
                          opts
                        );
                        downloadXlsxFile(bytes, 'TIA_WinCC_Professional_Tags.xlsx');
                        onShowToast?.(t.toastExportXlsx, 'success');
                      }}
                      onExportCsv={() => {
                        const csv = generateTiaPortalCsv('professional', tags, 'TagLoggingFast');
                        downloadFile(csv, 'TIA_WinCC_Professional_Tags.csv');
                        onShowToast?.(t.toastExportCsv, 'success');
                      }}
                    />
                    {tags.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setConfirmState({ open: true, kind: 'clear_tags' })}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      >
                        {lang === 'ru' ? 'Очистить' : 'Clear'}
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleAddSingleAlarm}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>{lang === 'ru' ? 'Добавить тревогу' : 'Add alarm'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsBulkAlarmModalOpen(true)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      {lang === 'ru' ? 'Пакет +N' : 'Bulk +N'}
                    </button>
                    <ExportTiaDropdown
                      lang={lang}
                      themeColor="amber"
                      onExportXlsx={async (opts?: TiaXlsxExportOptions) => {
                        const bytes = await generateTiaPortalAlarmXlsx(
                          alarmTags,
                          [{ id: 'alarm_logging', name: 'AlarmLogging' }],
                          { ...opts, platform: 'professional' }
                        );
                        downloadXlsxFile(bytes, 'TIA_WinCC_Pro_Alarms.xlsx');
                        onShowToast?.(t.toastExportXlsx, 'success');
                      }}
                      onExportCsv={() => {
                        const csv = generateTiaPortalAlarmCsv(alarmTags, [{ id: 'alarm_logging', name: 'AlarmLogging' }]);
                        downloadFile(csv, 'TIA_WinCC_Pro_Alarms.csv');
                        onShowToast?.(t.toastExportCsv, 'success');
                      }}
                    />
                    {alarmTags.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setConfirmState({ open: true, kind: 'clear_alarms' })}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-700 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                      >
                        {lang === 'ru' ? 'Очистить' : 'Clear'}
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>

            {activeCategory === 'data' ? (
              <TagDataTable
                lang={lang}
                items={filteredTags}
                columns={columns}
                getSearchText={(tag) => `${tag.description} ${tag.name || ''} ${tag.dataType || 'Real'}`}
                emptyMessage={
                  lang === 'ru'
                    ? 'Список тегов WinCC Professional пуст.'
                    : 'No WinCC Professional tags yet.'
                }
                filters={[
                  {
                    id: 'archive',
                    label: lang === 'ru' ? 'Тип архива' : 'Archive type',
                    value: archiveFilter,
                    onChange: setArchiveFilter,
                    options: [
                      { value: 'all', label: lang === 'ru' ? 'Все архивы' : 'All archives' },
                      { value: 'fast', label: 'TagLoggingFast (<= 60s)' },
                      { value: 'slow', label: 'TagLoggingSlow (> 60s)' },
                    ],
                  },
                  {
                    id: 'type',
                    label: lang === 'ru' ? 'Тип данных' : 'Data type',
                    value: typeFilter,
                    onChange: setTypeFilter,
                    options: [
                      { value: 'all', label: lang === 'ru' ? 'Все типы' : 'All types' },
                      ...DATA_TYPES.map((dt) => ({ value: dt, label: dt })),
                    ],
                  },
                ]}
                onBulkSetCycle={(ids, cycleSec) => {
                  const idSet = new Set(ids);
                  setTags((prev) =>
                    prev.map((tag) =>
                      idSet.has(tag.id)
                        ? { ...tag, cycleSec, archiveType: cycleSec <= 60 ? 'fast' : 'slow' }
                        : tag
                    )
                  );
                }}
                onBulkSetDataType={(ids, dataType) => {
                  const idSet = new Set(ids);
                  setTags((prev) => prev.map((tag) => (idSet.has(tag.id) ? { ...tag, dataType } : tag)));
                }}
                onBulkDelete={(ids) => {
                  const idSet = new Set(ids);
                  setTags((prev) => prev.filter((tag) => !idSet.has(tag.id)));
                  onShowToast?.(
                    lang === 'ru' ? `Удалено строк: ${ids.length}` : `Deleted ${ids.length} rows`,
                    'info',
                    onUndo
                  );
                }}
              />
            ) : (
              <div className="overflow-x-auto rounded-lg border border-slate-200 dark:border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 dark:bg-[#0D1524] border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                    <tr>
                      <th scope="col" className="px-3 py-2.5 font-semibold">{lang === 'ru' ? 'Сигнал тревоги' : 'Alarm Signal'}</th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">{lang === 'ru' ? 'Класс' : 'Class'}</th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">{lang === 'ru' ? 'Соб./сут' : 'Events/day'}</th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">{lang === 'ru' ? 'Кол-во' : 'Qty'}</th>
                      <th scope="col" className="px-3 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {alarmTags.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-400">
                          {lang === 'ru'
                            ? 'Детальные тревоги не добавлены. Используется общая интенсивность тревог в час.'
                            : 'No detailed alarm signals added. Hourly alarm rate is used.'}
                        </td>
                      </tr>
                    ) : (
                      alarmTags.map((at) => (
                        <tr key={at.id}>
                          <td className="px-3 py-2 min-w-[180px]">
                            <input
                              type="text"
                              value={at.name}
                              onChange={(e) =>
                                setConfig((prev) => ({
                                  ...prev,
                                  alarmTags: (prev.alarmTags || []).map((item) =>
                                    item.id === at.id ? { ...item, name: e.target.value } : item
                                  ),
                                }))
                              }
                              aria-label={lang === 'ru' ? 'Имя сигнала тревоги' : 'Alarm signal name'}
                              className="w-full min-h-[34px] px-2 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-transparent text-slate-900 dark:text-slate-100"
                            />
                          </td>
                          <td className="px-3 py-2 w-28">
                            <select
                              value={at.alarmClass || 'Alarm'}
                              onChange={(e) =>
                                setConfig((prev) => ({
                                  ...prev,
                                  alarmTags: (prev.alarmTags || []).map((item) =>
                                    item.id === at.id
                                      ? { ...item, alarmClass: e.target.value as 'Alarm' | 'Warning' | 'Event' }
                                      : item
                                  ),
                                }))
                              }
                              aria-label={lang === 'ru' ? 'Класс тревоги' : 'Alarm class'}
                              className="w-full min-h-[34px] px-1.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-800 dark:text-slate-200"
                            >
                              {ALARM_CLASSES.map((cls) => (
                                <option key={cls} value={cls}>
                                  {cls}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-2 w-28">
                            <NumericInput
                              compact
                              ariaLabel={lang === 'ru' ? 'Событий в сутки' : 'Events per day'}
                              value={at.eventsPerDay}
                              min={0}
                              onChange={(val) =>
                                setConfig((prev) => ({
                                  ...prev,
                                  alarmTags: (prev.alarmTags || []).map((item) =>
                                    item.id === at.id ? { ...item, eventsPerDay: val } : item
                                  ),
                                }))
                              }
                            />
                          </td>
                          <td className="px-3 py-2 w-20">
                            <NumericInput
                              compact
                              ariaLabel={lang === 'ru' ? 'Количество' : 'Quantity'}
                              value={at.count || 1}
                              min={1}
                              integer
                              onChange={(val) =>
                                setConfig((prev) => ({
                                  ...prev,
                                  alarmTags: (prev.alarmTags || []).map((item) =>
                                    item.id === at.id ? { ...item, count: val } : item
                                  ),
                                }))
                              }
                            />
                          </td>
                          <td className="px-3 py-2 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setConfig((prev) => ({
                                  ...prev,
                                  alarmTags: (prev.alarmTags || []).filter((item) => item.id !== at.id),
                                }))
                              }
                              aria-label={lang === 'ru' ? `Удалить ${at.name}` : `Delete ${at.name}`}
                              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md text-slate-500 hover:text-red-700 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </WorkbenchLayout>

        <BulkAddModal
          isOpen={isBulkModalOpen}
          onClose={() => setIsBulkModalOpen(false)}
          onAdd={handleBulkAdd}
          tab="professional"
          lang={lang}
        />
        <BulkAddAlarmModal
          isOpen={isBulkAlarmModalOpen}
          onClose={() => setIsBulkAlarmModalOpen(false)}
          alarmLogs={[{ id: 'alarm_logging', name: 'AlarmLogging' }]}
          lang={lang}
          tab="professional"
          onAdd={(params) => {
            setConfig((prev) => ({
              ...prev,
              includeAlarmLogging: true,
              alarmTags: [
                ...(prev.alarmTags || []),
                {
                  id: createId('pat'),
                  name: `${params.prefix} (${params.count}x)`,
                  alarmClass: params.alarmClass,
                  triggerType: params.triggerType,
                  eventsPerDay: params.eventsPerDay,
                  count: params.count,
                  alarmLogId: 'alarm_logging',
                },
              ],
            }));
            onShowToast?.(
              lang === 'ru' ? `Добавлено тревог: ${params.count}` : `Added ${params.count} alarms`,
              'success',
              onUndo
            );
          }}
        />
        <ImportTagsModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          onImport={handleImportTags}
          tab="professional"
          lang={lang}
        />
        <ConfirmModal
          isOpen={confirmState.open}
          onClose={() => setConfirmState((s) => ({ ...s, open: false }))}
          title={
            confirmState.kind === 'clear_tags'
              ? lang === 'ru'
                ? 'Очистить все теги Professional?'
                : 'Clear all Professional tags?'
              : lang === 'ru'
                ? 'Очистить список тревог?'
                : 'Clear alarm list?'
          }
          message={
            lang === 'ru'
              ? 'Список будет очищен. Действие можно отменить через Ctrl+Z.'
              : 'The list will be cleared. You can restore it with Ctrl+Z.'
          }
          confirmLabel={lang === 'ru' ? 'Очистить' : 'Clear'}
          cancelLabel={t.btnCancel}
          onConfirm={() => {
            if (confirmState.kind === 'clear_tags') {
              setTags([]);
              onShowToast?.(lang === 'ru' ? 'Теги очищены' : 'Tags cleared', 'info', onUndo);
            } else {
              setConfig((prev) => ({ ...prev, alarmTags: [] }));
              onShowToast?.(lang === 'ru' ? 'Тревоги очищены' : 'Alarms cleared', 'info', onUndo);
            }
          }}
        />
      </>
    );
  }
);

ProfessionalTab.displayName = 'ProfessionalTab';
