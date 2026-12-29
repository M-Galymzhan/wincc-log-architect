import {
  ProfessionalTag,
  ProfessionalConfig,
  ProfessionalResult,
  Language,
  CalculatedSqlArchiveItem,
  TagDataType,
} from '../types';
import { calculateProfessionalNetwork } from './networkEngine';
import { safeCount, safeFinite } from './common';
import { isProFastTag, proLoggingRate, tagCount } from './loggingRates';
import { assessIsa18 } from './isa18';
import { IssueCollector } from './warnings';
import { PRO_ALARM_ENTRY_BYTES, PRO_RECOMMENDED_SEGMENT_GB, getSqlDatabaseLimitGb } from './siemensLimits';

/** Attached segments that keep SQL Server responsive (SIOS 34473263). */
export const MAX_ATTACHED_SQL_SEGMENTS = 200;
const PRO_AUDIT_ENTRY_BYTES = 500;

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

  const sqlLimitGb = getSqlDatabaseLimitGb(config.sqlEdition);

  tags.forEach((tag) => {
    const count = tagCount(tag);
    if (count === 0) return;

    const rate = proLoggingRate(tag) * count;
    const isFast = isProFastTag(tag);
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
          return acc + Math.max(0, safeFinite(at.eventsPerDay, 0)) * safeCount(at.count, 1);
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
      ? alarmEntriesPerDay * retentionDays * PRO_ALARM_ENTRY_BYTES * factor + segmentsPerStream * perSegOverheadBytes
      : 0;
  const auditBytesTotal =
    auditEntriesPerDay > 0
      ? auditEntriesPerDay * retentionDays * PRO_AUDIT_ENTRY_BYTES * factor + segmentsPerStream * perSegOverheadBytes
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
      expressSegmentExceeded: segMdfGb > sqlLimitGb,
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
  // The SQL Server Express limit applies per database, i.e. per .mdf segment
  const expressLimitExceeded = archiveItems.some((item) => item.expressSegmentExceeded);

  const issues = new IssueCollector(lang);

  if (expressLimitExceeded) {
    issues.critical(
      `Самый большой сегмент .mdf (${maxSegmentMdfGb.toFixed(2)} ГБ) превышает предел SQL Server Express (${sqlLimitGb} GB на базу). Сократите период сегмента или возьмите SQL Server Standard.`,
      `The largest .mdf segment (${maxSegmentMdfGb.toFixed(2)} GB) exceeds the SQL Server Express limit (${sqlLimitGb} GB per database). Shorten the segment period or use SQL Server Standard.`
    );
  } else if (maxSegmentMdfGb > sqlLimitGb * 0.85) {
    issues.warn(
      `Сегмент .mdf (${maxSegmentMdfGb.toFixed(2)} ГБ) близок к пределу SQL Server Express (${sqlLimitGb} ГБ).`,
      `The .mdf segment (${maxSegmentMdfGb.toFixed(2)} GB) is close to the SQL Server Express limit (${sqlLimitGb} GB).`
    );
  }

  if (!expressLimitExceeded && maxSegmentMdfGb > PRO_RECOMMENDED_SEGMENT_GB) {
    issues.warn(
      `Сегмент .mdf (${maxSegmentMdfGb.toFixed(2)} ГБ) больше ${PRO_RECOMMENDED_SEGMENT_GB} ГБ, которые Siemens рекомендует для серверов PCS 7 (SIOS 34473263). Сократите период сегмента.`,
      `The .mdf segment (${maxSegmentMdfGb.toFixed(2)} GB) is larger than the ${PRO_RECOMMENDED_SEGMENT_GB} GB Siemens recommends for PCS 7 servers (SIOS 34473263). Shorten the segment period.`
    );
  }

  if (segmentLimitExceeded) {
    issues.critical(
      `Подключённых сегментов SQL Server ${totalAttachedSegments}, Siemens рекомендует не больше ${MAX_ATTACHED_SQL_SEGMENTS}. Увеличьте период сегмента или выгружайте старые сегменты в резервную копию.`,
      `Attached SQL Server segments: ${totalAttachedSegments}, Siemens recommends at most ${MAX_ATTACHED_SQL_SEGMENTS}. Increase the segment period or move older segments to a backup.`
    );
  }

  if (totalStorageGb > diskCapacityGb) {
    issues.critical(
      `Базы и журнал транзакций (${totalStorageGb.toFixed(1)} ГБ) не помещаются на диск (${diskCapacityGb} ГБ).`,
      `Databases and transaction logs (${totalStorageGb.toFixed(1)} GB) exceed the disk capacity (${diskCapacityGb} GB).`
    );
  } else if (storageOccupancyPct > 85) {
    issues.warn(
      `Базы займут ${storageOccupancyPct.toFixed(0)}% диска. Увеличьте объём массива.`,
      `The databases take ${storageOccupancyPct.toFixed(0)}% of the disk. Increase the array size.`
    );
  }

  if (rawTotalRatePerSec > 2000) {
    issues.critical(
      `Высокая нагрузка записи (${totalRatePerSec.toFixed(0)} зап/с, около ${requiredIops} IOPS). Нужны NVMe SSD (RAID 10) и разные диски для MDF и LDF.`,
      `High write load (${totalRatePerSec.toFixed(0)} rec/s, about ${requiredIops} IOPS). Use NVMe SSD (RAID 10) and separate drives for MDF and LDF.`
    );
  }

  if (requiredIops > 180 && config.storageDiskType === 'hdd_raid1') {
    issues.critical(
      `Диск не справится: нужно около ${requiredIops} IOPS, а HDD RAID 1 даёт 150-200. Перенесите базу на SSD.`,
      `The disk is a bottleneck: about ${requiredIops} IOPS are needed, HDD RAID 1 delivers 150-200. Move the database to SSD.`
    );
  }

  if (fastTagsCount + slowTagsCount === 0 && totalEntriesPerDay === 0) {
    issues.warn(
      'Список тегов пуст. Добавьте теги или включите журнал аварий.',
      'The tag list is empty. Add tags or enable alarm logging.'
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
    maxAttachedSegments: MAX_ATTACHED_SQL_SEGMENTS,
    sqlDatabaseLimitGb: sqlLimitGb,
    archiveItems,
    network: calculateProfessionalNetwork(tags),
    warnings: issues.messages,
    issues: issues.issues,
    isa18AlarmAssessment:
      config.includeAlarmLogging && alarmEntriesPerDay > 0 ? assessIsa18(alarmEntriesPerDay) : undefined,
  };
}
