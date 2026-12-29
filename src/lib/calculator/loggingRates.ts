import type {
  ComfortTag,
  LoggingMode,
  MasterLoggingTag,
  ProfessionalTag,
  UnifiedTag,
} from '../types';
import { safeCount, safeFinite } from './common';

/**
 * Write-rate model shared by the engines, the "Impact" table column, the Master Tag Hub and
 * the network estimate. Every screen must take rates from here so the numbers always agree.
 */

/** Average changes per second assumed for an on-change tag without an explicit rate. */
export const DEFAULT_ONCHANGE_RATE = 1 / 60;
/** Average triggers per second assumed for an on-demand tag without an explicit rate. */
export const DEFAULT_ONDEMAND_RATE = 0.02;
/** Share of acquisition cycles in which a value changes, used when the rate is not given. */
export const ONCHANGE_SHARE = { bool: 0.05, other: 0.2 } as const;

/** Siemens rule: cycles up to one minute go to TagLoggingFast. */
export const PRO_FAST_MAX_CYCLE_SEC = 60;

export interface SmoothingParams {
  smoothingMode?: MasterLoggingTag['smoothingMode'];
  smoothingDelta?: number;
  limitScope?: MasterLoggingTag['limitScope'];
  maxTimeSec?: number;
  minTimeSec?: number;
}

export function effectiveCycleSec(cycleSec: number | undefined, cycleFactor?: number): number {
  return Math.max(0.01, safeFinite(cycleSec, 1) * Math.max(1, safeFinite(cycleFactor, 1)));
}

/**
 * Share of records left after smoothing and limit filters.
 * These factors are engineering assumptions: the real figure depends on signal noise.
 */
export function smoothingShare(tag: SmoothingParams & { loggingMode: LoggingMode }): number {
  let factor = 1;

  switch (tag.smoothingMode) {
    case 'swinging_door': {
      const delta = Math.max(0.05, safeFinite(tag.smoothingDelta, 2));
      factor *= Math.min(0.28, Math.max(0.05, 0.12 * Math.pow(2 / delta, 0.35)));
      break;
    }
    case 'relative_value': {
      const delta = Math.max(0.1, safeFinite(tag.smoothingDelta, 1));
      factor *= 1 - Math.min(0.85, 0.3 + delta * 0.08);
      break;
    }
    case 'value': {
      const delta = Math.max(0.01, safeFinite(tag.smoothingDelta, 0.5));
      factor *= 1 - Math.min(0.8, 0.4 + Math.min(delta, 5) * 0.08);
      break;
    }
    case 'compare_values':
      if (tag.loggingMode === 'cyclic') factor *= 0.65;
      break;
    default:
      break;
  }

  switch (tag.limitScope) {
    case 'outside_limits':
    case 'outside_or_equal':
    case 'greater':
    case 'greater_or_equal':
    case 'less':
    case 'less_or_equal':
      factor *= 0.08;
      break;
    case 'within_limits':
    case 'within_or_equal':
      factor *= 0.85;
      break;
    default:
      break;
  }

  return factor;
}

/**
 * Applies smoothing, limits and the minimum / maximum time to a base write rate (records/s).
 * - Maximum time forces a record at least once per interval: rate >= 1 / max.
 * - Minimum time suppresses records that come sooner: rate <= 1 / min.
 */
export function applySmoothing(
  baseRate: number,
  tag: SmoothingParams & { loggingMode: LoggingMode }
): number {
  const base = Math.max(0, baseRate);
  let rate = base * smoothingShare(tag);
  if (tag.loggingMode === 'ondemand') return rate;

  const maxTime = Math.max(0, safeFinite(tag.maxTimeSec, 0));
  const rawMinTime = Math.max(0, safeFinite(tag.minTimeSec, 0));
  const minTime = maxTime > 0 && rawMinTime > maxTime ? maxTime : rawMinTime;

  if (maxTime > 0) {
    const forced = 1 / maxTime;
    // A cyclic tag is evaluated once per cycle and cannot be logged more often than that.
    rate = Math.max(rate, tag.loggingMode === 'cyclic' ? Math.min(forced, base) : forced);
  }
  if (minTime > 0) rate = Math.min(rate, 1 / minTime);
  return rate;
}

/** Records per second of ONE Unified tag before smoothing. */
export function unifiedBaseRate(tag: UnifiedTag): number {
  if (tag.mode === 'cyclic') return 1 / effectiveCycleSec(tag.cycleSec, tag.cycleFactor);
  if (tag.mode === 'ondemand') {
    const rate = safeFinite(tag.entriesPerSec, DEFAULT_ONDEMAND_RATE);
    return rate > 0 ? rate : DEFAULT_ONDEMAND_RATE;
  }
  return Math.max(0, safeFinite(tag.entriesPerSec, DEFAULT_ONCHANGE_RATE));
}

/** Records per second of ONE Unified tag that reach the log. */
export function unifiedLoggingRate(tag: UnifiedTag): number {
  return applySmoothing(unifiedBaseRate(tag), { ...tag, loggingMode: tag.mode });
}

/** Records per second of ONE Comfort / RT Advanced tag. */
export function comfortLoggingRate(tag: ComfortTag): number {
  if (tag.mode === 'cyclic') return 1 / effectiveCycleSec(tag.cycleSec);
  return Math.max(0, safeFinite(tag.entriesPerSec, DEFAULT_ONCHANGE_RATE));
}

/** Records per second of ONE Professional / V7 tag. */
export function proLoggingRate(tag: ProfessionalTag): number {
  return 1 / effectiveCycleSec(tag.cycleSec);
}

export function isProFastTag(tag: Pick<ProfessionalTag, 'archiveType' | 'cycleSec'>): boolean {
  return tag.archiveType
    ? tag.archiveType === 'fast'
    : effectiveCycleSec(tag.cycleSec) <= PRO_FAST_MAX_CYCLE_SEC;
}

/** Records per second of ONE master tag before smoothing. */
export function masterBaseRate(tag: MasterLoggingTag): number {
  if (tag.loggingMode === 'cyclic') return 1 / effectiveCycleSec(tag.cycleSec, tag.cycleFactor);
  const explicit = tag.changeRatePerSec;
  if (typeof explicit === 'number' && Number.isFinite(explicit) && explicit > 0) return explicit;
  if (tag.loggingMode === 'ondemand') return DEFAULT_ONDEMAND_RATE;
  const share = tag.dataType === 'Bool' ? ONCHANGE_SHARE.bool : ONCHANGE_SHARE.other;
  return share / effectiveCycleSec(tag.cycleSec, tag.cycleFactor);
}

/** Records per second of ONE master tag that reach the log. */
export function masterLoggingRate(tag: MasterLoggingTag): number {
  return applySmoothing(masterBaseRate(tag), tag);
}

export function tagCount(tag: { count?: number }): number {
  return safeCount(tag.count);
}
