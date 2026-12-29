import {
  Language,
  ProjectState,
  UnifiedConfig,
  UnifiedTag,
  ComfortConfig,
  ComfortTag,
  ProfessionalConfig,
  ProfessionalTag,
  MasterLoggingTag,
} from './types';
import { getComfortModelSpecs } from './calculator/comfortEngine';
import { UNIFIED_ENTRY_BYTES } from './calculator/siemensLimits';
import {
  isRecord,
  sanitizeComfortConfig,
  sanitizeComfortTags,
  sanitizeMasterTags,
  sanitizeProConfig,
  sanitizeProTags,
  sanitizeUnifiedConfig,
  sanitizeUnifiedTags,
} from './projectSchema';

/**
 * v4: entry size of Unified follows Siemens (80 B instead of 50 B), Comfort records are counted
 * per segment and limited together with all segments.
 */
export const CURRENT_SCHEMA_VERSION = 4;
const LEGACY_UNIFIED_ENTRY_BYTES = 50;

export function createDefaultUnifiedTags(lang: Language): UnifiedTag[] {
  const isRu = lang === 'ru';
  return [
    {
      id: 'ut_1',
      name: 'Header_Pressure',
      description: isRu ? 'Давление в главном коллекторе' : 'Main header pressures',
      mode: 'cyclic',
      cycleSec: 0.5,
      entriesPerSec: 2,
      count: 10,
      dataType: 'Real',
      dataLogId: 'default_data_log',
    },
    {
      id: 'ut_2',
      name: 'Bearing_Temps',
      description: isRu ? 'Температуры подшипников и обмоток' : 'Bearing and winding temperatures',
      mode: 'cyclic',
      cycleSec: 2,
      entriesPerSec: 0.5,
      count: 90,
      dataType: 'Real',
      dataLogId: 'default_data_log',
    },
    {
      id: 'ut_3',
      name: 'Tank_Levels',
      description: isRu ? 'Уровни в резервуарах' : 'Tank levels',
      mode: 'cyclic',
      cycleSec: 5,
      entriesPerSec: 0.2,
      count: 60,
      dataType: 'Real',
      dataLogId: 'default_data_log',
    },
    {
      id: 'ut_4',
      name: 'Safety_Interlocks',
      description: isRu ? 'Блокировки клапанов' : 'Safety valve interlocks',
      mode: 'onchange',
      cycleSec: 60,
      entriesPerSec: 0.0167,
      count: 120,
      dataType: 'Bool',
      dataLogId: 'default_data_log',
    },
  ];
}

export function createDefaultUnifiedConfig(): UnifiedConfig {
  return {
    deviceType: 'ucp',
    deviceModel: 'ucp_mtp1200',
    storageBackend: 'sqlite',
    sqlEdition: 'express',
    tiaVersion: 'v18_or_newer',
    retentionDays: 30,
    segmentHours: 24,
    perEntryBytes: UNIFIED_ENTRY_BYTES.value,
    headroomPct: 30,
    dataLogs: [
      { id: 'default_data_log', name: 'Trend_Logs', enabled: true },
    ],
    alarmLogs: [
      { id: 'alarms_log', name: 'Alarms_log', entriesPerDay: 50, enabled: true },
      { id: 'events_log', name: 'Events_log', entriesPerDay: 100, enabled: true },
    ],
    alarmTags: [
      { id: 'alm_1', name: 'M101_Trip_Overload', alarmClass: 'Alarm', triggerType: 'digital', eventsPerDay: 2, count: 4, alarmLogId: 'alarms_log' },
      { id: 'alm_2', name: 'Tank_Level_HighHigh', alarmClass: 'Alarm', triggerType: 'analog', eventsPerDay: 1, count: 2, alarmLogId: 'alarms_log' },
      { id: 'alm_3', name: 'Emergency_Stop_Pushed', alarmClass: 'Alarm', triggerType: 'digital', eventsPerDay: 0.5, count: 2, alarmLogId: 'alarms_log' },
      { id: 'alm_4', name: 'Operator_Setpoint_Change', alarmClass: 'Event', triggerType: 'digital', eventsPerDay: 20, count: 5, alarmLogId: 'events_log' },
      { id: 'alm_5', name: 'Pump_Start_Stop_Event', alarmClass: 'Event', triggerType: 'digital', eventsPerDay: 30, count: 4, alarmLogId: 'events_log' },
      { id: 'alm_6', name: 'System_Warning_Battery', alarmClass: 'Warning', triggerType: 'digital', eventsPerDay: 1, count: 1, alarmLogId: 'events_log' },
    ],
    includeAlarms: true,
    alarmsPerDay: 650,
    includeAudit: false,
    auditEntriesPerDay: 200,
    storageMedium: 'sd_32g_indoor',
    storageSizeGb: 32,
  };
}

export function createDefaultComfortTags(lang: Language): ComfortTag[] {
  const isRu = lang === 'ru';
  return [
    {
      id: 'ct_1',
      name: 'Zone_Pressures',
      description: isRu ? 'Давление по зонам' : 'Zone pressures',
      mode: 'cyclic',
      cycleSec: 300,
      count: 6,
      dataType: 'Real',
      dataLogId: 'default_data_log',
    },
    {
      id: 'ct_2',
      name: 'Pump_Status',
      description: isRu ? 'Состояние насосов' : 'Pump status',
      mode: 'onchange',
      cycleSec: 60,
      entriesPerSec: 0.0005,
      count: 8,
      dataType: 'Int',
      dataLogId: 'default_data_log',
    },
    {
      id: 'ct_3',
      name: 'Flow_Counters',
      description: isRu ? 'Счётчики расхода' : 'Flow counters',
      mode: 'cyclic',
      cycleSec: 900,
      count: 6,
      dataType: 'DInt',
      dataLogId: 'default_data_log',
    },
  ];
}

export function createDefaultComfortConfig(): ComfortConfig {
  return {
    deviceType: 'comfort_panel',
    deviceModel: 'comfort_panel',
    format: 'rdb',
    retentionDays: 7,
    recordsPerLog: 2000,
    logMethod: 'segmented',
    storageMediumMb: 2048,
    storageMedium: 'sd_2g',
    storageSizeGb: 2,
    dataLogs: [
      { id: 'default_data_log', name: 'Data_Log_1', recordsPerLog: 2000, enabled: true },
    ],
    alarmLogs: [
      { id: 'alarms_log', name: 'Alarms_log', entriesPerDay: 50, recordsPerLog: 1000, enabled: true },
      { id: 'events_log', name: 'Events_log', entriesPerDay: 100, recordsPerLog: 1000, enabled: true },
    ],
    includeAlarms: true,
    includeAudit: false,
    auditEntriesPerDay: 200,
    alarmTags: [
      { id: 'calm_1', name: 'M101_Trip_Overload', alarmClass: 'Alarm', triggerType: 'digital', eventsPerDay: 2, count: 4, alarmLogId: 'alarms_log' },
      { id: 'calm_2', name: 'Tank_Level_HighHigh', alarmClass: 'Alarm', triggerType: 'analog', eventsPerDay: 1, count: 2, alarmLogId: 'alarms_log' },
      { id: 'calm_3', name: 'Operator_Setpoint_Change', alarmClass: 'Event', triggerType: 'digital', eventsPerDay: 20, count: 5, alarmLogId: 'events_log' },
    ],
  };
}

export function createDefaultProTags(lang: Language): ProfessionalTag[] {
  const isRu = lang === 'ru';
  return [
    {
      id: 'pt_1',
      name: 'Turbine_Vibration_RPM',
      description: isRu ? 'Вибрация и обороты турбины' : 'Turbine vibration and RPM',
      cycleSec: 0.5,
      count: 40,
      archiveType: 'fast',
      dataType: 'Real',
    },
    {
      id: 'pt_2',
      name: 'Boiler_Feed_Pressure',
      description: isRu ? 'Давление питательной воды котла' : 'Boiler feed pressure',
      cycleSec: 2,
      count: 180,
      archiveType: 'fast',
      dataType: 'Real',
    },
    {
      id: 'pt_3',
      name: 'Environmental_Avg',
      description: isRu ? 'Усредненные экологические замеры' : 'Environmental averages',
      cycleSec: 300,
      count: 120,
      archiveType: 'slow',
      dataType: 'Real',
    },
  ];
}

export function createDefaultProConfig(): ProfessionalConfig {
  return {
    sqlEdition: 'express',
    retentionDays: 90,
    // A month of these tags would exceed the 2 GB Siemens recommends for one segment
    segmentPeriod: 'week',
    includeAlarmLogging: true,
    alarmsPerHour: 150,
    includeAudit: false,
    auditEntriesPerDay: 200,
    databaseHeadroomPct: 25,
    storageDiskType: 'nvme_ssd',
    diskCapacityGb: 512,
    archivePath: 'C:\\WinCC_Project',
    alarmTags: [
      { id: 'pro_alm_1', name: 'Turbine_Overheat_Trip', alarmClass: 'Alarm', triggerType: 'digital', eventsPerDay: 5, count: 4 },
      { id: 'pro_alm_2', name: 'Boiler_Pressure_HiHi', alarmClass: 'Alarm', triggerType: 'analog', eventsPerDay: 2, count: 2 },
      { id: 'pro_alm_3', name: 'Operator_Setpoint_Change', alarmClass: 'Event', triggerType: 'digital', eventsPerDay: 25, count: 5 },
      { id: 'pro_alm_4', name: 'Bearing_Temp_Warning', alarmClass: 'Warning', triggerType: 'analog', eventsPerDay: 10, count: 8 },
    ],
  };
}

export function createDefaultMasterTags(lang: Language): MasterLoggingTag[] {
  const isRu = lang === 'ru';
  return [
    {
      id: 'mt_1',
      name: 'BearingDE',
      processTag: 'PLC1_BearingDE_AI_DB.status.scaledValue',
      description: isRu ? 'Температура переднего подшипника' : 'Drive-End Bearing Temp',
      dataType: 'Real',
      loggingMode: 'cyclic',
      cycleSec: 1,
      cycleFactor: 1,
      limitScope: 'no_limits',
      smoothingMode: 'no_smoothing',
      compressionMode: 'no_compression',
      count: 1,
      targetLogName: 'Trend_Logs',
    },
    {
      id: 'mt_2',
      name: 'BearingNDE',
      processTag: 'PLC1_BearingNDE_AI_DB.status.scaledValue',
      description: isRu ? 'Температура заднего подшипника' : 'Non-Drive-End Bearing Temp',
      dataType: 'Real',
      loggingMode: 'cyclic',
      cycleSec: 1,
      cycleFactor: 1,
      limitScope: 'no_limits',
      smoothingMode: 'no_smoothing',
      compressionMode: 'no_compression',
      count: 1,
      targetLogName: 'Trend_Logs',
    },
    {
      id: 'mt_3',
      name: 'MotorCurrent',
      processTag: 'PLC1_Current_AI_DB.status.scaledValue',
      description: isRu ? 'Ток статора двигателя (0-500 А)' : 'Motor Stator Current (0-500 A)',
      dataType: 'Real',
      loggingMode: 'cyclic',
      cycleSec: 1,
      cycleFactor: 1,
      limitScope: 'no_limits',
      smoothingMode: 'value',
      smoothingDelta: 0.5,
      compressionMode: 'no_compression',
      count: 1,
      targetLogName: 'Trend_Logs',
    },
    {
      id: 'mt_4',
      name: 'MainBearing1',
      processTag: 'PLC1_MainBearing1_AI_DB.status.scaledValue',
      description: isRu ? 'Температура упорного подшипника' : 'Primary Thrust Bearing Temp',
      dataType: 'Real',
      loggingMode: 'cyclic',
      cycleSec: 1,
      cycleFactor: 1,
      limitScope: 'greater_or_equal',
      highLimit: 85,
      useTagLimits: true,
      smoothingMode: 'value',
      smoothingDelta: 0.5,
      compressionMode: 'no_compression',
      count: 1,
      targetLogName: 'Trend_Logs',
    },
    {
      id: 'mt_5',
      name: 'ChamberMoisture',
      processTag: 'PLC1_Climate_DB.status.moisture',
      description: isRu ? 'Относительная влажность камеры' : 'Chamber Relative Moisture',
      dataType: 'Real',
      loggingMode: 'onchange',
      cycleSec: 10,
      cycleFactor: 1,
      limitScope: 'no_limits',
      smoothingMode: 'value',
      smoothingDelta: 0.5,
      maxTimeSec: 600,
      minTimeSec: 2,
      compressionMode: 'no_compression',
      count: 1,
      targetLogName: 'Trend_Logs',
    },
    {
      id: 'mt_6',
      name: 'DischargePressure',
      processTag: 'PLC1_Pressure_AI_DB.status.scaledValue',
      description: isRu ? 'Давление нагнетательного коллектора' : 'Discharge Pipeline Pressure',
      dataType: 'Real',
      loggingMode: 'ondemand',
      triggerMode: 'rising_edge',
      triggerTag: 'selMode',
      triggerBit: 0,
      cycleSec: 0,
      cycleFactor: 1,
      limitScope: 'no_limits',
      smoothingMode: 'no_smoothing',
      compressionMode: 'no_compression',
      count: 1,
      targetLogName: 'Trend_Logs',
    },
    {
      id: 'mt_7',
      name: 'VolumeAirFlow',
      processTag: 'PLC1_VolumeAirFlow_AI_DB.status.scaledValue',
      description: isRu ? 'Расход вентиляционного воздуха (м3/ч)' : 'Ventilation Air Flow Rate (m3/h)',
      dataType: 'Real',
      loggingMode: 'cyclic',
      cycleSec: 1,
      cycleFactor: 1,
      limitScope: 'no_limits',
      smoothingMode: 'swinging_door',
      smoothingDelta: 2.0,
      maxTimeSec: 300,
      compressionMode: 'no_compression',
      count: 1,
      targetLogName: 'Trend_Logs',
    },
  ];
}

export function createDefaultProjectState(lang: Language): ProjectState {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    unifiedTags: createDefaultUnifiedTags(lang),
    unifiedConfig: createDefaultUnifiedConfig(),
    comfortTags: createDefaultComfortTags(lang),
    comfortConfig: createDefaultComfortConfig(),
    proTags: createDefaultProTags(lang),
    proConfig: createDefaultProConfig(),
    masterTags: createDefaultMasterTags(lang),
  };
}

function firstArray(...candidates: unknown[]): unknown[] | null {
  return (candidates.find((item) => Array.isArray(item)) as unknown[] | undefined) ?? null;
}

function firstRecord(...candidates: unknown[]): Record<string, unknown> | null {
  return candidates.find(isRecord) ?? null;
}

function upgradeUnifiedConfig(raw: Record<string, unknown>): Record<string, unknown> {
  const next = { ...raw };
  if (raw.perEntryBytes === LEGACY_UNIFIED_ENTRY_BYTES) next.perEntryBytes = UNIFIED_ENTRY_BYTES.value;
  if (raw.storageMedium === 'sd_12g') next.storageSizeGb = 32;
  return next;
}

/** Before v4 every segment could hold the whole device limit, which Siemens does not allow. */
function upgradeComfortConfig(config: ComfortConfig): ComfortConfig {
  const { defaultRecordsPerSegment } = getComfortModelSpecs(config.deviceModel, config.deviceType);
  const clamp = <T extends { recordsPerLog: number }>(item: T): T =>
    item.recordsPerLog > defaultRecordsPerSegment
      ? { ...item, recordsPerLog: defaultRecordsPerSegment }
      : item;
  return clamp({
    ...config,
    dataLogs: config.dataLogs?.map(clamp),
    alarmLogs: config.alarmLogs?.map(clamp),
  });
}

/**
 * Migrates raw localStorage or imported JSON payloads (v1-v4, nested or flat) into a complete
 * ProjectState. Everything is validated, so a damaged file cannot crash the page.
 */
export function migrateProjectState(
  raw: unknown,
  lang: Language
): { state: ProjectState; loaded: boolean } {
  const defaults = createDefaultProjectState(lang);
  if (!isRecord(raw)) return { state: defaults, loaded: false };

  const version = typeof raw.schemaVersion === 'number' ? raw.schemaVersion : 0;
  const isLegacy = version < 4;
  const unified = firstRecord(raw.unified);
  const comfort = firstRecord(raw.comfort);
  const professional = firstRecord(raw.professional);

  const uTags = firstArray(unified?.tags, raw.unifiedTags);
  const cTags = firstArray(comfort?.tags, raw.comfortTags);
  const pTags = firstArray(professional?.tags, raw.proTags);
  const mTags = firstArray(raw.masterTags);
  const uConfig = firstRecord(unified?.config, raw.unifiedConfig);
  const cConfig = firstRecord(comfort?.config, raw.comfortConfig);
  const pConfig = firstRecord(professional?.config, raw.proConfig);

  let comfortConfig = cConfig
    ? sanitizeComfortConfig(cConfig, defaults.comfortConfig)
    : defaults.comfortConfig;
  if (cConfig && isLegacy) comfortConfig = upgradeComfortConfig(comfortConfig);

  return {
    loaded: Boolean(uTags || cTags || pTags || mTags || uConfig || cConfig || pConfig),
    state: {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      unifiedTags: uTags ? sanitizeUnifiedTags(uTags) : defaults.unifiedTags,
      unifiedConfig: uConfig
        ? sanitizeUnifiedConfig(isLegacy ? upgradeUnifiedConfig(uConfig) : uConfig, defaults.unifiedConfig)
        : defaults.unifiedConfig,
      comfortTags: cTags ? sanitizeComfortTags(cTags) : defaults.comfortTags,
      comfortConfig,
      proTags: pTags ? sanitizeProTags(pTags) : defaults.proTags,
      proConfig: pConfig ? sanitizeProConfig(pConfig, defaults.proConfig) : defaults.proConfig,
      masterTags: mTags ? sanitizeMasterTags(mTags) : defaults.masterTags,
    },
  };
}

/**
 * The starter project is stored with descriptions in the language it was created in. Descriptions
 * the user has not touched follow the language of the page; everything else stays as it is.
 */
export function localizeStarterTexts(state: ProjectState, lang: Language): ProjectState {
  const own = createDefaultProjectState(lang);
  const other = createDefaultProjectState(lang === 'ru' ? 'en' : 'ru');
  const translate = <T extends { id: string; description: string }>(tags: T[], from: T[], to: T[]): T[] =>
    tags.map((tag) => {
      const index = from.findIndex((item) => item.id === tag.id && item.description === tag.description);
      return index < 0 ? tag : { ...tag, description: to[index].description };
    });
  return {
    ...state,
    unifiedTags: translate(state.unifiedTags, other.unifiedTags, own.unifiedTags),
    comfortTags: translate(state.comfortTags, other.comfortTags, own.comfortTags),
    proTags: translate(state.proTags, other.proTags, own.proTags),
    masterTags: translate(state.masterTags, other.masterTags, own.masterTags),
  };
}
