import {
  UnifiedTag,
  ComfortTag,
  ProfessionalTag,
  MasterLoggingTag,
  CompressionMode,
  Language,
  LimitScope,
  LoggingMode,
  SmoothingMode,
  TagDataType,
  TiaSourceAttributes,
  TriggerMode,
  createId,
} from './types';
import { DEFAULT_ONCHANGE_RATE, DEFAULT_ONDEMAND_RATE, PRO_FAST_MAX_CYCLE_SEC } from './calculator/loggingRates';
import { collectTiaCells, isCommentColumn, isEmptyCell, parseCycle, parseDataTypeString } from './tiaSchema';

export { parseDataTypeString };

const MAX_IMPORT_FILE_BYTES = 15 * 1024 * 1024; // 15 MB guard
const MAX_IMPORT_ROWS = 20000;

export interface ParsedTagItem {
  name: string;
  dataType: TagDataType;
  mode: LoggingMode;
  cycleSec: number;
  cycleFactor?: number;
  entriesPerSec: number;
  count: number;
  comment?: string;
  processTag?: string;
  connection?: string;
  targetLogName?: string;
  smoothingMode?: SmoothingMode;
  smoothingDelta?: number;
  maxTimeSec?: number;
  minTimeSec?: number;
  limitScope?: LimitScope;
  highLimit?: number;
  lowLimit?: number;
  useTagLimits?: boolean;
  compressionMode?: CompressionMode;
  compressionDelaySec?: number;
  sourceLog?: string;
  triggerMode?: TriggerMode;
  triggerTag?: string;
  triggerBit?: number;
  tia?: TiaSourceAttributes;
}

export interface ImportParseResult {
  success: boolean;
  filename: string;
  totalDetected: number;
  tags: ParsedTagItem[];
  errors: string[];
  /** Remarks that do not prevent the import. */
  notices?: string[];
  format: 'xlsx' | 'csv';
  sheetName?: string;
  sheetNames?: string[];
}

export interface DetectedColumns {
  nameIdx: number;
  typeIdx: number;
  cycleIdx: number;
  modeIdx: number;
  commentIdx: number;
  countIdx: number;
  plcTagIdx: number;
  connectionIdx: number;
  logNameIdx: number;
  smoothingIdx: number;
  deltaIdx: number;
  limitScopeIdx: number;
  cycleFactorIdx: number;
}

/** Cycle in seconds; an empty or unreadable cell gives one second. */
export function parseCycleString(val: unknown): number {
  return parseCycle(val) ?? 1;
}

/** Acquisition or logging mode in English, Russian or German. */
export function parseModeString(val: unknown): LoggingMode {
  if (val === null || val === undefined) return 'cyclic';
  const str = String(val).trim().toLowerCase();
  if (/demand|требов|триггер|trigger|bedarf/.test(str)) return 'ondemand';
  if (/change|измен|änderung|aenderung/.test(str)) return 'onchange';
  return 'cyclic';
}

function slug(val: unknown): string {
  return String(val ?? '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function parseSmoothingString(val: unknown): SmoothingMode | undefined {
  const s = slug(val);
  if (!s) return undefined;
  if (s.includes('swing')) return 'swinging_door';
  if (s.includes('relative')) return 'relative_value';
  if (s.includes('compare')) return 'compare_values';
  if (s === 'value' || s.includes('deadband')) return 'value';
  return s.startsWith('no') ? 'no_smoothing' : undefined;
}

const LIMIT_SCOPES: Record<string, LimitScope> = {
  no_limits: 'no_limits',
  none: 'no_limits',
  greater: 'greater',
  greater_than: 'greater',
  less: 'less',
  less_than: 'less',
  greater_or_equal: 'greater_or_equal',
  greater_than_or_equal: 'greater_or_equal',
  greater_than_or_equal_to: 'greater_or_equal',
  less_or_equal: 'less_or_equal',
  less_than_or_equal: 'less_or_equal',
  less_than_or_equal_to: 'less_or_equal',
  within_limits: 'within_limits',
  within: 'within_limits',
  within_or_equal: 'within_or_equal',
  within_limits_or_equal: 'within_or_equal',
  outside_limits: 'outside_limits',
  outside: 'outside_limits',
  outside_or_equal: 'outside_or_equal',
  outside_limits_or_equal: 'outside_or_equal',
};

const COMPRESSION_MODES: Record<string, CompressionMode> = {
  no_compression: 'no_compression',
  none: 'no_compression',
  minimum: 'minimum',
  maximum: 'maximum',
  min_with_timestamp: 'min_with_timestamp',
  minimum_with_timestamp: 'min_with_timestamp',
  max_with_timestamp: 'max_with_timestamp',
  maximum_with_timestamp: 'max_with_timestamp',
  sum: 'sum',
  average: 'average',
  time_average_stepped: 'time_average_stepped',
  end: 'end',
};

const TRIGGER_MODES: Record<string, TriggerMode> = {
  none: 'none',
  no_trigger: 'none',
  rising_edge: 'rising_edge',
  falling_edge: 'falling_edge',
  change: 'change',
  on_change: 'change',
};

function parseNumber(val: unknown): number | undefined {
  if (typeof val === 'number') return Number.isFinite(val) ? val : undefined;
  if (isEmptyCell(val)) return undefined;
  const text = String(val).trim().replace(/\s/g, '').replace(',', '.');
  const parsed = Number(text);
  return Number.isFinite(parsed) ? parsed : undefined;
}

function parseBoolean(val: unknown): boolean | undefined {
  if (typeof val === 'boolean') return val;
  const text = String(val ?? '').trim().toLowerCase();
  if (['true', 'yes', '1', 'да', 'ja'].includes(text)) return true;
  if (['false', 'no', '0', 'нет', 'nein'].includes(text)) return false;
  return undefined;
}

function parseText(val: unknown): string | undefined {
  return isEmptyCell(val) ? undefined : String(val).trim();
}

/**
 * Discovers column positions with priority for Logging columns over Acquisition columns
 * and guards against false positives (Confirmation Type, Mandatory Commenting, Trigger mode).
 */
export function detectColumns(headers: string[]): DetectedColumns {
  const norm = headers.map((h) => (h ? String(h).trim().toLowerCase() : ''));

  let nameIdx = norm.findIndex(
    (h) => h === 'name' || h === 'tag name' || h === 'имя' || h === 'тег' || h === 'tag' || h === 'имя тега'
  );
  if (nameIdx === -1) {
    nameIdx = norm.findIndex(
      (h) =>
        (h.includes('name') || h.includes('tag') || h.includes('тег')) &&
        !h.includes('substitute') &&
        !h.includes('plc') &&
        !h.includes('process') &&
        !h.includes('index') &&
        !h.includes('archive')
    );
  }

  // Data type: exclude 'confirmation type', 'limit ... type', 'trigger type', 'archive type'
  let typeIdx = norm.findIndex(
    (h) => h === 'datatype' || h === 'data type' || h === 'hmi datatype' || h === 'тип данных' || h === 'тип'
  );
  if (typeIdx === -1) {
    typeIdx = norm.findIndex(
      (h) =>
        (h.includes('datatype') || h.includes('data type') || h.includes('тип данных')) &&
        !h.includes('confirmation') &&
        !h.includes('limit') &&
        !h.includes('trigger') &&
        !h.includes('archive')
    );
  }

  // Cycle: prefer Logging cycle over Acquisition cycle
  let cycleIdx = norm.findIndex(
    (h) =>
      h === 'logging cycle' ||
      h === 'logging cycle (s)' ||
      h === 'cycle time' ||
      h === 'цикл архивации' ||
      h === 'archivierungszyklus'
  );
  if (cycleIdx === -1) {
    cycleIdx = norm.findIndex(
      (h) => h === 'acquisition cycle' || h === 'cycle' || h === 'цикл' || h === 'период'
    );
  }
  if (cycleIdx === -1) {
    cycleIdx = norm.findIndex(
      (h) => (h.includes('cycle') || h.includes('цикл') || h.includes('interval')) && !h.includes('factor')
    );
  }

  // Mode: prefer Logging mode over Acquisition mode; exclude Trigger mode & Smoothing mode
  let modeIdx = norm.findIndex((h) => h === 'logging mode' || h === 'режим архивации');
  if (modeIdx === -1) {
    modeIdx = norm.findIndex((h) => h === 'acquisition mode' || h === 'mode' || h === 'режим');
  }
  if (modeIdx === -1) {
    modeIdx = norm.findIndex(
      (h) =>
        (h.includes('mode') || h.includes('режим')) &&
        !h.includes('trigger') &&
        !h.includes('smooth') &&
        !h.includes('compress')
    );
  }

  // Comment: exclude 'mandatory commenting'
  let commentIdx = norm.findIndex(
    (h) => h === 'comment' || h === 'comment [en-us]' || h === 'description' || h === 'описание' || h === 'комментарий'
  );
  if (commentIdx === -1) {
    commentIdx = norm.findIndex(
      (h) =>
        (h.includes('comment') || h.includes('коммент') || h.includes('desc') || h.includes('описание')) &&
        !h.includes('mandatory')
    );
  }

  const countIdx = norm.findIndex(
    (h) => h === 'count' || h === 'qty' || h === 'кол-во' || h === 'количество'
  );

  let plcTagIdx = norm.findIndex(
    (h) => h === 'plc tag' || h === 'process tag' || h === 'адрес плк' || h === 'тег плк'
  );
  if (plcTagIdx === -1) {
    plcTagIdx = norm.findIndex(
      (h) =>
        (h.includes('plc tag') || h.includes('process tag') || h.includes('plc_tag')) &&
        !h.includes('substitute')
    );
  }

  const connectionIdx = norm.findIndex(
    (h) => h === 'connection' || h === 'соединение' || h === 'связь'
  );

  const logNameIdx = norm.findIndex(
    (h) =>
      h === 'data log' ||
      h === 'data log name' ||
      h === 'archive name' ||
      h === 'target log' ||
      h === 'архив' ||
      h === 'журнал'
  );
  const smoothingIdx = norm.findIndex((h) => h === 'smoothing' || h === 'smoothing mode');
  const deltaIdx = norm.findIndex((h) => h === 'deadband' || h === 'smoothing delta');
  const limitScopeIdx = norm.findIndex((h) => h === 'limit scope');
  const cycleFactorIdx = norm.findIndex((h) => h === 'cycle factor' || h === 'logging cycle factor');

  return {
    nameIdx,
    typeIdx,
    cycleIdx,
    modeIdx,
    commentIdx,
    countIdx,
    plcTagIdx,
    connectionIdx,
    logNameIdx,
    smoothingIdx,
    deltaIdx,
    limitScopeIdx,
    cycleFactorIdx,
  };
}

/**
 * Text the previous versions of this calculator put into the comment.
 * It repeats the logging parameters and must not become the user's description.
 */
const SERVICE_COMMENT = /^Count:\s*\d+x,\s*(?:Log|Archive):/i;

function splitComment(raw: string | undefined): { comment?: string; count?: number } {
  if (!raw) return {};
  if (SERVICE_COMMENT.test(raw)) {
    const count = Number(raw.match(/Count:\s*(\d+)x/i)?.[1]);
    return { count: count > 0 ? count : undefined };
  }
  const group = raw.match(/\s*\[x(\d+)\]\s*$/i);
  if (group) {
    const comment = raw.slice(0, group.index).trim();
    return { comment: comment || undefined, count: Number(group[1]) || undefined };
  }
  const legacy = raw.match(/Count:\s*(\d+)x/i);
  return { comment: raw, count: legacy ? Number(legacy[1]) || undefined : undefined };
}

function findHeaderRow(rows: unknown[][]): number {
  for (let r = 0; r < Math.min(5, rows.length); r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    const norm = row.map((c) => (c ? String(c).trim().toLowerCase() : ''));
    if (norm.some((c) => ['name', 'tag', 'tag name', 'имя', 'тег', 'имя тега'].includes(c) || c.includes('name'))) {
      return r;
    }
  }
  return 0;
}

const LOGGING_HEADERS = ['logging mode', 'logging cycle', 'logging cycle (s)', 'режим архивации', 'цикл архивации'];

function hasLoggingColumns(headers: string[]): boolean {
  return headers.some((h) => LOGGING_HEADERS.includes(h.trim().toLowerCase()));
}

/** "Hmi Tags" sheet written by TIA Portal itself or by this calculator. */
function isTiaTagSheet(headers: string[]): boolean {
  return headers.includes('Name') && headers.includes('Acquisition cycle') && headers.includes('Connection');
}

/**
 * Parses a raw 2D row array into tags. Errors stop the import of the affected rows,
 * notices only explain what the calculator had to assume.
 */
export function parseRowsToTags(
  rows: unknown[][],
  lang: Language = 'ru'
): { tags: ParsedTagItem[]; errors: string[]; notices: string[] } {
  const errors: string[] = [];
  const notices: string[] = [];
  const isRu = lang === 'ru';
  if (!rows || rows.length < 2) {
    errors.push(
      isRu ? 'Файл пуст или содержит только заголовок.' : 'File is empty or contains only a header row.'
    );
    return { tags: [], errors, notices };
  }

  const headerRowIdx = findHeaderRow(rows);
  const headers = (rows[headerRowIdx] ?? []).map((c) => (c === null || c === undefined ? '' : String(c).trim()));
  const cols = detectColumns(headers);

  if (cols.nameIdx === -1) {
    errors.push(
      isRu
        ? 'Не удалось определить столбец имени тега (Name / Tag).'
        : 'Could not detect the tag name column (Name / Tag).'
    );
    return { tags: [], errors, notices };
  }

  const dataRows = rows.length - (headerRowIdx + 1);
  if (dataRows > MAX_IMPORT_ROWS) {
    errors.push(
      isRu
        ? `Файл содержит более ${MAX_IMPORT_ROWS} строк. Импортированы первые ${MAX_IMPORT_ROWS}.`
        : `File exceeds ${MAX_IMPORT_ROWS} rows. Only the first ${MAX_IMPORT_ROWS} were imported.`
    );
  }

  const lower = headers.map((h) => h.toLowerCase());
  const column = (...names: string[]) => lower.findIndex((h) => names.includes(h));
  const extra = {
    maxTime: column('max time (s)', 'maximum time (s)', 'smoothing maximum time'),
    minTime: column('min time (s)', 'minimum time (s)', 'smoothing minimum time'),
    high: column('high limit', 'upper limit'),
    low: column('low limit', 'lower limit'),
    tiaHighType: column('limit upper 2 type'),
    tiaHigh: column('limit upper 2'),
    tiaLowType: column('limit lower 2 type'),
    tiaLow: column('limit lower 2'),
    useTagLimits: column('use tag limits'),
    compression: column('compression mode', 'aggregation mode'),
    compressionDelay: column('compression delay (s)', 'aggregation delay (s)'),
    sourceLog: column('source log', 'source logging tag'),
    triggerMode: column('trigger mode'),
    triggerTag: column('trigger tag'),
    triggerBit: column('trigger bit', 'trigger tag bit number'),
    changeRate: column('changes per second'),
  };
  const isTiaSheet = isTiaTagSheet(headers);
  const loggingColumns = hasLoggingColumns(headers);
  const cycleInMs = cols.cycleIdx !== -1 && /\((ms|мс)\)/.test(lower[cols.cycleIdx]);
  const commentColumns = headers.flatMap((h, i) => (isCommentColumn(h) ? [i] : []));

  const tags: ParsedTagItem[] = [];
  let withoutCycle = 0;
  const limit = Math.min(rows.length, headerRowIdx + 1 + MAX_IMPORT_ROWS);
  for (let r = headerRowIdx + 1; r < limit; r++) {
    const row = rows[r];
    if (!Array.isArray(row)) continue;
    const cell = (index: number): unknown => (index === -1 ? undefined : row[index]);

    const name = parseText(cell(cols.nameIdx));
    if (!name || name === '-' || name.toLowerCase() === 'name') continue;

    const mode = cols.modeIdx === -1 ? 'cyclic' : parseModeString(cell(cols.modeIdx));
    const rawCycle = cell(cols.cycleIdx);
    const numericCycle = cycleInMs ? parseNumber(rawCycle) : undefined;
    const parsedCycle = numericCycle ? numericCycle / 1000 : parseCycle(rawCycle);
    if (parsedCycle === null && mode === 'cyclic') withoutCycle++;
    const cycleSec = parsedCycle ?? 1;
    const cycleFactorRaw = parseNumber(cell(cols.cycleFactorIdx));
    const cycleFactor = cycleFactorRaw && cycleFactorRaw >= 1 ? Math.floor(cycleFactorRaw) : undefined;

    const commentCell =
      commentColumns.map((i) => parseText(row[i])).find((text) => text !== undefined) ??
      parseText(cell(cols.commentIdx));
    const { comment, count: commentCount } = splitComment(commentCell?.replace(/^'(?=[=+\-@])/, ''));
    const countCell = parseNumber(cell(cols.countIdx));
    const count = countCell && countCell > 0 ? Math.max(1, Math.round(countCell)) : (commentCount ?? 1);

    const changeRate = parseNumber(cell(extra.changeRate));
    const entriesPerSec =
      mode === 'cyclic'
        ? Number((1 / Math.max(0.01, cycleSec * (cycleFactor || 1))).toFixed(6))
        : changeRate !== undefined && changeRate >= 0
          ? changeRate
          : mode === 'ondemand'
            ? DEFAULT_ONDEMAND_RATE
            : Number(DEFAULT_ONCHANGE_RATE.toFixed(6));

    const constantLimit = (typeIdx: number, valueIdx: number) =>
      String(cell(typeIdx) ?? '').trim().toLowerCase() === 'constant' ? parseNumber(cell(valueIdx)) : undefined;
    const positive = (index: number) => {
      const value = parseNumber(cell(index));
      return value !== undefined && value > 0 ? value : undefined;
    };

    tags.push({
      name,
      dataType: cols.typeIdx === -1 ? 'Real' : parseDataTypeString(cell(cols.typeIdx)),
      mode,
      cycleSec,
      cycleFactor,
      entriesPerSec,
      count,
      comment,
      processTag: parseText(cell(cols.plcTagIdx)),
      connection: parseText(cell(cols.connectionIdx)),
      targetLogName: parseText(cell(cols.logNameIdx)),
      smoothingMode: parseSmoothingString(cell(cols.smoothingIdx)),
      smoothingDelta: positive(cols.deltaIdx),
      maxTimeSec: positive(extra.maxTime),
      minTimeSec: positive(extra.minTime),
      limitScope: LIMIT_SCOPES[slug(cell(cols.limitScopeIdx))],
      highLimit: parseNumber(cell(extra.high)) ?? constantLimit(extra.tiaHighType, extra.tiaHigh),
      lowLimit: parseNumber(cell(extra.low)) ?? constantLimit(extra.tiaLowType, extra.tiaLow),
      useTagLimits: parseBoolean(cell(extra.useTagLimits)),
      compressionMode: COMPRESSION_MODES[slug(cell(extra.compression))],
      compressionDelaySec: positive(extra.compressionDelay),
      sourceLog: parseText(cell(extra.sourceLog)),
      triggerMode: TRIGGER_MODES[slug(cell(extra.triggerMode))],
      triggerTag: parseText(cell(extra.triggerTag)),
      triggerBit: parseNumber(cell(extra.triggerBit)),
      tia: isTiaSheet ? collectTiaCells(headers, row) : undefined,
    });
  }

  if (tags.length > 0 && !loggingColumns) {
    notices.push(
      isRu
        ? 'В файле нет параметров архивации: TIA Portal их сюда не выгружает. Режим и цикл взяты из опроса тега (Acquisition), проверьте их перед расчётом.'
        : 'The file has no logging parameters: TIA Portal does not export them here. Mode and cycle were taken from the tag acquisition, check them before sizing.'
    );
  } else if (withoutCycle > 0) {
    notices.push(
      isRu
        ? `Циклических тегов без распознанного цикла: ${withoutCycle}. Для них принят цикл 1 с.`
        : `Cyclic tags without a readable cycle: ${withoutCycle}. A cycle of 1 s was assumed.`
    );
  }

  return { tags, errors, notices };
}

/**
 * Counts delimiters strictly outside quoted segments to avoid false detection when comments contain commas.
 */
function detectCsvDelimiter(csvText: string): string {
  const counts = { ';': 0, ',': 0, '\t': 0 };
  let inQuotes = false;
  let lineCount = 0;

  for (let i = 0; i < csvText.length && lineCount < 6; i++) {
    const ch = csvText[i];
    if (ch === '"') {
      if (inQuotes && csvText[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes) {
      if (ch === ';') counts[';']++;
      else if (ch === ',') counts[',']++;
      else if (ch === '\t') counts['\t']++;
      else if (ch === '\n') lineCount++;
    }
  }

  if (counts[','] > counts[';'] && counts[','] > counts['\t']) return ',';
  if (counts['\t'] > counts[';'] && counts['\t'] > counts[',']) return '\t';
  return ';';
}

/**
 * RFC 4180 compliant multi-line CSV parser.
 */
export function parseCsvText(csvText: string): string[][] {
  const cleaned = csvText.replace(/^\uFEFF/, '');
  if (!cleaned.trim()) return [];

  const delimiter = detectCsvDelimiter(cleaned);
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (ch === '"') {
      if (inQuotes && cleaned[i + 1] === '"') {
        field += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      row.push(field);
      field = '';
    } else if ((ch === '\r' || ch === '\n') && !inQuotes) {
      if (ch === '\r' && cleaned[i + 1] === '\n') i++;
      row.push(field);
      field = '';
      if (row.some((cell) => cell.trim().length > 0)) {
        rows.push(row);
      }
      row = [];
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    if (row.some((cell) => cell.trim().length > 0)) {
      rows.push(row);
    }
  }

  return rows;
}

/**
 * Decodes CSV bytes supporting UTF-8 BOM, UTF-16 LE BOM, UTF-8, and Windows-1251 fallback.
 */
async function decodeCsvBuffer(buffer: ArrayBuffer): Promise<string> {
  const bytes = new Uint8Array(buffer);
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return new TextDecoder('utf-16le').decode(bytes);
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return new TextDecoder('utf-16be').decode(bytes);
  }
  const utf8Text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  // If UTF-8 produced replacement chars (U+FFFD), retry with Windows-1251 (common in Russian Excel CSV)
  if (utf8Text.includes('\uFFFD')) {
    try {
      return new TextDecoder('windows-1251').decode(bytes);
    } catch {
      return utf8Text;
    }
  }
  return utf8Text;
}

interface Sheet {
  sheet?: string;
  data?: unknown[][];
}

function sheetHeaders(sheet: Sheet): string[] {
  const rows = sheet.data ?? [];
  return (rows[findHeaderRow(rows)] ?? []).map((c) => String(c ?? '').trim());
}

/**
 * Picks the sheet to import: the one the user chose, else the tag sheet of TIA Portal,
 * else a sheet that is named after tags, else the longest one.
 */
export function extractXlsxRows(
  result: unknown,
  preferredSheetName?: string
): { rows: unknown[][]; sheetName?: string; sheetNames?: string[] } {
  if (!Array.isArray(result) || result.length === 0) return { rows: [] };
  if (Array.isArray(result[0])) return { rows: result as unknown[][] };

  const sheets = result as Sheet[];
  const sheetNames = sheets.map((s) => s.sheet || '').filter(Boolean);
  const pick = (sheet: Sheet) => ({ rows: sheet.data ?? [], sheetName: sheet.sheet, sheetNames });
  const filled = sheets.filter((s) => (s.data?.length ?? 0) > 1);
  const named = (pattern: RegExp) => filled.find((s) => pattern.test((s.sheet || '').toLowerCase()));

  const chosen = sheets.find((s) => preferredSheetName && s.sheet === preferredSheetName);
  if (chosen) return pick(chosen);
  const best =
    named(/^(hmi tags|plc tags)$/) ??
    named(/^logging config$/) ??
    named(/^(?!.*substitute).*\b(tags?|hmi|logging)\b/) ??
    [...filled].sort((a, b) => b.data!.length - a.data!.length)[0] ??
    sheets[0];
  return pick(best);
}

/** Takes the logging parameters from the logging sheet and the engineering data from "Hmi Tags". */
function mergeLoggingSheet(base: ParsedTagItem[], logging: ParsedTagItem[]): ParsedTagItem[] {
  const byName = new Map(logging.map((item) => [item.name.toLowerCase(), item]));
  return base.map((item) => {
    const params = byName.get(item.name.toLowerCase());
    if (!params) return item;
    const defined = Object.fromEntries(Object.entries(params).filter(([, value]) => value !== undefined));
    return {
      ...item,
      ...defined,
      name: item.name,
      processTag: params.processTag ?? item.processTag,
      comment: params.comment ?? item.comment,
      tia: item.tia,
    };
  });
}

/** Parses an ArrayBuffer containing `.xlsx` or `.xls` with lazily loaded SheetJS. */
export async function parseSpreadsheetBuffer(
  buffer: ArrayBuffer,
  preferredSheetName?: string,
  lang: Language = 'ru'
): Promise<{
  tags: ParsedTagItem[];
  errors: string[];
  notices: string[];
  sheetName?: string;
  sheetNames: string[];
}> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheets: Sheet[] = wb.SheetNames.map((name) => ({
    sheet: name,
    data: XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, defval: '' }),
  }));
  const { rows, sheetName } = extractXlsxRows(sheets, preferredSheetName);
  const parsed = parseRowsToTags(rows, lang);

  // One tag is described by two sheets: its connection and type, and its logging parameters
  const selected = sheets.find((s) => s.sheet === sheetName);
  const isTia = (s: Sheet) => (s.data?.length ?? 0) > 1 && isTiaTagSheet(sheetHeaders(s));
  const isLogging = (s: Sheet) => (s.data?.length ?? 0) > 1 && hasLoggingColumns(sheetHeaders(s));
  const partner =
    selected && sheets.find((s) => s !== selected && (isTia(selected) ? isLogging(s) : isLogging(selected) && isTia(s)));

  if (selected && partner && parsed.tags.length > 0) {
    const other = parseRowsToTags(partner.data ?? [], lang);
    const [base, logging] = isTia(selected) ? [parsed, other] : [other, parsed];
    if (logging.tags.length > 0 && base.tags.length > 0) {
      return {
        tags: mergeLoggingSheet(base.tags, logging.tags),
        errors: base.errors,
        notices: logging.notices,
        sheetName,
        sheetNames: wb.SheetNames,
      };
    }
  }
  return { ...parsed, sheetName, sheetNames: wb.SheetNames };
}

/**
 * Main browser entry point: parses `.xlsx`, `.xls`, `.csv`, `.txt` with size guard & localized errors.
 */
export async function parseTagsFromFile(
  file: File,
  lang: Language = 'ru',
  preferredSheetName?: string
): Promise<ImportParseResult> {
  const filename = file.name;
  const isXlsx = /\.(xlsx|xls)$/i.test(filename);
  const isCsv = /\.(csv|txt)$/i.test(filename);

  if (!isXlsx && !isCsv) {
    return {
      success: false,
      filename,
      totalDetected: 0,
      tags: [],
      errors: [
        lang === 'ru'
          ? 'Неподдерживаемый формат файла. Загрузите .xlsx, .xls или .csv.'
          : 'Unsupported file format. Upload .xlsx, .xls, or .csv.',
      ],
      format: 'xlsx',
    };
  }

  if (file.size > MAX_IMPORT_FILE_BYTES) {
    return {
      success: false,
      filename,
      totalDetected: 0,
      tags: [],
      errors: [
        lang === 'ru'
          ? 'Файл превышает ограничение 15 МБ.'
          : 'File exceeds the 15 MB size limit.',
      ],
      format: isXlsx ? 'xlsx' : 'csv',
    };
  }

  try {
    const buffer = await file.arrayBuffer();
    if (isXlsx) {
      const { tags, errors, notices, sheetName, sheetNames } = await parseSpreadsheetBuffer(
        buffer,
        preferredSheetName,
        lang
      );
      return {
        success: tags.length > 0,
        filename,
        totalDetected: tags.length,
        tags,
        errors,
        notices,
        format: 'xlsx',
        sheetName,
        sheetNames,
      };
    }

    const text = await decodeCsvBuffer(buffer);
    const rows = parseCsvText(text);
    const { tags, errors, notices } = parseRowsToTags(rows, lang);
    return {
      success: tags.length > 0,
      filename,
      totalDetected: tags.length,
      tags,
      errors,
      notices,
      format: 'csv',
    };
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      filename,
      totalDetected: 0,
      tags: [],
      errors: [lang === 'ru' ? `Ошибка чтения файла: ${errMsg}` : `File read error: ${errMsg}`],
      format: isXlsx ? 'xlsx' : 'csv',
    };
  }
}

/** Fields shared by Unified and master tags. */
function loggingFields(item: ParsedTagItem) {
  return {
    smoothingMode: item.smoothingMode || 'no_smoothing',
    smoothingDelta: item.smoothingDelta,
    maxTimeSec: item.maxTimeSec,
    minTimeSec: item.minTimeSec,
    limitScope: item.limitScope || 'no_limits',
    highLimit: item.highLimit,
    lowLimit: item.lowLimit,
    useTagLimits: item.useTagLimits,
    compressionMode: item.compressionMode || 'no_compression',
    compressionDelaySec: item.compressionDelaySec,
    sourceLog: item.sourceLog,
    triggerMode: item.triggerMode,
    triggerTag: item.triggerTag,
    triggerBit: item.triggerBit,
  } as const;
}

export function convertToUnifiedTags(items: ParsedTagItem[]): UnifiedTag[] {
  return items.map((item) => ({
    id: createId('ut'),
    name: item.name,
    processTag: item.processTag,
    description: item.comment ?? '',
    mode: item.mode,
    cycleSec: item.cycleSec,
    cycleFactor: item.cycleFactor || 1,
    entriesPerSec: item.entriesPerSec,
    count: item.count,
    dataType: item.dataType,
    ...loggingFields(item),
    tia: item.tia,
  }));
}

export function convertToComfortTags(items: ParsedTagItem[]): ComfortTag[] {
  return items.map((item) => ({
    id: createId('ct'),
    name: item.name,
    processTag: item.processTag,
    description: item.comment ?? '',
    mode: item.mode === 'cyclic' ? 'cyclic' : 'onchange',
    cycleSec: Math.max(1, item.cycleSec * (item.cycleFactor || 1)),
    entriesPerSec: item.mode === 'cyclic' ? undefined : item.entriesPerSec,
    count: item.count,
    dataType: item.dataType,
    tia: item.tia,
  }));
}

/** Siemens rule: cycles up to one minute go to TagLoggingFast, slower ones to TagLoggingSlow. */
export function convertToProfessionalTags(items: ParsedTagItem[]): ProfessionalTag[] {
  return items.map((item) => {
    const cycleSec = item.cycleSec * (item.cycleFactor || 1);
    return {
      id: createId('pt'),
      name: item.name,
      processTag: item.processTag,
      description: item.comment ?? '',
      cycleSec,
      count: item.count,
      archiveType: cycleSec <= PRO_FAST_MAX_CYCLE_SEC ? 'fast' : 'slow',
      dataType: item.dataType,
      tia: item.tia,
    };
  });
}

export function convertToMasterTags(items: ParsedTagItem[]): MasterLoggingTag[] {
  return items.map((item) => ({
    id: createId('mt'),
    name: item.name,
    processTag: item.processTag ?? '',
    description: item.comment ?? '',
    dataType: item.dataType,
    loggingMode: item.mode,
    cycleSec: item.cycleSec,
    cycleFactor: item.cycleFactor || 1,
    changeRatePerSec: item.mode === 'cyclic' ? undefined : item.entriesPerSec,
    count: item.count,
    targetLogName: item.targetLogName,
    ...loggingFields(item),
    tia: item.tia,
  }));
}

/** Archives of WinCC Professional are not data logs of Unified or Comfort. */
const FOREIGN_LOG_NAMES = new Set(['tagloggingfast', 'tagloggingslow', 'alarmlogging']);

/**
 * Finds the log of every imported tag by name. Logs that the project does not have yet are created,
 * so a file exported from another project keeps its structure.
 */
export function resolveImportedLogs<T extends { id: string; name: string }>(
  items: ParsedTagItem[],
  logs: T[],
  createLog: (name: string) => T,
  maxLogs: number = Infinity
): { logs: T[]; created: string[]; logIds: (string | undefined)[] } {
  const result = [...logs];
  const created: string[] = [];
  const byName = new Map(logs.map((log) => [log.name.toLowerCase(), log.id]));
  const logIds = items.map((item) => {
    const key = item.targetLogName?.toLowerCase();
    if (!key || FOREIGN_LOG_NAMES.has(key)) return result[0]?.id;
    if (!byName.has(key)) {
      if (result.length >= maxLogs) return result[0]?.id;
      const log = createLog(item.targetLogName!);
      result.push(log);
      created.push(log.name);
      byName.set(key, log.id);
    }
    return byName.get(key);
  });
  return { logs: result, created, logIds };
}
