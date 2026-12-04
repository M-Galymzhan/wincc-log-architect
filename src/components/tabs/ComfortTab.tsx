'use client';

import React, { useState, useMemo, useCallback } from 'react';
import {
  ComfortTag,
  ComfortConfig,
  ComfortResult,
  ComfortDeviceModel,
  ComfortLogFormat,
  ComfortDataLogConfig,
  ComfortAlarmLogConfig,
  ComfortAlarmTag,
  Language,
  ToastMessage,
  TagDataType,
  createId,
} from '../../lib/types';
import { translations, formatPlural } from '../../lib/i18n';
import {
  estimateComfortTagRowMetrics,
  estimateMaxRetentionDays,
  formatCompactSize,
} from '../../lib/calculator/sizingHelpers';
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
import { ComfortLogManager } from '../workbench/MultiLogManager';
import { ComfortLogSpecTable } from '../workbench/LogSpecificationTable';
import { TagDataTable, TagDataTableColumn } from '../workbench/TagDataTable';
import { KpiMetricCard, KpiStatGrid, Isa18StatusCard } from '../workbench/KpiRail';
import { WarningsPanel } from '../workbench/WarningsPanel';
import { StorageBreakdownBar } from '../charts/StorageBreakdownBar';
import { FlashWearChart } from '../charts/FlashWearChart';
import {
  generateTiaPortalCsv,
  generateTiaPortalAlarmCsv,
  generateTiaPortalXlsx,
  generateTiaPortalAlarmXlsx,
  downloadFile,
  downloadXlsxFile,
  type TiaXlsxExportOptions,
} from '../../lib/tiaExporter';
import { convertToComfortTags, ParsedTagItem } from '../../lib/tagImporter';
import { Plus, Trash2, Layers, Bell, HardDrive, Upload } from 'lucide-react';

interface ComfortTabProps {
  tags: ComfortTag[];
  setTags: React.Dispatch<React.SetStateAction<ComfortTag[]>>;
  config: ComfortConfig;
  setConfig: React.Dispatch<React.SetStateAction<ComfortConfig>>;
  result: ComfortResult;
  lang: Language;
  onShowToast?: (message: string, type?: ToastMessage['type'], undoAction?: () => void) => void;
  onUndo?: () => void;
}

const RETENTION_PRESETS = [
  { days: 7, labelRu: '7 дн', labelEn: '7 d' },
  { days: 30, labelRu: '30 дн', labelEn: '30 d' },
  { days: 90, labelRu: '90 дн', labelEn: '90 d' },
  { days: 180, labelRu: '180 дн', labelEn: '180 d' },
  { days: 365, labelRu: '1 год', labelEn: '1 yr' },
];

const DATA_TYPES: TagDataType[] = ['Real', 'LReal', 'DInt', 'Int', 'Bool', 'String'];

export const ComfortTab: React.FC<ComfortTabProps> = React.memo(
  ({ tags, setTags, config, setConfig, result, lang, onShowToast, onUndo }) => {
    const t = translations[lang];
    const [activeCategory, setActiveCategory] = useState<'data' | 'alarm'>('data');
    const [modeFilter, setModeFilter] = useState<string>('all');
    const [logFilter, setLogFilter] = useState<string>('all');
    const [selectedKpiLogId, setSelectedKpiLogId] = useState<string>('all');
    const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
    const [isBulkAlarmModalOpen, setIsBulkAlarmModalOpen] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [confirmState, setConfirmState] = useState<{
      open: boolean;
      kind: 'clear_tags' | 'clear_alarms';
    }>({ open: false, kind: 'clear_tags' });

    const dataLogs: ComfortDataLogConfig[] = useMemo(
      () =>
        config.dataLogs && config.dataLogs.length > 0
          ? config.dataLogs
          : [
              {
                id: 'default_data_log',
                name: 'Data_Log_1',
                recordsPerLog: config.recordsPerLog || 50000,
                enabled: true,
              },
            ],
      [config.dataLogs, config.recordsPerLog]
    );

    const alarmLogs: ComfortAlarmLogConfig[] = useMemo(
      () =>
        config.alarmLogs !== undefined
          ? config.alarmLogs
          : [
              {
                id: 'alarms_log',
                name: 'Alarms_log',
                entriesPerDay: 50,
                recordsPerLog: 10000,
                enabled: true,
              },
            ],
      [config.alarmLogs]
    );

    const alarmTags: ComfortAlarmTag[] = useMemo(() => config.alarmTags || [], [config.alarmTags]);
    const alarmTagSummaryByLog = useMemo(() => {
      const map: Record<string, { tagCount: number; eventsPerDay: number }> = {};
      alarmTags.forEach((at) => {
        const targetId = at.alarmLogId || alarmLogs[0]?.id || 'alarms_log';
        if (!map[targetId]) map[targetId] = { tagCount: 0, eventsPerDay: 0 };
        const qty = Math.max(1, at.count || 1);
        map[targetId].tagCount += qty;
        map[targetId].eventsPerDay += Math.max(0, at.eventsPerDay || 0) * qty;
      });
      return map;
    }, [alarmTags, alarmLogs]);

    const currentModel: ComfortDeviceModel =
      config.deviceModel || (config.deviceType === 'rt_advanced' ? 'rt_advanced' : 'comfort_panel');
    const isPcRt = currentModel === 'rt_advanced';
    const maxRecords = result.modelMaxRecordsPerLog;

    const handleModelChange = (model: ComfortDeviceModel) => {
      const nextIsPc = model === 'rt_advanced';
      const cap = model === 'ktp400_comfort' ? 10000 : model === 'comfort_panel' ? 50000 : 500000;
      const defaultRec = model === 'ktp400_comfort' ? 10000 : model === 'comfort_panel' ? 50000 : 250000;
      setConfig((prev) => {
        const nextRec = Math.min(prev.recordsPerLog || defaultRec, cap);
        const nextGb = nextIsPc
          ? Math.max(prev.storageSizeGb || 256, 128)
          : prev.storageMedium === 'ssd_custom'
            ? 2
            : prev.storageSizeGb || 2;
        return {
          ...prev,
          deviceModel: model,
          deviceType: nextIsPc ? 'rt_advanced' : 'comfort_panel',
          recordsPerLog: nextRec,
          dataLogs: (prev.dataLogs || dataLogs).map((dl) => ({
            ...dl,
            recordsPerLog: Math.min(dl.recordsPerLog, cap),
          })),
          storageMedium: nextIsPc ? 'ssd_custom' : prev.storageMedium === 'ssd_custom' ? 'sd_2g' : prev.storageMedium || 'sd_2g',
          storageSizeGb: nextGb,
          storageMediumMb: nextGb * 1024,
        };
      });
    };

    const handleGlobalRecordsChange = (val: number) => {
      setConfig((prev) => ({
        ...prev,
        recordsPerLog: val,
        dataLogs: (prev.dataLogs || dataLogs).map((dl) =>
          dl.recordsPerLog === prev.recordsPerLog ? { ...dl, recordsPerLog: val } : dl
        ),
      }));
    };

    const handleResetOverrides = () => {
      setConfig((prev) => ({
        ...prev,
        dataLogs: (prev.dataLogs || dataLogs).map((dl) => ({
          ...dl,
          retentionDays: undefined,
          logMethod: undefined,
          recordsPerLog: prev.recordsPerLog,
        })),
        alarmLogs: (prev.alarmLogs || alarmLogs).map((al) => ({
          ...al,
          retentionDays: undefined,
        })),
      }));
      onShowToast?.(
        lang === 'ru'
          ? 'Журналы синхронизированы с глобальными параметрами'
          : 'Logs synced to global parameters',
        'info',
        onUndo
      );
    };

    const handleUpdateTag = useCallback(
      (id: string, patch: Partial<ComfortTag>) => {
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

    const handleAddTag = () => {
      setTags((prev) => [
        ...prev,
        {
          id: createId('ct'),
          description: `Comfort_Tag_${prev.length + 1}`,
          mode: 'cyclic',
          cycleSec: 2,
          count: 1,
          dataType: 'Real',
          dataLogId: dataLogs[0]?.id,
        },
      ]);
      onShowToast?.(lang === 'ru' ? 'Тег добавлен' : 'Tag added', 'success');
    };

    const handleAddSingleAlarm = () => {
      setConfig((prev) => ({
        ...prev,
        alarmTags: [
          ...(prev.alarmTags || []),
          {
            id: createId('cat'),
            name: `Alarm_Word_${alarmTags.length + 1}`,
            alarmClass: 'Alarm',
            triggerType: 'digital',
            eventsPerDay: 2,
            count: 1,
            alarmLogId: alarmLogs[0]?.id || 'alarms_log',
          },
        ],
      }));
      onShowToast?.(lang === 'ru' ? 'Сигнал тревоги добавлен' : 'Alarm signal added', 'success');
    };

    const handleBulkAdd = (params: {
      count: number;
      prefix: string;
      cycleSec: number;
      mode: 'cyclic' | 'onchange';
      dataType?: TagDataType;
      asGroup?: boolean;
    }) => {
      const safeCycle = Math.max(1, params.cycleSec);
      const defaultLogId = dataLogs[0]?.id;
      if (params.asGroup !== false) {
        setTags((prev) => [
          ...prev,
          {
            id: createId('ct'),
            description: `${params.prefix} (${params.count}x)`,
            mode: params.mode,
            cycleSec: safeCycle,
            count: params.count,
            dataType: params.dataType || 'Real',
            dataLogId: defaultLogId,
          },
        ]);
      } else {
        const limit = Math.min(params.count, 500);
        const batch: ComfortTag[] = Array.from({ length: limit }, (_, idx) => ({
          id: createId('ct'),
          description: `${params.prefix}${idx + 1}`,
          mode: params.mode,
          cycleSec: safeCycle,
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
      const converted = convertToComfortTags(parsed).map((tag) => ({
        ...tag,
        dataLogId: tag.dataLogId || defaultLogId,
      }));
      setTags((prev) => (mode === 'replace' ? converted : [...prev, ...converted]));
      onShowToast?.(t.importToastSuccess.replace('{n}', String(converted.length)), 'success', onUndo);
    };

    const filteredTags = useMemo(() => {
      return tags.filter((tag) => {
        if (modeFilter !== 'all' && tag.mode !== modeFilter) return false;
        if (logFilter !== 'all' && (tag.dataLogId || dataLogs[0]?.id) !== logFilter) return false;
        return true;
      });
    }, [tags, modeFilter, logFilter, dataLogs]);

    const columns: TagDataTableColumn<ComfortTag>[] = useMemo(
      () => [
        {
          key: 'description',
          header: lang === 'ru' ? 'Имя / Описание тега' : 'Tag Name / Description',
          widthClass: 'min-w-[170px]',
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
          key: 'mode',
          header: lang === 'ru' ? 'Режим' : 'Mode',
          widthClass: 'w-32',
          render: (tag) => (
            <select
              value={tag.mode}
              onChange={(e) => handleUpdateTag(tag.id, { mode: e.target.value as 'cyclic' | 'onchange' })}
              aria-label={lang === 'ru' ? 'Режим' : 'Mode'}
              className="w-full min-h-[34px] px-1.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-800 dark:text-slate-200"
            >
              <option value="cyclic">{t.modeCyclic}</option>
              <option value="onchange">{t.modeOnChange}</option>
            </select>
          ),
        },
        {
          key: 'cycle',
          header: lang === 'ru' ? 'Цикл (с)' : 'Cycle (s)',
          widthClass: 'w-24',
          render: (tag) => (
            <NumericInput
              compact
              ariaLabel={lang === 'ru' ? 'Цикл опроса в секундах' : 'Cycle in seconds'}
              value={tag.cycleSec}
              min={0.5}
              unit="s"
              onChange={(val) => handleUpdateTag(tag.id, { cycleSec: val })}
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
              ariaLabel={lang === 'ru' ? 'Количество' : 'Quantity'}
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
          widthClass: 'w-32',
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
          key: 'impact',
          header: lang === 'ru' ? 'Вклад' : 'Impact',
          widthClass: 'w-28',
          align: 'right',
          render: (tag) => {
            const logObj = dataLogs.find((dl) => dl.id === (tag.dataLogId || dataLogs[0]?.id));
            const m = estimateComfortTagRowMetrics(
              tag,
              logObj?.format || config.format,
              logObj?.retentionDays ?? config.retentionDays
            );
            return (
              <div className="font-mono num-tabular text-right leading-tight">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {formatCompactSize(m.totalMb)}
                </div>
                <div className="text-[11px] text-slate-600 dark:text-slate-400">
                  {m.ratePerSec.toFixed(1)} {lang === 'ru' ? 'зап/с' : 'rec/s'}
                </div>
              </div>
            );
          },
        },
        {
          key: 'actions',
          header: '',
          widthClass: 'w-11',
          align: 'right',
          render: (tag) => (
            <button
              type="button"
              onClick={() => handleDeleteTag(tag.id)}
              aria-label={lang === 'ru' ? `Удалить ${tag.description}` : `Delete ${tag.description}`}
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          ),
        },
      ],
      [lang, t.modeCyclic, t.modeOnChange, dataLogs, config.format, config.retentionDays, handleUpdateTag, handleDeleteTag]
    );

    const storageGb = config.storageSizeGb || Math.max(0.5, (config.storageMediumMb || 2048) / 1024);
    const primaryFootprint =
      result.totalStorageUsedGb >= 1
        ? `${result.totalStorageUsedGb.toFixed(2)} GB`
        : `${result.totalStorageUsedMb.toFixed(1)} MB`;

    const activeLogItems = useMemo(
      () => result.logItems.filter((l) => l.enabled),
      [result.logItems]
    );
    const focusedLog = useMemo(
      () => (selectedKpiLogId === 'all' ? null : activeLogItems.find((l) => l.id === selectedKpiLogId) || null),
      [selectedKpiLogId, activeLogItems]
    );

    const maxFitDays = useMemo(
      () =>
        estimateMaxRetentionDays(
          storageGb,
          result.totalStorageUsedGb,
          config.retentionDays
        ),
      [storageGb, result.totalStorageUsedGb, config.retentionDays]
    );

    const minActualRetention = useMemo(() => {
      const enabled = result.logItems.filter((l) => l.enabled && l.entriesPerDay > 0);
      if (enabled.length === 0) return config.retentionDays;
      return Math.min(...enabled.map((l) => l.actualRetentionDays));
    }, [result.logItems, config.retentionDays]);

    const breakdownSlices = useMemo(
      () => [
        {
          id: 'data',
          labelRu: 'Data Logs',
          labelEn: 'Data Logs',
          mb: result.logItems.filter((l) => l.category === 'data').reduce((s, l) => s + l.totalLogMb, 0),
          color: '#047857',
        },
        {
          id: 'alarm',
          labelRu: 'Alarm Logs',
          labelEn: 'Alarm Logs',
          mb: result.logItems.filter((l) => l.category === 'alarm').reduce((s, l) => s + l.totalLogMb, 0),
          color: '#D97706',
        },
        {
          id: 'audit',
          labelRu: 'Audit Trail',
          labelEn: 'Audit Trail',
          mb: result.logItems.filter((l) => l.category === 'audit').reduce((s, l) => s + l.totalLogMb, 0),
          color: '#0284C7',
        },
      ],
      [result.logItems]
    );

    const flashText = !result.flashLifeApplicable
      ? result.flashLifeReason === 'overflow'
        ? t.flashLifeOverflow
        : result.flashLifeReason === 'zero_writes'
          ? t.flashLifeZeroWrites
          : 'N/A (PC)'
      : `~${result.estimatedFlashLifeYears.toFixed(1)} ${lang === 'ru' ? 'лет' : 'yrs'}`;

    const kpiRail = (
      <>
        {activeLogItems.length > 1 && (
          <div className="workbench-panel p-2.5 flex items-center justify-between gap-2">
            <label
              htmlFor="comfort-kpi-focus"
              className="text-[11px] font-semibold text-slate-700 dark:text-slate-300 shrink-0"
            >
              {lang === 'ru' ? 'Фокус KPI:' : 'KPI focus:'}
            </label>
            <select
              id="comfort-kpi-focus"
              value={focusedLog ? focusedLog.id : 'all'}
              onChange={(e) => setSelectedKpiLogId(e.target.value)}
              className="flex-1 min-w-0 min-h-[32px] px-2 py-1 text-xs font-mono rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
            >
              <option value="all">
                {lang === 'ru'
                  ? `Все журналы (${activeLogItems.length})`
                  : `All logs (${activeLogItems.length})`}
              </option>
              {activeLogItems.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.recommendedLogFiles} f)
                </option>
              ))}
            </select>
          </div>
        )}

        {focusedLog ? (
          <>
            <KpiMetricCard
              lang={lang}
              label={`${focusedLog.name} (${focusedLog.format.toUpperCase()})`}
              value={formatCompactSize(focusedLog.totalLogMb)}
              sublabel={`${focusedLog.recommendedLogFiles} ${lang === 'ru' ? 'файл.' : 'files'} × ${focusedLog.fileSizeMb.toFixed(1)} MB`}
              status={focusedLog.exceededRecordsLimit ? 'critical' : 'safe'}
              copyText={String(focusedLog.recommendedLogFiles)}
            />
            <KpiStatGrid
              items={[
                {
                  label: lang === 'ru' ? 'Записей / файл' : 'Records / log',
                  value: focusedLog.recordsPerLog.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US'),
                  tone: focusedLog.exceededRecordsLimit ? 'critical' : 'accent',
                },
                {
                  label: lang === 'ru' ? 'Файлов (Sequence)' : 'Sequence files',
                  value: String(focusedLog.recommendedLogFiles),
                },
                {
                  label: lang === 'ru' ? 'Размер 1 файла' : 'Single file size',
                  value: `${focusedLog.fileSizeMb.toFixed(1)} MB`,
                },
                {
                  label: lang === 'ru' ? 'Факт. глубина' : 'Actual retention',
                  value: `${focusedLog.actualRetentionDays.toFixed(1)} ${lang === 'ru' ? 'дн' : 'd'}`,
                },
              ]}
            />
          </>
        ) : (
          <>
            <KpiMetricCard
              lang={lang}
              label={lang === 'ru' ? 'Суммарный объем архивов (RDB/CSV)' : 'Total Archive Footprint (RDB/CSV)'}
              value={primaryFootprint}
              sublabel={`${result.storageOccupancyPct.toFixed(1)}% ${lang === 'ru' ? 'от' : 'of'} ${storageGb} GB · ${formatPlural(result.totalTags, lang, ['тег', 'тега', 'тегов'], ['tag', 'tags'])}${
                maxFitDays
                  ? lang === 'ru'
                    ? ` · макс. ~${maxFitDays} дн.`
                    : ` · fits ~${maxFitDays} d`
                  : ''
              }`}
              status={
                result.storageOccupancyPct > 90 || result.totalSegmentsAcrossAllLogs > result.maxAllowedTotalSegments
                  ? 'critical'
                  : result.warnings.length > 0
                    ? 'warning'
                    : 'safe'
              }
              copyText={primaryFootprint}
            />

            {activeLogItems.length > 0 && (
              <div className="workbench-panel p-3 space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  <span>{lang === 'ru' ? 'Разбивка по журналам' : 'Per-Log Summary'}</span>
                  <span className="font-mono text-slate-500 dark:text-slate-400">
                    {lang === 'ru' ? 'Файлов / Всего' : 'Files / Total'}
                  </span>
                </div>
                <div className="divide-y divide-slate-200 dark:divide-slate-800">
                  {activeLogItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedKpiLogId(item.id)}
                      className="w-full py-1.5 flex items-center justify-between gap-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-800/50 rounded px-1 transition-colors cursor-pointer text-left"
                    >
                      <span className="font-mono font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.name}
                      </span>
                      <span className="font-mono num-tabular shrink-0 flex items-center gap-1.5">
                        <span className="text-[#00646E] dark:text-[#22C4D6] font-semibold">
                          {item.recommendedLogFiles} f
                        </span>
                        <span className="text-slate-400">/</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {formatCompactSize(item.totalLogMb)}
                        </span>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <KpiStatGrid
              items={[
                {
                  label: lang === 'ru' ? 'Файлов / сегментов всего' : 'Total Log Segments',
                  value: `${result.totalSegmentsAcrossAllLogs} / ${result.maxAllowedTotalSegments}`,
                  tone: result.totalSegmentsAcrossAllLogs > result.maxAllowedTotalSegments ? 'critical' : 'accent',
                },
                {
                  label: lang === 'ru' ? 'Размер 1 файла' : 'Single File Size',
                  value: `${result.fileSizeMb.toFixed(1)} MB`,
                },
                {
                  label: lang === 'ru' ? 'Факт. глубина хранения' : 'Effective Retention',
                  value: `${minActualRetention.toFixed(1)} ${lang === 'ru' ? 'дн' : 'd'}`,
                  tone: minActualRetention < config.retentionDays * 0.9 ? 'warning' : 'default',
                },
                {
                  label: lang === 'ru' ? 'Ресурс Flash' : 'Flash Lifespan',
                  value: flashText,
                  tone: result.flashLifeApplicable && result.estimatedFlashLifeYears < 3 ? 'critical' : 'default',
                },
              ]}
            />
          </>
        )}

        <TrafficGauge
          rate={result.entriesPerSec}
          maxRate={isPcRt ? 500 : 120}
          warnThreshold={isPcRt ? 200 : 40}
          critThreshold={isPcRt ? 350 : 80}
          lang={lang}
        />

        <div className="workbench-panel p-4 space-y-4">
          <StorageBreakdownBar slices={breakdownSlices} capacityMb={storageGb * 1024} lang={lang} />
          {!isPcRt && (
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
              <FlashWearChart
                storageSizeGb={storageGb}
                dailyWrittenGb={result.dailyWrittenGb}
                activePeCycles={result.ratedPeCycles}
                lang={lang}
              />
            </div>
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
          mobileSummarySecondaryLabel={lang === 'ru' ? 'Сегментов' : 'Segments'}
          mobileSummarySecondaryValue={`${result.totalSegmentsAcrossAllLogs}/${result.maxAllowedTotalSegments}`}
          warningCount={result.warnings.length}
        >
          {/* 1. Hardware Model & Format Config */}
          <section className="workbench-panel p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'ru' ? 'Панель Comfort / RT Advanced и параметры файла' : 'Comfort Panel / RT Advanced & File Settings'}
                </h2>
              </div>
              <span className="text-xs font-mono text-slate-600 dark:text-slate-400">
                {lang === 'ru'
                  ? `Лимит файла: ${maxRecords.toLocaleString('ru-RU')} зап.`
                  : `Limit: ${maxRecords.toLocaleString('en-US')} rec/log`}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="comfort-device-model"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {lang === 'ru' ? 'Модель устройства' : 'Device model'}
                </label>
                <select
                  id="comfort-device-model"
                  value={currentModel}
                  onChange={(e) => handleModelChange(e.target.value as ComfortDeviceModel)}
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
                >
                  <option value="ktp400_comfort">KTP400 Comfort (10,000 rec/log)</option>
                  <option value="comfort_panel">TP/KP700-2200 Comfort (50,000 rec/log)</option>
                  <option value="rt_advanced">WinCC RT Advanced PC (500,000 rec/log)</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="comfort-log-format"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {lang === 'ru' ? 'Формат архива' : 'Archive format'}
                </label>
                <select
                  id="comfort-log-format"
                  value={config.format}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, format: e.target.value as ComfortLogFormat }))
                  }
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
                >
                  <option value="rdb">RDB (Binary, recommended)</option>
                  <option value="csv">CSV (ASCII text)</option>
                </select>
              </div>

              <div className="flex flex-col gap-1">
                <label
                  htmlFor="comfort-log-method"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {lang === 'ru' ? 'Режим ротации' : 'Rotation method'}
                </label>
                <select
                  id="comfort-log-method"
                  value={config.logMethod}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      logMethod: e.target.value as 'circular' | 'segmented',
                    }))
                  }
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
                >
                  <option value="segmented">
                    {lang === 'ru' ? 'Сегментированный кольцевой' : 'Segmented circular'}
                  </option>
                  <option value="circular">
                    {lang === 'ru' ? 'Одиночный кольцевой (1 файл)' : 'Single circular (1 file)'}
                  </option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <NumericInput
                  id="comfort-retention-days"
                  label={lang === 'ru' ? 'Требуемая глубина хранения' : 'Target retention period'}
                  value={config.retentionDays}
                  min={1}
                  integer
                  unit={lang === 'ru' ? 'дн' : 'd'}
                  onChange={(val) => setConfig((prev) => ({ ...prev, retentionDays: val }))}
                />
                <div className="flex flex-wrap gap-1">
                  {RETENTION_PRESETS.map((p) => (
                    <button
                      key={p.days}
                      type="button"
                      onClick={() => setConfig((prev) => ({ ...prev, retentionDays: p.days }))}
                      className={`min-h-[26px] px-2 py-0.5 rounded text-[11px] font-mono num-tabular border cursor-pointer ${
                        config.retentionDays === p.days
                          ? 'border-[#00646E] bg-[#00646E] text-white'
                          : 'border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {lang === 'ru' ? p.labelRu : p.labelEn}
                    </button>
                  ))}
                </div>
              </div>

              <NumericInput
                id="comfort-records-per-log"
                label={lang === 'ru' ? 'Записей в 1 файле (Data records per log)' : 'Data records per log'}
                value={config.recordsPerLog}
                min={100}
                max={maxRecords}
                softMaxWarning={
                  lang === 'ru'
                    ? `Превышен системный лимит модели (${maxRecords.toLocaleString('ru-RU')} зап.)`
                    : `Exceeds model system limit (${maxRecords.toLocaleString('en-US')} records)`
                }
                integer
                onChange={handleGlobalRecordsChange}
              />
            </div>
          </section>

          {/* 2. Per-Log TIA Specification Table */}
          <ComfortLogSpecTable
            lang={lang}
            logItems={result.logItems}
            totalStorageUsedMb={result.totalStorageUsedMb}
            storageOccupancyPct={result.storageOccupancyPct}
            totalSegmentsAcrossAllLogs={result.totalSegmentsAcrossAllLogs}
            maxAllowedTotalSegments={result.maxAllowedTotalSegments}
            onCopyToast={() => onShowToast?.(t.toastCopied, 'success')}
          />

          {/* 3. Storage Medium */}
          <StorageMediumSection
            lang={lang}
            platform="comfort"
            isPcRt={isPcRt}
            storageMedium={config.storageMedium || (isPcRt ? 'ssd_custom' : 'sd_2g')}
            storageSizeGb={storageGb}
            nandClass={config.nandClass || 'slc'}
            onChangeMedium={(medium, defaultSizeGb, defaultNand) =>
              setConfig((prev) => {
                const nextGb = defaultSizeGb ?? storageGb;
                return {
                  ...prev,
                  storageMedium: medium,
                  storageSizeGb: nextGb,
                  storageMediumMb: Math.round(nextGb * 1024),
                  nandClass: defaultNand ?? prev.nandClass,
                };
              })
            }
            onChangeSizeGb={(gb) =>
              setConfig((prev) => ({
                ...prev,
                storageSizeGb: gb,
                storageMediumMb: Math.round(gb * 1024),
              }))
            }
            onChangeNandClass={(nand) => setConfig((prev) => ({ ...prev, nandClass: nand }))}
          />

          {/* 4. Multi-Log Manager */}
          <ComfortLogManager
            lang={lang}
            dataLogs={dataLogs}
            alarmLogs={alarmLogs}
            calculatedLogs={result.logItems}
            alarmTagSummaryByLog={alarmTagSummaryByLog}
            defaultRetentionDays={config.retentionDays}
            defaultRecordsPerLog={config.recordsPerLog}
            defaultFormat={config.format}
            defaultMethod={config.logMethod}
            maxModelRecords={maxRecords}
            includeAudit={Boolean(config.includeAudit)}
            auditEntriesPerDay={config.auditEntriesPerDay || 50}
            onChangeDataLogs={(next) => setConfig((prev) => ({ ...prev, dataLogs: next }))}
            onChangeAlarmLogs={(next) => setConfig((prev) => ({ ...prev, alarmLogs: next }))}
            onChangeAudit={(include, entries) =>
              setConfig((prev) => ({ ...prev, includeAudit: include, auditEntriesPerDay: entries }))
            }
            onResetAllOverrides={handleResetOverrides}
          />

          {/* 5. Tags & Alarms Table */}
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
                      themeColor="emerald"
                      onExportXlsx={async (opts?: TiaXlsxExportOptions) => {
                        const bytes = await generateTiaPortalXlsx(
                          'comfort',
                          tags,
                          dataLogs[0]?.name || 'Data_Log_1',
                          dataLogs,
                          { ...opts, gmpRelevant: Boolean(config.includeAudit) }
                        );
                        downloadXlsxFile(bytes, 'TIA_Comfort_Logging_Tags.xlsx');
                        onShowToast?.(t.toastExportXlsx, 'success');
                      }}
                      onExportCsv={() => {
                        const csv = generateTiaPortalCsv('comfort', tags, dataLogs[0]?.name || 'Data_Log_1', dataLogs);
                        downloadFile(csv, 'TIA_Comfort_Logging_Tags.csv');
                        onShowToast?.(t.toastExportCsv, 'success');
                      }}
                    />
                    {tags.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setConfirmState({ open: true, kind: 'clear_tags' })}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-700 dark:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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
                      className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#00646E] hover:bg-[#004F57] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-4 h-4" aria-hidden="true" />
                      <span>{lang === 'ru' ? 'Добавить 1' : 'Add 1'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsBulkAlarmModalOpen(true)}
                      className="min-h-[38px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer"
                    >
                      {lang === 'ru' ? 'Группа +N' : 'Bulk +N'}
                    </button>
                    <ExportTiaDropdown
                      lang={lang}
                      themeColor="amber"
                      onExportXlsx={async (opts?: TiaXlsxExportOptions) => {
                        const bytes = await generateTiaPortalAlarmXlsx(alarmTags, alarmLogs, {
                          ...opts,
                          platform: 'comfort',
                        });
                        downloadXlsxFile(bytes, 'TIA_Comfort_Alarm_Tags.xlsx');
                        onShowToast?.(t.toastExportXlsx, 'success');
                      }}
                      onExportCsv={() => {
                        const csv = generateTiaPortalAlarmCsv(alarmTags, alarmLogs);
                        downloadFile(csv, 'TIA_Comfort_Alarm_Tags.csv');
                        onShowToast?.(t.toastExportCsv, 'success');
                      }}
                    />
                    {alarmTags.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setConfirmState({ open: true, kind: 'clear_alarms' })}
                        className="min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-medium text-red-700 dark:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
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
                emptyMessage={lang === 'ru' ? 'Список тегов Comfort пуст.' : 'No Comfort logging tags yet.'}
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
                    ],
                  },
                  {
                    id: 'log',
                    label: lang === 'ru' ? 'Журнал' : 'Log',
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
                ]}
                logOptions={dataLogs.map((dl) => ({ value: dl.id, label: dl.name }))}
                onBulkSetCycle={(ids, cycleSec) => {
                  const idSet = new Set(ids);
                  setTags((prev) => prev.map((tag) => (idSet.has(tag.id) ? { ...tag, cycleSec } : tag)));
                }}
                onBulkSetMode={(ids, mode) => {
                  const idSet = new Set(ids);
                  setTags((prev) =>
                    prev.map((tag) =>
                      idSet.has(tag.id) ? { ...tag, mode: mode as 'cyclic' | 'onchange' } : tag
                    )
                  );
                }}
                onBulkSetDataType={(ids, dataType) => {
                  const idSet = new Set(ids);
                  setTags((prev) => prev.map((tag) => (idSet.has(tag.id) ? { ...tag, dataType } : tag)));
                }}
                onBulkSetLog={(ids, dataLogId) => {
                  const idSet = new Set(ids);
                  setTags((prev) => prev.map((tag) => (idSet.has(tag.id) ? { ...tag, dataLogId } : tag)));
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
                <table className="w-full text-left text-xs min-w-[600px]">
                  <thead className="bg-slate-100 dark:bg-[#0D1524] border-b border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300">
                    <tr>
                      <th scope="col" className="px-3 py-2.5 font-semibold">{lang === 'ru' ? 'Сигнал тревоги' : 'Alarm Signal'}</th>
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
                          {lang === 'ru' ? 'Детальные сигналы тревог не заданы.' : 'No detailed alarm signals added.'}
                        </td>
                      </tr>
                    ) : (
                      alarmTags.map((at) => (
                        <tr key={at.id}>
                          <td className="px-3 py-2 min-w-[160px]">
                            <input
                              type="text"
                              value={at.name}
                              aria-label={lang === 'ru' ? 'Имя тревоги' : 'Alarm name'}
                              onChange={(e) =>
                                setConfig((prev) => ({
                                  ...prev,
                                  alarmTags: (prev.alarmTags || []).map((item) =>
                                    item.id === at.id ? { ...item, name: e.target.value } : item
                                  ),
                                }))
                              }
                              className="w-full min-h-[34px] px-2 py-1 font-mono text-xs rounded border border-slate-200 dark:border-slate-700 bg-transparent text-slate-900 dark:text-slate-100"
                            />
                          </td>
                          <td className="px-3 py-2 w-28">
                            <select
                              value={at.alarmClass || 'Alarm'}
                              aria-label={lang === 'ru' ? 'Класс тревоги' : 'Alarm class'}
                              onChange={(e) =>
                                setConfig((prev) => ({
                                  ...prev,
                                  alarmTags: (prev.alarmTags || []).map((item) =>
                                    item.id === at.id
                                      ? { ...item, alarmClass: e.target.value as ComfortAlarmTag['alarmClass'] }
                                      : item
                                  ),
                                }))
                              }
                              className="w-full min-h-[34px] px-1.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1524]"
                            >
                              <option value="Alarm">Alarm</option>
                              <option value="Warning">Warning</option>
                              <option value="Event">Event</option>
                            </select>
                          </td>
                          <td className="px-3 py-2 w-24">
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
                          <td className="px-3 py-2 w-36">
                            <select
                              value={at.alarmLogId || alarmLogs[0]?.id || ''}
                              aria-label={lang === 'ru' ? 'Журнал тревог' : 'Alarm log'}
                              onChange={(e) =>
                                setConfig((prev) => ({
                                  ...prev,
                                  alarmTags: (prev.alarmTags || []).map((item) =>
                                    item.id === at.id ? { ...item, alarmLogId: e.target.value } : item
                                  ),
                                }))
                              }
                              className="w-full min-h-[34px] px-1.5 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1524]"
                            >
                              {alarmLogs.map((al) => (
                                <option key={al.id} value={al.id}>
                                  {al.name}
                                </option>
                              ))}
                            </select>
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
                              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:text-red-700 cursor-pointer"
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
          tab="comfort"
          lang={lang}
        />
        <BulkAddAlarmModal
          isOpen={isBulkAlarmModalOpen}
          onClose={() => setIsBulkAlarmModalOpen(false)}
          alarmLogs={alarmLogs}
          lang={lang}
          tab="comfort"
          onAdd={(params) => {
            setConfig((prev) => ({
              ...prev,
              alarmTags: [
                ...(prev.alarmTags || []),
                {
                  id: createId('cat'),
                  name: `${params.prefix} (${params.count}x)`,
                  alarmClass: params.alarmClass,
                  triggerType: params.triggerType,
                  eventsPerDay: params.eventsPerDay,
                  count: params.count,
                  alarmLogId: params.alarmLogId,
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
          tab="comfort"
          lang={lang}
        />
        <ConfirmModal
          isOpen={confirmState.open}
          onClose={() => setConfirmState((s) => ({ ...s, open: false }))}
          title={
            confirmState.kind === 'clear_tags'
              ? lang === 'ru'
                ? 'Очистить все теги Comfort?'
                : 'Clear all Comfort tags?'
              : lang === 'ru'
                ? 'Очистить список тревог?'
                : 'Clear alarm list?'
          }
          message={
            lang === 'ru'
              ? 'Список будет очищен. Действие можно вернуть через Ctrl+Z.'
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

ComfortTab.displayName = 'ComfortTab';
