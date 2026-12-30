import { describe, it, expect } from 'vitest';
import { PLAN_FILL_RATIO, planComfort, planUnified } from '../../src/lib/calculator/sizingPlan';
import { checkLogLimits, realCapacityMb } from '../../src/lib/calculator/logLimitCheck';
import { calculateUnified } from '../../src/lib/calculator/unifiedEngine';
import { calculateComfort } from '../../src/lib/calculator/comfortEngine';
import { createDefaultComfortConfig, createDefaultUnifiedConfig } from '../../src/lib/projectDefaults';
import type {
  ComfortConfig,
  ComfortTag,
  UnifiedConfig,
  UnifiedTag,
} from '../../src/lib/types';

const unifiedTag = (patch: Partial<UnifiedTag> = {}): UnifiedTag => ({
  id: 'u1',
  name: 'Value',
  description: '',
  mode: 'cyclic',
  cycleSec: 1,
  entriesPerSec: 1,
  count: 100,
  dataType: 'Real',
  dataLogId: 'd1',
  ...patch,
});
const unifiedConfig = (patch: Partial<UnifiedConfig> = {}): UnifiedConfig => ({
  ...createDefaultUnifiedConfig(),
  deviceType: 'ucp',
  deviceModel: 'ucp_mtp1000',
  storageBackend: 'sqlite',
  storageMedium: 'sd_32g_indoor',
  storageSizeGb: 32,
  headroomPct: 30,
  dataLogs: [{ id: 'd1', name: 'Data', enabled: true }],
  alarmLogs: [],
  alarmTags: [],
  includeAudit: false,
  ...patch,
});
const comfortTag = (patch: Partial<ComfortTag> = {}): ComfortTag => ({
  id: 'c1',
  name: 'Value',
  description: '',
  mode: 'cyclic',
  cycleSec: 1,
  count: 10,
  dataType: 'Real',
  dataLogId: 'd1',
  ...patch,
});
const comfortConfig = (patch: Partial<ComfortConfig> = {}): ComfortConfig => ({
  ...createDefaultComfortConfig(),
  deviceType: 'comfort_panel',
  deviceModel: 'comfort_panel',
  storageMedium: 'sd_2g',
  storageSizeGb: 2,
  storageMediumMb: 2048,
  logMethod: 'segmented',
  dataLogs: [{ id: 'd1', name: 'Data', recordsPerLog: 2000, enabled: true }],
  alarmLogs: [],
  alarmTags: [],
  includeAudit: false,
  ...patch,
});

describe('settings for a wanted retention: WinCC Unified', () => {
  it('keeps the cycles when the archive fits', () => {
    const tags = [unifiedTag({ count: 10 })];
    const plan = planUnified(tags, unifiedConfig({ retentionDays: 30 }));
    expect(plan).toMatchObject({ ok: true, slowedTags: 0, blockers: [], storageGbForWantedCycles: null });
    expect(plan.tags).toEqual(tags);
  });

  it('finds the fastest cycle that fits and the medium for the wanted one', () => {
    const plan = planUnified([unifiedTag()], unifiedConfig({ retentionDays: 90 }));
    expect(plan.ok).toBe(true);
    expect(plan.slowedTags).toBe(100);
    expect(plan.blockers).toEqual(['storage']);
    expect(plan.storageGbForWantedCycles).toBeGreaterThan(32);

    const applied = calculateUnified(plan.tags, plan.config);
    expect(applied.totalStorageUsedMb).toBe(plan.usedMb);
    expect(applied.storageOccupancyPct).toBeLessThanOrEqual(PLAN_FILL_RATIO * 100);

    // The next faster cycle does not fit with any segment period
    const faster = { 2: 1, 5: 2, 10: 5, 20: 10 }[plan.cycleSec]!;
    for (const segmentHours of [24, 72, 168, 336, 720]) {
      const other = calculateUnified([unifiedTag({ cycleSec: faster })], { ...plan.config, segmentHours });
      expect(other.storageOccupancyPct).toBeGreaterThan(PLAN_FILL_RATIO * 100);
    }

    const larger = planUnified(
      [unifiedTag()],
      unifiedConfig({ retentionDays: 90, storageSizeGb: plan.storageGbForWantedCycles! })
    );
    expect(larger).toMatchObject({ ok: true, slowedTags: 0 });
  });

  it('slows down only the tags that are too fast', () => {
    const slow = unifiedTag({ id: 'u2', cycleSec: 10, cycleFactor: 360, count: 5 });
    const event = unifiedTag({ id: 'u3', mode: 'onchange', entriesPerSec: 0.01, count: 5 });
    const plan = planUnified([unifiedTag(), slow, event], unifiedConfig({ retentionDays: 90 }));
    expect(plan.ok).toBe(true);
    expect(plan.slowedTags).toBe(100);
    expect(plan.tags.slice(1)).toEqual([slow, event]);
  });

  it('respects the load of the panel and the 500 ms cycle', () => {
    const plan = planUnified([unifiedTag({ count: 2000 })], unifiedConfig({ retentionDays: 1 }));
    expect(plan.ok).toBe(true);
    expect(plan.blockers).toContain('rate');
    expect(plan.ratePerSec).toBeLessThanOrEqual(500);

    const fast = planUnified([unifiedTag({ count: 1, cycleSec: 0.1 })], unifiedConfig({ retentionDays: 1 }));
    expect(fast.tags[0].cycleSec).toBe(0.5);
    expect(fast.slowedTags).toBe(1);
  });

  it('says what is wrong when nothing fits', () => {
    const tooMany = planUnified([unifiedTag({ count: 6000 })], unifiedConfig({ retentionDays: 1 }));
    expect(tooMany.ok).toBe(false);
    expect(tooMany.blockers).toContain('tag_count');

    const events = planUnified(
      [unifiedTag({ mode: 'onchange', entriesPerSec: 1, count: 400 })],
      unifiedConfig({ retentionDays: 3650 })
    );
    expect(events).toMatchObject({ ok: false, slowedTags: 0 });
    expect(events.blockers).toContain('storage');
  });

  it('keeps every log of a Unified Basic panel within 50 MB', () => {
    const plan = planUnified(
      [unifiedTag({ count: 20 })],
      unifiedConfig({ deviceModel: 'ubp_mtp700', storageMedium: 'usb_16g', storageSizeGb: 16, retentionDays: 30 })
    );
    expect(plan.ok).toBe(true);
    const result = calculateUnified(plan.tags, plan.config);
    expect(Math.max(...result.logItems.map((log) => log.totalLogMb))).toBeLessThanOrEqual(50);
  });

  it('leaves the own retention of a log alone and names it', () => {
    const config = unifiedConfig({
      retentionDays: 30,
      dataLogs: [
        { id: 'd1', name: 'Data', enabled: true },
        { id: 'd2', name: 'Energy', enabled: true, retentionDays: 365 },
      ],
    });
    const plan = planUnified([unifiedTag({ count: 1 })], config);
    expect(plan.ownRetentionLogs).toEqual(['Energy']);
    expect(plan.config.dataLogs?.[1].retentionDays).toBe(365);
  });

  it('does not fail on an empty list', () => {
    expect(planUnified([], unifiedConfig())).toMatchObject({ ok: true, slowedTags: 0 });
    expect(planComfort([], comfortConfig(), 10)).toMatchObject({ ok: true, slowedTags: 0 });
  });
});

describe('settings for a wanted retention: WinCC Comfort', () => {
  it('chooses cycle and logs so that the whole period is really kept', () => {
    const plan = planComfort([comfortTag()], comfortConfig({ retentionDays: 30 }), 10);
    expect(plan.ok).toBe(true);
    expect(plan.dataLogCount).toBeLessThanOrEqual(10);
    const result = calculateComfort(plan.tags, plan.config);
    expect(result.minActualRetentionDays).toBeGreaterThanOrEqual(30);
    expect(result.issues.filter((issue) => issue.severity === 'critical')).toEqual([]);
    expect(plan.tags.reduce((sum, tag) => sum + tag.count, 0)).toBe(10);
  });

  it('allows a faster cycle when more logs are allowed', () => {
    const few = planComfort([comfortTag()], comfortConfig({ retentionDays: 7 }), 1);
    const many = planComfort([comfortTag()], comfortConfig({ retentionDays: 7 }), 50);
    expect(few.ok && many.ok).toBe(true);
    expect(few.dataLogCount).toBe(1);
    expect(many.cycleSec).toBeLessThan(few.cycleSec);
  });

  it('corrects segments that are too small instead of slowing the tags', () => {
    const config = comfortConfig({
      retentionDays: 1,
      logMethod: 'circular',
      dataLogs: [{ id: 'd1', name: 'Data', recordsPerLog: 1000, enabled: true }],
    });
    const plan = planComfort([comfortTag({ cycleSec: 60 })], config, 10);
    expect(plan).toMatchObject({ ok: true, slowedTags: 0, dataLogCount: 1 });
    expect(calculateComfort(plan.tags, plan.config).minActualRetentionDays).toBe(1);
  });

  it('uses only cycles that TIA Portal offers for Comfort panels', () => {
    const cycles = [1, 7, 30, 90, 365].map(
      (retentionDays) => planComfort([comfortTag({ count: 20 })], comfortConfig({ retentionDays }), 10).cycleSec
    );
    cycles.forEach((cycle) => expect([1, 2, 5, 10, 60, 300, 600, 3600]).toContain(cycle));
    expect([...cycles].sort((a, b) => a - b)).toEqual(cycles);
  });
});

describe('will the medium fill up', () => {
  const items = calculateUnified(
    [unifiedTag({ count: 1, cycleSec: 60 })],
    unifiedConfig({
      storageSizeGb: 2,
      retentionDays: 90,
      segmentHours: 24,
      alarmLogs: [{ id: 'a1', name: 'Alarms', entriesPerDay: 1000, enabled: true }],
    })
  ).logItems;

  it('counts the real capacity of a card', () => {
    expect(realCapacityMb(2)).toBe(1907);
  });

  it('reports two new logs of 1000 MB on a 2 GB card (forum thread 328361)', () => {
    const check = checkLogLimits(items, {}, 1000, 2);
    expect(check).toMatchObject({ limitsMb: 2000, capacityMb: 1907, status: 'overflow', recommendedFits: true });
    // Daily segments of 4 MB
    expect(check.rows.map((row) => row.neededMb)).toEqual([360, 360]);
    expect(check.expectedMb).toBe(720);
  });

  it('accepts the calculated sizes and warns about a limit that is too small', () => {
    const fitting = checkLogLimits(items, { d1: 360, a1: 360 }, 1000, 2);
    expect(fitting.status).toBe('ok');
    expect(fitting.rows.every((row) => !row.tooSmall)).toBe(true);

    const small = checkLogLimits(items, { d1: 180, a1: 360 }, 1000, 2);
    expect(small.rows[0]).toMatchObject({ tooSmall: true, keptDays: 45 });
    expect(checkLogLimits(items, { d1: 900, a1: 900 }, 1000, 2).status).toBe('tight');
  });

  it('leaves out logs without entries', () => {
    expect(checkLogLimits(items.map((item) => ({ ...item, entriesPerDay: 0 })), {}, 1000, 2)).toMatchObject({
      rows: [],
      limitsMb: 0,
      status: 'ok',
    });
  });
});
