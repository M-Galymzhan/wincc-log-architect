import type { MasterLoggingTag, TagDataType, TiaSourceAttributes } from './types';

/** Column layout of the "Hmi Tags" sheet that TIA Portal exports for WinCC Unified devices. */
export const TIA_HMI_TAGS_HEADERS = [
  'Name',
  'Path',
  'Connection',
  'PLC tag',
  'DataType',
  'HMI DataType',
  'Length',
  'Access Method',
  'Address',
  'Start value',
  'Persistency',
  'Substitute value',
  'ID tag',
  'Comment [en-US]',
  'Acquisition mode',
  'Acquisition cycle',
  'Limit Upper 2 Type',
  'Limit Upper 2',
  'Limit Lower 2 Type',
  'Limit Lower 2',
  'Linear scaling',
  'End value PLC',
  'Start value PLC',
  'End value HMI',
  'Start value HMI',
  'Gmp relevant',
  'Confirmation Type',
  'RequiredFunctionRights',
  'Mandatory Commenting',
  'Scope',
];

/** The same sheet for Comfort Panels and RT Advanced. */
export const TIA_COMFORT_HMI_TAGS_HEADERS = [
  'Name',
  'Path',
  'Connection',
  'PLC tag',
  'DataType',
  'Length',
  'Coding',
  'Access Method',
  'Address',
  'Indirect addressing',
  'Index tag',
  'Start value',
  'ID tag',
  'Display name [en-US]',
  'Comment [en-US]',
  'Acquisition mode',
  'Acquisition cycle',
  'Limit Upper 2 Type',
  'Limit Upper 2',
  'Limit Lower 2 Type',
  'Limit Lower 2',
  'Linear scaling',
  'End value PLC',
  'Start value PLC',
  'End value HMI',
  'Start value HMI',
  'Gmp relevant',
];

export const TIA_SUBSTITUTE_VALUE_HEADERS = ['HMI Tag name', 'Substitute Value Usage'];

export const NO_VALUE = '<No Value>';

/** Tag table of every new device. TIA Portal V19 rejects "<No Value>" in the "Path" column. */
export const DEFAULT_TAG_TABLE = 'Default tag table';

/** What TIA Portal writes when a property has not been changed by the engineer. */
export const TIA_DEFAULT_CELLS: Record<string, string | number> = {
  Path: DEFAULT_TAG_TABLE,
  Connection: NO_VALUE,
  'PLC tag': NO_VALUE,
  Coding: 'Binary',
  'Access Method': 'Symbolic access',
  Address: NO_VALUE,
  'Indirect addressing': 'False',
  'Index tag': NO_VALUE,
  'Start value': NO_VALUE,
  Persistency: 'False',
  'Substitute value': NO_VALUE,
  'ID tag': 0,
  'Limit Upper 2 Type': 'None',
  'Limit Upper 2': NO_VALUE,
  'Limit Lower 2 Type': 'None',
  'Limit Lower 2': NO_VALUE,
  'Linear scaling': 'False',
  'End value PLC': 10,
  'Start value PLC': 0,
  'End value HMI': 100,
  'Start value HMI': 0,
  'Gmp relevant': 'False',
  'Confirmation Type': 'None',
  RequiredFunctionRights: NO_VALUE,
  'Mandatory Commenting': 'False',
  Scope: 'System-wide',
};

/** "Length" in bytes. TIA Portal warns about every numeric tag whose length does not match its type. */
export const TIA_TYPE_LENGTH: Record<TagDataType, number> = {
  Bool: 1,
  Int: 2,
  DInt: 4,
  Real: 4,
  LReal: 8,
  String: 254,
};

const KNOWN_COLUMNS = new Set([...TIA_HMI_TAGS_HEADERS, ...TIA_COMFORT_HMI_TAGS_HEADERS]);
/** Languages of comments and display names depend on the project. */
const TEXT_COLUMN = /^(Comment|Display name) \[[^\]]+\]$/;

export function isCommentColumn(header: string): boolean {
  return /^Comment \[[^\]]+\]$/.test(header);
}

export function isTiaColumn(header: string): boolean {
  return KNOWN_COLUMNS.has(header) || TEXT_COLUMN.test(header);
}

export function isEmptyCell(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  const text = String(value).trim();
  return text === '' || text === NO_VALUE;
}

/** SheetJS returns booleans and numbers, TIA writes "True" / "False". */
export function normalizeCell(value: unknown): string | number {
  if (typeof value === 'number') return value;
  if (typeof value === 'boolean') return value ? 'True' : 'False';
  return String(value).trim();
}

/**
 * Cells of an "Hmi Tags" row worth keeping: everything that differs from the TIA defaults,
 * except the PLC tag, which the calculator edits itself.
 */
export function collectTiaCells(headers: string[], row: unknown[]): TiaSourceAttributes | undefined {
  const cells: TiaSourceAttributes = {};
  headers.forEach((header, index) => {
    if (header === 'PLC tag' || !isTiaColumn(header) || isEmptyCell(row[index])) return;
    const value = normalizeCell(row[index]);
    const standard = TIA_DEFAULT_CELLS[header];
    if (standard !== undefined && String(standard).toLowerCase() === String(value).toLowerCase()) return;
    cells[header] = value;
  });
  return Object.keys(cells).length > 0 ? cells : undefined;
}

/**
 * Maps TIA Portal / PLC data types to the size classes of the calculator.
 * 64-bit integers, dates and durations go to LReal (8 bytes).
 */
export function parseDataTypeString(val: unknown): TagDataType {
  if (val === null || val === undefined) return 'Real';
  const str = String(val).trim().toLowerCase();

  if (str.includes('bool') || str.includes('binary')) return 'Bool';
  if (str.includes('string') || str.includes('char') || str.includes('text')) return 'String';
  if (
    /lreal|double|lint|lword|ltime|ltod|ldt|dtl|date_and_time|ldate|datetime|date time/.test(str) ||
    str.includes('64-bit')
  ) {
    return 'LReal';
  }
  if (str.includes('real') || str.includes('float')) return 'Real';
  if (/dint|dword|long/.test(str) || ['time', 'tod', 'time_of_day', 'timer'].includes(str)) return 'DInt';
  if (/int|word|short|byte|s5time/.test(str) || ['date', 'counter'].includes(str)) return 'Int';
  return 'Real';
}

/** TIA Portal V19 rejects "T1min" in a Unified project; longer logging cycles use a factor of T10s. */
const STANDARD_CYCLES: Record<'unified' | 'comfort', [number, string][]> = {
  unified: [
    [0.1, 'T100ms'],
    [0.25, 'T250ms'],
    [0.5, 'T500ms'],
    [1, 'T1s'],
    [2, 'T2s'],
    [5, 'T5s'],
    [10, 'T10s'],
  ],
  comfort: [
    [0.1, '100 ms'],
    [0.2, '200 ms'],
    [0.5, '500 ms'],
    [1, '1 s'],
    [2, '2 s'],
    [5, '5 s'],
    [10, '10 s'],
    [60, '1 min'],
    [300, '5 min'],
    [600, '10 min'],
    [3600, '1 h'],
  ],
};

/**
 * Longest cycle that exists in every TIA project and is not slower than the logging cycle.
 * A cycle the project does not know makes TIA Portal reject the row.
 */
export function standardAcquisitionCycle(
  loggingCycleSec: number,
  platform: 'unified' | 'comfort' | 'professional'
): string {
  const cycles = STANDARD_CYCLES[platform === 'comfort' ? 'comfort' : 'unified'];
  const wanted = Number.isFinite(loggingCycleSec) && loggingCycleSec > 0 ? loggingCycleSec : 1;
  let result = cycles[0][1];
  for (const [seconds, label] of cycles) {
    if (seconds <= wanted + 1e-9) result = label;
  }
  return result;
}

type Limits = Pick<MasterLoggingTag, 'limitScope' | 'lowLimit' | 'highLimit'>;

/**
 * TIA Portal compares "greater" with the low limit and "less" with the high one, the other field
 * is disabled. Projects saved before 3.3.0 may hold the value in the opposite field.
 */
export function getLowLimit(tag: Limits): number | undefined {
  if (tag.limitScope?.startsWith('less')) return undefined;
  return tag.lowLimit ?? (tag.limitScope?.startsWith('greater') ? tag.highLimit : undefined);
}

export function getHighLimit(tag: Limits): number | undefined {
  if (tag.limitScope?.startsWith('greater')) return undefined;
  return tag.highLimit ?? (tag.limitScope?.startsWith('less') ? tag.lowLimit : undefined);
}

/** Shortest cycle a logging tag accepts; T100ms and T250ms are for acquisition only. */
const MIN_LOGGING_CYCLE_SEC = 0.5;

/** Logging cycle as TIA Portal stores it: a cycle of the project and a whole factor. */
export function tiaLoggingCycle(
  cycleSec: number,
  cycleFactor = 1
): { cycle: string; factor: number; rounded?: true } {
  const cycles = STANDARD_CYCLES.unified.filter(([seconds]) => seconds >= MIN_LOGGING_CYCLE_SEC);
  const own = cycles.find(([seconds]) => Math.abs(seconds - cycleSec) < 1e-9);
  if (own && Number.isInteger(cycleFactor) && cycleFactor >= 1) return { cycle: own[1], factor: cycleFactor };
  const total = Math.max(cycles[0][0], cycleSec * Math.max(1, cycleFactor) || 1);
  for (let i = cycles.length - 1; i >= 0; i--) {
    const factor = total / cycles[i][0];
    if (factor >= 1 - 1e-9 && Math.abs(factor - Math.round(factor)) < 1e-6) {
      return { cycle: cycles[i][1], factor: Math.round(factor) };
    }
  }
  return { cycle: cycles[0][1], factor: Math.round(total / cycles[0][0]), rounded: true };
}

const UNITS: [RegExp, number][] = [
  [/^(ms|msec|мс|мсек)$/, 0.001],
  [/^(s|secs?|seconds?|sek|sekunden?|с|сек|секунд[аы]?)$/, 1],
  [/^(m|mins?|minutes?|minuten?|м|мин|минут[аы]?)$/, 60],
  [/^(h|hrs?|hours?|std|stunden?|ч|час|часа|часов)$/, 3600],
  [/^(d|days?|tage?|tagen|д|дн|день|дня|дней|сут|сутки|суток)$/, 86400],
];

function unitSeconds(word: string): number | null {
  const lower = word.toLowerCase();
  return UNITS.find(([pattern]) => pattern.test(lower))?.[1] ?? null;
}

/**
 * Parses cycles written in English, Russian or German: "T250ms", "500 мс (быстро)", "1 мин 30 с".
 * Returns seconds, or null when the text holds no cycle.
 */
export function parseCycle(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  const str = String(val).trim();
  // The letters after a number are the unit; neighbouring pairs such as "1 min 30 s" add up
  const pattern = /(\d+(?:[.,]\d+)?)\s*([a-zа-яё]+)/giy;
  const start = str.search(/\d+(?:[.,]\d+)?\s*[a-zа-яё]+/i);
  if (start >= 0) {
    let total = 0;
    let matched = false;
    pattern.lastIndex = start;
    for (let match = pattern.exec(str); match; match = pattern.exec(str)) {
      const factor = unitSeconds(match[2]);
      if (factor === null) break;
      total += parseFloat(match[1].replace(',', '.')) * factor;
      matched = true;
      while (/[\s_]/.test(str[pattern.lastIndex] ?? '')) pattern.lastIndex++;
    }
    if (matched && total > 0) return Math.max(0.01, Number(total.toFixed(4)));
  }
  const plain = parseFloat(str.replace(',', '.'));
  return Number.isFinite(plain) && plain > 0 ? Math.max(0.01, plain) : null;
}
