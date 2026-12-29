import { describe, it, expect } from 'vitest';
import { calculateProfessional, getProDataTypeBytes } from '../../src/lib/calculator/professionalEngine';
import { ProfessionalConfig, ProfessionalTag } from '../../src/lib/types';

function makeProConfig(overrides: Partial<ProfessionalConfig> = {}): ProfessionalConfig {
  return {
    sqlEdition: 'express',
    retentionDays: 90,
    segmentPeriod: 'month',
    includeAlarmLogging: false,
    alarmsPerHour: 0,
    includeAudit: false,
    auditEntriesPerDay: 0,
    databaseHeadroomPct: 25,
    storageDiskType: 'nvme_ssd',
    diskCapacityGb: 512,
    ...overrides,
  };
}

describe('WinCC Professional / V7-V8 Engine (MS SQL Server)', () => {
  it('classifies Fast (<= 60s, ~16 B compressed) vs Slow (> 60s, ~32-80 B) consistently', () => {
    expect(getProDataTypeBytes('Real', 'fast')).toBe(16);
    expect(getProDataTypeBytes('Real', 'slow')).toBe(36);

    const tags: ProfessionalTag[] = [
      { id: '1', description: 'Fast60', cycleSec: 60, count: 10, archiveType: undefined as unknown as 'fast', dataType: 'Real' },
      { id: '2', description: 'Slow120', cycleSec: 120, count: 10, archiveType: undefined as unknown as 'slow', dataType: 'Real' },
    ];
    const res = calculateProfessional(tags, makeProConfig(), 'en');
    expect(res.fastTagsCount).toBe(10);
    expect(res.slowTagsCount).toBe(10);
  });

  it('uses segmentPeriod to calculate per-segment MDF and checks SQL Server Express 10 GB per segment', () => {
    const heavyFast: ProfessionalTag[] = [
      { id: '1', description: 'HighSpeed', cycleSec: 0.5, count: 150, archiveType: 'fast', dataType: 'Real' },
    ];
    // 300 rec/s * 16 B * 1.25 * 86400 = ~518.4 MB/day -> ~15.5 GB per 30-day month segment!
    const monthRes = calculateProfessional(
      heavyFast,
      makeProConfig({ retentionDays: 30, segmentPeriod: 'month', sqlEdition: 'express' }),
      'en'
    );
    expect(monthRes.expressLimitExceeded).toBe(true);
    expect(monthRes.maxSegmentMdfGb).toBeGreaterThan(10);

    // Switching segmentPeriod to 'week' (5 segments -> ~3.1 GB per segment) fits within Express 10 GB/segment!
    const weekRes = calculateProfessional(
      heavyFast,
      makeProConfig({ retentionDays: 30, segmentPeriod: 'week', sqlEdition: 'express' }),
      'en'
    );
    expect(weekRes.expressLimitExceeded).toBe(false);
    expect(weekRes.maxSegmentMdfGb).toBeLessThan(10);
  });

  it('warns when total attached SQL segments exceed 200 across Fast + Slow + Alarm', () => {
    const tags: ProfessionalTag[] = [
      { id: '1', description: 'F', cycleSec: 1, count: 10, archiveType: 'fast', dataType: 'Real' },
      { id: '2', description: 'S', cycleSec: 300, count: 10, archiveType: 'slow', dataType: 'Real' },
    ];
    // 100 days with 'day' segments * 3 active streams (Fast + Slow + Alarm) = 300 attached segments > 200!
    const res = calculateProfessional(
      tags,
      makeProConfig({ retentionDays: 100, segmentPeriod: 'day', includeAlarmLogging: true, alarmsPerHour: 10 }),
      'en'
    );
    expect(res.totalAttachedSegments).toBe(300);
    expect(res.segmentLimitExceeded).toBe(true);
    expect(res.warnings.some((w) => w.includes('200'))).toBe(true);
  });

  it('reports 0 IOPS on empty project, triggers HDD RAID1 bottleneck independently, and supports 4-tier ISA-18.2', () => {
    const emptyRes = calculateProfessional([], makeProConfig(), 'en');
    expect(emptyRes.requiredIops).toBe(0);
    expect(emptyRes.archiveItems.some((i) => i.archiveType === 'alarm')).toBe(false);

    const hddRes = calculateProfessional(
      [{ id: '1', description: 'Fast', cycleSec: 0.5, count: 600, archiveType: 'fast', dataType: 'Real' }],
      makeProConfig({ storageDiskType: 'hdd_raid1', includeAlarmLogging: true, alarmsPerHour: 45 }),
      'en'
    );
    expect(hddRes.warnings.some((w) => w.includes('HDD RAID 1'))).toBe(true);
    expect(hddRes.isa18AlarmAssessment?.status).toBe('overload');
  });

  it('includes Audit Trail in storage, archiveItems, and IOPS when enabled', () => {
    const withoutAudit = calculateProfessional([], makeProConfig({ includeAudit: false }), 'en');
    const withAudit = calculateProfessional(
      [],
      makeProConfig({ includeAudit: true, auditEntriesPerDay: 500 }),
      'en'
    );
    expect(withAudit.archiveItems.some((a) => a.archiveType === 'audit')).toBe(true);
    expect(withAudit.totalStorageGb).toBeGreaterThan(withoutAudit.totalStorageGb);
    expect(withAudit.requiredIops).toBeGreaterThan(withoutAudit.requiredIops);
  });

  it('warns about segments above the 2 GB Siemens recommends', () => {
    const tags: ProfessionalTag[] = [
      { id: '1', description: 'F', cycleSec: 1, count: 300, archiveType: 'fast', dataType: 'Real' },
    ];
    const warned = (segmentPeriod: ProfessionalConfig['segmentPeriod']) =>
      calculateProfessional(tags, makeProConfig({ segmentPeriod }), 'en').warnings.filter((w) => w.includes('2 GB'));
    // 0.5 GB a day, 3.4 GB a week; the month is already reported as over the Express limit
    expect(warned('day')).toHaveLength(0);
    expect(warned('week')).toHaveLength(1);
    expect(warned('month')).toHaveLength(0);
  });

  it('applies the 50 GB database limit of SQL Server 2025 Express', () => {
    const tags: ProfessionalTag[] = [
      { id: '1', description: 'F', cycleSec: 0.5, count: 150, archiveType: 'fast', dataType: 'Real' },
    ];
    const cfg = makeProConfig({ retentionDays: 30, segmentPeriod: 'month' });
    expect(calculateProfessional(tags, { ...cfg, sqlEdition: 'express' }, 'en').expressLimitExceeded).toBe(true);
    const res2025 = calculateProfessional(tags, { ...cfg, sqlEdition: 'express_2025' }, 'en');
    expect(res2025.expressLimitExceeded).toBe(false);
    expect(res2025.sqlDatabaseLimitGb).toBe(50);
  });

  it('sizes alarms with 4000 B as Siemens states for Runtime Professional', () => {
    const res = calculateProfessional(
      [],
      makeProConfig({ includeAlarmLogging: true, alarmsPerHour: 100, retentionDays: 100, databaseHeadroomPct: 0 }),
      'en'
    );
    const payloadGb = (100 * 24 * 100 * 4000) / 1024 ** 3;
    // Payload plus a small fixed part of every segment file
    expect(res.alarmDatabaseSizeGb).toBeGreaterThan(payloadGb);
    expect(res.alarmDatabaseSizeGb).toBeLessThan(payloadGb * 1.1);
  });
});
