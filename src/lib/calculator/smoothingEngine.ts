import {
  MasterLoggingTag,
  UnifiedTag,
  ComfortTag,
  ProfessionalTag,
  Language,
  createId,
} from '../types';
import { safeFinite } from './common';
import {
  PRO_FAST_MAX_CYCLE_SEC,
  SmoothingParams,
  applySmoothing,
  comfortLoggingRate,
  effectiveCycleSec,
  isProFastTag,
  masterBaseRate,
  masterLoggingRate,
  unifiedBaseRate,
} from './loggingRates';
import { UNIFIED_MIN_LOGGING_CYCLE_SEC } from './siemensLimits';

const COMFORT_MIN_CYCLE_SEC = 1;

export interface PlatformCompatibility {
  supported: boolean;
  status: 'full' | 'partial' | 'unsupported';
  reasonsRu: string[];
  reasonsEn: string[];
  effectiveModeRu: string;
  effectiveModeEn: string;
}

/**
 * Share of records left after smoothing, limits and minimum / maximum time,
 * relative to a tag that is evaluated once per cycle.
 */
export function calculateSmoothingAndLimitsFactor(
  tag: SmoothingParams & {
    loggingMode: MasterLoggingTag['loggingMode'];
    cycleSec: number;
    cycleFactor?: number;
  }
): number {
  const base = 1 / effectiveCycleSec(tag.cycleSec, tag.cycleFactor);
  return Math.min(1, applySmoothing(base, tag) / base);
}

/** Effective write rate relative to raw cyclic logging of the same tag (0..1). */
export function calculateDataReductionFactor(tag: MasterLoggingTag): number {
  if (tag.loggingMode === 'ondemand') return Math.min(1, masterLoggingRate(tag));
  const cyclic = 1 / effectiveCycleSec(tag.cycleSec, tag.cycleFactor);
  return Math.min(1, masterLoggingRate(tag) / cyclic);
}

/** Records saved by smoothing and limits alone, percent. */
export function smoothingSavedPct(tag: MasterLoggingTag): number {
  const base = masterBaseRate(tag);
  if (base <= 0) return 0;
  return Math.max(0, Math.round((1 - masterLoggingRate(tag) / base) * 100));
}

/**
 * Validates cross-platform compatibility of a Master Logging Tag against
 * WinCC Unified, WinCC Comfort / Advanced, and WinCC Professional (V7/V8).
 */
export function checkTagCompatibility(
  tag: MasterLoggingTag,
  platform: 'unified' | 'comfort' | 'professional'
): PlatformCompatibility {
  const reasonsRu: string[] = [];
  const reasonsEn: string[] = [];
  const effectiveCycle = effectiveCycleSec(tag.cycleSec, tag.cycleFactor);

  if (platform === 'unified') {
    let hasWarn = false;
    if (tag.loggingMode === 'cyclic' && effectiveCycle < UNIFIED_MIN_LOGGING_CYCLE_SEC) {
      hasWarn = true;
      reasonsRu.push(`Цикл ${effectiveCycle} с ниже минимального цикла архивации WinCC Unified (500 мс).`);
      reasonsEn.push(`Cycle ${effectiveCycle}s is below the WinCC Unified minimum logging cycle (500 ms).`);
    }
    return {
      supported: true,
      status: hasWarn ? 'partial' : 'full',
      reasonsRu: hasWarn ? reasonsRu : ['Полная поддержка параметров WinCC Unified (V16-V21+, SQLite / MS SQL).'],
      reasonsEn: hasWarn ? reasonsEn : ['Full native support for WinCC Unified (V16-V21+, SQLite / MS SQL).'],
      effectiveModeRu: hasWarn ? 'Unified (проверьте цикл >= 0.5 с)' : 'Unified Native (MTP/PC)',
      effectiveModeEn: hasWarn ? 'Unified (check cycle >= 0.5s)' : 'Unified Native (MTP/PC)',
    };
  }

  if (platform === 'comfort') {
    let hasLimitations = false;

    if (tag.loggingMode === 'cyclic' && effectiveCycle < COMFORT_MIN_CYCLE_SEC) {
      hasLimitations = true;
      reasonsRu.push(`Цикл ${effectiveCycle} с ниже минимального цикла Comfort Panel (1 с).`);
      reasonsEn.push(`Cycle ${effectiveCycle}s is below the Comfort Panel minimum logging cycle (1 s).`);
    }

    if (tag.loggingMode === 'ondemand') {
      hasLimitations = true;
      reasonsRu.push('Режим On demand в Comfort настраивается через VBS-скрипт LogTag; при переносе будет преобразован в On change.');
      reasonsEn.push('On demand requires a LogTag VBS script in Comfort; will be converted to On change.');
    }

    if (tag.limitScope && tag.limitScope !== 'no_limits') {
      hasLimitations = true;
      reasonsRu.push(`Фильтрация по пределам (${tag.limitScope}) не поддерживается в Data Logs Comfort.`);
      reasonsEn.push(`Limit scope (${tag.limitScope}) is not supported in Comfort Data Logs.`);
    }

    if (tag.smoothingMode === 'swinging_door') {
      hasLimitations = true;
      reasonsRu.push('Алгоритм Swinging Door отсутствует в WinCC Comfort; будет использована запись без сглаживания или Deadband.');
      reasonsEn.push('Swinging Door is unavailable in WinCC Comfort; raw logging or basic deadband applies.');
    }

    if (tag.compressionMode && tag.compressionMode !== 'no_compression') {
      hasLimitations = true;
      reasonsRu.push(`Вторичное сжатие (${tag.compressionMode}) не поддерживается в Comfort RDB/CSV.`);
      reasonsEn.push(`Secondary compression (${tag.compressionMode}) is not supported in Comfort RDB/CSV.`);
    }

    return {
      supported: true,
      status: hasLimitations ? 'partial' : 'full',
      reasonsRu: hasLimitations ? reasonsRu : ['Полная совместимость с WinCC Comfort / Advanced (RDB/CSV).'],
      reasonsEn: hasLimitations ? reasonsEn : ['Fully compatible with WinCC Comfort / Advanced (RDB/CSV).'],
      effectiveModeRu: hasLimitations ? 'Comfort (с адаптацией)' : 'Comfort RDB/CSV',
      effectiveModeEn: hasLimitations ? 'Comfort (adapted)' : 'Comfort RDB/CSV',
    };
  }

  if (platform === 'professional') {
    const isFast = tag.loggingMode === 'cyclic' && effectiveCycle <= PRO_FAST_MAX_CYCLE_SEC;
    let hasLimitations = false;

    if (tag.loggingMode !== 'cyclic') {
      reasonsRu.push('Ациклический тег: назначение в TagLoggingSlow (таблицы SQL).');
      reasonsEn.push('Acyclic tag: routed to TagLoggingSlow (standard SQL tables).');
    } else if (isFast) {
      reasonsRu.push(`Цикл ${effectiveCycle} с <= 60 с: назначение в TagLoggingFast (бинарное сжатие ~16 Б).`);
      reasonsEn.push(`Cycle ${effectiveCycle}s <= 60s: routed to TagLoggingFast (binary compressed ~16 B).`);
    } else {
      reasonsRu.push(`Цикл ${effectiveCycle} с > 60 с: назначение в TagLoggingSlow (таблицы SQL).`);
      reasonsEn.push(`Cycle ${effectiveCycle}s > 60s: routed to TagLoggingSlow (standard SQL tables).`);
    }

    if (tag.smoothingMode === 'swinging_door') {
      reasonsRu.push('Swinging Door поддерживается через параметры гистерезиса/сглаживания Tag Logging.');
      reasonsEn.push('Swinging Door smoothing is supported in WinCC Professional Tag Logging.');
    }

    if (tag.loggingMode === 'ondemand') {
      hasLimitations = true;
      reasonsRu.push('В расчёте WinCC Professional режим On demand заменяется эквивалентным медленным циклом.');
      reasonsEn.push('In WinCC Professional sizing, On demand is approximated as an equivalent slow cycle.');
    }

    return {
      supported: true,
      status: hasLimitations ? 'partial' : 'full',
      reasonsRu,
      reasonsEn,
      effectiveModeRu: isFast ? 'Professional (TagLoggingFast)' : 'Professional (TagLoggingSlow)',
      effectiveModeEn: isFast ? 'Professional (TagLoggingFast)' : 'Professional (TagLoggingSlow)',
    };
  }

  return {
    supported: false,
    status: 'unsupported',
    reasonsRu: ['Неизвестная целевая платформа.'],
    reasonsEn: ['Unknown target platform.'],
    effectiveModeRu: 'Не поддерживается',
    effectiveModeEn: 'Unsupported',
  };
}

export interface AdaptMasterTagOptions {
  targetDataLogId?: string;
  dataLogs?: { id: string; name: string }[];
  lang?: Language;
}

function resolveDataLogId(
  targetLogName: string | undefined,
  options?: AdaptMasterTagOptions
): string {
  if (options?.targetDataLogId && options.targetDataLogId !== 'keep_config') {
    return options.targetDataLogId;
  }
  if (options?.dataLogs && options.dataLogs.length > 0) {
    const matched = options.dataLogs.find(
      (dl) =>
        dl.id === targetLogName ||
        dl.name.toLowerCase() === (targetLogName || '').toLowerCase()
    );
    return matched ? matched.id : options.dataLogs[0].id;
  }
  return targetLogName || 'default_data_log';
}

/**
 * Converts a MasterLoggingTag to a UnifiedTag for WinCC Unified runtime.
 * Preserves BOTH name and description and avoids double-reduction in unifiedEngine:
 * - For cyclic: cycleSec & cycleFactor hold the acquisition cycle; smoothing/limits apply once in unifiedEngine.
 * - For onchange: entriesPerSec holds the base on-change trigger rate BEFORE smoothing/limits.
 * - For ondemand: entriesPerSec holds the base trigger rate (0.02 Hz) BEFORE smoothing/limits.
 */
export function adaptMasterTagToUnified(
  tag: MasterLoggingTag,
  options?: AdaptMasterTagOptions
): UnifiedTag {
  const isCyclic = tag.loggingMode === 'cyclic';
  const isOnDemand = tag.loggingMode === 'ondemand';
  const isOnChange = tag.loggingMode === 'onchange';

  const cycleSec = Math.max(0.01, safeFinite(tag.cycleSec, 1));
  const cycleFactor = Math.max(1, safeFinite(tag.cycleFactor, 1));
  // On change / on demand: rate before smoothing, because the engine applies smoothing itself.
  const entriesPerSec = Number((isCyclic ? masterLoggingRate(tag) : masterBaseRate(tag)).toFixed(6));

  const resolvedDataLogId = resolveDataLogId(tag.targetLogName, options);

  return {
    id: tag.id || createId('ut'),
    name: tag.name || tag.description,
    processTag: tag.processTag || tag.name,
    description: tag.description || tag.name,
    mode: tag.loggingMode,
    cycleSec: isOnDemand ? 0 : cycleSec,
    cycleFactor: isOnDemand ? 1 : cycleFactor,
    entriesPerSec,
    count: Math.max(1, Math.floor(safeFinite(tag.count, 1))),
    dataType: tag.dataType || 'Real',
    dataLogId: resolvedDataLogId,
    triggerMode: isOnDemand
      ? tag.triggerMode && tag.triggerMode !== 'none'
        ? tag.triggerMode
        : 'rising_edge'
      : isOnChange
      ? tag.triggerMode || 'none'
      : 'none',
    triggerTag:
      isOnDemand || (isOnChange && tag.triggerMode && tag.triggerMode !== 'none')
        ? tag.triggerTag
        : undefined,
    triggerBit:
      isOnDemand || (isOnChange && tag.triggerMode && tag.triggerMode !== 'none')
        ? tag.triggerBit
        : undefined,
    limitScope: tag.limitScope || 'no_limits',
    highLimit: tag.highLimit,
    lowLimit: tag.lowLimit,
    useTagLimits: tag.useTagLimits,
    smoothingMode: tag.smoothingMode || 'no_smoothing',
    smoothingDelta: tag.smoothingDelta,
    maxTimeSec: tag.maxTimeSec,
    minTimeSec: tag.minTimeSec,
    compressionMode: isCyclic ? tag.compressionMode || 'no_compression' : 'no_compression',
    compressionDelaySec: isCyclic ? tag.compressionDelaySec : undefined,
    sourceLog: isCyclic ? tag.sourceLog : undefined,
    tia: tag.tia,
  };
}

/**
 * Converts a MasterLoggingTag to a ComfortTag with safe capability degradation and localized warnings.
 */
export function adaptMasterTagToComfort(
  tag: MasterLoggingTag,
  options?: AdaptMasterTagOptions
): { tag: ComfortTag; warnings: string[] } {
  const lang = options?.lang || 'ru';
  const warnings: string[] = [];
  let mode: 'cyclic' | 'onchange' = 'cyclic';

  if (tag.loggingMode === 'ondemand') {
    mode = 'onchange';
    warnings.push(
      lang === 'ru'
        ? `Тег "${tag.name}": режим On demand преобразован в On change (Comfort не поддерживает On demand в свойствах тега).`
        : `Tag "${tag.name}": On demand mode converted to On change (Comfort requires VBS LogTag scripts).`
    );
  } else if (tag.loggingMode === 'onchange') {
    mode = 'onchange';
  }

  if (tag.triggerMode && tag.triggerMode !== 'none') {
    warnings.push(
      lang === 'ru'
        ? `Тег "${tag.name}": триггеры опроса не поддерживаются в свойствах тега Comfort.`
        : `Tag "${tag.name}": acquisition triggers are not supported in Comfort tag properties.`
    );
  }

  if (tag.compressionMode && tag.compressionMode !== 'no_compression') {
    warnings.push(
      lang === 'ru'
        ? `Тег "${tag.name}": вторичное сжатие (${tag.compressionMode}) отключено (не поддерживается в Comfort RDB).`
        : `Tag "${tag.name}": secondary compression (${tag.compressionMode}) disabled (unsupported in Comfort RDB).`
    );
  }

  if (tag.smoothingMode === 'swinging_door') {
    warnings.push(
      lang === 'ru'
        ? `Тег "${tag.name}": сжатие Swinging Door отключено (отсутствует в Comfort RDB).`
        : `Tag "${tag.name}": Swinging Door compression disabled (unavailable in Comfort RDB).`
    );
  }

  if (tag.limitScope && tag.limitScope !== 'no_limits') {
    warnings.push(
      lang === 'ru'
        ? `Тег "${tag.name}": фильтрация по пределам (${tag.limitScope}) проигнорирована в Comfort.`
        : `Tag "${tag.name}": limit scope (${tag.limitScope}) ignored in Comfort.`
    );
  }

  const requestedCycle = effectiveCycleSec(tag.cycleSec, tag.cycleFactor);
  const effectiveCycle = Math.max(COMFORT_MIN_CYCLE_SEC, requestedCycle);
  if (mode === 'cyclic' && requestedCycle < COMFORT_MIN_CYCLE_SEC) {
    warnings.push(
      lang === 'ru'
        ? `Тег "${tag.name}": цикл поднят до минимального для Comfort Panel (1 с).`
        : `Tag "${tag.name}": cycle raised to Comfort Panel minimum (1 s).`
    );
  }

  const resolvedDataLogId = resolveDataLogId(tag.targetLogName, options);

  return {
    tag: {
      id: tag.id || createId('ct'),
      name: tag.name || tag.description,
      processTag: tag.processTag || tag.name,
      description: tag.description || tag.name,
      mode,
      cycleSec: effectiveCycle,
      entriesPerSec: mode === 'onchange' ? Number(masterBaseRate(tag).toFixed(6)) : undefined,
      count: Math.max(1, Math.floor(safeFinite(tag.count, 1))),
      dataType: tag.dataType || 'Real',
      dataLogId: resolvedDataLogId,
      tia: tag.tia,
    },
    warnings,
  };
}

/**
 * Converts a MasterLoggingTag to a ProfessionalTag with Fast (<= 60s) / Slow (> 60s) routing.
 */
export function adaptMasterTagToProfessional(
  tag: MasterLoggingTag,
  options?: { lang?: Language }
): { tag: ProfessionalTag; archiveType: 'fast' | 'slow'; warnings: string[] } {
  const lang = options?.lang || 'ru';
  const warnings: string[] = [];

  const rawCycle = effectiveCycleSec(tag.cycleSec, tag.cycleFactor);
  const rate = masterLoggingRate(tag);
  // Professional sizing knows only cycles, so the reduced rate becomes an equivalent cycle
  const effectiveCycle = rate > 0 ? Number((1 / rate).toFixed(2)) : rawCycle;
  const savedPct = smoothingSavedPct(tag);

  const archiveType: 'fast' | 'slow' =
    tag.loggingMode === 'cyclic' && rawCycle <= PRO_FAST_MAX_CYCLE_SEC ? 'fast' : 'slow';

  if (tag.loggingMode !== 'cyclic' || (tag.smoothingMode && tag.smoothingMode !== 'no_smoothing')) {
    warnings.push(
      lang === 'ru'
        ? `Тег "${tag.name}": частота записи учтена через эквивалентный цикл ${effectiveCycle} с (сглаживание -${savedPct}%).`
        : `Tag "${tag.name}": write rate reflected via an equivalent cycle of ${effectiveCycle}s (smoothing -${savedPct}%).`
    );
  }

  return {
    tag: {
      id: tag.id || createId('pt'),
      name: tag.name || tag.description,
      processTag: tag.processTag || tag.name,
      description: tag.description || tag.name,
      cycleSec: effectiveCycle,
      count: Math.max(1, Math.floor(safeFinite(tag.count, 1))),
      archiveType,
      dataType: tag.dataType || 'Real',
      tia: tag.tia,
    },
    archiveType,
    warnings,
  };
}

export function adaptUnifiedToMasterTag(
  ut: UnifiedTag,
  idx: number = 0,
  options?: { dataLogs?: { id: string; name: string }[] }
): MasterLoggingTag {
  let targetLogName = ut.dataLogId || 'Trend_Logs';
  if (options?.dataLogs) {
    const matched = options.dataLogs.find((dl) => dl.id === ut.dataLogId);
    if (matched) targetLogName = matched.name;
  }

  return {
    id: ut.id || `mt_pulled_${idx}`,
    name: ut.name || ut.description || `Tag_${idx + 1}`,
    processTag: ut.processTag || ut.name || ut.description || `ProcessTag_${idx + 1}`,
    description: ut.description || ut.name || '',
    dataType: ut.dataType || 'Real',
    loggingMode: ut.mode || 'cyclic',
    cycleSec: ut.cycleSec || 1,
    cycleFactor: ut.cycleFactor || 1,
    changeRatePerSec: ut.mode === 'cyclic' ? undefined : unifiedBaseRate(ut),
    count: Math.max(1, Math.floor(safeFinite(ut.count, 1))),
    targetLogName,
    triggerMode: ut.triggerMode || 'none',
    triggerTag: ut.triggerTag,
    triggerBit: ut.triggerBit,
    limitScope: ut.limitScope || 'no_limits',
    highLimit: ut.highLimit,
    lowLimit: ut.lowLimit,
    useTagLimits: ut.useTagLimits,
    smoothingMode: ut.smoothingMode || 'no_smoothing',
    smoothingDelta: ut.smoothingDelta,
    maxTimeSec: ut.maxTimeSec,
    minTimeSec: ut.minTimeSec,
    compressionMode: ut.compressionMode || 'no_compression',
    compressionDelaySec: ut.compressionDelaySec,
    sourceLog: ut.sourceLog,
    tia: ut.tia,
  };
}

export function adaptComfortToMasterTag(
  ct: ComfortTag,
  idx: number = 0,
  options?: { dataLogs?: { id: string; name: string }[] }
): MasterLoggingTag {
  let targetLogName = ct.dataLogId || 'Data_Log_1';
  if (options?.dataLogs) {
    const matched = options.dataLogs.find((dl) => dl.id === ct.dataLogId);
    if (matched) targetLogName = matched.name;
  }

  return {
    id: ct.id || `mt_pulled_c_${idx}`,
    name: ct.name || ct.description || `Tag_${idx + 1}`,
    processTag: ct.processTag || ct.name || ct.description || `ProcessTag_${idx + 1}`,
    description: ct.description || ct.name || '',
    dataType: ct.dataType || 'Real',
    loggingMode: ct.mode,
    cycleSec: ct.cycleSec || 1,
    cycleFactor: 1,
    changeRatePerSec: ct.mode === 'cyclic' ? undefined : comfortLoggingRate(ct),
    count: Math.max(1, Math.floor(safeFinite(ct.count, 1))),
    limitScope: 'no_limits',
    smoothingMode: 'no_smoothing',
    compressionMode: 'no_compression',
    targetLogName,
    tia: ct.tia,
  };
}

export function adaptProfessionalToMasterTag(pt: ProfessionalTag, idx: number = 0): MasterLoggingTag {
  return {
    id: pt.id || `mt_pulled_p_${idx}`,
    name: pt.name || pt.description || `Tag_${idx + 1}`,
    processTag: pt.processTag || pt.name || pt.description || `ProcessTag_${idx + 1}`,
    description: pt.description || pt.name || '',
    dataType: pt.dataType || 'Real',
    loggingMode: 'cyclic',
    cycleSec: pt.cycleSec || 1,
    cycleFactor: 1,
    count: Math.max(1, Math.floor(safeFinite(pt.count, 1))),
    limitScope: 'no_limits',
    smoothingMode: 'no_smoothing',
    compressionMode: 'no_compression',
    targetLogName: isProFastTag(pt) ? 'TagLoggingFast' : 'TagLoggingSlow',
    tia: pt.tia,
  };
}
