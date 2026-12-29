import { describe, it, expect } from 'vitest';
import { buildOpennessPlan, generateOpennessScript } from '../../src/lib/tiaOpenness';
import { standardAcquisitionCycle, tiaLoggingCycle } from '../../src/lib/tiaSchema';
import { calculateUnified } from '../../src/lib/calculator/unifiedEngine';
import { createDefaultUnifiedConfig, createDefaultUnifiedTags } from '../../src/lib/projectDefaults';
import type { UnifiedConfig, UnifiedTag } from '../../src/lib/types';

const base: UnifiedTag = {
  id: 't',
  name: 'Pressure',
  description: '',
  mode: 'cyclic',
  cycleSec: 1,
  entriesPerSec: 1,
  count: 1,
  dataType: 'Real',
};

function planOf(tags: UnifiedTag[], patch: Partial<UnifiedConfig> = {}) {
  const config = { ...createDefaultUnifiedConfig(), ...patch };
  return buildOpennessPlan(tags, config, calculateUnified(tags, config).logItems);
}

/** The data block exactly as PowerShell reads it: up to the first line that starts with '@. */
function readData(script: string) {
  const lines = script.split('\r\n');
  const start = lines.indexOf("$json = @'");
  const end = lines.findIndex((line, index) => index > start && line.startsWith("'@"));
  return { text: lines.slice(start + 1, end).join('\n'), after: lines[end] };
}

describe('TIA Openness script', () => {
  it('passes the calculated sizes and periods of every enabled log', () => {
    const config = createDefaultUnifiedConfig();
    const tags = createDefaultUnifiedTags('en');
    const { logItems } = calculateUnified(tags, config);
    const plan = buildOpennessPlan(tags, config, logItems);
    const trend = logItems.find((item) => item.name === 'Trend_Logs')!;
    expect(plan.dataLogs).toEqual([
      {
        name: 'Trend_Logs',
        days: 30,
        segDays: 1,
        segHours: 0,
        maxMb: Math.ceil(trend.totalLogMb),
        segMb: Math.ceil(trend.sqliteSegmentMb),
      },
    ]);
    expect(plan.tags).toHaveLength(trend.tagCount!);
    expect(plan.medium).toBe('SD');
  });

  it('gives an alarm class to one log only and maps events to Information', () => {
    const plan = planOf([base]);
    expect(plan.alarmLogs.map((log) => [log.name, log.classes])).toEqual([
      ['Alarms_log', ['Alarm']],
      ['Events_log', ['Information', 'Warning']],
    ]);
  });

  it('skips disabled logs together with their tags', () => {
    const plan = planOf([base, { ...base, id: 'b', name: 'Off_Tag', dataLogId: 'off' }], {
      dataLogs: [
        { id: 'on', name: 'On', enabled: true, segmentHours: 36, retentionDays: 9 },
        { id: 'off', name: 'Off', enabled: false },
      ],
    });
    expect(plan.dataLogs.map((log) => [log.name, log.days, log.segDays, log.segHours])).toEqual([['On', 9, 1, 12]]);
    expect(plan.tags.map((tag) => tag.name)).toEqual(['Pressure']);
  });

  it('carries smoothing, limits and triggers in the names TIA Openness uses', () => {
    const plan = planOf([
      { ...base, smoothingMode: 'swinging_door', smoothingDelta: 0.5, maxTimeSec: 60, limitScope: 'greater', highLimit: 9, lowLimit: 1 },
      { ...base, id: 'c', name: 'Old_Less', limitScope: 'less_or_equal', lowLimit: 7 },
      { ...base, id: 'b', name: 'Batch', mode: 'ondemand', dataType: 'String', triggerMode: 'change', triggerTag: 'Start', count: 2 },
    ]);
    expect(plan.tags[0]).toMatchObject({ mode: 'Cyclic', cycle: 'T1s', factor: 1, smoothing: 'SwingingDoor', delta: 0.5, maxSec: 60, scope: 'Greater', low: 1 });
    // TIA Portal disables the high limit for "greater" and the low one for "less"
    expect(plan.tags[0].high).toBeUndefined();
    expect(plan.tags[1]).toMatchObject({ scope: 'LessOrEqual', high: 7 });
    expect(plan.tags[1].low).toBeUndefined();
    expect(plan.tags.slice(2).map((tag) => tag.name)).toEqual(['Batch_1', 'Batch_2']);
    expect(plan.tags[2]).toMatchObject({ type: 'WString', mode: 'OnDemand', trigger: 'RisingAndFallingEdge', triggerTag: 'Start' });
    expect(plan.tags[2].cycle).toBeUndefined();
  });

  it('reports what has to be set manually', () => {
    const { notes } = planOf([{ ...base, compressionMode: 'average', count: 3 }], { includeAudit: true, deviceModel: 'ubp_mtp700' });
    expect(notes).toMatchObject({ aggregation: 3, auditTrail: true, verifiedDevice: false });
  });

  it('splits a cycle into a cycle of TIA Portal and a whole factor', () => {
    expect(tiaLoggingCycle(0.5)).toEqual({ cycle: 'T500ms', factor: 1 });
    expect(tiaLoggingCycle(1, 5)).toEqual({ cycle: 'T1s', factor: 5 });
    expect(tiaLoggingCycle(45)).toEqual({ cycle: 'T5s', factor: 9 });
    expect(tiaLoggingCycle(120)).toEqual({ cycle: 'T10s', factor: 12 });
    expect(tiaLoggingCycle(86400)).toEqual({ cycle: 'T10s', factor: 8640 });
    expect(tiaLoggingCycle(1, 1.5)).toEqual({ cycle: 'T500ms', factor: 3 });
  });

  it('never uses a cycle TIA Portal V19 does not know', () => {
    const seconds: Record<string, number> = { T500ms: 0.5, T1s: 1, T2s: 2, T5s: 5, T10s: 10 };
    for (const sec of [0.5, 1, 1.5, 3, 15, 60, 90, 300, 900, 3600, 86400]) {
      const { cycle, factor, rounded } = tiaLoggingCycle(sec);
      expect(seconds[cycle] * factor).toBeCloseTo(sec);
      expect(rounded).toBeUndefined();
      expect(Object.keys(seconds)).toContain(standardAcquisitionCycle(sec, 'unified'));
    }
    // T250ms exists, but not for logging
    expect(standardAcquisitionCycle(0.25, 'unified')).toBe('T250ms');
    expect(tiaLoggingCycle(0.75)).toEqual({ cycle: 'T500ms', factor: 2, rounded: true });
    expect(planOf([{ ...base, cycleSec: 0.75, count: 4 }]).notes.roundedCycles).toBe(4);
  });

  it('keeps project data as text: names from a foreign file cannot become commands', () => {
    const evil = "x\r\n'@\r\nStart-Process calc\r\n$(calc) \u2019; calc";
    const script = generateOpennessScript(
      planOf([{ ...base, name: evil, triggerTag: evil, mode: 'ondemand', tia: { Name: evil, 'HMI DataType': evil } }]),
      'en'
    );
    const { text, after } = readData(script);
    expect(after).toBe("'@");
    expect(JSON.parse(text).tags[0]).toMatchObject({ name: evil, type: evil, triggerTag: evil.trim() });
    expect(/^[\x20-\x7e\n]*$/.test(text)).toBe(true);
    expect(script.replace(text.replace(/\n/g, '\r\n'), '')).not.toContain('calc)');
  });

  it('is readable by Windows PowerShell 5.1 and never saves the project', () => {
    for (const lang of ['ru', 'en'] as const) {
      const script = generateOpennessScript(planOf([base]), lang);
      expect(script.startsWith('\ufeff#')).toBe(true);
      expect(script.replace(/\r\n/g, '')).not.toContain('\n');
      expect(script).not.toMatch(/\.Save\(|undefined|\[object/);
      expect(script).toContain('CommitOnDispose');
    }
  });
});
