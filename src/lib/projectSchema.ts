import {
  ComfortAlarmLogConfig,
  ComfortAlarmTag,
  ComfortConfig,
  ComfortDataLogConfig,
  ComfortTag,
  CompressionMode,
  LimitScope,
  LoggingMode,
  MasterLoggingTag,
  NandClass,
  ProfessionalAlarmTag,
  ProfessionalConfig,
  ProfessionalTag,
  SmoothingMode,
  TagDataType,
  TiaSourceAttributes,
  TriggerMode,
  UnifiedAlarmLogConfig,
  UnifiedAlarmTag,
  UnifiedConfig,
  UnifiedDataLogConfig,
  UnifiedTag,
  createId,
} from './types';
import { normalizeStorageMedium } from './calculator/mlfbCatalog';

/**
 * Validation of project data that comes from outside: localStorage and JSON files.
 * Broken rows are dropped, broken fields fall back to defaults, so a damaged file
 * can never crash the page or poison the calculation with NaN.
 */

type Raw = Record<string, unknown>;

const MAX_TEXT = 1_000;
const MAX_ROWS = 100_000;
const MAX_TIA_CELLS = 60;
/** 4 TB, the largest log of a Unified Comfort Panel. */
const MAX_LOG_MB = 4 * 1024 * 1024;

export function isRecord(value: unknown): value is Raw {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function rows(value: unknown): Raw[] {
  return Array.isArray(value) ? value.filter(isRecord).slice(0, MAX_ROWS) : [];
}

function text(value: unknown, fallback: string): string {
  if (typeof value === 'string') return value.slice(0, MAX_TEXT);
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : fallback;
}

function optText(value: unknown): string | undefined {
  const result = text(value, '');
  return result === '' ? undefined : result;
}

function toNumber(value: unknown): number | undefined {
  if (typeof value === 'number') return Number.isFinite(value) ? value : undefined;
  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value.replace(',', '.'));
    return Number.isFinite(parsed) ? parsed : undefined;
  }
  return undefined;
}

function num(value: unknown, fallback: number, min: number, max: number = 1e9): number {
  const parsed = toNumber(value);
  return parsed === undefined ? fallback : Math.min(max, Math.max(min, parsed));
}

function optNum(value: unknown, min: number, max: number = 1e9): number | undefined {
  const parsed = toNumber(value);
  return parsed === undefined ? undefined : Math.min(max, Math.max(min, parsed));
}

function int(value: unknown, fallback: number, min: number, max: number = 1e9): number {
  return Math.floor(num(value, fallback, min, max));
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function oneOf<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function optOneOf<T extends string>(value: unknown, allowed: readonly T[]): T | undefined {
  return allowed.includes(value as T) ? (value as T) : undefined;
}

/** Drops undefined keys so stored objects stay compact and comparable. */
function compact<T extends object>(value: T): T {
  const result = {} as Record<string, unknown>;
  Object.entries(value).forEach(([key, item]) => {
    if (item !== undefined) result[key] = item;
  });
  return result as T;
}

/** Guarantees non-empty unique ids: React keys and row editing depend on them. */
function withUniqueIds<T extends { id: string }>(items: T[], prefix: string): T[] {
  const seen = new Set<string>();
  return items.map((item) => {
    if (item.id && !seen.has(item.id)) {
      seen.add(item.id);
      return item;
    }
    const id = createId(prefix);
    seen.add(id);
    return { ...item, id };
  });
}

const DATA_TYPES: readonly TagDataType[] = ['Real', 'LReal', 'DInt', 'Int', 'Bool', 'String'];
const LOGGING_MODES: readonly LoggingMode[] = ['cyclic', 'onchange', 'ondemand'];
const TRIGGER_MODES: readonly TriggerMode[] = ['none', 'rising_edge', 'falling_edge', 'change'];
const LIMIT_SCOPES: readonly LimitScope[] = [
  'no_limits',
  'greater',
  'less',
  'greater_or_equal',
  'less_or_equal',
  'within_limits',
  'within_or_equal',
  'outside_limits',
  'outside_or_equal',
];
const SMOOTHING_MODES: readonly SmoothingMode[] = [
  'no_smoothing',
  'compare_values',
  'value',
  'relative_value',
  'swinging_door',
];
const COMPRESSION_MODES: readonly CompressionMode[] = [
  'no_compression',
  'minimum',
  'maximum',
  'min_with_timestamp',
  'max_with_timestamp',
  'sum',
  'average',
  'time_average_stepped',
  'end',
];
const NAND_CLASSES: readonly NandClass[] = ['slc', 'pslc', 'mlc', 'tlc', 'qlc'];
const ALARM_CLASSES = ['Alarm', 'Warning', 'Event'] as const;
const TRIGGER_TYPES = ['digital', 'analog'] as const;
const LOG_METHODS = ['circular', 'segmented'] as const;
const FORMATS = ['rdb', 'csv'] as const;

function tiaCells(value: unknown): TiaSourceAttributes | undefined {
  if (!isRecord(value)) return undefined;
  const result: TiaSourceAttributes = {};
  let count = 0;
  for (const [key, cell] of Object.entries(value)) {
    if (count >= MAX_TIA_CELLS) break;
    if (typeof cell === 'string') result[key.slice(0, 120)] = cell.slice(0, MAX_TEXT);
    else if (typeof cell === 'number' && Number.isFinite(cell)) result[key.slice(0, 120)] = cell;
    else continue;
    count++;
  }
  return count > 0 ? result : undefined;
}

function loggingFields(raw: Raw) {
  return {
    triggerMode: optOneOf(raw.triggerMode, TRIGGER_MODES),
    triggerTag: optText(raw.triggerTag),
    triggerBit: optNum(raw.triggerBit, 0, 63),
    limitScope: optOneOf(raw.limitScope, LIMIT_SCOPES),
    highLimit: optNum(raw.highLimit, -1e30, 1e30),
    lowLimit: optNum(raw.lowLimit, -1e30, 1e30),
    useTagLimits: typeof raw.useTagLimits === 'boolean' ? raw.useTagLimits : undefined,
    smoothingMode: optOneOf(raw.smoothingMode, SMOOTHING_MODES),
    smoothingDelta: optNum(raw.smoothingDelta, 0),
    maxTimeSec: optNum(raw.maxTimeSec, 0),
    minTimeSec: optNum(raw.minTimeSec, 0),
    compressionMode: optOneOf(raw.compressionMode, COMPRESSION_MODES),
    compressionDelaySec: optNum(raw.compressionDelaySec, 0),
    sourceLog: optText(raw.sourceLog),
  };
}

export function sanitizeUnifiedTags(value: unknown): UnifiedTag[] {
  return withUniqueIds(
    rows(value).map((raw) => {
      const cycleSec = num(raw.cycleSec, 1, 0);
      return compact<UnifiedTag>({
        id: text(raw.id, ''),
        name: optText(raw.name),
        processTag: optText(raw.processTag),
        description: text(raw.description, ''),
        mode: oneOf(raw.mode, LOGGING_MODES, 'cyclic'),
        cycleSec,
        cycleFactor: optNum(raw.cycleFactor, 1, 32_767),
        entriesPerSec: num(raw.entriesPerSec, cycleSec > 0 ? 1 / cycleSec : 0, 0, 1e6),
        count: int(raw.count, 1, 0, 1e6),
        dataType: oneOf(raw.dataType, DATA_TYPES, 'Real'),
        dataLogId: optText(raw.dataLogId),
        ...loggingFields(raw),
        tia: tiaCells(raw.tia),
      });
    }),
    'ut'
  );
}

export function sanitizeComfortTags(value: unknown): ComfortTag[] {
  return withUniqueIds(
    rows(value).map((raw) =>
      compact<ComfortTag>({
        id: text(raw.id, ''),
        name: optText(raw.name),
        processTag: optText(raw.processTag),
        description: text(raw.description, ''),
        mode: oneOf(raw.mode, ['cyclic', 'onchange'] as const, 'cyclic'),
        cycleSec: num(raw.cycleSec, 1, 0.01),
        entriesPerSec: optNum(raw.entriesPerSec, 0, 1e6),
        count: int(raw.count, 1, 0, 1e6),
        dataType: optOneOf(raw.dataType, DATA_TYPES),
        dataLogId: optText(raw.dataLogId),
        tia: tiaCells(raw.tia),
      })
    ),
    'ct'
  );
}

export function sanitizeProTags(value: unknown): ProfessionalTag[] {
  return withUniqueIds(
    rows(value).map((raw) => {
      const cycleSec = num(raw.cycleSec, 1, 0.01);
      return compact<ProfessionalTag>({
        id: text(raw.id, ''),
        name: optText(raw.name),
        processTag: optText(raw.processTag),
        description: text(raw.description, ''),
        cycleSec,
        count: int(raw.count, 1, 0, 1e6),
        archiveType: oneOf(raw.archiveType, ['fast', 'slow'] as const, cycleSec <= 60 ? 'fast' : 'slow'),
        dataType: optOneOf(raw.dataType, DATA_TYPES),
        tia: tiaCells(raw.tia),
      });
    }),
    'pt'
  );
}

export function sanitizeMasterTags(value: unknown): MasterLoggingTag[] {
  return withUniqueIds(
    rows(value).map((raw) =>
      compact<MasterLoggingTag>({
        id: text(raw.id, ''),
        name: text(raw.name, 'Tag'),
        processTag: text(raw.processTag, ''),
        description: text(raw.description, ''),
        dataType: oneOf(raw.dataType, DATA_TYPES, 'Real'),
        loggingMode: oneOf(raw.loggingMode, LOGGING_MODES, 'cyclic'),
        cycleSec: num(raw.cycleSec, 1, 0),
        cycleFactor: optNum(raw.cycleFactor, 1, 32_767),
        ...loggingFields(raw),
        changeRatePerSec: optNum(raw.changeRatePerSec, 0, 1e6),
        count: int(raw.count, 1, 0, 1e6),
        targetLogName: optText(raw.targetLogName),
        tia: tiaCells(raw.tia),
      })
    ),
    'mt'
  );
}

/** Undefined means "the key is absent", an empty array is a valid user choice. */
function list<T>(value: unknown, fallback: T[] | undefined, map: (raw: Raw) => T): T[] | undefined {
  return Array.isArray(value) ? rows(value).map(map) : fallback;
}

function alarmTag(raw: Raw) {
  return {
    id: text(raw.id, ''),
    name: text(raw.name, 'Alarm'),
    alarmClass: oneOf(raw.alarmClass, ALARM_CLASSES, 'Alarm'),
    triggerType: oneOf(raw.triggerType, TRIGGER_TYPES, 'digital'),
    eventsPerDay: num(raw.eventsPerDay, 0, 0),
    count: int(raw.count, 1, 0, 1e6),
    alarmLogId: optText(raw.alarmLogId),
  };
}

function logBase(raw: Raw, fallbackName: string) {
  return {
    id: text(raw.id, ''),
    name: text(raw.name, fallbackName),
    enabled: bool(raw.enabled, true),
    retentionDays: optNum(raw.retentionDays, 1, 36_500),
  };
}

export function sanitizeUnifiedConfig(raw: Raw, defaults: UnifiedConfig): UnifiedConfig {
  const deviceType = oneOf(raw.deviceType, ['ucp', 'pc_rt'] as const, defaults.deviceType);
  const deviceModel = oneOf(
    raw.deviceModel,
    [
      'ubp_mtp400',
      'ubp_mtp700',
      'ubp_mtp1000',
      'ubp_mtp1200',
      'ucp_mtp700',
      'ucp_mtp1000',
      'ucp_mtp1200',
      'ucp_mtp1500',
      'ucp_mtp1900',
      'ucp_mtp2200',
      'pc_rt',
    ] as const,
    deviceType === 'pc_rt' ? 'pc_rt' : 'ucp_mtp1200'
  );
  const dataLogs = list<UnifiedDataLogConfig>(raw.dataLogs, defaults.dataLogs, (item) =>
    compact({
      ...logBase(item, 'Data_Log'),
      segmentHours: optNum(item.segmentHours, 1, 87_600),
      tiaMaxLogMb: optNum(item.tiaMaxLogMb, 1, MAX_LOG_MB),
    })
  );
  const alarmLogs = list<UnifiedAlarmLogConfig>(raw.alarmLogs, defaults.alarmLogs, (item) =>
    compact({
      ...logBase(item, 'Alarm_Log'),
      entriesPerDay: num(item.entriesPerDay, 0, 0),
      segmentHours: optNum(item.segmentHours, 1, 87_600),
      tiaMaxLogMb: optNum(item.tiaMaxLogMb, 1, MAX_LOG_MB),
    })
  );
  const alarmTags = list<UnifiedAlarmTag>(raw.alarmTags, defaults.alarmTags, (item) => compact(alarmTag(item)));

  return compact<UnifiedConfig>({
    deviceType,
    deviceModel,
    storageBackend: oneOf(raw.storageBackend, ['sqlite', 'mssql'] as const, 'sqlite'),
    sqlEdition: oneOf(
      raw.sqlEdition,
      ['express', 'express_2025', 'standard_enterprise'] as const,
      'express'
    ),
    tiaVersion: oneOf(raw.tiaVersion, ['v17_or_older', 'v18_or_newer'] as const, 'v18_or_newer'),
    retentionDays: int(raw.retentionDays, defaults.retentionDays, 1, 36_500),
    segmentHours: int(raw.segmentHours, defaults.segmentHours, 1, 87_600),
    perEntryBytes: num(raw.perEntryBytes, defaults.perEntryBytes, 10, 4_000),
    headroomPct: num(raw.headroomPct, defaults.headroomPct, 0, 200),
    dataLogs: dataLogs && withUniqueIds(dataLogs, 'dl'),
    alarmLogs: alarmLogs && withUniqueIds(alarmLogs, 'al'),
    alarmTags: alarmTags && withUniqueIds(alarmTags, 'alm'),
    includeAlarms: bool(raw.includeAlarms, defaults.includeAlarms),
    alarmsPerDay: num(raw.alarmsPerDay, defaults.alarmsPerDay, 0),
    alarmTextChars: optNum(raw.alarmTextChars, 0, 5_120),
    alarmLanguages: optNum(raw.alarmLanguages, 1, 32),
    alarmCyrillic: raw.alarmCyrillic === true ? true : undefined,
    includeAudit: bool(raw.includeAudit, defaults.includeAudit),
    auditEntriesPerDay: num(raw.auditEntriesPerDay, defaults.auditEntriesPerDay, 0),
    auditTiaMaxLogMb: optNum(raw.auditTiaMaxLogMb, 1, MAX_LOG_MB),
    storageMedium: normalizeStorageMedium(text(raw.storageMedium, defaults.storageMedium)),
    storageSizeGb: num(raw.storageSizeGb, defaults.storageSizeGb, 0.1, 1e6),
    nandClass: optOneOf(raw.nandClass, NAND_CLASSES),
  });
}

export function sanitizeComfortConfig(raw: Raw, defaults: ComfortConfig): ComfortConfig {
  const deviceType = oneOf(raw.deviceType, ['comfort_panel', 'rt_advanced'] as const, defaults.deviceType);
  const deviceModel =
    deviceType === 'rt_advanced'
      ? 'rt_advanced'
      : oneOf(
          raw.deviceModel,
          ['ktp400_comfort', 'comfort_panel', 'comfort_panel_15_22'] as const,
          'comfort_panel'
        );
  const logExtras = (item: Raw) => ({
    recordsPerLog: int(item.recordsPerLog, defaults.recordsPerLog, 100, 1e7),
    logMethod: optOneOf(item.logMethod, LOG_METHODS),
    format: optOneOf(item.format, FORMATS),
  });
  const dataLogs = list<ComfortDataLogConfig>(raw.dataLogs, defaults.dataLogs, (item) =>
    compact({ ...logBase(item, 'Data_Log'), ...logExtras(item) })
  );
  const alarmLogs = list<ComfortAlarmLogConfig>(raw.alarmLogs, defaults.alarmLogs, (item) =>
    compact({
      ...logBase(item, 'Alarm_Log'),
      ...logExtras(item),
      entriesPerDay: num(item.entriesPerDay, 0, 0),
    })
  );
  const alarmTags = list<ComfortAlarmTag>(raw.alarmTags, defaults.alarmTags, (item) => compact(alarmTag(item)));

  return compact<ComfortConfig>({
    deviceType,
    deviceModel,
    format: oneOf(raw.format, FORMATS, defaults.format),
    retentionDays: int(raw.retentionDays, defaults.retentionDays, 1, 36_500),
    recordsPerLog: int(raw.recordsPerLog, defaults.recordsPerLog, 100, 1e7),
    logMethod: oneOf(raw.logMethod, LOG_METHODS, defaults.logMethod),
    storageMediumMb: num(raw.storageMediumMb, defaults.storageMediumMb, 1),
    dataLogs: dataLogs && withUniqueIds(dataLogs, 'cdl'),
    alarmLogs: alarmLogs && withUniqueIds(alarmLogs, 'cal'),
    alarmTags: alarmTags && withUniqueIds(alarmTags, 'calm'),
    includeAlarms: bool(raw.includeAlarms, defaults.includeAlarms ?? true),
    alarmsPerDay: optNum(raw.alarmsPerDay, 0),
    includeAudit: bool(raw.includeAudit, defaults.includeAudit ?? false),
    auditEntriesPerDay: num(raw.auditEntriesPerDay, defaults.auditEntriesPerDay ?? 0, 0),
    storageMedium: normalizeStorageMedium(text(raw.storageMedium, defaults.storageMedium ?? 'sd_2g')),
    storageSizeGb: num(raw.storageSizeGb, defaults.storageSizeGb ?? 2, 0.1, 1e6),
    nandClass: optOneOf(raw.nandClass, NAND_CLASSES),
  });
}

export function sanitizeProConfig(raw: Raw, defaults: ProfessionalConfig): ProfessionalConfig {
  const alarmTags = list<ProfessionalAlarmTag>(raw.alarmTags, defaults.alarmTags, (item) =>
    compact(alarmTag(item))
  );
  return compact<ProfessionalConfig>({
    sqlEdition: oneOf(
      raw.sqlEdition,
      ['express', 'express_2025', 'standard_enterprise'] as const,
      defaults.sqlEdition
    ),
    retentionDays: int(raw.retentionDays, defaults.retentionDays, 1, 36_500),
    segmentPeriod: oneOf(raw.segmentPeriod, ['day', 'week', 'month'] as const, defaults.segmentPeriod),
    includeAlarmLogging: bool(raw.includeAlarmLogging, defaults.includeAlarmLogging),
    alarmsPerHour: num(raw.alarmsPerHour, defaults.alarmsPerHour, 0),
    includeAudit: bool(raw.includeAudit, defaults.includeAudit ?? false),
    auditEntriesPerDay: num(raw.auditEntriesPerDay, defaults.auditEntriesPerDay ?? 0, 0),
    databaseHeadroomPct: num(raw.databaseHeadroomPct, defaults.databaseHeadroomPct, 0, 200),
    storageDiskType: oneOf(
      raw.storageDiskType,
      ['sata_ssd', 'nvme_ssd', 'hdd_raid1', 'custom'] as const,
      defaults.storageDiskType ?? 'nvme_ssd'
    ),
    diskCapacityGb: num(raw.diskCapacityGb, defaults.diskCapacityGb ?? 512, 1, 1e7),
    alarmTags: alarmTags && withUniqueIds(alarmTags, 'palm'),
    archivePath: optText(raw.archivePath) ?? defaults.archivePath,
  });
}
