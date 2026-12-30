import type { CalculatedLogItem, Language, TagDataType, UnifiedConfig, UnifiedTag } from './types';
import { resolveLogId } from './calculator/common';
import { makeUniqueName, sanitizeName, toExportTag } from './tiaExporter';
import { psAttachHint, psConnect, psDevices, psEdition, psFile, psFinally, psLog, psText } from './tiaPowerShell';
import { getHighLimit, getLowLimit, tiaLoggingCycle } from './tiaSchema';

/**
 * PowerShell script that creates the calculated logs and logging tags in an open TIA Portal V19
 * project through TIA Openness. TIA Portal cannot import them from Excel.
 *
 * Checked in TIA Portal V19 on MTP1000 Unified Comfort: creating logs, segments and logging tags,
 * alarm class assignment, attaching to an open project and rolling a transaction back.
 */

interface ScriptLog {
  name: string;
  days: number;
  segDays: number;
  segHours: number;
  /** 0: the log has no records in the calculation, the TIA defaults stay. */
  maxMb: number;
  segMb: number;
}

interface ScriptAlarmLog extends ScriptLog {
  classes: string[];
}

interface ScriptTag {
  name: string;
  type: string;
  log: string;
  mode: 'Cyclic' | 'OnChange' | 'OnDemand';
  cycle?: string;
  factor?: number;
  smoothing?: string;
  delta?: number;
  maxSec?: number;
  minSec?: number;
  scope?: string;
  high?: number;
  low?: number;
  trigger?: string;
  triggerTag?: string;
  triggerBit?: number;
}

export interface OpennessPlan {
  /** Card slot or USB port of the logs; empty when TIA Portal should keep its own choice. */
  medium: 'SD' | 'USB' | '';
  dataLogs: ScriptLog[];
  alarmLogs: ScriptAlarmLog[];
  tags: ScriptTag[];
  /** Settings the script leaves to the engineer. */
  notes: { roundedCycles: number; aggregation: number; tagLimits: number; auditTrail: boolean; plcTags: number; verifiedDevice: boolean };
}

const MODES = { cyclic: 'Cyclic', onchange: 'OnChange', ondemand: 'OnDemand' } as const;

const SMOOTHING: Record<string, string> = {
  value: 'Value',
  compare_values: 'CompareValues',
  relative_value: 'ValueRelative',
  swinging_door: 'SwingingDoor',
};

const LIMIT_SCOPES: Record<string, string> = {
  greater: 'Greater',
  less: 'Less',
  greater_or_equal: 'GreaterOrEqual',
  less_or_equal: 'LessOrEqual',
  within_limits: 'WithinLimits',
  within_or_equal: 'WithinOrEqualLimits',
  outside_limits: 'OutsideLimits',
  outside_or_equal: 'OutsideOrEqualLimits',
};

const TRIGGERS: Record<string, string> = {
  rising_edge: 'RisingEdge',
  falling_edge: 'FallingEdge',
  change: 'RisingAndFallingEdge',
};

/** TIA Portal has no class "Event": such messages belong to "Information". */
const ALARM_CLASSES = { Alarm: 'Alarm', Warning: 'Warning', Event: 'Information' } as const;

const HMI_TYPES: Record<TagDataType, string> = {
  Bool: 'Bool',
  Int: 'Int',
  DInt: 'DInt',
  Real: 'Real',
  LReal: 'LReal',
  String: 'WString',
};

function toScriptLog(item: CalculatedLogItem, used: Set<string>): ScriptLog {
  const name = /^[A-Za-z0-9_.-]+$/.test(item.name) ? item.name : sanitizeName(item.name);
  return {
    name: makeUniqueName(name, used),
    days: item.retentionDays,
    segDays: Math.floor(item.segmentHours / 24),
    segHours: item.segmentHours % 24,
    maxMb: Math.ceil(item.totalLogMb),
    segMb: Math.ceil(item.sqliteSegmentMb),
  };
}

export function buildOpennessPlan(
  tags: UnifiedTag[],
  config: UnifiedConfig,
  logItems: CalculatedLogItem[]
): OpennessPlan {
  const used = new Set<string>();
  const dataItems = logItems.filter((item) => item.category === 'data');
  const dataLogs = new Map(
    dataItems.filter((item) => item.enabled).map((item) => [item.id, toScriptLog(item, used)])
  );

  const alarmItems = logItems.filter((item) => item.category === 'alarm');
  const usedClasses = new Set<string>();
  const alarmLogs = alarmItems
    .filter((item) => item.enabled)
    .map((item): ScriptAlarmLog => {
      const wanted = (config.alarmTags || [])
        .filter((alarm) => resolveLogId(alarm.alarmLogId, alarmItems) === item.id)
        .map((alarm) => ALARM_CLASSES[alarm.alarmClass] ?? 'Alarm');
      // A class writes to one log only; the first log that needs it gets it
      const classes = [...new Set(wanted.length > 0 ? wanted : ['Alarm'])].filter((c) => !usedClasses.has(c));
      classes.forEach((c) => usedClasses.add(c));
      return { ...toScriptLog(item, used), classes };
    });

  const notes = {
    roundedCycles: 0,
    aggregation: 0,
    tagLimits: 0,
    auditTrail: Boolean(config.includeAudit),
    plcTags: 0,
    verifiedDevice: Boolean(config.deviceModel?.startsWith('ucp_')) && config.deviceType !== 'pc_rt',
  };
  const usedTags = new Set<string>();
  const scriptTags: ScriptTag[] = [];
  tags.forEach((source, index) => {
    const log = dataLogs.get(resolveLogId(source.dataLogId, dataItems) ?? '');
    if (!log || source.count < 1) return;
    const tag = toExportTag('unified', source, index, log.name, new Map());
    const { logging } = tag;
    const originalType = source.tia?.['HMI DataType'];

    const shared: Omit<ScriptTag, 'name'> = {
      type: typeof originalType === 'string' ? originalType : HMI_TYPES[tag.dataType],
      log: log.name,
      mode: MODES[tag.mode] ?? 'Cyclic',
    };
    if (tag.mode === 'cyclic') {
      const { cycle, factor, rounded } = tiaLoggingCycle(tag.cycleSec, tag.cycleFactor);
      Object.assign(shared, { cycle, factor });
      if (rounded) notes.roundedCycles += tag.count;
    }
    if (tag.mode === 'ondemand') {
      shared.trigger = TRIGGERS[logging.triggerMode ?? ''] ?? 'RisingEdge';
      shared.triggerTag = logging.triggerTag?.trim() || undefined;
      shared.triggerBit = logging.triggerBit;
    }
    const smoothing = SMOOTHING[logging.smoothingMode ?? ''];
    if (smoothing) {
      shared.smoothing = smoothing;
      if (logging.smoothingMode !== 'compare_values') shared.delta = logging.smoothingDelta;
      shared.maxSec = logging.maxTimeSec;
      shared.minSec = logging.minTimeSec;
    }
    const scope = LIMIT_SCOPES[logging.limitScope ?? ''];
    if (scope) {
      shared.scope = scope;
      shared.low = getLowLimit(logging);
      shared.high = getHighLimit(logging);
    }

    for (let i = 1; i <= tag.count; i++) {
      const name = makeUniqueName(tag.count > 1 ? `${tag.name}_${i}` : tag.name, usedTags);
      scriptTags.push({ name, ...shared });
    }
    if (logging.compressionMode && logging.compressionMode !== 'no_compression') notes.aggregation += tag.count;
    if (logging.useTagLimits && scope) notes.tagLimits += tag.count;
    if (tag.processTag) notes.plcTags += tag.count;
  });

  const medium = config.storageMedium.startsWith('sd_')
    ? 'SD'
    : config.storageMedium.startsWith('usb_')
      ? 'USB'
      : '';
  return {
    medium: config.deviceType === 'pc_rt' ? '' : medium,
    dataLogs: [...dataLogs.values()],
    alarmLogs,
    tags: scriptTags,
    notes,
  };
}

/** JSON in plain ASCII, one object per line. Its lines never start with a quote mark of PowerShell. */
function toAsciiJson(plan: OpennessPlan): string {
  const lines = (items: object[]) =>
    items.length > 0 ? `[\n${items.map((item) => `  ${JSON.stringify(item)}`).join(',\n')}\n ]` : '[]';
  return [
    '{',
    ` "medium": ${JSON.stringify(plan.medium)},`,
    ` "dataLogs": ${lines(plan.dataLogs)},`,
    ` "alarmLogs": ${lines(plan.alarmLogs)},`,
    ` "tags": ${lines(plan.tags)}`,
    '}',
  ]
    .join('\n')
    .replace(/[\u007f-\uffff]/g, (ch) => `\\u${ch.charCodeAt(0).toString(16).padStart(4, '0')}`);
}

export const OPENNESS_SCRIPT_NAME = 'WinCC_Logs_TIA_V19.ps1';

export function generateOpennessScript(plan: OpennessPlan, lang: Language): string {
  const { t, c } = psText(lang);

  const script = `${c('WinCC Log Architect: журналы и теги архивации для WinCC Unified, TIA Portal V19', 'WinCC Log Architect: logs and logging tags for WinCC Unified, TIA Portal V19')}
# https://wincc-log-architect.vercel.app
#
${c('Подключается к проекту, открытому в TIA Portal, и добавляет в него журналы и теги архивации.', 'Attaches to the project opened in TIA Portal and adds logs and logging tags to it.')}
${c('Существующие журналы, теги и теги архивации не меняет. Проект не сохраняет.', 'Existing logs, tags and logging tags are not changed. The project is not saved.')}
${c('При ошибке все изменения отменяются. Сначала проверьте на копии проекта.', 'On an error every change is rolled back. Try it on a copy of the project first.')}

$ErrorActionPreference = 'Stop'

${c('Данные расчёта. Это текст, он не выполняется.', 'Calculated data. This is text, it is never executed.')}
$json = @'
${toAsciiJson(plan)}
'@

${psLog}
${c('Настройка, без которой тег всё равно полезен. Отклонённая настройка пропускается при повторе.', 'A setting the tag can do without. A rejected one is left out on the next attempt.')}
$rejected = @{}
function Set-Option($title, [scriptblock]$action) {
  if ($rejected.ContainsKey($title)) { return }
  try { & $action } catch { $rejected[$title] = $true; Warn ('{0}: {1}' -f $title, (Get-Reason $_)) }
}

${psDevices(t)}

${c('Каждое значение в любой момент должно быть допустимым: сегмент не больше журнала.', 'Every intermediate state must be valid: a segment is never larger than its log.')}
function Set-LogLimits($log, $spec) {
  $period = $log.Settings.LogTimePeriod
  $segment = $log.Segment.SegmentTimePeriod
  if ($spec.segDays -eq 0) {
    $segment.Hours = [uint32]$spec.segHours; $segment.Days = [uint32]0
    $period.Days = [uint32]$spec.days
  } else {
    $period.Days = [uint32]$spec.days
    $segment.Days = [uint32]$spec.segDays; $segment.Hours = [uint32]$spec.segHours
  }
  if ($spec.maxMb -gt 0) {
    if ($spec.maxMb -ge $log.Segment.SegmentMaxSize) {
      $log.Settings.LogMaxSize = [uint32]$spec.maxMb; $log.Segment.SegmentMaxSize = [uint32]$spec.segMb
    } else {
      $log.Segment.SegmentMaxSize = [uint32]$spec.segMb; $log.Settings.LogMaxSize = [uint32]$spec.maxMb
    }
  }
}

function ConvertTo-Limit($value, $type) {
  if ($type -match 'Real') { [double]$value } else { [int]$value }
}

function Add-LoggingTag($hmi, $tag, $spec) {
  $number = 1
  while ($tag.LoggingTags.Find(('{0}_{1}' -f $spec.name, $number))) { $number++ }
  $item = $tag.LoggingTags.Create(('{0}_{1}' -f $spec.name, $number))
  $item.DataLog = $spec.log
  $item.LoggingMode = $spec.mode
  if ($spec.cycle) {
    Set-Option ('{0}, {1} x{2}' -f $spec.name, $spec.cycle, $spec.factor) { $item.Cycle = $spec.cycle; $item.CycleFactor = [uint32]$spec.factor }
  }
  if ($spec.smoothing) {
    Set-Option ('{0}, smoothing' -f $spec.name) {
      $item.SmoothingMode = $spec.smoothing
      if ($null -ne $spec.delta) { $item.SmoothingDeltaValue = [double]$spec.delta }
      if ($spec.maxSec) { $item.SmoothingMaxTime = [TimeSpan]::FromSeconds([double]$spec.maxSec) }
      if ($spec.minSec) { $item.SmoothingMinTime = [TimeSpan]::FromSeconds([double]$spec.minSec) }
    }
  }
  if ($spec.scope) {
    Set-Option ('{0}, limits' -f $spec.name) {
      $item.LimitScope = $spec.scope
      if ($null -ne $spec.high) { $item.HighLimit = ConvertTo-Limit $spec.high $spec.type }
      if ($null -ne $spec.low) { $item.LowLimit = ConvertTo-Limit $spec.low $spec.type }
    }
  }
  if ($spec.trigger) {
    if ($spec.triggerTag -and $hmi.Tags.Find($spec.triggerTag)) {
      Set-Option ('{0}, trigger' -f $spec.name) {
        $item.TriggerMode = $spec.trigger
        $item.TriggerTag = $spec.triggerTag
        if ($null -ne $spec.triggerBit) { $item.TriggerTagBitNumber = [uint32]$spec.triggerBit }
      }
    } else { Warn (${t('{0}: задайте тег триггера вручную', '{0}: set the trigger tag manually')} -f $spec.name) }
  }
}

$tia = $null; $process = $null
try {
${psEdition(t)}
  $plan = $json | ConvertFrom-Json

${psConnect(t)}

  Say ${t('Сравниваю расчёт с проектом...', 'Comparing the calculation with the project...')}
  $newDataLogs = @($plan.dataLogs | Where-Object { $_ -and -not $hmi.DataLogs.Find($_.name) })
  $newAlarmLogs = @($plan.alarmLogs | Where-Object { $_ -and -not $hmi.AlarmLogs.Find($_.name) })
  $newTags = 0; $keptLogging = 0
  $work = New-Object System.Collections.ArrayList
  foreach ($spec in $plan.tags) {
    $tag = $hmi.Tags.Find($spec.name)
    if (-not $tag) { $newTags++ }
    elseif (@($tag.LoggingTags | Where-Object { $_.DataLog -eq $spec.log }).Count -gt 0) { $keptLogging++; continue }
    [void]$work.Add($spec)
  }

  Say ''
  Say (${t('Проект:      {0}', 'Project:     {0}')} -f $project.Path.FullName) 'White'
  Say (${t('Устройство:  {0}', 'Device:      {0}')} -f $target.Name) 'White'
  Say (${t('Будет создано: журналов данных {0}, журналов тревог {1}, тегов архивации {2}', 'To be created: data logs {0}, alarm logs {1}, logging tags {2}')} -f $newDataLogs.Count, $newAlarmLogs.Count, $work.Count) 'White'
  if ($newTags -gt 0) { Say (${t('Тегов HMI нет в проекте: {0}. Они будут созданы как внутренние, без адреса ПЛК.', 'HMI tags missing in the project: {0}. They will be created as internal tags without a PLC address.')} -f $newTags) 'Yellow' }
  $kept = @($plan.dataLogs).Count + @($plan.alarmLogs).Count - $newDataLogs.Count - $newAlarmLogs.Count
  if ($kept + $keptLogging -gt 0) { Say (${t('Уже есть и не изменится: журналов {0}, тегов архивации {1}', 'Already there and kept as is: logs {0}, logging tags {1}')} -f $kept, $keptLogging) }
  if ($newDataLogs.Count + $newAlarmLogs.Count + $work.Count -eq 0) { Say ${t('Создавать нечего.', 'Nothing to create.')} 'Green'; return }

  Say ''
  if ((Read-Host ${t('Внести изменения? Введите Y или Д', 'Apply the changes? Type Y')}) -notmatch '^\\s*(y|yes|д|да)\\s*$') { Say ${t('Отменено, проект не изменён.', 'Cancelled, the project was not changed.')} 'Yellow'; return }

  ${c('После любой отклонённой настройки TIA Portal не даёт завершить операцию, поэтому она повторяется без таких настроек.', 'TIA Portal refuses to commit after any rejected setting, so the operation is repeated without them.')}
  $committed = $false
  while (-not $committed) {
    $rejectedBefore = $rejected.Count
    $access = $tia.ExclusiveAccess('WinCC Log Architect')
    try {
      $transaction = $access.Transaction($project, 'WinCC Log Architect')
      try {
        foreach ($spec in $newDataLogs) { Set-LogLimits $hmi.DataLogs.Create($spec.name) $spec }
        foreach ($spec in $newAlarmLogs) {
          Set-LogLimits $hmi.AlarmLogs.Create($spec.name) $spec
          $assigned = 0
          foreach ($name in $spec.classes) {
            $class = $hmi.AlarmClasses.Find($name)
            if ($class -and -not $class.Log) { $class.Log = $spec.name; $assigned++ }
          }
          if ($assigned -eq 0) { Warn (${t('Журналу тревог {0} не назначен класс. Выберите его в HMI alarms > Alarm classes.', 'Alarm log {0} has no alarm class. Select it in HMI alarms > Alarm classes.')} -f $spec.name) }
        }
        ${c('Сначала все теги: любой из них может быть триггером другого', 'All tags first: any of them may trigger another one')}
        foreach ($spec in $work) {
          if (-not $hmi.Tags.Find($spec.name)) { $tag = $hmi.Tags.Create($spec.name); $tag.DataType = $spec.type }
        }
        $done = 0
        foreach ($spec in $work) {
          if ($access.IsCancellationRequested) { throw ${t('Операция отменена в TIA Portal.', 'The operation was cancelled in TIA Portal.')} }
          try { Add-LoggingTag $hmi $hmi.Tags.Find($spec.name) $spec } catch { throw ('{0}: {1}' -f $spec.name, (Get-Reason $_)) }
          $done++
          if ($done % 50 -eq 0) { Say ('  {0} / {1}' -f $done, $work.Count) }
        }
        if ($transaction.CanCommit) { $transaction.CommitOnDispose(); $committed = $true }
      } finally { $transaction.Dispose() }
    } finally { $access.Dispose() }
    if (-not $committed) {
      if ($rejected.Count -eq $rejectedBefore) { throw ${t('TIA Portal не принял изменения.', 'TIA Portal did not accept the changes.')} }
      Say (${t('TIA Portal отклонил настроек: {0}. Повторяю без них.', 'TIA Portal rejected {0} settings. Repeating without them.')} -f ($rejected.Count - $rejectedBefore)) 'Yellow'
    }
  }

  ${c('Носитель принимается, только когда выбрана основная база. Журналы уже созданы.', 'The medium is accepted only when the main database is set. The logs already exist.')}
  $mainDatabase = $true
  $created = @($newDataLogs | ForEach-Object { $hmi.DataLogs.Find($_.name) }) + @($newAlarmLogs | ForEach-Object { $hmi.AlarmLogs.Find($_.name) })
  foreach ($log in $created) {
    try {
      $device = $log.Settings.StorageDevice
      if ($plan.medium -eq 'SD') { $device = 'SDX51' }
      if ($plan.medium -eq 'USB' -and "$device" -notlike 'USB*') { $device = 'USBX61' }
      $log.Settings.StorageDevice = $device
    } catch { if ($mainDatabase) { Warn ('{0}: {1}' -f $log.Name, (Get-Reason $_)) }; $mainDatabase = $false }
  }

  Say ''
  Say (${t('Готово: журналов {0}, тегов архивации {1}.', 'Done: logs {0}, logging tags {1}.')} -f $created.Count, $work.Count) 'Green'
  if (-not $mainDatabase) {
    Say ${t('Проверьте основную базу: Runtime settings > Storage system > Main database location for tag logging и for alarm logging. Носитель должен быть тем же, что у журналов.', 'Check the main database: Runtime settings > Storage system > Main database location for tag logging and for alarm logging. The medium must be the same as for the logs.')} 'Yellow'
  }
  Say ${t('Проект НЕ сохранён. Проверьте HMI > Logs, затем сохраните его или закройте без сохранения.', 'The project is NOT saved. Check HMI > Logs, then save it or close it without saving.')} 'White'
} catch {
  Say ''
  Say (${t('Ошибка: {0}', 'Error: {0}')} -f (Get-Reason $_)) 'Red'
  if ($tia) { Say ${t('Незавершённые изменения отменены.', 'Unfinished changes were rolled back.')} 'Red' }
${psAttachHint(t)}
${psFinally(t)}
`;
  return psFile(script);
}
