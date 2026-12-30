import type { CalculatedLogItem } from '../types';

const MB = 1024 * 1024;

/** Share of the medium that may be filled without a warning. */
const SAFE_FILL_RATIO = 0.85;

/** Manufacturers count 1 GB as 10^9 bytes: a 2 GB card holds about 1907 MB. */
export function realCapacityMb(storageSizeGb: number): number {
  return Math.floor((Math.max(0, storageSizeGb) * 1e9) / MB);
}

export interface LogLimitRow {
  id: string;
  name: string;
  category: CalculatedLogItem['category'];
  limitMb: number;
  /** Size of the log for its retention, as the calculator sizes it. */
  neededMb: number;
  retentionDays: number;
  /** Days kept when the limit is reached before the retention. */
  keptDays: number;
  tooSmall: boolean;
}

export interface LogLimitCheck {
  rows: LogLimitRow[];
  capacityMb: number;
  /** All logs filled up to their limits. */
  limitsMb: number;
  /** Size the logs reach with the load of the project. */
  expectedMb: number;
  /** Size of all logs when each keeps its retention. */
  neededMb: number;
  status: 'ok' | 'tight' | 'overflow';
  recommendedFits: boolean;
}

/**
 * Checks the "Maximum log size" values set in TIA Portal against the medium. Logs without
 * entries are left out: they do not grow.
 */
export function checkLogLimits(
  logItems: CalculatedLogItem[],
  limits: Record<string, number>,
  defaultLimitMb: number,
  storageSizeGb: number
): LogLimitCheck {
  const rows = logItems
    .filter((log) => log.enabled && log.entriesPerDay > 0)
    .map((log): LogLimitRow => {
      const limitMb = Math.max(1, limits[log.id] ?? defaultLimitMb);
      const neededMb = Math.ceil(log.totalLogMb);
      const tooSmall = limitMb < neededMb;
      return {
        id: log.id,
        name: log.name,
        category: log.category,
        limitMb,
        neededMb,
        retentionDays: log.retentionDays,
        keptDays: tooSmall ? (log.retentionDays * limitMb) / neededMb : log.retentionDays,
        tooSmall,
      };
    });
  const sum = (pick: (row: LogLimitRow) => number) => rows.reduce((total, row) => total + pick(row), 0);
  const capacityMb = realCapacityMb(storageSizeGb);
  const limitsMb = sum((row) => row.limitMb);
  const neededMb = sum((row) => row.neededMb);
  return {
    rows,
    capacityMb,
    limitsMb,
    expectedMb: sum((row) => Math.min(row.limitMb, row.neededMb)),
    neededMb,
    status:
      limitsMb > capacityMb ? 'overflow' : limitsMb > capacityMb * SAFE_FILL_RATIO ? 'tight' : 'ok',
    recommendedFits: neededMb <= capacityMb,
  };
}
