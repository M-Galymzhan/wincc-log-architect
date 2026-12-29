import {
  UnifiedTag,
  ComfortTag,
  ProfessionalTag,
  MasterLoggingTag,
  UnifiedAlarmTag,
  ComfortAlarmTag,
  ProfessionalAlarmTag,
  ActiveTab,
  LoggingMode,
  TagDataType,
  TiaSourceAttributes,
} from './types';
import { safeFinite } from './calculator/common';
import {
  effectiveCycleSec,
  isProFastTag,
  masterBaseRate,
  unifiedBaseRate,
  comfortLoggingRate,
} from './calculator/loggingRates';
import {
  NO_VALUE,
  TIA_COMFORT_HMI_TAGS_HEADERS,
  TIA_DEFAULT_CELLS,
  TIA_HMI_TAGS_HEADERS,
  TIA_SUBSTITUTE_VALUE_HEADERS,
  TIA_TYPE_LENGTH,
  isCommentColumn,
  isTiaColumn,
  parseCycle,
  parseDataTypeString,
  standardAcquisitionCycle,
} from './tiaSchema';

export { TIA_COMFORT_HMI_TAGS_HEADERS, TIA_HMI_TAGS_HEADERS, TIA_SUBSTITUTE_VALUE_HEADERS };

/** "Logging Config" sheet and CSV: every logging parameter, so a file can be imported back intact. */
export const TIA_LOGGING_REF_HEADERS = [
  'Tag Name',
  'Process Tag',
  'Data Log',
  'Logging Mode',
  'Logging Cycle (s)',
  'Cycle Factor',
  'Data Type',
  'Smoothing Mode',
  'Smoothing Delta',
  'Max Time (s)',
  'Min Time (s)',
  'Limit Scope',
  'High Limit',
  'Low Limit',
  'Use Tag Limits',
  'Compression Mode',
  'Compression Delay (s)',
  'Source Log',
  'Trigger Mode',
  'Trigger Tag',
  'Trigger Bit',
  'Changes per Second',
  'Count',
  'Description',
];

const MAX_TAG_NAME = 120;

const CYRILLIC_MAP: Record<string, string> = {
  А: 'A', Б: 'B', В: 'V', Г: 'G', Д: 'D', Е: 'E', Ё: 'E', Ж: 'Zh', З: 'Z', И: 'I', Й: 'Y',
  К: 'K', Л: 'L', М: 'M', Н: 'N', О: 'O', П: 'P', Р: 'R', С: 'S', Т: 'T', У: 'U', Ф: 'F',
  Х: 'Kh', Ц: 'Ts', Ч: 'Ch', Ш: 'Sh', Щ: 'Shch', Ъ: '', Ы: 'Y', Ь: '', Э: 'E', Ю: 'Yu', Я: 'Ya',
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y',
  к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f',
  х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'yu', я: 'ya',
};

function transliterateAscii(input: string): string {
  return input
    .split('')
    .map((ch) => (ch in CYRILLIC_MAP ? CYRILLIC_MAP[ch] : ch))
    .join('');
}

/**
 * Sanitizes tag names to ASCII letters, digits and underscores.
 * Cyrillic is transliterated instead of being dropped.
 */
export function sanitizeName(name: string): string {
  if (!name) return 'Tag';
  let cleaned = transliterateAscii(name)
    .replace(/[^a-zA-Z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (/^[0-9]/.test(cleaned)) cleaned = `Tag_${cleaned}`;
  return cleaned.substring(0, MAX_TAG_NAME) || 'Tag';
}

/** TIA Portal compares names without regard to case. The suffix always survives truncation. */
export function makeUniqueName(base: string, used: Set<string>): string {
  let candidate = base.substring(0, MAX_TAG_NAME);
  for (let suffix = 2; used.has(candidate.toLowerCase()); suffix++) {
    const tail = `_${suffix}`;
    candidate = `${base.substring(0, MAX_TAG_NAME - tail.length)}${tail}`;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

/**
 * Escapes a single CSV cell per RFC 4180 and neutralizes spreadsheet formula injection (=, +, -, @).
 * Plain numbers, negative ones included, are left as they are.
 */
export function escapeCsvCell(val: unknown): string {
  let str = val === null || val === undefined ? '' : String(val);
  if (/^[=+\-@\t\r]/.test(str) && !/^-?\d+(?:[.,]\d+)?(?:e[+-]?\d+)?$/i.test(str)) {
    str = `'${str}`;
  }
  if (/[;"\r\n,]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface TiaXlsxExportOptions {
  /**
   * Used for PLC tags that have no connection of their own. Internal HMI tags never get one.
   * It must exist in the TIA project: on an unknown name TIA Portal skips the rest of the row.
   * Without it the tags are exported as internal ones.
   */
  connectionName?: string;
  path?: string;
  expandCount?: boolean;
  accessMethod?: string;
  gmpRelevant?: boolean;
}

type Cell = string | number;
type AnyTag = UnifiedTag | ComfortTag | ProfessionalTag | MasterLoggingTag;

/** One tag of any platform in the form both exports work with. */
export interface ExportTag {
  name: string;
  keepName: boolean;
  description: string;
  processTag: string;
  dataType: TagDataType;
  count: number;
  mode: LoggingMode;
  cycleSec: number;
  cycleFactor: number;
  targetLog: string;
  changeRate?: number;
  logging: Partial<MasterLoggingTag>;
  /** Unified and master tags carry their limits, the other platforms only pass them through. */
  ownsLimits?: boolean;
  tia?: TiaSourceAttributes;
}

const LOGGING_KEYS = [
  'triggerMode',
  'triggerTag',
  'triggerBit',
  'limitScope',
  'highLimit',
  'lowLimit',
  'useTagLimits',
  'smoothingMode',
  'smoothingDelta',
  'maxTimeSec',
  'minTimeSec',
  'compressionMode',
  'compressionDelaySec',
  'sourceLog',
] as const;

const FALLBACK_NAMES: Record<ActiveTab, string> = {
  unified: 'Unified_Tag',
  comfort: 'Comfort_Tag',
  professional: 'SCADA_Tag',
  master_tags: 'Master_Tag',
};

export function toExportTag(
  tab: ActiveTab,
  tag: AnyTag,
  index: number,
  logName: string,
  logNames: Map<string, string>
): ExportTag {
  const original = typeof tag.tia?.Name === 'string' ? tag.tia.Name : undefined;
  const keepName = Boolean(original) && original === tag.name;
  const base = {
    name: keepName
      ? original!
      : sanitizeName(tag.name || tag.description || `${FALLBACK_NAMES[tab]}_${index + 1}`),
    keepName,
    description: tag.description && tag.description !== tag.name ? tag.description : '',
    processTag: tag.processTag || '',
    dataType: tag.dataType || 'Real',
    count: Math.max(1, Math.floor(safeFinite(tag.count, 1))),
    tia: tag.tia,
  };
  const logOf = (id: string | undefined) => (id && logNames.get(id)) || logName;

  if (tab === 'comfort') {
    const ct = tag as ComfortTag;
    return {
      ...base,
      mode: ct.mode,
      cycleSec: Math.max(1, safeFinite(ct.cycleSec, 1)),
      cycleFactor: 1,
      targetLog: logOf(ct.dataLogId),
      changeRate: ct.mode === 'cyclic' ? undefined : comfortLoggingRate(ct),
      logging: {},
    };
  }
  if (tab === 'professional') {
    const pt = tag as ProfessionalTag;
    return {
      ...base,
      mode: 'cyclic',
      cycleSec: effectiveCycleSec(pt.cycleSec),
      cycleFactor: 1,
      targetLog: isProFastTag(pt) ? 'TagLoggingFast' : 'TagLoggingSlow',
      logging: {},
    };
  }

  const isMaster = tab === 'master_tags';
  const full = tag as UnifiedTag & MasterLoggingTag;
  const mode = isMaster ? full.loggingMode : full.mode;
  const logging: Partial<MasterLoggingTag> = {};
  LOGGING_KEYS.forEach((key) => {
    if (full[key] !== undefined) (logging as Record<string, unknown>)[key] = full[key];
  });
  return {
    ...base,
    mode,
    cycleSec: safeFinite(full.cycleSec, 1),
    cycleFactor: Math.max(1, safeFinite(full.cycleFactor, 1)),
    targetLog: isMaster ? full.targetLogName || logName : logOf(full.dataLogId),
    changeRate: mode === 'cyclic' ? undefined : isMaster ? masterBaseRate(full) : unifiedBaseRate(full),
    logging,
    ownsLimits: true,
  };
}

function loggingRow(tag: ExportTag, name: string, count: number): Cell[] {
  const { logging } = tag;
  return [
    name,
    tag.processTag,
    tag.targetLog,
    tag.mode,
    tag.cycleSec,
    tag.cycleFactor,
    tag.dataType,
    logging.smoothingMode ?? 'no_smoothing',
    logging.smoothingDelta ?? '',
    logging.maxTimeSec ?? '',
    logging.minTimeSec ?? '',
    logging.limitScope ?? 'no_limits',
    logging.highLimit ?? '',
    logging.lowLimit ?? '',
    logging.useTagLimits === undefined ? '' : logging.useTagLimits ? 'True' : 'False',
    logging.compressionMode ?? 'no_compression',
    logging.compressionDelaySec ?? '',
    logging.sourceLog ?? '',
    logging.triggerMode ?? '',
    logging.triggerTag ?? '',
    logging.triggerBit ?? '',
    tag.changeRate === undefined ? '' : Number(tag.changeRate.toPrecision(6)),
    count,
    tag.description,
  ];
}

/** The PLC type is kept while the tag still belongs to the same size class. */
function plcDataType(tag: ExportTag, column: 'DataType' | 'HMI DataType'): string {
  const original = tag.tia?.[column] ?? tag.tia?.DataType;
  return typeof original === 'string' && parseDataTypeString(original) === tag.dataType
    ? original
    : tag.dataType;
}

function acquisitionCells(tag: ExportTag, platform: 'unified' | 'comfort' | 'professional') {
  const effective = effectiveCycleSec(tag.cycleSec || 1, tag.cycleFactor);
  // A change can only be noticed when the value is read often enough
  const slowest = tag.mode === 'cyclic' ? effective : Math.min(1, effective);
  // TIA Portal V19 does not know "Cyclic continuous" and stops reading the row at it
  const cyclic = 'Cyclic in operation';
  const original = tag.tia?.['Acquisition mode'];
  const mode = original === 'Cyclic continuous' ? cyclic : original;
  const cycle = tag.tia?.['Acquisition cycle'];
  const originalSec = parseCycle(cycle);
  return {
    mode: mode ?? (tag.mode === 'ondemand' ? 'On demand' : cyclic),
    cycle:
      cycle !== undefined && originalSec !== null && (originalSec <= slowest || tag.mode === 'ondemand')
        ? cycle
        : standardAcquisitionCycle(slowest, platform),
  };
}

function hmiTagRow(params: {
  headers: string[];
  tag: ExportTag;
  name: string;
  comment: string;
  platform: 'unified' | 'comfort' | 'professional';
  options?: TiaXlsxExportOptions;
}): Cell[] {
  const { headers, tag, name, comment, platform, options } = params;
  const tia = tag.tia ?? {};
  const cells: Record<string, Cell> = { ...TIA_DEFAULT_CELLS };
  if (options?.connectionName && tag.processTag) cells.Connection = options.connectionName;
  if (options?.path) cells.Path = options.path;
  if (options?.accessMethod) cells['Access Method'] = options.accessMethod;
  if (options?.gmpRelevant) cells['Gmp relevant'] = 'True';
  Object.assign(cells, tia);

  const acquisition = acquisitionCells(tag, platform);
  // TIA Portal rejects a PLC tag without a connection; the address stays in "Logging Config"
  const isPlcTag = Boolean(tag.processTag) && cells.Connection !== NO_VALUE;
  const plcType = plcDataType(tag, 'DataType');
  // The text type of HMI devices is WString, String exists only in the PLC
  const hmiType = (type: string) => (type === 'String' ? 'WString' : type);
  const dataType = isPlcTag ? plcType : hmiType(plcType);
  cells.Name = name;
  cells['PLC tag'] = isPlcTag ? tag.processTag : NO_VALUE;
  cells.DataType = dataType;
  cells['HMI DataType'] = hmiType(plcDataType(tag, 'HMI DataType'));
  cells.Length = tia.Length !== undefined && tia.DataType === dataType
    ? tia.Length
    : TIA_TYPE_LENGTH[tag.dataType];
  // Floating point tags are always IEEE754, TIA Portal warns about any other coding
  if (/^l?real$/i.test(dataType)) cells.Coding = 'IEEE754';
  else if (cells.Coding === 'IEEE754') cells.Coding = TIA_DEFAULT_CELLS.Coding;
  cells['Acquisition mode'] = acquisition.mode;
  cells['Acquisition cycle'] = acquisition.cycle;

  (['Upper', 'Lower'] as const).forEach((side) => {
    const value = side === 'Upper' ? tag.logging.highLimit : tag.logging.lowLimit;
    const typeColumn = `Limit ${side} 2 Type`;
    const valueColumn = `Limit ${side} 2`;
    if (typeof value === 'number') {
      cells[typeColumn] = 'Constant';
      cells[valueColumn] = value;
    } else if (tag.ownsLimits && String(cells[typeColumn]).toLowerCase() === 'constant') {
      // The limit was removed in the calculator
      cells[typeColumn] = TIA_DEFAULT_CELLS[typeColumn];
      cells[valueColumn] = TIA_DEFAULT_CELLS[valueColumn];
    }
  });

  // The comment goes to the language column it was read from
  const ownColumn = headers.find((header) => isCommentColumn(header) && tia[header] !== undefined);
  const commentColumn = ownColumn ?? headers.find(isCommentColumn);
  if (commentColumn) cells[commentColumn] = comment || NO_VALUE;
  if (cells['Display name [en-US]'] === undefined) cells['Display name [en-US]'] = name;

  return headers.map((header) => cells[header] ?? NO_VALUE);
}

/** Adds comment and display name columns of other languages met in imported tags. */
function buildHeaders(base: string[], tags: ExportTag[]): string[] {
  const extra = new Set<string>();
  tags.forEach((tag) =>
    Object.keys(tag.tia ?? {}).forEach((key) => {
      if (key.includes('[') && !base.includes(key) && isTiaColumn(key)) extra.add(key);
    })
  );
  return [...base, ...extra];
}

async function writeWorkbook(sheets: [string, Cell[][]][], title: string): Promise<Uint8Array> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  wb.Props = {
    Title: title,
    Subject: 'HMI tags export for TIA Portal',
    Author: 'Siemens WinCC Log & Storage Architect',
    Comments: 'Generated via https://wincc-log-architect.vercel.app',
  };
  sheets.forEach(([name, rows]) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name));
  return new Uint8Array(XLSX.write(wb, { bookType: 'xlsx', type: 'array' }));
}

/**
 * Generates a TIA Portal workbook:
 * - "Hmi Tags": the layout TIA Portal itself exports, with the original engineering data of imported tags;
 * - "Substitute Value Usage": empty sheet TIA Portal expects;
 * - "Logging Config": all logging parameters for reference and for importing the file back.
 */
export async function generateTiaPortalXlsx(
  tab: ActiveTab,
  tags: AnyTag[],
  logName: string = 'ProcessDataLog',
  dataLogs?: { id: string; name: string }[],
  options?: TiaXlsxExportOptions
): Promise<Uint8Array> {
  const logNames = new Map((dataLogs || []).map((dl) => [dl.id, dl.name]));
  const items = tags.map((tag, index) => toExportTag(tab, tag, index, logName, logNames));
  const platform = tab === 'comfort' ? 'comfort' : tab === 'professional' ? 'professional' : 'unified';
  const headers = buildHeaders(
    tab === 'comfort' ? TIA_COMFORT_HMI_TAGS_HEADERS : TIA_HMI_TAGS_HEADERS,
    items
  );
  const rows: Cell[][] = [headers];
  const loggingRows: Cell[][] = [TIA_LOGGING_REF_HEADERS];
  const usedNames = new Set<string>();

  items.forEach((tag) => {
    const add = (wantedName: string, comment: string, count: number) => {
      const name = makeUniqueName(wantedName, usedNames);
      rows.push(hmiTagRow({ headers, tag, name, comment, platform, options }));
      loggingRows.push(loggingRow(tag, name, count));
    };
    if (options?.expandCount && tag.count > 1) {
      for (let i = 1; i <= tag.count; i++) {
        add(`${tag.name}_${i}`, `${tag.description} [${i}/${tag.count}]`.trim(), 1);
      }
    } else {
      add(tag.name, tag.count > 1 ? `${tag.description} [x${tag.count}]`.trim() : tag.description, tag.count);
    }
  });

  return writeWorkbook(
    [
      ['Hmi Tags', rows],
      ['Substitute Value Usage', [TIA_SUBSTITUTE_VALUE_HEADERS]],
      ['Logging Config', loggingRows],
    ],
    `Siemens TIA Portal Hmi Tags (${tab})`
  );
}

type AnyAlarmTag = UnifiedAlarmTag | ComfortAlarmTag | ProfessionalAlarmTag;

/**
 * Generates an XLSX workbook with trigger tags for alarms.
 * On Comfort Panels discrete alarms are triggered by bits of Word / Int tags, not by Bool.
 */
export async function generateTiaPortalAlarmXlsx(
  alarmTags: AnyAlarmTag[],
  alarmLogs?: { id: string; name: string }[],
  options?: TiaXlsxExportOptions & { platform?: 'unified' | 'comfort' | 'professional' }
): Promise<Uint8Array> {
  const logNames = new Map((alarmLogs || []).map((al) => [al.id, al.name]));
  const platform = options?.platform ?? 'unified';
  const isComfort = platform === 'comfort';
  const headers = isComfort ? TIA_COMFORT_HMI_TAGS_HEADERS : TIA_HMI_TAGS_HEADERS;
  const rows: Cell[][] = [headers];
  const usedNames = new Set<string>();

  alarmTags.forEach((alarm, index) => {
    const count = Math.max(1, Math.floor(safeFinite(alarm.count, 1)));
    const targetLog = (alarm.alarmLogId && logNames.get(alarm.alarmLogId)) || 'Alarms_log';
    const baseComment = `Class: ${alarm.alarmClass || 'Alarm'}, TargetLog: ${targetLog}`;
    const digitalType: TagDataType = isComfort ? 'Int' : 'Bool';
    const tag: ExportTag = {
      name: sanitizeName(alarm.name || `Alarm_${index + 1}`),
      keepName: false,
      description: '',
      processTag: '',
      dataType: alarm.triggerType === 'analog' ? 'Real' : digitalType,
      count,
      mode: 'cyclic',
      cycleSec: isComfort ? 0.5 : 0.25,
      cycleFactor: 1,
      targetLog,
      logging: {},
      tia: isComfort && alarm.triggerType !== 'analog' ? { DataType: 'Word' } : undefined,
    };
    const add = (wantedName: string, comment: string) =>
      rows.push(
        hmiTagRow({ headers, tag, name: makeUniqueName(wantedName, usedNames), comment, platform, options })
      );

    if (options?.expandCount && count > 1) {
      for (let i = 1; i <= count; i++) add(`${tag.name}_${i}`, `${baseComment} [${i}/${count}]`);
    } else {
      const total = Math.round(safeFinite(alarm.eventsPerDay, 0) * count);
      add(tag.name, `${baseComment}, Events: ${alarm.eventsPerDay}/day, Count: ${count}x, Total: ${total} ev/day`);
    }
  });

  return writeWorkbook(
    [
      ['Hmi Tags', rows],
      ['Substitute Value Usage', [TIA_SUBSTITUTE_VALUE_HEADERS]],
    ],
    'Siemens TIA Portal alarm trigger tags'
  );
}

function toCsv(rows: unknown[][]): string {
  return '\uFEFF' + rows.map((cells) => cells.map(escapeCsvCell).join(';')).join('\r\n');
}

/** Exports the logging table as semicolon-delimited UTF-8 CSV with BOM; the importer reads it back. */
export function generateTiaPortalCsv(
  tab: ActiveTab,
  tags: AnyTag[],
  logName: string = 'ProcessDataLog',
  dataLogs?: { id: string; name: string }[]
): string {
  const logNames = new Map((dataLogs || []).map((dl) => [dl.id, dl.name]));
  const usedNames = new Set<string>();
  return toCsv([
    TIA_LOGGING_REF_HEADERS,
    ...tags.map((tag, index) => {
      const item = toExportTag(tab, tag, index, logName, logNames);
      return loggingRow(item, makeUniqueName(item.name, usedNames), item.count);
    }),
  ]);
}

export function generateTiaPortalAlarmCsv(
  alarmTags: AnyAlarmTag[],
  alarmLogs?: { id: string; name: string }[]
): string {
  const logNames = new Map((alarmLogs || []).map((al) => [al.id, al.name]));
  const usedNames = new Set<string>();
  return toCsv([
    ['Name', 'Alarm log', 'Alarm class', 'Trigger type', 'Events per day', 'Count', 'Comment'],
    ...alarmTags.map((alarm, index) => {
      const count = Math.max(1, Math.floor(safeFinite(alarm.count, 1)));
      const total = Math.round(safeFinite(alarm.eventsPerDay, 0) * count);
      return [
        makeUniqueName(sanitizeName(alarm.name || `Alarm_${index + 1}`), usedNames),
        (alarm.alarmLogId && logNames.get(alarm.alarmLogId)) || 'Alarms_log',
        alarm.alarmClass || 'Alarm',
        alarm.triggerType || 'digital',
        alarm.eventsPerDay,
        count,
        `Events: ${alarm.eventsPerDay}/day, Count: ${count}x, Total: ${total} ev/day`,
      ];
    }),
  ]);
}

export function downloadFile(content: string, filename: string, mimeType: string = 'text/csv;charset=utf-8') {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}

export function downloadXlsxFile(data: Uint8Array | ArrayBuffer, filename: string) {
  const blob = new Blob([data as unknown as BlobPart], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1_000);
}
