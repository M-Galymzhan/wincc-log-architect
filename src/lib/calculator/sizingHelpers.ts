import { ComfortLogFormat, ComfortTag, Language, ProfessionalTag, UnifiedTag } from '../types';
import { unifiedTagBytesPerSec } from './unifiedEngine';
import { getComfortDataTypeBytes } from './comfortEngine';
import { getProDataTypeBytes } from './professionalEngine';
import {
  comfortLoggingRate,
  isProFastTag,
  proLoggingRate,
  tagCount,
  unifiedBaseRate,
  unifiedLoggingRate,
} from './loggingRates';

export { getStorageMountPath } from './storagePaths';

const MB = 1024 * 1024;

/**
 * Formats hours into Siemens TIA Portal TimeSpan format: d.hh:mm:ss
 * Example: 168 -> "7.00:00:00", 24 -> "1.00:00:00", 6 -> "0.06:00:00"
 */
export function formatTiaTimeSpan(hours: number): string {
  const safeHours = Math.max(1, Math.round(Number.isFinite(hours) ? hours : 24));
  const days = Math.floor(safeHours / 24);
  const remHours = safeHours % 24;
  return `${days}.${String(remHours).padStart(2, '0')}:00:00`;
}

export function formatTiaDaysSpan(days: number): string {
  const safeDays = Math.max(1, Math.round(Number.isFinite(days) ? days : 30));
  return `${safeDays}.00:00:00`;
}

export function formatSegmentHuman(hours: number, lang: Language): string {
  const safeHours = Math.max(1, Math.round(Number.isFinite(hours) ? hours : 24));
  const d = Math.floor(safeHours / 24);
  const h = safeHours % 24;
  if (d === 0) {
    return lang === 'ru' ? `${h} ч` : `${h} h`;
  }
  if (h === 0) {
    return lang === 'ru' ? `${d} дн (${safeHours} ч)` : `${d} d (${safeHours} h)`;
  }
  return lang === 'ru' ? `${d} дн ${h} ч` : `${d} d ${h} h`;
}

const UNITS = {
  ru: { mb: 'МБ', gb: 'ГБ', tb: 'ТБ', rate: 'зап/с' },
  en: { mb: 'MB', gb: 'GB', tb: 'TB', rate: 'rec/s' },
} as const;

export function formatCompactSize(mb: number, lang: Language): string {
  const unit = UNITS[lang];
  if (!Number.isFinite(mb) || mb <= 0) return `0 ${unit.mb}`;
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} ${unit.gb}`;
  if (mb >= 10) return `${Math.round(mb)} ${unit.mb}`;
  if (mb >= 0.1) return `${mb.toFixed(1)} ${unit.mb}`;
  return `${mb.toFixed(2)} ${unit.mb}`;
}

/** Calculated size in gigabytes, always with two digits. */
export function formatGb(gb: number, lang: Language): string {
  return `${gb.toFixed(2)} ${UNITS[lang].gb}`;
}

/** Capacity of a medium as it is sold: "32 GB", "1 TB". */
export function formatCapacity(gb: number, lang: Language): string {
  return gb >= 1024 ? `${gb / 1024} ${UNITS[lang].tb}` : `${gb} ${UNITS[lang].gb}`;
}

export function rateUnit(lang: Language): string {
  return UNITS[lang].rate;
}

/**
 * Siemens TIA Portal requires Latin ASCII letters, digits, and underscores in log names.
 */
export function isValidTiaAsciiName(name: string): boolean {
  return /^[A-Za-z][A-Za-z0-9_]*$/.test(name.trim());
}

/**
 * Reverse calculation: how many days fit on the medium at the given fill level (default 85%).
 * Logs with their own retention do not follow the global setting, so their size is fixed
 * and only the rest is scaled.
 */
export function estimateMaxRetentionDays(
  storageSizeGb: number,
  scalableGb: number,
  currentRetentionDays: number,
  targetFillRatio: number = 0.85,
  fixedGb: number = 0
): number | null {
  if (
    !Number.isFinite(storageSizeGb) ||
    storageSizeGb <= 0 ||
    !Number.isFinite(scalableGb) ||
    scalableGb <= 0 ||
    !Number.isFinite(currentRetentionDays) ||
    currentRetentionDays <= 0
  ) {
    return null;
  }
  const usableGb = storageSizeGb * targetFillRatio - Math.max(0, fixedGb);
  if (usableGb <= 0) return null;
  const days = Math.floor((usableGb * currentRetentionDays) / scalableGb + 1e-9);
  return days >= 1 ? days : null;
}

export const STANDARD_SEGMENT_CANDIDATES_H = [1, 2, 4, 6, 8, 12, 24, 48, 72, 168, 336, 720];

/**
 * Auto-selects the cleanest standard segment duration (in hours) for WinCC Unified
 * satisfying 3 <= segments <= maxSegments and, for SQL Server Express, 95% of the database limit.
 */
export function recommendUnifiedSegmentHours(
  retentionDays: number,
  dailyBytesMaxLog: number,
  headroomPct: number,
  isMssql: boolean,
  /** SQL Server database limit in GB, or false when there is none. */
  sqlLimit: number | boolean,
  /** Siemens recommendation for segments of all logs, divided by the number of logs. */
  maxSegments: number = 400
): number {
  const sqlLimitGb = sqlLimit === true ? 10 : sqlLimit === false ? Infinity : sqlLimit;
  const safeDays = Math.max(1, Math.round(retentionDays || 30));
  const totalHours = safeDays * 24;
  const factor = 1 + Math.max(0, headroomPct || 0) / 100;

  const validCandidates = STANDARD_SEGMENT_CANDIDATES_H.filter((segH) => {
    if (segH > totalHours) return false;
    const segCount = Math.ceil(totalHours / segH);
    if (segCount < 3 || segCount > maxSegments) return false;
    if (isMssql && Number.isFinite(sqlLimitGb) && dailyBytesMaxLog > 0) {
      const segMdfGb =
        ((dailyBytesMaxLog * (segH / 24) * factor) / (1024 * 1024) + 12) / 1024;
      if (segMdfGb > sqlLimitGb * 0.95) return false;
    }
    return true;
  });

  if (validCandidates.length === 0) {
    // Fallback: stay within the segment count and keep at least 3 segments
    const minHours = Math.ceil(totalHours / maxSegments);
    const maxFor3 = Math.max(1, Math.floor(totalHours / 3));
    return Math.max(1, Math.min(maxFor3, Math.max(minHours, 24)));
  }

  // Prefer human-friendly periods keeping segment count in the sweet spot (10..60 segments)
  const sweetSpot = validCandidates.filter((segH) => {
    const cnt = Math.ceil(totalHours / segH);
    return cnt >= 6 && cnt <= 60;
  });

  if (sweetSpot.length > 0) {
    // Prefer 24h (1d) or 168h (7d) when available in sweet spot
    if (sweetSpot.includes(168)) return 168;
    if (sweetSpot.includes(24)) return 24;
    if (sweetSpot.includes(720)) return 720;
    return sweetSpot[sweetSpot.length - 1];
  }

  return validCandidates[validCandidates.length - 1];
}

export interface TagRowMetrics {
  ratePerSec: number;
  totalMb: number;
  hasSmoothing: boolean;
  smoothingSavedPct: number;
}

function toMb(bytesPerSec: number, retentionDays: number, headroomPct: number): number {
  const factor = 1 + Math.max(0, headroomPct || 0) / 100;
  return (bytesPerSec * 86400 * Math.max(1, retentionDays) * factor) / MB;
}

export function estimateUnifiedTagRowMetrics(
  tag: UnifiedTag,
  perEntryBytes: number,
  retentionDays: number,
  headroomPct: number
): TagRowMetrics {
  const base = unifiedBaseRate(tag);
  const rate = unifiedLoggingRate(tag);
  const hasSmoothing =
    (Boolean(tag.smoothingMode) && tag.smoothingMode !== 'no_smoothing') ||
    (Boolean(tag.limitScope) && tag.limitScope !== 'no_limits');

  return {
    ratePerSec: rate * tagCount(tag),
    totalMb: toMb(unifiedTagBytesPerSec(tag, perEntryBytes), retentionDays, headroomPct),
    hasSmoothing,
    smoothingSavedPct: base > 0 ? Math.max(0, Math.round((1 - rate / base) * 100)) : 0,
  };
}

export function estimateComfortTagRowMetrics(
  tag: ComfortTag,
  format: ComfortLogFormat,
  retentionDays: number
): TagRowMetrics {
  const rate = comfortLoggingRate(tag) * tagCount(tag);
  return {
    ratePerSec: rate,
    totalMb: toMb(rate * getComfortDataTypeBytes(tag.dataType, format), retentionDays, 0),
    hasSmoothing: false,
    smoothingSavedPct: 0,
  };
}

export function estimateProTagRowMetrics(
  tag: ProfessionalTag,
  retentionDays: number,
  headroomPct: number
): TagRowMetrics {
  const rate = proLoggingRate(tag) * tagCount(tag);
  const bytes = getProDataTypeBytes(tag.dataType, isProFastTag(tag) ? 'fast' : 'slow');
  return {
    ratePerSec: rate,
    totalMb: toMb(rate * bytes, retentionDays, headroomPct),
    hasSmoothing: false,
    smoothingSavedPct: 0,
  };
}

/** Rate for tables and KPI tiles: slow Comfort logs need more digits than "0.0". */
export function formatRate(ratePerSec: number): string {
  if (!Number.isFinite(ratePerSec) || ratePerSec <= 0) return '0';
  if (ratePerSec >= 100) return ratePerSec.toFixed(0);
  if (ratePerSec >= 1) return ratePerSec.toFixed(1);
  if (ratePerSec >= 0.01) return ratePerSec.toFixed(2);
  return ratePerSec.toFixed(4);
}
