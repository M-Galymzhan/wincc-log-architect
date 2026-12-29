import { describe, it, expect } from 'vitest';
import * as XLSX from 'xlsx';
import {
  TIA_HMI_TAGS_HEADERS,
  generateTiaPortalCsv,
  generateTiaPortalXlsx,
  makeUniqueName,
} from '../../src/lib/tiaExporter';
import {
  convertToMasterTags,
  convertToUnifiedTags,
  parseCsvText,
  parseRowsToTags,
  parseSpreadsheetBuffer,
  resolveImportedLogs,
} from '../../src/lib/tagImporter';
import type { ComfortTag, MasterLoggingTag, UnifiedTag } from '../../src/lib/types';

type Cells = Record<string, string | number | boolean>;

/** Workbook in the form TIA Portal exports it: engineering data, no logging parameters. */
function tiaWorkbook(rows: Cells[], extraHeaders: string[] = []): ArrayBuffer {
  const headers = [...TIA_HMI_TAGS_HEADERS, ...extraHeaders];
  const defaults: Cells = {
    Path: '<No Value>',
    Connection: '<No Value>',
    'PLC tag': '<No Value>',
    DataType: 'Real',
    'HMI DataType': 'Real',
    Length: 4,
    'Access Method': 'Symbolic access',
    'Acquisition mode': 'Cyclic in operation',
    'Acquisition cycle': 'T1s',
    'Limit Upper 2 Type': 'None',
    'Limit Lower 2 Type': 'None',
    'Linear scaling': 'False',
    'End value PLC': 10,
    'Start value PLC': 0,
    'End value HMI': 100,
    'Start value HMI': 0,
    Scope: 'System-wide',
  };
  const wb = XLSX.utils.book_new();
  const table = [headers, ...rows.map((row) => headers.map((h) => ({ ...defaults, ...row })[h] ?? '<No Value>'))];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(table), 'Hmi Tags');
  return new Uint8Array(XLSX.write(wb, { bookType: 'xlsx', type: 'array' })).slice().buffer;
}

function readSheet(bytes: Uint8Array, name: string): Cells[] {
  return XLSX.utils.sheet_to_json<Cells>(XLSX.read(bytes, { type: 'array' }).Sheets[name]);
}

const tag: UnifiedTag = {
  id: '1',
  name: 'Boiler_Pressure',
  processTag: 'DB1.Pressure',
  description: 'Давление котла',
  mode: 'cyclic',
  cycleSec: 45,
  cycleFactor: 1,
  entriesPerSec: 1 / 45,
  count: 3,
  dataType: 'Real',
  dataLogId: 'dl2',
  limitScope: 'outside_limits',
  highLimit: 12.5,
  lowLimit: -40,
  smoothingMode: 'swinging_door',
  smoothingDelta: 0.7,
  maxTimeSec: 600,
  minTimeSec: 5,
  compressionMode: 'average',
};
const logs = [
  { id: 'dl1', name: 'Trend_Logs' },
  { id: 'dl2', name: 'Boiler_Log' },
];

describe('TIA Portal round trip', () => {
  it('returns every logging parameter from an exported workbook', async () => {
    const onChange: UnifiedTag = {
      ...tag,
      id: '2',
      name: 'Valve_State',
      description: '',
      mode: 'onchange',
      entriesPerSec: 0.003,
      count: 1,
      dataType: 'Bool',
      dataLogId: 'dl1',
      limitScope: 'no_limits',
      highLimit: undefined,
      lowLimit: undefined,
      triggerMode: 'rising_edge',
      triggerTag: 'Batch',
      triggerBit: 3,
    };
    const bytes = await generateTiaPortalXlsx('unified', [tag, onChange], 'Trend_Logs', logs);
    const { tags: parsed, notices } = await parseSpreadsheetBuffer(bytes.slice().buffer, undefined, 'en');
    expect(notices).toEqual([]);
    const { logIds } = resolveImportedLogs(parsed, logs, (name) => ({ id: name, name }));
    expect(logIds).toEqual(['dl2', 'dl1']);

    const [first, second] = convertToUnifiedTags(parsed);
    const { id: _id, dataLogId: _log, entriesPerSec: _rate, ...expected } = tag;
    void [_id, _log, _rate];
    expect(first).toMatchObject(expected);
    expect(second).toMatchObject({
      mode: 'onchange',
      description: '',
      triggerMode: 'rising_edge',
      triggerTag: 'Batch',
      triggerBit: 3,
    });
    // The logging mode used to come back as cyclic
    expect(second.entriesPerSec).toBeCloseTo(0.003, 6);
  });

  it('keeps the description of the user in the TIA comment', async () => {
    const [row] = readSheet(await generateTiaPortalXlsx('unified', [tag], 'Trend_Logs', logs), 'Hmi Tags');
    expect(row['Comment [en-US]']).toBe('Давление котла [x3]');
    expect(row['Acquisition cycle']).toBe('T10s');
    expect(row['Limit Lower 2']).toBe(-40);
  });

  it('returns the same parameters from CSV, negative limits included', () => {
    const { tags: parsed } = parseRowsToTags(
      parseCsvText(generateTiaPortalCsv('unified', [tag], 'Trend_Logs', logs)),
      'en'
    );
    expect(parsed[0]).toMatchObject({
      name: 'Boiler_Pressure',
      cycleSec: 45,
      count: 3,
      lowLimit: -40,
      highLimit: 12.5,
      limitScope: 'outside_limits',
      targetLogName: 'Boiler_Log',
      comment: 'Давление котла',
    });
  });

  it('preserves engineering data of a TIA export: types, connection, path, scaling, comments', async () => {
    const source = tiaWorkbook(
      [
        {
          Name: 'Motor.Status Word',
          Path: 'PLC1\\Motors',
          Connection: 'PLC1_RIO1',
          'PLC tag': 'DB5.Status',
          DataType: 'Word',
          'HMI DataType': 'Word',
          Length: 2,
          'Comment [en-US]': '<No Value>',
          'Comment [ru-RU]': 'Слово состояния',
          'Acquisition cycle': 'T250ms',
          'Linear scaling': 'True',
          'End value HMI': 500,
          'Limit Upper 2 Type': 'Constant',
          'Limit Upper 2': 90,
        },
        { Name: 'Stamp', DataType: 'DTL', 'HMI DataType': 'DateTime', Length: 12 },
      ],
      ['Comment [ru-RU]']
    );
    const parsed = await parseSpreadsheetBuffer(source, undefined, 'ru');
    expect(parsed.notices.length).toBe(1);
    expect(parsed.tags[0]).toMatchObject({ dataType: 'Int', comment: 'Слово состояния', highLimit: 90 });

    const master = convertToMasterTags(parsed.tags);
    // The process tag is never invented
    expect(master[1].processTag).toBe('');

    const rows = readSheet(await generateTiaPortalXlsx('master_tags', master), 'Hmi Tags');
    expect(rows[0]).toMatchObject({
      Name: 'Motor.Status Word',
      Path: 'PLC1\\Motors',
      Connection: 'PLC1_RIO1',
      'PLC tag': 'DB5.Status',
      DataType: 'Word',
      'HMI DataType': 'Word',
      Length: 2,
      'Comment [ru-RU]': 'Слово состояния',
      'Acquisition mode': 'Cyclic in operation',
      'Acquisition cycle': 'T250ms',
      'Linear scaling': 'True',
      'End value HMI': 500,
      'Limit Upper 2 Type': 'Constant',
      'Limit Upper 2': 90,
    });
    expect(rows[1]).toMatchObject({ DataType: 'DTL', 'HMI DataType': 'DateTime', Length: 12 });
  });

  it('writes the new type after the user changes it and drops a removed limit', async () => {
    const source = tiaWorkbook([
      { Name: 'A', DataType: 'Word', 'HMI DataType': 'Word', 'Limit Upper 2 Type': 'Constant', 'Limit Upper 2': 5 },
    ]);
    const { tags: parsed } = await parseSpreadsheetBuffer(source);
    const [edited] = convertToUnifiedTags(parsed);
    edited.dataType = 'Real';
    edited.highLimit = undefined;
    const [row] = readSheet(await generateTiaPortalXlsx('unified', [edited]), 'Hmi Tags');
    expect(row).toMatchObject({ DataType: 'Real', 'HMI DataType': 'Real', 'Limit Upper 2 Type': 'None' });
  });

  it('does not take service comments of older versions for a description', async () => {
    const { tags: parsed } = await parseSpreadsheetBuffer(
      tiaWorkbook([{ Name: 'Old', 'Comment [en-US]': 'Count: 12x, Log: Trend_Logs, Mode: cyclic, Rate: 1 rec/s' }])
    );
    expect(parsed[0].count).toBe(12);
    expect(parsed[0].comment).toBeUndefined();
  });

  it('produces unique names for long and case-variant names', () => {
    const used = new Set<string>();
    const long = 'Very_Long_Tag_Name_'.repeat(10);
    const names = Array.from({ length: 12 }, () => makeUniqueName(long, used));
    expect(new Set(names).size).toBe(12);
    expect(names.every((name) => name.length <= 120)).toBe(true);
    expect(makeUniqueName('Pump', used)).toBe('Pump');
    expect(makeUniqueName('PUMP', used)).toBe('PUMP_2');
  });

  it('creates missing logs but not archives of WinCC Professional', () => {
    const items = ['New_Log', 'trend_logs', 'TagLoggingFast', 'New_Log'].map((targetLogName, i) => ({
      name: `T${i}`,
      dataType: 'Real' as const,
      mode: 'cyclic' as const,
      cycleSec: 1,
      entriesPerSec: 1,
      count: 1,
      targetLogName,
    }));
    const result = resolveImportedLogs(items, logs, (name) => ({ id: `id_${name}`, name }));
    expect(result.created).toEqual(['New_Log']);
    expect(result.logIds).toEqual(['id_New_Log', 'dl1', 'dl1', 'id_New_Log']);
  });

  it('keeps master tag settings such as use of tag limits and change rate', async () => {
    const master: MasterLoggingTag = {
      id: 'm',
      name: 'Level',
      processTag: 'DB2.Level',
      description: 'Level',
      dataType: 'LReal',
      loggingMode: 'onchange',
      cycleSec: 10,
      cycleFactor: 2,
      changeRatePerSec: 0.04,
      useTagLimits: true,
      limitScope: 'greater_or_equal',
      highLimit: 80,
      count: 1,
      targetLogName: 'Level_Log',
    };
    const bytes = await generateTiaPortalXlsx('master_tags', [master]);
    const { tags: parsed } = await parseSpreadsheetBuffer(bytes.slice().buffer);
    expect(convertToMasterTags(parsed)[0]).toMatchObject({
      loggingMode: 'onchange',
      cycleSec: 10,
      cycleFactor: 2,
      changeRatePerSec: 0.04,
      useTagLimits: true,
      limitScope: 'greater_or_equal',
      highLimit: 80,
      targetLogName: 'Level_Log',
      dataType: 'LReal',
    });
  });

  it('gives a connection only to tags of the PLC', async () => {
    const bytes = await generateTiaPortalXlsx(
      'unified',
      [
        { ...tag, id: 'a', name: 'Internal', processTag: undefined, tia: undefined },
        { ...tag, id: 'b', name: 'From_PLC', processTag: 'DB1.Value', tia: undefined },
        { ...tag, id: 'c', name: 'Own', processTag: 'DB1.Other', tia: { Connection: 'PLC_2' } },
      ],
      'Trend_Logs',
      undefined,
      { connectionName: 'HMI_Connection_1' }
    );
    expect(readSheet(bytes, 'Hmi Tags').map((row) => [row.Name, row.Connection])).toEqual([
      ['Internal', '<No Value>'],
      ['From_PLC', 'HMI_Connection_1'],
      ['Own', 'PLC_2'],
    ]);
  });

  it('always names a tag table, because TIA Portal rejects an empty path', async () => {
    const bytes = await generateTiaPortalXlsx('unified', [
      { ...tag, id: 'a', name: 'New', tia: undefined },
      { ...tag, id: 'b', name: 'Imported', tia: { Path: 'PLC1\\Motors' } },
    ]);
    expect(readSheet(bytes, 'Hmi Tags').map((row) => [row.Name, row.Path])).toEqual([
      ['New', 'Default tag table'],
      ['Imported', 'PLC1\\Motors'],
    ]);
  });

  it('writes only values that WinCC Unified accepts on import', async () => {
    const plain = { ...tag, tia: undefined };
    const row = async (item: UnifiedTag, connectionName?: string) =>
      readSheet(await generateTiaPortalXlsx('unified', [item], 'Log', undefined, { connectionName }), 'Hmi Tags')[0];

    expect(await row(plain)).toMatchObject({
      Connection: '<No Value>',
      'PLC tag': '<No Value>',
      DataType: 'Real',
      Length: 4,
      'Acquisition mode': 'Cyclic in operation',
    });
    expect(await row({ ...plain, dataType: 'String' })).toMatchObject({
      DataType: 'WString',
      'HMI DataType': 'WString',
      Length: 254,
    });
    expect(await row({ ...plain, dataType: 'String' }, 'PLC1_RIO1')).toMatchObject({
      Connection: 'PLC1_RIO1',
      'PLC tag': 'DB1.Pressure',
      DataType: 'String',
      'HMI DataType': 'WString',
    });
    // Tags that came from a Comfort Panel project
    expect(await row({ ...plain, tia: { 'Acquisition mode': 'Cyclic continuous' } })).toMatchObject({
      'Acquisition mode': 'Cyclic in operation',
    });
  });

  it('writes only values that Comfort Panels accept on import', async () => {
    const comfortTag: ComfortTag = {
      id: 'c',
      name: 'Text',
      description: 'Text',
      mode: 'cyclic',
      cycleSec: 10,
      entriesPerSec: 0.1,
      count: 1,
      dataType: 'String',
    };
    const rows = readSheet(
      await generateTiaPortalXlsx('comfort', [
        comfortTag,
        { ...comfortTag, id: 'd', name: 'Old', dataType: 'Real', tia: { 'Acquisition mode': 'Cyclic continuous' } },
      ]),
      'Hmi Tags'
    );
    expect(rows[0]).toMatchObject({
      DataType: 'WString',
      Coding: 'Binary',
      'Acquisition mode': 'Cyclic in operation',
      'Acquisition cycle': '10 s',
    });
    expect(rows[1]).toMatchObject({
      DataType: 'Real',
      Coding: 'IEEE754',
      'Acquisition mode': 'Cyclic in operation',
    });
  });

  it('keeps the PLC address for the calculator when no connection is given', async () => {
    const bytes = await generateTiaPortalXlsx('unified', [{ ...tag, tia: undefined }]);
    const parsed = await parseSpreadsheetBuffer(new Uint8Array(bytes).slice().buffer);
    expect(convertToUnifiedTags(parsed.tags)[0].processTag).toBe('DB1.Pressure');
  });
});
