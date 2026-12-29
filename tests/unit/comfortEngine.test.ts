import { describe, it, expect } from 'vitest';
import { calculateComfort, getComfortModelSpecs } from '../../src/lib/calculator/comfortEngine';
import { splitComfortTagsIntoLogs, splitOverflowingLogs } from '../../src/lib/calculator/logSplitter';
import { ComfortConfig, ComfortTag } from '../../src/lib/types';

function makeComfortConfig(overrides: Partial<ComfortConfig> = {}): ComfortConfig {
  return {
    deviceType: 'comfort_panel',
    deviceModel: 'comfort_panel',
    format: 'rdb',
    retentionDays: 30,
    recordsPerLog: 2000,
    logMethod: 'segmented',
    storageMediumMb: 2048,
    storageMedium: 'sd_2g',
    storageSizeGb: 2,
    ...overrides,
  };
}

describe('WinCC Comfort / Advanced Engine', () => {
  it('uses the entry limits of the V21 manual and clamps a segment to the whole-log limit', () => {
    expect(getComfortModelSpecs('ktp400_comfort', 'comfort_panel').maxRecordsPerLog).toBe(10000);
    expect(getComfortModelSpecs('comfort_panel', 'comfort_panel').maxRecordsPerLog).toBe(20000);
    expect(getComfortModelSpecs('comfort_panel_15_22', 'comfort_panel').maxRecordsPerLog).toBe(50000);
    expect(getComfortModelSpecs('rt_advanced', 'rt_advanced').maxRecordsPerLog).toBe(500000);

    const tags: ComfortTag[] = [
      { id: '1', description: 'SlowTemp', mode: 'cyclic', cycleSec: 600, count: 1, dataType: 'Real' },
    ];
    const comfortRes = calculateComfort(tags, makeComfortConfig({ recordsPerLog: 100000 }), 'en');
    expect(comfortRes.logItems[0].recordsPerLog).toBe(20000);
    expect(comfortRes.logItems[0].exceededRecordsLimit).toBe(true);
    expect(comfortRes.warnings.some((w) => w.includes('20,000'))).toBe(true);

    const rtRes = calculateComfort(
      tags,
      makeComfortConfig({ deviceType: 'rt_advanced', deviceModel: 'rt_advanced', recordsPerLog: 200000 }),
      'en'
    );
    expect(rtRes.logItems[0].recordsPerLog).toBe(200000);
    expect(rtRes.logItems[0].exceededRecordsLimit).toBe(false);
  });

  it('counts all segments against the limit and reports the real retention', () => {
    // 10 tags at 10 s = 86,400 records a day; a 20,000-entry log is full after 5.6 hours
    const tags: ComfortTag[] = [
      { id: '1', description: 'P', mode: 'cyclic', cycleSec: 10, count: 10, dataType: 'Real' },
    ];
    const res = calculateComfort(tags, makeComfortConfig({ retentionDays: 30 }), 'en');
    const log = res.logItems[0];
    expect(log.recordsPerLog * log.recommendedLogFiles).toBeLessThanOrEqual(20000);
    expect(log.actualRetentionDays).toBeCloseTo(20000 / 86400, 3);
    expect(log.retentionLimited).toBe(true);
    expect(log.logsNeeded).toBe(Math.ceil((86400 * 30) / 20000));
    expect(res.minActualRetentionDays).toBeLessThan(1);
    expect(res.issues.some((i) => i.severity === 'critical')).toBe(true);
  });

  it('keeps tags of a deleted log in the result', () => {
    const res = calculateComfort(
      [{ id: '1', description: 'P', mode: 'cyclic', cycleSec: 600, count: 4, dataType: 'Real', dataLogId: 'gone' }],
      makeComfortConfig({
        dataLogs: [
          { id: 'd1', name: 'Log1', recordsPerLog: 2000, enabled: true },
          { id: 'd2', name: 'Log2', recordsPerLog: 2000, enabled: true },
        ],
      }),
      'en'
    );
    expect(res.totalTags).toBe(4);
    expect(res.logItems[0].tagCount).toBe(4);
  });

  it('splits tags over several logs so that each one keeps the retention', () => {
    const tags: ComfortTag[] = [
      { id: '1', name: 'Fast', description: '', mode: 'cyclic', cycleSec: 60, count: 5, dataType: 'Real' },
      { id: '2', name: 'Slow', description: '', mode: 'cyclic', cycleSec: 600, count: 7, dataType: 'Real' },
    ];
    const split = splitComfortTagsIntoLogs({
      tags,
      retentionDays: 7,
      maxRecordsPerLog: 20000,
      maxDataLogs: 48,
      maxTotalSegments: 400,
    });
    expect(split.ok).toBe(true);
    if (!split.ok) return;
    expect(split.tags.reduce((sum, t) => sum + t.count, 0)).toBe(12);
    expect(new Set(split.tags.map((t) => t.id)).size).toBe(split.tags.length);
    const res = calculateComfort(split.tags, makeComfortConfig({ retentionDays: 7, dataLogs: split.dataLogs }), 'en');
    expect(res.retentionLimited).toBe(false);
    expect(res.minActualRetentionDays).toBe(7);
    expect(res.totalSegmentsAcrossAllLogs).toBeLessThanOrEqual(400);

    const tooFast = splitComfortTagsIntoLogs({
      tags: [{ ...tags[0], cycleSec: 1 }],
      retentionDays: 30,
      maxRecordsPerLog: 20000,
      maxDataLogs: 48,
      maxTotalSegments: 400,
    });
    expect(tooFast).toMatchObject({ ok: false, reason: 'tag_too_fast' });
  });

  it('splits only the overflowing log and leaves the others with their settings', () => {
    const tags: ComfortTag[] = [
      { id: 'a', name: 'A', description: '', mode: 'cyclic', cycleSec: 60, count: 4, dataType: 'Real', dataLogId: 'fast' },
      { id: 'b', name: 'B', description: '', mode: 'cyclic', cycleSec: 600, count: 2, dataType: 'Real', dataLogId: 'slow' },
      { id: 'c', name: 'C', description: '', mode: 'cyclic', cycleSec: 60, count: 1, dataType: 'Real', dataLogId: 'fast' },
    ];
    const config = makeComfortConfig({
      retentionDays: 7,
      dataLogs: [
        { id: 'fast', name: 'Fast', enabled: true, recordsPerLog: 2000, retentionDays: 6 },
        { id: 'slow', name: 'Slow', enabled: true, recordsPerLog: 1500 },
      ],
    });
    const before = calculateComfort(tags, config, 'en');
    expect(before.logItems.find((l) => l.id === 'fast')?.retentionLimited).toBe(true);
    expect(before.logItems.find((l) => l.id === 'slow')?.retentionLimited).toBe(false);

    const specs = getComfortModelSpecs('comfort_panel', 'comfort_panel');
    const split = splitOverflowingLogs({
      tags,
      dataLogs: config.dataLogs ?? [],
      items: before.logItems,
      maxRecordsPerLog: specs.maxRecordsPerLog,
      maxLogs: specs.maxLogs,
      maxTotalSegments: specs.maxTotalSegments,
    });
    expect(split.ok).toBe(true);
    if (!split.ok) return;

    expect(split.dataLogs.find((l) => l.id === 'slow')).toEqual(config.dataLogs?.[1]);
    expect(split.tags.find((t) => t.id === 'b')).toEqual(tags[1]);
    const parts = split.dataLogs.filter((l) => l.id !== 'slow');
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.every((l) => l.retentionDays === 6)).toBe(true);
    expect(split.tags.reduce((sum, t) => sum + t.count, 0)).toBe(7);

    const after = calculateComfort(split.tags, { ...config, dataLogs: split.dataLogs }, 'en');
    expect(after.logItems.some((l) => l.retentionLimited)).toBe(false);
  });

  it('accounts for DataType sizes and realistic Alarm Log record bytes (180 B RDB / 220 B CSV)', () => {
    const stringTag: ComfortTag[] = [
      { id: '1', description: 'BatchID', mode: 'cyclic', cycleSec: 10, count: 1, dataType: 'String' },
    ];
    const boolTag: ComfortTag[] = [
      { id: '2', description: 'Valve', mode: 'cyclic', cycleSec: 10, count: 1, dataType: 'Bool' },
    ];
    const strRes = calculateComfort(stringTag, makeComfortConfig(), 'en');
    const boolRes = calculateComfort(boolTag, makeComfortConfig(), 'en');
    expect(strRes.totalStorageUsedMb).toBeGreaterThan(boolRes.totalStorageUsedMb * 3);

    // Alarm log with 1000 events/day over 10 days = 10,000 alarms * 180 B ~ 1.72 MB
    const almRes = calculateComfort(
      [],
      makeComfortConfig({
        retentionDays: 10,
        includeAlarms: true,
        alarmLogs: [{ id: 'al1', name: 'Alarms', entriesPerDay: 1000, recordsPerLog: 50000, enabled: true }],
      }),
      'en'
    );
    const almLog = almRes.logItems.find((i) => i.category === 'alarm')!;
    expect(almLog.totalLogMb).toBeGreaterThan(1.5);
  });

  it('warns when a single circular log cannot keep the retention', () => {
    const tags: ComfortTag[] = [
      { id: '1', description: 'Pressure', mode: 'cyclic', cycleSec: 1, count: 5, dataType: 'Real' },
    ];
    // 5 rec/s = 432,000 records a day, the log is overwritten within the hour
    const res = calculateComfort(tags, makeComfortConfig({ logMethod: 'circular', retentionDays: 30 }), 'en');
    expect(res.logItems[0].actualRetentionDays).toBeLessThan(1);
    expect(res.logItems[0].recommendedLogFiles).toBe(1);
    expect(res.issues.some((i) => i.severity === 'critical')).toBe(true);
  });

  it('computes ISA-18.2 from alarmTags even when manual entriesPerDay is 0', () => {
    const res = calculateComfort(
      [],
      makeComfortConfig({
        includeAlarms: true,
        alarmLogs: [{ id: 'al1', name: 'Alarms_log', entriesPerDay: 0, recordsPerLog: 20000, enabled: true }],
        alarmTags: [{ id: 't1', name: 'Trip', eventsPerDay: 400, count: 2, alarmLogId: 'al1' }],
      }),
      'en'
    );
    expect(res.isa18AlarmAssessment).toBeDefined();
    expect(res.isa18AlarmAssessment?.totalAlarmsPerDay).toBe(800);
    expect(res.isa18AlarmAssessment?.status).toBe('overload');
  });

  it('checks the total of 400 segments of all logs and supports Audit Trail', () => {
    const dataLogs = Array.from({ length: 5 }, (_, i) => ({
      id: `dl${i}`,
      name: `Log${i}`,
      recordsPerLog: 200,
      enabled: true,
    }));
    const tags: ComfortTag[] = dataLogs.map((dl) => ({
      id: dl.id,
      description: '',
      mode: 'cyclic',
      cycleSec: 60,
      count: 1,
      dataType: 'Real',
      dataLogId: dl.id,
    }));
    const res = calculateComfort(
      tags,
      makeComfortConfig({ retentionDays: 30, dataLogs, includeAudit: true, auditEntriesPerDay: 100 }),
      'en'
    );
    expect(res.totalSegmentsAcrossAllLogs).toBeGreaterThan(400);
    expect(res.warnings.some((w) => w.includes('400'))).toBe(true);
    expect(res.logItems.some((l) => l.category === 'audit')).toBe(true);
    expect(res.ratedPeCycles).toBe(100000);
  });

  it('guards against negative storageSizeGb and warns on Comfort Panel SDXC > 32 GB', () => {
    const negRes = calculateComfort([], makeComfortConfig({ storageSizeGb: -5 }), 'en');
    expect(negRes.storageOccupancyPct).toBeGreaterThanOrEqual(0);

    const sdxcRes = calculateComfort([], makeComfortConfig({ storageSizeGb: 64 }), 'en');
    expect(sdxcRes.warnings.some((w) => w.includes('32 GB'))).toBe(true);
  });
});
