import { CalculatedComfortLogItem, ComfortDataLogConfig, ComfortTag, createId } from '../types';
import { groupByLog } from './common';
import { comfortLoggingRate, tagCount } from './loggingRates';

export interface SplitParams {
  tags: ComfortTag[];
  retentionDays: number;
  /** Entries per log including all segments. */
  maxRecordsPerLog: number;
  /** How many data logs the device still allows. */
  maxDataLogs: number;
  /** Log segments the data logs may use together. */
  maxTotalSegments: number;
  baseName?: string;
}

/** Keeps rounding of daily record counts from pushing a full log over the limit. */
const FILL_RATIO = 0.98;
const PREFERRED_SEGMENTS_PER_LOG = 10;

export type SplitResult =
  | { ok: true; dataLogs: ComfortDataLogConfig[]; tags: ComfortTag[] }
  | {
      ok: false;
      reason: 'tag_too_fast' | 'too_many_logs';
      /** Shortest cycle one tag may have to keep the retention in its own log. */
      minCycleSec: number;
      logsNeeded: number;
    };

/**
 * Distributes tags over several logs so that every log keeps the requested retention within the
 * Siemens limit. Groups (xN rows) are divided between logs when one log cannot hold them.
 * Uses first-fit decreasing: the fastest tags are placed first.
 */
export function splitComfortTagsIntoLogs(params: SplitParams): SplitResult {
  const periodSec = Math.max(1, params.retentionDays) * 86400;
  const limit = Math.floor(params.maxRecordsPerLog * FILL_RATIO);
  const minCycleSec = Math.ceil(periodSec / limit);

  const rows = params.tags
    .map((tag, order) => ({ tag, order, records: comfortLoggingRate(tag) * periodSec, qty: tagCount(tag) }))
    .sort((a, b) => b.records - a.records);

  const totalRecords = rows.reduce((sum, row) => sum + row.records * row.qty, 0);
  const lowerBound = Math.max(1, Math.ceil(totalRecords / limit));

  if (rows.some((row) => row.qty > 0 && row.records > limit)) {
    return { ok: false, reason: 'tag_too_fast', minCycleSec, logsNeeded: lowerBound };
  }

  const bins: { free: number; parts: Map<number, number> }[] = [];
  for (const row of rows) {
    let left = row.qty;
    for (let i = 0; left > 0; i++) {
      if (i === bins.length) bins.push({ free: limit, parts: new Map() });
      const bin = bins[i];
      const fits =
        row.records > 0 ? Math.min(left, Math.floor((bin.free + 1e-6) / row.records)) : left;
      if (fits <= 0) continue;
      bin.free -= fits * row.records;
      bin.parts.set(row.order, (bin.parts.get(row.order) || 0) + fits);
      left -= fits;
      if (bins.length > params.maxDataLogs) {
        return { ok: false, reason: 'too_many_logs', minCycleSec, logsNeeded: lowerBound };
      }
    }
  }
  if (bins.length === 0) bins.push({ free: limit, parts: new Map() });

  const segmentsPerLog = Math.max(
    1,
    Math.min(PREFERRED_SEGMENTS_PER_LOG, Math.floor(params.maxTotalSegments / bins.length))
  );
  const recordsPerSegment = Math.floor(params.maxRecordsPerLog / segmentsPerLog);
  const baseName = params.baseName || 'Data_Log';
  const dataLogs: ComfortDataLogConfig[] = bins.map((_, i) => ({
    id: createId('cdl'),
    name: `${baseName}_${i + 1}`,
    recordsPerLog: recordsPerSegment,
    enabled: true,
  }));

  const tags: ComfortTag[] = [];
  params.tags.forEach((tag, order) => {
    let first = true;
    bins.forEach((bin, binIndex) => {
      const count = bin.parts.get(order);
      if (!count) return;
      tags.push({
        ...tag,
        id: first ? tag.id : createId('ct'),
        name: first || !tag.name ? tag.name : `${tag.name}_L${binIndex + 1}`,
        count,
        dataLogId: dataLogs[binIndex].id,
      });
      first = false;
    });
    if (first) tags.push({ ...tag, dataLogId: dataLogs[0].id });
  });

  return { ok: true, dataLogs, tags };
}

export interface OverflowSplitParams {
  tags: ComfortTag[];
  dataLogs: ComfortDataLogConfig[];
  /** Results of the engine for the same project. */
  items: Pick<
    CalculatedComfortLogItem,
    'id' | 'category' | 'enabled' | 'retentionDays' | 'retentionLimited' | 'recommendedLogFiles'
  >[];
  maxRecordsPerLog: number;
  maxLogs: number;
  maxTotalSegments: number;
}

/**
 * Splits only the data logs that cannot keep their retention. Other logs, and the settings of the
 * split ones (retention, format, method), stay as they are.
 */
export function splitOverflowingLogs(params: OverflowSplitParams): SplitResult {
  const limitedIds = new Set(
    params.items.filter((i) => i.category === 'data' && i.enabled && i.retentionLimited).map((i) => i.id)
  );
  const byLog = groupByLog(params.tags, params.dataLogs, (tag) => tag.dataLogId);
  const kept = params.items.filter((i) => i.enabled && !limitedIds.has(i.id));
  let logsLeft = params.maxLogs - kept.length;
  let segmentsLeft = params.maxTotalSegments - kept.reduce((sum, i) => sum + i.recommendedLogFiles, 0);

  const dataLogs: ComfortDataLogConfig[] = [];
  const replaced = new Map<string, ComfortTag[]>();
  let pending = limitedIds.size;

  for (const log of params.dataLogs) {
    const item = params.items.find((i) => i.id === log.id);
    if (!item || !limitedIds.has(log.id)) {
      dataLogs.push(log);
      continue;
    }
    pending--;
    const result = splitComfortTagsIntoLogs({
      tags: byLog.get(log.id) ?? [],
      retentionDays: item.retentionDays,
      maxRecordsPerLog: params.maxRecordsPerLog,
      // Every log still waiting needs at least one log for itself
      maxDataLogs: logsLeft - pending,
      maxTotalSegments: Math.floor(segmentsLeft / (pending + 1)),
      baseName: log.name,
    });
    if (!result.ok) return result;
    logsLeft -= result.dataLogs.length;
    segmentsLeft -= result.dataLogs.length * Math.floor(params.maxRecordsPerLog / result.dataLogs[0].recordsPerLog);
    dataLogs.push(
      ...result.dataLogs.map((part) => ({
        ...log,
        id: part.id,
        name: part.name,
        recordsPerLog: part.recordsPerLog,
        logMethod: 'segmented' as const,
      }))
    );
    replaced.set(log.id, result.tags);
  }

  const originalLog = new Map<string, string>();
  byLog.forEach((tags, logId) => tags.forEach((tag) => originalLog.set(tag.id, logId)));
  const emitted = new Set<string>();
  const tags = params.tags.flatMap((tag) => {
    const logId = originalLog.get(tag.id);
    const parts = logId ? replaced.get(logId) : undefined;
    if (!logId || !parts) return [tag];
    // The parts of a split log are written once, at the place of its first tag
    if (emitted.has(logId)) return [];
    emitted.add(logId);
    return parts;
  });
  return { ok: true, dataLogs, tags };
}
