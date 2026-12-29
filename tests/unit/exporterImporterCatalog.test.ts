import { describe, it, expect } from 'vitest';
import fs from 'fs';
import path from 'path';
import {
  generateTiaPortalXlsx,
  generateTiaPortalAlarmXlsx,
  generateTiaPortalCsv,
  sanitizeName,
  escapeCsvCell,
  TIA_HMI_TAGS_HEADERS,
  TIA_COMFORT_HMI_TAGS_HEADERS,
} from '../../src/lib/tiaExporter';
import {
  parseCycleString,
  parseDataTypeString,
  parseModeString,
  detectColumns,
  parseCsvText,
  parseSpreadsheetBuffer,
  convertToProfessionalTags,
  convertToMasterTags,
} from '../../src/lib/tagImporter';
import { standardAcquisitionCycle } from '../../src/lib/tiaSchema';
import { getSiemensArticle, normalizeStorageMedium } from '../../src/lib/calculator/mlfbCatalog';
import { INDUSTRY_PRESETS, getPresetUnifiedTags, getPresetMasterTags } from '../../src/lib/presets';
import { translations } from '../../src/lib/i18n';

describe('MLFB Catalog, TIA Exporter, Tag Importer & Presets', () => {
  it('returns only verified Siemens MLFBs and migrates legacy keys safely', () => {
    expect(getSiemensArticle('sd_2g').mlfb).toBe('6AV2181-8XP00-0AX0');
    expect(getSiemensArticle('sd_32g_indoor').mlfb).toBe('6AV6881-0AP40-0AA0');
    expect(getSiemensArticle('sd_32g_outdoor').mlfb).toBe('6AV6881-0AQ40-0AA0');
    expect(getSiemensArticle('usb_16g').mlfb).toBe('6ES7648-0DC60-0AA0');
    expect(getSiemensArticle('usb_16g').capacityGb).toBe(16);
    expect(normalizeStorageMedium('sd_12g')).toBe('sd_32g_indoor');
    expect(normalizeStorageMedium('sd_custom_x52')).toBe('sd_custom_x51');
    expect(normalizeStorageMedium('usb_128g')).toBe('usb_custom');
  });

  it('parses cycles accurately across EN, RU, and DE locales (500 мс, 10 мин, 1 Std)', () => {
    expect(parseCycleString('T250ms')).toBe(0.25);
    expect(parseCycleString('500 мс')).toBe(0.5);
    expect(parseCycleString('10 мин')).toBe(600);
    expect(parseCycleString('1 Std')).toBe(3600);
    expect(parseCycleString('2 ч')).toBe(7200);
    expect(parseCycleString('1 Tag')).toBe(86400);
    expect(parseCycleString('2 дн')).toBe(172800);
    expect(parseCycleString('5 с')).toBe(5);
    // Units followed by other text and composite cycles
    expect(parseCycleString('500 мс (быстро)')).toBe(0.5);
    expect(parseCycleString('1 мин 30 с')).toBe(90);
    expect(parseCycleString('1h 30min')).toBe(5400);
    expect(parseCycleString('T1min')).toBe(60);
    expect(parseCycleString('1 s (max 10 s)')).toBe(1);
    expect(parseCycleString('')).toBe(1);
  });

  it('maps 64-bit PLC types (LInt, ULInt, LWord, DTL) and modes (On demand / On change) accurately', () => {
    expect(parseDataTypeString('LInt')).toBe('LReal');
    expect(parseDataTypeString('LWord')).toBe('LReal');
    expect(parseDataTypeString('DTL')).toBe('LReal');
    expect(parseDataTypeString('DateTime')).toBe('LReal');
    expect(parseDataTypeString('UDInt')).toBe('DInt');
    expect(parseDataTypeString('Word')).toBe('Int');
    expect(parseDataTypeString('Time')).toBe('DInt');
    expect(parseDataTypeString('WString')).toBe('String');
    expect(parseModeString('On demand')).toBe('ondemand');
    expect(parseModeString('По требованию')).toBe('ondemand');
    expect(parseModeString('On change')).toBe('onchange');
    expect(parseModeString('Bei Änderung')).toBe('onchange');
  });

  it('parses RFC 4180 multi-line quoted CSVs and protects CSV exports against formula injection', () => {
    const csv = 'Name;DataType;Comment\n"Tag_A";Real;"Line 1, with comma\nLine 2"';
    const rows = parseCsvText(csv);
    expect(rows.length).toBe(2);
    expect(rows[1][2]).toContain('Line 1, with comma\nLine 2');

    expect(escapeCsvCell('=CMD()')).toBe("'=CMD()");
    expect(escapeCsvCell('+1+1')).toBe("'+1+1");
    expect(escapeCsvCell('a;b')).toBe('"a;b"');
    // Negative limits are numbers, not formulas
    expect(escapeCsvCell(-40)).toBe('-40');
  });

  it('transliterates Cyrillic to strict ASCII and deduplicates colliding tag names in XLSX exports', async () => {
    expect(sanitizeName('Давление_1')).toBe('Davlenie_1');
    // Only cycles that exist in every TIA project, never slower than the logging cycle
    expect(standardAcquisitionCycle(1.5, 'unified')).toBe('T1s');
    expect(standardAcquisitionCycle(45, 'unified')).toBe('T10s');
    expect(standardAcquisitionCycle(2, 'comfort')).toBe('2 s');

    const bytes = await generateTiaPortalXlsx(
      'unified',
      [
        { id: '1', name: 'Давление', processTag: 'DB1.P1', description: 'P1', mode: 'ondemand', cycleSec: 0, entriesPerSec: 0.02, count: 3, dataType: 'Real', highLimit: 100 },
        { id: '2', name: 'Давление', processTag: 'DB1.P2', description: 'P2', mode: 'cyclic', cycleSec: 2, entriesPerSec: 0.5, count: 1, dataType: 'Real' },
      ],
      'Trend_Logs'
    );

    const parsed = await parseSpreadsheetBuffer(bytes.slice().buffer);
    expect(parsed.sheetNames).toContain('Hmi Tags');
    expect(parsed.sheetNames).toContain('Substitute Value Usage');
    expect(parsed.sheetNames).toContain('Logging Config');
    expect(parsed.tags.length).toBe(2);
    // Names are ASCII and deduplicated
    expect(parsed.tags[0].name).toBe('Davlenie');
    expect(parsed.tags[1].name).toBe('Davlenie_2');
    // Round-trip preserves count and mode via Logging Config sheet!
    expect(parsed.tags[0].count).toBe(3);
    expect(parsed.tags[0].mode).toBe('ondemand');
    expect(parsed.tags[0].processTag).toBe('DB1.P1');

    // Comfort export uses Comfort headers (27 cols) and Word alarm triggers
    const comfortXlsx = await generateTiaPortalXlsx(
      'comfort',
      [{ id: 'c1', name: 'Pump1', description: 'Pump', mode: 'cyclic', cycleSec: 2, count: 1, dataType: 'Real' }],
      'Data_Log_1'
    );
    const XLSX = await import('xlsx');
    const cWb = XLSX.read(comfortXlsx, { type: 'array' });
    const cRows = XLSX.utils.sheet_to_json<unknown[]>(cWb.Sheets['Hmi Tags'], { header: 1 });
    expect((cRows[0] as string[]).length).toBe(TIA_COMFORT_HMI_TAGS_HEADERS.length);

    const uWb = XLSX.read(bytes, { type: 'array' });
    const uRows = XLSX.utils.sheet_to_json<unknown[]>(uWb.Sheets['Hmi Tags'], { header: 1 });
    expect((uRows[0] as string[]).length).toBe(TIA_HMI_TAGS_HEADERS.length);
    // Acquisition mode for ondemand is 'On demand' (never invalid 'On change' or T100ms!)
    expect((uRows[1] as string[])[14]).toBe('On demand');

    // Comfort discrete alarm trigger uses Word, not Bool
    const comfortAlarmXlsx = await generateTiaPortalAlarmXlsx(
      [{ id: 'a1', name: 'Motor_Fault', triggerType: 'digital', eventsPerDay: 5, count: 1 }],
      undefined,
      { platform: 'comfort' }
    );
    const caWb = XLSX.read(comfortAlarmXlsx, { type: 'array' });
    const caRows = XLSX.utils.sheet_to_json<unknown[]>(caWb.Sheets['Hmi Tags'], { header: 1 });
    expect((caRows[1] as string[])[4]).toBe('Word');

    // Direct Master Tags Hub CSV & XLSX export
    const masterTags = getPresetMasterTags(INDUSTRY_PRESETS[0], 'en');
    const masterCsv = generateTiaPortalCsv('master_tags', masterTags);
    expect(masterCsv).toContain('Header_Pressure');
    const masterXlsx = await generateTiaPortalXlsx('master_tags', masterTags);
    expect(masterXlsx.byteLength).toBeGreaterThan(1000);
  });

  it('classifies imported Professional tags with unified <= 60s Fast rule and parses real test_impTeg.xlsx when present', async () => {
    const proTags = convertToProfessionalTags([
      { name: 'Fast10', dataType: 'Real', mode: 'cyclic', cycleSec: 10, entriesPerSec: 0.1, count: 1 },
      { name: 'Fast60', dataType: 'Real', mode: 'cyclic', cycleSec: 60, entriesPerSec: 1 / 60, count: 1 },
      { name: 'Slow300', dataType: 'Real', mode: 'cyclic', cycleSec: 300, entriesPerSec: 1 / 300, count: 1 },
    ]);
    expect(proTags[0].archiveType).toBe('fast');
    expect(proTags[1].archiveType).toBe('fast');
    expect(proTags[2].archiveType).toBe('slow');

    // Guarded check on real TIA export sample file (never silently skips other tests!)
    const samplePath = path.resolve(process.cwd(), 'test_impTeg.xlsx');
    if (fs.existsSync(samplePath)) {
      const buf = fs.readFileSync(samplePath);
      const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
      const res = await parseSpreadsheetBuffer(ab);
      expect(res.tags.length).toBeGreaterThan(0);
      const masters = convertToMasterTags(res.tags);
      expect(masters.length).toBe(res.tags.length);
    }
  });

  it('detects Logging columns over Acquisition columns and avoids false matches on Confirmation Type / Mandatory Commenting', () => {
    const cols = detectColumns([
      'Name',
      'Confirmation Type',
      'Mandatory Commenting',
      'DataType',
      'Acquisition mode',
      'Logging mode',
      'Acquisition cycle',
      'Logging cycle',
      'Comment [en-US]',
    ]);
    expect(cols.nameIdx).toBe(0);
    expect(cols.typeIdx).toBe(3);
    expect(cols.modeIdx).toBe(5);
    expect(cols.cycleIdx).toBe(7);
    expect(cols.commentIdx).toBe(8);
  });

  it('provides localized bilingual presets and strict RU/EN i18n key parity', () => {
    const ruTags = getPresetUnifiedTags(INDUSTRY_PRESETS[0], 'ru');
    const enTags = getPresetUnifiedTags(INDUSTRY_PRESETS[0], 'en');
    expect(ruTags[0].description).toMatch(/[А-Яа-я]/);
    expect(enTags[0].description).not.toMatch(/[А-Яа-я]/);

    const ruKeys = Object.keys(translations.ru).sort();
    const enKeys = Object.keys(translations.en).sort();
    expect(ruKeys).toEqual(enKeys);
  });
});
