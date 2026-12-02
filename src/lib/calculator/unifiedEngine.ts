import {
  UnifiedTag,
  UnifiedConfig,
  UnifiedResult,
  UnifiedDeviceModel,
  UnifiedStorageBackend,
  Language,
  Isa18AlarmAssessment,
  NandClass,
  CalculatedLogItem,
} from '../types';
import { calculateUnifiedNetwork } from './networkEngine';
import { calculateSmoothingAndLimitsFactor } from './smoothingEngine';
import { normalizeStorageMedium } from './mlfbCatalog';

function safeFinite(val: number | undefined, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

export interface UnifiedModelSpecs {
  model: UnifiedDeviceModel;
  isBasic: boolean;
  isPcRt: boolean;
  hasSdSlot: boolean;
  supportsMssql: boolean;
  maxLoggingTags: number;
  maxLogs: number;
  maxSegmentsPerLog: number;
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

  if (resolvedModel === 'pc_rt' || deviceType === 'pc_rt') {
    const isMssql = backend === 'mssql';
    return {
      model: 'pc_rt',
      isBasic: false,
      isPcRt: true,
      hasSdSlot: false,
      supportsMssql: true,
      maxLoggingTags: isMssql ? 30000 : 5000,
      maxLogs: isMssql ? 200 : 50,
      maxSegmentsPerLog: 400,
      minCycleSec: 0.5,
      maxRateWarn: isMssql ? 1500 : 300,
      maxRateCrit: isMssql ? 5000 : 500,
      labelRu: isMssql ? 'WinCC Unified PC Runtime (MS SQL Server)' : 'WinCC Unified PC Runtime (SQLite WAL)',
      labelEn: isMssql ? 'WinCC Unified PC Runtime (MS SQL Server)' : 'WinCC Unified PC Runtime (SQLite WAL)',
    };
  }

  if (resolvedModel.startsWith('ubp_')) {
    return {
      model: resolvedModel,
      isBasic: true,
      isPcRt: false,
      hasSdSlot: false,
      supportsMssql: false,
      maxLoggingTags: 50,
      maxLogs: 10,
      maxSegmentsPerLog: 400,
      minCycleSec: 0.5,
      maxRateWarn: 50,
      maxRateCrit: 100,
      labelRu: `SIMATIC Unified Basic (${resolvedModel.replace('ubp_', '').toUpperCase()})`,
      labelEn: `SIMATIC Unified Basic (${resolvedModel.replace('ubp_', '').toUpperCase()})`,
    };
  }

  return {
    model: resolvedModel,
    isBasic: false,
    isPcRt: false,
    hasSdSlot: true,
    supportsMssql: false,
    maxLoggingTags: 5000,
    maxLogs: 50,
    maxSegmentsPerLog: 400,
    minCycleSec: 0.5,
    maxRateWarn: 300,
    maxRateCrit: 500,
    labelRu: `SIMATIC Unified Comfort (${resolvedModel.replace('ucp_', '').toUpperCase()})`,
    labelEn: `SIMATIC Unified Comfort (${resolvedModel.replace('ucp_', '').toUpperCase()})`,
  };
}

export function getMediumPeCycles(storageMedium: string, nandClass?: NandClass): { peCycles: number; maxYears: number } {
  const normalized = normalizeStorageMedium(storageMedium);

  // Official Siemens SIMATIC SD Cards (SLC NAND: 60,000 P/E cycles)
  if (
    ['sd_512m', 'sd_2g', 'sd_12g', 'sd_32g', 'sd_32g_indoor', 'sd_32g_outdoor'].includes(storageMedium) ||
    ['sd_2g', 'sd_32g_indoor', 'sd_32g_outdoor'].includes(normalized)
  ) {
    // Allow sd_4g explicitly as SLC if passed by legacy Comfort tests
    return { peCycles: 60000, maxYears: 30 };
  }

  if (storageMedium === 'sd_4g') {
    return { peCycles: 60000, maxYears: 30 };
  }

  // Siemens Industrial USB FlashDrive (MLC/pSLC: 3,000 P/E cycles)
  if (storageMedium === 'usb_16g' || storageMedium === 'usb_128g') {
    return { peCycles: 3000, maxYears: 30 };
  }

  // Third-party SD (Slot X51 / Comfort SD) or USB (Port X61-X64)
  if (
    ['sd_custom', 'sd_custom_x51', 'sd_custom_x52', 'usb_custom'].includes(storageMedium) ||
    ['sd_custom', 'sd_custom_x51', 'usb_custom'].includes(normalized)
  ) {
    switch (nandClass) {
      case 'slc':
        return { peCycles: 60000, maxYears: 30 };
      case 'pslc':
        return { peCycles: 20000, maxYears: 30 };
      case 'mlc':
        return { peCycles: 3000, maxYears: 30 };
      case 'qlc':
        return { peCycles: 300, maxYears: 30 };
      case 'tlc':
      default:
        return { peCycles: 1000, maxYears: 30 };
    }
  }

  if (storageMedium === 'ssd_custom' || normalized === 'ssd_custom') {
    return { peCycles: 1500, maxYears: 50 };
  }

  return { peCycles: 1000, maxYears: 30 };
}

export function getDataTypeBytes(dataType: UnifiedTag['dataType'] | undefined, baseBytes: number = 50): number {
  const safeBase = Math.max(10, safeFinite(baseBytes, 50));
  const scale = safeBase / 50;
  switch (dataType) {
    case 'Bool':
      return Math.round(38 * scale);
    case 'Int':
      return Math.round(42 * scale);
    case 'DInt':
    case 'Real':
      return Math.round(50 * scale);
    case 'LReal':
      return Math.round(58 * scale);
    case 'String':
      return Math.round(85 * scale);
    default:
      return safeBase;
  }
}

export function calculateUnified(
  tags: UnifiedTag[],
  config: UnifiedConfig,
  lang: Language = 'ru'
): UnifiedResult {
  const storageBackend: UnifiedStorageBackend =
    config.deviceType === 'pc_rt' && config.storageBackend === 'mssql' ? 'mssql' : 'sqlite';
  const specs = getUnifiedModelSpecs(config.deviceModel, config.deviceType, storageBackend);
  const isMssql = storageBackend === 'mssql';
  const sqlEdition = config.sqlEdition || 'express';

  // 1. Sanitize inputs strictly with Number.isFinite
  const retentionDays = Math.max(1, Math.floor(safeFinite(config.retentionDays, 30)));
  const maxConfigSegmentHours = retentionDays * 24;
  const rawSegmentHours = Math.max(1, Math.floor(safeFinite(config.segmentHours, 24)));
  const segmentHours = Math.min(maxConfigSegmentHours, rawSegmentHours);
  let segmentClamped = false;

  const perEntryBytes = Math.max(10, Math.floor(safeFinite(config.perEntryBytes, 50)));
  const headroomPct = Math.max(0, Math.min(200, safeFinite(config.headroomPct, 30)));
  const factor = 1 + headroomPct / 100;
  const storageSizeGb = Math.max(0.1, safeFinite(config.storageSizeGb, 32));
  const storageCapMb = storageSizeGb * 1024;

  // 2. Data Logs Setup
  const dataLogConfigs =
    config.dataLogs && config.dataLogs.length > 0
      ? config.dataLogs
      : [{ id: 'default_data_log', name: 'Trend_Logs', enabled: true }];

  // 3. Alarm Logs Setup (respect includeAlarms === false)
  let alarmLogConfigs = config.includeAlarms === false ? [] : config.alarmLogs;
  if (config.includeAlarms !== false && !alarmLogConfigs) {
    if (safeFinite(config.alarmsPerDay, 0) > 0) {
      alarmLogConfigs = [
        {
          id: 'alarms_log',
          name: 'Alarms_log',
          entriesPerDay: Math.max(0, safeFinite(config.alarmsPerDay, 0)),
          enabled: true,
        },
      ];
    } else {
      alarmLogConfigs = [];
    }
  }
  const safeAlarmLogConfigs = alarmLogConfigs || [];

  const logItems: CalculatedLogItem[] = [];
  const enabledDataTagsForNetwork: UnifiedTag[] = [];
  let totalRatePerSec = 0;
  let totalTagsCount = 0;
  let hasSubMinCycleTag = false;

  // 4. Calculate each Data Log
  dataLogConfigs.forEach((dl, index) => {
    const assignedTags = tags.filter((tItem) => {
      if (dataLogConfigs.length === 1) return true;
      if (tItem.dataLogId) return tItem.dataLogId === dl.id;
      return index === 0;
    });

    const isEnabled = dl.enabled !== false;
    let dlRatePerSec = 0;
    let dlTagCount = 0;
    let dlWeightedBytesPerSec = 0;

    if (isEnabled) {
      assignedTags.forEach((tag) => {
        const count = Math.max(0, Math.floor(safeFinite(tag.count, 0)));
        if (count === 0) return;

        enabledDataTagsForNetwork.push(tag);

        const rawCycleSec = safeFinite(tag.cycleSec, 1);
        const cycleFactor = Math.max(1, safeFinite(tag.cycleFactor, 1));
        const effectiveCycle = Math.max(0.01, rawCycleSec * cycleFactor);

        if (tag.mode === 'cyclic' && effectiveCycle < specs.minCycleSec) {
          hasSubMinCycleTag = true;
        }

        let baseRate = 0;
        if (tag.mode === 'cyclic') {
          baseRate = 1 / effectiveCycle;
        } else if (tag.mode === 'ondemand') {
          const explicitRate = safeFinite(tag.entriesPerSec, 0.02);
          baseRate = explicitRate > 0 ? explicitRate : 0.02;
        } else {
          // onchange: honor explicit entriesPerSec (including 0)
          baseRate = Math.max(0, safeFinite(tag.entriesPerSec, 0.0167));
        }

        // Apply ONLY smoothing/limits reduction once (never re-apply loggingMode baseline!)
        const secondaryReduction = calculateSmoothingAndLimitsFactor({
          loggingMode: tag.mode,
          cycleSec: rawCycleSec > 0 ? rawCycleSec : 1,
          cycleFactor,
          smoothingMode: tag.smoothingMode || 'no_smoothing',
          smoothingDelta: tag.smoothingDelta,
          limitScope: tag.limitScope || 'no_limits',
          maxTimeSec: tag.maxTimeSec,
          minTimeSec: tag.minTimeSec,
        });

        const rate = baseRate * secondaryReduction;
        const entryBytes = getDataTypeBytes(tag.dataType, perEntryBytes);
        dlRatePerSec += rate * count;
        dlTagCount += count;
        dlWeightedBytesPerSec += rate * count * entryBytes;
      });
    }

    const dlEntriesPerDay = Math.round(dlRatePerSec * 86400);
    const dlBytesPerDay = dlWeightedBytesPerSec * 86400;
    const dlRetentionDays = Math.max(1, Math.floor(safeFinite(dl.retentionDays, retentionDays)));
    const dlMaxSegmentHours = dlRetentionDays * 24;
    const dlRawSegmentHours = Math.max(1, Math.floor(safeFinite(dl.segmentHours, rawSegmentHours)));
    const dlSegmentHours = Math.min(dlMaxSegmentHours, dlRawSegmentHours);
    if (isEnabled && dlRawSegmentHours > dlMaxSegmentHours) {
      segmentClamped = true;
    }

    const dlSegmentsPerDay = 24 / dlSegmentHours;
    const dlBytesPerSegment = dlSegmentsPerDay > 0 ? (dlBytesPerDay / dlSegmentsPerDay) * factor : 0;
    const dlRawSegmentMb = dlBytesPerSegment / (1024 * 1024);

    let dlAllocatedSegmentMb = 0;
    let dlTotalSegments = 0;
    let dlTotalLogMb = 0;
    let segmentMdfGb: number | undefined;
    let expressSegmentExceeded = false;

    if (dlEntriesPerDay > 0 && isEnabled) {
      dlTotalSegments = Math.max(1, Math.ceil((dlRetentionDays * 24) / dlSegmentHours));
      if (isMssql) {
        // MS SQL Server segment (.mdf): raw data + 12 MB SQL file header overhead
        dlAllocatedSegmentMb = Number((dlRawSegmentMb + 12).toFixed(2));
        segmentMdfGb = dlAllocatedSegmentMb / 1024;
        expressSegmentExceeded = sqlEdition === 'express' && segmentMdfGb > 10;
        dlTotalLogMb = dlAllocatedSegmentMb * dlTotalSegments;
      } else {
        // SQLite WAL: discrete 4 MB multiples, min 4 MB, circular buffer >= 3 segments
        dlAllocatedSegmentMb = Math.max(4, Math.ceil(dlRawSegmentMb / 4) * 4);
        dlTotalLogMb = dlAllocatedSegmentMb * Math.max(3, dlTotalSegments);
      }
    }

    const dlTotalLogGb = dlTotalLogMb / 1024;
    const dlOccupancyPct = (dlTotalLogMb / storageCapMb) * 100;

    logItems.push({
      id: dl.id,
      name: dl.name || `DataLog_${index + 1}`,
      category: 'data',
      categoryNameRu: 'Журнал данных (Data log)',
      categoryNameEn: 'Data log',
      tagCount: dlTagCount,
      entriesPerDay: dlEntriesPerDay,
      retentionDays: dlRetentionDays,
      segmentHours: dlSegmentHours,
      totalSegments: dlTotalSegments,
      rawSegmentMb: dlRawSegmentMb,
      sqliteSegmentMb: dlAllocatedSegmentMb,
      totalLogMb: dlTotalLogMb,
      totalLogGb: dlTotalLogGb,
      storageOccupancyPct: dlOccupancyPct,
      enabled: isEnabled,
      dailyRawBytes: isEnabled ? dlBytesPerDay : 0,
      segmentMdfGb,
      expressSegmentExceeded,
    });

    if (isEnabled) {
      totalRatePerSec += dlRatePerSec;
      totalTagsCount += dlTagCount;
    }
  });

  // 5. Calculate each Alarm Log
  safeAlarmLogConfigs.forEach((al, index) => {
    const isEnabled = al.enabled !== false;
    const matchingAlarmTags = (config.alarmTags || []).filter((at) =>
      at.alarmLogId ? at.alarmLogId === al.id : index === 0
    );
    const alarmTagsEntriesPerDay = matchingAlarmTags.reduce((sum, at) => {
      const cnt = Math.max(0, Math.floor(safeFinite(at.count, 1)));
      const ev = Math.max(0, safeFinite(at.eventsPerDay, 0));
      return sum + ev * cnt;
    }, 0);
    const totalAlarmTagCount = matchingAlarmTags.reduce(
      (sum, at) => sum + Math.max(0, Math.floor(safeFinite(at.count, 1))),
      0
    );

    const baseManualEntries = Math.max(0, Math.floor(safeFinite(al.entriesPerDay, 0)));
    const totalEventsPerDay = Math.round(alarmTagsEntriesPerDay + baseManualEntries);
    const alEntriesPerDay = isEnabled ? totalEventsPerDay : 0;

    // Average Unified alarm record ~180 B (text, timestamps, state, values)
    const alBytesPerDay = alEntriesPerDay * 180;
    const alRetentionDays = Math.max(1, Math.floor(safeFinite(al.retentionDays, retentionDays)));
    const alMaxSegmentHours = alRetentionDays * 24;
    const alRawSegmentHours = Math.max(1, Math.floor(safeFinite(al.segmentHours, rawSegmentHours)));
    const alSegmentHours = Math.min(alMaxSegmentHours, alRawSegmentHours);
    if (isEnabled && alRawSegmentHours > alMaxSegmentHours) {
      segmentClamped = true;
    }
    const alSegmentsPerDay = 24 / alSegmentHours;
    const alBytesPerSegment = alSegmentsPerDay > 0 ? (alBytesPerDay / alSegmentsPerDay) * factor : 0;
    const alRawSegmentMb = alBytesPerSegment / (1024 * 1024);

    let alAllocatedSegmentMb = 0;
    let alTotalSegments = 0;
    let alTotalLogMb = 0;
    let segmentMdfGb: number | undefined;
    let expressSegmentExceeded = false;

    if (alEntriesPerDay > 0 && isEnabled) {
      alTotalSegments = Math.max(1, Math.ceil((alRetentionDays * 24) / alSegmentHours));
      if (isMssql) {
        alAllocatedSegmentMb = Number((alRawSegmentMb + 12).toFixed(2));
        segmentMdfGb = alAllocatedSegmentMb / 1024;
        expressSegmentExceeded = sqlEdition === 'express' && segmentMdfGb > 10;
        alTotalLogMb = alAllocatedSegmentMb * alTotalSegments;
      } else {
        alAllocatedSegmentMb = Math.max(4, Math.ceil(alRawSegmentMb / 4) * 4);
        alTotalLogMb = alAllocatedSegmentMb * Math.max(3, alTotalSegments);
      }
    }

    logItems.push({
      id: al.id,
      name: al.name || `AlarmLog_${index + 1}`,
      category: 'alarm',
      categoryNameRu: 'Журнал тревог (Alarm log)',
      categoryNameEn: 'Alarm log',
      tagCount: totalAlarmTagCount,
      entriesPerDay: alEntriesPerDay,
      retentionDays: alRetentionDays,
      segmentHours: alSegmentHours,
      totalSegments: alTotalSegments,
      rawSegmentMb: alRawSegmentMb,
      sqliteSegmentMb: alAllocatedSegmentMb,
      totalLogMb: alTotalLogMb,
      totalLogGb: alTotalLogMb / 1024,
      storageOccupancyPct: (alTotalLogMb / storageCapMb) * 100,
      enabled: isEnabled,
      dailyRawBytes: isEnabled ? alBytesPerDay : 0,
      segmentMdfGb,
      expressSegmentExceeded,
    });

    if (isEnabled) {
      totalRatePerSec += alEntriesPerDay / 86400;
    }
  });

  // 6. Audit Trail (GMP / 21 CFR Part 11)
  if (config.includeAudit) {
    const auditEntriesPerDay = Math.max(0, Math.floor(safeFinite(config.auditEntriesPerDay, 0)));
    const auditBytesPerDay = auditEntriesPerDay * 250;
    const auditRetentionDays = retentionDays;
    const auditSegmentHours = segmentHours;
    if (rawSegmentHours > maxConfigSegmentHours) {
      segmentClamped = true;
    }
    const auditSegmentsPerDay = 24 / auditSegmentHours;
    const auditBytesPerSegment = auditSegmentsPerDay > 0 ? (auditBytesPerDay / auditSegmentsPerDay) * factor : 0;
    const auditRawSegmentMb = auditBytesPerSegment / (1024 * 1024);

    let auditAllocatedSegmentMb = 0;
    let auditTotalSegments = 0;
    let auditTotalLogMb = 0;
    let segmentMdfGb: number | undefined;
    let expressSegmentExceeded = false;

    if (auditEntriesPerDay > 0) {
      auditTotalSegments = Math.max(1, Math.ceil((auditRetentionDays * 24) / auditSegmentHours));
      if (isMssql) {
        auditAllocatedSegmentMb = Number((auditRawSegmentMb + 12).toFixed(2));
        segmentMdfGb = auditAllocatedSegmentMb / 1024;
        expressSegmentExceeded = sqlEdition === 'express' && segmentMdfGb > 10;
        auditTotalLogMb = auditAllocatedSegmentMb * auditTotalSegments;
      } else {
        auditAllocatedSegmentMb = Math.max(4, Math.ceil(auditRawSegmentMb / 4) * 4);
        auditTotalLogMb = auditAllocatedSegmentMb * Math.max(3, auditTotalSegments);
      }
    }

    logItems.push({
      id: 'audit_trail',
      name: 'Audit_Trail',
      category: 'audit',
      categoryNameRu: 'Электронный аудит (Audit Trail)',
      categoryNameEn: 'Audit Trail',
      entriesPerDay: auditEntriesPerDay,
      retentionDays: auditRetentionDays,
      segmentHours: auditSegmentHours,
      totalSegments: auditTotalSegments,
      rawSegmentMb: auditRawSegmentMb,
      sqliteSegmentMb: auditAllocatedSegmentMb,
      totalLogMb: auditTotalLogMb,
      totalLogGb: auditTotalLogMb / 1024,
      storageOccupancyPct: (auditTotalLogMb / storageCapMb) * 100,
      enabled: true,
      dailyRawBytes: auditBytesPerDay,
      segmentMdfGb,
      expressSegmentExceeded,
    });

    totalRatePerSec += auditEntriesPerDay / 86400;
  }

  // 7. Summary Metrics
  const activeLogItems = logItems.filter((i) => i.enabled && i.totalLogMb > 0);
  const rawTotalMdfMb = activeLogItems.reduce((acc, item) => acc + item.totalLogMb, 0);
  const sqlLdfMb = isMssql ? rawTotalMdfMb * 0.25 : 0;
  const sqlLdfGb = sqlLdfMb / 1024;
  const totalStorageUsedMb = rawTotalMdfMb + sqlLdfMb;
  const totalStorageUsedGb = totalStorageUsedMb / 1024;
  const storageOccupancyPct = (totalStorageUsedMb / storageCapMb) * 100;
  const sqlExpressLimitExceeded = isMssql && activeLogItems.some((i) => i.expressSegmentExceeded);

  const totalEntriesPerDay = Math.round(
    logItems.reduce((acc, item) => (item.enabled ? acc + item.entriesPerDay : acc), 0)
  );
  const totalEntriesPerSec = totalRatePerSec;

  const maxSegmentLog =
    activeLogItems.length > 0
      ? activeLogItems.reduce(
          (max, cur) =>
            cur.sqliteSegmentMb > max.sqliteSegmentMb ||
            (cur.sqliteSegmentMb === max.sqliteSegmentMb && cur.rawSegmentMb > max.rawSegmentMb)
              ? cur
              : max,
          activeLogItems[0]
        )
      : logItems.find((i) => i.category === 'data') || logItems[0];

  const rawSegmentMb = maxSegmentLog ? maxSegmentLog.rawSegmentMb : 0;
  const sqliteSegmentMb = maxSegmentLog ? maxSegmentLog.sqliteSegmentMb : 0;
  const totalSegments = maxSegmentLog ? maxSegmentLog.totalSegments : 0;
  const totalLogMb = totalStorageUsedMb;
  const totalLogGb = totalLogMb / 1024;

  // 8. Flash Wear & Endurance (actual written bytes * 1.5x SQLite WAL amplification, NOT 4 MB ceiling!)
  const totalDailyRawBytes = activeLogItems.reduce((acc, item) => acc + (item.dailyRawBytes || 0), 0);
  const totalDailyWriteMb = (totalDailyRawBytes * factor) / (1024 * 1024);
  const walAmplification = isMssql ? 1.25 : 1.5;
  const dailyWrittenGb = (totalDailyWriteMb * walAmplification) / 1024;

  const { peCycles, maxYears } = getMediumPeCycles(config.storageMedium, config.nandClass);
  const totalCardTbwGb = storageSizeGb * peCycles;
  const totalCardTbwTb = totalCardTbwGb / 1024;
  const estimatedWearPct10Y =
    totalCardTbwGb > 0 ? Number((((dailyWrittenGb * 365 * 10) / totalCardTbwGb) * 100).toFixed(2)) : 0;

  const isOverflow = storageOccupancyPct > 100;
  const isPcRt = specs.isPcRt;
  const hasZeroWrites = dailyWrittenGb <= 0 || totalEntriesPerDay === 0;

  let flashLifeApplicable = true;
  let flashLifeReason: 'overflow' | 'pc_rt' | 'zero_writes' | 'ok' = 'ok';

  if (isPcRt) {
    flashLifeApplicable = false;
    flashLifeReason = 'pc_rt';
  } else if (isOverflow) {
    flashLifeApplicable = false;
    flashLifeReason = 'overflow';
  } else if (hasZeroWrites) {
    flashLifeApplicable = false;
    flashLifeReason = 'zero_writes';
  }

  const estimatedFlashLifeYears = flashLifeApplicable
    ? Math.min(maxYears, totalCardTbwGb / (dailyWrittenGb * 365))
    : maxYears;

  // 9. Traffic status per model/backend limits
  let trafficStatus: 'safe' | 'warning' | 'critical' = 'safe';
  if (totalEntriesPerSec > specs.maxRateCrit) {
    trafficStatus = 'critical';
  } else if (totalEntriesPerSec > specs.maxRateWarn) {
    trafficStatus = 'warning';
  }

  // Rule of 3 segments (SQLite ring buffer)
  const rule3SegmentsValid =
    isMssql ||
    totalEntriesPerDay === 0 ||
    logItems.filter((i) => i.enabled && i.entriesPerDay > 0).every((i) => i.totalSegments >= 3);

  // 10. Warnings & Siemens System Limits
  const warnings: string[] = [];

  if (segmentClamped) {
    warnings.push(
      lang === 'ru'
        ? 'Период одного сегмента не может превышать срок хранения архива. Значение ограничено сроком хранения.'
        : 'Segment duration cannot exceed total retention. Segment duration was clamped to retention.'
    );
  }

  if (totalTagsCount > specs.maxLoggingTags) {
    warnings.push(
      lang === 'ru'
        ? `Превышен лимит тегов архивации для ${specs.labelRu}: ${totalTagsCount} из макс. ${specs.maxLoggingTags}.`
        : `Exceeded logging tag limit for ${specs.labelEn}: ${totalTagsCount} of max ${specs.maxLoggingTags}.`
    );
  }

  const enabledLogsCount = logItems.filter((i) => i.enabled).length;
  if (enabledLogsCount > specs.maxLogs) {
    warnings.push(
      lang === 'ru'
        ? `Превышено число архивов для ${specs.labelRu}: ${enabledLogsCount} из макс. ${specs.maxLogs}.`
        : `Exceeded log count for ${specs.labelEn}: ${enabledLogsCount} of max ${specs.maxLogs}.`
    );
  }

  const maxSegsAnyLog = Math.max(0, ...activeLogItems.map((i) => i.totalSegments));
  if (maxSegsAnyLog > specs.maxSegmentsPerLog) {
    warnings.push(
      lang === 'ru'
        ? `Превышен лимит сегментов в одном архиве: ${maxSegsAnyLog} (макс. ${specs.maxSegmentsPerLog} в WinCC Unified). Увеличьте период сегмента.`
        : `Exceeded max segments per log: ${maxSegsAnyLog} (max ${specs.maxSegmentsPerLog} in WinCC Unified). Increase segment duration.`
    );
  }

  if (hasSubMinCycleTag) {
    warnings.push(
      lang === 'ru'
        ? 'Обнаружен циклический тег с периодом ниже 500 мс (минимальный цикл архивации WinCC Unified по документации Siemens).'
        : 'Found a cyclic tag faster than 500 ms (the minimum WinCC Unified logging cycle per Siemens specs).'
    );
  }

  const normalizedMedium = normalizeStorageMedium(config.storageMedium);
  if (specs.isBasic && ['sd_2g', 'sd_32g_indoor', 'sd_32g_outdoor', 'sd_custom_x51', 'sd_custom'].includes(normalizedMedium)) {
    warnings.push(
      lang === 'ru'
        ? 'Панели SIMATIC Unified Basic не имеют слота SD-карт. Используйте USB-накопитель.'
        : 'SIMATIC Unified Basic panels have no SD card slot. Select a USB drive.'
    );
  }

  if (sqlExpressLimitExceeded) {
    warnings.push(
      lang === 'ru'
        ? 'Критично: размер одного сегмента SQL Server превышает предел 10 ГБ для SQL Server Express. Уменьшите период сегмента или перейдите на SQL Server Standard.'
        : 'Critical: a single SQL Server segment exceeds the 10 GB SQL Server Express limit. Shorten segment duration or upgrade to SQL Server Standard.'
    );
  }

  if (trafficStatus === 'critical') {
    warnings.push(
      lang === 'ru'
        ? specs.isPcRt && !isMssql
          ? `Нагрузка превышает ${specs.maxRateCrit} зап/с для SQLite. Переключите базу PC Runtime на Microsoft SQL Server.`
          : `Нагрузка превышает ${specs.maxRateCrit} зап/с для ${specs.labelRu}. Увеличьте циклы опроса или используйте сглаживание.`
        : specs.isPcRt && !isMssql
        ? `Load exceeds ${specs.maxRateCrit} rec/s for SQLite. Switch PC Runtime storage backend to Microsoft SQL Server.`
        : `Load exceeds ${specs.maxRateCrit} rec/s for ${specs.labelEn}. Increase acquisition cycles or enable smoothing.`
    );
  } else if (trafficStatus === 'warning') {
    warnings.push(
      lang === 'ru'
        ? `Повышенная нагрузка (${specs.maxRateWarn}-${specs.maxRateCrit} зап/с). Контролируйте загрузку CPU в Runtime.`
        : `Elevated logging load (${specs.maxRateWarn}-${specs.maxRateCrit} rec/s). Monitor Runtime CPU utilization.`
    );
  }

  if (!isMssql && totalEntriesPerDay > 0 && !rule3SegmentsValid) {
    warnings.push(
      lang === 'ru'
        ? 'Нарушено правило кольцевого буфера SQLite: срок хранения должен вмещать минимум 3 сегмента. Уменьшите период сегмента или увеличьте срок хранения.'
        : 'SQLite ring buffer rule violated: retention must span at least 3 segments. Reduce segment duration or increase retention.'
    );
  }

  if (totalEntriesPerDay > 0 && totalStorageUsedMb > storageCapMb) {
    warnings.push(
      lang === 'ru'
        ? `Критично: суммарный объем архивов (${totalStorageUsedGb.toFixed(2)} GB) превышает емкость носителя (${storageSizeGb} GB).`
        : `Critical: total archive size (${totalStorageUsedGb.toFixed(2)} GB) exceeds storage capacity (${storageSizeGb} GB).`
    );
  } else if (storageOccupancyPct > 85) {
    warnings.push(
      lang === 'ru'
        ? `Архивы занимают ${storageOccupancyPct.toFixed(0)}% емкости носителя. Выберите накопитель большего объема.`
        : `Archives occupy ${storageOccupancyPct.toFixed(0)}% of storage capacity. Choose a larger medium.`
    );
  }

  if (!specs.isPcRt && flashLifeApplicable && estimatedFlashLifeYears < 3 && totalEntriesPerDay > 0) {
    warnings.push(
      lang === 'ru'
        ? `Износ Flash-памяти: расчетный ресурс составляет ${estimatedFlashLifeYears.toFixed(1)} г. Рекомендуется промышленный носитель (SLC/pSLC) с PLP или сетевой архив (SMB/NAS).`
        : `Flash wear alert: estimated lifespan is ${estimatedFlashLifeYears.toFixed(1)} years. Use industrial SLC/pSLC media with PLP or network archiving (SMB/NAS).`
    );
  }

  if (
    !specs.isPcRt &&
    ['sd_custom_x51', 'sd_custom', 'usb_custom'].includes(normalizedMedium) &&
    (config.nandClass === 'tlc' || config.nandClass === 'qlc' || !config.nandClass)
  ) {
    warnings.push(
      lang === 'ru'
        ? 'Выбран потребительский класс NAND (TLC/QLC) без аппаратной защиты от пропадания питания (PLP). При сбое 24 В возможна порча базы SQLite WAL.'
        : 'Consumer NAND (TLC/QLC) without hardware Power-Loss Protection (PLP) risks SQLite WAL corruption during 24V power loss.'
    );
  }

  // SD Slot X51 filesystem check (Note: USB X61-X64 supports FAT32, NTFS, AND exFAT!)
  if (!specs.isPcRt && normalizedMedium === 'sd_custom_x51' && storageSizeGb > 32) {
    warnings.push(
      lang === 'ru'
        ? `Слот SD X51 (${storageSizeGb} GB): заводскую exFAT на SDXC переформатируйте в NTFS (рекомендация Siemens для SQLite WAL) или FAT32 со схемой MBR.`
        : `SD Slot X51 (${storageSizeGb} GB): reformat factory exFAT SDXC media to NTFS (Siemens recommendation for SQLite WAL) or FAT32 (MBR).`
    );
  }

  // ASCII-only log names
  const invalidNameLogs = logItems.filter((i) => i.name && !/^[A-Za-z0-9_.-]+$/.test(i.name));
  if (invalidNameLogs.length > 0) {
    const invalidNames = invalidNameLogs.map((i) => `"${i.name}"`).join(', ');
    warnings.push(
      lang === 'ru'
        ? `Имена журналов ${invalidNames} содержат кириллицу, пробелы или спецсимволы. Используйте только латиницу (A-Z, a-z, 0-9, _).`
        : `Log names ${invalidNames} contain non-ASCII characters, spaces, or special symbols. Use Latin characters (A-Z, a-z, 0-9, _) only.`
    );
  }

  if (totalTagsCount === 0 && totalEntriesPerDay === 0) {
    warnings.push(
      lang === 'ru'
        ? 'Список тегов пуст. Добавьте теги процесса или включите журнал тревог.'
        : 'Tag list is empty. Add process tags or enable alarm logging.'
    );
  }

  // ISA-18.2 / EEMUA 191 Alarm Load Assessment
  const totalAlarmEntriesPerDay = logItems
    .filter((i) => i.enabled && i.category === 'alarm')
    .reduce((sum, i) => sum + i.entriesPerDay, 0);

  const alarmsPerHour = Math.round((totalAlarmEntriesPerDay / 24) * 10) / 10;
  let isaStatus: Isa18AlarmAssessment['status'] = 'acceptable';
  let isaLabelRu = 'Штатная нагрузка (<6 алармов/ч)';
  let isaLabelEn = 'Acceptable (<6 alarms/hr)';
  let isaDescRu = 'В пределах нормы ISA-18.2 / EEMUA 191 (<= 1 аларм за 10 мин).';
  let isaDescEn = 'Within ISA-18.2 / EEMUA 191 target (<= 1 alarm per 10 min).';

  if (alarmsPerHour > 30) {
    isaStatus = 'overload';
    isaLabelRu = 'Лавина алармов (>30/ч)';
    isaLabelEn = 'Alarm Flood (>30/hr)';
    isaDescRu = 'Превышен порог ISA-18.2 (Alarm Flood). Требуется рационализация и фильтрация дребезга.';
    isaDescEn = 'Exceeds ISA-18.2 Alarm Flood threshold. Alarm rationalization and deadband filtering required.';
  } else if (alarmsPerHour > 12) {
    isaStatus = 'demanding';
    isaLabelRu = 'Высокая нагрузка (12-30/ч)';
    isaLabelEn = 'Demanding (12-30/hr)';
    isaDescRu = '2-5 алармов за 10 минут. Риск перегрузки оператора при авариях.';
    isaDescEn = '2-5 alarms per 10 min. Risk of operator overload during plant upsets.';
  } else if (alarmsPerHour > 6) {
    isaStatus = 'manageable';
    isaLabelRu = 'Умеренная нагрузка (6-12/ч)';
    isaLabelEn = 'Manageable (6-12/hr)';
    isaDescRu = '1-2 аларма за 10 минут по EEMUA 191.';
    isaDescEn = '1-2 alarms per 10 min per EEMUA 191.';
  }

  const isa18AlarmAssessment: Isa18AlarmAssessment = {
    totalAlarmsPerDay: totalAlarmEntriesPerDay,
    alarmsPerHour,
    status: isaStatus,
    labelRu: isaLabelRu,
    labelEn: isaLabelEn,
    descRu: isaDescRu,
    descEn: isaDescEn,
  };

  return {
    totalTags: totalTagsCount,
    totalEntriesPerSec,
    entriesPerDay: totalEntriesPerDay,
    rawSegmentMb,
    sqliteSegmentMb,
    totalSegments,
    totalLogMb,
    totalLogGb,
    trafficStatus,
    rule3SegmentsValid,
    storageOccupancyPct,
    estimatedFlashLifeYears,
    flashLifeApplicable,
    flashLifeReason,
    dailyWrittenGb,
    totalCardTbwTb,
    peCyclesUsed: peCycles,
    ratedPeCycles: peCycles,
    estimatedWearPct10Y,
    storageBackend,
    deviceModel: specs.model,
    maxAllowedLoggingTags: specs.maxLoggingTags,
    maxAllowedLogs: specs.maxLogs,
    sqlLdfGb,
    sqlExpressLimitExceeded,
    network: calculateUnifiedNetwork(enabledDataTagsForNetwork),
    warnings,
    logItems,
    totalStorageUsedMb,
    totalStorageUsedGb,
    isa18AlarmAssessment,
  };
}
