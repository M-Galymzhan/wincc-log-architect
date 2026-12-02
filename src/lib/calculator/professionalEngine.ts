import {
  ProfessionalTag,
  ProfessionalConfig,
  ProfessionalResult,
  Language,
  CalculatedSqlArchiveItem,
  Isa18AlarmAssessment,
  TagDataType,
} from '../types';
import { calculateProfessionalNetwork } from './networkEngine';

const MAX_ATTACHED_SQL_SEGMENTS = 200;

function safeFinite(val: number | undefined, fallback: number): number {
  return typeof val === 'number' && Number.isFinite(val) ? val : fallback;
}

/**
 * Siemens WinCC Professional & WinCC V7/V8 SQL Server record footprint:
 * - TagLoggingFast (cycle <= 60s): compressed binary blocks (~16 B avg for Real/DInt)
 * - TagLoggingSlow (cycle > 60s): uncompressed SQL records (~32-80 B depending on DataType)
 */
export function getProDataTypeBytes(dataType?: TagDataType | string, archiveType: 'fast' | 'slow' = 'slow'): number {
  if (archiveType === 'fast') {
    switch (dataType) {
      case 'Bool':
        return 12;
      case 'Int':
        return 14;
      case 'DInt':
      case 'Real':
        return 16;
      case 'LReal':
        return 20;
      case 'String':
        return 48;
      default:
        return 16;
    }
  }

  switch (dataType) {
    case 'Bool':
      return 28;
    case 'Int':
      return 32;
    case 'DInt':
    case 'Real':
      return 36;
    case 'LReal':
      return 44;
    case 'String':
      return 80;
    default:
      return 36;
  }
}

function getSegmentPeriodDays(segmentPeriod: ProfessionalConfig['segmentPeriod']): number {
  switch (segmentPeriod) {
    case 'day':
      return 1;
    case 'week':
      return 7;
    case 'month':
    default:
      return 30;
  }
}

export function calculateProfessional(
  tags: ProfessionalTag[],
  config: ProfessionalConfig,
  lang: Language = 'ru'
): ProfessionalResult {
  const retentionDays = Math.max(1, Math.floor(safeFinite(config.retentionDays, 90)));
  const databaseHeadroomPct = Math.max(0, Math.min(200, safeFinite(config.databaseHeadroomPct, 25)));
  const factor = 1 + databaseHeadroomPct / 100;
  const diskCapacityGb = Math.max(10, safeFinite(config.diskCapacityGb, 512));
  const basePath = config.archivePath || 'C:\\WinCC_Project';
  const segmentPeriod = config.segmentPeriod || 'month';
  const periodDays = getSegmentPeriodDays(segmentPeriod);
  const segmentsPerStream = Math.max(1, Math.ceil(retentionDays / periodDays));

  let fastTagsCount = 0;
  let slowTagsCount = 0;
  let fastRatePerSec = 0;
  let slowRatePerSec = 0;
  let fastBytesPerSec = 0;
  let slowBytesPerSec = 0;

  tags.forEach((tag) => {
    const count = Math.max(0, Math.floor(safeFinite(tag.count, 0)));
    if (count === 0) return;

    const cycle = Math.max(0.01, safeFinite(tag.cycleSec, 1));
    const rate = (1 / cycle) * count;

    // Official Siemens WinCC Professional / V7 / V8 rule: Fast <= 60s (1 min), Slow > 60s
    const isFast = tag.archiveType ? tag.archiveType === 'fast' : cycle <= 60;
    const bytesPerRec = getProDataTypeBytes(tag.dataType, isFast ? 'fast' : 'slow');

    if (isFast) {
      fastTagsCount += count;
      fastRatePerSec += rate;
      fastBytesPerSec += rate * bytesPerRec;
    } else {
      slowTagsCount += count;
      slowRatePerSec += rate;
      slowBytesPerSec += rate * bytesPerRec;
    }
  });

  const fastEntriesPerDay = Math.round(fastRatePerSec * 86400);
  const slowEntriesPerDay = Math.round(slowRatePerSec * 86400);

  // Alarm Logging Calculation
  let alarmEntriesPerDay = 0;
  let alarmsPerHour = 0;

  if (config.includeAlarmLogging) {
    if (config.alarmTags && config.alarmTags.length > 0) {
      alarmEntriesPerDay = Math.round(
        config.alarmTags.reduce((acc, at) => {
          const ev = Math.max(0, safeFinite(at.eventsPerDay, 0));
          const cnt = Math.max(0, Math.floor(safeFinite(at.count, 1)));
          return acc + ev * cnt;
        }, 0)
      );
      alarmsPerHour = Number((alarmEntriesPerDay / 24).toFixed(1));
    } else {
      alarmsPerHour = Math.max(0, safeFinite(config.alarmsPerHour, 0));
      alarmEntriesPerDay = Math.round(alarmsPerHour * 24);
    }
  }
  const alarmRatePerSec = alarmEntriesPerDay / 86400;

  // Audit Trail Calculation (GMP / 21 CFR Part 11)
  let auditEntriesPerDay = 0;
  if (config.includeAudit && safeFinite(config.auditEntriesPerDay, 0) > 0) {
    auditEntriesPerDay = Math.max(0, Math.floor(safeFinite(config.auditEntriesPerDay, 0)));
  }
  const auditRatePerSec = auditEntriesPerDay / 86400;

  const totalEntriesPerDay =
    fastEntriesPerDay + slowEntriesPerDay + alarmEntriesPerDay + auditEntriesPerDay;
  const rawTotalRatePerSec = fastRatePerSec + slowRatePerSec + alarmRatePerSec + auditRatePerSec;
  const totalRatePerSec = Number(rawTotalRatePerSec.toFixed(2));

  // SQL Server MDF footprint (includes 12 MB base SQL file header per active segment)
  const perSegOverheadBytes = 12 * 1024 * 1024;
  const fastBytesTotal =
    fastEntriesPerDay > 0
      ? fastBytesPerSec * 86400 * retentionDays * factor + segmentsPerStream * perSegOverheadBytes
      : 0;
  const slowBytesTotal =
    slowEntriesPerDay > 0
      ? slowBytesPerSec * 86400 * retentionDays * factor + segmentsPerStream * perSegOverheadBytes
      : 0;
  const alarmBytesTotal =
    alarmEntriesPerDay > 0
      ? alarmEntriesPerDay * retentionDays * 192 * factor + segmentsPerStream * perSegOverheadBytes
      : 0;
  const auditBytesTotal =
    auditEntriesPerDay > 0
      ? auditEntriesPerDay * retentionDays * 500 * factor + segmentsPerStream * perSegOverheadBytes
      : 0;

  const gb = 1024 * 1024 * 1024;
  const fastDatabaseSizeGb = fastBytesTotal / gb;
  const slowDatabaseSizeGb = slowBytesTotal / gb;
  const alarmDatabaseSizeGb = alarmBytesTotal / gb;
  const auditDatabaseSizeGb = auditBytesTotal / gb;

  const totalMdfSizeGb =
    fastDatabaseSizeGb + slowDatabaseSizeGb + alarmDatabaseSizeGb + auditDatabaseSizeGb;
  const estimatedLdfSizeGb = totalMdfSizeGb * 0.25;
  const totalStorageGb = totalMdfSizeGb + estimatedLdfSizeGb;
  const storageOccupancyPct = (totalStorageGb / diskCapacityGb) * 100;

  // Required IOPS (0 when project is empty!)
  const requiredIops =
    totalEntriesPerDay === 0
      ? 0
      : Math.round(
          (Math.ceil(rawTotalRatePerSec / 10) +
            Math.ceil(alarmsPerHour / 60) +
            Math.ceil(auditRatePerSec * 2) +
            15) *
            1.5
        );

  let trafficStatus: 'safe' | 'warning' | 'critical' = 'safe';
  if (rawTotalRatePerSec > 2000) {
    trafficStatus = 'critical';
  } else if (rawTotalRatePerSec > 500) {
    trafficStatus = 'warning';
  }

  // Build Archive Items with real per-segment MDF & Express 10 GB per-segment check
  const buildArchiveItem = (
    id: string,
    name: string,
    archiveType: CalculatedSqlArchiveItem['archiveType'],
    nameRu: string,
    nameEn: string,
    totalGb: number,
    pathSuffix: string,
    descriptionRu: string,
    descriptionEn: string
  ): CalculatedSqlArchiveItem => {
    const activeSegCount = totalGb > 0 ? segmentsPerStream : 0;
    const segMdfGb = activeSegCount > 0 ? totalGb / activeSegCount : 0;
    const segLdfGb = segMdfGb * 0.25;
    return {
      id,
      name,
      archiveType,
      nameRu,
      nameEn,
      segmentPeriod,
      segmentCount: activeSegCount,
      segmentMdfGb: segMdfGb,
      segmentMdfMb: Math.round(segMdfGb * 1024),
      segmentLdfGb: segLdfGb,
      expressSegmentExceeded: config.sqlEdition === 'express' && segMdfGb > 10,
      retentionDays,
      sizeGb: totalGb,
      sizeMb: Math.round(totalGb * 1024),
      path: `${basePath}\\ArchiveManager\\${pathSuffix}`,
      descriptionRu,
      descriptionEn,
    };
  };

  const archiveItems: CalculatedSqlArchiveItem[] = [
    buildArchiveItem(
      'fast',
      'TagLoggingFast',
      'fast',
      'Архив быстрых тегов (Fast)',
      'Fast Tag Logging Archive',
      fastDatabaseSizeGb,
      'TagLoggingFast',
      'Переменные с циклом <= 1 мин (бинарное сжатие ~16 Б)',
      'Variables with cycle <= 1 min (binary compression ~16 B)'
    ),
    buildArchiveItem(
      'slow',
      'TagLoggingSlow',
      'slow',
      'Архив медленных тегов (Slow)',
      'Slow Tag Logging Archive',
      slowDatabaseSizeGb,
      'TagLoggingSlow',
      'Переменные с циклом > 1 мин (стандартные таблицы SQL)',
      'Variables with cycle > 1 min (standard SQL tables)'
    ),
  ];

  if (config.includeAlarmLogging) {
    archiveItems.push(
      buildArchiveItem(
        'alarm',
        'AlarmLogging',
        'alarm',
        'Аварийный архив (Alarm)',
        'Alarm Logging Archive',
        alarmDatabaseSizeGb,
        'AlarmLogging',
        'Журнал аварийных сообщений, предупреждений и квитирований',
        'Alarms, warnings, and operator acknowledgement log'
      )
    );
  }

  if (config.includeAudit && auditEntriesPerDay > 0) {
    archiveItems.push(
      buildArchiveItem(
        'audit',
        'AuditLogging',
        'audit',
        'Архив электронного аудита (Audit Trail)',
        'Electronic Audit Trail Archive',
        auditDatabaseSizeGb,
        'AuditLogging',
        'Электронный журнал аудита GMP (21 CFR Part 11)',
        'GMP electronic audit trail (21 CFR Part 11)'
      )
    );
  }

  const maxSegmentMdfGb = Math.max(0, ...archiveItems.map((item) => item.segmentMdfGb));
  const totalAttachedSegments = archiveItems.reduce((sum, item) => sum + item.segmentCount, 0);
  const segmentLimitExceeded = totalAttachedSegments > MAX_ATTACHED_SQL_SEGMENTS;
  // Official MS SQL Server Express limit is 10 GB PER DATABASE (.mdf segment)
  const expressLimitExceeded =
    config.sqlEdition === 'express' && archiveItems.some((item) => item.expressSegmentExceeded);

  // ISA-18.2 / EEMUA 191 Alarm Assessment (full 4-tier model)
  let isa18AlarmAssessment: Isa18AlarmAssessment | undefined = undefined;
  if (config.includeAlarmLogging && alarmEntriesPerDay > 0) {
    let status: Isa18AlarmAssessment['status'] = 'acceptable';
    let labelRu = 'Штатная нагрузка (<6 алармов/ч)';
    let labelEn = 'Acceptable (<6 alarms/hr)';
    let descRu = 'Поток в пределах нормы ISA-18.2 / EEMUA 191 (< 6 алармов/час).';
    let descEn = 'Within ISA-18.2 / EEMUA 191 target (< 6 alarms/hour).';

    if (alarmsPerHour > 30) {
      status = 'overload';
      labelRu = 'Лавина алармов (>30/ч)';
      labelEn = 'Alarm Flood (>30/hr)';
      descRu = 'Превышен порог ISA-18.2 (> 30 алармов/час). Требуется рационализация и подавление дребезга.';
      descEn = 'Exceeds ISA-18.2 Alarm Flood limit (> 30 alarms/hour). Rationalization required.';
    } else if (alarmsPerHour > 12) {
      status = 'demanding';
      labelRu = 'Высокая нагрузка (12-30/ч)';
      labelEn = 'Demanding (12-30/hr)';
      descRu = 'Интенсивность 12-30 алармов/час. Риск перегрузки оператора при инцидентах.';
      descEn = '12-30 alarms/hour. Risk of operator overload during upsets.';
    } else if (alarmsPerHour > 6) {
      status = 'manageable';
      labelRu = 'Умеренная нагрузка (6-12/ч)';
      labelEn = 'Manageable (6-12/hr)';
      descRu = '6-12 алармов/час. Рекомендуется регулярный аудит дребезжащих сигналов.';
      descEn = '6-12 alarms/hour. Periodic audit of chattering alarms recommended.';
    }

    isa18AlarmAssessment = {
      status,
      alarmsPerHour,
      totalAlarmsPerDay: alarmEntriesPerDay,
      labelRu,
      labelEn,
      descRu,
      descEn,
    };
  }

  // Warnings
  const warnings: string[] = [];

  if (expressLimitExceeded) {
    warnings.push(
      lang === 'ru'
        ? `Критично: максимальный размер одного сегмента .mdf (${maxSegmentMdfGb.toFixed(2)} GB) превышает лимит Microsoft SQL Server Express (10 GB на сегмент). Уменьшите период сегмента или перейдите на SQL Server Standard.`
        : `Critical: largest single .mdf segment (${maxSegmentMdfGb.toFixed(2)} GB) exceeds Microsoft SQL Server Express limit (10 GB per database segment). Shorten segment period or upgrade to SQL Server Standard.`
    );
  } else if (config.sqlEdition === 'express' && maxSegmentMdfGb > 8.5) {
    warnings.push(
      lang === 'ru'
        ? `Размер одного сегмента .mdf (${maxSegmentMdfGb.toFixed(2)} GB) приближается к лимиту SQL Server Express (10 GB).`
        : `Single .mdf segment size (${maxSegmentMdfGb.toFixed(2)} GB) is approaching the 10 GB SQL Server Express ceiling.`
    );
  }

  if (segmentLimitExceeded) {
    warnings.push(
      lang === 'ru'
        ? `Превышен рекомендуемый предел Siemens по числу подключённых сегментов SQL Server: ${totalAttachedSegments} (рекомендуется <= ${MAX_ATTACHED_SQL_SEGMENTS} суммарно по Fast + Slow + Alarm). Увеличьте период сегмента (неделя/месяц) или выгружайте старые сегменты в Backup.`
        : `Exceeded Siemens recommended attached SQL segments: ${totalAttachedSegments} (recommended <= ${MAX_ATTACHED_SQL_SEGMENTS} across Fast + Slow + Alarm). Increase segment period (week/month) or move older data to cold backup.`
    );
  }

  if (totalStorageGb > diskCapacityGb) {
    warnings.push(
      lang === 'ru'
        ? `Критично: суммарный объем баз данных и журнала транзакций (${totalStorageGb.toFixed(1)} GB) превышает емкость диска (${diskCapacityGb} GB).`
        : `Critical: total database and transaction log footprint (${totalStorageGb.toFixed(1)} GB) exceeds disk capacity (${diskCapacityGb} GB).`
    );
  } else if (storageOccupancyPct > 85) {
    warnings.push(
      lang === 'ru'
        ? `Базы данных займут ${storageOccupancyPct.toFixed(0)}% дискового массива. Рекомендуется увеличить объем диска.`
        : `Databases occupy ${storageOccupancyPct.toFixed(0)}% of disk capacity. Increase server disk capacity.`
    );
  }

  if (rawTotalRatePerSec > 2000) {
    warnings.push(
      lang === 'ru'
        ? `Высокая нагрузка записи в SQL Server (${totalRatePerSec.toFixed(0)} зап/с, ~${requiredIops} IOPS). Используйте NVMe SSD (RAID 10) и разнесите MDF и LDF на физически разные диски.`
        : `High SQL Server write rate (${totalRatePerSec.toFixed(0)} rec/s, ~${requiredIops} IOPS). Use NVMe SSD (RAID 10) and separate MDF/LDF onto distinct physical drives.`
    );
  }

  // Independent HDD RAID 1 IOPS check (no longer masked by `else if` behind > 2000!)
  if (requiredIops > 180 && config.storageDiskType === 'hdd_raid1') {
    warnings.push(
      lang === 'ru'
        ? `Узкое место по IOPS: требуется ~${requiredIops} IOPS, тогда как HDD RAID 1 обеспечивает 150-200 IOPS. Переведите БД на SATA/NVMe SSD.`
        : `IOPS bottleneck: required ~${requiredIops} IOPS exceeds HDD RAID 1 capacity (150-200 IOPS). Upgrade storage to SATA/NVMe SSD.`
    );
  }

  const totalTags = fastTagsCount + slowTagsCount;
  if (totalTags === 0 && totalEntriesPerDay === 0) {
    warnings.push(
      lang === 'ru'
        ? 'Список тегов пуст. Добавьте теги или включите журнал аварий для расчета БД WinCC Professional.'
        : 'Tag list is empty. Add tags or enable alarm logging to size WinCC Professional SQL databases.'
    );
  }

  return {
    fastTagsCount,
    slowTagsCount,
    fastEntriesPerDay,
    slowEntriesPerDay,
    alarmEntriesPerDay,
    auditEntriesPerDay,
    totalEntriesPerDay,
    totalRatePerSec,
    fastDatabaseSizeGb,
    slowDatabaseSizeGb,
    alarmDatabaseSizeGb,
    auditDatabaseSizeGb,
    totalMdfSizeGb,
    estimatedLdfSizeGb,
    totalStorageGb,
    storageOccupancyPct,
    requiredIops,
    trafficStatus,
    expressLimitExceeded,
    maxSegmentMdfGb,
    totalAttachedSegments,
    segmentLimitExceeded,
    archiveItems,
    network: calculateProfessionalNetwork(tags),
    warnings,
    isa18AlarmAssessment,
  };
}
