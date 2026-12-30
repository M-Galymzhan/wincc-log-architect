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
import type { ProjectContextValue } from '../../hooks/useProjectStore';
import {
  estimateComfortTagRowMetrics,
  formatCapacity,
  formatCompactSize,
  formatRate,
} from '../../lib/calculator/sizingHelpers';
import { TrafficGauge } from '../TrafficGauge';
import { NetworkBandwidthCard } from '../NetworkBandwidthCard';
import { BulkAddModal } from '../BulkAddModal';
import { BulkAddAlarmModal } from '../BulkAddAlarmModal';
import { ConfirmModal } from '../ConfirmModal';
import { SizingPlanModal, type PlanInput } from '../SizingPlanModal';
import { planComfort, type SizingPlan } from '../../lib/calculator/sizingPlan';
import { ImportTagsModal } from '../ImportTagsModal';
import { ExportTiaDropdown } from '../ExportTiaDropdown';
import { NumericInput } from '../ui/NumericInput';
import { WorkbenchLayout } from '../workbench/WorkbenchLayout';
import { StorageMediumSection } from '../workbench/StorageMediumSection';
import { ComfortLogManager } from '../workbench/MultiLogManager';
import { ComfortLogSpecTable } from '../workbench/LogSpecificationTable';
import { TagDataTable, TagDataTableColumn } from '../workbench/TagDataTable';
import { TAG_ROW_HEIGHT, TagIdentityCell } from '../workbench/TagIdentityCell';
import { AlarmSignalsTable } from '../workbench/AlarmSignalsTable';
import { KpiMetricCard, KpiStatGrid, Isa18StatusCard } from '../workbench/KpiRail';
import { WarningsPanel, statusFromIssues } from '../workbench/WarningsPanel';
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
import { convertToComfortTags, ParsedTagItem, resolveImportedLogs } from '../../lib/tagImporter';
import { buildBulkRows } from '../../lib/bulkTags';
import { DEFAULT_ONCHANGE_RATE } from '../../lib/calculator/loggingRates';
import { getComfortModelSpecs } from '../../lib/calculator/comfortEngine';
import { splitOverflowingLogs } from '../../lib/calculator/logSplitter';
import { getEffectiveNandClass } from '../../lib/calculator/flashEndurance';
import { formatRetention, resolveLogId } from '../../lib/calculator/common';
import { importToast } from '../ImportTagsModal';
import { StarterNotice } from '../workbench/StarterNotice';
import { createDefaultComfortTags, createDefaultComfortConfig } from '../../lib/projectDefaults';
import { isStarterList, withoutStarterAlarms } from '../../lib/starterExample';
import { Plus, Trash2, Layers, Bell, HardDrive, Split, Upload, Target } from 'lucide-react';

interface ComfortTabProps {
  tags: ComfortTag[];
  setTags: React.Dispatch<React.SetStateAction<ComfortTag[]>>;
  config: ComfortConfig;
  setConfig: React.Dispatch<React.SetStateAction<ComfortConfig>>;
  result: ComfortResult;
  lang: Language;
  onShowToast: (message: string, type?: ToastMessage['type']) => void;
  /** Changes the project in one undo step and offers to undo it in the toast. */
  onApply: ProjectContextValue['updateProject'];
}

const RETENTION_PRESETS = [
  { days: 7, labelRu: '7 дн', labelEn: '7 d' },
  { days: 30, labelRu: '30 дн', labelEn: '30 d' },
  { days: 90, labelRu: '90 дн', labelEn: '90 d' },
  { days: 180, labelRu: '180 дн', labelEn: '180 d' },
  { days: 365, labelRu: '1 год', labelEn: '1 yr' },
];

const COMFORT_MODEL_OPTIONS: { value: ComfortDeviceModel; label: string }[] = [
  { value: 'ktp400_comfort', label: 'KTP400 / KP400 Comfort' },
  { value: 'comfort_panel', label: 'TP/KP700-1200, TP1500 Outdoor' },
  { value: 'comfort_panel_15_22', label: 'TP/KP1500, TP1900, TP2200 Comfort' },
  { value: 'rt_advanced', label: 'WinCC RT Advanced (PC)' },
];

const DATA_TYPES: TagDataType[] = ['Real', 'LReal', 'DInt', 'Int', 'Bool', 'String'];

export const ComfortTab: React.FC<ComfortTabProps> = React.memo(
  ({ tags, setTags, config, setConfig, result, lang, onShowToast, onApply }) => {
    const t = translations[lang];
    const applyTags = useCallback(
      (
        updater: (prev: ComfortTag[]) => ComfortTag[],
        message: string,
        type?: ToastMessage['type']
      ) => onApply((p) => ({ ...p, comfortTags: updater(p.comfortTags) }), message, type),
      [onApply]
    );
    const applyConfig = useCallback(
      (
        updater: (prev: ComfortConfig) => ComfortConfig,
        message: string,
        type?: ToastMessage['type']
      ) => onApply((p) => ({ ...p, comfortConfig: updater(p.comfortConfig) }), message, type),
      [onApply]
    );
    const [activeCategory, setActiveCategory] = useState<'data' | 'alarm'>('data');
    const [modeFilter, setModeFilter] = useState<string>('all');
    const [logFilter, setLogFilter] = useState<string>('all');
    const [selectedKpiLogId, setSelectedKpiLogId] = useState<string>('all');
    const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
    const [isBulkAlarmModalOpen, setIsBulkAlarmModalOpen] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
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
                recordsPerLog: config.recordsPerLog || 2000,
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
                recordsPerLog: 1000,
                enabled: true,
              },
            ],
      [config.alarmLogs]
    );

    const alarmTags: ComfortAlarmTag[] = useMemo(() => config.alarmTags || [], [config.alarmTags]);
    const alarmTagSummaryByLog = useMemo(() => {
      const map: Record<string, { tagCount: number; eventsPerDay: number }> = {};
      alarmTags.forEach((at) => {
        const targetId = resolveLogId(at.alarmLogId, alarmLogs) ?? 'alarms_log';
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
    const specs = useMemo(
      () => getComfortModelSpecs(config.deviceModel, config.deviceType),
      [config.deviceModel, config.deviceType]
    );

    const handleModelChange = (model: ComfortDeviceModel) => {
      const nextIsPc = model === 'rt_advanced';
      const nextSpecs = getComfortModelSpecs(model, nextIsPc ? 'rt_advanced' : 'comfort_panel');
      const refit = <T extends { recordsPerLog: number }>(log: T): T =>
        log.recordsPerLog === specs.defaultRecordsPerSegment || log.recordsPerLog > nextSpecs.maxRecordsPerLog
          ? { ...log, recordsPerLog: nextSpecs.defaultRecordsPerSegment }
          : log;
      setConfig((prev) => {
        const nextGb = nextIsPc
          ? Math.max(prev.storageSizeGb || 256, 128)
          : prev.storageMedium === 'ssd_custom'
            ? 2
            : prev.storageSizeGb || 2;
        return refit({
          ...prev,
          deviceModel: model,
          deviceType: nextIsPc ? 'rt_advanced' : 'comfort_panel',
          dataLogs: (prev.dataLogs || dataLogs).map(refit),
          storageMedium: nextIsPc
            ? 'ssd_custom'
            : prev.storageMedium === 'ssd_custom'
              ? 'sd_2g'
              : prev.storageMedium || 'sd_2g',
          storageSizeGb: nextGb,
          storageMediumMb: nextGb * 1024,
          nandClass: undefined,
        });
      });
    };

    const handleSplitLogs = () => {
      const split = splitOverflowingLogs({
        tags,
        dataLogs,
        items: result.logItems,
        maxRecordsPerLog: specs.maxRecordsPerLog,
        maxLogs: specs.maxLogs,
        maxTotalSegments: specs.maxTotalSegments,
      });
      if (!split.ok) {
        const locale = lang === 'ru' ? 'ru-RU' : 'en-US';
        const cycle = split.minCycleSec.toLocaleString(locale);
        const needed = split.logsNeeded.toLocaleString(locale);
        onShowToast(
          split.reason === 'tag_too_fast'
            ? lang === 'ru'
              ? `Разделить нельзя: есть тег, который не помещается даже в отдельный журнал. Нужен цикл от ${cycle} с или меньший срок хранения.`
              : `Cannot split: one tag does not fit even into a log of its own. Use a cycle of at least ${cycle} s or a shorter retention.`
            : lang === 'ru'
              ? `Разделить нельзя: нужно не меньше ${needed} журналов, а устройство допускает ${specs.maxLogs} вместе с тревогами.`
              : `Cannot split: at least ${needed} logs are needed, the device allows ${specs.maxLogs} including alarm logs.`,
          'error'
        );
        return;
      }
      onApply(
        (project) => ({
          ...project,
          comfortTags: split.tags,
          comfortConfig: { ...project.comfortConfig, dataLogs: split.dataLogs },
        }),
        lang === 'ru'
          ? `Теги распределены, журналов данных теперь ${split.dataLogs.length}`
          : `Tags distributed over ${split.dataLogs.length} data logs`
      );
    };

    const buildPlan = useCallback(
      (input: PlanInput) =>
        planComfort(
          input.source === 'project'
            ? tags
            : [
                {
                  id: 'plan_tags',
                  name: 'Process_Value',
                  description: '',
                  mode: 'cyclic',
                  cycleSec: input.cycleSec,
                  count: input.count,
                  dataType: input.dataType,
                  dataLogId: dataLogs[0]?.id,
                },
              ],
          {
            ...config,
            // A single group starts from one log: empty logs would use up the allowed number
            dataLogs: input.source === 'project' ? dataLogs : dataLogs.slice(0, 1).map((log) => ({ ...log, enabled: true })),
            alarmLogs,
            retentionDays: input.retentionDays,
          },
          input.maxLogs
        ),
      [tags, config, dataLogs, alarmLogs]
    );
    const handleApplyPlan = (plan: SizingPlan<ComfortTag, ComfortConfig>, input: PlanInput) =>
      onApply(
        (project) => ({
          ...project,
          comfortTags:
            input.source === 'quick' ? plan.tags.map((tag) => ({ ...tag, id: createId('ct') })) : plan.tags,
          comfortConfig: plan.config,
        }),
        lang === 'ru'
          ? `Настройки на ${input.retentionDays} дн применены`
          : `Settings for ${input.retentionDays} d applied`
      );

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
      applyConfig((prev) => ({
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
      }), lang === 'ru'
          ? 'Журналы синхронизированы с глобальными параметрами'
          : 'Logs synced to global parameters',
        'info');
    };

    const handleUpdateTag = useCallback(
      (id: string, patch: Partial<ComfortTag>) => {
        setTags((prev) => prev.map((tag) => (tag.id === id ? { ...tag, ...patch } : tag)));
      },
      [setTags]
    );

    const handleDeleteTag = useCallback(
      (id: string) => {
        applyTags((prev) => prev.filter((tag) => tag.id !== id), lang === 'ru' ? 'Тег удалён' : 'Tag removed', 'info');
      },
      [applyTags, lang]
    );

    const handleAddTag = () => {
      applyTags((prev) => [
        ...prev,
        {
          id: createId('ct'),
          name: `Comfort_Tag_${prev.length + 1}`,
          description: '',
          mode: 'cyclic',
          cycleSec: 60,
          count: 1,
          dataType: 'Real',
          dataLogId: dataLogs[0]?.id,
        },
      ], lang === 'ru' ? 'Тег добавлен' : 'Tag added', 'success');
    };

    const handleAddSingleAlarm = () => {
      applyConfig((prev) => ({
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
      }), lang === 'ru' ? 'Сигнал тревоги добавлен' : 'Alarm signal added', 'success');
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
      const rows = buildBulkRows<ComfortTag>(params, ({ name, count }) => ({
        id: createId('ct'),
        name,
        description: '',
        mode: params.mode,
        cycleSec: safeCycle,
        entriesPerSec: params.mode === 'onchange' ? DEFAULT_ONCHANGE_RATE : undefined,
        count,
        dataType: params.dataType || 'Real',
        dataLogId: dataLogs[0]?.id,
      }));
      const added = rows.reduce((sum, row) => sum + row.count, 0);
      applyTags(
        (prev) => [...prev, ...rows],
        lang === 'ru' ? `Добавлено тегов: ${added}` : `Added ${added} tags`
      );
    };

    const isStarter = useMemo(
      () => isStarterList(tags, createDefaultComfortTags(lang)),
      [tags, lang]
    );
    const handleClearStarter = () =>
      onApply(
        (project) => ({
          ...project,
          comfortTags: [],
          comfortConfig: withoutStarterAlarms(project.comfortConfig, createDefaultComfortConfig()),
        }),
        lang === 'ru' ? 'Пример убран' : 'Example removed',
        'info'
      );

    const handleImportTags = (parsed: ParsedTagItem[], mode: 'append' | 'replace') => {
      const { logs, created, logIds } = resolveImportedLogs<ComfortDataLogConfig>(
        parsed,
        dataLogs,
        (name) => ({
          id: createId('cdl'),
          name,
          recordsPerLog: specs.defaultRecordsPerSegment,
          enabled: true,
        }),
        specs.maxLogs
      );
      const converted = convertToComfortTags(parsed).map((tag, index) => ({
        ...tag,
        dataLogId: logIds[index],
      }));
      onApply(
        (project) => ({
          ...project,
          comfortTags: mode === 'replace' ? converted : [...project.comfortTags, ...converted],
          comfortConfig: {
            ...(isStarter && mode === 'replace'
              ? withoutStarterAlarms(project.comfortConfig, createDefaultComfortConfig())
              : project.comfortConfig),
            ...(created.length > 0 ? { dataLogs: logs } : {}),
          },
        }),
        importToast(converted.length, created, lang)
      );
    };

    const filteredTags = useMemo(() => {
      return tags.filter((tag) => {
        if (modeFilter !== 'all' && tag.mode !== modeFilter) return false;
        if (logFilter !== 'all' && resolveLogId(tag.dataLogId, dataLogs) !== logFilter) return false;
        return true;
      });
    }, [tags, modeFilter, logFilter, dataLogs]);

    const columns: TagDataTableColumn<ComfortTag>[] = useMemo(
      () => [
        {
          key: 'identity',
          header: lang === 'ru' ? 'Имя и описание тега' : 'Tag name and description',
          widthClass: 'min-w-[180px]',
          render: (tag) => (
            <TagIdentityCell
              lang={lang}
              name={tag.name}
              description={tag.description}
              onChange={(patch) => handleUpdateTag(tag.id, patch)}
            />
          ),
        },
        {
          key: 'dataType',
          header: lang === 'ru' ? 'Тип' : 'Type',
          widthClass: 'w-24 min-w-[92px]',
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
          widthClass: 'w-32 min-w-[124px]',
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
          header: lang === 'ru' ? 'Цикл / Частота' : 'Cycle / Rate',
          widthClass: 'w-28 min-w-[108px]',
          render: (tag) =>
            tag.mode === 'cyclic' ? (
              <NumericInput
                compact
                ariaLabel={lang === 'ru' ? 'Цикл архивации в секундах' : 'Logging cycle in seconds'}
                value={tag.cycleSec}
                min={1}
                unit={lang === 'ru' ? 'с' : 's'}
                onChange={(val) => handleUpdateTag(tag.id, { cycleSec: val })}
              />
            ) : (
              <NumericInput
                compact
                ariaLabel={lang === 'ru' ? 'Изменений в секунду' : 'Changes per second'}
                value={tag.entriesPerSec ?? DEFAULT_ONCHANGE_RATE}
                min={0}
                unit={lang === 'ru' ? '/с' : '/s'}
                onChange={(val) => handleUpdateTag(tag.id, { entriesPerSec: val })}
              />
            ),
        },
        {
          key: 'count',
          header: lang === 'ru' ? 'Кол-во' : 'Qty',
          widthClass: 'w-20 min-w-[72px]',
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
          widthClass: 'w-32 min-w-[124px]',
          render: (tag) => (
            <select
              value={resolveLogId(tag.dataLogId, dataLogs) ?? ''}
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
          widthClass: 'w-28 whitespace-nowrap',
          align: 'right',
          render: (tag) => {
            const logObj = dataLogs.find((dl) => dl.id === resolveLogId(tag.dataLogId, dataLogs));
            const m = estimateComfortTagRowMetrics(
              tag,
              logObj?.format || config.format,
              logObj?.retentionDays ?? config.retentionDays
            );
            return (
              <div className="font-mono num-tabular text-right leading-tight">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {formatCompactSize(m.totalMb, lang)}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  {formatRate(m.ratePerSec)} {lang === 'ru' ? 'зап/с' : 'rec/s'}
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
              aria-label={lang === 'ru' ? `Удалить ${tag.name || tag.description}` : `Delete ${tag.name || tag.description}`}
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
    const primaryFootprint = formatCompactSize(result.totalStorageUsedMb, lang);
    const actualRetention = formatRetention(result.minActualRetentionDays, lang);
    const canSplitLogs = result.logItems.some(
      (l) => l.category === 'data' && l.enabled && l.retentionLimited
    );

    const activeLogItems = useMemo(
      () => result.logItems.filter((l) => l.enabled),
      [result.logItems]
    );
    const focusedLog = useMemo(
      () => (selectedKpiLogId === 'all' ? null : activeLogItems.find((l) => l.id === selectedKpiLogId) || null),
      [selectedKpiLogId, activeLogItems]
    );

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

    // Directly below the main figure: at the end of the panel a remark would be out of sight
    const issuesPanel = <WarningsPanel issues={result.issues} lang={lang} />;

    const kpiRail = (
      <>
        {activeLogItems.length > 1 && (
          <div className="workbench-panel p-2.5 flex items-center justify-between gap-2">
            <label
              htmlFor="comfort-kpi-focus"
              className="text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0"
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
                  {l.name} ({l.recommendedLogFiles})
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
              value={formatCompactSize(focusedLog.totalLogMb, lang)}
              sublabel={`${focusedLog.recommendedLogFiles} ${lang === 'ru' ? 'файл.' : 'files'} × ${formatCompactSize(focusedLog.fileSizeMb, lang)}`}
              status={focusedLog.exceededRecordsLimit || focusedLog.retentionLimited ? 'critical' : 'safe'}
              copyText={String(focusedLog.recommendedLogFiles)}
            />
            {issuesPanel}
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
                  value: `${formatCompactSize(focusedLog.fileSizeMb, lang)}`,
                },
                {
                  label: lang === 'ru' ? 'Факт. глубина' : 'Actual retention',
                  value: formatRetention(focusedLog.actualRetentionDays, lang),
                  tone: focusedLog.retentionLimited ? 'critical' : 'default',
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
              sublabel={`${result.storageOccupancyPct.toFixed(1)}% ${lang === 'ru' ? 'от' : 'of'} ${formatCapacity(storageGb, lang)} · ${formatPlural(result.totalTags, lang, ['тег', 'тега', 'тегов'], ['tag', 'tags'])}`}
              status={statusFromIssues(result.issues)}
              copyText={primaryFootprint}
            />
            {issuesPanel}

            {activeLogItems.length > 0 && (
              <div className="workbench-panel p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span>{lang === 'ru' ? 'Разбивка по журналам' : 'Per-Log Summary'}</span>
                  <span className="font-mono whitespace-nowrap text-slate-500 dark:text-slate-400">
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
                          {item.recommendedLogFiles}
                        </span>
                        <span className="text-slate-400">/</span>
                        <span className="font-semibold text-slate-900 dark:text-slate-100">
                          {formatCompactSize(item.totalLogMb, lang)}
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
                  value: formatCompactSize(result.fileSizeMb, lang),
                },
                {
                  label: lang === 'ru' ? 'Факт. глубина хранения' : 'Effective Retention',
                  value: actualRetention,
                  tone: result.retentionLimited ? 'critical' : 'default',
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
          warnThreshold={result.maxRateWarn}
          critThreshold={result.maxRateCrit}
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
      </>
    );

    return (
      <>
        <WorkbenchLayout
          lang={lang}
          kpiRail={kpiRail}
          mobileSummaryPrimaryLabel={lang === 'ru' ? 'Объем архива' : 'Archive Size'}
          mobileSummaryPrimaryValue={primaryFootprint}
          mobileSummarySecondaryLabel={lang === 'ru' ? 'Реально хранится' : 'Really kept'}
          mobileSummarySecondaryValue={actualRetention}
          warningCount={result.warnings.length}
        >
          {isStarter && (
            <StarterNotice
              lang={lang}
              tagCount={result.totalTags}
              onImport={() => setIsImportModalOpen(true)}
              onClear={handleClearStarter}
            />
          )}

          {/* 1. Hardware Model & Format Config */}
          <section className="workbench-panel p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'ru' ? 'Панель Comfort / RT Advanced и параметры файла' : 'Comfort Panel / RT Advanced & File Settings'}
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                <span className="text-xs font-mono text-slate-600 dark:text-slate-400">
                {lang === 'ru'
                  ? `Лимит журнала с сегментами: ${maxRecords.toLocaleString('ru-RU')} зап.`
                  : `Limit per log with segments: ${maxRecords.toLocaleString('en-US')} rec`}
              </span>
                <button
                  type="button"
                  onClick={() => setIsPlanModalOpen(true)}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#00646E]/40 dark:border-[#22C4D6]/40 bg-[#E6F4F5] dark:bg-[#00646E]/25 text-[#00646E] dark:text-[#22C4D6] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                >
                  <Target className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'ru' ? 'Подобрать под срок' : 'Find settings for a retention'}</span>
                </button>
              </div>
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
                  {COMFORT_MODEL_OPTIONS.map((model) => (
                    <option key={model.value} value={model.value}>
                      {model.label}
                    </option>
                  ))}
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
                  <option value="rdb">{lang === 'ru' ? 'RDB (двоичный, компактнее)' : 'RDB (binary, more compact)'}</option>
                  <option value="csv">{lang === 'ru' ? 'CSV (текст)' : 'CSV (text)'}</option>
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
                      className={`min-h-[26px] px-2 py-0.5 rounded text-xs font-mono num-tabular border cursor-pointer ${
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
                label={lang === 'ru' ? 'Записей в сегменте (Data records per log)' : 'Records per segment (Data records per log)'}
                helperText={
                  lang === 'ru'
                    ? `Записей × сегментов не больше ${maxRecords.toLocaleString('ru-RU')}`
                    : `Records × segments at most ${maxRecords.toLocaleString('en-US')}`
                }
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

            {canSplitLogs && (
              <div className="p-3 rounded-lg border border-red-300 dark:border-red-800/70 bg-red-50 dark:bg-red-950/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <p className="text-xs leading-relaxed text-red-900 dark:text-red-200">
                  {lang === 'ru'
                    ? `Вместо ${config.retentionDays} дн сохранится ${actualRetention}: журнал упирается в лимит записей. Можно распределить теги по нескольким журналам.`
                    : `Only ${actualRetention} will be kept instead of ${config.retentionDays} d: a log hits the record limit. The tags can be distributed over several logs.`}
                </p>
                <button
                  type="button"
                  onClick={handleSplitLogs}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-[#00646E] hover:bg-[#004F57] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <Split className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'ru' ? 'Разделить на журналы' : 'Split into logs'}</span>
                </button>
              </div>
            )}
          </section>

          {/* 2. Tags & Alarms Table */}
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
                        onShowToast(t.toastExportXlsx, 'success');
                      }}
                      onExportCsv={() => {
                        const csv = generateTiaPortalCsv('comfort', tags, dataLogs[0]?.name || 'Data_Log_1', dataLogs);
                        downloadFile(csv, 'TIA_Comfort_Logging_Tags.csv');
                        onShowToast(t.toastExportCsv, 'success');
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
                      hasPlcTags={false}
                      onExportXlsx={async (opts?: TiaXlsxExportOptions) => {
                        const bytes = await generateTiaPortalAlarmXlsx(alarmTags, alarmLogs, {
                          ...opts,
                          platform: 'comfort',
                        });
                        downloadXlsxFile(bytes, 'TIA_Comfort_Alarm_Tags.xlsx');
                        onShowToast(t.toastExportXlsx, 'success');
                      }}
                      onExportCsv={() => {
                        const csv = generateTiaPortalAlarmCsv(alarmTags, alarmLogs);
                        downloadFile(csv, 'TIA_Comfort_Alarm_Tags.csv');
                        onShowToast(t.toastExportCsv, 'success');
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
                rowHeight={TAG_ROW_HEIGHT}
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
                  applyTags((prev) => prev.filter((tag) => !idSet.has(tag.id)), lang === 'ru' ? `Удалено строк: ${ids.length}` : `Deleted ${ids.length} rows`,
                    'info');
                }}
              />
            ) : (
              <AlarmSignalsTable<ComfortAlarmTag>
                lang={lang}
                alarms={alarmTags}
                alarmLogs={alarmLogs}
                emptyMessage={lang === 'ru' ? 'Отдельные сигналы тревог не заданы.' : 'No individual alarms defined.'}
                onChange={(updater) =>
                  setConfig((prev) => ({ ...prev, alarmTags: updater(prev.alarmTags || []) }))
                }
                onDelete={(id) =>
                  applyConfig(
                    (prev) => ({
                      ...prev,
                      alarmTags: (prev.alarmTags || []).filter((item) => item.id !== id),
                    }),
                    lang === 'ru' ? 'Тревога удалена' : 'Alarm removed',
                    'info'
                  )
                }
              />
            )}
          </section>

          {/* 3. Per-Log TIA Specification Table */}
          <ComfortLogSpecTable
            lang={lang}
            logItems={result.logItems}
            totalStorageUsedMb={result.totalStorageUsedMb}
            storageOccupancyPct={result.storageOccupancyPct}
            totalSegmentsAcrossAllLogs={result.totalSegmentsAcrossAllLogs}
            maxAllowedTotalSegments={result.maxAllowedTotalSegments}
            onCopyToast={() => onShowToast(t.toastCopied, 'success')}
          />

          {/* 4. Storage Medium */}
          <StorageMediumSection
            lang={lang}
            platform="comfort"
            isPcRt={isPcRt}
            storageMedium={config.storageMedium || (isPcRt ? 'ssd_custom' : 'sd_2g')}
            storageSizeGb={storageGb}
            nandClass={getEffectiveNandClass(config.storageMedium, config.nandClass)}
            onChangeMedium={(medium, defaultSizeGb) =>
              setConfig((prev) => {
                const nextGb = defaultSizeGb ?? storageGb;
                return {
                  ...prev,
                  storageMedium: medium,
                  storageSizeGb: nextGb,
                  storageMediumMb: Math.round(nextGb * 1024),
                  nandClass: undefined,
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

          {/* 5. Multi-Log Manager */}
          <ComfortLogManager
            lang={lang}
            dataLogs={dataLogs}
            alarmLogs={alarmLogs}
            calculatedLogs={result.logItems}
            alarmTagSummaryByLog={alarmTagSummaryByLog}
            defaultRetentionDays={config.retentionDays}
            defaultRecordsPerLog={config.recordsPerLog}
            defaultAlarmRecords={Math.floor(specs.defaultRecordsPerSegment / 2)}
            defaultMethod={config.logMethod}
            maxModelRecords={maxRecords}
            includeAudit={Boolean(config.includeAudit)}
            auditEntriesPerDay={config.auditEntriesPerDay ?? 50}
            onChangeDataLogs={(next) => setConfig((prev) => ({ ...prev, dataLogs: next }))}
            onChangeAlarmLogs={(next) => setConfig((prev) => ({ ...prev, alarmLogs: next }))}
            onChangeAudit={(include, entries) =>
              setConfig((prev) => ({ ...prev, includeAudit: include, auditEntriesPerDay: entries }))
            }
            onResetAllOverrides={handleResetOverrides}
          />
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
            applyConfig((prev) => ({
              ...prev,
              alarmTags: [
                ...(prev.alarmTags || []),
                {
                  id: createId('cat'),
                  name: params.prefix.replace(/_+$/, '') || params.prefix,
                  alarmClass: params.alarmClass,
                  triggerType: params.triggerType,
                  eventsPerDay: params.eventsPerDay,
                  count: params.count,
                  alarmLogId: params.alarmLogId,
                },
              ],
            }), lang === 'ru' ? `Добавлено тревог: ${params.count}` : `Added ${params.count} alarms`,
              'success');
          }}
        />
        {isPlanModalOpen && (
          <SizingPlanModal<ComfortTag, ComfortConfig>
            onClose={() => setIsPlanModalOpen(false)}
            lang={lang}
            projectTagCount={result.totalTags}
            retentionDays={config.retentionDays}
            storageSizeGb={storageGb}
            minCycleSec={specs.minCycleSec}
            logCount={{
              initial: Math.min(specs.maxLogs, Math.max(10, result.logItems.filter((log) => log.enabled).length)),
              max: specs.maxLogs,
            }}
            buildPlan={buildPlan}
            describe={(plan) => [
              { label: lang === 'ru' ? 'Журналов данных' : 'Data logs', value: String(plan.dataLogCount) },
              {
                label: lang === 'ru' ? 'Записей в сегменте' : 'Records per segment',
                value: [...new Set((plan.config.dataLogs ?? []).map((log) => log.recordsPerLog))]
                  .map((records) => records.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US'))
                  .join(' / '),
              },
            ]}
            onApply={handleApplyPlan}
          />
        )}
        <ImportTagsModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          onImport={handleImportTags}
          replaceByDefault={isStarter}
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
              applyTags(() => [], lang === 'ru' ? 'Теги очищены' : 'Tags cleared', 'info');
            } else {
              applyConfig((prev) => ({ ...prev, alarmTags: [] }), lang === 'ru' ? 'Тревоги очищены' : 'Alarms cleared', 'info');
            }
          }}
        />
      </>
    );
  }
);

ComfortTab.displayName = 'ComfortTab';
