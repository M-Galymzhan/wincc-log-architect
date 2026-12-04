import {
  ComfortLogFormat,
  ComfortTag,
  Language,
  ProfessionalTag,
  StorageMediumKey,
  UnifiedTag,
} from '../types';
import { getDataTypeBytes } from './unifiedEngine';
import { getComfortDataTypeBytes } from './comfortEngine';
import { calculateSmoothingAndLimitsFactor } from './smoothingEngine';
import { normalizeStorageMedium } from './mlfbCatalog';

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

export function formatCompactSize(mb: number): string {
  if (!Number.isFinite(mb) || mb <= 0) return '0 MB';
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  if (mb >= 10) return `${Math.round(mb)} MB`;
  return `${mb.toFixed(1)} MB`;
}

/**
 * Siemens TIA Portal requires Latin ASCII letters, digits, and underscores in log names.
 */
export function isValidTiaAsciiName(name: string): boolean {
  return /^[A-Za-z][A-Za-z0-9_]*$/.test(name.trim());
}

export function getStorageMountPath(
  platform: 'unified' | 'comfort',
  medium: StorageMediumKey | undefined,
  isPcRt: boolean,
  isMssql: boolean = false
): string {
  const normalized = normalizeStorageMedium(medium);
  const isUsb = normalized === 'usb_16g' || normalized === 'usb_custom';

  if (platform === 'unified') {
    if (isPcRt) {
      return isMssql
        ? 'Microsoft SQL Server (WinCC Unified RT)'
        : 'C:\\ProgramData\\Siemens\\Automation\\LogData';
    }
    return isUsb ? '/media/simatic/X61' : '/media/simatic/X51';
  }

  if (isPcRt) return 'C:\\Logs';
  return isUsb ? '\\Storage Card USB\\Logs' : '\\Storage Card SD\\Logs';
}

/**
 * Reverse calculation: estimates maximum retention days that fit on the current storage medium
 * while keeping a wear-leveling / OS safety margin (default 85% max occupancy).
 */
export function estimateMaxRetentionDays(
  storageSizeGb: number,
  currentTotalGb: number,
  currentRetentionDays: number,
  targetFillRatio: number = 0.85
): number | null {
  if (
    !Number.isFinite(storageSizeGb) ||
    storageSizeGb <= 0 ||
    !Number.isFinite(currentTotalGb) ||
    currentTotalGb <= 0 ||
    !Number.isFinite(currentRetentionDays) ||
    currentRetentionDays <= 0
  ) {
    return null;
  }
  const usableGb = storageSizeGb * targetFillRatio;
  const gbPerDay = currentTotalGb / currentRetentionDays;
  if (gbPerDay <= 0) return null;
  return Math.max(1, Math.floor(usableGb / gbPerDay + 1e-9));
}

const STANDARD_SEGMENT_CANDIDATES_H = [1, 2, 4, 6, 8, 12, 24, 48, 72, 168, 336, 720];

/**
 * Auto-selects the cleanest standard segment duration (in hours) for WinCC Unified
 * satisfying 3 <= segments <= 400 and (for SQL Express) single-segment MDF < 9.5 GB.
 */
export function recommendUnifiedSegmentHours(
  retentionDays: number,
  dailyBytesMaxLog: number,
  headroomPct: number,
  isMssql: boolean,
  isExpress: boolean
): number {
  const safeDays = Math.max(1, Math.round(retentionDays || 30));
  const totalHours = safeDays * 24;
  const factor = 1 + Math.max(0, headroomPct || 0) / 100;

  const validCandidates = STANDARD_SEGMENT_CANDIDATES_H.filter((segH) => {
    if (segH > totalHours) return false;
    const segCount = Math.ceil(totalHours / segH);
    if (segCount < 3 || segCount > 400) return false;
    if (isMssql && isExpress && dailyBytesMaxLog > 0) {
      const segMdfGb =
        ((dailyBytesMaxLog * (segH / 24) * factor) / (1024 * 1024) + 12) / 1024;
      if (segMdfGb > 9.5) return false;
    }
    return true;
  });

  if (validCandidates.length === 0) {
    // Fallback: guarantee <= 400 segments and >= 3 segments
    const minFor400 = Math.ceil(totalHours / 400);
    const maxFor3 = Math.max(1, Math.floor(totalHours / 3));
    return Math.max(1, Math.min(maxFor3, Math.max(minFor400, 24)));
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

export function estimateUnifiedTagRowMetrics(
  tag: UnifiedTag,
  perEntryBytes: number,
  retentionDays: number,
  headroomPct: number
): TagRowMetrics {
  const count = Math.max(0, Math.floor(tag.count || 0));
  const cycleSec = Math.max(0.01, tag.cycleSec || 1);
  const cycleFactor = Math.max(1, tag.cycleFactor || 1);
  const baseRate =
    tag.mode === 'cyclic'
      ? 1 / (cycleSec * cycleFactor)
      : Math.max(0, tag.entriesPerSec || 0);
  const smoothFactor = calculateSmoothingAndLimitsFactor({
    loggingMode: tag.mode,
    cycleSec,
    cycleFactor,
    smoothingMode: tag.smoothingMode,
    smoothingDelta: tag.smoothingDelta,
    limitScope: tag.limitScope,
    maxTimeSec: tag.maxTimeSec,
    minTimeSec: tag.minTimeSec,
  });
  const effectiveRate = baseRate * smoothFactor * count;
  const bytesPerRec = getDataTypeBytes(tag.dataType, perEntryBytes);
  const factor = 1 + Math.max(0, headroomPct || 0) / 100;
  const totalBytes = effectiveRate * 86400 * Math.max(1, retentionDays) * bytesPerRec * factor;
  const hasSmoothing =
    (Boolean(tag.smoothingMode) && tag.smoothingMode !== 'no_smoothing') ||
    (Boolean(tag.limitScope) && tag.limitScope !== 'no_limits');

  return {
    ratePerSec: effectiveRate,
    totalMb: totalBytes / (1024 * 1024),
    hasSmoothing,
    smoothingSavedPct: Math.max(0, Math.round((1 - smoothFactor) * 100)),
  };
}

export function estimateComfortTagRowMetrics(
  tag: ComfortTag,
  format: ComfortLogFormat,
  retentionDays: number
): TagRowMetrics {
  const count = Math.max(0, Math.floor(tag.count || 0));
  const cycleSec = Math.max(0.5, tag.cycleSec || 1);
  const rate = tag.mode === 'cyclic' ? (1 / cycleSec) * count : 0.2 * count;
  const bytesPerRec = getComfortDataTypeBytes(tag.dataType, format);
  const totalBytes = rate * 86400 * Math.max(1, retentionDays) * bytesPerRec;
  return {
    ratePerSec: rate,
    totalMb: totalBytes / (1024 * 1024),
    hasSmoothing: false,
    smoothingSavedPct: 0,
  };
}

export function estimateProTagRowMetrics(
  tag: ProfessionalTag,
  retentionDays: number,
  headroomPct: number
): TagRowMetrics {
  const count = Math.max(0, Math.floor(tag.count || 0));
  const cycleSec = Math.max(0.1, tag.cycleSec || 1);
  const rate = (1 / cycleSec) * count;
  const isFast = cycleSec <= 60;
  const bytesPerRec = isFast ? 16 : tag.dataType === 'String' ? 80 : 32;
  const factor = 1 + Math.max(0, headroomPct || 0) / 100;
  const totalBytes = rate * 86400 * Math.max(1, retentionDays) * bytesPerRec * factor;
  return {
    ratePerSec: rate,
    totalMb: totalBytes / (1024 * 1024),
    hasSmoothing: false,
    smoothingSavedPct: 0,
  };
}
