import {
  ComfortTag,
  ComfortConfig,
  ComfortResult,
  ComfortDeviceModel,
  ComfortLogFormat,
  Language,
  CalculatedComfortLogItem,
  ComfortAlarmLogConfig,
  TagDataType,
} from '../types';
import { calculateComfortNetwork } from './networkEngine';
import { estimateFlashLife } from './flashEndurance';
import { formatRetention, groupByLog, safeCount, safeFinite } from './common';
import { comfortLoggingRate, tagCount } from './loggingRates';
import { assessIsa18 } from './isa18';
import { IssueCollector } from './warnings';
import { getStorageMountPath } from './storagePaths';

const MB = 1024 * 1024;

export interface ComfortModelSpecs {
  model: ComfortDeviceModel;
  isPcRt: boolean;
  /** Entries per log INCLUDING all log segments (Siemens performance features). */
  maxRecordsPerLog: number;
  maxLogs: number;
  maxTotalSegments: number;
  maxTagsPerLog: number;
  /** Sensible "Data records per log" that leaves ten segments inside the limit. */
  defaultRecordsPerSegment: number;
  minCycleSec: number;
  maxStorageGb: number;
  maxRateWarn: number;
  maxRateCrit: number;
  labelRu: string;
  labelEn: string;
}

const PANEL_BASE = {
  isPcRt: false,
  maxTotalSegments: 400,
  minCycleSec: 1,
  maxStorageGb: 32,
  maxRateWarn: 15,
  maxRateCrit: 50,
} as const;

const COMFORT_MODELS: Record<ComfortDeviceModel, ComfortModelSpecs> = {
  ktp400_comfort: {
    ...PANEL_BASE,
    model: 'ktp400_comfort',
    maxRecordsPerLog: 10_000,
    maxLogs: 10,
    maxTagsPerLog: 100,
    defaultRecordsPerSegment: 1_000,
    labelRu: 'SIMATIC KTP400 Comfort',
    labelEn: 'SIMATIC KTP400 Comfort',
  },
  comfort_panel: {
    ...PANEL_BASE,
    model: 'comfort_panel',
    maxRecordsPerLog: 20_000,
    maxLogs: 50,
    maxTagsPerLog: 2_048,
    defaultRecordsPerSegment: 2_000,
    labelRu: 'SIMATIC Comfort Panel 7-12" (TP/KP700-1200), TP1500 Outdoor',
    labelEn: 'SIMATIC Comfort Panel 7-12" (TP/KP700-1200), TP1500 Outdoor',
  },
  comfort_panel_15_22: {
    ...PANEL_BASE,
    model: 'comfort_panel_15_22',
    maxRecordsPerLog: 50_000,
    maxLogs: 50,
    maxTagsPerLog: 2_048,
    defaultRecordsPerSegment: 5_000,
    labelRu: 'SIMATIC Comfort Panel 15-22" (TP/KP1500-2200)',
    labelEn: 'SIMATIC Comfort Panel 15-22" (TP/KP1500-2200)',
  },
  rt_advanced: {
    model: 'rt_advanced',
    isPcRt: true,
    maxRecordsPerLog: 500_000,
    maxLogs: 100,
    maxTotalSegments: 400,
    maxTagsPerLog: Infinity,
    defaultRecordsPerSegment: 50_000,
    minCycleSec: 1,
    maxStorageGb: Infinity,
    maxRateWarn: 100,
    maxRateCrit: 250,
    labelRu: 'WinCC Runtime Advanced (ПК)',
    labelEn: 'WinCC Runtime Advanced (PC)',
  },
};

export function getComfortModelSpecs(
  deviceModel: ComfortDeviceModel | undefined,
  deviceType: ComfortConfig['deviceType']
): ComfortModelSpecs {
  if (deviceType === 'rt_advanced') return COMFORT_MODELS.rt_advanced;
  return COMFORT_MODELS[deviceModel || 'comfort_panel'] || COMFORT_MODELS.comfort_panel;
}

/** Record size on the panel. Siemens does not publish it, so these are engineering estimates. */
export function getComfortDataTypeBytes(
  dataType: TagDataType | undefined,
  format: ComfortLogFormat
): number {
  const isRdb = format === 'rdb';
  switch (dataType) {
    case 'Bool':
      return isRdb ? 24 : 52;
    case 'Int':
      return isRdb ? 28 : 58;
    case 'LReal':
      return isRdb ? 40 : 76;
    case 'String':
      return isRdb ? 96 : 140;
    case 'DInt':
    case 'Real':
    default:
      return isRdb ? 32 : 65;
  }
}

function getComfortAlarmBytes(format: ComfortLogFormat): number {
  return format === 'rdb' ? 180 : 220;
}

const COMFORT_AUDIT_BYTES = 250;

interface LogSizingInput {
  entriesPerDay: number;
  bytesPerRecord: number;
  retentionDays: number;
  recordsPerSegment: number;
  method: 'circular' | 'segmented';
  limit: number;
}

/**
 * Sizes one log. For a segmented circular log Siemens counts the entries of all segments:
 * data records per log x number of segments must stay within the device limit.
 */
export function sizeComfortLog(input: LogSizingInput) {
  const rawRecordsPerLog = Math.max(1, Math.floor(input.recordsPerSegment));
  const recordsPerLog = Math.min(input.limit, rawRecordsPerLog);
  const requiredRecords = Math.ceil(input.entriesPerDay * input.retentionDays);
  const active = requiredRecords > 0;

  const maxSegments =
    input.method === 'circular' ? 1 : Math.max(1, Math.floor(input.limit / recordsPerLog));
  const files = active ? Math.min(maxSegments, Math.ceil(requiredRecords / recordsPerLog)) : 0;
  const capacityRecords = files * recordsPerLog;
  const storedRecords = Math.min(requiredRecords, capacityRecords);

  return {
    rawRecordsPerLog,
    recordsPerLog,
    exceededRecordsLimit: rawRecordsPerLog > input.limit,
    requiredRecords,
    capacityRecords,
    recommendedLogFiles: files,
    actualRetentionDays:
      input.entriesPerDay > 0
        ? Math.min(input.retentionDays, capacityRecords / input.entriesPerDay)
        : input.retentionDays,
    retentionLimited: requiredRecords > input.limit,
    logsNeeded: active ? Math.ceil(requiredRecords / input.limit) : 0,
    fileSizeMb: (Math.min(requiredRecords, recordsPerLog) * input.bytesPerRecord) / MB,
    totalLogMb: (storedRecords * input.bytesPerRecord) / MB,
  };
}

export function calculateComfort(
  tags: ComfortTag[],
  config: ComfortConfig,
  lang: Language = 'ru'
): ComfortResult {
  const specs = getComfortModelSpecs(config.deviceModel, config.deviceType);
  const retentionDays = Math.max(1, Math.floor(safeFinite(config.retentionDays, 30)));
  const globalRecordsPerLog = Math.max(
    100,
    Math.floor(safeFinite(config.recordsPerLog, specs.defaultRecordsPerSegment))
  );
  const globalFormat: ComfortLogFormat = config.format || 'rdb';
  const globalLogMethod = config.logMethod || 'segmented';

  const rawStorageGb = safeFinite(config.storageSizeGb, 0);
  const storageCapMb = Math.max(
    64,
    rawStorageGb > 0 ? rawStorageGb * 1024 : safeFinite(config.storageMediumMb, 2048)
  );
  const storageCapGb = storageCapMb / 1024;
  const logPath = getStorageMountPath('comfort', config.storageMedium, specs.isPcRt);

  const dataLogConfigs =
    config.dataLogs && config.dataLogs.length > 0
      ? config.dataLogs
      : [
          {
            id: 'default_data_log',
            name: 'Data_Log_1',
            recordsPerLog: globalRecordsPerLog,
            enabled: true,
          },
        ];

  const alarmLogConfigs: ComfortAlarmLogConfig[] =
    config.includeAlarms === false
      ? []
      : config.alarmLogs && config.alarmLogs.length > 0
        ? config.alarmLogs
        : config.includeAlarms && safeFinite(config.alarmsPerDay, 0) > 0
          ? [
              {
                id: 'alarms_log',
                name: 'Alarms_log',
                entriesPerDay: Math.max(0, safeFinite(config.alarmsPerDay, 0)),
                recordsPerLog: specs.defaultRecordsPerSegment,
                enabled: true,
              },
            ]
          : [];

  const logItems: CalculatedComfortLogItem[] = [];
  const networkTags: ComfortTag[] = [];
  let totalRatePerSec = 0;
  let totalTagsCount = 0;
  let hasSubMinCycleTag = false;
  let dailyWrittenMb = 0;

  const pushLog = (params: {
    id: string;
    name: string;
    category: CalculatedComfortLogItem['category'];
    categoryNameRu: string;
    categoryNameEn: string;
    format: ComfortLogFormat;
    method: 'circular' | 'segmented';
    entriesPerDay: number;
    bytesPerRecord: number;
    retentionDays: number;
    recordsPerSegment: number;
    tagCount?: number;
    enabled: boolean;
  }) => {
    const size = sizeComfortLog({
      entriesPerDay: params.entriesPerDay,
      bytesPerRecord: params.bytesPerRecord,
      retentionDays: params.retentionDays,
      recordsPerSegment: params.recordsPerSegment,
      method: params.method,
      limit: specs.maxRecordsPerLog,
    });
    dailyWrittenMb += (params.entriesPerDay * params.bytesPerRecord) / MB;
    totalRatePerSec += params.entriesPerDay / 86400;
    logItems.push({
      id: params.id,
      name: params.name,
      category: params.category,
      categoryNameRu: params.categoryNameRu,
      categoryNameEn: params.categoryNameEn,
      format: params.format,
      logMethod: params.method,
      entriesPerDay: params.entriesPerDay,
      retentionDays: params.retentionDays,
      tagCount: params.tagCount,
      maxRecordsLimit: specs.maxRecordsPerLog,
      ...size,
      totalLogGb: size.totalLogMb / 1024,
      storageOccupancyPct: (size.totalLogMb / storageCapMb) * 100,
      path: logPath,
      enabled: params.enabled,
    });
  };

  // 1. Data logs
  const tagsByLog = groupByLog(tags, dataLogConfigs, (tag) => tag.dataLogId);
  dataLogConfigs.forEach((dl, index) => {
    const isEnabled = dl.enabled !== false;
    const format: ComfortLogFormat = dl.format || globalFormat;
    let ratePerSec = 0;
    let bytesPerSec = 0;
    let count = 0;

    if (isEnabled) {
      (tagsByLog.get(dl.id) || []).forEach((tag) => {
        const qty = tagCount(tag);
        if (qty === 0) return;
        networkTags.push(tag);
        if (tag.mode === 'cyclic' && safeFinite(tag.cycleSec, 1) < specs.minCycleSec) {
          hasSubMinCycleTag = true;
        }
        const rate = comfortLoggingRate(tag) * qty;
        ratePerSec += rate;
        bytesPerSec += rate * getComfortDataTypeBytes(tag.dataType, format);
        count += qty;
      });
    }

    totalTagsCount += count;
    pushLog({
      id: dl.id,
      name: dl.name || `Data_Log_${index + 1}`,
      category: 'data',
      categoryNameRu: 'Журнал значений (Data Log)',
      categoryNameEn: 'Process Value Archive',
      format,
      method: dl.logMethod || globalLogMethod,
      entriesPerDay: Math.round(ratePerSec * 86400),
      bytesPerRecord: ratePerSec > 0 ? bytesPerSec / ratePerSec : getComfortDataTypeBytes('Real', format),
      retentionDays: Math.max(1, Math.floor(safeFinite(dl.retentionDays, retentionDays))),
      recordsPerSegment: Math.max(100, safeFinite(dl.recordsPerLog, globalRecordsPerLog)),
      tagCount: count,
      enabled: isEnabled,
    });
  });

  // 2. Alarm logs: manual background rate plus the detailed alarm table
  const alarmsByLog = groupByLog(config.alarmTags || [], alarmLogConfigs, (at) => at.alarmLogId);
  alarmLogConfigs.forEach((al, index) => {
    const isEnabled = al.enabled !== false;
    const assigned = alarmsByLog.get(al.id) || [];
    const fromTable = assigned.reduce(
      (sum, at) => sum + Math.max(0, safeFinite(at.eventsPerDay, 0)) * safeCount(at.count, 1),
      0
    );
    const format: ComfortLogFormat = al.format || globalFormat;
    pushLog({
      id: al.id,
      name: al.name || `Alarms_log_${index + 1}`,
      category: 'alarm',
      categoryNameRu: 'Аварийный журнал (Alarm Log)',
      categoryNameEn: 'Alarm & Event Archive',
      format,
      method: al.logMethod || 'segmented',
      entriesPerDay: isEnabled ? Math.round(safeCount(al.entriesPerDay) + fromTable) : 0,
      bytesPerRecord: getComfortAlarmBytes(format),
      retentionDays: Math.max(1, Math.floor(safeFinite(al.retentionDays, retentionDays))),
      recordsPerSegment: Math.max(100, safeFinite(al.recordsPerLog, specs.defaultRecordsPerSegment)),
      tagCount: assigned.reduce((sum, at) => sum + safeCount(at.count, 1), 0),
      enabled: isEnabled,
    });
  });

  // 3. Audit Trail (GMP / 21 CFR Part 11)
  const auditEntriesPerDay = config.includeAudit ? safeCount(config.auditEntriesPerDay) : 0;
  if (auditEntriesPerDay > 0) {
    pushLog({
      id: 'audit_trail',
      name: 'Audit_Trail',
      category: 'audit',
      categoryNameRu: 'Электронный аудит (Audit Trail)',
      categoryNameEn: 'Electronic Audit Trail',
      format: globalFormat,
      method: globalLogMethod,
      entriesPerDay: auditEntriesPerDay,
      bytesPerRecord: COMFORT_AUDIT_BYTES,
      retentionDays,
      recordsPerSegment: globalRecordsPerLog,
      enabled: true,
    });
  }

  // 4. Totals
  const activeLogItems = logItems.filter((i) => i.enabled && i.requiredRecords > 0);
  const totalStorageUsedMb = activeLogItems.reduce((acc, item) => acc + item.totalLogMb, 0);
  const totalStorageUsedGb = totalStorageUsedMb / 1024;
  const storageOccupancyPct = (totalStorageUsedMb / storageCapMb) * 100;
  const recordsPerDay = activeLogItems.reduce((acc, item) => acc + item.entriesPerDay, 0);
  const totalRecordsForPeriod = activeLogItems.reduce(
    (acc, item) => acc + Math.min(item.requiredRecords, item.capacityRecords),
    0
  );
  const totalSegmentsAcrossAllLogs = activeLogItems.reduce(
    (acc, item) => acc + item.recommendedLogFiles,
    0
  );
  const maxFilesLog = activeLogItems.reduce<CalculatedComfortLogItem | undefined>(
    (max, cur) => (!max || cur.recommendedLogFiles > max.recommendedLogFiles ? cur : max),
    undefined
  );
  const retentionLimited = activeLogItems.some((i) => i.retentionLimited);
  const minActualRetentionDays =
    activeLogItems.length > 0
      ? Math.min(...activeLogItems.map((i) => i.actualRetentionDays))
      : retentionDays;

  // FAT32 on Windows CE rewrites directory entries, hence about 2x write amplification
  const flash = estimateFlashLife({
    medium: config.storageMedium || (storageCapGb <= 2 ? 'sd_2g' : 'sd_custom'),
    nandClass: config.nandClass,
    capacityGb: storageCapGb,
    dailyWrittenGb: (dailyWrittenMb * 2) / 1024,
    isPcRt: specs.isPcRt,
    isOverflow: storageOccupancyPct > 100,
  });

  const trafficStatus: ComfortResult['trafficStatus'] =
    totalRatePerSec > specs.maxRateCrit
      ? 'critical'
      : totalRatePerSec > specs.maxRateWarn
        ? 'warning'
        : 'safe';

  const totalAlarmsPerDay = logItems
    .filter((i) => i.enabled && i.category === 'alarm')
    .reduce((acc, i) => acc + i.entriesPerDay, 0);

  // 5. Messages
  const issues = new IssueCollector(lang);
  const ru = (n: number) => Math.round(n).toLocaleString('ru-RU');
  const en = (n: number) => Math.round(n).toLocaleString('en-US');

  logItems.forEach((item) => {
    if (!item.enabled) return;

    if (item.exceededRecordsLimit) {
      issues.critical(
        `Архив "${item.name}": задано ${ru(item.rawRecordsPerLog)} записей, лимит ${specs.labelRu}: ${ru(specs.maxRecordsPerLog)} на журнал. В расчёте взят лимит.`,
        `Log "${item.name}": ${en(item.rawRecordsPerLog)} records requested, the ${specs.labelEn} limit is ${en(specs.maxRecordsPerLog)} per log. The limit is used.`
      );
    }

    if (item.retentionLimited) {
      const minCycle = Math.ceil((item.retentionDays * 86400) / specs.maxRecordsPerLog);
      const canSplit = item.category === 'data' && item.logsNeeded <= specs.maxLogs;
      issues.critical(
        `Архив "${item.name}": на ${item.retentionDays} дн нужно ${ru(item.requiredRecords)} записей, а лимит Siemens ${ru(specs.maxRecordsPerLog)} на весь журнал вместе с сегментами. Реально сохранится ${formatRetention(item.actualRetentionDays, 'ru')}. ${
          canSplit
            ? `Разделите теги на журналы (не меньше ${item.logsNeeded}) или увеличьте цикл.`
            : `Увеличьте цикл: одному тегу в отдельном журнале нужно не меньше ${ru(minCycle)} с.`
        }`,
        `Log "${item.name}": ${item.retentionDays} d need ${en(item.requiredRecords)} records, but Siemens allows ${en(specs.maxRecordsPerLog)} per log including all segments. Only ${formatRetention(item.actualRetentionDays, 'en')} will be kept. ${
          canSplit
            ? `Split the tags into at least ${item.logsNeeded} logs or use a longer cycle.`
            : `Use a longer cycle: a single tag in its own log needs at least ${en(minCycle)} s.`
        }`
      );
    } else if (item.requiredRecords > item.capacityRecords) {
      issues.warn(
        `Кольцевой архив "${item.name}" перезапишется через ${formatRetention(item.actualRetentionDays, 'ru')} вместо ${item.retentionDays} дн. Увеличьте число записей или включите сегментированный режим.`,
        `Circular log "${item.name}" will overwrite after ${formatRetention(item.actualRetentionDays, 'en')} instead of ${item.retentionDays} d. Increase the record count or use a segmented log.`
      );
    }

    if ((item.tagCount || 0) > specs.maxTagsPerLog && item.category === 'data') {
      issues.critical(
        `Архив "${item.name}": ${ru(item.tagCount || 0)} тегов, лимит ${ru(specs.maxTagsPerLog)} тегов на журнал.`,
        `Log "${item.name}": ${en(item.tagCount || 0)} tags, the limit is ${en(specs.maxTagsPerLog)} tags per log.`
      );
    }

    if (!specs.isPcRt && item.fileSizeMb > 4096) {
      issues.critical(
        `Файл архива "${item.name}" (${(item.fileSizeMb / 1024).toFixed(2)} ГБ) превышает предел FAT32 4 ГБ.`,
        `Archive file "${item.name}" (${(item.fileSizeMb / 1024).toFixed(2)} GB) exceeds the 4 GB FAT32 single-file limit.`
      );
    }
  });

  if (hasSubMinCycleTag) {
    issues.critical(
      `Есть тег с циклом меньше минимального для ${specs.labelRu} (${specs.minCycleSec} с).`,
      `Found a tag faster than the minimum cycle for ${specs.labelEn} (${specs.minCycleSec} s).`
    );
  }

  if (totalSegmentsAcrossAllLogs > specs.maxTotalSegments) {
    issues.critical(
      `Сегментов во всех архивах ${totalSegmentsAcrossAllLogs}, лимит ${specs.labelRu}: ${specs.maxTotalSegments}. Увеличьте число записей в сегменте.`,
      `Segments across all logs: ${totalSegmentsAcrossAllLogs}, the ${specs.labelEn} limit is ${specs.maxTotalSegments}. Increase the records per segment.`
    );
  }

  const enabledLogsCount = logItems.filter((l) => l.enabled).length;
  if (enabledLogsCount > specs.maxLogs) {
    issues.critical(
      `Архивов ${enabledLogsCount}, лимит ${specs.labelRu}: ${specs.maxLogs}.`,
      `Logs: ${enabledLogsCount}, the ${specs.labelEn} limit is ${specs.maxLogs}.`
    );
  }

  if (!specs.isPcRt && storageCapMb > 32768) {
    issues.critical(
      'Панели SIMATIC Comfort (Windows CE 6.0) читают карты SDHC до 32 ГБ с FAT32. Карты SDXC больше 32 ГБ не подходят.',
      'SIMATIC Comfort Panels (Windows CE 6.0) read SDHC cards up to 32 GB with FAT32. SDXC cards above 32 GB do not work.'
    );
  }

  if (trafficStatus === 'critical') {
    issues.critical(
      `Нагрузка ${totalRatePerSec.toFixed(0)} зап/с высока для ${specs.labelRu} (ориентир до ${specs.maxRateCrit}). Возможны задержки экранов.`,
      `Load of ${totalRatePerSec.toFixed(0)} rec/s is high for ${specs.labelEn} (guideline ${specs.maxRateCrit}). Screens may lag.`
    );
  }

  if (activeLogItems.some((l) => l.format === 'csv')) {
    issues.warn(
      'CSV занимает примерно вдвое больше места, чем RDB, и сильнее изнашивает карту. Для эксплуатации лучше RDB.',
      'CSV takes about twice the space of RDB and wears the card faster. RDB is recommended for production.'
    );
  }

  if (totalStorageUsedMb > storageCapMb) {
    issues.critical(
      `Архивы (${totalStorageUsedGb.toFixed(2)} ГБ) не помещаются на носитель (${storageCapGb.toFixed(1)} ГБ).`,
      `The archives (${totalStorageUsedGb.toFixed(2)} GB) exceed the storage capacity (${storageCapGb.toFixed(1)} GB).`
    );
  } else if (storageOccupancyPct > 85) {
    issues.warn(
      `Архивы займут ${storageOccupancyPct.toFixed(0)}% карты. Выберите носитель большего объёма.`,
      `The archives take ${storageOccupancyPct.toFixed(0)}% of the card. Choose a larger card.`
    );
  }

  if (totalTagsCount === 0 && recordsPerDay === 0) {
    issues.warn(
      'Список тегов пуст. Добавьте теги, журнал тревог или Audit Trail.',
      'The tag list is empty. Add tags, an alarm log, or the Audit Trail.'
    );
  }

  return {
    totalTags: totalTagsCount,
    entriesPerSec: totalRatePerSec,
    recordsPerDay,
    totalRecordsForPeriod,
    recommendedLogFiles: maxFilesLog?.recommendedLogFiles ?? 0,
    fileSizeMb: maxFilesLog?.fileSizeMb ?? 0,
    totalArchiveSizeMb: totalStorageUsedMb,
    totalArchiveSizeGb: totalStorageUsedGb,
    storageOccupancyPct,
    trafficStatus,
    network: calculateComfortNetwork(networkTags),
    warnings: issues.messages,
    issues: issues.issues,
    logItems,
    totalStorageUsedMb,
    totalStorageUsedGb,
    dailyWrittenGb: flash.dailyWrittenGb,
    estimatedFlashLifeYears: flash.estimatedFlashLifeYears,
    flashLifeApplicable: flash.flashLifeApplicable,
    flashLifeReason: flash.flashLifeReason,
    totalCardTbwTb: flash.totalCardTbwTb,
    peCyclesUsed: flash.peCycles,
    ratedPeCycles: flash.peCycles,
    estimatedWearPct10Y: flash.estimatedWearPct10Y,
    deviceModel: specs.model,
    modelMaxRecordsPerLog: specs.maxRecordsPerLog,
    totalSegmentsAcrossAllLogs,
    maxAllowedTotalSegments: specs.maxTotalSegments,
    maxAllowedLogs: specs.maxLogs,
    minActualRetentionDays,
    retentionLimited,
    maxRateWarn: specs.maxRateWarn,
    maxRateCrit: specs.maxRateCrit,
    isa18AlarmAssessment: totalAlarmsPerDay > 0 ? assessIsa18(totalAlarmsPerDay) : undefined,
  };
}
