import {
  UnifiedTag,
  UnifiedConfig,
  UnifiedResult,
  UnifiedDeviceModel,
  UnifiedStorageBackend,
  Language,
  CalculatedLogItem,
  TiaSourceAttributes,
} from '../types';
import { calculateUnifiedNetwork } from './networkEngine';
import { normalizeStorageMedium } from './mlfbCatalog';
import { estimateFlashLife, getEffectiveNandClass, getMediumPeCycles } from './flashEndurance';
import { formatRetention, groupByLog, safeCount, safeFinite } from './common';
import { effectiveCycleSec, tagCount, unifiedLoggingRate } from './loggingRates';
import { assessIsa18 } from './isa18';
import { IssueCollector } from './warnings';
import {
  SQLITE_SEGMENT_STEP_MB,
  UNIFIED_BASIC_MAX_LOG_MB,
  UNIFIED_ENTRY_BYTES,
  UNIFIED_MIN_LOGGING_CYCLE_SEC,
  UNIFIED_MSSQL_MAX_VALUES_PER_SEC,
  UNIFIED_SEGMENTS,
  UNIFIED_SEGMENT_OVERHEAD_MB,
  UNIFIED_SQLITE_MAX_VALUES_PER_SEC,
  getSqlDatabaseLimitGb,
  getUnifiedMaxEntriesPerLog,
  unifiedAlarmEntryBytes,
} from './siemensLimits';
import { checkLogLimits } from './logLimitCheck';

export { getMediumPeCycles };

const MB = 1024 * 1024;
/** Transaction log size relative to the data file (engineering estimate). */
const LDF_SHARE = 0.25;

export interface UnifiedModelSpecs {
  model: UnifiedDeviceModel;
  isBasic: boolean;
  isPcRt: boolean;
  hasSdSlot: boolean;
  supportsMssql: boolean;
  maxLoggingTags: number;
  maxLogs: number;
  /** Hard limit of segments in all logs together. */
  maxSegments: number;
  /** Siemens recommendation for segments in all logs together. */
  recommendedSegments: number;
  /** Largest log and segment, MB. */
  maxLogSizeMb: number;
  minCycleSec: number;
  maxRateWarn: number;
  maxRateCrit: number;
  labelRu: string;
  labelEn: string;
}

export function getUnifiedModelSpecs(
  deviceModel: UnifiedDeviceModel | undefined,
  deviceType: UnifiedConfig['deviceType'],
  backend: UnifiedStorageBackend
): UnifiedModelSpecs {
  const resolvedModel: UnifiedDeviceModel =
    deviceModel || (deviceType === 'pc_rt' ? 'pc_rt' : 'ucp_mtp1200');
  const sqlite = {
    maxSegments: UNIFIED_SEGMENTS.sqlite.limit,
    recommendedSegments: UNIFIED_SEGMENTS.sqlite.recommended,
    maxLogSizeMb: Infinity,
    minCycleSec: UNIFIED_MIN_LOGGING_CYCLE_SEC,
    maxRateWarn: 300,
    maxRateCrit: UNIFIED_SQLITE_MAX_VALUES_PER_SEC,
  };

  if (resolvedModel === 'pc_rt' || deviceType === 'pc_rt') {
    const isMssql = backend === 'mssql';
    const label = `WinCC Unified PC Runtime (${isMssql ? 'MS SQL Server' : 'SQLite'})`;
    return {
      ...sqlite,
      ...(isMssql
        ? {
            maxSegments: UNIFIED_SEGMENTS.mssql.limit,
            recommendedSegments: UNIFIED_SEGMENTS.mssql.recommended,
            maxRateWarn: 10_000,
            maxRateCrit: UNIFIED_MSSQL_MAX_VALUES_PER_SEC,
          }
        : {}),
      model: 'pc_rt',
      isBasic: false,
      isPcRt: true,
      hasSdSlot: false,
      supportsMssql: true,
      maxLoggingTags: isMssql ? 30_000 : 5_000,
      maxLogs: 1_000,
      labelRu: label,
      labelEn: label,
    };
  }

  const isBasic = resolvedModel.startsWith('ubp_');
  const label = isBasic
    ? `SIMATIC Unified Basic (${resolvedModel.replace('ubp_', '').toUpperCase()})`
    : `SIMATIC Unified Comfort (${resolvedModel.replace('ucp_', '').toUpperCase()})`;

  if (isBasic) {
    return {
      ...sqlite,
      model: resolvedModel,
      isBasic: true,
      isPcRt: false,
      hasSdSlot: false,
      supportsMssql: false,
      maxLoggingTags: 50,
      maxLogs: 10,
      maxLogSizeMb: UNIFIED_BASIC_MAX_LOG_MB,
      maxRateWarn: 50,
      maxRateCrit: 100,
      labelRu: label,
      labelEn: label,
    };
  }

  return {
    ...sqlite,
    model: resolvedModel,
    isBasic: false,
    isPcRt: false,
    hasSdSlot: true,
    supportsMssql: false,
    maxLoggingTags: 5_000,
    maxLogs: 50,
    labelRu: label,
    labelEn: label,
  };
}

const VALUE64_TYPES = /^(lint|ulint|lword|ltime|datetime|date_and_time|dtl|ldt|ltod|ltime_of_day)$/i;

/**
 * Size of one logged value. `baseBytes` is the size of a 32-bit value (Siemens: about 80 B);
 * 64-bit and text values keep the ratio published by Siemens.
 */
export function getDataTypeBytes(
  dataType: UnifiedTag['dataType'] | undefined,
  baseBytes: number = UNIFIED_ENTRY_BYTES.value,
  tia?: TiaSourceAttributes
): number {
  const scale = Math.max(10, safeFinite(baseBytes, UNIFIED_ENTRY_BYTES.value)) / UNIFIED_ENTRY_BYTES.value;
  if (dataType === 'String') return Math.round(UNIFIED_ENTRY_BYTES.text * scale);
  const plcType = tia?.['HMI DataType'] ?? tia?.DataType;
  if (typeof plcType === 'string' && VALUE64_TYPES.test(plcType.trim())) {
    return Math.round(UNIFIED_ENTRY_BYTES.value64 * scale);
  }
  return Math.round(UNIFIED_ENTRY_BYTES.value * scale);
}

/** Bytes per second written by a tag row (all its instances), before headroom. */
export function unifiedTagBytesPerSec(tag: UnifiedTag, perEntryBytes: number): number {
  return unifiedLoggingRate(tag) * tagCount(tag) * getDataTypeBytes(tag.dataType, perEntryBytes, tag.tia);
}

interface SegmentedLogInput {
  bytesPerDay: number;
  hasEntries: boolean;
  retentionDays: number;
  segmentHours: number;
  headroomFactor: number;
  overheadMb: number;
  isMssql: boolean;
  sqlLimitGb: number;
}

function sizeSegmentedLog(input: SegmentedLogInput) {
  const rawSegmentMb =
    (input.bytesPerDay * (input.segmentHours / 24) * input.headroomFactor) / MB;
  if (!input.hasEntries) {
    return { rawSegmentMb, segmentMb: 0, totalSegments: 0, totalLogMb: 0 };
  }

  const totalSegments = Math.max(1, Math.ceil((input.retentionDays * 24) / input.segmentHours));
  if (input.isMssql) {
    const segmentMb = Math.max(3, rawSegmentMb + input.overheadMb);
    const segmentMdfGb = segmentMb / 1024;
    return {
      rawSegmentMb,
      segmentMb,
      totalSegments,
      totalLogMb: segmentMb * totalSegments,
      segmentMdfGb,
      expressSegmentExceeded: segmentMdfGb > input.sqlLimitGb,
    };
  }

  const step = SQLITE_SEGMENT_STEP_MB;
  const segmentMb = Math.max(step, Math.ceil((rawSegmentMb + input.overheadMb) / step) * step);
  // The ring buffer needs at least three segments on the medium
  return { rawSegmentMb, segmentMb, totalSegments, totalLogMb: segmentMb * Math.max(3, totalSegments) };
}

export function calculateUnified(
  tags: UnifiedTag[],
  config: UnifiedConfig,
  lang: Language = 'ru'
): UnifiedResult {
  const storageBackend: UnifiedStorageBackend =
    config.deviceType === 'pc_rt' && config.storageBackend === 'mssql' ? 'mssql' : 'sqlite';
  const isMssql = storageBackend === 'mssql';
  const specs = getUnifiedModelSpecs(config.deviceModel, config.deviceType, storageBackend);
  const sqlLimitGb = isMssql ? getSqlDatabaseLimitGb(config.sqlEdition || 'express') : Infinity;
  const maxEntriesPerLog = getUnifiedMaxEntriesPerLog(config.tiaVersion);
  const overhead = UNIFIED_SEGMENT_OVERHEAD_MB[storageBackend];
  const alarmBytes = unifiedAlarmEntryBytes(storageBackend, {
    chars: config.alarmTextChars,
    languages: config.alarmLanguages,
    cyrillic: config.alarmCyrillic,
  });

  const retentionDays = Math.max(1, Math.floor(safeFinite(config.retentionDays, 30)));
  const globalSegmentHours = Math.max(1, Math.floor(safeFinite(config.segmentHours, 24)));
  const perEntryBytes = Math.max(10, Math.floor(safeFinite(config.perEntryBytes, UNIFIED_ENTRY_BYTES.value)));
  const headroomPct = Math.max(0, Math.min(200, safeFinite(config.headroomPct, 30)));
  const headroomFactor = 1 + headroomPct / 100;
  const storageSizeGb = Math.max(0.1, safeFinite(config.storageSizeGb, 32));
  const storageCapMb = storageSizeGb * 1024;

  const dataLogConfigs =
    config.dataLogs && config.dataLogs.length > 0
      ? config.dataLogs
      : [{ id: 'default_data_log', name: 'Trend_Logs', enabled: true }];

  const alarmLogConfigs =
    config.includeAlarms === false
      ? []
      : (config.alarmLogs ??
        (safeFinite(config.alarmsPerDay, 0) > 0
          ? [
              {
                id: 'alarms_log',
                name: 'Alarms_log',
                entriesPerDay: safeFinite(config.alarmsPerDay, 0),
                enabled: true,
              },
            ]
          : []));

  const logItems: CalculatedLogItem[] = [];
  const networkTags: UnifiedTag[] = [];
  let totalRatePerSec = 0;
  let totalTagsCount = 0;
  let hasSubMinCycleTag = false;
  let segmentClamped = false;

  const pushLog = (params: {
    id: string;
    name: string;
    category: CalculatedLogItem['category'];
    categoryNameRu: string;
    categoryNameEn: string;
    tagCount?: number;
    entriesPerDay: number;
    bytesPerDay: number;
    ratePerSec: number;
    retentionDays?: number;
    segmentHours?: number;
    overheadMb: number;
    tiaMaxLogMb?: number;
    enabled: boolean;
  }) => {
    const logRetention = Math.max(1, Math.floor(safeFinite(params.retentionDays, retentionDays)));
    const wantedHours = Math.max(1, Math.floor(safeFinite(params.segmentHours, globalSegmentHours)));
    const segmentHours = Math.min(logRetention * 24, wantedHours);
    if (params.enabled && wantedHours > segmentHours) segmentClamped = true;

    const size = sizeSegmentedLog({
      bytesPerDay: params.bytesPerDay,
      hasEntries: params.enabled && params.entriesPerDay > 0,
      retentionDays: logRetention,
      segmentHours,
      headroomFactor,
      overheadMb: params.overheadMb,
      isMssql,
      sqlLimitGb,
    });

    if (params.enabled) totalRatePerSec += params.ratePerSec;
    logItems.push({
      id: params.id,
      name: params.name,
      category: params.category,
      categoryNameRu: params.categoryNameRu,
      categoryNameEn: params.categoryNameEn,
      tagCount: params.tagCount,
      entriesPerDay: params.entriesPerDay,
      retentionDays: logRetention,
      segmentHours,
      totalSegments: size.totalSegments,
      rawSegmentMb: size.rawSegmentMb,
      sqliteSegmentMb: size.segmentMb,
      totalLogMb: size.totalLogMb,
      totalLogGb: size.totalLogMb / 1024,
      storageOccupancyPct: (size.totalLogMb / storageCapMb) * 100,
      enabled: params.enabled,
      dailyRawBytes: params.enabled ? params.bytesPerDay : 0,
      segmentMdfGb: size.segmentMdfGb,
      expressSegmentExceeded: size.expressSegmentExceeded ?? false,
      logLimitExceeded:
        size.totalLogMb > specs.maxLogSizeMb || params.entriesPerDay * logRetention > maxEntriesPerLog,
      tiaMaxLogMb: params.tiaMaxLogMb,
    });
  };

  // 1. Data logs
  const tagsByLog = groupByLog(tags, dataLogConfigs, (tag) => tag.dataLogId);
  dataLogConfigs.forEach((dl, index) => {
    const isEnabled = dl.enabled !== false;
    let ratePerSec = 0;
    let bytesPerSec = 0;
    let count = 0;

    if (isEnabled) {
      (tagsByLog.get(dl.id) || []).forEach((tag) => {
        const qty = tagCount(tag);
        if (qty === 0) return;
        networkTags.push(tag);
        if (tag.mode === 'cyclic' && effectiveCycleSec(tag.cycleSec, tag.cycleFactor) < specs.minCycleSec) {
          hasSubMinCycleTag = true;
        }
        ratePerSec += unifiedLoggingRate(tag) * qty;
        bytesPerSec += unifiedTagBytesPerSec(tag, perEntryBytes);
        count += qty;
      });
    }

    totalTagsCount += count;
    pushLog({
      id: dl.id,
      name: dl.name || `DataLog_${index + 1}`,
      category: 'data',
      categoryNameRu: 'Журнал данных (Data log)',
      categoryNameEn: 'Data log',
      tagCount: count,
      entriesPerDay: Math.round(ratePerSec * 86400),
      bytesPerDay: bytesPerSec * 86400,
      ratePerSec,
      retentionDays: dl.retentionDays,
      segmentHours: dl.segmentHours,
      tiaMaxLogMb: dl.tiaMaxLogMb,
      overheadMb: overhead.data,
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
    const entriesPerDay = isEnabled ? Math.round(fromTable + safeCount(al.entriesPerDay)) : 0;
    pushLog({
      id: al.id,
      name: al.name || `AlarmLog_${index + 1}`,
      category: 'alarm',
      categoryNameRu: 'Журнал тревог (Alarm log)',
      categoryNameEn: 'Alarm log',
      tagCount: assigned.reduce((sum, at) => sum + safeCount(at.count, 1), 0),
      entriesPerDay,
      bytesPerDay: entriesPerDay * alarmBytes,
      ratePerSec: entriesPerDay / 86400,
      retentionDays: al.retentionDays,
      segmentHours: al.segmentHours,
      tiaMaxLogMb: al.tiaMaxLogMb,
      overheadMb: overhead.alarm,
      enabled: isEnabled,
    });
  });

  // 3. Audit Trail (GMP / 21 CFR Part 11)
  if (config.includeAudit) {
    const entriesPerDay = safeCount(config.auditEntriesPerDay);
    pushLog({
      id: 'audit_trail',
      name: 'Audit_Trail',
      category: 'audit',
      categoryNameRu: 'Электронный аудит (Audit Trail)',
      categoryNameEn: 'Audit Trail',
      entriesPerDay,
      // Audit entries carry their own text, the alarm texts of the project do not change them
      bytesPerDay: entriesPerDay * unifiedAlarmEntryBytes(storageBackend),
      ratePerSec: entriesPerDay / 86400,
      overheadMb: overhead.alarm,
      tiaMaxLogMb: config.auditTiaMaxLogMb,
      enabled: true,
    });
  }

  // 4. Totals
  const activeLogItems = logItems.filter((i) => i.enabled && i.totalLogMb > 0);
  const totalLogsMb = activeLogItems.reduce((acc, item) => acc + item.totalLogMb, 0);
  const sqlLdfMb = isMssql ? totalLogsMb * LDF_SHARE : 0;
  const totalStorageUsedMb = totalLogsMb + sqlLdfMb;
  const totalStorageUsedGb = totalStorageUsedMb / 1024;
  const storageOccupancyPct = (totalStorageUsedMb / storageCapMb) * 100;
  const sqlExpressLimitExceeded = activeLogItems.some((i) => i.expressSegmentExceeded);
  const totalSegmentsAllLogs = activeLogItems.reduce((acc, item) => acc + item.totalSegments, 0);
  const totalEntriesPerDay = logItems.reduce(
    (acc, item) => (item.enabled ? acc + item.entriesPerDay : acc),
    0
  );
  const largest = activeLogItems.reduce<CalculatedLogItem | undefined>(
    (max, cur) =>
      !max ||
      cur.sqliteSegmentMb > max.sqliteSegmentMb ||
      (cur.sqliteSegmentMb === max.sqliteSegmentMb && cur.rawSegmentMb > max.rawSegmentMb)
        ? cur
        : max,
    undefined
  );

  // 5. Flash wear: bytes really written, x1.5 for the SQLite write-ahead log
  const dailyRawBytes = activeLogItems.reduce((acc, item) => acc + (item.dailyRawBytes || 0), 0);
  const writeAmplification = isMssql ? 1 + LDF_SHARE : 1.5;
  const flash = estimateFlashLife({
    medium: config.storageMedium,
    nandClass: config.nandClass,
    capacityGb: storageSizeGb,
    dailyWrittenGb: (dailyRawBytes * headroomFactor * writeAmplification) / (1024 * MB),
    isPcRt: specs.isPcRt,
    isOverflow: storageOccupancyPct > 100,
  });

  const trafficStatus: UnifiedResult['trafficStatus'] =
    totalRatePerSec > specs.maxRateCrit
      ? 'critical'
      : totalRatePerSec > specs.maxRateWarn
        ? 'warning'
        : 'safe';

  const rule3SegmentsValid =
    isMssql ||
    logItems.filter((i) => i.enabled && i.entriesPerDay > 0).every((i) => i.totalSegments >= 3);

  // 6. Messages
  const issues = new IssueCollector(lang);
  const num = (n: number) => Math.round(n).toLocaleString(lang === 'ru' ? 'ru-RU' : 'en-US');

  if (segmentClamped) {
    issues.warn(
      'Период сегмента не может быть больше срока хранения. В расчёте он ограничен сроком хранения.',
      'Segment duration cannot exceed the retention. It was clamped to the retention.'
    );
  }

  if (totalTagsCount > specs.maxLoggingTags && specs.isPcRt) {
    // Siemens ties the tag count of PC Runtime to the license, so this is only a guideline
    issues.warn(
      `Тегов архивации ${num(totalTagsCount)}, ориентир калькулятора для ${specs.labelRu}: ${num(specs.maxLoggingTags)}. Проверьте лицензию и производительность.`,
      `Logging tags: ${num(totalTagsCount)}, the calculator guideline for ${specs.labelEn} is ${num(specs.maxLoggingTags)}. Check the license and performance.`
    );
  } else if (totalTagsCount > specs.maxLoggingTags) {
    issues.critical(
      `Тегов архивации ${num(totalTagsCount)}, лимит ${specs.labelRu}: ${num(specs.maxLoggingTags)}.`,
      `Logging tags: ${num(totalTagsCount)}, the ${specs.labelEn} limit is ${num(specs.maxLoggingTags)}.`
    );
  }

  const enabledLogsCount = logItems.filter((i) => i.enabled).length;
  if (enabledLogsCount > specs.maxLogs) {
    issues.critical(
      `Архивов ${enabledLogsCount}, лимит ${specs.labelRu}: ${specs.maxLogs}.`,
      `Logs: ${enabledLogsCount}, the ${specs.labelEn} limit is ${specs.maxLogs}.`
    );
  }

  activeLogItems.forEach((item) => {
    if (item.totalLogMb > specs.maxLogSizeMb) {
      issues.critical(
        `Архив "${item.name}": ${num(item.totalLogMb)} МБ, а на Unified Basic журнал и сегмент не могут быть больше ${specs.maxLogSizeMb} МБ. Сократите срок хранения или число записей.`,
        `Log "${item.name}": ${num(item.totalLogMb)} MB, but a log and a segment on Unified Basic may not exceed ${specs.maxLogSizeMb} MB. Reduce the retention or the number of records.`
      );
    }
    const entries = item.entriesPerDay * item.retentionDays;
    if (entries > maxEntriesPerLog) {
      const realDays = maxEntriesPerLog / item.entriesPerDay;
      issues.critical(
        `Архив "${item.name}": нужно ${num(entries)} записей, а в TIA Portal V17 и старше лимит ${num(maxEntriesPerLog)} на журнал вместе с сегментами. Сохранится ${formatRetention(realDays, 'ru')}.`,
        `Log "${item.name}": ${num(entries)} records needed, but TIA Portal V17 and older allow ${num(maxEntriesPerLog)} per log including all segments. Only ${formatRetention(realDays, 'en')} will be kept.`
      );
    }
  });

  if (totalSegmentsAllLogs > specs.maxSegments) {
    issues.critical(
      `Сегментов во всех архивах ${num(totalSegmentsAllLogs)}, предел MS SQL Server: ${num(specs.maxSegments)}. Увеличьте период сегмента.`,
      `Segments in all logs: ${num(totalSegmentsAllLogs)}, the MS SQL Server limit is ${num(specs.maxSegments)}. Increase the segment duration.`
    );
  } else if (totalSegmentsAllLogs > specs.recommendedSegments) {
    issues.warn(
      `Сегментов во всех архивах ${num(totalSegmentsAllLogs)}. Siemens рекомендует не больше ${num(specs.recommendedSegments)}. Увеличьте период сегмента.`,
      `Segments in all logs: ${num(totalSegmentsAllLogs)}. Siemens recommends at most ${num(specs.recommendedSegments)}. Increase the segment duration.`
    );
  }

  if (hasSubMinCycleTag) {
    issues.critical(
      'Есть циклический тег быстрее 500 мс. Это минимальный цикл архивации WinCC Unified.',
      'Found a cyclic tag faster than 500 ms, the shortest WinCC Unified logging cycle.'
    );
  }

  const medium = normalizeStorageMedium(config.storageMedium);
  if (specs.isBasic && medium.startsWith('sd_')) {
    issues.critical(
      'У панелей SIMATIC Unified Basic нет слота SD. Выберите USB-накопитель.',
      'SIMATIC Unified Basic panels have no SD card slot. Select a USB drive.'
    );
  }

  if (sqlExpressLimitExceeded) {
    issues.critical(
      `Сегмент SQL Server больше предела Express (${sqlLimitGb} ГБ на базу). Сократите период сегмента или возьмите SQL Server Standard.`,
      `A SQL Server segment exceeds the Express limit (${sqlLimitGb} GB per database). Shorten the segment or use SQL Server Standard.`
    );
  }

  if (trafficStatus === 'critical') {
    if (specs.isPcRt && !isMssql) {
      issues.critical(
        `Нагрузка выше ${specs.maxRateCrit} зап/с: для такого потока Siemens рекомендует Microsoft SQL Server вместо SQLite.`,
        `Load exceeds ${specs.maxRateCrit} rec/s: Siemens recommends Microsoft SQL Server instead of SQLite for this load.`
      );
    } else {
      issues.critical(
        `Нагрузка выше ${num(specs.maxRateCrit)} зап/с для ${specs.labelRu}. Увеличьте циклы или включите сглаживание.`,
        `Load exceeds ${num(specs.maxRateCrit)} rec/s for ${specs.labelEn}. Use longer cycles or smoothing.`
      );
    }
  } else if (trafficStatus === 'warning') {
    issues.warn(
      `Повышенная нагрузка (${num(specs.maxRateWarn)}-${num(specs.maxRateCrit)} зап/с). Следите за загрузкой CPU в Runtime.`,
      `Elevated load (${num(specs.maxRateWarn)}-${num(specs.maxRateCrit)} rec/s). Monitor Runtime CPU usage.`
    );
  }

  if (totalEntriesPerDay > 0 && !rule3SegmentsValid) {
    issues.warn(
      'В сроке хранения меньше 3 сегментов. При смене сегмента пропадёт большая часть истории. Уменьшите период сегмента.',
      'The retention spans fewer than 3 segments. Most of the history is lost when a segment rolls over. Reduce the segment duration.'
    );
  }

  if (totalStorageUsedMb > storageCapMb) {
    issues.critical(
      `Архивы (${totalStorageUsedGb.toFixed(2)} ГБ) не помещаются на носитель (${storageSizeGb} ГБ).`,
      `The archives (${totalStorageUsedGb.toFixed(2)} GB) exceed the storage capacity (${storageSizeGb} GB).`
    );
  } else if (storageOccupancyPct > 85) {
    issues.warn(
      `Архивы займут ${storageOccupancyPct.toFixed(0)}% носителя. Выберите накопитель большего объёма.`,
      `The archives take ${storageOccupancyPct.toFixed(0)}% of the medium. Choose a larger one.`
    );
  }

  if (logItems.some((item) => item.enabled && item.tiaMaxLogMb !== undefined)) {
    const limits = checkLogLimits(logItems, storageSizeGb);
    limits.rows
      .filter((row) => row.isSet && row.tooSmall)
      .forEach((row) =>
        issues.warn(
          `Журнал "${row.name}": предел ${num(row.limitMb)} МБ в TIA меньше нужных ${num(row.neededMb)} МБ. Сохранится около ${formatRetention(row.keptDays, 'ru')} вместо ${row.retentionDays} дн.`,
          `Log "${row.name}": the ${num(row.limitMb)} MB limit in TIA is below the ${num(row.neededMb)} MB needed. About ${formatRetention(row.keptDays, 'en')} will be kept instead of ${row.retentionDays} d.`
        )
      );
    if (limits.status === 'overflow') {
      issues.warn(
        `Пределы журналов в TIA вместе ${num(limits.limitsMb)} МБ, а на носителе около ${num(limits.capacityMb)} МБ. Он может заполниться.`,
        `The log limits in TIA add up to ${num(limits.limitsMb)} MB, but the medium holds about ${num(limits.capacityMb)} MB. It can fill up.`
      );
    }
  }

  if (flash.flashLifeApplicable && flash.estimatedFlashLifeYears < 3) {
    issues.critical(
      `Расчётный ресурс Flash ${flash.estimatedFlashLifeYears.toFixed(1)} г. Нужен промышленный носитель SLC/pSLC с защитой питания (PLP).`,
      `Estimated Flash lifespan is ${flash.estimatedFlashLifeYears.toFixed(1)} years. Use industrial SLC/pSLC media with Power-Loss Protection (PLP).`
    );
  }

  if (!specs.isPcRt && ['sd_custom_x51', 'sd_custom', 'usb_custom'].includes(medium)) {
    const nand = getEffectiveNandClass(medium, config.nandClass);
    if (nand === 'tlc' || nand === 'qlc') {
      issues.warn(
        'Выбран потребительский класс NAND (TLC/QLC) без защиты от пропадания питания. При сбое 24 В возможна порча базы SQLite.',
        'Consumer NAND (TLC/QLC) without Power-Loss Protection risks SQLite corruption during a 24 V failure.'
      );
    }
  }

  if (!specs.isPcRt && medium === 'sd_custom_x51' && storageSizeGb > 32) {
    issues.warn(
      `Слот X51, карта ${storageSizeGb} ГБ: заводской exFAT переформатируйте в NTFS или FAT32 (MBR).`,
      `Slot X51, ${storageSizeGb} GB card: reformat the factory exFAT file system to NTFS or FAT32 (MBR).`
    );
  }

  const invalidNames = logItems.filter((i) => i.name && !/^[A-Za-z0-9_.-]+$/.test(i.name));
  if (invalidNames.length > 0) {
    const list = invalidNames.map((i) => `"${i.name}"`).join(', ');
    issues.warn(
      `Имена журналов ${list} содержат кириллицу, пробелы или спецсимволы. Используйте латиницу, цифры и _.`,
      `Log names ${list} contain non-ASCII characters, spaces, or symbols. Use Latin letters, digits, and _.`
    );
  }

  if (totalTagsCount === 0 && totalEntriesPerDay === 0) {
    issues.warn(
      'Список тегов пуст. Добавьте теги процесса или включите журнал тревог.',
      'The tag list is empty. Add process tags or enable alarm logging.'
    );
  }

  const totalAlarmsPerDay = logItems
    .filter((i) => i.enabled && i.category === 'alarm')
    .reduce((sum, i) => sum + i.entriesPerDay, 0);

  return {
    totalTags: totalTagsCount,
    totalEntriesPerSec: totalRatePerSec,
    entriesPerDay: totalEntriesPerDay,
    rawSegmentMb: largest?.rawSegmentMb ?? 0,
    sqliteSegmentMb: largest?.sqliteSegmentMb ?? 0,
    totalSegments: largest?.totalSegments ?? 0,
    totalLogMb: totalStorageUsedMb,
    totalLogGb: totalStorageUsedGb,
    trafficStatus,
    rule3SegmentsValid,
    storageOccupancyPct,
    estimatedFlashLifeYears: flash.estimatedFlashLifeYears,
    flashLifeApplicable: flash.flashLifeApplicable,
    flashLifeReason: flash.flashLifeReason,
    dailyWrittenGb: flash.dailyWrittenGb,
    totalCardTbwTb: flash.totalCardTbwTb,
    peCyclesUsed: flash.peCycles,
    ratedPeCycles: flash.peCycles,
    estimatedWearPct10Y: flash.estimatedWearPct10Y,
    storageBackend,
    deviceModel: specs.model,
    maxAllowedLoggingTags: specs.maxLoggingTags,
    maxAllowedLogs: specs.maxLogs,
    sqlLdfGb: sqlLdfMb / 1024,
    sqlExpressLimitExceeded,
    totalSegmentsAllLogs,
    maxRateWarn: specs.maxRateWarn,
    maxRateCrit: specs.maxRateCrit,
    network: calculateUnifiedNetwork(networkTags),
    warnings: issues.messages,
    issues: issues.issues,
    logItems,
    totalStorageUsedMb,
    totalStorageUsedGb,
    isa18AlarmAssessment: assessIsa18(totalAlarmsPerDay),
  };
}
