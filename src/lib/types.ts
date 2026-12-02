export type Language = 'ru' | 'en';
export type Theme = 'dark' | 'light';
export type ActiveTab = 'unified' | 'comfort' | 'professional' | 'master_tags';

export function createId(prefix: string = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 12)}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

// TIA PORTAL V14-V21+ & WINCC V7/V8 LOGGING TYPES
export type LoggingMode = 'cyclic' | 'onchange' | 'ondemand';

export type TriggerMode = 'none' | 'rising_edge' | 'falling_edge' | 'change';

export type LimitScope =
  | 'no_limits'
  | 'greater'
  | 'less'
  | 'greater_or_equal'
  | 'less_or_equal'
  | 'within_limits'
  | 'within_or_equal'
  | 'outside_limits'
  | 'outside_or_equal';

export type SmoothingMode =
  | 'no_smoothing'
  | 'compare_values'
  | 'value'
  | 'relative_value'
  | 'swinging_door';

export type CompressionMode =
  | 'no_compression'
  | 'minimum'
  | 'maximum'
  | 'min_with_timestamp'
  | 'max_with_timestamp'
  | 'sum'
  | 'average'
  | 'time_average_stepped'
  | 'end';

export type TagDataType = 'Real' | 'LReal' | 'DInt' | 'Int' | 'Bool' | 'String';

export interface MasterLoggingTag {
  id: string;
  name: string;
  processTag: string;
  description: string;
  dataType: TagDataType;
  loggingMode: LoggingMode;
  triggerMode?: TriggerMode;
  triggerTag?: string;
  triggerBit?: number;
  cycleSec: number;
  cycleFactor?: number;
  limitScope?: LimitScope;
  highLimit?: number;
  lowLimit?: number;
  useTagLimits?: boolean;
  smoothingMode?: SmoothingMode;
  smoothingDelta?: number;
  maxTimeSec?: number;
  minTimeSec?: number;
  compressionMode?: CompressionMode;
  compressionDelaySec?: number;
  sourceLog?: string;
  count: number;
  targetLogName?: string;
}

// WINCC UNIFIED
export type UnifiedDeviceType = 'ucp' | 'pc_rt';
export type UnifiedDeviceModel =
  | 'ubp_mtp400'
  | 'ubp_mtp700'
  | 'ubp_mtp1000'
  | 'ubp_mtp1200'
  | 'ucp_mtp700'
  | 'ucp_mtp1000'
  | 'ucp_mtp1200'
  | 'ucp_mtp1500'
  | 'ucp_mtp1900'
  | 'ucp_mtp2200'
  | 'pc_rt';

export type UnifiedStorageBackend = 'sqlite' | 'mssql';

export type StorageMediumKey =
  | 'sd_2g'
  | 'sd_32g_indoor'
  | 'sd_32g_outdoor'
  | 'sd_custom_x51'
  | 'usb_16g'
  | 'usb_custom'
  | 'ssd_custom'
  // Legacy keys preserved for seamless migration & backward compatibility
  | 'sd_512m'
  | 'sd_4g'
  | 'sd_12g'
  | 'sd_32g'
  | 'sd_custom'
  | 'sd_custom_x52'
  | 'usb_128g';

export interface UnifiedTag {
  id: string;
  name?: string;
  processTag?: string;
  description: string;
  mode: LoggingMode;
  cycleSec: number;
  cycleFactor?: number;
  entriesPerSec: number;
  count: number;
  dataType: TagDataType;
  dataLogId?: string;
  triggerMode?: TriggerMode;
  triggerTag?: string;
  triggerBit?: number;
  limitScope?: LimitScope;
  highLimit?: number;
  lowLimit?: number;
  useTagLimits?: boolean;
  smoothingMode?: SmoothingMode;
  smoothingDelta?: number;
  maxTimeSec?: number;
  minTimeSec?: number;
  compressionMode?: CompressionMode;
  compressionDelaySec?: number;
  sourceLog?: string;
}

export interface UnifiedDataLogConfig {
  id: string;
  name: string;
  retentionDays?: number;
  segmentHours?: number;
  enabled: boolean;
}

export interface UnifiedAlarmTag {
  id: string;
  name: string;
  alarmClass: 'Alarm' | 'Warning' | 'Event';
  triggerType: 'digital' | 'analog';
  eventsPerDay: number;
  count: number;
  alarmLogId?: string;
}

export interface UnifiedAlarmLogConfig {
  id: string;
  name: string;
  entriesPerDay: number;
  retentionDays?: number;
  segmentHours?: number;
  enabled: boolean;
}

export interface CalculatedLogItem {
  id: string;
  name: string;
  category: 'data' | 'alarm' | 'audit';
  categoryNameRu: string;
  categoryNameEn: string;
  tagCount?: number;
  entriesPerDay: number;
  retentionDays: number;
  segmentHours: number;
  totalSegments: number;
  rawSegmentMb: number;
  sqliteSegmentMb: number;
  totalLogMb: number;
  totalLogGb: number;
  storageOccupancyPct: number;
  enabled: boolean;
  dailyRawBytes?: number;
  segmentMdfGb?: number;
  expressSegmentExceeded?: boolean;
}

export type NandClass = 'slc' | 'pslc' | 'mlc' | 'tlc' | 'qlc';

export interface UnifiedConfig {
  deviceType: UnifiedDeviceType;
  deviceModel?: UnifiedDeviceModel;
  storageBackend?: UnifiedStorageBackend;
  sqlEdition?: SqlServerEdition;
  retentionDays: number;
  segmentHours: number;
  perEntryBytes: number;
  headroomPct: number;
  dataLogs?: UnifiedDataLogConfig[];
  alarmLogs?: UnifiedAlarmLogConfig[];
  alarmTags?: UnifiedAlarmTag[];
  includeAlarms: boolean;
  alarmsPerDay: number;
  includeAudit: boolean;
  auditEntriesPerDay: number;
  storageMedium: StorageMediumKey;
  storageSizeGb: number;
  nandClass?: NandClass;
}

export interface NetworkMetrics {
  bandwidthKbps: number;
  bandwidthMbps: number;
  fastEthernetSaturationPct: number;
  dailyTrafficMb: number;
  monthlyTrafficGb: number;
  telegramsPerSec: number;
  networkStatus: 'safe' | 'warning' | 'critical';
  recommendationRu: string;
  recommendationEn: string;
}

export interface Isa18AlarmAssessment {
  totalAlarmsPerDay: number;
  alarmsPerHour: number;
  status: 'acceptable' | 'manageable' | 'demanding' | 'overload';
  labelRu: string;
  labelEn: string;
  descRu: string;
  descEn: string;
}

export interface UnifiedResult {
  totalTags: number;
  totalEntriesPerSec: number;
  entriesPerDay: number;
  rawSegmentMb: number;
  sqliteSegmentMb: number;
  totalSegments: number;
  totalLogMb: number;
  totalLogGb: number;
  trafficStatus: 'safe' | 'warning' | 'critical';
  rule3SegmentsValid: boolean;
  storageOccupancyPct: number;
  estimatedFlashLifeYears: number;
  flashLifeApplicable: boolean;
  flashLifeReason?: 'overflow' | 'pc_rt' | 'zero_writes' | 'ok';
  dailyWrittenGb: number;
  totalCardTbwTb: number;
  peCyclesUsed: number;
  ratedPeCycles: number;
  estimatedWearPct10Y: number;
  storageBackend: UnifiedStorageBackend;
  deviceModel: UnifiedDeviceModel;
  maxAllowedLoggingTags: number;
  maxAllowedLogs: number;
  sqlLdfGb: number;
  sqlExpressLimitExceeded: boolean;
  network: NetworkMetrics;
  warnings: string[];
  logItems: CalculatedLogItem[];
  totalStorageUsedMb: number;
  totalStorageUsedGb: number;
  isa18AlarmAssessment?: Isa18AlarmAssessment;
}

// WINCC COMFORT / ADVANCED
export type ComfortDeviceType = 'comfort_panel' | 'rt_advanced';
export type ComfortDeviceModel = 'ktp400_comfort' | 'comfort_panel' | 'rt_advanced';
export type ComfortLogFormat = 'rdb' | 'csv';

export interface ComfortDataLogConfig {
  id: string;
  name: string;
  recordsPerLog: number;
  logMethod?: 'circular' | 'segmented';
  format?: ComfortLogFormat;
  retentionDays?: number;
  enabled: boolean;
}

export interface ComfortAlarmLogConfig {
  id: string;
  name: string;
  entriesPerDay: number;
  recordsPerLog: number;
  logMethod?: 'circular' | 'segmented';
  format?: ComfortLogFormat;
  retentionDays?: number;
  enabled: boolean;
}

export interface ComfortAlarmTag {
  id: string;
  name: string;
  alarmLogId?: string;
  alarmClass?: 'Alarm' | 'Warning' | 'Event';
  triggerType?: 'digital' | 'analog';
  eventsPerDay: number;
  count?: number;
}

export interface CalculatedComfortLogItem {
  id: string;
  name: string;
  category: 'data' | 'alarm' | 'audit';
  categoryNameRu: string;
  categoryNameEn: string;
  format: ComfortLogFormat;
  logMethod: 'circular' | 'segmented';
  entriesPerDay: number;
  retentionDays: number;
  actualRetentionDays: number;
  recordsPerLog: number;
  rawRecordsPerLog: number;
  maxRecordsLimit: number;
  exceededRecordsLimit: boolean;
  recommendedLogFiles: number;
  fileSizeMb: number;
  totalLogMb: number;
  totalLogGb: number;
  storageOccupancyPct: number;
  path: string;
  enabled: boolean;
}

export interface ComfortTag {
  id: string;
  name?: string;
  processTag?: string;
  description: string;
  mode: 'cyclic' | 'onchange';
  cycleSec: number;
  count: number;
  dataType?: TagDataType;
  dataLogId?: string;
}

export interface ComfortConfig {
  deviceType: ComfortDeviceType;
  deviceModel?: ComfortDeviceModel;
  format: ComfortLogFormat;
  retentionDays: number;
  recordsPerLog: number;
  logMethod: 'circular' | 'segmented';
  storageMediumMb: number;
  dataLogs?: ComfortDataLogConfig[];
  alarmLogs?: ComfortAlarmLogConfig[];
  alarmTags?: ComfortAlarmTag[];
  includeAlarms?: boolean;
  alarmsPerDay?: number;
  includeAudit?: boolean;
  auditEntriesPerDay?: number;
  storageMedium?: StorageMediumKey;
  storageSizeGb?: number;
  nandClass?: NandClass;
}

export interface ComfortResult {
  totalTags: number;
  entriesPerSec: number;
  recordsPerDay: number;
  totalRecordsForPeriod: number;
  recommendedLogFiles: number;
  fileSizeMb: number;
  totalArchiveSizeMb: number;
  totalArchiveSizeGb: number;
  storageOccupancyPct: number;
  trafficStatus: 'safe' | 'warning' | 'critical';
  network: NetworkMetrics;
  warnings: string[];
  logItems: CalculatedComfortLogItem[];
  totalStorageUsedMb: number;
  totalStorageUsedGb: number;
  dailyWrittenGb: number;
  estimatedFlashLifeYears: number;
  flashLifeApplicable: boolean;
  flashLifeReason?: 'overflow' | 'pc_rt' | 'zero_writes' | 'ok';
  totalCardTbwTb: number;
  peCyclesUsed: number;
  ratedPeCycles: number;
  estimatedWearPct10Y: number;
  deviceModel: ComfortDeviceModel;
  modelMaxRecordsPerLog: number;
  totalSegmentsAcrossAllLogs: number;
  maxAllowedTotalSegments: number;
  isa18AlarmAssessment?: Isa18AlarmAssessment;
}

// WINCC PROFESSIONAL & WINCC V7/V8
export type SqlServerEdition = 'express' | 'standard_enterprise';

export interface ProfessionalTag {
  id: string;
  name?: string;
  processTag?: string;
  description: string;
  cycleSec: number;
  count: number;
  archiveType: 'fast' | 'slow';
  dataType?: TagDataType;
}

export interface ProfessionalAlarmTag {
  id: string;
  name: string;
  alarmClass?: 'Alarm' | 'Warning' | 'Event';
  triggerType?: 'digital' | 'analog';
  eventsPerDay: number;
  count?: number;
  alarmLogId?: string;
}

export interface CalculatedSqlArchiveItem {
  id: string;
  name: string;
  archiveType: 'fast' | 'slow' | 'alarm' | 'audit';
  nameRu: string;
  nameEn: string;
  segmentPeriod: 'day' | 'week' | 'month';
  segmentCount: number;
  segmentMdfGb: number;
  segmentMdfMb: number;
  segmentLdfGb: number;
  expressSegmentExceeded: boolean;
  retentionDays: number;
  sizeGb: number;
  sizeMb: number;
  path: string;
  descriptionRu: string;
  descriptionEn: string;
}

export interface ProfessionalConfig {
  sqlEdition: SqlServerEdition;
  retentionDays: number;
  segmentPeriod: 'day' | 'week' | 'month';
  includeAlarmLogging: boolean;
  alarmsPerHour: number;
  includeAudit?: boolean;
  auditEntriesPerDay?: number;
  databaseHeadroomPct: number;
  storageDiskType?: 'sata_ssd' | 'nvme_ssd' | 'hdd_raid1' | 'custom';
  diskCapacityGb?: number;
  alarmTags?: ProfessionalAlarmTag[];
  archivePath?: string;
}

export interface ProfessionalResult {
  fastTagsCount: number;
  slowTagsCount: number;
  fastEntriesPerDay: number;
  slowEntriesPerDay: number;
  alarmEntriesPerDay: number;
  auditEntriesPerDay: number;
  totalEntriesPerDay: number;
  totalRatePerSec: number;
  fastDatabaseSizeGb: number;
  slowDatabaseSizeGb: number;
  alarmDatabaseSizeGb: number;
  auditDatabaseSizeGb: number;
  totalMdfSizeGb: number;
  estimatedLdfSizeGb: number;
  totalStorageGb: number;
  storageOccupancyPct: number;
  requiredIops: number;
  trafficStatus: 'safe' | 'warning' | 'critical';
  expressLimitExceeded: boolean;
  maxSegmentMdfGb: number;
  totalAttachedSegments: number;
  segmentLimitExceeded: boolean;
  archiveItems: CalculatedSqlArchiveItem[];
  network: NetworkMetrics;
  warnings: string[];
  isa18AlarmAssessment?: Isa18AlarmAssessment;
}

export interface ProjectState {
  schemaVersion: number;
  unifiedTags: UnifiedTag[];
  unifiedConfig: UnifiedConfig;
  comfortTags: ComfortTag[];
  comfortConfig: ComfortConfig;
  proTags: ProfessionalTag[];
  proConfig: ProfessionalConfig;
  masterTags: MasterLoggingTag[];
}

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info' | 'warning';
  message: string;
  undoAction?: () => void;
}
