import type { CalculatedLogItem, Language, UnifiedConfig, UnifiedTag } from '../types';
import { formatRetention, resolveLogId } from './common';
import { effectiveCycleSec, tagCount } from './loggingRates';
import { calculateUnified } from './unifiedEngine';

export interface WorstCase {
  /** Size of the log when every tag writes as often as its settings allow. */
  sizeMb: number;
  /** One segment of it. */
  segmentMb: number;
  /** Tags whose settings do not limit the rate; they count with the usual rate. */
  unlimitedTags: number;
}

/**
 * Highest rate the settings of a tag allow, records/s. A cyclic tag writes once per cycle when
 * smoothing drops nothing, an on-change tag once per minimum time. Undefined: no upper limit.
 */
export function worstLoggingRate(tag: UnifiedTag): number | undefined {
  const perMinTime = tag.minTimeSec && tag.minTimeSec > 0 ? 1 / tag.minTimeSec : Infinity;
  if (tag.mode === 'cyclic') return Math.min(1 / effectiveCycleSec(tag.cycleSec, tag.cycleFactor), perMinTime);
  return tag.mode === 'onchange' && perMinTime < Infinity ? perMinTime : undefined;
}

/**
 * Worst case of the data logs by log id. The reserve is left out: it covers an uncertain rate,
 * and here the rate is already the highest one.
 */
export function worstCaseLogs(tags: UnifiedTag[], config: UnifiedConfig): Map<string, WorstCase> {
  const logs = config.dataLogs?.length ? config.dataLogs : [{ id: 'default_data_log' }];
  const unlimited = new Map<string, number>();
  const busiest = tags.map((tag): UnifiedTag => {
    const rate = worstLoggingRate(tag);
    if (rate === undefined) {
      const id = resolveLogId(tag.dataLogId, logs) ?? '';
      unlimited.set(id, (unlimited.get(id) ?? 0) + tagCount(tag));
      return tag;
    }
    return {
      ...tag,
      mode: 'onchange',
      entriesPerSec: rate,
      smoothingMode: undefined,
      limitScope: undefined,
      minTimeSec: undefined,
      maxTimeSec: undefined,
    };
  });
  return new Map(
    calculateUnified(busiest, { ...config, headroomPct: 0 })
      .logItems.filter((log) => log.category === 'data' && log.enabled && log.entriesPerDay > 0)
      .map((log) => [log.id, { sizeMb: log.totalLogMb, segmentMb: log.sqliteSegmentMb, unlimitedTags: unlimited.get(log.id) ?? 0 }])
  );
}

/** Log items sized for the worst case where it is larger than the usual load. */
export function withWorstCase(logItems: CalculatedLogItem[], worst: Map<string, WorstCase>): CalculatedLogItem[] {
  return logItems.map((item) => {
    const largest = worst.get(item.id);
    return largest && largest.sizeMb > item.totalLogMb
      ? { ...item, totalLogMb: largest.sizeMb, sqliteSegmentMb: Math.max(item.sqliteSegmentMb, largest.segmentMb) }
      : item;
  });
}

/** Line under a log: its worst case against the limit. Empty when it adds nothing to the usual size. */
export function describeWorstCase(
  worst: WorstCase | undefined,
  log: { neededMb: number; limitMb?: number; retentionDays: number },
  lang: Language
): { text: string; tooSmall: boolean } | null {
  if (!worst) return null;
  const isRu = lang === 'ru';
  const num = (value: number) => Math.round(value).toLocaleString(isRu ? 'ru-RU' : 'en-US');
  const isLarger = worst.sizeMb > log.neededMb;
  const tooSmall = isLarger && log.limitMb !== undefined && log.limitMb < worst.sizeMb;
  const parts: string[] = [];
  if (isLarger) {
    parts.push(
      isRu
        ? `В худшем случае, когда теги пишут так часто, как позволяют настройки, нужно ${num(worst.sizeMb)} МБ.`
        : `In the worst case, with tags writing as often as their settings allow, it takes ${num(worst.sizeMb)} MB.`
    );
    if (tooSmall) {
      const kept = (log.retentionDays * log.limitMb!) / worst.sizeMb;
      parts.push(
        isRu ? `Тогда сохранится около ${formatRetention(kept, 'ru')}.` : `Then about ${formatRetention(kept, 'en')} will be kept.`
      );
    } else if (log.limitMb !== undefined) {
      parts.push(isRu ? 'Предела хватит.' : 'The limit is large enough.');
    }
  }
  if (worst.unlimitedTags > 0) {
    parts.push(
      isRu
        ? `Тегов, частоту которых настройки не ограничивают: ${num(worst.unlimitedTags)}. Помогает сглаживание с Min. time.`
        : `Tags whose settings do not limit the rate: ${num(worst.unlimitedTags)}. Smoothing with a Min. time sets a limit.`
    );
  }
  return parts.length > 0 ? { text: parts.join(' '), tooSmall } : null;
}
