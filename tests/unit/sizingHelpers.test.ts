import { describe, it, expect } from 'vitest';
import {
  formatTiaTimeSpan,
  formatTiaDaysSpan,
  formatSegmentHuman,
  formatCompactSize,
  isValidTiaAsciiName,
  getStorageMountPath,
  estimateMaxRetentionDays,
  recommendUnifiedSegmentHours,
  estimateUnifiedTagRowMetrics,
  estimateComfortTagRowMetrics,
  estimateProTagRowMetrics,
} from '../../src/lib/calculator/sizingHelpers';
import {
  createDefaultUnifiedConfig,
  createDefaultUnifiedTags,
  createDefaultComfortConfig,
  createDefaultComfortTags,
} from '../../src/lib/projectDefaults';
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
    expect(formatCompactSize(0)).toBe('0 MB');
    expect(formatCompactSize(3.45)).toBe('3.5 MB');
    expect(formatCompactSize(256.4)).toBe('256 MB');
    expect(formatCompactSize(2048)).toBe('2.00 GB');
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

describe('global to per-log inheritance defaults (v3.1.0 regression fix)', () => {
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

    const res30d = calculateComfort(
      tags,
      { ...baseCfg, logMethod: 'segmented', retentionDays: 30 },
      'ru'
    );
    const res90d = calculateComfort(
      tags,
      { ...baseCfg, logMethod: 'segmented', retentionDays: 90 },
      'ru'
    );

    expect(res90d.totalArchiveSizeMb).toBeGreaterThan(res30d.totalArchiveSizeMb);
  });
});
