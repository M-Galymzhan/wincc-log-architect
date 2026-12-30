import type { Language } from './types';
import { TIA_SNAPSHOT_FORMAT, TIA_SNAPSHOT_VERSION } from './tiaProjectFile';
import { psAttachHint, psConnect, psDevices, psEdition, psFile, psFinally, psLog, psText } from './tiaPowerShell';

export const READER_SCRIPT_NAME = 'WinCC_Read_Logs_TIA_V19.ps1';

/**
 * PowerShell script that reads the logs and logging tags of an open TIA Portal V19 project into a
 * JSON file. It only reads properties: nothing in it creates, assigns, compiles or saves.
 * Checked in TIA Portal V19 on MTP1000 Unified Comfort with 7 logs and 41 logging tags.
 */
export function generateReaderScript(lang: Language): string {
  const { t, c } = psText(lang);

  return psFile(`${c('WinCC Log Architect: чтение журналов WinCC Unified из проекта TIA Portal V19', 'WinCC Log Architect: reads the WinCC Unified logs of a TIA Portal V19 project')}
# https://wincc-log-architect.vercel.app
#
${c('Только читает открытый проект: ничего в нём не создаёт, не меняет и не сохраняет.', 'Only reads the open project: creates, changes and saves nothing in it.')}
${c('Результат записывает в файл JSON рядом со скриптом. В интернет ничего не отправляет.', 'Writes the result to a JSON file next to the script. Sends nothing to the internet.')}

$ErrorActionPreference = 'Stop'

${psLog}

${psDevices(t)}

function Get-Hours($period) { [double]$period.Days * 24 + [double]$period.Hours + [double]$period.Minutes / 60 + [double]$period.Seconds / 3600 }

function Read-Log($log) {
  [ordered]@{
    name = $log.Name
    hours = Get-Hours $log.Settings.LogTimePeriod
    maxMb = $log.Settings.LogMaxSize
    segHours = Get-Hours $log.Segment.SegmentTimePeriod
    segMb = $log.Segment.SegmentMaxSize
    device = "$($log.Settings.StorageDevice)"
  }
}

function ConvertTo-Number($value) {
  if ($null -eq $value) { return $null }
  $culture = [Globalization.CultureInfo]::InvariantCulture
  $number = 0.0
  if ([double]::TryParse([Convert]::ToString($value, $culture), [Globalization.NumberStyles]::Float, $culture, [ref]$number)) { $number } else { $null }
}

function Read-LoggingTag($tag, $name, $item) {
  $type = "$($tag.HmiDataType)"
  if (-not $type) { $type = "$($tag.DataType)" }
  $spec = [ordered]@{ name = $name; type = $type; log = $item.DataLog; mode = "$($item.LoggingMode)" }
  if ($spec.mode -eq 'Cyclic') { $spec.cycle = $item.Cycle; $spec.factor = $item.CycleFactor }
  if ($spec.mode -eq 'OnDemand') { $spec.trigger = "$($item.TriggerMode)"; $spec.triggerTag = $item.TriggerTag; $spec.triggerBit = $item.TriggerTagBitNumber }
  $smoothing = "$($item.SmoothingMode)"
  if ($smoothing -ne 'NoSmoothing') {
    $spec.smoothing = $smoothing
    $spec.delta = $item.SmoothingDeltaValue
    $spec.maxSec = $item.SmoothingMaxTime.TotalSeconds
    $spec.minSec = $item.SmoothingMinTime.TotalSeconds
  }
  $scope = "$($item.LimitScope)"
  if ($scope -ne 'NoLimitsUsed') { $spec.scope = $scope; $spec.high = ConvertTo-Number $item.HighLimit; $spec.low = ConvertTo-Number $item.LowLimit }
  ${c('У каждого тега архивации стоит режим End, агрегация есть только при заданном источнике', 'Every logging tag holds the mode End, there is aggregation only with a source')}
  if ($item.Source) { $spec.aggregation = "$($item.AggregationMode)"; $spec.source = $item.Source }
  $spec
}

$loggingTags = New-Object System.Collections.ArrayList
$known = @{}
$count = @{ Tags = 0; Skipped = 0 }
function Read-Tags($tags, $parent) {
  foreach ($tag in $tags) {
    $count.Tags++
    if ($count.Tags % 500 -eq 0) { Say (${t('  просмотрено тегов: {0}, с архивацией: {1}', '  tags checked: {0}, with logging: {1}')} -f $count.Tags, $loggingTags.Count) }
    $name = ''
    try {
      $name = $tag.Name
      if ($parent -and -not $name.StartsWith($parent)) { $name = '{0}.{1}' -f $parent, $name }
      foreach ($item in $tag.LoggingTags) {
        ${c('Элемент структуры может встретиться дважды: в общем списке и внутри структуры', 'A member of a structure can appear twice: in the main list and inside the structure')}
        $key = "$name|$($item.Name)"
        if ($known.ContainsKey($key)) { continue }
        $known[$key] = $true
        [void]$loggingTags.Add((Read-LoggingTag $tag $name $item))
      }
      if ("$($tag.TagType)" -ne 'Simple') { Read-Tags $tag.Members $name }
    } catch { $count.Skipped++; Warn ('{0}: {1}' -f $name, (Get-Reason $_)) }
  }
}

${c('Модель панели: артикул или название типа у устройства и его частей', 'Panel model: article number or type name of the device and its parts')}
function Get-DeviceTypes($hmi) {
  $device = $hmi.Parent
  while ($device -and $device -isnot [Siemens.Engineering.HW.Device]) { $device = $device.Parent }
  if (-not $device) { return }
  $parts = @($device) + @($device.DeviceItems)
  foreach ($part in $parts) {
    try { "$($part.TypeIdentifier)" } catch { }
    try { "$($part.GetAttribute('TypeName'))" } catch { }
  }
}

$tia = $null; $process = $null
try {
${psEdition(t)}

${psConnect(t)}

  Say (${t('Проект:      {0}', 'Project:     {0}')} -f $project.Path.FullName) 'White'
  Say (${t('Устройство:  {0}', 'Device:      {0}')} -f $target.Name) 'White'
  Say ${t('Читаю журналы и теги. На большом проекте это займёт несколько минут.', 'Reading logs and tags. This takes a few minutes for a large project.')}

  $types = @(Get-DeviceTypes $hmi | Where-Object { $_ } | Select-Object -Unique)
  $dataLogs = @(foreach ($log in $hmi.DataLogs) { Read-Log $log })
  $classes = @{}
  foreach ($class in $hmi.AlarmClasses) { if ($class.Log) { $classes[$class.Log] = @($classes[$class.Log] | Where-Object { $_ }) + $class.Name } }
  $alarmLogs = @(foreach ($log in $hmi.AlarmLogs) { $spec = Read-Log $log; $spec.classes = @($classes[$log.Name] | Where-Object { $_ }); $spec })
  $auditLogs = @()
  try { $auditLogs = @(foreach ($log in $hmi.AuditTrails) { Read-Log $log }) } catch { Warn ('Audit Trail: {0}' -f (Get-Reason $_)) }
  Read-Tags $hmi.Tags ''

  $result = [ordered]@{
    format = '${TIA_SNAPSHOT_FORMAT}'
    version = ${TIA_SNAPSHOT_VERSION}
    tia = 'V19'
    project = $project.Name
    device = $target.Name
    types = $types
    tagCount = $count.Tags
    skipped = $count.Skipped
    dataLogs = $dataLogs
    alarmLogs = $alarmLogs
    auditLogs = $auditLogs
    tags = $loggingTags.ToArray()
  }
  $json = $result | ConvertTo-Json -Depth 5 -Compress
  $file = 'WinCC_Logs_{0}.json' -f ($target.Name -replace '[^\\w.-]+', '_')
  $folder = $PSScriptRoot
  if (-not $folder) { $folder = [Environment]::GetFolderPath('Desktop') }
  $path = Join-Path $folder $file
  try { [IO.File]::WriteAllText($path, $json, (New-Object Text.UTF8Encoding($false))) }
  catch {
    $path = Join-Path ([Environment]::GetFolderPath('Desktop')) $file
    [IO.File]::WriteAllText($path, $json, (New-Object Text.UTF8Encoding($false)))
  }

  Say ''
  Say (${t('Готово: журналов данных {0}, журналов тревог {1}, тегов архивации {2} из {3} тегов.', 'Done: data logs {0}, alarm logs {1}, logging tags {2} of {3} tags.')} -f $dataLogs.Count, $alarmLogs.Count, $loggingTags.Count, $count.Tags) 'Green'
  if ($count.Skipped -gt 0) { Say (${t('Не прочитано тегов: {0}', 'Tags not read: {0}')} -f $count.Skipped) 'Yellow' }
  Say (${t('Файл: {0}', 'File: {0}')} -f $path) 'White'
  Say ${t('Загрузите его на сайте в окне «Проверить проект TIA». Проект TIA не изменён.', 'Open it on the website in the "Check a TIA project" window. The TIA project was not changed.')} 'White'
} catch {
  Say ''
  Say (${t('Ошибка: {0}', 'Error: {0}')} -f (Get-Reason $_)) 'Red'
  if ($tia) { Say ${t('Проект TIA не изменён.', 'The TIA project was not changed.')} 'White' }
${psAttachHint(t)}
${psFinally(t)}
`);
}
