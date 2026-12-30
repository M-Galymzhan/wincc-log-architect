import { describe, expect, it } from 'vitest';
import { generateReaderScript } from '../../src/lib/tiaReaderScript';
import { TIA_SNAPSHOT_FORMAT, checkTiaProject, parseTiaSnapshot } from '../../src/lib/tiaProjectFile';
import { createDefaultUnifiedConfig } from '../../src/lib/projectDefaults';
import { buildOpennessPlan } from '../../src/lib/tiaOpenness';
import { describeWorstCase, withWorstCase, worstLoggingRate } from '../../src/lib/calculator/worstCase';
import type { UnifiedTag } from '../../src/lib/types';

const log = (name: string, patch: object = {}) => ({
  name,
  hours: 720,
  maxMb: 1000,
  segHours: 24,
  segMb: 100,
  device: 'SDX51',
  ...patch,
});
const tag = (name: string, patch: object = {}) => ({
  name,
  type: 'Real',
  log: 'Trend',
  mode: 'Cyclic',
  cycle: 'T1s',
  factor: 10,
  ...patch,
});
const file = (patch: object = {}) =>
  JSON.stringify({
    format: TIA_SNAPSHOT_FORMAT,
    version: 1,
    project: 'Demo',
    device: 'HMI_1 / HMI_RT_1',
    types: ['OrderNumber:6AV2 128-3KB06-0AXx/19.0.0.0', 'MTP1000 Unified Comfort'],
    tagCount: 10,
    skipped: 0,
    dataLogs: [log('Trend')],
    alarmLogs: [log('Alarms', { hours: 2160, segHours: 168, classes: ['Alarm'] })],
    auditLogs: [],
    tags: [tag('P1')],
    ...patch,
  });
const check = (patch: object = {}, input = { storageSizeGb: 32, alarmsPerDay: 100 }) =>
  checkTiaProject(parseTiaSnapshot(file(patch))!, input, createDefaultUnifiedConfig(), 'en');
const text = (result: ReturnType<typeof check>) => result.issues.map((issue) => issue.message).join('\n');

describe('reader script for TIA Portal', () => {
  it('only reads: it never creates, changes, compiles or saves anything in the project', () => {
    for (const lang of ['ru', 'en'] as const) {
      const script = generateReaderScript(lang);
      expect(script.startsWith('\ufeff#')).toBe(true);
      expect(script).not.toMatch(/\.(Create|Delete|Save|SaveAs|Import|Compile|SetAttribute|SetAttributes|CommitOnDispose|Transaction|ExclusiveAccess)\(/);
      // Assignments to objects of the project; $spec and $count belong to the script
      expect(script).not.toMatch(/\$(item|tag|log|hmi|project|class|part|device|target)\.[\w.]+\s*=[^=]/i);
      expect(script).not.toMatch(/undefined|\[object|Invoke-WebRequest|Invoke-RestMethod|WebClient/);
    }
  });
});

describe('file of a TIA project', () => {
  it('rejects other files', () => {
    for (const wrong of ['', '{', '[]', '{"unifiedTags":[]}', file({ version: 2 }), file({ format: 'x' })]) {
      expect(parseTiaSnapshot(wrong)).toBeNull();
    }
    expect(parseTiaSnapshot(`\ufeff${file()}`)?.project).toBe('Demo');
  });

  it('survives damaged content and a single item instead of a list', () => {
    const snapshot = parseTiaSnapshot(file({ dataLogs: log('Trend'), alarmLogs: null, tags: [null, 5, tag('A'), {}], types: 3 }))!;
    expect(snapshot.dataLogs).toHaveLength(1);
    expect(snapshot.alarmLogs).toEqual([]);
    expect(() => checkTiaProject(snapshot, { storageSizeGb: 2, alarmsPerDay: 0 }, createDefaultUnifiedConfig(), 'ru')).not.toThrow();
  });

  it('turns logs, limits and tags into a project of the calculator', () => {
    const { tags, config, result } = check({
      tags: [
        tag('Flow', { smoothing: 'SwingingDoor', delta: 0.5, maxSec: 60, minSec: 0, scope: 'WithinLimits', high: 90, low: 10, aggregation: 'Average', source: 'Flow_1' }),
        tag('Text', { type: 'WString', mode: 'OnChange', cycle: undefined }),
        tag('Batch', { mode: 'OnDemand', trigger: 'RisingAndFallingEdge', triggerTag: 'Start', triggerBit: 0 }),
      ],
    });
    expect(config).toMatchObject({ deviceModel: 'ucp_mtp1000', storageMedium: 'sd_32g_indoor', storageSizeGb: 32, alarmTags: [] });
    expect(config.dataLogs![0]).toMatchObject({ name: 'Trend', retentionDays: 30, segmentHours: 24, tiaMaxLogMb: 1000 });
    expect(config.alarmLogs![0]).toMatchObject({ name: 'Alarms', retentionDays: 90, entriesPerDay: 100 });
    expect(tags[0]).toMatchObject({
      name: 'Flow', mode: 'cyclic', cycleSec: 1, cycleFactor: 10, smoothingMode: 'swinging_door', smoothingDelta: 0.5,
      maxTimeSec: 60, limitScope: 'within_limits', highLimit: 90, lowLimit: 10, compressionMode: 'average',
    });
    expect(tags[0].minTimeSec).toBeUndefined();
    expect(tags[1]).toMatchObject({ dataType: 'String', mode: 'onchange' });
    expect(tags[2]).toMatchObject({ mode: 'ondemand', triggerMode: 'change', triggerTag: 'Start', triggerBit: 0 });
    expect(result.logItems.find((item) => item.name === 'Trend')!.tagCount).toBe(3);
  });

  it('ignores the aggregation mode TIA Portal gives every tag', () => {
    const { tags } = check({ tags: [tag('A', { aggregation: 'End' })] });
    expect(tags[0].compressionMode).toBeUndefined();
  });

  it('recognises panels and media', () => {
    const model = (...types: string[]) => parseTiaSnapshot(file({ types }))!.model;
    expect(model('MTP700 Unified Basic')).toBe('ubp_mtp700');
    expect(model('MTP2200 Unified Comfort')).toBe('ucp_mtp2200');
    expect(model('OrderNumber:6AV2 128-3KB06-0AXx/19.0.0.0')).toBe('ucp_mtp1000');
    // TIA Portal V19 returns only the article number
    expect(model('OrderNumber:6AV2 123-3GB32-0AW0/19.0.0.0')).toBe('ubp_mtp700');
    expect(model('OrderNumber:6AV2 128-3XB06-0AXx/19.0.0.0')).toBe('ucp_mtp2200');
    expect(model('OrderNumber:6AV2 123-2GB03-0AX0/17.0.0.0')).toBeUndefined();
    expect(model('KTP700 Basic')).toBeUndefined();
    const usb = { dataLogs: [log('Trend', { device: 'USBX61' })], alarmLogs: [] };
    expect(check(usb).config.storageMedium).toBe('usb_custom');
    expect(check({}, { storageSizeGb: 2, alarmsPerDay: 0 }).config.storageMedium).toBe('sd_2g');
    expect(check({}, { storageSizeGb: 64, alarmsPerDay: 0 }).config.storageMedium).toBe('sd_custom_x51');
  });

  it('is quiet about a project without mistakes', () => {
    expect(check().issues).toEqual([]);
  });

  it('finds the mistakes of the project', () => {
    expect(text(check({}, { storageSizeGb: 2, alarmsPerDay: 100 }))).toContain('It can fill up');
    expect(text(check({ tags: Array.from({ length: 5 }, (_, i) => tag(`P${i}`, { factor: 1 })) }))).toMatch(/will be kept instead of 30 d/);
    expect(text(check({ tags: [tag('P1'), tag('Lost', { log: '' })] }))).toContain('Logging tags without a log: Lost');
    expect(text(check({ alarmLogs: [log('Alarms', { classes: [] })] }))).toContain('without an alarm class: Alarms');
    expect(text(check({ alarmLogs: [log('Alarms', { classes: ['Alarm'], device: 'USBX61' })] }))).toContain('different media: SDX51, USBX61');
    expect(text(check({ dataLogs: [log('Trend', { device: 'Off' })] }))).toContain('No storage device for a log: Trend');
    expect(text(check({ dataLogs: [log('Trend'), log('Spare')] }))).toContain('No tag writes to the data log: Spare');
    expect(text(check({ dataLogs: [log('Trend', { segMb: 4, maxMb: 4000 })], tags: [tag('P1', { factor: 1 })] }))).toContain('fills up before its period ends');
    expect(text(check({ dataLogs: [log('Trend', { segMb: 400 })], tags: Array.from({ length: 50 }, (_, i) => tag(`P${i}`, { factor: 1 })) }))).toContain('fewer than three segments fit');
    expect(text(check({ alarmLogs: [log('Alarms', { hours: 8760, classes: ['Alarm'], maxMb: 2000 })] }))).toMatch(/With 7-day segments .* MB instead of 1,460 MB/);
    expect(text(check({ skipped: 3 }))).toContain('could not read: 3');
  });

  it('says what it had to assume', () => {
    const { assumptions } = check({ types: [], tags: [tag('A', { cycle: 'MyCycle' }), tag('B', { mode: 'OnChange' })], auditLogs: [log('Audit')] });
    expect(assumptions).toHaveLength(4);
    expect(assumptions.join('\n')).toContain('1 second is assumed: A');
    expect(check().assumptions).toEqual([]);
  });
});

describe('worst case of a data log', () => {
  const door = (count: number, patch: object = {}) =>
    Array.from({ length: count }, (_, i) =>
      tag(`D${i}`, { mode: 'OnChange', cycle: undefined, smoothing: 'SwingingDoor', delta: 0.5, minSec: 5, maxSec: 900, ...patch })
    );

  it('takes the highest rate the settings allow', () => {
    const base: UnifiedTag = { id: 't', description: '', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 1, dataType: 'Real' };
    expect(worstLoggingRate({ ...base, smoothingMode: 'swinging_door', smoothingDelta: 1 })).toBe(0.5);
    expect(worstLoggingRate({ ...base, minTimeSec: 10 })).toBe(0.1);
    expect(worstLoggingRate({ ...base, mode: 'onchange', minTimeSec: 5 })).toBe(0.2);
    expect(worstLoggingRate({ ...base, mode: 'onchange' })).toBeUndefined();
    expect(worstLoggingRate({ ...base, mode: 'ondemand', minTimeSec: 5 })).toBeUndefined();
  });

  it('is sized without the reserve and compared with the limit', () => {
    // 5 tags x 1 record/s x 80 B = 32.96 MB a day, plus the segment overhead, in steps of 4 MB
    const tags = door(5, { minSec: 1 });
    const small = check({ tags });
    const { sizeMb, unlimitedTags } = small.worst.get('dl_tia_1')!;
    expect(unlimitedTags).toBe(0);
    expect(sizeMb).toBe(36 * 30);
    expect(text(small)).toContain('1,000 MB limit is too small for the worst case');
    // The segments look empty only because the usual rate is an assumption
    expect(text(small)).not.toContain('almost empty');
    expect(text(check({ tags, dataLogs: [log('Trend', { maxMb: 1080 })] }))).not.toContain('worst case');
  });

  it('can size the logs of the TIA script', () => {
    const { tags, config, result, worst } = check({ tags: door(5, { minSec: 1 }) });
    const sizes = (items: typeof result.logItems) =>
      buildOpennessPlan(tags, config, items).dataLogs.map((entry) => [entry.segMb, entry.maxMb]);
    expect(sizes(result.logItems)).toEqual([[4, 120]]);
    expect(sizes(withWorstCase(result.logItems, worst))).toEqual([[36, 1080]]);
    // Alarm logs and logs whose worst case is not larger stay as they are
    const items = withWorstCase(result.logItems, worst);
    expect(items[1]).toBe(result.logItems[1]);
    expect(withWorstCase(result.logItems, new Map([['dl_tia_1', { sizeMb: 1, segmentMb: 1, unlimitedTags: 0 }]]))).toEqual(result.logItems);
  });

  it('is not repeated when the limit is too small for the usual load', () => {
    const busy = check({ tags: Array.from({ length: 50 }, (_, i) => tag(`P${i}`, { factor: 1, smoothing: 'Value', delta: 1 })) });
    expect(text(busy)).toMatch(/will be kept instead of 30 d/);
    expect(text(busy)).not.toContain('worst case');
  });

  it('counts tags that nothing limits and says so', () => {
    const { worst } = check({ tags: [...door(2), ...door(1, { smoothing: undefined, minSec: undefined })] });
    const entry = worst.get('dl_tia_1')!;
    expect(entry.unlimitedTags).toBe(1);
    expect(describeWorstCase(entry, { neededMb: 1e6, retentionDays: 30 }, 'en')?.text).toMatch(/^Tags whose settings do not limit the rate: 1\./);
    expect(describeWorstCase({ sizeMb: 10, segmentMb: 1, unlimitedTags: 0 }, { neededMb: 20, retentionDays: 30 }, 'en')).toBeNull();
    expect(describeWorstCase({ sizeMb: 200, segmentMb: 1, unlimitedTags: 0 }, { neededMb: 20, limitMb: 100, retentionDays: 30 }, 'en')).toMatchObject({
      tooSmall: true,
      text: expect.stringContaining('about 15 d will be kept'),
    });
  });
});
