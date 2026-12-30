import type {
  CompressionMode,
  EngineIssue,
  Language,
  LimitScope,
  LoggingMode,
  SmoothingMode,
  StorageMediumKey,
  TriggerMode,
  UnifiedConfig,
  UnifiedDeviceModel,
  UnifiedResult,
  UnifiedTag,
} from './types';
import { calculateUnified } from './calculator/unifiedEngine';
import { WorstCase, describeWorstCase, worstCaseLogs } from './calculator/worstCase';
import { DEFAULT_ONCHANGE_RATE, DEFAULT_ONDEMAND_RATE } from './calculator/loggingRates';
import { isRecord, rows, sanitizeUnifiedConfig, sanitizeUnifiedTags } from './projectSchema';
import { parseCycle, parseDataTypeString } from './tiaSchema';

/** File written by the reader script (tiaReaderScript.ts). */
export const TIA_SNAPSHOT_FORMAT = 'wincc-log-architect/tia-logs';
export const TIA_SNAPSHOT_VERSION = 1;

interface TiaLog {
  name: string;
  hours: number;
  maxMb: number;
  segHours: number;
  segMb: number;
  device: string;
  classes: string[];
}

interface TiaLoggingTag {
  name: string;
  type: string;
  log: string;
  mode: LoggingMode;
  /** Undefined: the name of the cycle holds no time, such as "MyCycle". */
  cycleSec?: number;
  factor: number;
  raw: Record<string, unknown>;
}

export interface TiaSnapshot {
  project: string;
  device: string;
  model?: UnifiedDeviceModel;
  /** All HMI tags the script looked at, with and without logging. */
  tagCount: number;
  skipped: number;
  dataLogs: TiaLog[];
  alarmLogs: TiaLog[];
  auditLogs: TiaLog[];
  tags: TiaLoggingTag[];
}

/** Answers the project cannot give. */
export interface TiaCheckInput {
  storageSizeGb: number;
  /** Entries a day in each alarm log. */
  alarmsPerDay: number;
}

const MODES: Record<string, LoggingMode> = { Cyclic: 'cyclic', OnChange: 'onchange', OnDemand: 'ondemand' };
const SMOOTHING: Record<string, SmoothingMode> = {
  Value: 'value',
  CompareValues: 'compare_values',
  ValueRelative: 'relative_value',
  SwingingDoor: 'swinging_door',
};
const SCOPES: Record<string, LimitScope> = {
  Greater: 'greater',
  Less: 'less',
  GreaterOrEqual: 'greater_or_equal',
  LessOrEqual: 'less_or_equal',
  WithinLimits: 'within_limits',
  WithinOrEqualLimits: 'within_or_equal',
  OutsideLimits: 'outside_limits',
  OutsideOrEqualLimits: 'outside_or_equal',
};
const TRIGGERS: Record<string, TriggerMode> = {
  RisingEdge: 'rising_edge',
  FallingEdge: 'falling_edge',
  RisingAndFallingEdge: 'change',
};
const AGGREGATION: Record<string, CompressionMode> = {
  Minimum: 'minimum',
  Maximum: 'maximum',
  MinimumWithTimeStamp: 'min_with_timestamp',
  MaximumWithTimeStamp: 'max_with_timestamp',
  Sum: 'sum',
  Average: 'average',
  TimeAverageStepped: 'time_average_stepped',
  End: 'end',
};

const str = (value: unknown) => (typeof value === 'string' ? value.slice(0, 1_000) : '');
const amount = (value: unknown) =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : 0;
/** PowerShell may write a list of one item as the item itself. */
const items = (value: unknown) => rows(isRecord(value) ? [value] : value);

function readLog(raw: Record<string, unknown>): TiaLog {
  const classes = Array.isArray(raw.classes) ? raw.classes : [raw.classes];
  return {
    name: str(raw.name),
    hours: amount(raw.hours),
    maxMb: amount(raw.maxMb),
    segHours: amount(raw.segHours),
    segMb: amount(raw.segMb),
    device: str(raw.device),
    classes: classes.map(str).filter(Boolean),
  };
}

const COMFORT_SIZES = ['700', '1000', '1200', '1500', '1900', '2200'];
const BASIC_SIZES = ['400', '700', '1000', '1200'];
/** Letter of the size in the article numbers 6AV2 128-3?B (Unified Comfort) and 6AV2 123-3?B (Unified Basic). */
const ARTICLE_SIZES: Record<string, string> = { D: '400', G: '700', K: '1000', M: '1200', Q: '1500', U: '1900', X: '2200' };

/** Finds the panel in type names such as "MTP1000 Unified Comfort" or in its article number. */
function findModel(types: string[]): UnifiedDeviceModel | undefined {
  for (const type of types) {
    const [, size, family] = /MTP\s?(\d+)\s+Unified\s+(Comfort|Basic)/i.exec(type) ?? [];
    if (family?.toLowerCase() === 'comfort' && COMFORT_SIZES.includes(size)) return `ucp_mtp${size}` as UnifiedDeviceModel;
    if (family?.toLowerCase() === 'basic' && BASIC_SIZES.includes(size)) return `ubp_mtp${size}` as UnifiedDeviceModel;
  }
  for (const type of types) {
    const [, series, letter] = /6A[VG][12] ?12([38])-3([A-Z])B/.exec(type) ?? [];
    const size = ARTICLE_SIZES[letter ?? ''];
    if (series === '8' && COMFORT_SIZES.includes(size)) return `ucp_mtp${size}` as UnifiedDeviceModel;
    if (series === '3' && BASIC_SIZES.includes(size)) return `ubp_mtp${size}` as UnifiedDeviceModel;
  }
  return types.some((type) => /Unified PC|PC station|SIMATIC PC/i.test(type)) ? 'pc_rt' : undefined;
}

/** Returns null when the text is not a file of the reader script. */
export function parseTiaSnapshot(text: string): TiaSnapshot | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text.replace(/^\ufeff/, ''));
  } catch {
    return null;
  }
  if (!isRecord(raw) || raw.format !== TIA_SNAPSHOT_FORMAT || raw.version !== TIA_SNAPSHOT_VERSION) return null;
  return {
    project: str(raw.project),
    device: str(raw.device),
    model: findModel((Array.isArray(raw.types) ? raw.types : [raw.types]).map(str)),
    tagCount: amount(raw.tagCount),
    skipped: amount(raw.skipped),
    dataLogs: items(raw.dataLogs).map(readLog),
    alarmLogs: items(raw.alarmLogs).map(readLog),
    auditLogs: items(raw.auditLogs).map(readLog),
    tags: items(raw.tags).map((tag) => ({
      name: str(tag.name),
      type: str(tag.type),
      log: str(tag.log),
      mode: MODES[str(tag.mode)] ?? 'cyclic',
      cycleSec: parseCycle(tag.cycle) ?? undefined,
      factor: Math.max(1, amount(tag.factor)),
      raw: tag,
    })),
  };
}

function mediumOf(snapshot: TiaSnapshot, sizeGb: number, isPc: boolean): StorageMediumKey {
  if (isPc) return 'ssd_custom';
  const isUsb =
    snapshot.model?.startsWith('ubp_') ||
    [...snapshot.dataLogs, ...snapshot.alarmLogs].some((log) => log.device.startsWith('USB'));
  if (isUsb) return sizeGb === 16 ? 'usb_16g' : 'usb_custom';
  return sizeGb === 2 ? 'sd_2g' : sizeGb === 32 ? 'sd_32g_indoor' : 'sd_custom_x51';
}

const NO_LOG = 'no_log';

/** Logs and tags of the TIA project as a project of the calculator. */
export function snapshotToProject(
  snapshot: TiaSnapshot,
  input: TiaCheckInput,
  base: UnifiedConfig
): { tags: UnifiedTag[]; config: UnifiedConfig } {
  const logFields = (log: TiaLog) => ({
    name: log.name,
    enabled: true,
    retentionDays: log.hours > 0 ? Math.max(1, Math.round(log.hours / 24)) : undefined,
    segmentHours: log.segHours > 0 ? Math.max(1, Math.round(log.segHours)) : undefined,
    tiaMaxLogMb: log.maxMb || undefined,
  });
  const dataLogs = snapshot.dataLogs.map((log, index) => ({ id: `dl_tia_${index + 1}`, ...logFields(log) }));
  const logIds = new Map(dataLogs.map((log) => [log.name, log.id]));
  const deviceModel = snapshot.model ?? base.deviceModel;
  const isPc = deviceModel === 'pc_rt';
  const audit = snapshot.auditLogs[0];
  const first = dataLogs[0] ?? (snapshot.alarmLogs[0] && logFields(snapshot.alarmLogs[0]));

  const tags = sanitizeUnifiedTags(
    snapshot.tags
      // A tag without its log writes nothing; checkTiaProject reports it
      .filter((tag) => logIds.has(tag.log))
      .map(({ name, type, log, mode, cycleSec = 1, factor, raw }, index) => ({
        id: `ut_tia_${index + 1}`,
        name,
        mode,
        cycleSec: mode === 'cyclic' ? cycleSec : 1,
        cycleFactor: mode === 'cyclic' ? factor : 1,
        entriesPerSec:
          mode === 'cyclic'
            ? 1 / (cycleSec * factor)
            : mode === 'ondemand'
              ? DEFAULT_ONDEMAND_RATE
              : DEFAULT_ONCHANGE_RATE,
        count: 1,
        dataType: parseDataTypeString(type),
        dataLogId: logIds.get(log),
        smoothingMode: SMOOTHING[str(raw.smoothing)],
        smoothingDelta: raw.delta,
        maxTimeSec: raw.maxSec || undefined,
        minTimeSec: raw.minSec || undefined,
        limitScope: SCOPES[str(raw.scope)],
        highLimit: raw.high,
        lowLimit: raw.low,
        triggerMode: TRIGGERS[str(raw.trigger)],
        triggerTag: raw.triggerTag,
        triggerBit: raw.triggerBit,
        // TIA Portal gives every logging tag the mode "End"; it works only with a source tag
        compressionMode: raw.source ? AGGREGATION[str(raw.aggregation)] : undefined,
        sourceLog: raw.source,
        tia: type ? { 'HMI DataType': type } : undefined,
      }))
  );

  const config = sanitizeUnifiedConfig(
    {
      ...base,
      deviceModel,
      deviceType: isPc ? 'pc_rt' : 'ucp',
      storageBackend: isPc ? base.storageBackend : 'sqlite',
      tiaVersion: 'v18_or_newer',
      retentionDays: first?.retentionDays ?? base.retentionDays,
      segmentHours: first?.segmentHours ?? base.segmentHours,
      dataLogs: dataLogs.length > 0 ? dataLogs : [{ id: NO_LOG, name: 'Data_log', enabled: false }],
      alarmLogs: snapshot.alarmLogs.map((log, index) => ({
        id: `al_tia_${index + 1}`,
        entriesPerDay: input.alarmsPerDay,
        ...logFields(log),
      })),
      alarmTags: [],
      includeAlarms: true,
      includeAudit: snapshot.auditLogs.length > 0,
      auditTiaMaxLogMb: audit?.maxMb || undefined,
      storageMedium: mediumOf(snapshot, input.storageSizeGb, isPc),
      storageSizeGb: input.storageSizeGb,
      nandClass: undefined,
    },
    base
  );
  return { tags, config };
}

export interface TiaProjectCheck {
  tags: UnifiedTag[];
  config: UnifiedConfig;
  result: UnifiedResult;
  /** Worst case of the data logs by log id. */
  worst: Map<string, WorstCase>;
  issues: EngineIssue[];
  /** What the check had to assume. */
  assumptions: string[];
}

const WEEK_HOURS = 168;

/** Calculates the project and adds the findings only the settings of TIA Portal can show. */
export function checkTiaProject(
  snapshot: TiaSnapshot,
  input: TiaCheckInput,
  base: UnifiedConfig,
  lang: Language
): TiaProjectCheck {
  const { tags, config } = snapshotToProject(snapshot, input, base);
  const result = calculateUnified(tags, config, lang);
  const isRu = lang === 'ru';
  const num = (value: number) => Math.round(value).toLocaleString(isRu ? 'ru-RU' : 'en-US');
  const list = (names: string[]) =>
    names.slice(0, 5).join(', ') + (names.length > 5 ? (isRu ? ` и ещё ${num(names.length - 5)}` : ` and ${num(names.length - 5)} more`) : '');
  const issues: EngineIssue[] = [];
  const add = (severity: EngineIssue['severity'], ru: string, en: string) =>
    issues.push({ severity, message: isRu ? ru : en });

  const logs = [...snapshot.dataLogs, ...snapshot.alarmLogs];
  const logNames = new Set(snapshot.dataLogs.map((log) => log.name));

  const lost = snapshot.tags.filter((tag) => !logNames.has(tag.log)).map((tag) => tag.name);
  if (lost.length > 0) {
    add(
      'critical',
      `Теги архивации без журнала: ${list(lost)}. Они ничего не запишут, выберите им журнал.`,
      `Logging tags without a log: ${list(lost)}. They record nothing, select a log for them.`
    );
  }

  const noClass = snapshot.alarmLogs.filter((log) => log.classes.length === 0).map((log) => log.name);
  if (noClass.length > 0) {
    add(
      'critical',
      `Журналу тревог не назначен класс: ${list(noClass)}. TIA Portal не скомпилирует проект. Класс выбирают в HMI alarms > Alarm classes.`,
      `Alarm log without an alarm class: ${list(noClass)}. TIA Portal will not compile the project. Select the class in HMI alarms > Alarm classes.`
    );
  }

  const devices = [...new Set(logs.map((log) => log.device).filter(Boolean))];
  if (devices.some((device) => device === 'Off' || device === 'None')) {
    const off = logs.filter((log) => log.device === 'Off' || log.device === 'None').map((log) => log.name);
    add(
      'critical',
      `Журналу не выбран носитель: ${list(off)}. Проверьте Storage device в HMI > Logs.`,
      `No storage device for a log: ${list(off)}. Check the storage device in HMI > Logs.`
    );
  } else if (devices.length > 1) {
    add(
      'warning',
      `Журналы лежат на разных носителях: ${devices.join(', ')}. TIA Portal требует тот же носитель, что у основной базы. Расчёт сложил их на один.`,
      `The logs are on different media: ${devices.join(', ')}. TIA Portal requires the medium of the main database. The calculation adds them up on one.`
    );
  }

  const byName = new Map(result.logItems.map((item) => [`${item.category}:${item.name}`, item]));
  const checkSegments = (log: TiaLog, category: 'data' | 'alarm') => {
    const item = byName.get(`${category}:${log.name}`);
    if (!item || item.entriesPerDay === 0 || log.segMb === 0) return;
    if (log.segMb < item.rawSegmentMb) {
      add(
        'warning',
        `Журнал "${log.name}": сегмент ${num(log.segMb)} МБ заполнится раньше своего срока, за него нужно около ${num(item.sqliteSegmentMb)} МБ. Сегментов будет больше, чем задано.`,
        `Log "${log.name}": a ${num(log.segMb)} MB segment fills up before its period ends, which takes about ${num(item.sqliteSegmentMb)} MB. There will be more segments than planned.`
      );
    }
    if (log.maxMb > 0 && log.maxMb < 3 * Math.min(log.segMb, item.sqliteSegmentMb)) {
      add(
        'warning',
        `Журнал "${log.name}": в предел ${num(log.maxMb)} МБ помещается меньше трёх сегментов. Вместе со старым сегментом пропадёт большая часть истории.`,
        `Log "${log.name}": fewer than three segments fit into the ${num(log.maxMb)} MB limit. Most of the history is lost together with the oldest segment.`
      );
    }
  };
  snapshot.dataLogs.forEach((log) => checkSegments(log, 'data'));
  snapshot.alarmLogs.forEach((log) => checkSegments(log, 'alarm'));

  const worst = worstCaseLogs(tags, config);
  // The same project with weekly segments shows how much space short ones waste
  const weekly = <T extends { segmentHours?: number; retentionDays?: number }>(log: T): T =>
    (log.segmentHours ?? 0) < WEEK_HOURS && (log.retentionDays ?? 0) >= 21 ? { ...log, segmentHours: WEEK_HOURS } : log;
  const relaxed = calculateUnified(
    tags,
    { ...config, dataLogs: config.dataLogs?.map(weekly), alarmLogs: config.alarmLogs?.map(weekly) },
    lang
  );
  relaxed.logItems.forEach((item, index) => {
    const now = result.logItems[index];
    if (now.totalLogMb - item.totalLogMb < Math.max(100, now.totalLogMb * 0.3)) return;
    // Segments that look empty only because the rate was assumed are left alone
    if ((worst.get(now.id)?.sizeMb ?? 0) > now.totalLogMb) return;
    add(
      'warning',
      `Журнал "${now.name}": сегменты по ${num(now.segmentHours)} ч почти пустые. С сегментом 7 дней на тот же срок хватит ${num(item.totalLogMb)} МБ вместо ${num(now.totalLogMb)} МБ.`,
      `Log "${now.name}": its ${num(now.segmentHours)} h segments are almost empty. With 7-day segments the same retention takes ${num(item.totalLogMb)} MB instead of ${num(now.totalLogMb)} MB.`
    );
  });

  result.logItems.forEach((item) => {
    // The engine already warns when the limit is too small for the usual load
    if (item.tiaMaxLogMb === undefined || item.tiaMaxLogMb < item.totalLogMb) return;
    const line = describeWorstCase(
      worst.get(item.id),
      { neededMb: item.totalLogMb, limitMb: item.tiaMaxLogMb, retentionDays: item.retentionDays },
      lang
    );
    if (!line?.tooSmall) return;
    add(
      'warning',
      `Журнал "${item.name}": предел ${num(item.tiaMaxLogMb)} МБ мал для худшего случая. Подробности ниже, в строке журнала.`,
      `Log "${item.name}": the ${num(item.tiaMaxLogMb)} MB limit is too small for the worst case. See the line of the log below.`
    );
  });

  const usedLogs = new Set(snapshot.tags.map((tag) => tag.log));
  const empty = snapshot.dataLogs.filter((log) => !usedLogs.has(log.name)).map((log) => log.name);
  if (empty.length > 0) {
    add(
      'warning',
      `В журнал данных не пишет ни один тег: ${list(empty)}.`,
      `No tag writes to the data log: ${list(empty)}.`
    );
  }
  if (snapshot.skipped > 0) {
    add(
      'warning',
      `Скрипт не смог прочитать тегов: ${num(snapshot.skipped)}. В расчёте их нет.`,
      `Tags the script could not read: ${num(snapshot.skipped)}. They are missing in the calculation.`
    );
  }

  const assumptions: string[] = [];
  const assume = (ru: string, en: string) => assumptions.push(isRu ? ru : en);
  if (!snapshot.model) {
    assume(
      'Модель панели не определена. Взята модель из калькулятора, её можно сменить после переноса.',
      'The panel model was not recognised. The model of the calculator is used, you can change it after the transfer.'
    );
  }
  const onChange = snapshot.tags.filter((tag) => tag.mode === 'onchange').length;
  if (onChange > 0) {
    assume(
      `Тегов по изменению: ${num(onChange)}. Как часто они меняются, в проекте не записано, принято раз в минуту.`,
      `On-change tags: ${num(onChange)}. The project does not say how often they change, once a minute is assumed.`
    );
  }
  const onDemand = snapshot.tags.filter((tag) => tag.mode === 'ondemand').length;
  if (onDemand > 0) {
    assume(
      `Тегов по событию: ${num(onDemand)}, принята одна запись в 50 секунд.`,
      `On-demand tags: ${num(onDemand)}, one entry in 50 seconds is assumed.`
    );
  }
  const unknownCycle = snapshot.tags.filter((tag) => tag.mode === 'cyclic' && !tag.cycleSec).map((tag) => tag.name);
  if (unknownCycle.length > 0) {
    assume(
      `По названию цикла не понять его время, принята 1 секунда: ${list(unknownCycle)}.`,
      `The cycle name does not show its time, 1 second is assumed: ${list(unknownCycle)}.`
    );
  }
  const noPeriod = logs.filter((log) => log.hours === 0).map((log) => log.name);
  if (noPeriod.length > 0) {
    assume(
      `Срок хранения не задан, взят общий: ${list(noPeriod)}.`,
      `No retention is set, the common one is used: ${list(noPeriod)}.`
    );
  }
  if (snapshot.auditLogs.length > 0) {
    assume(
      `Для Audit Trail принято ${num(config.auditEntriesPerDay)} записей в сутки, срок и сегмент общие.`,
      `The Audit Trail is counted with ${num(config.auditEntriesPerDay)} entries a day and the common retention and segment.`
    );
  }

  return { tags, config, result, worst, issues: [...issues, ...result.issues], assumptions };
}
