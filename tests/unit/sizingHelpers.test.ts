import { describe, it, expect } from 'vitest';
import {
  formatTiaTimeSpan,
  formatTiaDaysSpan,
  formatSegmentHuman,
  formatCompactSize,
  formatCapacity,
  isValidTiaAsciiName,
  getStorageMountPath,
  estimateMaxRetentionDays,
  recommendUnifiedSegmentHours,
  estimateUnifiedTagRowMetrics,
  estimateComfortTagRowMetrics,
  estimateProTagRowMetrics,
  formatRate,
} from '../../src/lib/calculator/sizingHelpers';
import {
  createDefaultUnifiedConfig,
  createDefaultUnifiedTags,
  createDefaultComfortConfig,
  createDefaultComfortTags,
  createDefaultProConfig,
  createDefaultProjectState,
} from '../../src/lib/projectDefaults';
import { calculateProfessional } from '../../src/lib/calculator/professionalEngine';
import type { ComfortTag, ProfessionalTag, UnifiedTag } from '../../src/lib/types';
import { calculateUnified } from '../../src/lib/calculator/unifiedEngine';
import { calculateComfort } from '../../src/lib/calculator/comfortEngine';

describe('sizingHelpers formatting and validation', () => {
  it('formats hours into Siemens TIA Portal d.hh:mm:ss TimeSpan', () => {
    expect(formatTiaTimeSpan(6)).toBe('0.06:00:00');
    expect(formatTiaTimeSpan(24)).toBe('1.00:00:00');
    expect(formatTiaTimeSpan(30)).toBe('1.06:00:00');
    expect(formatTiaTimeSpan(168)).toBe('7.00:00:00');
    expect(formatTiaDaysSpan(30)).toBe('30.00:00:00');
  });

  it('formats human-readable segment durations in RU and EN', () => {
    expect(formatSegmentHuman(12, 'ru')).toBe('12 ч');
    expect(formatSegmentHuman(12, 'en')).toBe('12 h');
    expect(formatSegmentHuman(168, 'ru')).toBe('7 дн (168 ч)');
    expect(formatSegmentHuman(168, 'en')).toBe('7 d (168 h)');
    expect(formatSegmentHuman(30, 'en')).toBe('1 d 6 h');
  });

  it('formats compact sizes across MB and GB', () => {
    expect(formatCompactSize(0, 'en')).toBe('0 MB');
    expect(formatCompactSize(3.45, 'en')).toBe('3.5 MB');
    expect(formatCompactSize(256.4, 'en')).toBe('256 MB');
    expect(formatCompactSize(2048, 'en')).toBe('2.00 GB');
    expect(formatCompactSize(256.4, 'ru')).toBe('256 МБ');
    expect(formatCompactSize(2048, 'ru')).toBe('2.00 ГБ');
    expect(formatCapacity(32, 'ru')).toBe('32 ГБ');
    expect(formatCapacity(2048, 'en')).toBe('2 TB');
  });

  it('validates TIA Portal ASCII log names', () => {
    expect(isValidTiaAsciiName('Trend_Logs')).toBe(true);
    expect(isValidTiaAsciiName('Alarms_log_2')).toBe(true);
    expect(isValidTiaAsciiName('1_BadStart')).toBe(false);
    expect(isValidTiaAsciiName('Trend Logs')).toBe(false);
    expect(isValidTiaAsciiName('Архив_1')).toBe(false);
    expect(isValidTiaAsciiName('')).toBe(false);
  });

  it('returns accurate mount paths for Unified and Comfort hardware', () => {
    expect(getStorageMountPath('unified', 'sd_32g_indoor', false)).toBe('/media/simatic/X51');
    expect(getStorageMountPath('unified', 'usb_16g', false)).toBe('/media/simatic/X61');
    expect(getStorageMountPath('unified', 'ssd_custom', true, false)).toContain('LogData');
    expect(getStorageMountPath('unified', 'ssd_custom', true, true)).toContain('SQL Server');
    expect(getStorageMountPath('comfort', 'sd_2g', false)).toBe('\\Storage Card SD\\Logs');
    expect(getStorageMountPath('comfort', 'usb_16g', false)).toBe('\\Storage Card USB\\Logs');
    expect(getStorageMountPath('comfort', 'ssd_custom', true)).toBe('C:\\Logs');
  });
});

describe('reverse retention, segment auto-tune, and row impact', () => {
  it('estimates maximum retention days at 85% usable capacity', () => {
    expect(estimateMaxRetentionDays(32, 3.2, 30, 0.85)).toBe(255);
    expect(estimateMaxRetentionDays(0, 3.2, 30)).toBeNull();
    expect(estimateMaxRetentionDays(32, 0, 30)).toBeNull();
    // 7.2 GB belong to logs with their own retention and do not scale
    expect(estimateMaxRetentionDays(32, 2, 30, 0.85, 7.2)).toBe(300);
    expect(estimateMaxRetentionDays(32, 2, 30, 0.85, 30)).toBeNull();
  });

  it('recommends a safe segment duration keeping 3 <= segments <= 400 and SQL Express < 10 GB', () => {
    const seg1y = recommendUnifiedSegmentHours(365, 50 * 1024 * 1024, 20, false, false);
    const cnt1y = Math.ceil((365 * 24) / seg1y);
    expect(cnt1y).toBeGreaterThanOrEqual(3);
    expect(cnt1y).toBeLessThanOrEqual(400);
    expect(seg1y).toBe(168);

    // Heavy load under SQL Express (2 GB/day): 7d would exceed 10 GB Express limit, so auto-tune shrinks segment
    const heavyDailyBytes = 2 * 1024 * 1024 * 1024;
    const segExpress = recommendUnifiedSegmentHours(30, heavyDailyBytes, 20, true, true);
    const estMdfGb = ((heavyDailyBytes * (segExpress / 24) * 1.2) / (1024 * 1024) + 12) / 1024;
    expect(estMdfGb).toBeLessThanOrEqual(9.5);
    expect(Math.ceil((30 * 24) / segExpress)).toBeGreaterThanOrEqual(3);
  });

  it('estimates per-row tag impact accurately across platforms', () => {
    const uMetric = estimateUnifiedTagRowMetrics(
      {
        id: 'u1',
        description: 'Temp',
        mode: 'cyclic',
        cycleSec: 1,
        entriesPerSec: 1,
        count: 10,
        dataType: 'Real',
      },
      100,
      30,
      20
    );
    expect(uMetric.ratePerSec).toBeCloseTo(10, 4);
    expect(uMetric.totalMb).toBeGreaterThan(2000);
    expect(uMetric.hasSmoothing).toBe(false);

    const cMetric = estimateComfortTagRowMetrics(
      { id: 'c1', description: 'Flow', mode: 'cyclic', cycleSec: 2, count: 4, dataType: 'Real' },
      'rdb',
      30
    );
    expect(cMetric.ratePerSec).toBeCloseTo(2, 4);
    expect(cMetric.totalMb).toBeGreaterThan(100);

    const pMetric = estimateProTagRowMetrics(
      { id: 'p1', description: 'Press', cycleSec: 1, count: 10, archiveType: 'fast', dataType: 'Real' },
      30,
      25
    );
    expect(pMetric.ratePerSec).toBeCloseTo(10, 4);
    expect(pMetric.totalMb).toBeGreaterThan(400);
  });
});

describe('table column "Impact" agrees with the engines', () => {
  it('for Unified tags of every mode, type and smoothing', () => {
    const tags: UnifiedTag[] = [
      { id: '1', description: '', mode: 'cyclic', cycleSec: 2, cycleFactor: 3, entriesPerSec: 0.5, count: 7, dataType: 'String' },
      { id: '2', description: '', mode: 'onchange', cycleSec: 60, entriesPerSec: 0.05, count: 3, dataType: 'Bool', maxTimeSec: 10 },
      { id: '3', description: '', mode: 'ondemand', cycleSec: 1, entriesPerSec: 0.02, count: 2, dataType: 'Real' },
      { id: '4', description: '', mode: 'cyclic', cycleSec: 1, entriesPerSec: 1, count: 5, dataType: 'Real', smoothingMode: 'swinging_door', smoothingDelta: 2, minTimeSec: 20 },
    ];
    const cfg = { ...createDefaultUnifiedConfig(), alarmLogs: [], alarmTags: [], includeAlarms: false };
    tags.forEach((tag) => {
      const row = estimateUnifiedTagRowMetrics(tag, cfg.perEntryBytes, cfg.retentionDays, cfg.headroomPct);
      const res = calculateUnified([tag], cfg, 'en');
      expect(row.ratePerSec).toBeCloseTo(res.totalEntriesPerSec, 6);
      const engineMb = ((res.logItems[0].dailyRawBytes ?? 0) / 1024 ** 2) * cfg.retentionDays * 1.3;
      expect(row.totalMb).toBeCloseTo(engineMb, 4);
    });
  });

  it('for Comfort on-change tags and Professional text tags', () => {
    const comfort: ComfortTag = { id: '1', description: '', mode: 'onchange', cycleSec: 5, entriesPerSec: 0.001, count: 4, dataType: 'Real' };
    const cfg = { ...createDefaultComfortConfig(), alarmLogs: [], alarmTags: [], includeAlarms: false };
    const res = calculateComfort([comfort], cfg, 'en');
    const row = estimateComfortTagRowMetrics(comfort, 'rdb', cfg.retentionDays);
    expect(row.ratePerSec).toBeCloseTo(res.entriesPerSec, 4);
    expect(row.totalMb).toBeCloseTo(res.totalStorageUsedMb, 2);

    const pro: ProfessionalTag = { id: '1', description: '', cycleSec: 1, count: 10, archiveType: 'slow', dataType: 'String' };
    const proCfg = { ...createDefaultProConfig(), includeAlarmLogging: false };
    const proRes = calculateProfessional([pro], proCfg, 'en');
    const proRow = estimateProTagRowMetrics(pro, proCfg.retentionDays, proCfg.databaseHeadroomPct);
    expect(proRow.ratePerSec).toBeCloseTo(proRes.totalRatePerSec, 6);
    expect(proRow.totalMb / 1024 / proRes.slowDatabaseSizeGb).toBeGreaterThan(0.97);
    expect(proRow.totalMb / 1024 / proRes.slowDatabaseSizeGb).toBeLessThanOrEqual(1);
  });

  it('shows slow rates with enough digits', () => {
    expect(formatRate(0)).toBe('0');
    expect(formatRate(0.0005)).toBe('0.0005');
    expect(formatRate(0.0307)).toBe('0.03');
    expect(formatRate(12.34)).toBe('12.3');
  });
});

describe('starter project', () => {
  it('opens without critical messages on every platform', () => {
    const state = createDefaultProjectState('en');
    const critical = [
      ...calculateUnified(state.unifiedTags, state.unifiedConfig, 'en').issues,
      ...calculateComfort(state.comfortTags, state.comfortConfig, 'en').issues,
      ...calculateProfessional(state.proTags, state.proConfig, 'en').issues,
    ].filter((issue) => issue.severity === 'critical');
    expect(critical).toEqual([]);
  });
});

describe('global to per-log inheritance defaults ', () => {
  it('propagates global Unified retentionDays and segmentHours immediately to default logs', () => {
    const baseCfg = createDefaultUnifiedConfig();
    const tags = createDefaultUnifiedTags('ru');

    // Default logs must leave retentionDays and segmentHours undefined to inherit global settings
    expect(baseCfg.dataLogs?.[0].retentionDays).toBeUndefined();
    expect(baseCfg.dataLogs?.[0].segmentHours).toBeUndefined();
    expect(baseCfg.alarmLogs?.[0].retentionDays).toBeUndefined();
    expect(baseCfg.alarmLogs?.[0].segmentHours).toBeUndefined();

    const res30d = calculateUnified(tags, { ...baseCfg, retentionDays: 30, segmentHours: 24 }, 'ru');
    const res90d = calculateUnified(tags, { ...baseCfg, retentionDays: 90, segmentHours: 24 }, 'ru');
    const res7dSeg = calculateUnified(tags, { ...baseCfg, retentionDays: 30, segmentHours: 168 }, 'ru');

    expect(res90d.totalStorageUsedMb).toBeGreaterThan(res30d.totalStorageUsedMb);
    const dataLog30 = res30d.logItems.find((item) => item.category === 'data');
    const dataLog7d = res7dSeg.logItems.find((item) => item.category === 'data');
    expect(dataLog30?.totalSegments).toBe(30);
    expect(dataLog7d?.totalSegments).toBe(5);
    expect(dataLog7d?.segmentHours).toBe(168);
  });

  it('propagates global Comfort retentionDays to default logs in segmented mode', () => {
    const baseCfg = createDefaultComfortConfig();
    const tags = createDefaultComfortTags('ru');

    expect(baseCfg.dataLogs?.[0].retentionDays).toBeUndefined();
    expect(baseCfg.alarmLogs?.[0].retentionDays).toBeUndefined();

    const at = (days: number) =>
      calculateComfort(tags, { ...baseCfg, logMethod: 'segmented', retentionDays: days }, 'ru');
    expect(at(6).totalArchiveSizeMb).toBeGreaterThan(at(3).totalArchiveSizeMb);
    expect(at(6).logItems.every((item) => item.retentionDays === 6)).toBe(true);
  });
});
