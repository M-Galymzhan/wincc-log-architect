import type { SqlServerEdition, UnifiedTiaVersion } from '../types';

/**
 * Single source of truth for every Siemens system limit used by the calculators.
 * Each value names the document it comes from. Values that Siemens does not publish
 * are marked `estimate: true` and must be presented to the user as an assumption.
 */

export type SourceId =
  | 'comfort_v21'
  | 'rt_advanced_v20'
  | 'comfort_logging_guide'
  | 'unified_comfort_v20'
  | 'unified_basic_v20'
  | 'unified_readme_v21'
  | 'unified_logging_v17'
  | 'unified_migration_v18'
  | 'rt_professional_v20'
  | 'sql_segments_200'
  | 'sd_card_2g'
  | 'mssql_2025'
  | 'estimate';

export interface SourceDocument {
  titleRu: string;
  titleEn: string;
  url?: string;
}

const TIA_DOCS = 'https://docs.tia.siemens.cloud/r/en-us';

export const SOURCE_DOCUMENTS: Record<SourceId, SourceDocument> = {
  comfort_v21: {
    titleRu: 'WinCC V21: технические данные Comfort Panel',
    titleEn: 'WinCC V21: Comfort Panel performance features',
    url: `${TIA_DOCS}/v21/performance-features-basic-panels-panels-comfort-panels-rt-advanced-rt-professional/performance-features-of-the-devices-basic-panels-panels-comfort-panels-rt-advanced-rt-professional/comfort-panel-panels-comfort-panels`,
  },
  rt_advanced_v20: {
    titleRu: 'WinCC V20: технические данные Runtime Advanced',
    titleEn: 'WinCC V20: Runtime Advanced performance features',
    url: `${TIA_DOCS}/v20/performance-features-basic-panels-panels-comfort-panels-rt-advanced-rt-professional/performance-features-of-the-devices-basic-panels-panels-comfort-panels-rt-advanced-rt-professional/wincc-runtime-advanced-rt-advanced`,
  },
  comfort_logging_guide: {
    titleRu: 'SIOS 109746939: архивирование переменных и тревог в WinCC',
    titleEn: 'SIOS 109746939: Logging Process Values and Alarms',
    url: 'https://support.industry.siemens.com/cs/ww/en/view/109746939',
  },
  unified_comfort_v20: {
    titleRu: 'WinCC Unified V20: технические данные Unified Comfort Panel',
    titleEn: 'WinCC Unified V20: Unified Comfort Panel performance features',
    url: `${TIA_DOCS}/v20/wincc-unified-rt-unified/performance-features-rt-unified/general-technical-data-rt-unified/simatic-unified-comfort-panel-rt-unified`,
  },
  unified_basic_v20: {
    titleRu: 'WinCC Unified V20: технические данные Unified Basic Panel',
    titleEn: 'WinCC Unified V20: Unified Basic Panel performance features',
    url: `${TIA_DOCS}/v20/wincc-unified-rt-unified/performance-features-rt-unified/general-technical-data-rt-unified/simatic-unified-basic-panel-rt-unified`,
  },
  unified_readme_v21: {
    titleRu: 'WinCC Unified V21 Readme: указания по применению',
    titleEn: 'WinCC Unified V21 Readme: notes on use',
    url: `${TIA_DOCS}/v21/readme-wincc-unified/wincc-unified-pc/notes-on-use`,
  },
  unified_logging_v17: {
    titleRu: 'SIOS 109782859: архивирование в WinCC Unified (V17)',
    titleEn: 'SIOS 109782859: WinCC Unified System - Logging (V17)',
    url: 'https://support.industry.siemens.com/cs/ww/en/view/109782859',
  },
  unified_migration_v18: {
    titleRu: 'SIOS 109768002: переход с Comfort на Unified (V18)',
    titleEn: 'SIOS 109768002: switching from Comfort to Unified (V18)',
    url: 'https://support.industry.siemens.com/cs/ww/en/view/109768002',
  },
  rt_professional_v20: {
    titleRu: 'WinCC V20 Readme: работа Runtime Professional',
    titleEn: 'WinCC V20 Readme: operation of Runtime Professional',
    url: `${TIA_DOCS}/v20/readme-wincc-basic-advanced-professional/important-information/runtime/notes-on-operation-of-runtime-professional`,
  },
  sql_segments_200: {
    titleRu: 'SIOS 34473263: сколько сегментов можно подключить к SQL Server',
    titleEn: 'SIOS 34473263: how many segments can be connected to the SQL Server',
    url: 'https://support.industry.siemens.com/cs/ww/en/view/34473263',
  },
  sd_card_2g: {
    titleRu: 'Паспорт Siemens 6AV2181-8XP00-0AX0 (копия у дистрибьютора)',
    titleEn: 'Siemens data sheet 6AV2181-8XP00-0AX0 (distributor copy)',
    url: 'https://files.kempstoncontrols.com/files/c21bf430b42676586f9999ab243e0df1/6AV2181-8XP00-0AX0.pdf',
  },
  mssql_2025: {
    titleRu: 'Microsoft: редакции SQL Server 2025',
    titleEn: 'Microsoft: editions of SQL Server 2025',
    url: 'https://learn.microsoft.com/en-us/sql/sql-server/editions-and-components-of-sql-server-2025',
  },
  estimate: {
    titleRu: 'Инженерная оценка, Siemens значение не публикует',
    titleEn: 'Engineering estimate, not published by Siemens',
  },
};

/** WinCC Unified: size of one logged value (identical for Basic, Comfort and PC Runtime). */
export const UNIFIED_ENTRY_BYTES = {
  /** Bool, Int, DInt, Real, LReal */
  value: 80,
  /** LInt, LWord, LTime, DateTime */
  value64: 106,
  /** WString / WChar of any length */
  text: 586,
} as const;

/** WinCC Unified: fixed overhead of one segment, MB. */
export const UNIFIED_SEGMENT_OVERHEAD_MB = {
  sqlite: { data: 0.5, alarm: 0 },
  mssql: { data: 5, alarm: 3.5 },
} as const;

/** Alarm text length assumed until the user sets it. */
export const ASSUMED_ALARM_TEXT_CHARS = 60;

const UNIFIED_ALARM_BASE_BYTES = { sqlite: 300, mssql: 2000 } as const;

export interface AlarmTextSettings {
  /** Characters of one alarm in one language, all its texts together. */
  chars?: number;
  languages?: number;
  cyrillic?: boolean;
}

/**
 * WinCC Unified: alarm entry = base + text per character and language. MS SQL takes 2 bytes per
 * character. For SQLite Siemens says "at least 1 byte"; 2 bytes for Cyrillic is an estimate that
 * follows from UTF-8.
 */
export function unifiedAlarmEntryBytes(backend: 'sqlite' | 'mssql', text: AlarmTextSettings = {}): number {
  const bytesPerChar = backend === 'mssql' || text.cyrillic ? 2 : 1;
  const chars = Math.max(0, text.chars ?? ASSUMED_ALARM_TEXT_CHARS);
  return UNIFIED_ALARM_BASE_BYTES[backend] + chars * bytesPerChar * Math.max(1, text.languages ?? 1);
}

/** SQLite segments are always created in multiples of 4 MB. */
export const SQLITE_SEGMENT_STEP_MB = 4;

export const UNIFIED_MIN_LOGGING_CYCLE_SEC = 0.5;

/** "Maximum log size" of a new data or alarm log, read from TIA Portal V19 (MTP1000 Unified Comfort). */
export const TIA_DEFAULT_MAX_LOG_MB = 1000;

/** Unified Basic: a log and a segment may not be larger than this. */
export const UNIFIED_BASIC_MAX_LOG_MB = 50;

/** Up to V17 a Unified log could hold 500,000 entries including all segments; V18 removed the limit. */
export const UNIFIED_V17_MAX_ENTRIES_PER_LOG = 500_000;

export function getUnifiedMaxEntriesPerLog(version: UnifiedTiaVersion | undefined): number {
  return version === 'v17_or_older' ? UNIFIED_V17_MAX_ENTRIES_PER_LOG : Infinity;
}

/** Segments attached at the same time: hard limit and Siemens recommendation. */
export const UNIFIED_SEGMENTS = {
  sqlite: { limit: Infinity, recommended: 1000 },
  mssql: { limit: 5000, recommended: 3000 },
} as const;

/** Above this load Siemens recommends Microsoft SQL Server instead of SQLite. */
export const UNIFIED_SQLITE_MAX_VALUES_PER_SEC = 500;
export const UNIFIED_MSSQL_MAX_VALUES_PER_SEC = 30_000;

/** Runtime Professional: maximum size of one logged alarm. */
export const PRO_ALARM_ENTRY_BYTES = 4000;

/** SIMATIC SD card 2 GB: write/read cycles per cell from the Siemens data sheet. */
export const SIMATIC_SD_2G_CYCLES = 100_000;

/** Largest .mdf segment recommended on the server (SIOS 34473263, PCS 7 with WinCC V7.0 SP3 and newer). */
export const PRO_RECOMMENDED_SEGMENT_GB = 2;

export function getSqlDatabaseLimitGb(edition: SqlServerEdition | undefined): number {
  if (edition === 'express') return 10;
  if (edition === 'express_2025') return 50;
  return Infinity;
}

export function isSqlExpress(edition: SqlServerEdition | undefined): boolean {
  return edition === 'express' || edition === 'express_2025';
}

export function getSqlEditionLabel(edition: SqlServerEdition | undefined): string {
  if (edition === 'express') return 'SQL Server Express (10 GB)';
  if (edition === 'express_2025') return 'SQL Server 2025 Express (50 GB)';
  return 'SQL Server Standard / Enterprise';
}

export interface LimitReference {
  platform: 'unified' | 'comfort' | 'professional';
  labelRu: string;
  labelEn: string;
  valueRu: string;
  valueEn: string;
  source: SourceId;
}

/** Rows of the "Limits and sources" table shown under the calculators. */
export const LIMIT_REFERENCES: LimitReference[] = [
  {
    platform: 'comfort',
    labelRu: 'Записей в журнале вместе со всеми сегментами',
    labelEn: 'Entries per log including all segments',
    valueRu: 'KTP400: 10 000; 7–12" и TP1500 Outdoor: 20 000; 15–22": 50 000',
    valueEn: 'KTP400: 10,000; 7-12" and TP1500 Outdoor: 20,000; 15-22": 50,000',
    source: 'comfort_v21',
  },
  {
    platform: 'comfort',
    labelRu: 'Записей в журнале RT Advanced вместе со всеми сегментами',
    labelEn: 'RT Advanced entries per log including all segments',
    valueRu: '500 000',
    valueEn: '500,000',
    source: 'rt_advanced_v20',
  },
  {
    platform: 'comfort',
    labelRu: 'Журналов / сегментов всех журналов',
    labelEn: 'Logs / segments of all logs',
    valueRu: '10 (KTP400), 50 (7–22"), 100 (RT Advanced) / 400',
    valueEn: '10 (KTP400), 50 (7-22"), 100 (RT Advanced) / 400',
    source: 'comfort_v21',
  },
  {
    platform: 'comfort',
    labelRu: 'Минимальный цикл архивации',
    labelEn: 'Shortest logging cycle',
    valueRu: '1 с',
    valueEn: '1 s',
    source: 'comfort_logging_guide',
  },
  {
    platform: 'comfort',
    labelRu: 'Размер записи RDB / CSV',
    labelEn: 'RDB / CSV record size',
    valueRu: '32 / 65 Б (Real)',
    valueEn: '32 / 65 B (Real)',
    source: 'estimate',
  },
  {
    platform: 'unified',
    labelRu: 'Размер записи: 32 бита / 64 бита / текст',
    labelEn: 'Entry size: 32-bit / 64-bit / text',
    valueRu: '80 / 106 / 586 Б',
    valueEn: '80 / 106 / 586 B',
    source: 'unified_comfort_v20',
  },
  {
    platform: 'unified',
    labelRu: 'Запись тревоги: основа и текст (SQLite)',
    labelEn: 'Alarm entry: base and text (SQLite)',
    valueRu: '300 Б и от 1 Б на символ и язык (кириллица 2 Б, оценка)',
    valueEn: '300 B and at least 1 B per character and language (Cyrillic 2 B, estimate)',
    source: 'unified_comfort_v20',
  },
  {
    platform: 'unified',
    labelRu: 'Unified Basic: тегов / журналов / размер журнала',
    labelEn: 'Unified Basic: tags / logs / log size',
    valueRu: '50 / 10 / 50 МБ',
    valueEn: '50 / 10 / 50 MB',
    source: 'unified_basic_v20',
  },
  {
    platform: 'unified',
    labelRu: 'Unified Comfort: тегов / журналов',
    labelEn: 'Unified Comfort: tags / logs',
    valueRu: '5000 / 50',
    valueEn: '5,000 / 50',
    source: 'unified_comfort_v20',
  },
  {
    platform: 'unified',
    labelRu: 'PC Runtime: тегов SQLite / MS SQL, журналов',
    labelEn: 'PC Runtime: SQLite / MS SQL tags, logs',
    valueRu: '5000 / 30 000 (ориентир калькулятора), 1000 журналов (Siemens, V17)',
    valueEn: '5,000 / 30,000 (calculator guideline), 1,000 logs (Siemens, V17)',
    source: 'unified_logging_v17',
  },
  {
    platform: 'unified',
    labelRu: 'Записей в журнале (V17 / V18 и новее)',
    labelEn: 'Entries per log (V17 / V18 and newer)',
    valueRu: '500 000 / без ограничения',
    valueEn: '500,000 / unlimited',
    source: 'unified_migration_v18',
  },
  {
    platform: 'unified',
    labelRu: 'Сегментов: SQLite / MS SQL',
    labelEn: 'Segments: SQLite / MS SQL',
    valueRu: 'рекомендовано до 1000 / предел 5000, рекомендовано до 3000',
    valueEn: 'up to 1,000 recommended / limit 5,000, up to 3,000 recommended',
    source: 'unified_readme_v21',
  },
  {
    platform: 'unified',
    labelRu: 'Минимальный цикл / переход на MS SQL',
    labelEn: 'Shortest cycle / move to MS SQL',
    valueRu: '500 мс / выше 500 значений в секунду',
    valueEn: '500 ms / above 500 values per second',
    source: 'unified_readme_v21',
  },
  {
    platform: 'unified',
    labelRu: 'Шаг размера сегмента SQLite',
    labelEn: 'SQLite segment size step',
    valueRu: '4 МБ',
    valueEn: '4 MB',
    source: 'unified_logging_v17',
  },
  {
    platform: 'unified',
    labelRu: 'Ресурс карты SIMATIC 2 ГБ',
    labelEn: 'SIMATIC 2 GB card endurance',
    valueRu: 'более 100 000 циклов',
    valueEn: 'over 100,000 cycles',
    source: 'sd_card_2g',
  },
  {
    platform: 'unified',
    labelRu: 'Ресурс карт 32 ГБ и USB',
    labelEn: '32 GB card and USB endurance',
    valueRu: 'по выбранному классу NAND',
    valueEn: 'by the selected NAND class',
    source: 'estimate',
  },
  {
    platform: 'professional',
    labelRu: 'Размер тревоги / значения',
    labelEn: 'Alarm / value size',
    valueRu: 'до 4000 Б / средняя длина значения (6–16 Б в примерах)',
    valueEn: 'up to 4,000 B / average value length (6-16 B in the examples)',
    source: 'rt_professional_v20',
  },
  {
    platform: 'professional',
    labelRu: 'База SQL Server Express (до 2022 / 2025)',
    labelEn: 'SQL Server Express database (up to 2022 / 2025)',
    valueRu: '10 / 50 ГБ',
    valueEn: '10 / 50 GB',
    source: 'mssql_2025',
  },
  {
    platform: 'professional',
    labelRu: 'Подключённых сегментов во всех архивах',
    labelEn: 'Attached segments in all archives',
    valueRu: 'рекомендовано до 200',
    valueEn: 'up to 200 recommended',
    source: 'sql_segments_200',
  },
  {
    platform: 'professional',
    labelRu: 'Размер одного сегмента .mdf',
    labelEn: 'Size of one .mdf segment',
    valueRu: 'рекомендовано до 2 ГБ (для PCS 7)',
    valueEn: 'up to 2 GB recommended (for PCS 7)',
    source: 'sql_segments_200',
  },
  {
    platform: 'professional',
    labelRu: 'Размер журнала LDF и нагрузка IOPS',
    labelEn: 'LDF size and IOPS load',
    valueRu: '+25% к MDF, формула',
    valueEn: '+25% of MDF, formula',
    source: 'estimate',
  },
];
