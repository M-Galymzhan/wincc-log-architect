import {
  UnifiedTag,
  ComfortTag,
  ProfessionalTag,
  MasterLoggingTag,
  Language,
  LoggingMode,
  SmoothingMode,
  LimitScope,
  createId,
} from './types';

const MAX_IMPORT_FILE_BYTES = 15 * 1024 * 1024; // 15 MB guard
const MAX_IMPORT_ROWS = 20000;

export interface ParsedTagItem {
  name: string;
  dataType: UnifiedTag['dataType'];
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
  limitScope?: LimitScope;
}

export interface ImportParseResult {
  success: boolean;
  filename: string;
  totalDetected: number;
  tags: ParsedTagItem[];
  errors: string[];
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

/**
 * Parses Siemens TIA Portal cycle strings across EN, RU, and DE locales into seconds.
 * Order matters: ms -> hours (h/hr/Std/ч) -> days (d/Tag/д) -> minutes (m/min/мин) -> seconds (s/sec/сек).
 */
export function parseCycleString(val: unknown): number {
  if (val === null || val === undefined) return 1;
  const str = String(val).trim();
  if (!str || str === '<No Value>' || str === '-' || str.toLowerCase() === 'none') return 1;

  // 1. Milliseconds: T250ms, 250 ms, 500 мс
  const msMatch = str.match(/(?:T)?(\d+(?:[.,]\d+)?)\s*(?:ms|мс)(?:\b|$)/i);
  if (msMatch) {
    const ms = parseFloat(msMatch[1].replace(',', '.'));
    if (Number.isFinite(ms) && ms > 0) {
      return Math.max(0.01, Number((ms / 1000).toFixed(4)));
    }
  }

  // 2. Hours: T1h, 2 hr, 1 hour, 1 Std, 2 Stunde, 2 ч, 2 час
  const hMatch = str.match(/(?:T)?(\d+(?:[.,]\d+)?)\s*(?:hr|hour[s]?|std\.?|stunde[n]?|час(?:а|ов)?|ч|h)(?:\b|$)/i);
  if (hMatch) {
    const h = parseFloat(hMatch[1].replace(',', '.'));
    if (Number.isFinite(h) && h > 0) return Math.max(0.01, h * 3600);
  }

  // 3. Days: T1d, 2 days, 1 Tag, 2 Tage, 1 д, 2 дн, 2 сут
  const dMatch = str.match(/(?:T)?(\d+(?:[.,]\d+)?)\s*(?:day[s]?|tag(?:e|en)?|дн(?:я|ей)?|сут(?:ки|ок)?|д|d)(?:\b|$)/i);
  if (dMatch) {
    const d = parseFloat(dMatch[1].replace(',', '.'));
    if (Number.isFinite(d) && d > 0) return Math.max(0.01, d * 86400);
  }

  // 4. Minutes: T1min, 5 min, 10 m, 10 мин, 5 минут
  const mMatch = str.match(/(?:T)?(\d+(?:[.,]\d+)?)\s*(?:min(?:ute[s]?|uten?)?|мин(?:ута|уты|ут)?|m)(?:\b|$)/i);
  if (mMatch) {
    const m = parseFloat(mMatch[1].replace(',', '.'));
    if (Number.isFinite(m) && m > 0) return Math.max(0.01, m * 60);
  }

  // 5. Seconds: T1s, 2 s, 0.5 sec, 10 sek, 5 с, 5 сек
  const sMatch = str.match(/(?:T)?(\d+(?:[.,]\d+)?)\s*(?:sec(?:ond[s]?)?|sek(?:unde[n]?)?|сек(?:унд[аы]?)?|с|s)(?:\b|$)/i);
  if (sMatch) {
    const s = parseFloat(sMatch[1].replace(',', '.'));
    if (Number.isFinite(s) && s > 0) return Math.max(0.01, s);
  }

  // Raw numeric value (seconds)
  const num = parseFloat(str.replace(',', '.'));
  if (Number.isFinite(num) && num > 0) {
    return Math.max(0.01, num);
  }

  return 1;
}

/**
 * Maps Siemens TIA Portal / PLC data types (including 64-bit LInt/LWord, Date/Time, WString) accurately.
 */
export function parseDataTypeString(val: unknown): UnifiedTag['dataType'] {
  if (val === null || val === undefined) return 'Real';
  const str = String(val).trim().toLowerCase();

  if (str.includes('bool')) return 'Bool';
  if (str.includes('string') || str.includes('char')) return 'String';
  // 64-bit types -> LReal (8-byte storage equivalence)
  if (
    str.includes('lreal') ||
    str.includes('double') ||
    str.includes('lint') ||
    str.includes('ulint') ||
    str.includes('lword') ||
    str.includes('ltime') ||
    str.includes('dtl') ||
    str.includes('date_and_time') ||
    str.includes('ldate')
  ) {
    return 'LReal';
  }
  if (str.includes('real') || str.includes('float')) return 'Real';
  // 32-bit integer / time types -> DInt (4-byte)
  if (
    str.includes('dint') ||
    str.includes('dword') ||
    str.includes('udint') ||
    str.includes('long') ||
    str === 'time' ||
    str === 'tod' ||
    str === 'time_of_day'
  ) {
    return 'DInt';
  }
  if (
    str.includes('int') ||
    str.includes('word') ||
    str.includes('uint') ||
    str.includes('sint') ||
    str.includes('short') ||
    str.includes('byte') ||
    str.includes('s5time') ||
    str === 'date'
  ) {
    return 'Int';
  }

  return 'Real';
}

/**
 * Parses acquisition / logging mode across EN, RU, and DE: cyclic | onchange | ondemand.
 */
export function parseModeString(val: unknown): LoggingMode {
  if (val === null || val === undefined) return 'cyclic';
  const str = String(val).trim().toLowerCase();

  if (
    str.includes('demand') ||
    str.includes('требов') ||
    str.includes('триггер') ||
    str.includes('trigger') ||
    str.includes('bedarf')
  ) {
    return 'ondemand';
  }
  if (
    str.includes('change') ||
    str.includes('измен') ||
    str.includes('änderung') ||
    str.includes('aenderung')
  ) {
    return 'onchange';
  }
  return 'cyclic';
}

function parseSmoothingString(val: unknown): SmoothingMode | undefined {
  if (!val) return undefined;
  const s = String(val).trim().toLowerCase();
  if (s.includes('swing')) return 'swinging_door';
  if (s.includes('relative')) return 'relative_value';
  if (s === 'value' || s.includes('deadband')) return 'value';
  if (s.includes('compare')) return 'compare_values';
  if (s.includes('no') || s === 'none') return 'no_smoothing';
  return undefined;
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
      h === 'цикл архивации'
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
    (h) => h === 'data log' || h === 'archive name' || h === 'target log' || h === 'архив'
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

function extractCountFromComment(comment?: string): number | undefined {
  if (!comment) return undefined;
  const match = comment.match(/Count:\s*(\d+)x/i);
  if (match) {
    const parsed = parseInt(match[1], 10);
    if (Number.isFinite(parsed) && parsed > 0) return parsed;
  }
  return undefined;
}

/**
 * Parses raw 2D row array into structured ParsedTagItem list with localized errors.
 */
export function parseRowsToTags(
  rows: unknown[][],
  lang: Language = 'ru'
): { tags: ParsedTagItem[]; errors: string[] } {
  const errors: string[] = [];
  if (!rows || rows.length < 2) {
    errors.push(
      lang === 'ru'
        ? 'Файл пуст или содержит только заголовок.'
        : 'File is empty or contains only a header row.'
    );
    return { tags: [], errors };
  }

  let headerRowIdx = -1;
  for (let r = 0; r < Math.min(5, rows.length); r++) {
    const row = rows[r];
    if (Array.isArray(row)) {
      const norm = row.map((c) => (c ? String(c).trim().toLowerCase() : ''));
      if (norm.some((c) => c === 'name' || c === 'tag' || c === 'tag name' || c === 'имя' || c.includes('name'))) {
        headerRowIdx = r;
        break;
      }
    }
  }

  if (headerRowIdx === -1) headerRowIdx = 0;

  const headerRow = rows[headerRowIdx].map((c) => (c !== null && c !== undefined ? String(c) : ''));
  const cols = detectColumns(headerRow);

  if (cols.nameIdx === -1) {
    errors.push(
      lang === 'ru'
        ? 'Не удалось определить столбец имени тега (Name / Tag).'
        : 'Could not detect the tag name column (Name / Tag).'
    );
    return { tags: [], errors };
  }

  const tags: ParsedTagItem[] = [];
  const limit = Math.min(rows.length, headerRowIdx + 1 + MAX_IMPORT_ROWS);

  if (rows.length - (headerRowIdx + 1) > MAX_IMPORT_ROWS) {
    errors.push(
      lang === 'ru'
        ? `Файл содержит более ${MAX_IMPORT_ROWS} строк. Импортированы первые ${MAX_IMPORT_ROWS}.`
        : `File exceeds ${MAX_IMPORT_ROWS} rows. Only the first ${MAX_IMPORT_ROWS} were imported.`
    );
  }

  for (let r = headerRowIdx + 1; r < limit; r++) {
    const row = rows[r];
    if (!Array.isArray(row) || row.length === 0) continue;

    const rawName = row[cols.nameIdx];
    if (!rawName) continue;
    const name = String(rawName).trim();
    if (!name || name === '<No Value>' || name === '-' || name.toLowerCase() === 'name') continue;

    const dataType = cols.typeIdx !== -1 ? parseDataTypeString(row[cols.typeIdx]) : 'Real';
    const mode = cols.modeIdx !== -1 ? parseModeString(row[cols.modeIdx]) : 'cyclic';
    const cycleSec = cols.cycleIdx !== -1 ? parseCycleString(row[cols.cycleIdx]) : 1;
    const rawComment =
      cols.commentIdx !== -1 && row[cols.commentIdx] && String(row[cols.commentIdx]).trim() !== '<No Value>'
        ? String(row[cols.commentIdx]).trim()
        : undefined;

    let count = 1;
    if (cols.countIdx !== -1 && row[cols.countIdx] !== undefined && row[cols.countIdx] !== '') {
      const parsedNum = Number(row[cols.countIdx]);
      if (Number.isFinite(parsedNum) && parsedNum > 0) count = Math.round(parsedNum);
    } else {
      const commentCount = extractCountFromComment(rawComment);
      if (commentCount) count = commentCount;
    }

    const rawPlc =
      cols.plcTagIdx !== -1 && row[cols.plcTagIdx] && String(row[cols.plcTagIdx]).trim() !== '<No Value>'
        ? String(row[cols.plcTagIdx]).trim()
        : undefined;
    const rawConn =
      cols.connectionIdx !== -1 && row[cols.connectionIdx] && String(row[cols.connectionIdx]).trim() !== '<No Value>'
        ? String(row[cols.connectionIdx]).trim()
        : undefined;
    const targetLogName =
      cols.logNameIdx !== -1 && row[cols.logNameIdx] && String(row[cols.logNameIdx]).trim() !== '<No Value>'
        ? String(row[cols.logNameIdx]).trim()
        : undefined;
    const smoothingMode = cols.smoothingIdx !== -1 ? parseSmoothingString(row[cols.smoothingIdx]) : undefined;
    const smoothingDelta =
      cols.deltaIdx !== -1 && Number.isFinite(Number(row[cols.deltaIdx])) && Number(row[cols.deltaIdx]) > 0
        ? Number(row[cols.deltaIdx])
        : undefined;
    const cycleFactor =
      cols.cycleFactorIdx !== -1 && Number.isFinite(Number(row[cols.cycleFactorIdx])) && Number(row[cols.cycleFactorIdx]) >= 1
        ? Math.floor(Number(row[cols.cycleFactorIdx]))
        : undefined;

    const entriesPerSec =
      mode === 'cyclic'
        ? Number((1 / Math.max(0.01, cycleSec * (cycleFactor || 1))).toFixed(4))
        : mode === 'ondemand'
        ? 0.02
        : 0.0167;

    tags.push({
      name,
      dataType,
      mode,
      cycleSec,
      cycleFactor,
      entriesPerSec,
      count,
      comment: rawComment,
      processTag: rawPlc,
      connection: rawConn,
      targetLogName,
      smoothingMode,
      smoothingDelta,
    });
  }

  return { tags, errors };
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

/**
 * Extracts rows from multi-sheet arrays or raw 2D arrays.
 * Supports preferredSheetName and avoids false matches like "Catalog".
 */
export function extractXlsxRows(
  result: unknown,
  preferredSheetName?: string
): { rows: unknown[][]; sheetName?: string; sheetNames?: string[] } {
  if (!Array.isArray(result) || result.length === 0) {
    return { rows: [] };
  }

  const arr = result as Array<{ sheet?: string; data?: unknown[][] }>;
  if (arr[0] && typeof arr[0] === 'object' && Array.isArray(arr[0].data)) {
    const sheetNames = arr.map((s) => s.sheet || '').filter(Boolean);

    if (preferredSheetName) {
      const explicit = arr.find((s) => s.sheet === preferredSheetName);
      if (explicit && explicit.data) {
        return { rows: explicit.data, sheetName: explicit.sheet, sheetNames };
      }
    }

    // Prefer exact 'Logging Config' or 'Hmi Tags', then word-boundary tag/hmi sheet
    const exactMatch = arr.find((s) => {
      const lower = (s.sheet || '').toLowerCase();
      return lower === 'logging config' || lower === 'hmi tags' || lower === 'plc tags';
    });
    if (exactMatch && exactMatch.data && exactMatch.data.length > 1) {
      return { rows: exactMatch.data, sheetName: exactMatch.sheet, sheetNames };
    }

    const tagSheet = arr.find((s) => {
      const lower = (s.sheet || '').toLowerCase();
      return (
        (/\btags?\b/.test(lower) || /\bhmi\b/.test(lower) || /\blogging\b/.test(lower)) &&
        !lower.includes('substitute')
      );
    });
    if (tagSheet && tagSheet.data && tagSheet.data.length > 1) {
      return { rows: tagSheet.data, sheetName: tagSheet.sheet, sheetNames };
    }

    let maxSheet = arr[0];
    for (const s of arr) {
      if (s.data && s.data.length > (maxSheet.data?.length || 0)) {
        maxSheet = s;
      }
    }
    return { rows: maxSheet.data || [], sheetName: maxSheet.sheet, sheetNames };
  }

  if (Array.isArray(result[0])) {
    return { rows: result as unknown[][] };
  }

  return { rows: [] };
}

/**
 * Parses an ArrayBuffer containing `.xlsx` or `.xls` using lazy-loaded SheetJS (`xlsx`).
 */
export async function parseSpreadsheetBuffer(
  buffer: ArrayBuffer,
  preferredSheetName?: string,
  lang: Language = 'ru'
): Promise<{ tags: ParsedTagItem[]; errors: string[]; sheetName?: string; sheetNames: string[] }> {
  const XLSX = await import('xlsx');
  const wb = XLSX.read(buffer, { type: 'array' });
  const sheets = wb.SheetNames.map((name) => ({
    sheet: name,
    data: XLSX.utils.sheet_to_json<unknown[]>(wb.Sheets[name], { header: 1, defval: '' }),
  }));
  const { rows, sheetName, sheetNames } = extractXlsxRows(sheets, preferredSheetName);
  const { tags, errors } = parseRowsToTags(rows, lang);
  return { tags, errors, sheetName, sheetNames: sheetNames || wb.SheetNames };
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
      const { tags, errors, sheetName, sheetNames } = await parseSpreadsheetBuffer(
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
        format: 'xlsx',
        sheetName,
        sheetNames,
      };
    }

    const text = await decodeCsvBuffer(buffer);
    const rows = parseCsvText(text);
    const { tags, errors } = parseRowsToTags(rows, lang);
    return {
      success: tags.length > 0,
      filename,
      totalDetected: tags.length,
      tags,
      errors,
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

export function convertToUnifiedTags(items: ParsedTagItem[]): UnifiedTag[] {
  return items.map((item) => ({
    id: createId('ut'),
    name: item.name,
    processTag: item.processTag,
    description: item.comment || item.name,
    mode: item.mode,
    cycleSec: item.cycleSec,
    cycleFactor: item.cycleFactor || 1,
    entriesPerSec: item.entriesPerSec,
    count: item.count,
    dataType: item.dataType,
    smoothingMode: item.smoothingMode || 'no_smoothing',
    smoothingDelta: item.smoothingDelta,
    limitScope: item.limitScope || 'no_limits',
  }));
}

export function convertToComfortTags(items: ParsedTagItem[]): ComfortTag[] {
  return items.map((item) => ({
    id: createId('ct'),
    name: item.name,
    processTag: item.processTag,
    description: item.comment || item.name,
    mode: item.mode === 'cyclic' ? 'cyclic' : 'onchange',
    cycleSec: Math.max(1, item.cycleSec),
    count: item.count,
    dataType: item.dataType,
  }));
}

/**
 * Converts parsed items to WinCC Professional tags using the unified Siemens rule:
 * cycle <= 60s (1 min) -> TagLoggingFast, > 60s -> TagLoggingSlow.
 */
export function convertToProfessionalTags(items: ParsedTagItem[]): ProfessionalTag[] {
  return items.map((item) => ({
    id: createId('pt'),
    name: item.name,
    processTag: item.processTag,
    description: item.comment || item.name,
    cycleSec: item.cycleSec,
    count: item.count,
    archiveType: item.cycleSec <= 60 ? 'fast' : 'slow',
    dataType: item.dataType,
  }));
}

export function convertToMasterTags(items: ParsedTagItem[]): MasterLoggingTag[] {
  return items.map((item) => ({
    id: createId('mt'),
    name: item.name,
    processTag:
      item.processTag || (item.connection ? `${item.connection}.${item.name}` : `PLC1_${item.name}_DB`),
    description: item.comment || item.name,
    dataType: item.dataType,
    loggingMode: item.mode,
    cycleSec: item.cycleSec,
    cycleFactor: item.cycleFactor || 1,
    count: item.count,
    targetLogName: item.targetLogName || 'Trend_Logs',
    smoothingMode: item.smoothingMode || 'no_smoothing',
    smoothingDelta: item.smoothingDelta,
    limitScope: item.limitScope || 'no_limits',
    compressionMode: 'no_compression',
  }));
}
