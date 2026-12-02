import { describe, it, expect } from 'vitest';
import { calculateComfort, getComfortModelSpecs } from '../../src/lib/calculator/comfortEngine';
import { ComfortConfig, ComfortTag } from '../../src/lib/types';

function makeComfortConfig(overrides: Partial<ComfortConfig> = {}): ComfortConfig {
  return {
    deviceType: 'comfort_panel',
    deviceModel: 'comfort_panel',
    format: 'rdb',
    retentionDays: 30,
    recordsPerLog: 50000,
    logMethod: 'segmented',
    storageMediumMb: 2048,
    storageMedium: 'sd_2g',
    storageSizeGb: 2,
    ...overrides,
  };
}

describe('WinCC Comfort / Advanced Engine', () => {
  it('enforces real model-specific record limits (KTP400 10k, Comfort 50k, RT Advanced 500k) with reachable warnings', () => {
    expect(getComfortModelSpecs('ktp400_comfort', 'comfort_panel').maxRecordsPerLog).toBe(10000);
    expect(getComfortModelSpecs('comfort_panel', 'comfort_panel').maxRecordsPerLog).toBe(50000);
    expect(getComfortModelSpecs('rt_advanced', 'rt_advanced').maxRecordsPerLog).toBe(500000);

    const tags: ComfortTag[] = [
      { id: '1', description: 'SlowTemp', mode: 'cyclic', cycleSec: 60, count: 1, dataType: 'Real' },
    ];

    // Exceeding 50k on Comfort Panel must clamp AND emit warning (previously dead code!)
    const comfortRes = calculateComfort(tags, makeComfortConfig({ recordsPerLog: 100000 }), 'en');
    expect(comfortRes.logItems[0].recordsPerLog).toBe(50000);
    expect(comfortRes.logItems[0].exceededRecordsLimit).toBe(true);
    expect(comfortRes.warnings.some((w) => w.includes('50,000'))).toBe(true);

    // 200k on RT Advanced is valid (<= 500k)
    const rtRes = calculateComfort(
      tags,
      makeComfortConfig({ deviceType: 'rt_advanced', deviceModel: 'rt_advanced', recordsPerLog: 200000 }),
      'en'
    );
    expect(rtRes.logItems[0].recordsPerLog).toBe(200000);
    expect(rtRes.logItems[0].exceededRecordsLimit).toBe(false);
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

    // Alarm log with 1000 events/day over 10 days = 10,000 alarms * 180 B ~ 1.72 MB (not 0.30 MB!)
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

  it('warns when circular mode silently truncates retention period', () => {
    const tags: ComfortTag[] = [
      { id: '1', description: 'Pressure', mode: 'cyclic', cycleSec: 1, count: 5, dataType: 'Real' },
    ];
    // 5 rec/s = 432,000 rec/day; circular 50,000 cap overwrites every ~2.8 hours!
    const res = calculateComfort(tags, makeComfortConfig({ logMethod: 'circular', retentionDays: 30 }), 'en');
    expect(res.logItems[0].actualRetentionDays).toBeLessThan(1);
    expect(res.warnings.some((w) => w.toLowerCase().includes('overwrite'))).toBe(true);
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

  it('checks total segments across ALL logs against 400-segment limit and supports Audit Trail', () => {
    const tags: ComfortTag[] = [
      { id: '1', description: 'P1', mode: 'cyclic', cycleSec: 1, count: 10, dataType: 'Real', dataLogId: 'dl1' },
      { id: '2', description: 'P2', mode: 'cyclic', cycleSec: 1, count: 10, dataType: 'Real', dataLogId: 'dl2' },
    ];
    const res = calculateComfort(
      tags,
      makeComfortConfig({
        retentionDays: 30,
        recordsPerLog: 50000,
        includeAudit: true,
        auditEntriesPerDay: 500,
        dataLogs: [
          { id: 'dl1', name: 'Log1', recordsPerLog: 50000, enabled: true },
          { id: 'dl2', name: 'Log2', recordsPerLog: 50000, enabled: true },
        ],
      }),
      'en'
    );
    expect(res.totalSegmentsAcrossAllLogs).toBeGreaterThan(400);
    expect(res.warnings.some((w) => w.includes('400'))).toBe(true);
    expect(res.logItems.some((l) => l.category === 'audit')).toBe(true);
    expect(res.ratedPeCycles).toBe(60000);
  });

  it('guards against negative storageSizeGb and warns on Comfort Panel SDXC > 32 GB', () => {
    const negRes = calculateComfort([], makeComfortConfig({ storageSizeGb: -5 }), 'en');
    expect(negRes.storageOccupancyPct).toBeGreaterThanOrEqual(0);

    const sdxcRes = calculateComfort([], makeComfortConfig({ storageSizeGb: 64 }), 'en');
    expect(sdxcRes.warnings.some((w) => w.includes('32 GB'))).toBe(true);
  });
});
