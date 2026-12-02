import {
  ComfortTag,
  ComfortConfig,
  ComfortResult,
  ComfortDeviceModel,
  ComfortLogFormat,
  Language,
  CalculatedComfortLogItem,
  Isa18AlarmAssessment,
  ComfortAlarmLogConfig,
  TagDataType,
} from '../types';
import { calculateComfortNetwork } from './networkEngine';
import { getMediumPeCycles } from './unifiedEngine';

function safeFinite(val: number | undefined, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

export interface ComfortModelSpecs {
  model: ComfortDeviceModel;
  isPcRt: boolean;
  maxRecordsPerLog: number;
  maxLogs: number;
  maxTotalSegments: number;
  minCycleSec: number;
  maxStorageGb: number;
  maxRateWarn: number;
  maxRateCrit: number;
  labelRu: string;
  labelEn: string;
}

export function getComfortModelSpecs(
  deviceModel: ComfortDeviceModel | undefined,
  deviceType: ComfortConfig['deviceType']
): ComfortModelSpecs {
  const resolved: ComfortDeviceModel =
    deviceModel || (deviceType === 'rt_advanced' ? 'rt_advanced' : 'comfort_panel');

  if (resolved === 'rt_advanced' || deviceType === 'rt_advanced') {
    return {
      model: 'rt_advanced',
      isPcRt: true,
      maxRecordsPerLog: 500000,
      maxLogs: 100,
      maxTotalSegments: 400,
      minCycleSec: 0.5,
      maxStorageGb: Infinity,
      maxRateWarn: 100,
      maxRateCrit: 250,
      labelRu: 'WinCC Runtime Advanced (PC)',
      labelEn: 'WinCC Runtime Advanced (PC)',
    };
  }

  if (resolved === 'ktp400_comfort') {
    return {
      model: 'ktp400_comfort',
      isPcRt: false,
      maxRecordsPerLog: 10000,
      maxLogs: 10,
      maxTotalSegments: 400,
      minCycleSec: 1,
      maxStorageGb: 32,
      maxRateWarn: 15,
      maxRateCrit: 50,
      labelRu: 'SIMATIC KTP400 Comfort',
      labelEn: 'SIMATIC KTP400 Comfort',
    };
  }

  // TP/KP700 - TP/KP2200 Comfort Panel official Siemens system limit: 50,000 entries/log
  return {
    model: 'comfort_panel',
    isPcRt: false,
    maxRecordsPerLog: 50000,
    maxLogs: 50,
    maxTotalSegments: 400,
    minCycleSec: 1,
    maxStorageGb: 32,
    maxRateWarn: 15,
    maxRateCrit: 50,
    labelRu: 'SIMATIC Comfort Panel (TP/KP700-2200)',
    labelEn: 'SIMATIC Comfort Panel (TP/KP700-2200)',
  };
}

export function getComfortDataTypeBytes(dataType: TagDataType | undefined, format: ComfortLogFormat): number {
  const isRdb = format === 'rdb';
  switch (dataType) {
    case 'Bool':
      return isRdb ? 24 : 52;
    case 'Int':
      return isRdb ? 28 : 58;
    case 'DInt':
    case 'Real':
      return isRdb ? 32 : 65;
    case 'LReal':
      return isRdb ? 40 : 76;
    case 'String':
      return isRdb ? 96 : 140;
    default:
      return isRdb ? 32 : 65;
  }
}

export function calculateComfort(
  tags: ComfortTag[],
  config: ComfortConfig,
  lang: Language = 'ru'
): ComfortResult {
  const specs = getComfortModelSpecs(config.deviceModel, config.deviceType);
  const retentionDays = Math.max(1, Math.floor(safeFinite(config.retentionDays, 30)));
  const globalRawRecordsPerLog = Math.max(
    100,
    Math.floor(safeFinite(config.recordsPerLog, specs.maxRecordsPerLog))
  );
  const globalFormat: ComfortLogFormat = config.format || 'rdb';
  const globalLogMethod = config.logMethod || 'segmented';

  const rawStorageGb = safeFinite(config.storageSizeGb, 0);
  const storageCapMb =
    rawStorageGb > 0
      ? Math.max(64, rawStorageGb * 1024)
      : Math.max(64, safeFinite(config.storageMediumMb, 2048));
  const storageCapGb = storageCapMb / 1024;

  // 1. Setup Data Logs
  const dataLogConfigs =
    config.dataLogs && config.dataLogs.length > 0
      ? config.dataLogs
      : [
          {
            id: 'default_data_log',
            name: 'Data_Log_1',
            recordsPerLog: globalRawRecordsPerLog,
            logMethod: globalLogMethod,
            format: globalFormat,
            enabled: true,
          },
        ];

  // 2. Setup Alarm Logs (respect includeAlarms === false)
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
            recordsPerLog: Math.min(20000, specs.maxRecordsPerLog),
            logMethod: 'segmented',
            format: globalFormat,
            enabled: true,
          },
        ]
      : [];

  const logItems: CalculatedComfortLogItem[] = [];
  const enabledDataTagsForNetwork: ComfortTag[] = [];
  let totalRatePerSec = 0;
  let totalTagsCount = 0;
  let hasSubMinCycleTag = false;
  let dailyWrittenMb = 0;

  const defaultPath = specs.isPcRt ? 'C:\\Logs' : '\\Storage Card SD\\Logs';

  // 3. Process Data Logs
  dataLogConfigs.forEach((dl, index) => {
    const assignedTags = tags.filter((tItem) => {
      if (dataLogConfigs.length === 1) return true;
      if (tItem.dataLogId) return tItem.dataLogId === dl.id;
      return index === 0;
    });

    const isEnabled = dl.enabled !== false;
    const dlFormat: ComfortLogFormat = dl.format || globalFormat;
    let dlRatePerSec = 0;
    let dlTagCount = 0;
    let dlWeightedBytesPerSec = 0;

    if (isEnabled) {
      assignedTags.forEach((tag) => {
        const count = Math.max(0, Math.floor(safeFinite(tag.count, 0)));
        if (count === 0) return;

        enabledDataTagsForNetwork.push(tag);

        let rate = 1 / 60;
        if (tag.mode === 'cyclic') {
          const cycle = Math.max(0.01, safeFinite(tag.cycleSec, 1));
          if (cycle < specs.minCycleSec) hasSubMinCycleTag = true;
          rate = 1 / cycle;
        }
        const entryBytes = getComfortDataTypeBytes(tag.dataType, dlFormat);
        dlRatePerSec += rate * count;
        dlTagCount += count;
        dlWeightedBytesPerSec += rate * count * entryBytes;
      });
    }

    const dlEntriesPerDay = Math.round(dlRatePerSec * 86400);
    const dlAvgBytesPerRec = dlRatePerSec > 0 ? dlWeightedBytesPerSec / dlRatePerSec : getComfortDataTypeBytes('Real', dlFormat);
    const dlRetentionDays = Math.max(1, Math.floor(safeFinite(dl.retentionDays, retentionDays)));
    const dlTotalRecords = Math.round(dlEntriesPerDay * dlRetentionDays);
    const dlRawRecordsPerLog = Math.max(100, Math.floor(safeFinite(dl.recordsPerLog, globalRawRecordsPerLog)));
    const dlExceededLimit = dlRawRecordsPerLog > specs.maxRecordsPerLog;
    const dlRecordsPerLog = Math.min(specs.maxRecordsPerLog, dlRawRecordsPerLog);
    const dlMethod = dl.logMethod || globalLogMethod;

    const dlRecommendedFiles =
      isEnabled && dlTotalRecords > 0
        ? dlMethod === 'circular'
          ? 1
          : Math.max(1, Math.ceil(dlTotalRecords / dlRecordsPerLog))
        : 0;

    const dlActualRetentionDays =
      dlMethod === 'circular' && dlEntriesPerDay > 0
        ? Math.min(dlRetentionDays, dlRecordsPerLog / dlEntriesPerDay)
        : dlRetentionDays;

    const dlSingleFileSizeMb =
      isEnabled && dlTotalRecords > 0
        ? (Math.min(dlTotalRecords, dlRecordsPerLog) * dlAvgBytesPerRec) / (1024 * 1024)
        : 0;

    const dlTotalLogMb =
      isEnabled && dlTotalRecords > 0
        ? dlMethod === 'circular'
          ? dlSingleFileSizeMb
          : (dlTotalRecords * dlAvgBytesPerRec) / (1024 * 1024)
        : 0;

    if (isEnabled && dlEntriesPerDay > 0) {
      dailyWrittenMb += (dlWeightedBytesPerSec * 86400) / (1024 * 1024);
    }

    logItems.push({
      id: dl.id,
      name: dl.name || `Data_Log_${index + 1}`,
      category: 'data',
      categoryNameRu: 'Журнал значений (Data Log)',
      categoryNameEn: 'Process Value Archive',
      format: dlFormat,
      logMethod: dlMethod,
      entriesPerDay: dlEntriesPerDay,
      retentionDays: dlRetentionDays,
      actualRetentionDays: Number(dlActualRetentionDays.toFixed(2)),
      recordsPerLog: dlRecordsPerLog,
      rawRecordsPerLog: dlRawRecordsPerLog,
      maxRecordsLimit: specs.maxRecordsPerLog,
      exceededRecordsLimit: dlExceededLimit,
      recommendedLogFiles: dlRecommendedFiles,
      fileSizeMb: dlSingleFileSizeMb,
      totalLogMb: dlTotalLogMb,
      totalLogGb: dlTotalLogMb / 1024,
      storageOccupancyPct: (dlTotalLogMb / storageCapMb) * 100,
      path: defaultPath,
      enabled: isEnabled,
    });

    if (isEnabled) {
      totalRatePerSec += dlRatePerSec;
      totalTagsCount += dlTagCount;
    }
  });

  // 4. Process Alarm Logs (sum manual background + assigned alarmTags, unassigned -> first log)
  const alarmTags = config.alarmTags || [];
  alarmLogConfigs.forEach((al, index) => {
    const isEnabled = al.enabled !== false;
    const mappedAlarmTags = alarmTags.filter((at) =>
      at.alarmLogId ? at.alarmLogId === al.id : index === 0
    );
    const tagDerived = mappedAlarmTags.reduce((acc, cur) => {
      const ev = Math.max(0, safeFinite(cur.eventsPerDay, 0));
      const cnt = Math.max(0, Math.floor(safeFinite(cur.count, 1)));
      return acc + ev * cnt;
    }, 0);

    const manualEntries = Math.max(0, Math.floor(safeFinite(al.entriesPerDay, 0)));
    const alEntriesPerDay = isEnabled ? Math.round(manualEntries + tagDerived) : 0;

    const alRatePerSec = alEntriesPerDay / 86400;
    const alRetentionDays = Math.max(1, Math.floor(safeFinite(al.retentionDays, retentionDays)));
    const alTotalRecords = Math.round(alEntriesPerDay * alRetentionDays);
    const alFormat: ComfortLogFormat = al.format || globalFormat;
    // Realistic Comfort alarm record size (text, timestamp, class, ack): ~180 B RDB / ~220 B CSV
    const alBytesPerRecord = alFormat === 'rdb' ? 180 : 220;
    const alRawRecordsPerLog = Math.max(100, Math.floor(safeFinite(al.recordsPerLog, Math.min(20000, specs.maxRecordsPerLog))));
    const alExceededLimit = alRawRecordsPerLog > specs.maxRecordsPerLog;
    const alRecordsPerLog = Math.min(specs.maxRecordsPerLog, alRawRecordsPerLog);
    const alMethod = al.logMethod || 'segmented';

    const alRecommendedFiles =
      isEnabled && alTotalRecords > 0
        ? alMethod === 'circular'
          ? 1
          : Math.max(1, Math.ceil(alTotalRecords / alRecordsPerLog))
        : 0;

    const alActualRetentionDays =
      alMethod === 'circular' && alEntriesPerDay > 0
        ? Math.min(alRetentionDays, alRecordsPerLog / alEntriesPerDay)
        : alRetentionDays;

    const alSingleFileSizeMb =
      isEnabled && alTotalRecords > 0
        ? (Math.min(alTotalRecords, alRecordsPerLog) * alBytesPerRecord) / (1024 * 1024)
        : 0;

    const alTotalLogMb =
      isEnabled && alTotalRecords > 0
        ? alMethod === 'circular'
          ? alSingleFileSizeMb
          : (alTotalRecords * alBytesPerRecord) / (1024 * 1024)
        : 0;

    if (isEnabled && alEntriesPerDay > 0) {
      dailyWrittenMb += (alEntriesPerDay * alBytesPerRecord) / (1024 * 1024);
    }

    logItems.push({
      id: al.id,
      name: al.name || `Alarms_log_${index + 1}`,
      category: 'alarm',
      categoryNameRu: 'Аварийный журнал (Alarm Log)',
      categoryNameEn: 'Alarm & Event Archive',
      format: alFormat,
      logMethod: alMethod,
      entriesPerDay: alEntriesPerDay,
      retentionDays: alRetentionDays,
      actualRetentionDays: Number(alActualRetentionDays.toFixed(2)),
      recordsPerLog: alRecordsPerLog,
      rawRecordsPerLog: alRawRecordsPerLog,
      maxRecordsLimit: specs.maxRecordsPerLog,
      exceededRecordsLimit: alExceededLimit,
      recommendedLogFiles: alRecommendedFiles,
      fileSizeMb: alSingleFileSizeMb,
      totalLogMb: alTotalLogMb,
      totalLogGb: alTotalLogMb / 1024,
      storageOccupancyPct: (alTotalLogMb / storageCapMb) * 100,
      path: defaultPath,
      enabled: isEnabled,
    });

    if (isEnabled) {
      totalRatePerSec += alRatePerSec;
    }
  });

  // 4b. Process Audit Trail (GMP / 21 CFR Part 11)
  if (config.includeAudit && safeFinite(config.auditEntriesPerDay, 0) > 0) {
    const auditEntriesPerDay = Math.max(0, Math.floor(safeFinite(config.auditEntriesPerDay, 0)));
    const auditRetentionDays = retentionDays;
    const auditTotalRecords = Math.round(auditEntriesPerDay * auditRetentionDays);
    const auditFormat = globalFormat;
    const auditBytesPerRecord = 250;
    const auditRawRecordsPerLog = globalRawRecordsPerLog;
    const auditExceededLimit = auditRawRecordsPerLog > specs.maxRecordsPerLog;
    const auditRecordsPerLog = Math.min(specs.maxRecordsPerLog, auditRawRecordsPerLog);
    const auditMethod = globalLogMethod;

    const auditRecommendedFiles =
      auditTotalRecords > 0
        ? auditMethod === 'circular'
          ? 1
          : Math.max(1, Math.ceil(auditTotalRecords / auditRecordsPerLog))
        : 0;

    const auditActualRetentionDays =
      auditMethod === 'circular' && auditEntriesPerDay > 0
        ? Math.min(auditRetentionDays, auditRecordsPerLog / auditEntriesPerDay)
        : auditRetentionDays;

    const auditSingleFileSizeMb =
      auditTotalRecords > 0
        ? (Math.min(auditTotalRecords, auditRecordsPerLog) * auditBytesPerRecord) / (1024 * 1024)
        : 0;

    const auditTotalLogMb =
      auditTotalRecords > 0
        ? auditMethod === 'circular'
          ? auditSingleFileSizeMb
          : (auditTotalRecords * auditBytesPerRecord) / (1024 * 1024)
        : 0;

    dailyWrittenMb += (auditEntriesPerDay * auditBytesPerRecord) / (1024 * 1024);

    logItems.push({
      id: 'audit_trail',
      name: 'Audit_Trail',
      category: 'audit',
      categoryNameRu: 'Электронный аудит (Audit Trail)',
      categoryNameEn: 'Electronic Audit Trail',
      format: auditFormat,
      logMethod: auditMethod,
      entriesPerDay: auditEntriesPerDay,
      retentionDays: auditRetentionDays,
      actualRetentionDays: Number(auditActualRetentionDays.toFixed(2)),
      recordsPerLog: auditRecordsPerLog,
      rawRecordsPerLog: auditRawRecordsPerLog,
      maxRecordsLimit: specs.maxRecordsPerLog,
      exceededRecordsLimit: auditExceededLimit,
      recommendedLogFiles: auditRecommendedFiles,
      fileSizeMb: auditSingleFileSizeMb,
      totalLogMb: auditTotalLogMb,
      totalLogGb: auditTotalLogMb / 1024,
      storageOccupancyPct: (auditTotalLogMb / storageCapMb) * 100,
      path: defaultPath,
      enabled: true,
    });

    totalRatePerSec += auditEntriesPerDay / 86400;
  }

  // 5. Totals
  const activeLogItems = logItems.filter((i) => i.enabled && i.totalLogMb > 0);
  const totalStorageUsedMb = activeLogItems.reduce((acc, item) => acc + item.totalLogMb, 0);
  const totalStorageUsedGb = totalStorageUsedMb / 1024;
  const storageOccupancyPct = (totalStorageUsedMb / storageCapMb) * 100;

  const recordsPerDay = Math.round(
    activeLogItems.reduce((acc, item) => acc + item.entriesPerDay, 0)
  );
  const totalRecordsForPeriod = Math.round(
    activeLogItems.reduce((acc, item) => acc + item.entriesPerDay * item.actualRetentionDays, 0)
  );
  const totalSegmentsAcrossAllLogs = activeLogItems.reduce(
    (acc, item) => acc + item.recommendedLogFiles,
    0
  );

  const maxFilesLog =
    activeLogItems.length > 0
      ? activeLogItems.reduce(
          (max, cur) => (cur.recommendedLogFiles > max.recommendedLogFiles ? cur : max),
          activeLogItems[0]
        )
      : logItems[0];
  const recommendedLogFiles = maxFilesLog ? maxFilesLog.recommendedLogFiles : 0;
  const fileSizeMb = maxFilesLog ? maxFilesLog.fileSizeMb : 0;

  // 6. Flash Wear & Endurance (FAT32 ~2.0x directory update amplification on Windows CE)
  const dailyWrittenGb = (dailyWrittenMb * 2.0) / 1024;
  const mediumKey =
    config.storageMedium ||
    (storageCapGb <= 2 ? 'sd_2g' : storageCapGb <= 32 ? 'sd_32g_indoor' : 'sd_custom');
  const { peCycles, maxYears } = getMediumPeCycles(mediumKey, config.nandClass);
  const totalCardTbwGb = storageCapGb * peCycles;
  const totalCardTbwTb = totalCardTbwGb / 1024;
  const estimatedWearPct10Y =
    totalCardTbwGb > 0 ? Number((((dailyWrittenGb * 365 * 10) / totalCardTbwGb) * 100).toFixed(2)) : 0;

  const isOverflow = storageOccupancyPct > 100;
  const isPcRt = specs.isPcRt;
  const hasZeroWrites = dailyWrittenGb <= 0 || recordsPerDay === 0;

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

  // 7. Traffic Status
  let trafficStatus: 'safe' | 'warning' | 'critical' = 'safe';
  if (totalRatePerSec > specs.maxRateCrit) trafficStatus = 'critical';
  else if (totalRatePerSec > specs.maxRateWarn) trafficStatus = 'warning';

  // 8. ISA-18.2 Alarm Assessment (computed from ACTUAL calculated alarm logItems including alarmTags!)
  let isa18AlarmAssessment: Isa18AlarmAssessment | undefined = undefined;
  const totalAlarmsPerDay = logItems
    .filter((i) => i.enabled && i.category === 'alarm')
    .reduce((acc, i) => acc + i.entriesPerDay, 0);

  if (totalAlarmsPerDay > 0) {
    const alarmsPerHour = Number((totalAlarmsPerDay / 24).toFixed(1));
    let status: Isa18AlarmAssessment['status'] = 'acceptable';
    let labelRu = 'Штатная нагрузка (<6 алармов/ч)';
    let labelEn = 'Acceptable (<6 alarms/hr)';
    let descRu = '< 6 алармов/час (< 150/сут). Оператор не перегружен.';
    let descEn = '< 6 alarms/hour (< 150/day). Normal operator load.';

    if (alarmsPerHour > 30) {
      status = 'overload';
      labelRu = 'Лавина алармов (>30/ч)';
      labelEn = 'Alarm Flood (>30/hr)';
      descRu = '> 30 алармов/час (> 720/сут). Риск пропуска критических аварий.';
      descEn = '> 30 alarms/hour (> 720/day). Severe operator overload.';
    } else if (alarmsPerHour > 12) {
      status = 'demanding';
      labelRu = 'Высокая нагрузка (12-30/ч)';
      labelEn = 'Demanding (12-30/hr)';
      descRu = '12-30 алармов/час. Требуется рационализация сигналов.';
      descEn = '12-30 alarms/hour. Alarm rationalization required.';
    } else if (alarmsPerHour > 6) {
      status = 'manageable';
      labelRu = 'Умеренная нагрузка (6-12/ч)';
      labelEn = 'Manageable (6-12/hr)';
      descRu = '6-12 алармов/час. Приемлемо при нормальной работе.';
      descEn = '6-12 alarms/hour. Manageable during normal operation.';
    }

    isa18AlarmAssessment = {
      totalAlarmsPerDay,
      alarmsPerHour,
      status,
      labelRu,
      labelEn,
      descRu,
      descEn,
    };
  }

  // 9. Warnings & Real Siemens System Limits
  const warnings: string[] = [];

  // Check raw recordsPerLog BEFORE clamping against real model limit (10k / 50k / 500k)
  logItems.forEach((item) => {
    if (item.enabled && item.exceededRecordsLimit) {
      warnings.push(
        lang === 'ru'
          ? `Архив "${item.name}": задано ${item.rawRecordsPerLog.toLocaleString('ru-RU')} записей, что превышает системный лимит ${specs.labelRu} (макс. ${specs.maxRecordsPerLog.toLocaleString('ru-RU')} записей на лог). Значение ограничено лимитом.`
          : `Log "${item.name}": requested ${item.rawRecordsPerLog.toLocaleString('en-US')} records, exceeding ${specs.labelEn} limit (max ${specs.maxRecordsPerLog.toLocaleString('en-US')} entries/log). Clamped to limit.`
      );
    }

    if (item.enabled && item.logMethod === 'circular' && item.entriesPerDay > 0 && item.actualRetentionDays < item.retentionDays * 0.99) {
      const actualTextRu =
        item.actualRetentionDays < 1
          ? `${(item.actualRetentionDays * 24).toFixed(1)} ч`
          : `${item.actualRetentionDays.toFixed(1)} дн`;
      const actualTextEn =
        item.actualRetentionDays < 1
          ? `${(item.actualRetentionDays * 24).toFixed(1)} h`
          : `${item.actualRetentionDays.toFixed(1)} d`;
      warnings.push(
        lang === 'ru'
          ? `Кольцевой архив "${item.name}" перезапишется через ${actualTextRu} вместо запрошенных ${item.retentionDays} дн. Переключите режим на "Сегментированный" (Sequence).`
          : `Circular log "${item.name}" will overwrite after ${actualTextEn} instead of requested ${item.retentionDays} d. Switch to Segmented circular log.`
      );
    }

    if (item.enabled && !specs.isPcRt && item.fileSizeMb > 4096) {
      warnings.push(
        lang === 'ru'
          ? `Файл архива "${item.name}" (${(item.fileSizeMb / 1024).toFixed(2)} GB) превышает лимит одного файла FAT32 (4 GB).`
          : `Archive file "${item.name}" (${(item.fileSizeMb / 1024).toFixed(2)} GB) exceeds the 4 GB FAT32 single-file limit.`
      );
    }
  });

  if (hasSubMinCycleTag) {
    warnings.push(
      lang === 'ru'
        ? `Обнаружен тег с циклом ниже минимального для ${specs.labelRu} (${specs.minCycleSec} с).`
        : `Found a tag faster than the minimum cycle for ${specs.labelEn} (${specs.minCycleSec}s).`
    );
  }

  // Total segments across ALL logs combined (max 400 per Siemens TIA Portal spec)
  if (totalSegmentsAcrossAllLogs > specs.maxTotalSegments) {
    warnings.push(
      lang === 'ru'
        ? `Превышен суммарный лимит сегментов для ${specs.labelRu}: ${totalSegmentsAcrossAllLogs} файлов по всем архивам (макс. ${specs.maxTotalSegments}). Увеличьте цикл архивации или сократите срок хранения.`
        : `Exceeded total log segments across all logs for ${specs.labelEn}: ${totalSegmentsAcrossAllLogs} files (max ${specs.maxTotalSegments}). Increase logging cycle or reduce retention.`
    );
  }

  // Enabled logs count limit (10 KTP400, 50 Comfort, 100 RT Advanced)
  const enabledLogsCount = logItems.filter((l) => l.enabled).length;
  if (enabledLogsCount > specs.maxLogs) {
    warnings.push(
      lang === 'ru'
        ? `Превышено число архивов для ${specs.labelRu}: ${enabledLogsCount} из макс. ${specs.maxLogs}.`
        : `Exceeded maximum log count for ${specs.labelEn}: ${enabledLogsCount} of max ${specs.maxLogs}.`
    );
  }

  if (!specs.isPcRt && storageCapMb > 32768) {
    warnings.push(
      lang === 'ru'
        ? 'Ограничение Windows CE 6.0: панели SIMATIC Comfort поддерживают SDHC карты до 32 ГБ (FAT32). Карты SDXC > 32 ГБ не читаются.'
        : 'Windows CE 6.0 limit: SIMATIC Comfort Panels support SDHC cards up to 32 GB (FAT32). SDXC > 32 GB is unsupported.'
    );
  }

  if (!specs.isPcRt && totalRatePerSec > specs.maxRateCrit) {
    warnings.push(
      lang === 'ru'
        ? `Высокая нагрузка для Windows CE (> ${specs.maxRateCrit} зап/с). Возможны подтормаживания экранов панели.`
        : `High load for Windows CE (> ${specs.maxRateCrit} rec/s). Panel HMI screens may lag.`
    );
  }

  if (activeLogItems.some((l) => l.format === 'csv') && recordsPerDay > 0) {
    warnings.push(
      lang === 'ru'
        ? 'Формат CSV занимает примерно в 2 раза больше места, чем RDB, и сильнее изнашивает SD-карту. Для эксплуатации рекомендуется бинарный RDB.'
        : 'CSV uses ~2x more storage than RDB and accelerates FAT32 SD wear. Binary RDB is recommended for production.'
    );
  }

  if (totalStorageUsedMb > storageCapMb && recordsPerDay > 0) {
    warnings.push(
      lang === 'ru'
        ? `Критично: суммарный объем архивов (${totalStorageUsedMb > 1024 ? `${totalStorageUsedGb.toFixed(2)} GB` : `${totalStorageUsedMb.toFixed(0)} MB`}) превышает емкость носителя (${storageCapGb.toFixed(1)} GB).`
        : `Critical: total archives size (${totalStorageUsedMb > 1024 ? `${totalStorageUsedGb.toFixed(2)} GB` : `${totalStorageUsedMb.toFixed(0)} MB`}) exceeds storage capacity (${storageCapGb.toFixed(1)} GB).`
    );
  } else if (storageOccupancyPct > 85) {
    warnings.push(
      lang === 'ru'
        ? `Архивы займут ${storageOccupancyPct.toFixed(0)}% емкости карты памяти. Выберите носитель большего объема.`
        : `Archives occupy ${storageOccupancyPct.toFixed(0)}% of card capacity. Choose a larger card.`
    );
  }

  if (totalTagsCount === 0 && recordsPerDay === 0) {
    warnings.push(
      lang === 'ru'
        ? 'Список тегов пуст. Добавьте теги, аварийные архивы или Audit Trail для расчета.'
        : 'Tag list is empty. Add tags, alarm logs, or Audit Trail to calculate.'
    );
  }

  return {
    totalTags: totalTagsCount,
    entriesPerSec: totalRatePerSec,
    recordsPerDay,
    totalRecordsForPeriod,
    recommendedLogFiles,
    fileSizeMb,
    totalArchiveSizeMb: totalStorageUsedMb,
    totalArchiveSizeGb: totalStorageUsedGb,
    storageOccupancyPct,
    trafficStatus,
    network: calculateComfortNetwork(enabledDataTagsForNetwork),
    warnings,
    logItems,
    totalStorageUsedMb,
    totalStorageUsedGb,
    dailyWrittenGb,
    estimatedFlashLifeYears,
    flashLifeApplicable,
    flashLifeReason,
    totalCardTbwTb,
    peCyclesUsed: peCycles,
    ratedPeCycles: peCycles,
    estimatedWearPct10Y,
    deviceModel: specs.model,
    modelMaxRecordsPerLog: specs.maxRecordsPerLog,
    totalSegmentsAcrossAllLogs,
    maxAllowedTotalSegments: specs.maxTotalSegments,
    isa18AlarmAssessment,
  };
}
