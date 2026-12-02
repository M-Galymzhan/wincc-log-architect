import { describe, it, expect } from 'vitest';
import {
  calculateUnified,
  getDataTypeBytes,
  getMediumPeCycles,
  getUnifiedModelSpecs,
} from '../../src/lib/calculator/unifiedEngine';
import { adaptMasterTagToUnified } from '../../src/lib/calculator/smoothingEngine';
import { UnifiedConfig, UnifiedTag, MasterLoggingTag } from '../../src/lib/types';

function makeBaseConfig(overrides: Partial<UnifiedConfig> = {}): UnifiedConfig {
  return {
    deviceType: 'ucp',
    deviceModel: 'ucp_mtp1200',
    storageBackend: 'sqlite',
    retentionDays: 30,
    segmentHours: 24,
    perEntryBytes: 50,
    headroomPct: 30,
    includeAlarms: false,
    alarmsPerDay: 0,
    includeAudit: false,
    auditEntriesPerDay: 0,
    storageMedium: 'sd_32g_indoor',
    storageSizeGb: 32,
    ...overrides,
  };
}

describe('WinCC Unified Engine (SQLite WAL & PC RT MS SQL)', () => {
  it('calculates data type byte footprints scaled by baseBytes', () => {
    expect(getDataTypeBytes('Bool', 50)).toBe(38);
    expect(getDataTypeBytes('Int', 50)).toBe(42);
    expect(getDataTypeBytes('Real', 50)).toBe(50);
    expect(getDataTypeBytes('DInt', 50)).toBe(50);
    expect(getDataTypeBytes('LReal', 50)).toBe(58);
    expect(getDataTypeBytes('String', 50)).toBe(85);
    expect(getDataTypeBytes('Real', 100)).toBe(100);
  });

  it('aligns SQLite WAL segments to discrete 4 MB multiples without artificial 200 MB per-log inflation', () => {
    const tags: UnifiedTag[] = [
      { id: '1', description: 'Pressure', mode: 'cyclic', cycleSec: 1, entriesPerSec: 1, count: 10, dataType: 'Real' },
    ];
    const res = calculateUnified(tags, makeBaseConfig(), 'ru');
    expect(res.totalTags).toBe(10);
    expect(res.totalEntriesPerSec).toBeCloseTo(10, 4);
    expect(res.sqliteSegmentMb % 4).toBe(0);
    expect(res.sqliteSegmentMb).toBeGreaterThanOrEqual(4);
    expect(res.totalSegments).toBe(30);
    // 10 * 50 * 86400 * 1.3 / 1024^2 = ~53.56 MB -> ceil4 = 56 MB * 30 = 1680 MB
    expect(res.sqliteSegmentMb).toBe(56);
    expect(res.totalStorageUsedMb).toBe(1680);
    expect(res.rule3SegmentsValid).toBe(true);
  });

  it('prevents double-reduction bug on onchange and ondemand tags from Master Tags Hub', () => {
    const masterOnChange: MasterLoggingTag = {
      id: 'm1',
      name: 'Temp_OnChange',
      processTag: 'DB1.Temp',
      description: 'Ambient temp',
      dataType: 'Real',
      loggingMode: 'onchange',
      cycleSec: 10,
      cycleFactor: 1,
      smoothingMode: 'no_smoothing',
      limitScope: 'no_limits',
      count: 1,
    };
    const adaptedOnChange = adaptMasterTagToUnified(masterOnChange);
    // Base on-change for Real at 10s cycle = 0.1 * 0.20 = 0.02 rec/s
    expect(adaptedOnChange.entriesPerSec).toBeCloseTo(0.02, 4);
    const resOnChange = calculateUnified([adaptedOnChange], makeBaseConfig(), 'en');
    // Must stay 0.02 rec/s (NOT 0.02 * 0.20 = 0.004!)
    expect(resOnChange.totalEntriesPerSec).toBeCloseTo(0.02, 4);

    const masterOnDemand: MasterLoggingTag = {
      id: 'm2',
      name: 'Batch_Trigger',
      processTag: 'DB1.Trigger',
      description: 'Batch end trigger',
      dataType: 'Real',
      loggingMode: 'ondemand',
      cycleSec: 1,
      smoothingMode: 'no_smoothing',
      limitScope: 'no_limits',
      count: 1,
    };
    const adaptedOnDemand = adaptMasterTagToUnified(masterOnDemand);
    const resOnDemand = calculateUnified([adaptedOnDemand], makeBaseConfig(), 'en');
    // Must stay 0.02 rec/s (NOT 0.02 * 0.02 = 0.0004!)
    expect(resOnDemand.totalEntriesPerSec).toBeCloseTo(0.02, 4);

    // Manual onchange tag with smoothingMode: 'no_smoothing' must NOT be reduced by 95%
    const manualBool: UnifiedTag = {
      id: 'b1',
      description: 'Valve',
      mode: 'onchange',
      cycleSec: 60,
      entriesPerSec: 0.05,
      count: 10,
      dataType: 'Bool',
      smoothingMode: 'no_smoothing',
    };
    const resManual = calculateUnified([manualBool], makeBaseConfig(), 'en');
    expect(resManual.totalEntriesPerSec).toBeCloseTo(0.5, 4);
  });

  it('computes realistic Flash wear from actual written bytes instead of 4 MB segment ceiling', () => {
    const cfg = makeBaseConfig({
      retentionDays: 7,
      segmentHours: 1, // 24 segments/day
      includeAlarms: true,
      alarmLogs: [{ id: 'al', name: 'Alarms_log', entriesPerDay: 5, enabled: true }],
    });
    const res = calculateUnified([], cfg, 'en');
    // 5 alarms * 180 B * 1.3 * 1.5 / 1024^3 is tiny (~1.6e-6 GB/day), NOT 4 MB * 24 * 1.5 = 144 MB/day!
    expect(res.dailyWrittenGb).toBeLessThan(0.001);
    expect(res.estimatedFlashLifeYears).toBe(30);
    expect(res.ratedPeCycles).toBe(60000);
  });

  it('supports WinCC Unified PC Runtime MS SQL Server backend with per-segment Express 10 GB validation', () => {
    const heavyTags: UnifiedTag[] = [
      { id: '1', description: 'Fast', mode: 'cyclic', cycleSec: 0.5, entriesPerSec: 2, count: 600, dataType: 'Real' },
    ];
    // 1200 rec/s exceeds SQLite 500 rec/s critical cap, but is SAFE in MS SQL Server (cap 5000)
    const sqliteRes = calculateUnified(
      heavyTags,
      makeBaseConfig({ deviceType: 'pc_rt', deviceModel: 'pc_rt', storageBackend: 'sqlite', storageSizeGb: 512 }),
      'en'
    );
    expect(sqliteRes.trafficStatus).toBe('critical');

    const mssqlRes = calculateUnified(
      heavyTags,
      makeBaseConfig({
        deviceType: 'pc_rt',
        deviceModel: 'pc_rt',
        storageBackend: 'mssql',
        sqlEdition: 'express',
        retentionDays: 30,
        segmentHours: 720, // 30-day single huge segment > 10 GB
        storageSizeGb: 512,
      }),
      'en'
    );
    expect(mssqlRes.storageBackend).toBe('mssql');
    expect(mssqlRes.trafficStatus).toBe('safe');
    expect(mssqlRes.sqlLdfGb).toBeGreaterThan(0);
    expect(mssqlRes.sqlExpressLimitExceeded).toBe(true);
    expect(mssqlRes.warnings.some((w) => w.includes('10 GB'))).toBe(true);
  });

  it('enforces Unified Basic (50 tags, USB only) and Unified Comfort (5000 tags, 500ms min cycle) hardware limits', () => {
    const basicSpecs = getUnifiedModelSpecs('ubp_mtp700', 'ucp', 'sqlite');
    expect(basicSpecs.maxLoggingTags).toBe(50);
    expect(basicSpecs.hasSdSlot).toBe(false);

    const tags: UnifiedTag[] = [
      { id: '1', description: 'Fast', mode: 'cyclic', cycleSec: 0.1, entriesPerSec: 10, count: 60, dataType: 'Real' },
    ];
    const res = calculateUnified(
      tags,
      makeBaseConfig({ deviceModel: 'ubp_mtp700', storageMedium: 'sd_32g_indoor' }),
      'en'
    );
    expect(res.warnings.some((w) => w.includes('50'))).toBe(true);
    expect(res.warnings.some((w) => w.includes('500 ms'))).toBe(true);
    expect(res.warnings.some((w) => w.includes('no SD card slot'))).toBe(true);
  });

  it('resolves P/E cycles correctly for all media including legacy sd_4g and custom sd_custom/sd_custom_x51', () => {
    expect(getMediumPeCycles('sd_32g_indoor').peCycles).toBe(60000);
    expect(getMediumPeCycles('sd_32g_outdoor').peCycles).toBe(60000);
    expect(getMediumPeCycles('sd_2g').peCycles).toBe(60000);
    expect(getMediumPeCycles('sd_4g').peCycles).toBe(60000);
    expect(getMediumPeCycles('usb_16g').peCycles).toBe(3000);
    expect(getMediumPeCycles('sd_custom', 'pslc').peCycles).toBe(20000);
    expect(getMediumPeCycles('sd_custom_x51', 'mlc').peCycles).toBe(3000);
    expect(getMediumPeCycles('usb_custom', 'qlc').peCycles).toBe(300);
    expect(getMediumPeCycles('ssd_custom').peCycles).toBe(1500);
  });

  it('does NOT emit false exFAT error on USB X61 and warns on SD Slot X51 > 32 GB', () => {
    const usbRes = calculateUnified(
      [],
      makeBaseConfig({ storageMedium: 'usb_custom', storageSizeGb: 64, nandClass: 'mlc' }),
      'en'
    );
    expect(usbRes.warnings.some((w) => w.toLowerCase().includes('exfat'))).toBe(false);

    const sdRes = calculateUnified(
      [],
      makeBaseConfig({ storageMedium: 'sd_custom_x51', storageSizeGb: 64, nandClass: 'mlc' }),
      'en'
    );
    expect(sdRes.warnings.some((w) => w.includes('X51') && w.includes('exFAT'))).toBe(true);
  });

  it('guards against Infinity, NaN, negative values, and respects includeAlarms === false', () => {
    const res = calculateUnified(
      [{ id: '1', description: 'T', mode: 'cyclic', cycleSec: Number.NaN, entriesPerSec: Number.POSITIVE_INFINITY, count: Number.POSITIVE_INFINITY, dataType: 'Real' }],
      makeBaseConfig({
        retentionDays: Number.POSITIVE_INFINITY,
        storageSizeGb: -5,
        includeAlarms: false,
        alarmLogs: [{ id: 'a1', name: 'Alarms_log', entriesPerDay: 500, enabled: true }],
      }),
      'en'
    );
    expect(Number.isFinite(res.totalStorageUsedMb)).toBe(true);
    expect(Number.isFinite(res.storageOccupancyPct)).toBe(true);
    expect(res.isa18AlarmAssessment?.totalAlarmsPerDay).toBe(0);
  });

  it('detects ASCII naming violations, segment clamping, and ISA-18.2 alarm flood tiers', () => {
    const res = calculateUnified(
      [],
      makeBaseConfig({
        retentionDays: 1,
        segmentHours: 48,
        dataLogs: [{ id: 'd1', name: 'Архив 1', enabled: true }],
        includeAlarms: true,
        alarmLogs: [{ id: 'a1', name: 'Alarms_log', entriesPerDay: 960, enabled: true }],
      }),
      'en'
    );
    expect(res.warnings.some((w) => w.includes('non-ASCII'))).toBe(true);
    expect(res.warnings.some((w) => w.includes('clamped'))).toBe(true);
    expect(res.isa18AlarmAssessment?.status).toBe('overload');
    expect(res.isa18AlarmAssessment?.alarmsPerHour).toBe(40);
  });
});
