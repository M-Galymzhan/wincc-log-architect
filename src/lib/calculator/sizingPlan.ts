import type {
  ComfortConfig,
  ComfortResult,
  ComfortTag,
  UnifiedConfig,
  UnifiedResult,
  UnifiedTag,
} from '../types';
import { calculateComfort, getComfortModelSpecs } from './comfortEngine';
import { effectiveCycleSec, tagCount } from './loggingRates';
import { splitOverflowingLogs } from './logSplitter';
import { getSqlDatabaseLimitGb } from './siemensLimits';
import { STANDARD_SEGMENT_CANDIDATES_H, recommendUnifiedSegmentHours } from './sizingHelpers';
import { calculateUnified, getUnifiedModelSpecs } from './unifiedEngine';

/**
 * Reverse calculation: the retention is given, the settings are searched for. Every candidate is
 * sized by the normal engines, so a plan and the calculator can never disagree.
 */

/** Share of the medium a plan may fill. */
export const PLAN_FILL_RATIO = 0.85;

export type PlanBlocker = 'storage' | 'rate' | 'log_limit' | 'segments' | 'log_count' | 'tag_count';

export interface SizingPlan<Tag, Config> {
  ok: boolean;
  /** Project data with the plan applied; the last attempt when `ok` is false. */
  tags: Tag[];
  config: Config;
  /** Tags that were slowed down to `cycleSec`; 0 when the wanted cycles are kept. */
  slowedTags: number;
  cycleSec: number;
  /** Why the wanted cycles do not work, or why nothing works when `ok` is false. */
  blockers: PlanBlocker[];
  /** Medium needed to keep the wanted cycles, when its size is the only obstacle. */
  storageGbForWantedCycles: number | null;
  usedMb: number;
  occupancyPct: number;
  ratePerSec: number;
  dataLogCount: number;
  /** Data logs with their own retention, which the plan leaves alone. */
  ownRetentionLogs: string[];
}

/** Cycles that a TIA project knows, or that are a whole multiple of T10s in Unified. */
const UNIFIED_CYCLES_SEC = [0.5, 1, 2, 5, 10, 20, 30, 60, 120, 300, 600, 1800, 3600];
const COMFORT_CYCLES_SEC = [1, 2, 5, 10, 60, 300, 600, 3600];

interface Attempt<Tag, Config, Result> {
  tags: Tag[];
  config: Config;
  result: Result;
  blockers: PlanBlocker[];
}

type SizedResult = Pick<UnifiedResult, 'totalStorageUsedMb' | 'totalStorageUsedGb' | 'storageOccupancyPct'>;

function slowDown<Tag extends { mode: string; cycleSec: number; cycleFactor?: number; count: number }>(
  tags: Tag[],
  minCycleSec: number
): { tags: Tag[]; slowed: number } {
  let slowed = 0;
  const next = tags.map((tag) => {
    if (tag.mode !== 'cyclic' || effectiveCycleSec(tag.cycleSec, tag.cycleFactor) >= minCycleSec) return tag;
    slowed += tagCount(tag);
    return { ...tag, cycleSec: minCycleSec, cycleFactor: undefined, entriesPerSec: 1 / minCycleSec };
  });
  return { tags: next, slowed };
}

function search<
  Tag extends { mode: string; cycleSec: number; cycleFactor?: number; count: number },
  Config extends { retentionDays: number; dataLogs?: { name: string; enabled: boolean; retentionDays?: number }[] },
  Result extends SizedResult,
>(
  tags: Tag[],
  cycles: number[],
  attempt: (tags: Tag[]) => Attempt<Tag, Config, Result>,
  rateOf: (result: Result) => number
): SizingPlan<Tag, Config> {
  let first: Attempt<Tag, Config, Result> | undefined;
  let last: { attempt: Attempt<Tag, Config, Result>; slowed: number; cycleSec: number } | undefined;

  for (const cycleSec of cycles) {
    const slower = slowDown(tags, cycleSec);
    // A step that changes no tag repeats the previous result
    if (last && slower.slowed === 0) continue;
    const current = attempt(slower.tags);
    first ??= current;
    last = { attempt: current, slowed: slower.slowed, cycleSec };
    if (current.blockers.length === 0 || current.blockers.includes('tag_count')) break;
  }

  const { attempt: found, slowed, cycleSec } = last!;
  const ok = found.blockers.length === 0;
  const wanted = first!;
  const logs = (found.config.dataLogs ?? []).filter((log) => log.enabled !== false);
  return {
    ok,
    tags: found.tags,
    config: found.config,
    slowedTags: slowed,
    cycleSec,
    blockers: ok ? wanted.blockers : found.blockers,
    storageGbForWantedCycles:
      wanted.blockers.length === 1 && wanted.blockers[0] === 'storage'
        ? Math.ceil(wanted.result.totalStorageUsedGb / PLAN_FILL_RATIO)
        : null,
    usedMb: found.result.totalStorageUsedMb,
    occupancyPct: found.result.storageOccupancyPct,
    ratePerSec: rateOf(found.result),
    dataLogCount: Math.max(1, logs.length),
    ownRetentionLogs: logs
      .filter((log) => log.retentionDays !== undefined && log.retentionDays !== found.config.retentionDays)
      .map((log) => log.name),
  };
}

/** `config` holds the wanted retention and the medium; its segment periods are replaced. */
export function planUnified(tags: UnifiedTag[], config: UnifiedConfig): SizingPlan<UnifiedTag, UnifiedConfig> {
  const isMssql = config.deviceType === 'pc_rt' && config.storageBackend === 'mssql';
  const specs = getUnifiedModelSpecs(config.deviceModel, config.deviceType, isMssql ? 'mssql' : 'sqlite');
  const withSegment = (segmentHours: number): UnifiedConfig => ({
    ...config,
    segmentHours,
    dataLogs: config.dataLogs?.map((log) => ({ ...log, segmentHours: undefined })),
    alarmLogs: config.alarmLogs?.map((log) => ({ ...log, segmentHours: undefined })),
  });

  const attempt = (candidate: UnifiedTag[]): Attempt<UnifiedTag, UnifiedConfig, UnifiedResult> => {
    const size = (segmentHours: number) => {
      const nextConfig = withSegment(segmentHours);
      const result = calculateUnified(candidate, nextConfig);
      const blockers: PlanBlocker[] = [];
      if (!specs.isPcRt && result.totalTags > specs.maxLoggingTags) blockers.push('tag_count');
      if (result.totalEntriesPerSec > specs.maxRateCrit) blockers.push('rate');
      if (result.logItems.some((log) => log.enabled && (log.logLimitExceeded || log.expressSegmentExceeded))) {
        blockers.push('log_limit');
      }
      if (result.totalSegmentsAllLogs > specs.recommendedSegments) blockers.push('segments');
      if (result.storageOccupancyPct > PLAN_FILL_RATIO * 100) blockers.push('storage');
      return { tags: candidate, config: nextConfig, result, blockers };
    };

    const probe = calculateUnified(candidate, withSegment(24));
    const activeLogs = probe.logItems.filter((log) => log.enabled && log.entriesPerDay > 0).length;
    const recommended = recommendUnifiedSegmentHours(
      config.retentionDays,
      Math.max(0, ...probe.logItems.map((log) => log.dailyRawBytes || 0)),
      config.headroomPct,
      isMssql,
      getSqlDatabaseLimitGb(config.sqlEdition),
      Math.floor(specs.recommendedSegments / Math.max(1, activeLogs))
    );
    let best = size(recommended);
    // Segments shorter than 4 MB waste space, so another period can fit where this one does not
    const isFixed = best.blockers.includes('rate') || best.blockers.includes('tag_count');
    for (const hours of STANDARD_SEGMENT_CANDIDATES_H) {
      if (best.blockers.length === 0 || isFixed) break;
      if (hours * 3 > config.retentionDays * 24) break;
      const other = size(hours);
      const isBetter =
        other.blockers.length < best.blockers.length ||
        (other.blockers.length === best.blockers.length &&
          other.result.totalStorageUsedMb < best.result.totalStorageUsedMb);
      if (isBetter) best = other;
    }
    return best;
  };

  return search(tags, UNIFIED_CYCLES_SEC, attempt, (result) => result.totalEntriesPerSec);
}

/** `maxLogs` counts data and alarm logs together, as the device does. */
export function planComfort(
  tags: ComfortTag[],
  config: ComfortConfig,
  maxLogs: number
): SizingPlan<ComfortTag, ComfortConfig> {
  const specs = getComfortModelSpecs(config.deviceModel, config.deviceType);
  const logsAllowed = Math.min(specs.maxLogs, Math.max(1, maxLogs));
  const startLogs =
    config.dataLogs && config.dataLogs.length > 0
      ? config.dataLogs
      : [{ id: 'default_data_log', name: 'Data_Log_1', recordsPerLog: config.recordsPerLog, enabled: true }];
  const dataItems = (result: ComfortResult) =>
    result.logItems.filter((log) => log.category === 'data' && log.enabled && log.requiredRecords > 0);

  const attempt = (candidate: ComfortTag[]): Attempt<ComfortTag, ComfortConfig, ComfortResult> => {
    let nextTags = candidate;
    let nextConfig: ComfortConfig = { ...config, dataLogs: startLogs };
    let result = calculateComfort(nextTags, nextConfig);

    // The log could hold the records, its segments are set too small
    const short = new Set(
      dataItems(result)
        .filter((log) => !log.retentionLimited && log.requiredRecords > log.capacityRecords)
        .map((log) => log.id)
    );
    if (short.size > 0) {
      nextConfig = {
        ...nextConfig,
        dataLogs: startLogs.map((log) =>
          short.has(log.id)
            ? {
                ...log,
                recordsPerLog:
                  (log.logMethod || config.logMethod) === 'circular'
                    ? specs.maxRecordsPerLog
                    : specs.defaultRecordsPerSegment,
              }
            : log
        ),
      };
      result = calculateComfort(nextTags, nextConfig);
    }

    const blockers: PlanBlocker[] = [];
    if (dataItems(result).some((log) => log.retentionLimited)) {
      const split = splitOverflowingLogs({
        tags: nextTags,
        dataLogs: nextConfig.dataLogs!,
        items: result.logItems,
        maxRecordsPerLog: specs.maxRecordsPerLog,
        maxLogs: logsAllowed,
        maxTotalSegments: specs.maxTotalSegments,
      });
      if (split.ok) {
        nextTags = split.tags;
        nextConfig = { ...nextConfig, dataLogs: split.dataLogs };
        result = calculateComfort(nextTags, nextConfig);
      } else {
        blockers.push('log_limit');
      }
    }

    const items = dataItems(result);
    if (blockers.length === 0 && items.some((log) => log.requiredRecords > log.capacityRecords)) {
      blockers.push('log_limit');
    }
    if (items.some((log) => (log.tagCount || 0) > specs.maxTagsPerLog)) blockers.push('tag_count');
    if (result.logItems.filter((log) => log.enabled).length > logsAllowed) blockers.push('log_count');
    if (result.totalSegmentsAcrossAllLogs > specs.maxTotalSegments) blockers.push('segments');
    if (result.entriesPerSec > specs.maxRateCrit) blockers.push('rate');
    if (result.storageOccupancyPct > PLAN_FILL_RATIO * 100) blockers.push('storage');
    return { tags: nextTags, config: nextConfig, result, blockers };
  };

  return search(tags, COMFORT_CYCLES_SEC, attempt, (result) => result.entriesPerSec);
}
