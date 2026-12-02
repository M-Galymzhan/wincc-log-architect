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
import { normalizeStorageMedium } from './calculator/mlfbCatalog';

export const CURRENT_SCHEMA_VERSION = 3;

export function createDefaultUnifiedTags(lang: Language): UnifiedTag[] {
  const isRu = lang === 'ru';
  return [
    {
      id: 'ut_1',
      name: 'Header_Pressure',
      description: isRu ? 'Давление в главном коллекторе (0.5 с)' : 'Main Header Pressures (0.5s)',
      mode: 'cyclic',
      cycleSec: 0.5,
      entriesPerSec: 2,
      count: 30,
      dataType: 'Real',
      dataLogId: 'default_data_log',
    },
    {
      id: 'ut_2',
      name: 'Bearing_Temps',
      description: isRu ? 'Температуры подшипников и обмоток (2 с)' : 'Bearing & Winding Temps (2s)',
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
      description: isRu ? 'Уровни в резервуарах (5 с)' : 'Tank Storage Levels (5s)',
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
      description: isRu ? 'Блокировки клапанов (по изменению)' : 'Safety Valve Interlocks (On Change)',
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
    retentionDays: 30,
    segmentHours: 24,
    perEntryBytes: 50,
    headroomPct: 30,
    dataLogs: [
      { id: 'default_data_log', name: 'Trend_Logs', retentionDays: 30, segmentHours: 24, enabled: true },
    ],
    alarmLogs: [
      { id: 'alarms_log', name: 'Alarms_log', entriesPerDay: 50, retentionDays: 30, segmentHours: 24, enabled: true },
      { id: 'events_log', name: 'Events_log', entriesPerDay: 100, retentionDays: 30, segmentHours: 24, enabled: true },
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
      description: isRu ? 'Давление по зонам (1 с)' : 'Zone Pressures (1s)',
      mode: 'cyclic',
      cycleSec: 1,
      count: 20,
      dataType: 'Real',
      dataLogId: 'default_data_log',
    },
    {
      id: 'ct_2',
      name: 'Pump_Status',
      description: isRu ? 'Состояние насосов (2 с)' : 'Pump Status (2s)',
      mode: 'cyclic',
      cycleSec: 2,
      count: 40,
      dataType: 'Int',
      dataLogId: 'default_data_log',
    },
    {
      id: 'ct_3',
      name: 'Flow_Counters',
      description: isRu ? 'Суммарные счетчики расхода (10 с)' : 'Total Flow Counters (10s)',
      mode: 'cyclic',
      cycleSec: 10,
      count: 30,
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
    retentionDays: 30,
    recordsPerLog: 50000,
    logMethod: 'segmented',
    storageMediumMb: 2048,
    storageMedium: 'sd_2g',
    storageSizeGb: 2,
    dataLogs: [
      { id: 'default_data_log', name: 'Data_Log_1', retentionDays: 30, recordsPerLog: 50000, enabled: true },
    ],
    alarmLogs: [
      { id: 'alarms_log', name: 'Alarms_log', entriesPerDay: 50, retentionDays: 30, recordsPerLog: 20000, enabled: true },
      { id: 'events_log', name: 'Events_log', entriesPerDay: 100, retentionDays: 30, recordsPerLog: 20000, enabled: true },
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
      description: isRu ? 'Вибрация и обороты турбины (0.5 с)' : 'Turbine Vibration & RPM (0.5s)',
      cycleSec: 0.5,
      count: 40,
      archiveType: 'fast',
      dataType: 'Real',
    },
    {
      id: 'pt_2',
      name: 'Boiler_Feed_Pressure',
      description: isRu ? 'Давление питательной воды котла (2 с)' : 'Boiler Feed Pressure (2s)',
      cycleSec: 2,
      count: 180,
      archiveType: 'fast',
      dataType: 'Real',
    },
    {
      id: 'pt_3',
      name: 'Environmental_Avg',
      description: isRu ? 'Усредненные экологические замеры (5 мин)' : 'Environmental Averages (5m)',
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
    segmentPeriod: 'month',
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

/**
 * Safely migrates raw localStorage or imported JSON payloads (v1/v2/v3, nested or flat)
 * into a complete ProjectState without crashing on missing or legacy fields.
 */
export function migrateProjectState(raw: unknown, lang: Language): { state: ProjectState; loaded: boolean } {
  const defaults = createDefaultProjectState(lang);
  if (!raw || typeof raw !== 'object') {
    return { state: defaults, loaded: false };
  }

  const parsed = raw as Record<string, unknown>;
  const unifiedNested = (parsed.unified as Record<string, unknown> | undefined) || undefined;
  const comfortNested = (parsed.comfort as Record<string, unknown> | undefined) || undefined;
  const proNested = (parsed.professional as Record<string, unknown> | undefined) || undefined;

  let loaded = false;

  const uTags = Array.isArray(unifiedNested?.tags)
    ? (unifiedNested.tags as UnifiedTag[])
    : Array.isArray(parsed.unifiedTags)
    ? (parsed.unifiedTags as UnifiedTag[])
    : null;
  if (uTags) loaded = true;

  const rawUConfig =
    (unifiedNested?.config && typeof unifiedNested.config === 'object'
      ? (unifiedNested.config as Partial<UnifiedConfig>)
      : parsed.unifiedConfig && typeof parsed.unifiedConfig === 'object'
      ? (parsed.unifiedConfig as Partial<UnifiedConfig>)
      : null);
  if (rawUConfig) loaded = true;

  const mergedUnifiedConfig: UnifiedConfig = {
    ...defaults.unifiedConfig,
    ...(rawUConfig || {}),
  };
  mergedUnifiedConfig.storageMedium = normalizeStorageMedium(mergedUnifiedConfig.storageMedium);
  if (!mergedUnifiedConfig.deviceModel) {
    mergedUnifiedConfig.deviceModel = mergedUnifiedConfig.deviceType === 'pc_rt' ? 'pc_rt' : 'ucp_mtp1200';
  }
  if (!mergedUnifiedConfig.storageBackend) {
    mergedUnifiedConfig.storageBackend = 'sqlite';
  }
  if (mergedUnifiedConfig.storageMedium === 'sd_32g_indoor' && rawUConfig?.storageMedium === 'sd_12g') {
    mergedUnifiedConfig.storageSizeGb = 32;
  }

  const cTags = Array.isArray(comfortNested?.tags)
    ? (comfortNested.tags as ComfortTag[])
    : Array.isArray(parsed.comfortTags)
    ? (parsed.comfortTags as ComfortTag[])
    : null;
  if (cTags) loaded = true;

  const rawCConfig =
    (comfortNested?.config && typeof comfortNested.config === 'object'
      ? (comfortNested.config as Partial<ComfortConfig>)
      : parsed.comfortConfig && typeof parsed.comfortConfig === 'object'
      ? (parsed.comfortConfig as Partial<ComfortConfig>)
      : null);
  if (rawCConfig) loaded = true;

  const mergedComfortConfig: ComfortConfig = {
    ...defaults.comfortConfig,
    ...(rawCConfig || {}),
  };
  if (mergedComfortConfig.storageMedium) {
    mergedComfortConfig.storageMedium = normalizeStorageMedium(mergedComfortConfig.storageMedium);
  }
  if (!mergedComfortConfig.deviceModel) {
    mergedComfortConfig.deviceModel =
      mergedComfortConfig.deviceType === 'rt_advanced' ? 'rt_advanced' : 'comfort_panel';
  }

  const pTags = Array.isArray(proNested?.tags)
    ? (proNested.tags as ProfessionalTag[])
    : Array.isArray(parsed.proTags)
    ? (parsed.proTags as ProfessionalTag[])
    : null;
  if (pTags) loaded = true;

  const rawPConfig =
    (proNested?.config && typeof proNested.config === 'object'
      ? (proNested.config as Partial<ProfessionalConfig>)
      : parsed.proConfig && typeof parsed.proConfig === 'object'
      ? (parsed.proConfig as Partial<ProfessionalConfig>)
      : null);
  if (rawPConfig) loaded = true;

  const mergedProConfig: ProfessionalConfig = {
    ...defaults.proConfig,
    ...(rawPConfig || {}),
  };

  const mTags = Array.isArray(parsed.masterTags) ? (parsed.masterTags as MasterLoggingTag[]) : null;
  if (mTags) loaded = true;

  return {
    loaded,
    state: {
      schemaVersion: CURRENT_SCHEMA_VERSION,
      unifiedTags: uTags ?? defaults.unifiedTags,
      unifiedConfig: mergedUnifiedConfig,
      comfortTags: cTags ?? defaults.comfortTags,
      comfortConfig: mergedComfortConfig,
      proTags: pTags ?? defaults.proTags,
      proConfig: mergedProConfig,
      masterTags: mTags ?? defaults.masterTags,
    },
  };
}
