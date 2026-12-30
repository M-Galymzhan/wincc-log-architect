'use client';

import React, { useState, useMemo, useCallback } from 'react';
import {
  UnifiedTag,
  UnifiedConfig,
  UnifiedResult,
  UnifiedDeviceModel,
  UnifiedStorageBackend,
  UnifiedTiaVersion,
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
import type { ProjectContextValue } from '../../hooks/useProjectStore';
import { getUnifiedModelSpecs } from '../../lib/calculator/unifiedEngine';
import {
  estimateMaxRetentionDays,
  estimateUnifiedTagRowMetrics,
  formatCapacity,
  formatCompactSize,
  formatGb,
  formatRate,
  formatSegmentHuman,
  formatTiaDaysSpan,
  formatTiaTimeSpan,
  getStorageMountPath,
  rateUnit,
  recommendUnifiedSegmentHours,
} from '../../lib/calculator/sizingHelpers';
import { TrafficGauge } from '../TrafficGauge';
import { NetworkBandwidthCard } from '../NetworkBandwidthCard';
import { BulkAddModal } from '../BulkAddModal';
import { BulkAddAlarmModal } from '../BulkAddAlarmModal';
import { ConfirmModal } from '../ConfirmModal';
import { LogLimitModal } from '../LogLimitModal';
import { SizingPlanModal, type PlanInput } from '../SizingPlanModal';
import { planUnified, type SizingPlan } from '../../lib/calculator/sizingPlan';
import { ImportTagsModal } from '../ImportTagsModal';
import { ExportTiaDropdown } from '../ExportTiaDropdown';
import { OpennessScriptModal } from '../OpennessScriptModal';
import { TiaProjectModal } from '../TiaProjectModal';
import { worstCaseLogs } from '../../lib/calculator/worstCase';
import { NumericInput } from '../ui/NumericInput';
import { SegmentDurationInput } from '../ui/SegmentDurationInput';
import { WorkbenchLayout } from '../workbench/WorkbenchLayout';
import { StorageMediumSection } from '../workbench/StorageMediumSection';
import { UnifiedLogManager } from '../workbench/MultiLogManager';
import { UnifiedLogSpecTable } from '../workbench/LogSpecificationTable';
import { TagDataTable, TagDataTableColumn } from '../workbench/TagDataTable';
import { TAG_ROW_HEIGHT, TagIdentityCell } from '../workbench/TagIdentityCell';
import { AlarmSignalsTable } from '../workbench/AlarmSignalsTable';
import { KpiMetricCard, KpiStatGrid, Isa18StatusCard } from '../workbench/KpiRail';
import { WarningsPanel, statusFromIssues } from '../workbench/WarningsPanel';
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
  type TiaXlsxExportOptions,
} from '../../lib/tiaExporter';
import { convertToUnifiedTags, ParsedTagItem, resolveImportedLogs } from '../../lib/tagImporter';
import { buildBulkRows } from '../../lib/bulkTags';
import { DEFAULT_ONCHANGE_RATE } from '../../lib/calculator/loggingRates';
import { getEffectiveNandClass } from '../../lib/calculator/flashEndurance';
import {
  ASSUMED_ALARM_TEXT_CHARS,
  getSqlDatabaseLimitGb,
  unifiedAlarmEntryBytes,
} from '../../lib/calculator/siemensLimits';
import { resolveLogId } from '../../lib/calculator/common';
import { importToast } from '../ImportTagsModal';
import { StarterNotice } from '../workbench/StarterNotice';
import { createDefaultUnifiedTags, createDefaultUnifiedConfig } from '../../lib/projectDefaults';
import { isStarterList, withoutStarterAlarms } from '../../lib/starterExample';
import { Plus, Trash2, Layers, Bell, Cpu, Upload, Database, Wand2, Target, FileSearch } from 'lucide-react';

interface UnifiedTabProps {
  tags: UnifiedTag[];
  setTags: React.Dispatch<React.SetStateAction<UnifiedTag[]>>;
  config: UnifiedConfig;
  setConfig: React.Dispatch<React.SetStateAction<UnifiedConfig>>;
  result: UnifiedResult;
  lang: Language;
  onShowToast: (message: string, type?: ToastMessage['type']) => void;
  /** Changes the project in one undo step and offers to undo it in the toast. */
  onApply: ProjectContextValue['updateProject'];
}

const UNIFIED_MODELS: { value: UnifiedDeviceModel; group: 'basic' | 'comfort' | 'pc'; label: string }[] = [
  { value: 'ubp_mtp400', group: 'basic', label: 'Unified Basic MTP400 (USB)' },
  { value: 'ubp_mtp700', group: 'basic', label: 'Unified Basic MTP700 (USB)' },
  { value: 'ubp_mtp1000', group: 'basic', label: 'Unified Basic MTP1000 (USB)' },
  { value: 'ubp_mtp1200', group: 'basic', label: 'Unified Basic MTP1200 (USB)' },
  { value: 'ucp_mtp700', group: 'comfort', label: 'Unified Comfort MTP700' },
  { value: 'ucp_mtp1000', group: 'comfort', label: 'Unified Comfort MTP1000' },
  { value: 'ucp_mtp1200', group: 'comfort', label: 'Unified Comfort MTP1200' },
  { value: 'ucp_mtp1500', group: 'comfort', label: 'Unified Comfort MTP1500' },
  { value: 'ucp_mtp1900', group: 'comfort', label: 'Unified Comfort MTP1900' },
  { value: 'ucp_mtp2200', group: 'comfort', label: 'Unified Comfort MTP2200' },
  { value: 'pc_rt', group: 'pc', label: 'WinCC Unified PC Runtime (SQLite / MS SQL)' },
];

const RETENTION_PRESETS = [
  { days: 7, labelRu: '7 дн', labelEn: '7 d' },
  { days: 30, labelRu: '30 дн', labelEn: '30 d' },
  { days: 90, labelRu: '90 дн', labelEn: '90 d' },
  { days: 180, labelRu: '180 дн', labelEn: '180 d' },
  { days: 365, labelRu: '1 год', labelEn: '1 yr' },
  { days: 1825, labelRu: '5 лет', labelEn: '5 yrs' },
];

const DATA_TYPES: TagDataType[] = ['Real', 'LReal', 'DInt', 'Int', 'Bool', 'String'];

export const UnifiedTab: React.FC<UnifiedTabProps> = React.memo(
  ({ tags, setTags, config, setConfig, result, lang, onShowToast, onApply }) => {
    const t = translations[lang];
    const applyTags = useCallback(
      (
        updater: (prev: UnifiedTag[]) => UnifiedTag[],
        message: string,
        type?: ToastMessage['type']
      ) => onApply((p) => ({ ...p, unifiedTags: updater(p.unifiedTags) }), message, type),
      [onApply]
    );
    const applyConfig = useCallback(
      (
        updater: (prev: UnifiedConfig) => UnifiedConfig,
        message: string,
        type?: ToastMessage['type']
      ) => onApply((p) => ({ ...p, unifiedConfig: updater(p.unifiedConfig) }), message, type),
      [onApply]
    );
    const [activeCategory, setActiveCategory] = useState<'data' | 'alarm'>('data');
    const [modeFilter, setModeFilter] = useState<string>('all');
    const [typeFilter, setTypeFilter] = useState<string>('all');
    const [logFilter, setLogFilter] = useState<string>('all');
    const [selectedKpiLogId, setSelectedKpiLogId] = useState<string>('all');

    const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
    const [isBulkAlarmModalOpen, setIsBulkAlarmModalOpen] = useState(false);
    const [isImportModalOpen, setIsImportModalOpen] = useState(false);
    const [isScriptModalOpen, setIsScriptModalOpen] = useState(false);
    const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
    const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
    const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);
    const [confirmState, setConfirmState] = useState<{
      open: boolean;
      kind: 'clear_tags' | 'clear_alarms';
    }>({ open: false, kind: 'clear_tags' });

    const dataLogs: UnifiedDataLogConfig[] = useMemo(
      () =>
        config.dataLogs && config.dataLogs.length > 0
          ? config.dataLogs
          : [{ id: 'default_data_log', name: 'Trend_Logs', enabled: true }],
      [config.dataLogs]
    );

    const alarmLogs: UnifiedAlarmLogConfig[] = useMemo(
      () =>
        config.alarmLogs !== undefined
          ? config.alarmLogs
          : [{ id: 'alarms_log', name: 'Alarms_log', entriesPerDay: 50, enabled: true }],
      [config.alarmLogs]
    );

    const worst = useMemo(() => worstCaseLogs(tags, config), [tags, config]);

    const alarmTags: UnifiedAlarmTag[] = useMemo(() => config.alarmTags || [], [config.alarmTags]);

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

    const currentModel: UnifiedDeviceModel =
      config.deviceModel || (config.deviceType === 'pc_rt' ? 'pc_rt' : 'ucp_mtp1200');
    const currentBackend: UnifiedStorageBackend =
      currentModel === 'pc_rt' ? config.storageBackend || 'sqlite' : 'sqlite';
    const modelSpecs = useMemo(
      () => getUnifiedModelSpecs(currentModel, config.deviceType, currentBackend),
      [currentModel, config.deviceType, currentBackend]
    );
    const mountPath = getStorageMountPath(
      'unified',
      config.storageMedium,
      modelSpecs.isPcRt,
      currentBackend === 'mssql'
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
        nandClass: undefined,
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
        sqlEdition: prev.sqlEdition || 'express',
      }));
    };

    const handleAutoTuneSegment = () => {
      const maxDailyBytes = Math.max(0, ...result.logItems.map((l) => l.dailyRawBytes || 0));
      const optimal = recommendUnifiedSegmentHours(
        config.retentionDays,
        maxDailyBytes,
        config.headroomPct,
        currentBackend === 'mssql',
        getSqlDatabaseLimitGb(config.sqlEdition),
        Math.floor(modelSpecs.recommendedSegments / Math.max(1, activeLogItems.length))
      );
      applyConfig((prev) => ({
        ...prev,
        segmentHours: optimal,
        dataLogs: (prev.dataLogs || dataLogs).map((dl) => ({ ...dl, segmentHours: undefined })),
        alarmLogs: (prev.alarmLogs || alarmLogs).map((al) => ({ ...al, segmentHours: undefined })),
      }), lang === 'ru'
          ? `Подобран оптимальный сегмент: ${formatTiaTimeSpan(optimal)} (${optimal} ч)`
          : `Optimal segment applied: ${formatTiaTimeSpan(optimal)} (${optimal} h)`,
        'success');
    };

    const buildPlan = useCallback(
      (input: PlanInput) =>
        planUnified(
          input.source === 'project'
            ? tags
            : [
                {
                  id: 'plan_tags',
                  name: 'Process_Value',
                  description: '',
                  mode: 'cyclic',
                  cycleSec: input.cycleSec,
                  entriesPerSec: 1 / input.cycleSec,
                  count: input.count,
                  dataType: input.dataType,
                  dataLogId: dataLogs[0]?.id,
                },
              ],
          { ...config, dataLogs, alarmLogs, retentionDays: input.retentionDays }
        ),
      [tags, config, dataLogs, alarmLogs]
    );
    const handleApplyPlan = (plan: SizingPlan<UnifiedTag, UnifiedConfig>, input: PlanInput) =>
      onApply(
        (project) => ({
          ...project,
          unifiedTags:
            input.source === 'quick' ? plan.tags.map((tag) => ({ ...tag, id: createId('ut') })) : plan.tags,
          unifiedConfig: plan.config,
        }),
        lang === 'ru'
          ? `Настройки на ${input.retentionDays} дн применены`
          : `Settings for ${input.retentionDays} d applied`
      );

    const handleSaveLimits = (limits: Record<string, number>) =>
      applyConfig(
        (prev) => ({
          ...prev,
          dataLogs: (prev.dataLogs || dataLogs).map((log) => ({ ...log, tiaMaxLogMb: limits[log.id] })),
          alarmLogs: (prev.alarmLogs || alarmLogs).map((log) => ({ ...log, tiaMaxLogMb: limits[log.id] })),
          auditTiaMaxLogMb: limits.audit_trail,
        }),
        Object.keys(limits).length > 0
          ? lang === 'ru'
            ? 'Пределы журналов сохранены в проекте'
            : 'Log limits saved to the project'
          : lang === 'ru'
            ? 'Пределы журналов убраны'
            : 'Log limits removed'
      );

    const handleResetLogOverrides = () => {
      applyConfig((prev) => ({
        ...prev,
        dataLogs: (prev.dataLogs || dataLogs).map((dl) => ({
          ...dl,
          retentionDays: undefined,
          segmentHours: undefined,
        })),
        alarmLogs: (prev.alarmLogs || alarmLogs).map((al) => ({
          ...al,
          retentionDays: undefined,
          segmentHours: undefined,
        })),
      }), lang === 'ru'
          ? 'Все журналы синхронизированы с глобальными сроком и сегментом'
          : 'All logs synced to global retention and segment period',
        'info');
    };

    const handleAddTag = () => {
      applyTags(
        (prev) => [
          ...prev,
          {
            id: createId('ut'),
            name: `Sensor_${prev.length + 1}`,
            description: '',
            mode: 'cyclic',
            cycleSec: 1,
            entriesPerSec: 1,
            count: 1,
            dataType: 'Real',
            dataLogId: dataLogs[0]?.id,
          },
        ],
        lang === 'ru' ? 'Тег добавлен' : 'Tag added'
      );
    };

    const handleAddSingleAlarm = () => {
      const nextAlarm: UnifiedAlarmTag = {
        id: createId('uat'),
        name: `Alarm_Signal_${alarmTags.length + 1}`,
        alarmClass: 'Alarm',
        triggerType: 'digital',
        eventsPerDay: 2,
        count: 1,
        alarmLogId: alarmLogs[0]?.id || 'alarms_log',
      };
      applyConfig((prev) => ({ ...prev, alarmTags: [...(prev.alarmTags || []), nextAlarm] }), lang === 'ru' ? 'Сигнал тревоги добавлен' : 'Alarm signal added', 'success');
    };

    const handleBulkAdd = (params: {
      count: number;
      prefix: string;
      cycleSec: number;
      mode: 'cyclic' | 'onchange';
      dataType?: TagDataType;
      asGroup?: boolean;
    }) => {
      const rows = buildBulkRows<UnifiedTag>(params, ({ name, count }) => ({
        id: createId('ut'),
        name,
        description: '',
        mode: params.mode,
        cycleSec: params.cycleSec,
        entriesPerSec:
          params.mode === 'cyclic' ? 1 / Math.max(0.01, params.cycleSec) : DEFAULT_ONCHANGE_RATE,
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
      () => isStarterList(tags, createDefaultUnifiedTags(lang)),
      [tags, lang]
    );
    const handleClearStarter = () =>
      onApply(
        (project) => ({
          ...project,
          unifiedTags: [],
          unifiedConfig: withoutStarterAlarms(project.unifiedConfig, createDefaultUnifiedConfig()),
        }),
        lang === 'ru' ? 'Пример убран' : 'Example removed',
        'info'
      );

    const handleImportTags = (parsed: ParsedTagItem[], mode: 'append' | 'replace') => {
      const { logs, created, logIds } = resolveImportedLogs<UnifiedDataLogConfig>(
        parsed,
        dataLogs,
        (name) => ({ id: createId('dl'), name, enabled: true }),
        modelSpecs.maxLogs
      );
      const converted = convertToUnifiedTags(parsed).map((tag, index) => ({
        ...tag,
        dataLogId: logIds[index],
      }));
      onApply(
        (project) => ({
          ...project,
          unifiedTags: mode === 'replace' ? converted : [...project.unifiedTags, ...converted],
          unifiedConfig: {
            ...(isStarter && mode === 'replace'
              ? withoutStarterAlarms(project.unifiedConfig, createDefaultUnifiedConfig())
              : project.unifiedConfig),
            ...(created.length > 0 ? { dataLogs: logs } : {}),
          },
        }),
        importToast(converted.length, created, lang)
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
        applyTags((prev) => prev.filter((tag) => tag.id !== id), lang === 'ru' ? 'Тег удалён' : 'Tag removed', 'info');
      },
      [applyTags, lang]
    );

    const filteredTags = useMemo(() => {
      return tags.filter((tag) => {
        if (modeFilter !== 'all' && tag.mode !== modeFilter) return false;
        if (typeFilter !== 'all' && tag.dataType !== typeFilter) return false;
        if (logFilter !== 'all' && resolveLogId(tag.dataLogId, dataLogs) !== logFilter) return false;
        return true;
      });
    }, [tags, modeFilter, typeFilter, logFilter, dataLogs]);

    const handleExportDataXlsx = async (opts?: TiaXlsxExportOptions) => {
      const bytes = await generateTiaPortalXlsx(
        'unified',
        tags,
        dataLogs[0]?.name || 'Trend_Logs',
        dataLogs,
        { ...opts, gmpRelevant: config.includeAudit }
      );
      downloadXlsxFile(bytes, 'TIA_Unified_Logging_Tags.xlsx');
      onShowToast(t.toastExportXlsx, 'success');
    };

    const handleExportDataCsv = () => {
      const csv = generateTiaPortalCsv('unified', tags, dataLogs[0]?.name || 'Trend_Logs', dataLogs);
      downloadFile(csv, 'TIA_Unified_Logging_Tags.csv');
      onShowToast(t.toastExportCsv, 'success');
    };

    const handleExportAlarmXlsx = async (opts?: TiaXlsxExportOptions) => {
      const bytes = await generateTiaPortalAlarmXlsx(alarmTags, alarmLogs, {
        ...opts,
        platform: 'unified',
      });
      downloadXlsxFile(bytes, 'TIA_Unified_Alarm_Tags.xlsx');
      onShowToast(t.toastExportXlsx, 'success');
    };

    const handleExportAlarmCsv = () => {
      const csv = generateTiaPortalAlarmCsv(alarmTags, alarmLogs);
      downloadFile(csv, 'TIA_Unified_Alarm_Tags.csv');
      onShowToast(t.toastExportCsv, 'success');
    };

    const columns: TagDataTableColumn<UnifiedTag>[] = useMemo(
      () => [
        {
          key: 'identity',
          header: lang === 'ru' ? 'Имя и описание тега' : 'Tag name and description',
          widthClass: 'min-w-[188px]',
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
          widthClass: 'w-32 min-w-[124px]',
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
          header: lang === 'ru' ? 'Цикл / Частота' : 'Cycle / Rate',
          widthClass: 'w-28 min-w-[108px]',
          render: (tag) =>
            tag.mode === 'cyclic' ? (
              <NumericInput
                compact
                ariaLabel={lang === 'ru' ? 'Цикл опроса в секундах' : 'Cycle in seconds'}
                value={tag.cycleSec}
                min={0.01}
                unit={lang === 'ru' ? 'с' : 's'}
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
            const rowRetDays = logObj?.retentionDays ?? config.retentionDays;
            const m = estimateUnifiedTagRowMetrics(
              tag,
              config.perEntryBytes,
              rowRetDays,
              config.headroomPct
            );
            return (
              <div className="font-mono num-tabular text-right leading-tight">
                <div className="font-semibold text-slate-900 dark:text-slate-100">
                  {formatCompactSize(m.totalMb, lang)}
                </div>
                <div className="text-xs text-slate-600 dark:text-slate-400">
                  {formatRate(m.ratePerSec)} {lang === 'ru' ? 'зап/с' : 'rec/s'}
                </div>
                {m.hasSmoothing && (
                  <div
                    className="text-xs text-emerald-700 dark:text-emerald-400"
                    title={
                      lang === 'ru'
                        ? 'Оценка: доля записей после сглаживания и пределов зависит от шума сигнала'
                        : 'Estimate: the share left after smoothing and limits depends on signal noise'
                    }
                  >
                    {lang === 'ru' ? 'сглаж.' : 'smooth.'} -{m.smoothingSavedPct}%
                  </div>
                )}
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
              className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center rounded-md text-slate-600 dark:text-slate-300 hover:text-red-700 dark:hover:text-red-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          ),
        },
      ],
      [
        lang,
        t.modeCyclic,
        t.modeOnChange,
        dataLogs,
        config.perEntryBytes,
        config.retentionDays,
        config.headroomPct,
        handleUpdateTag,
        handleDeleteTag,
      ]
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

    const activeLogItems = useMemo(
      () => result.logItems.filter((l) => l.enabled),
      [result.logItems]
    );
    const focusedLog = useMemo(
      () => (selectedKpiLogId === 'all' ? null : activeLogItems.find((l) => l.id === selectedKpiLogId) || null),
      [selectedKpiLogId, activeLogItems]
    );

    const primaryFootprint = formatCompactSize(result.totalStorageUsedMb, lang);

    const maxFitDays = useMemo(() => {
      // Logs with their own retention do not follow the global setting
      const ownRetention = new Set(
        [...dataLogs, ...alarmLogs].filter((l) => l.retentionDays !== undefined).map((l) => l.id)
      );
      const sumGb = (own: boolean) =>
        activeLogItems
          .filter((l) => ownRetention.has(l.id) === own)
          .reduce((sum, l) => sum + l.totalLogGb, 0);
      const ldfFactor =
        result.totalStorageUsedGb > 0 ? result.totalStorageUsedGb / (sumGb(true) + sumGb(false) || 1) : 1;
      return estimateMaxRetentionDays(
        config.storageSizeGb || 32,
        sumGb(false) * ldfFactor,
        config.retentionDays,
        0.85,
        sumGb(true) * ldfFactor
      );
    }, [dataLogs, alarmLogs, activeLogItems, config.storageSizeGb, config.retentionDays, result.totalStorageUsedGb]);

    const maxSegMdfGb = useMemo(
      () => Math.max(0, ...result.logItems.map((l) => l.segmentMdfGb || 0)),
      [result.logItems]
    );
    const flashValueText = !result.flashLifeApplicable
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
        {/* Per-log focus selector in KPI rail */}
        {activeLogItems.length > 1 && (
          <div className="workbench-panel p-2.5 flex items-center justify-between gap-2">
            <label
              htmlFor="unified-kpi-focus"
              className="text-xs font-semibold text-slate-700 dark:text-slate-300 shrink-0"
            >
              {lang === 'ru' ? 'Фокус KPI:' : 'KPI focus:'}
            </label>
            <select
              id="unified-kpi-focus"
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
                  {l.name} ({formatCompactSize(l.sqliteSegmentMb, lang)}/seg)
                </option>
              ))}
            </select>
          </div>
        )}

        {focusedLog ? (
          <>
            <KpiMetricCard
              lang={lang}
              label={`${focusedLog.name} (${lang === 'ru' ? 'Max log size' : 'Max log size'})`}
              value={formatCompactSize(focusedLog.totalLogMb, lang)}
              sublabel={`${Math.round(focusedLog.totalLogMb).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US')} ${lang === 'ru' ? 'МБ' : 'MB'} (${focusedLog.storageOccupancyPct.toFixed(1)}% ${lang === 'ru' ? 'карты' : 'of medium'})`}
              status={focusedLog.expressSegmentExceeded || focusedLog.logLimitExceeded ? 'critical' : 'safe'}
              copyText={String(Math.ceil(focusedLog.totalLogMb))}
            />
            {issuesPanel}
            <KpiStatGrid
              items={[
                {
                  label: 'Max segment',
                  value: formatCompactSize(focusedLog.sqliteSegmentMb, lang),
                  tone: 'accent',
                },
                {
                  label: lang === 'ru' ? 'Сегментов' : 'Segments',
                  value: String(focusedLog.totalSegments),
                  tone: currentBackend === 'sqlite' && focusedLog.totalSegments < 3 ? 'warning' : 'default',
                },
                {
                  label: 'Segment period (TIA)',
                  value: formatTiaTimeSpan(focusedLog.segmentHours),
                },
                {
                  label: 'Log period (TIA)',
                  value: formatTiaDaysSpan(focusedLog.retentionDays),
                },
              ]}
            />
          </>
        ) : (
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
              sublabel={`${result.storageOccupancyPct.toFixed(1)}% ${lang === 'ru' ? 'от' : 'of'} ${formatCapacity(config.storageSizeGb, lang)} · ${formatPlural(result.totalTags, lang, ['тег', 'тега', 'тегов'], ['tag', 'tags'])}${
                maxFitDays
                  ? lang === 'ru'
                    ? ` · макс. ~${maxFitDays} дн.`
                    : ` · fits ~${maxFitDays} d`
                  : ''
              }`}
              status={statusFromIssues(result.issues)}
              copyText={primaryFootprint}
            />
            {issuesPanel}

            {/* Compact per-log breakdown inside the right KPI rail */}
            {activeLogItems.length > 0 && (
              <div className="workbench-panel p-3 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span>{lang === 'ru' ? 'Разбивка по журналам (клик для фокуса)' : 'Per-Log Summary (click to focus)'}</span>
                  <span className="font-mono whitespace-nowrap text-slate-500 dark:text-slate-400">
                    {lang === 'ru' ? 'Сегм. / Всего' : 'Seg / Total'}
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
                          {formatCompactSize(item.sqliteSegmentMb, lang)}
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
                  label: lang === 'ru' ? 'Самый большой сегмент' : 'Largest segment',
                  value: formatCompactSize(result.sqliteSegmentMb, lang),
                  tone: 'accent',
                },
                {
                  label:
                    lang === 'ru'
                      ? `Сегментов во всех (реком. до ${modelSpecs.recommendedSegments})`
                      : `Segments in all logs (up to ${modelSpecs.recommendedSegments} advised)`,
                  value: result.totalSegmentsAllLogs.toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US'),
                  tone:
                    result.totalSegmentsAllLogs > modelSpecs.maxSegments
                      ? 'critical'
                      : result.totalSegmentsAllLogs > modelSpecs.recommendedSegments || !result.rule3SegmentsValid
                        ? 'warning'
                        : 'default',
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
                  value: currentBackend === 'mssql' ? formatGb(result.sqlLdfGb, lang) : flashValueText,
                  tone:
                    currentBackend !== 'mssql' &&
                    result.flashLifeApplicable &&
                    result.estimatedFlashLifeYears < 3
                      ? 'critical'
                      : 'default',
                },
              ]}
            />
          </>
        )}

        <TrafficGauge
          rate={result.totalEntriesPerSec}
          warnThreshold={result.maxRateWarn}
          critThreshold={result.maxRateCrit}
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
                limitGb={getSqlDatabaseLimitGb(config.sqlEdition)}
                totalAttachedSegments={result.totalSegmentsAllLogs}
                maxAttachedSegments={modelSpecs.recommendedSegments}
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
          mobileSummarySecondaryValue={`${formatRate(result.totalEntriesPerSec)} ${rateUnit(lang)}`}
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

          {/* 1. Hardware Model & Database Configuration */}
          <section className="workbench-panel p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <Cpu className="w-4 h-4 text-[#00646E] dark:text-[#22C4D6]" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  {lang === 'ru' ? 'Платформа WinCC Unified и параметры сегментов' : 'WinCC Unified Platform & Segment Parameters'}
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setIsProjectModalOpen(true)}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#00646E]/40 dark:border-[#22C4D6]/40 bg-[#E6F4F5] dark:bg-[#00646E]/25 text-[#00646E] dark:text-[#22C4D6] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                >
                  <FileSearch className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'ru' ? 'Проверить проект TIA' : 'Check a TIA project'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPlanModalOpen(true)}
                  className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#00646E]/40 dark:border-[#22C4D6]/40 bg-[#E6F4F5] dark:bg-[#00646E]/25 text-[#00646E] dark:text-[#22C4D6] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                >
                  <Target className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{lang === 'ru' ? 'Подобрать под срок' : 'Find settings for a retention'}</span>
                </button>
                <button
                type="button"
                onClick={handleAutoTuneSegment}
                className="min-h-[32px] px-2.5 py-1 rounded-lg border border-[#00646E]/40 dark:border-[#22C4D6]/40 bg-[#E6F4F5] dark:bg-[#00646E]/25 text-[#00646E] dark:text-[#22C4D6] text-xs font-semibold inline-flex items-center gap-1.5 hover:opacity-90 cursor-pointer"
                title={
                  lang === 'ru'
                    ? 'Автоматически подобрать длину сегмента под рекомендации Siemens: от 3 сегментов в журнале, до 1000 во всех (MS SQL до 3000)'
                    : 'Auto-select optimal segment period within Siemens recommendations: at least 3 segments per log, up to 1000 in all logs (MS SQL 3000)'
                }
              >
                <Wand2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{lang === 'ru' ? 'Автоподбор сегмента' : 'Auto-tune segment'}</span>
              </button>
              </div>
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
                  value={config.sqlEdition || 'express'}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, sqlEdition: e.target.value as SqlServerEdition }))
                  }
                  className="min-h-[38px] px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
                >
                  <option value="standard_enterprise">SQL Server Standard / Enterprise</option>
                  <option value="express">
                    {lang === 'ru' ? 'Express до 2022 (10 ГБ на базу)' : 'Express up to 2022 (10 GB per database)'}
                  </option>
                  <option value="express_2025">
                    {lang === 'ru' ? 'SQL Server 2025 Express (50 ГБ на базу)' : 'SQL Server 2025 Express (50 GB per database)'}
                  </option>
                </select>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <NumericInput
                  id="unified-retention-days"
                  label={lang === 'ru' ? 'Глубина архива (Log time period)' : 'Retention period (Log time period)'}
                  value={config.retentionDays}
                  min={1}
                  integer
                  unit={lang === 'ru' ? 'дн' : 'd'}
                  helperText={`TIA: ${formatTiaDaysSpan(config.retentionDays)}`}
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

              <SegmentDurationInput
                id="unified-segment-duration"
                label={lang === 'ru' ? 'Длина 1 сегмента (Segment time period)' : 'Segment period (Segment time period)'}
                hours={config.segmentHours}
                onChangeHours={(nextHours) => setConfig((prev) => ({ ...prev, segmentHours: nextHours }))}
                lang={lang}
                showPresets
                showTiaFormat
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="flex flex-col gap-1">
                <label
                  htmlFor="unified-tia-version"
                  className="text-xs font-medium text-slate-700 dark:text-slate-300"
                >
                  {lang === 'ru' ? 'Версия TIA Portal' : 'TIA Portal version'}
                </label>
                <select
                  id="unified-tia-version"
                  value={config.tiaVersion || 'v18_or_newer'}
                  onChange={(e) =>
                    setConfig((prev) => ({ ...prev, tiaVersion: e.target.value as UnifiedTiaVersion }))
                  }
                  className="w-full min-h-[40px] px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1524] text-slate-900 dark:text-slate-100"
                >
                  <option value="v18_or_newer">{lang === 'ru' ? 'V18 и новее' : 'V18 and newer'}</option>
                  <option value="v17_or_older">
                    {lang === 'ru' ? 'V17 и старше (500 000 зап. на журнал)' : 'V17 and older (500,000 rec. per log)'}
                  </option>
                </select>
              </div>
              <NumericInput
                label={lang === 'ru' ? 'Байт на запись (32 бита)' : 'Bytes per entry (32-bit)'}
                value={config.perEntryBytes}
                min={16}
                integer
                unit={lang === 'ru' ? 'Б' : 'B'}
                helperText={
                  lang === 'ru' ? 'Siemens: около 80 Б, текст 586 Б' : 'Siemens: about 80 B, text 586 B'
                }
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

          {/* 2. Tags & Alarms Table Workbench */}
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
                      onOpenScript={() => setIsScriptModalOpen(true)}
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
                      onExportXlsx={handleExportAlarmXlsx}
                      onExportCsv={handleExportAlarmCsv}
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
                  applyTags((prev) => prev.filter((tag) => !idSet.has(tag.id)), lang === 'ru' ? `Удалено строк: ${ids.length}` : `Deleted ${ids.length} rows`,
                    'info');
                }}
              />
            ) : (
              <AlarmSignalsTable<UnifiedAlarmTag>
                lang={lang}
                alarms={alarmTags}
                alarmLogs={alarmLogs}
                emptyMessage={
                  lang === 'ru'
                    ? 'Отдельные сигналы не заданы. Объём тревог считается по базовым значениям журналов.'
                    : 'No individual alarms defined. The volume uses the base daily rate of each log.'
                }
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

          {/* 3. Per-Log TIA Portal Specification Table */}
          <UnifiedLogSpecTable
            lang={lang}
            logItems={result.logItems}
            storageBackend={currentBackend}
            totalSegments={result.totalSegmentsAllLogs}
            recommendedSegments={modelSpecs.recommendedSegments}
            sqlLdfGb={result.sqlLdfGb}
            totalStorageUsedMb={result.totalStorageUsedMb}
            storageOccupancyPct={result.storageOccupancyPct}
            mountPath={mountPath}
            worst={worst}
            onCopyToast={() => onShowToast(t.toastCopied, 'success')}
          />

          {/* 4. Storage Medium */}
          <StorageMediumSection
            lang={lang}
            platform="unified"
            isPcRt={modelSpecs.isPcRt}
            isBasicPanel={modelSpecs.isBasic}
            isMssql={currentBackend === 'mssql'}
            storageMedium={config.storageMedium}
            storageSizeGb={config.storageSizeGb}
            nandClass={getEffectiveNandClass(config.storageMedium, config.nandClass)}
            onChangeMedium={(medium, defaultSizeGb) =>
              setConfig((prev) => ({
                ...prev,
                storageMedium: medium,
                storageSizeGb: defaultSizeGb ?? prev.storageSizeGb,
                nandClass: undefined,
              }))
            }
            onChangeSizeGb={(gb) => setConfig((prev) => ({ ...prev, storageSizeGb: gb }))}
            onChangeNandClass={(nand) => setConfig((prev) => ({ ...prev, nandClass: nand }))}
            onCheckLimits={() => setIsLimitModalOpen(true)}
          />

          {/* 5. Multi-Log Manager */}
          <UnifiedLogManager
            lang={lang}
            dataLogs={dataLogs}
            alarmLogs={alarmLogs}
            calculatedLogs={result.logItems}
            alarmTagSummaryByLog={alarmTagSummaryByLog}
            defaultRetentionDays={config.retentionDays}
            defaultSegmentHours={config.segmentHours}
            includeAudit={config.includeAudit}
            auditEntriesPerDay={config.auditEntriesPerDay}
            onChangeDataLogs={(next) => setConfig((prev) => ({ ...prev, dataLogs: next }))}
            onChangeAlarmLogs={(next) => setConfig((prev) => ({ ...prev, alarmLogs: next }))}
            onChangeAudit={(include, entries) =>
              setConfig((prev) => ({ ...prev, includeAudit: include, auditEntriesPerDay: entries }))
            }
            alarmText={{
              chars: config.alarmTextChars ?? ASSUMED_ALARM_TEXT_CHARS,
              languages: config.alarmLanguages ?? 1,
              cyrillic: Boolean(config.alarmCyrillic),
            }}
            alarmEntryBytes={unifiedAlarmEntryBytes(currentBackend, {
              chars: config.alarmTextChars,
              languages: config.alarmLanguages,
              cyrillic: config.alarmCyrillic,
            })}
            isMssql={currentBackend === 'mssql'}
            onChangeAlarmText={(text) =>
              setConfig((prev) => ({
                ...prev,
                alarmTextChars: text.chars,
                alarmLanguages: text.languages,
                alarmCyrillic: text.cyrillic || undefined,
              }))
            }
            onResetAllOverrides={handleResetLogOverrides}
          />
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
              name: params.prefix.replace(/_+$/, '') || params.prefix,
              alarmClass: params.alarmClass,
              triggerType: params.triggerType,
              eventsPerDay: params.eventsPerDay,
              count: params.count,
              alarmLogId: params.alarmLogId,
            };
            applyConfig((prev) => ({ ...prev, alarmTags: [...(prev.alarmTags || []), nextTag] }), lang === 'ru' ? `Добавлено тревог: ${params.count}` : `Added ${params.count} alarms`,
              'success');
          }}
        />

        <ImportTagsModal
          isOpen={isImportModalOpen}
          onClose={() => setIsImportModalOpen(false)}
          onImport={handleImportTags}
          replaceByDefault={isStarter}
          tab="unified"
          lang={lang}
        />

        {isPlanModalOpen && (
          <SizingPlanModal<UnifiedTag, UnifiedConfig>
            onClose={() => setIsPlanModalOpen(false)}
            lang={lang}
            projectTagCount={result.totalTags}
            retentionDays={config.retentionDays}
            storageSizeGb={config.storageSizeGb}
            minCycleSec={modelSpecs.minCycleSec}
            buildPlan={buildPlan}
            describe={(plan) => [
              {
                label: lang === 'ru' ? 'Длина сегмента' : 'Segment period',
                value: formatSegmentHuman(plan.config.segmentHours, lang),
              },
              { label: lang === 'ru' ? 'Журналов данных' : 'Data logs', value: String(plan.dataLogCount) },
            ]}
            onApply={handleApplyPlan}
          />
        )}

        {isProjectModalOpen && (
          <TiaProjectModal
            onClose={() => setIsProjectModalOpen(false)}
            config={config}
            lang={lang}
            onApply={(nextTags, nextConfig) =>
              onApply(
                (project) => ({ ...project, unifiedTags: nextTags, unifiedConfig: nextConfig }),
                lang === 'ru'
                  ? `Проект TIA открыт, тегов архивации: ${nextTags.length}`
                  : `TIA project opened, logging tags: ${nextTags.length}`
              )
            }
          />
        )}

        {isLimitModalOpen && (
          <LogLimitModal
            onClose={() => setIsLimitModalOpen(false)}
            logItems={result.logItems}
            storageSizeGb={config.storageSizeGb}
            worst={worst}
            lang={lang}
            onSave={handleSaveLimits}
          />
        )}

        {isScriptModalOpen && (
          <OpennessScriptModal
            isOpen
            onClose={() => setIsScriptModalOpen(false)}
            tags={tags}
            config={config}
            logItems={result.logItems}
            lang={lang}
            onDownloaded={() =>
              onShowToast(lang === 'ru' ? 'Скрипт для TIA Portal скачан' : 'TIA Portal script downloaded', 'success')
            }
          />
        )}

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
              applyTags(() => [], lang === 'ru' ? 'Список тегов очищен' : 'Tag list cleared', 'info');
            } else {
              applyConfig((prev) => ({ ...prev, alarmTags: [] }), lang === 'ru' ? 'Список тревог очищен' : 'Alarm list cleared', 'info');
            }
          }}
        />
      </>
    );
  }
);

UnifiedTab.displayName = 'UnifiedTab';
