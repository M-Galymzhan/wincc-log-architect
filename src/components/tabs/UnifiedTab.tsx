'use client';

import React, { useState, useMemo, useCallback } from 'react';
import {
  UnifiedTag,
  UnifiedConfig,
  UnifiedResult,
  UnifiedDeviceModel,
  UnifiedStorageBackend,
  Language,
  ToastMessage,
  UnifiedDataLogConfig,
  UnifiedAlarmLogConfig,
  UnifiedAlarmTag,
  TagDataType,
  LoggingMode,
  SqlServerEdition,
  createId,
} from '../../lib/types';
import { translations, formatPlural } from '../../lib/i18n';
import { getUnifiedModelSpecs } from '../../lib/calculator/unifiedEngine';
import { TrafficGauge } from '../TrafficGauge';
import { NetworkBandwidthCard } from '../NetworkBandwidthCard';
import { BulkAddModal } from '../BulkAddModal';
import { BulkAddAlarmModal } from '../BulkAddAlarmModal';
import { ConfirmModal } from '../ConfirmModal';
import { ImportTagsModal } from '../ImportTagsModal';
import { ExportTiaDropdown } from '../ExportTiaDropdown';
import { NumericInput } from '../ui/NumericInput';
import { WorkbenchLayout } from '../workbench/WorkbenchLayout';
import { StorageMediumSection } from '../workbench/StorageMediumSection';
import { UnifiedLogManager } from '../workbench/MultiLogManager';
import { TagDataTable, TagDataTableColumn } from '../workbench/TagDataTable';
import { KpiMetricCard, KpiStatGrid, Isa18StatusCard } from '../workbench/KpiRail';
import { WarningsPanel } from '../workbench/WarningsPanel';
import { StorageBreakdownBar } from '../charts/StorageBreakdownBar';
import { FlashWearChart } from '../charts/FlashWearChart';
import { SqlCapGauge } from '../charts/SqlCapGauge';
import {
  generateTiaPortalCsv,
  generateTiaPortalAlarmCsv,
  generateTiaPortalXlsx,
  generateTiaPortalAlarmXlsx,
  downloadFile,
  downloadXlsxFile,
} from '../../lib/tiaExporter';
import { convertToUnifiedTags, ParsedTagItem } from '../../lib/tagImporter';
import { Plus, Trash2, Layers, Bell, Cpu, Upload, Database } from 'lucide-react';

interface UnifiedTabProps {
  tags: UnifiedTag[];
  setTags: React.Dispatch<React.SetStateAction<UnifiedTag[]>>;
  config: UnifiedConfig;
  setConfig: React.Dispatch<React.SetStateAction<UnifiedConfig>>;
  result: UnifiedResult;
  lang: Language;
  onShowToast?: (message: string, type?: ToastMessage['type'], undoAction?: () => void) => void;
  onUndo?: () => void;
}

const UNIFIED_MODELS: { value: UnifiedDeviceModel; group: 'basic' | 'comfort' | 'pc'; label: string }[] = [
  { value: 'ubp_mtp400', group: 'basic', label: 'Unified Basic MTP400 (50 tags, USB)' },
  { value: 'ubp_mtp700', group: 'basic', label: 'Unified Basic MTP700 (50 tags, USB)' },
  { value: 'ubp_mtp1000', group: 'basic', label: 'Unified Basic MTP1000 (50 tags, USB)' },
  { value: 'ubp_mtp1200', group: 'basic', label: 'Unified Basic MTP1200 (50 tags, USB)' },
  { value: 'ucp_mtp700', group: 'comfort', label: 'Unified Comfort MTP700 (5,000 tags)' },
  { value: 'ucp_mtp1000', group: 'comfort', label: 'Unified Comfort MTP1000 (5,000 tags)' },
  { value: 'ucp_mtp1200', group: 'comfort', label: 'Unified Comfort MTP1200 (5,000 tags)' },
  { value: 'ucp_mtp1500', group: 'comfort', label: 'Unified Comfort MTP1500 (5,000 tags)' },
  { value: 'ucp_mtp1900', group: 'comfort', label: 'Unified Comfort MTP1900 (5,000 tags)' },
  { value: 'ucp_mtp2200', group: 'comfort', label: 'Unified Comfort MTP2200 (5,000 tags)' },
  { value: 'pc_rt', group: 'pc', label: 'WinCC Unified PC Runtime (SQLite / MS SQL)' },
];

const DATA_TYPES: TagDataType[] = ['Real', 'LReal', 'DInt', 'Int', 'Bool', 'String'];

export const UnifiedTab: React.FC<UnifiedTabProps> = React.memo(
  ({ tags, setTags, config, setConfig, result, lang, onShowToast, onUndo }) => {
    const t = translations[lang];
    const [activeCategory, setActiveCategory] = useState<'data' | 'alarm'>('data');
    const [modeFilter, setModeFilter] = useState<string>('all');
    const [typeFilter, setTypeFilter] = useState<string>('all');
    const [logFilter, setLogFilter] = useState<string>('all');

    const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
    const [isBulkAlarmModalOpen, setIsBulkAlarmModalOpen] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [confirmState, setConfirmState] = useState<{
      open: boolean;
      kind: 'clear_tags' | 'clear_alarms';
    }>({ open: false, kind: 'clear_tags' });

    const dataLogs: UnifiedDataLogConfig[] = useMemo(
      () =>
        config.dataLogs && config.dataLogs.length > 0
          ? config.dataLogs
          : [
              {
                id: 'default_data_log',
                name: 'Process_DataLog',
                retentionDays: config.retentionDays || 30,
                segmentHours: config.segmentHours || 24,
                enabled: true,
              },
            ],
      [config.dataLogs, config.retentionDays, config.segmentHours]
    );

    const alarmLogs: UnifiedAlarmLogConfig[] = useMemo(
      () =>
        config.alarmLogs !== undefined
          ? config.alarmLogs
          : [
              {
                id: 'alarms_log',
                name: 'Alarms_log',
                entriesPerDay: 50,
                retentionDays: config.retentionDays || 30,
                segmentHours: config.segmentHours || 24,
                enabled: true,
              },
            ],
      [config.alarmLogs, config.retentionDays, config.segmentHours]
    );

    const alarmTags: UnifiedAlarmTag[] = useMemo(() => config.alarmTags || [], [config.alarmTags]);

    const currentModel: UnifiedDeviceModel =
      config.deviceModel || (config.deviceType === 'pc_rt' ? 'pc_rt' : 'ucp_mtp1200');
    const currentBackend: UnifiedStorageBackend =
      currentModel === 'pc_rt' ? config.storageBackend || 'sqlite' : 'sqlite';
    const modelSpecs = useMemo(
      () => getUnifiedModelSpecs(currentModel, config.deviceType, currentBackend),
      [currentModel, config.deviceType, currentBackend]
    );

    const handleModelChange = (model: UnifiedDeviceModel) => {
      const isPc = model === 'pc_rt';
      const isBasic = model.startsWith('ubp_');
      setConfig((prev) => ({
        ...prev,
        deviceModel: model,
        deviceType: isPc ? 'pc_rt' : 'ucp',
        storageBackend: isPc ? prev.storageBackend || 'sqlite' : 'sqlite',
        storageMedium: isPc
          ? 'ssd_custom'
          : isBasic
            ? prev.storageMedium === 'usb_custom'
              ? 'usb_custom'
              : 'usb_16g'
            : prev.storageMedium === 'ssd_custom'
              ? 'sd_32g_indoor'
              : prev.storageMedium,
        storageSizeGb: isPc
          ? Math.max(prev.storageSizeGb || 256, 128)
          : isBasic && prev.storageMedium !== 'usb_custom'
            ? 16
            : prev.storageMedium === 'ssd_custom'
              ? 32
              : prev.storageSizeGb,
      }));
    };

    const handleBackendChange = (backend: UnifiedStorageBackend) => {
      setConfig((prev) => ({
        ...prev,
        storageBackend: backend,
        sqlEdition: prev.sqlEdition || 'standard_enterprise',
      }));
    };

    const handleAddTag = () => {
      const newTag: UnifiedTag = {
        id: createId('ut'),
        description: `Sensor_${tags.length + 1}`,
        mode: 'cyclic',
        cycleSec: 1,
        entriesPerSec: 1,
        count: 1,
        dataType: 'Real',
        dataLogId: dataLogs[0]?.id,
      };
      setTags((prev) => [...prev, newTag]);
      onShowToast?.(lang === 'ru' ? 'Тег добавлен' : 'Tag added', 'success');
    };

    const handleBulkAdd = (params: {
      count: number;
      prefix: string;
      cycleSec: number;
      mode: 'cyclic' | 'onchange';
      dataType?: TagDataType;
      asGroup?: boolean;
    }) => {
      const defaultLogId = dataLogs[0]?.id;
      if (params.asGroup !== false) {
        const grouped: UnifiedTag = {
          id: createId('ut'),
          description: `${params.prefix} (${params.count}x)`,
          mode: params.mode,
          cycleSec: params.cycleSec,
          entriesPerSec: params.mode === 'cyclic' ? 1 / Math.max(0.01, params.cycleSec) : 0.2,
          count: params.count,
          dataType: params.dataType || 'Real',
          dataLogId: defaultLogId,
        };
        setTags((prev) => [...prev, grouped]);
      } else {
        const limit = Math.min(params.count, 500);
        const batch: UnifiedTag[] = Array.from({ length: limit }, (_, idx) => ({
          id: createId('ut'),
          description: `${params.prefix}${idx + 1}`,
          mode: params.mode,
          cycleSec: params.cycleSec,
          entriesPerSec: params.mode === 'cyclic' ? 1 / Math.max(0.01, params.cycleSec) : 0.2,
          count: 1,
          dataType: params.dataType || 'Real',
          dataLogId: defaultLogId,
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
      const defaultLogId = dataLogs[0]?.id;
      const converted = convertToUnifiedTags(parsed).map((tag) => ({
        ...tag,
        dataLogId: tag.dataLogId || defaultLogId,
      }));
      setTags((prev) => (mode === 'replace' ? converted : [...prev, ...converted]));
      onShowToast?.(
        t.importToastSuccess.replace('{n}', String(converted.length)),
        'success',
        onUndo
      );
    };

    const handleUpdateTag = useCallback(
      (id: string, patch: Partial<UnifiedTag>) => {
        setTags((prev) => prev.map((tag) => (tag.id === id ? { ...tag, ...patch } : tag)));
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

    const filteredTags = useMemo(() => {
      return tags.filter((tag) => {
        if (modeFilter !== 'all' && tag.mode !== modeFilter) return false;
        if (typeFilter !== 'all' && tag.dataType !== typeFilter) return false;
        if (logFilter !== 'all' && (tag.dataLogId || dataLogs[0]?.id) !== logFilter) return false;
        return true;
      });
    }, [tags, modeFilter, typeFilter, logFilter, dataLogs]);

    const handleExportDataXlsx = async () => {
      const bytes = await generateTiaPortalXlsx('unified', tags, dataLogs[0]?.name || 'Process_DataLog', dataLogs);
      downloadXlsxFile(bytes, 'TIA_Unified_Logging_Tags.xlsx');
      onShowToast?.(t.toastExportXlsx, 'success');
    };

    const handleExportDataCsv = () => {
      const csv = generateTiaPortalCsv('unified', tags, dataLogs[0]?.name || 'Process_DataLog', dataLogs);
      downloadFile(csv, 'TIA_Unified_Logging_Tags.csv');
      onShowToast?.(t.toastExportCsv, 'success');
    };

    const handleExportAlarmXlsx = async () => {
      const bytes = await generateTiaPortalAlarmXlsx(alarmTags, alarmLogs, { platform: 'unified' });
      downloadXlsxFile(bytes, 'TIA_Unified_Alarm_Tags.xlsx');
      onShowToast?.(t.toastExportXlsx, 'success');
    };

    const handleExportAlarmCsv = () => {
      const csv = generateTiaPortalAlarmCsv(alarmTags, alarmLogs);
      downloadFile(csv, 'TIA_Unified_Alarm_Tags.csv');
      onShowToast?.(t.toastExportCsv, 'success');
    };

    const columns: TagDataTableColumn<UnifiedTag>[] = useMemo(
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
              className="w-full min-h-[34px] px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-transparent hover:border-slate-400 focus:border-[#00646E] text-slate-900 dark:text-slate-100"
            />
          ),
        },
        {
          key: 'dataType',
          header: lang === 'ru' ? 'Тип' : 'Type',
          widthClass: 'w-24',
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
          key: 'mode',
          header: lang === 'ru' ? 'Режим' : 'Mode',
          widthClass: 'w-32',
          render: (tag) => (
            <select
              value={tag.mode}
              onChange={(e) => handleUpdateTag(tag.id, { mode: e.target.value as LoggingMode })}
              aria-label={lang === 'ru' ? 'Режим записи' : 'Logging mode'}
              className="w-full min-h-[34px] px-1.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-800 dark:text-slate-200"
            >
              <option value="cyclic">{t.modeCyclic}</option>
              <option value="onchange">{t.modeOnChange}</option>
              <option value="ondemand">{lang === 'ru' ? 'По триггеру' : 'On demand'}</option>
            </select>
          ),
        },
        {
          key: 'rate',
          header: lang === 'ru' ? 'Цикл (с) / Частота' : 'Cycle (s) / Rate',
          widthClass: 'w-28',
          render: (tag) =>
            tag.mode === 'cyclic' ? (
              <NumericInput
                compact
                ariaLabel={lang === 'ru' ? 'Цикл опроса в секундах' : 'Cycle in seconds'}
                value={tag.cycleSec}
                min={0.01}
                unit="s"
                onChange={(val) =>
                  handleUpdateTag(tag.id, {
                    cycleSec: val,
                    entriesPerSec: 1 / Math.max(0.01, val),
                  })
                }
              />
            ) : (
              <NumericInput
                compact
                ariaLabel={lang === 'ru' ? 'Записей в секунду' : 'Entries per second'}
                value={tag.entriesPerSec}
                min={0.001}
                unit="/s"
                onChange={(val) => handleUpdateTag(tag.id, { entriesPerSec: val })}
              />
            ),
        },
        {
          key: 'count',
          header: lang === 'ru' ? 'Кол-во' : 'Qty',
          widthClass: 'w-20',
          render: (tag) => (
            <NumericInput
              compact
              ariaLabel={lang === 'ru' ? 'Количество тегов' : 'Tag count'}
              value={tag.count}
              min={1}
              integer
              onChange={(val) => handleUpdateTag(tag.id, { count: val })}
            />
          ),
        },
        {
          key: 'log',
          header: lang === 'ru' ? 'Журнал' : 'Data Log',
          widthClass: 'w-36',
          render: (tag) => (
            <select
              value={tag.dataLogId || dataLogs[0]?.id || ''}
              onChange={(e) => handleUpdateTag(tag.id, { dataLogId: e.target.value })}
              aria-label={lang === 'ru' ? 'Журнал данных' : 'Data log'}
              className="w-full min-h-[34px] px-1.5 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-800 dark:text-slate-200"
            >
              {dataLogs.map((dl) => (
                <option key={dl.id} value={dl.id}>
                  {dl.name}
                </option>
              ))}
            </select>
          ),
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
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          ),
        },
      ],
      [lang, t.modeCyclic, t.modeOnChange, dataLogs, handleUpdateTag, handleDeleteTag]
    );

    const breakdownSlices = useMemo(() => {
      const dataMb = result.logItems
        .filter((l) => l.category === 'data')
        .reduce((sum, l) => sum + l.totalLogMb, 0);
      const alarmMb = result.logItems
        .filter((l) => l.category === 'alarm')
        .reduce((sum, l) => sum + l.totalLogMb, 0);
      const auditMb = result.logItems
        .filter((l) => l.category === 'audit')
        .reduce((sum, l) => sum + l.totalLogMb, 0);
      const ldfMb = Math.round((result.sqlLdfGb || 0) * 1024);

      return [
        { id: 'data', labelRu: 'Data Logs', labelEn: 'Data Logs', mb: dataMb, color: '#00646E' },
        { id: 'alarm', labelRu: 'Alarm Logs', labelEn: 'Alarm Logs', mb: alarmMb, color: '#D97706' },
        { id: 'audit', labelRu: 'Audit Trail', labelEn: 'Audit Trail', mb: auditMb, color: '#0284C7' },
        { id: 'ldf', labelRu: 'SQL LDF (25%)', labelEn: 'SQL LDF (25%)', mb: ldfMb, color: '#64748B' },
      ];
    }, [result.logItems, result.sqlLdfGb]);

    const primaryFootprint =
      result.totalStorageUsedGb >= 1
        ? `${result.totalStorageUsedGb.toFixed(2)} GB`
        : `${result.totalStorageUsedMb} MB`;

    const maxSegMdfGb = useMemo(
      () => Math.max(0, ...result.logItems.map((l) => l.segmentMdfGb || 0)),
      [result.logItems]
    );
    const totalAttachedSegs = useMemo(
      () => result.logItems.reduce((sum, l) => sum + l.totalSegments, 0),
      [result.logItems]
    );

    const flashValueText = !result.flashLifeApplicable
      ? result.flashLifeReason === 'overflow'
        ? t.flashLifeOverflow
        : result.flashLifeReason === 'zero_writes'
          ? t.flashLifeZeroWrites
          : 'N/A (PC)'
      : `~${result.estimatedFlashLifeYears.toFixed(1)} ${lang === 'ru' ? 'лет' : 'yrs'}`;

    const kpiRail = (
      <>
        <KpiMetricCard
          lang={lang}
          label={
            currentBackend === 'mssql'
              ? lang === 'ru'
                ? 'Объем архива (MDF + LDF)'
                : 'Total Archive (MDF + LDF)'
              : lang === 'ru'
                ? 'Суммарный объем архивов (SQLite)'
                : 'Total Archive Footprint (SQLite)'
          }
          value={primaryFootprint}
          sublabel={`${result.storageOccupancyPct.toFixed(1)}% ${lang === 'ru' ? 'от' : 'of'} ${config.storageSizeGb} GB / ${formatPlural(result.totalTags, lang, ['тег', 'тега', 'тегов'], ['tag', 'tags'])}`}
          status={
            result.storageOccupancyPct > 90 || result.sqlExpressLimitExceeded
              ? 'critical'
              : result.storageOccupancyPct > 75 || result.warnings.length > 0
                ? 'warning'
                : 'safe'
          }
          copyText={primaryFootprint}
        />

        <KpiStatGrid
          items={[
            {
              label: lang === 'ru' ? 'Макс. сегмент (4 МБ шаг)' : 'Max Segment (4 MB step)',
              value: `${result.sqliteSegmentMb} MB`,
              tone: 'accent',
            },
            {
              label: lang === 'ru' ? 'Сегментов (макс/журнал)' : 'Segments (max/log)',
              value: `${result.totalSegments} / ${modelSpecs.maxSegmentsPerLog}`,
              tone: result.rule3SegmentsValid ? 'default' : 'critical',
            },
            {
              label: lang === 'ru' ? 'Лимит тегов модели' : 'Model Tag Limit',
              value: `${result.totalTags.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')} / ${result.maxAllowedLoggingTags.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')}`,
              tone: result.totalTags > result.maxAllowedLoggingTags ? 'critical' : 'default',
            },
            {
              label:
                currentBackend === 'mssql'
                  ? lang === 'ru'
                    ? 'Журнал транзакций LDF'
                    : 'SQL Transaction LDF'
                  : lang === 'ru'
                    ? 'Ресурс Flash'
                    : 'Flash Lifespan',
              value: currentBackend === 'mssql' ? `${result.sqlLdfGb.toFixed(2)} GB` : flashValueText,
              tone:
                currentBackend !== 'mssql' &&
                result.flashLifeApplicable &&
                result.estimatedFlashLifeYears < 3
                  ? 'critical'
                  : 'default',
            },
          ]}
        />

        <TrafficGauge
          rate={result.totalEntriesPerSec}
          maxRate={currentBackend === 'mssql' ? 6000 : 800}
          warnThreshold={modelSpecs.maxRateWarn}
          critThreshold={modelSpecs.maxRateCrit}
          lang={lang}
        />

        <div className="workbench-panel p-4 space-y-4">
          <StorageBreakdownBar
            slices={breakdownSlices}
            capacityMb={(config.storageSizeGb || 32) * 1024}
            lang={lang}
          />
          {currentBackend === 'mssql' ? (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
              <SqlCapGauge
                maxSegmentMdfGb={maxSegMdfGb}
                isExpress={config.sqlEdition === 'express'}
                totalAttachedSegments={totalAttachedSegs}
                lang={lang}
              />
            </div>
          ) : (
            !modelSpecs.isPcRt && (
              <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                <FlashWearChart
                  storageSizeGb={config.storageSizeGb || 32}
                  dailyWrittenGb={result.dailyWrittenGb}
                  activePeCycles={result.ratedPeCycles}
                  lang={lang}
                />
              </div>
            )
          )}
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
          mobileSummaryPrimaryLabel={lang === 'ru' ? 'Объем архива' : 'Archive Size'}
          mobileSummaryPrimaryValue={primaryFootprint}
          mobileSummarySecondaryLabel={lang === 'ru' ? 'Нагрузка' : 'Write Rate'}
          mobileSummarySecondaryValue={`${result.totalEntriesPerSec.toFixed(1)}/s`}
          warningCount={result.warnings.length}
        >
          {/* 1. Hardware Model & Database Configuration */}
          <section className="workbench-panel p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'ru' ? 'Платформа WinCC Unified и параметры сегментов' : 'WinCC Unified Platform & Segment Parameters'}
                </h2>
              </div>
              <span className="text-xs font-mono text-slate-600 dark:text-slate-400">
                {lang === 'ru' ? `Лимит: ${modelSpecs.maxLoggingTags.toLocaleString('ru-RU')} тегов` : `Limit: ${modelSpecs.maxLoggingTags.toLocaleString('en-US')} tags`}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="unified-device-model"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {lang === 'ru' ? 'Модель панели или Runtime' : 'Panel or Runtime model'}
                </label>
                <select
                  id="unified-device-model"
                  value={currentModel}
                  onChange={(e) => handleModelChange(e.target.value as UnifiedDeviceModel)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
                >
                  <optgroup label="SIMATIC Unified Basic Panels">
                    {UNIFIED_MODELS.filter((m) => m.group === 'basic').map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="SIMATIC Unified Comfort Panels">
                    {UNIFIED_MODELS.filter((m) => m.group === 'comfort').map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="PC Runtime">
                    {UNIFIED_MODELS.filter((m) => m.group === 'pc').map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>

              {modelSpecs.supportsMssql ? (
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {lang === 'ru' ? 'Движок БД архива (PC Runtime)' : 'Archive Database Engine (PC Runtime)'}
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => handleBackendChange('sqlite')}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer ${
                        currentBackend === 'sqlite'
                          ? 'border-[#00646E] bg-[#00646E] text-white'
                          : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      SQLite WAL
                    </button>
                    <button
                      type="button"
                      onClick={() => handleBackendChange('mssql')}
                      className={`min-h-[40px] px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                        currentBackend === 'mssql'
                          ? 'border-[#00646E] bg-[#00646E] text-white'
                          : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <Database className="w-3.5 h-3.5" aria-hidden="true" />
                      MS SQL Server
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col justify-center px-3 py-2 rounded-lg bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                  <span className="font-semibold">SQLite WAL (Embedded Linux)</span>
                  <span className="text-slate-600 dark:text-slate-400">
                    {lang === 'ru'
                      ? `Мин. цикл: ${modelSpecs.minCycleSec} с / Макс. журналов: ${modelSpecs.maxLogs}`
                      : `Min cycle: ${modelSpecs.minCycleSec}s / Max logs: ${modelSpecs.maxLogs}`}
                  </span>
                </div>
              )}
            </div>

            {modelSpecs.supportsMssql && currentBackend === 'mssql' && (
              <div className="flex flex-col sm:flex-row sm:items-center gap-3 p-3 rounded-lg bg-slate-50 dark:bg-[#0D1524] border border-slate-200 dark:border-slate-800">
                <label
                  htmlFor="unified-sql-edition"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300 shrink-0"
                >
                  {lang === 'ru' ? 'Редакция Microsoft SQL Server:' : 'Microsoft SQL Server edition:'}
                </label>
                <select
                  id="unified-sql-edition"
                  value={config.sqlEdition || 'standard_enterprise'}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, sqlEdition: e.target.value as SqlServerEdition }))
                  }
                  className="min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="standard_enterprise">SQL Server Standard / Enterprise</option>
                  <option value="express">SQL Server Express (10 GB / segment)</option>
                </select>
              </div>
            )}

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <NumericInput
                label={lang === 'ru' ? 'Глубина архива' : 'Retention period'}
                value={config.retentionDays}
                min={1}
                integer
                unit={lang === 'ru' ? 'дн' : 'd'}
                onChange={(val) => setConfig((prev) => ({ ...prev, retentionDays: val }))}
              />
              <NumericInput
                label={lang === 'ru' ? 'Длина сегмента' : 'Segment period'}
                value={config.segmentHours}
                min={1}
                integer
                unit={lang === 'ru' ? 'ч' : 'h'}
                onChange={(val) => setConfig((prev) => ({ ...prev, segmentHours: val }))}
              />
              <NumericInput
                label={lang === 'ru' ? 'Байт на запись' : 'Bytes / entry'}
                value={config.perEntryBytes}
                min={16}
                integer
                unit="B"
                onChange={(val) => setConfig((prev) => ({ ...prev, perEntryBytes: val }))}
              />
              <NumericInput
                label={lang === 'ru' ? 'Инженерный запас' : 'Headroom'}
                value={config.headroomPct}
                min={0}
                max={200}
                integer
                unit="%"
                onChange={(val) => setConfig((prev) => ({ ...prev, headroomPct: val }))}
              />
            </div>
          </section>

          {/* 2. Storage Medium */}
          <StorageMediumSection
            lang={lang}
            platform="unified"
            isPcRt={modelSpecs.isPcRt}
            isBasicPanel={modelSpecs.isBasic}
            storageMedium={config.storageMedium}
            storageSizeGb={config.storageSizeGb}
            nandClass={config.nandClass || 'slc'}
            onChangeMedium={(medium, defaultSizeGb, defaultNand) =>
              setConfig((prev) => ({
                ...prev,
                storageMedium: medium,
                storageSizeGb: defaultSizeGb ?? prev.storageSizeGb,
                nandClass: defaultNand ?? prev.nandClass,
              }))
            }
            onChangeSizeGb={(gb) => setConfig((prev) => ({ ...prev, storageSizeGb: gb }))}
            onChangeNandClass={(nand) => setConfig((prev) => ({ ...prev, nandClass: nand }))}
          />

          {/* 3. Multi-Log Manager */}
          <UnifiedLogManager
            lang={lang}
            dataLogs={dataLogs}
            alarmLogs={alarmLogs}
            defaultRetentionDays={config.retentionDays}
            defaultSegmentHours={config.segmentHours}
            includeAudit={config.includeAudit}
            auditEntriesPerDay={config.auditEntriesPerDay}
            onChangeDataLogs={(next) => setConfig((prev) => ({ ...prev, dataLogs: next }))}
            onChangeAlarmLogs={(next) => setConfig((prev) => ({ ...prev, alarmLogs: next }))}
            onChangeAudit={(include, entries) =>
              setConfig((prev) => ({ ...prev, includeAudit: include, auditEntriesPerDay: entries }))
            }
          />

          {/* 4. Tags & Alarms Table Workbench */}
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
                    {lang === 'ru' ? 'Теги архива' : 'Logging Tags'} ({result.totalTags})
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
                    {lang === 'ru' ? 'Тревоги' : 'Alarm Tags'} ({alarmTags.reduce((s, a) => s + (a.count || 1), 0)})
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
                      onExportXlsx={handleExportDataXlsx}
                      onExportCsv={handleExportDataCsv}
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
                      onClick={() => setIsBulkAlarmModalOpen(true)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>{lang === 'ru' ? 'Добавить тревоги' : 'Add alarms'}</span>
                    </button>
                    <ExportTiaDropdown
                      lang={lang}
                      themeColor="amber"
                      onExportXlsx={handleExportAlarmXlsx}
                      onExportCsv={handleExportAlarmCsv}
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
                getSearchText={(tag) => `${tag.description} ${tag.name || ''} ${tag.dataType}`}
                emptyMessage={
                  lang === 'ru'
                    ? 'Список тегов пуст. Добавьте тег или импортируйте таблицу из TIA Portal.'
                    : 'No logging tags yet. Add a tag or import a table from TIA Portal.'
                }
                filters={[
                  {
                    id: 'mode',
                    label: lang === 'ru' ? 'Фильтр по режиму' : 'Filter by mode',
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
                    id: 'type',
                    label: lang === 'ru' ? 'Фильтр по типу данных' : 'Filter by data type',
                    value: typeFilter,
                    onChange: setTypeFilter,
                    options: [
                      { value: 'all', label: lang === 'ru' ? 'Все типы' : 'All types' },
                      ...DATA_TYPES.map((dt) => ({ value: dt, label: dt })),
                    ],
                  },
                  {
                    id: 'log',
                    label: lang === 'ru' ? 'Фильтр по журналу' : 'Filter by log',
                    value: logFilter,
                    onChange: setLogFilter,
                    options: [
                      { value: 'all', label: lang === 'ru' ? 'Все журналы' : 'All logs' },
                      ...dataLogs.map((dl) => ({ value: dl.id, label: dl.name })),
                    ],
                  },
                ]}
                modeOptions={[
                  { value: 'cyclic', label: t.modeCyclic },
                  { value: 'onchange', label: t.modeOnChange },
                  { value: 'ondemand', label: lang === 'ru' ? 'По триггеру' : 'On demand' },
                ]}
                logOptions={dataLogs.map((dl) => ({ value: dl.id, label: dl.name }))}
                onBulkSetCycle={(ids, cycleSec) => {
                  const idSet = new Set(ids);
                  setTags((prev) =>
                    prev.map((tag) =>
                      idSet.has(tag.id)
                        ? { ...tag, cycleSec, entriesPerSec: 1 / Math.max(0.01, cycleSec) }
                        : tag
                    )
                  );
                }}
                onBulkSetMode={(ids, mode) => {
                  const idSet = new Set(ids);
                  setTags((prev) =>
                    prev.map((tag) => (idSet.has(tag.id) ? { ...tag, mode: mode as LoggingMode } : tag))
                  );
                }}
                onBulkSetDataType={(ids, dataType) => {
                  const idSet = new Set(ids);
                  setTags((prev) =>
                    prev.map((tag) => (idSet.has(tag.id) ? { ...tag, dataType } : tag))
                  );
                }}
                onBulkSetLog={(ids, dataLogId) => {
                  const idSet = new Set(ids);
                  setTags((prev) =>
                    prev.map((tag) => (idSet.has(tag.id) ? { ...tag, dataLogId } : tag))
                  );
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
                      <th scope="col" className="px-3 py-2.5 font-semibold">{lang === 'ru' ? 'Имя сигнала' : 'Alarm Signal'}</th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">{lang === 'ru' ? 'Класс' : 'Class'}</th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">{lang === 'ru' ? 'Соб./сут' : 'Events/day'}</th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">{lang === 'ru' ? 'Кол-во' : 'Qty'}</th>
                      <th scope="col" className="px-3 py-2.5 font-semibold">{lang === 'ru' ? 'Журнал' : 'Alarm Log'}</th>
                      <th scope="col" className="px-3 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                    {alarmTags.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-sm text-slate-600 dark:text-slate-400">
                          {lang === 'ru'
                            ? 'Детальные сигналы тревог не заданы. Объем тревог рассчитывается по суточным лимитам журналов.'
                            : 'No detailed alarm tags defined. Alarm volume uses daily log defaults.'}
                        </td>
                      </tr>
                    ) : (
                      alarmTags.map((at) => (
                        <tr key={at.id}>
                          <td className="px-3 py-2 font-mono font-medium text-slate-900 dark:text-slate-100">
                            {at.name}
                          </td>
                          <td className="px-3 py-2">{at.alarmClass}</td>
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
                              value={at.count}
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
                          <td className="px-3 py-2 font-mono text-slate-700 dark:text-slate-300">
                            {alarmLogs.find((l) => l.id === at.alarmLogId)?.name || alarmLogs[0]?.name || 'Alarms_log'}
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
                              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md text-slate-500 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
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
          tab="unified"
          lang={lang}
        />

        <BulkAddAlarmModal
          isOpen={isBulkAlarmModalOpen}
          onClose={() => setIsBulkAlarmModalOpen(false)}
          alarmLogs={alarmLogs}
          lang={lang}
          tab="unified"
          onAdd={(params) => {
            const nextTag: UnifiedAlarmTag = {
              id: createId('uat'),
              name: `${params.prefix} (${params.count}x)`,
              alarmClass: params.alarmClass,
              triggerType: params.triggerType,
              eventsPerDay: params.eventsPerDay,
              count: params.count,
              alarmLogId: params.alarmLogId,
            };
            setConfig((prev) => ({ ...prev, alarmTags: [...(prev.alarmTags || []), nextTag] }));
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
          tab="unified"
          lang={lang}
        />

        <ConfirmModal
          isOpen={confirmState.open}
          onClose={() => setConfirmState((s) => ({ ...s, open: false }))}
          title={
            confirmState.kind === 'clear_tags'
              ? lang === 'ru'
                ? 'Очистить все теги Unified?'
                : 'Clear all Unified tags?'
              : lang === 'ru'
                ? 'Очистить список тревог?'
                : 'Clear all alarm tags?'
          }
          message={
            lang === 'ru'
              ? 'Список будет очищен. Действие можно вернуть кнопкой отмены (Ctrl+Z).'
              : 'The list will be cleared. You can restore it using Undo (Ctrl+Z).'
          }
          confirmLabel={lang === 'ru' ? 'Очистить' : 'Clear'}
          cancelLabel={t.btnCancel}
          onConfirm={() => {
            if (confirmState.kind === 'clear_tags') {
              setTags([]);
              onShowToast?.(lang === 'ru' ? 'Список тегов очищен' : 'Tag list cleared', 'info', onUndo);
            } else {
              setConfig((prev) => ({ ...prev, alarmTags: [] }));
              onShowToast?.(lang === 'ru' ? 'Список тревог очищен' : 'Alarm list cleared', 'info', onUndo);
            }
          }}
        />
      </>
    );
  }
);

UnifiedTab.displayName = 'UnifiedTab';
