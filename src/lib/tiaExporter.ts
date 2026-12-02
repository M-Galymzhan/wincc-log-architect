import {
  UnifiedTag,
  ComfortTag,
  ProfessionalTag,
  MasterLoggingTag,
  UnifiedAlarmTag,
  ComfortAlarmTag,
  ProfessionalAlarmTag,
  ActiveTab,
} from './types';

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

export const TIA_LOGGING_REF_HEADERS = [
  'Tag Name',
  'Process Tag',
  'Data Log',
  'Logging Mode',
  'Logging Cycle (s)',
  'Cycle Factor',
  'Smoothing Mode',
  'Smoothing Delta',
  'Limit Scope',
  'Count',
  'Description',
];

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
 * Formats cycle duration in seconds into TIA Portal Unified cycle syntax (T250ms, T1s, T1min, T1h, T1d).
 */
export function formatTiaCycle(cycleSec: number, platform: 'unified' | 'comfort' | 'professional' = 'unified'): string {
  const safeSec = Number.isFinite(cycleSec) && cycleSec > 0 ? cycleSec : 1;

  if (platform === 'comfort') {
    if (safeSec <= 0.1) return '100 ms';
    if (safeSec <= 0.25) return '250 ms';
    if (safeSec <= 0.5) return '500 ms';
    if (safeSec < 60) return `${Math.round(safeSec)} s`;
    if (safeSec % 3600 === 0) return `${Math.round(safeSec / 3600)} h`;
    if (safeSec % 60 === 0) return `${Math.round(safeSec / 60)} min`;
    return `${Math.round(safeSec)} s`;
  }

  if (safeSec <= 0.1) return 'T100ms';
  if (safeSec <= 0.25) return 'T250ms';
  if (safeSec <= 0.5) return 'T500ms';
  if (safeSec === 1) return 'T1s';
  if (safeSec === 2) return 'T2s';
  if (safeSec === 5) return 'T5s';
  if (safeSec === 10) return 'T10s';
  if (safeSec === 60) return 'T1min';
  if (safeSec === 300) return 'T5min';
  if (safeSec === 600) return 'T10min';
  if (safeSec === 3600) return 'T1h';
  if (safeSec === 86400) return 'T1d';

  if (safeSec < 1) {
    return `T${Math.round(safeSec * 1000)}ms`;
  }
  if (safeSec >= 86400 && safeSec % 86400 === 0) {
    return `T${Math.round(safeSec / 86400)}d`;
  }
  if (safeSec >= 3600 && safeSec % 3600 === 0) {
    return `T${Math.round(safeSec / 3600)}h`;
  }
  if (safeSec >= 60 && safeSec % 60 === 0) {
    return `T${Math.round(safeSec / 60)}min`;
  }
  // Avoid invalid decimal TIA cycles like T1.5s -> express in ms when fractional
  if (!Number.isInteger(safeSec)) {
    return `T${Math.round(safeSec * 1000)}ms`;
  }
  return `T${safeSec}s`;
}

/**
 * Sanitizes tag names to strict Siemens ASCII-only rules (A-Z, a-z, 0-9, _).
 * Transliterates Cyrillic instead of keeping non-ASCII characters.
 */
export function sanitizeName(name: string): string {
  if (!name) return 'Tag';
  const ascii = transliterateAscii(name);
  let cleaned = ascii.replace(/[^a-zA-Z0-9_]/g, '_');
  cleaned = cleaned.replace(/_+/g, '_');
  cleaned = cleaned.replace(/^_+|_+$/g, '');
  if (/^[0-9]/.test(cleaned)) {
    cleaned = `Tag_${cleaned}`;
  }
  if (!cleaned) return 'Tag';
  return cleaned.substring(0, 60);
}

function makeUniqueName(base: string, used: Set<string>): string {
  if (!used.has(base)) {
    used.add(base);
    return base;
  }
  let suffix = 2;
  while (used.has(`${base}_${suffix}`)) {
    suffix++;
  }
  const unique = `${base.substring(0, 55)}_${suffix}`;
  used.add(unique);
  return unique;
}

/**
 * Escapes a single CSV cell per RFC 4180 and neutralizes spreadsheet formula injection (=, +, -, @).
 */
export function escapeCsvCell(val: unknown): string {
  let str = val === null || val === undefined ? '' : String(val);
  // Neutralize formula injection when opened in Excel
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[;"\r\n,]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export interface TiaXlsxExportOptions {
  connectionName?: string;
  path?: string;
  expandCount?: boolean;
  accessMethod?: string;
  gmpRelevant?: boolean;
}

interface UnifiedRowParams {
  name: string;
  plcTag?: string;
  dataType: string;
  acqMode: 'Cyclic in operation' | 'Cyclic continuous' | 'On demand';
  acqCycle: string;
  comment: string;
  highLimit?: number;
  lowLimit?: number;
  options?: TiaXlsxExportOptions;
}

function createUnifiedTagRow(p: UnifiedRowParams): (string | number)[] {
  const path = p.options?.path || '<No Value>';
  const connection = p.options?.connectionName || '<No Value>';
  const plcTag = p.plcTag || '<No Value>';
  const length = p.dataType === 'String' || p.dataType === 'WString' ? 254 : 1;
  const accessMethod = p.options?.accessMethod || 'Symbolic access';
  const hasHigh = typeof p.highLimit === 'number' && Number.isFinite(p.highLimit);
  const hasLow = typeof p.lowLimit === 'number' && Number.isFinite(p.lowLimit);

  return [
    p.name,
    path,
    connection,
    plcTag,
    p.dataType,
    p.dataType,
    length,
    accessMethod,
    '<No Value>',
    '<No Value>',
    'False',
    '<No Value>',
    0,
    p.comment || '<No Value>',
    p.acqMode,
    p.acqCycle,
    hasHigh ? 'Constant' : 'None',
    hasHigh ? p.highLimit! : '<No Value>',
    hasLow ? 'Constant' : 'None',
    hasLow ? p.lowLimit! : '<No Value>',
    'False',
    10,
    0,
    100,
    0,
    p.options?.gmpRelevant ? 'True' : 'False',
    'None',
    '<No Value>',
    'False',
    'System-wide',
  ];
}

function createComfortTagRow(p: UnifiedRowParams): (string | number)[] {
  const path = p.options?.path || '<No Value>';
  const connection = p.options?.connectionName || '<No Value>';
  const plcTag = p.plcTag || '<No Value>';
  const length = p.dataType === 'String' || p.dataType === 'WString' ? 254 : 1;
  const accessMethod = p.options?.accessMethod || 'Symbolic access';
  const hasHigh = typeof p.highLimit === 'number' && Number.isFinite(p.highLimit);
  const hasLow = typeof p.lowLimit === 'number' && Number.isFinite(p.lowLimit);

  return [
    p.name,
    path,
    connection,
    plcTag,
    p.dataType,
    length,
    'Binary',
    accessMethod,
    '<No Value>',
    'False',
    '<No Value>',
    '<No Value>',
    0,
    p.name,
    p.comment || '<No Value>',
    p.acqMode,
    p.acqCycle,
    hasHigh ? 'Constant' : 'None',
    hasHigh ? p.highLimit! : '<No Value>',
    hasLow ? 'Constant' : 'None',
    hasLow ? p.lowLimit! : '<No Value>',
    'False',
    10,
    0,
    100,
    0,
    p.options?.gmpRelevant ? 'True' : 'False',
  ];
}

/**
 * Lazily loads SheetJS (`xlsx`) and generates a platform-accurate TIA Portal workbook.
 * Includes:
 * - Sheet 1: 'Hmi Tags' (30-col Unified/Pro schema or 27-col Comfort schema, valid Acquisition mode)
 * - Sheet 2: 'Substitute Value Usage'
 * - Sheet 3: 'Logging Config' (full logging parameters for lossless reference & re-import)
 */
export async function generateTiaPortalXlsx(
  tab: ActiveTab,
  tags: (UnifiedTag | ComfortTag | ProfessionalTag | MasterLoggingTag)[],
  logName: string = 'ProcessDataLog',
  dataLogs?: { id: string; name: string }[],
  options?: TiaXlsxExportOptions
): Promise<Uint8Array> {
  const XLSX = await import('xlsx');
  const dataLogMap = new Map((dataLogs || []).map((dl) => [dl.id, dl.name]));
  const isComfort = tab === 'comfort';
  const rows: (string | number)[][] = [
    isComfort ? TIA_COMFORT_HMI_TAGS_HEADERS : TIA_HMI_TAGS_HEADERS,
  ];
  const loggingRefRows: (string | number)[][] = [TIA_LOGGING_REF_HEADERS];
  const usedNames = new Set<string>();

  const pushTag = (
    rawBaseName: string,
    count: number,
    plcTag: string | undefined,
    dataType: string,
    acqMode: UnifiedRowParams['acqMode'],
    acqCycle: string,
    commentBase: string,
    highLimit: number | undefined,
    lowLimit: number | undefined,
    refMeta: {
      targetLog: string;
      loggingMode: string;
      cycleSec: number;
      cycleFactor: number;
      smoothingMode: string;
      smoothingDelta: string | number;
      limitScope: string;
      description: string;
    }
  ) => {
    const safeCount = Math.max(1, Math.floor(Number.isFinite(count) ? count : 1));
    const buildRow = isComfort ? createComfortTagRow : createUnifiedTagRow;

    if (options?.expandCount && safeCount > 1) {
      for (let i = 1; i <= safeCount; i++) {
        const tagName = makeUniqueName(`${rawBaseName}_${i}`, usedNames);
        const comment = `${commentBase} [Instance ${i}/${safeCount}]`;
        rows.push(
          buildRow({ name: tagName, plcTag, dataType, acqMode, acqCycle, comment, highLimit, lowLimit, options })
        );
        loggingRefRows.push([
          tagName,
          plcTag || '',
          refMeta.targetLog,
          refMeta.loggingMode,
          refMeta.cycleSec,
          refMeta.cycleFactor,
          refMeta.smoothingMode,
          refMeta.smoothingDelta,
          refMeta.limitScope,
          1,
          refMeta.description,
        ]);
      }
    } else {
      const tagName = makeUniqueName(rawBaseName, usedNames);
      const comment = `Count: ${safeCount}x, ${commentBase}`;
      rows.push(
        buildRow({ name: tagName, plcTag, dataType, acqMode, acqCycle, comment, highLimit, lowLimit, options })
      );
      loggingRefRows.push([
        tagName,
        plcTag || '',
        refMeta.targetLog,
        refMeta.loggingMode,
        refMeta.cycleSec,
        refMeta.cycleFactor,
        refMeta.smoothingMode,
        refMeta.smoothingDelta,
        refMeta.limitScope,
        safeCount,
        refMeta.description,
      ]);
    }
  };

  if (tab === 'unified') {
    (tags as UnifiedTag[]).forEach((tag, idx) => {
      const baseName = sanitizeName(tag.name || tag.description || `Unified_Tag_${idx + 1}`);
      const targetLog = (tag.dataLogId && dataLogMap.get(tag.dataLogId)) || logName;
      const acqMode: UnifiedRowParams['acqMode'] =
        tag.mode === 'ondemand' ? 'On demand' : 'Cyclic continuous';
      const effectiveCycle = tag.mode === 'ondemand' ? 1 : Math.max(0.5, (tag.cycleSec || 1) * (tag.cycleFactor || 1));
      const acqCycle = tag.mode === 'ondemand' ? 'T1s' : formatTiaCycle(effectiveCycle, 'unified');
      const dataType = tag.dataType || 'Real';

      pushTag(
        baseName,
        tag.count,
        tag.processTag,
        dataType,
        acqMode,
        acqCycle,
        `Log: ${targetLog}, Mode: ${tag.mode}, Rate: ${tag.entriesPerSec} rec/s`,
        tag.highLimit,
        tag.lowLimit,
        {
          targetLog,
          loggingMode: tag.mode,
          cycleSec: tag.cycleSec || 0,
          cycleFactor: tag.cycleFactor || 1,
          smoothingMode: tag.smoothingMode || 'no_smoothing',
          smoothingDelta: tag.smoothingDelta ?? '',
          limitScope: tag.limitScope || 'no_limits',
          description: tag.description || baseName,
        }
      );
    });
  } else if (tab === 'comfort') {
    (tags as ComfortTag[]).forEach((tag, idx) => {
      const baseName = sanitizeName(tag.name || tag.description || `Comfort_Tag_${idx + 1}`);
      const targetLog = (tag.dataLogId && dataLogMap.get(tag.dataLogId)) || logName;
      const acqMode: UnifiedRowParams['acqMode'] = 'Cyclic continuous';
      const acqCycle = formatTiaCycle(Math.max(1, tag.cycleSec || 1), 'comfort');
      const dataType = tag.dataType || 'Real';

      pushTag(
        baseName,
        tag.count,
        tag.processTag,
        dataType,
        acqMode,
        acqCycle,
        `Log: ${targetLog}, Mode: ${tag.mode}, Comfort Historical Data`,
        undefined,
        undefined,
        {
          targetLog,
          loggingMode: tag.mode,
          cycleSec: tag.cycleSec || 1,
          cycleFactor: 1,
          smoothingMode: 'no_smoothing',
          smoothingDelta: '',
          limitScope: 'no_limits',
          description: tag.description || baseName,
        }
      );
    });
  } else if (tab === 'master_tags') {
    (tags as MasterLoggingTag[]).forEach((tag, idx) => {
      const baseName = sanitizeName(tag.name || tag.description || `Master_Tag_${idx + 1}`);
      const targetLog = tag.targetLogName || logName;
      const acqMode: UnifiedRowParams['acqMode'] =
        tag.loggingMode === 'ondemand' ? 'On demand' : 'Cyclic continuous';
      const effectiveCycle =
        tag.loggingMode === 'ondemand' ? 1 : Math.max(0.5, (tag.cycleSec || 1) * (tag.cycleFactor || 1));
      const acqCycle = formatTiaCycle(effectiveCycle, 'unified');
      const dataType = tag.dataType || 'Real';

      pushTag(
        baseName,
        tag.count,
        tag.processTag,
        dataType,
        acqMode,
        acqCycle,
        `Log: ${targetLog}, Mode: ${tag.loggingMode}, Smoothing: ${tag.smoothingMode || 'no_smoothing'}`,
        tag.highLimit,
        tag.lowLimit,
        {
          targetLog,
          loggingMode: tag.loggingMode,
          cycleSec: tag.cycleSec || 0,
          cycleFactor: tag.cycleFactor || 1,
          smoothingMode: tag.smoothingMode || 'no_smoothing',
          smoothingDelta: tag.smoothingDelta ?? '',
          limitScope: tag.limitScope || 'no_limits',
          description: tag.description || baseName,
        }
      );
    });
  } else {
    (tags as ProfessionalTag[]).forEach((tag, idx) => {
      const baseName = sanitizeName(tag.name || tag.description || `SCADA_Tag_${idx + 1}`);
      const archiveType = (tag.archiveType || (tag.cycleSec <= 60 ? 'fast' : 'slow')).toUpperCase();
      const archiveName = archiveType === 'FAST' ? 'TagLoggingFast' : 'TagLoggingSlow';
      const acqCycle = formatTiaCycle(tag.cycleSec || 1, 'professional');
      const dataType = tag.dataType || 'Real';

      pushTag(
        baseName,
        tag.count,
        tag.processTag,
        dataType,
        'Cyclic continuous',
        acqCycle,
        `Archive: ${archiveName}, WinCC Pro / V7-V8 MS SQL`,
        undefined,
        undefined,
        {
          targetLog: archiveName,
          loggingMode: 'cyclic',
          cycleSec: tag.cycleSec || 1,
          cycleFactor: 1,
          smoothingMode: 'no_smoothing',
          smoothingDelta: '',
          limitScope: 'no_limits',
          description: tag.description || baseName,
        }
      );
    });
  }

  const wb = XLSX.utils.book_new();
  wb.Props = {
    Title: `Siemens TIA Portal Hmi Tags (${tab})`,
    Subject: 'Hmi Tags Export for TIA Portal V14-V21+',
    Author: 'Siemens WinCC Log & Storage Architect',
    Comments: 'Generated via https://wincc-log-architect.vercel.app',
  };
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Hmi Tags');
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([TIA_SUBSTITUTE_VALUE_HEADERS]),
    'Substitute Value Usage'
  );
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(loggingRefRows), 'Logging Config');

  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Uint8Array(wbout);
}

/**
 * Generates an XLSX workbook for TIA Portal alarm trigger tags.
 * On Comfort Panels, discrete alarm triggers require Word/Int/UInt (not Bool).
 */
export async function generateTiaPortalAlarmXlsx(
  alarmTags: (UnifiedAlarmTag | ComfortAlarmTag | ProfessionalAlarmTag)[],
  alarmLogs?: { id: string; name: string }[],
  options?: TiaXlsxExportOptions & { platform?: 'unified' | 'comfort' | 'professional' }
): Promise<Uint8Array> {
  const XLSX = await import('xlsx');
  const alarmLogMap = new Map((alarmLogs || []).map((al) => [al.id, al.name]));
  const isComfort = options?.platform === 'comfort';
  const rows: (string | number)[][] = [
    isComfort ? TIA_COMFORT_HMI_TAGS_HEADERS : TIA_HMI_TAGS_HEADERS,
  ];
  const usedNames = new Set<string>();
  const buildRow = isComfort ? createComfortTagRow : createUnifiedTagRow;

  alarmTags.forEach((at, idx) => {
    const baseName = sanitizeName(at.name || `Alarm_${idx + 1}`);
    const targetLog = (at.alarmLogId && alarmLogMap.get(at.alarmLogId)) || 'Alarms_log';
    const count = Math.max(1, Math.floor(at.count || 1));
    const totalEv = Math.round((at.eventsPerDay || 0) * count);
    // Comfort discrete alarms must use Word trigger tags (16 bits per Word), not Bool
    const defaultDigitalType = isComfort ? 'Word' : 'Bool';
    const dataType = at.triggerType === 'analog' ? 'Real' : defaultDigitalType;
    const acqCycle = isComfort ? '500 ms' : 'T250ms';
    const alarmClass = at.alarmClass || 'Alarm';

    if (options?.expandCount && count > 1) {
      for (let i = 1; i <= count; i++) {
        const tagName = makeUniqueName(`${baseName}_${i}`, usedNames);
        const comment = `Class: ${alarmClass}, TargetLog: ${targetLog} [Instance ${i}/${count}]`;
        rows.push(
          buildRow({
            name: tagName,
            dataType,
            acqMode: 'Cyclic continuous',
            acqCycle,
            comment,
            options,
          })
        );
      }
    } else {
      const tagName = makeUniqueName(baseName, usedNames);
      const comment = `Class: ${alarmClass}, TargetLog: ${targetLog}, Events: ${at.eventsPerDay}/day, Count: ${count}x, Total: ${totalEv} ev/day`;
      rows.push(
        buildRow({
          name: tagName,
          dataType,
          acqMode: 'Cyclic continuous',
          acqCycle,
          comment,
          options,
        })
      );
    }
  });

  const wb = XLSX.utils.book_new();
  wb.Props = {
    Title: 'Siemens TIA Portal Alarm Trigger Tags',
    Subject: 'Alarm Tags Export for TIA Portal V14-V21+',
    Author: 'Siemens WinCC Log & Storage Architect',
    Comments: 'Generated via https://wincc-log-architect.vercel.app',
  };
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Hmi Tags');
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.aoa_to_sheet([TIA_SUBSTITUTE_VALUE_HEADERS]),
    'Substitute Value Usage'
  );

  const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
  return new Uint8Array(wbout);
}

/**
 * Exports tags to RFC 4180 escaped, formula-safe semicolon-delimited UTF-8 BOM CSV.
 */
export function generateTiaPortalCsv(
  tab: ActiveTab,
  tags: (UnifiedTag | ComfortTag | ProfessionalTag | MasterLoggingTag)[],
  logName: string = 'ProcessDataLog',
  dataLogs?: { id: string; name: string }[]
): string {
  const BOM = '\uFEFF';
  const dataLogMap = new Map((dataLogs || []).map((dl) => [dl.id, dl.name]));
  const usedNames = new Set<string>();
  const csvRow = (cells: unknown[]) => cells.map(escapeCsvCell).join(';');

  if (tab === 'unified' || tab === 'master_tags') {
    const header = 'Name;Process tag;Data log;Logging mode;Logging cycle;Data type;Smoothing;Deadband;Count;Comment\r\n';
    const rows = tags
      .map((rawTag, idx) => {
        const isMaster = tab === 'master_tags';
        const ut = rawTag as UnifiedTag;
        const mt = rawTag as MasterLoggingTag;
        const tagName = makeUniqueName(
          sanitizeName((isMaster ? mt.name : ut.name) || rawTag.description || `Unified_Tag_${idx + 1}`),
          usedNames
        );
        const processTag = (isMaster ? mt.processTag : ut.processTag) || '';
        const targetLog = isMaster
          ? mt.targetLogName || logName
          : (ut.dataLogId && dataLogMap.get(ut.dataLogId)) || logName;
        const modeRaw = isMaster ? mt.loggingMode : ut.mode;
        const mode = modeRaw === 'cyclic' ? 'Cyclic' : modeRaw === 'ondemand' ? 'On demand' : 'On change';
        const cycle = modeRaw === 'ondemand' ? 'None' : `${(rawTag.cycleSec || 1) * ((isMaster ? mt.cycleFactor : ut.cycleFactor) || 1)} s`;
        const dataType = rawTag.dataType || 'Real';
        const smoothing = (isMaster ? mt.smoothingMode : ut.smoothingMode) || 'no_smoothing';
        const delta = (isMaster ? mt.smoothingDelta : ut.smoothingDelta) ?? 0;
        const comment = rawTag.description || '';
        return csvRow([tagName, processTag, targetLog, mode, cycle, dataType, smoothing, delta, rawTag.count || 1, comment]);
      })
      .join('\r\n');

    return BOM + header + rows;
  }

  if (tab === 'comfort') {
    const header = 'Name;Data log;Logging mode;Logging cycle;Acquisition cycle;Data type;Count;Comment\r\n';
    const rows = (tags as ComfortTag[])
      .map((tag, idx) => {
        const tagName = makeUniqueName(sanitizeName(tag.name || tag.description || `Comfort_Tag_${idx + 1}`), usedNames);
        const targetLog = (tag.dataLogId && dataLogMap.get(tag.dataLogId)) || logName;
        const mode = tag.mode === 'cyclic' ? 'Cyclic' : 'On change';
        const safeCycle = Math.max(1, tag.cycleSec || 1);
        const cycle = tag.mode === 'cyclic' ? `${safeCycle} s` : 'None';
        const acqCycle = `${safeCycle} s`;
        const comment = tag.description || 'Comfort Historical Data';
        return csvRow([tagName, targetLog, mode, cycle, acqCycle, tag.dataType || 'Real', tag.count || 1, comment]);
      })
      .join('\r\n');

    return BOM + header + rows;
  }

  const header = 'Name;Archive name;Archive type;Cycle time;Data type;Count;Comment\r\n';
  const rows = (tags as ProfessionalTag[])
    .map((tag, idx) => {
      const tagName = makeUniqueName(sanitizeName(tag.name || tag.description || `SCADA_Tag_${idx + 1}`), usedNames);
      const archiveType = (tag.archiveType || (tag.cycleSec <= 60 ? 'fast' : 'slow')).toUpperCase();
      const cycle = `${tag.cycleSec} s`;
      const archiveName = archiveType === 'FAST' ? 'TagLoggingFast' : 'TagLoggingSlow';
      const comment = tag.description || 'WinCC Professional / V7-V8 MS SQL';
      return csvRow([tagName, archiveName, archiveType, cycle, tag.dataType || 'Real', tag.count || 1, comment]);
    })
    .join('\r\n');

  return BOM + header + rows;
}

export function generateTiaPortalAlarmCsv(
  alarmTags: (UnifiedAlarmTag | ComfortAlarmTag | ProfessionalAlarmTag)[],
  alarmLogs?: { id: string; name: string }[]
): string {
  const BOM = '\uFEFF';
  const header = 'Name;Alarm log;Alarm class;Trigger type;Events per day;Count;Comment\r\n';
  const alarmLogMap = new Map((alarmLogs || []).map((al) => [al.id, al.name]));
  const usedNames = new Set<string>();
  const rows = alarmTags
    .map((at, idx) => {
      const name = makeUniqueName(sanitizeName(at.name || `Alarm_${idx + 1}`), usedNames);
      const targetLog = (at.alarmLogId && alarmLogMap.get(at.alarmLogId)) || 'Alarms_log';
      const count = at.count || 1;
      const totalEv = Math.round((at.eventsPerDay || 0) * count);
      const alarmClass = at.alarmClass || 'Alarm';
      const triggerType = at.triggerType || 'digital';
      const comment = `Events: ${at.eventsPerDay}/day, Count: ${count}x, Total: ${totalEv} ev/day`;
      return [name, targetLog, alarmClass, triggerType, at.eventsPerDay, count, comment]
        .map(escapeCsvCell)
        .join(';');
    })
    .join('\r\n');

  return BOM + header + rows;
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
  URL.revokeObjectURL(url);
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
  URL.revokeObjectURL(url);
}
