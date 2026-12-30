import type { Language } from './types';

/**
 * Parts shared by the PowerShell scripts for TIA Portal V19. All of them ran in TIA Portal V19
 * on MTP1000 Unified Comfort: finding the open project, attaching to it and choosing the device.
 */

type Text = (ru: string, en: string) => string;

export function psText(lang: Language): { t: Text; c: Text } {
  return {
    // PowerShell closes a single-quoted string at typographic quotes too
    t: (ru, en) => `'${(lang === 'ru' ? ru : en).replace(/['\u2018-\u201b]/g, "''")}'`,
    c: (ru, en) => `# ${lang === 'ru' ? ru : en}`,
  };
}

export const psLog = `$warnings = New-Object System.Collections.ArrayList
function Say($text, $color = 'Gray') { Write-Host $text -ForegroundColor $color }
function Warn($text) { if (-not $warnings.Contains($text)) { [void]$warnings.Add($text) } }
function Get-Reason($err) { $err.Exception.GetBaseException().Message -replace '\\s+', ' ' }`;

export const psDevices = (t: Text) => `function Select-One($items, $title, [scriptblock]$label) {
  $items = @($items)
  if ($items.Count -eq 1) { return $items[0] }
  Say $title 'Cyan'
  for ($i = 0; $i -lt $items.Count; $i++) { Say ('  {0}. {1}' -f ($i + 1), (& $label $items[$i])) }
  $number = 0
  while (-not ([int]::TryParse((Read-Host ${t('Номер', 'Number')}), [ref]$number) -and $number -ge 1 -and $number -le $items.Count)) { }
  $items[$number - 1]
}

function Get-Devices($owner) {
  foreach ($device in $owner.Devices) { $device }
  foreach ($group in $owner.Groups) { Get-Devices $group }
}

function Get-UnifiedTargets($project) {
  $getService = [Siemens.Engineering.IEngineeringServiceProvider].GetMethod('GetService').MakeGenericMethod([Siemens.Engineering.HW.Features.SoftwareContainer])
  $devices = @(foreach ($d in $project.Devices) { $d })
  foreach ($group in $project.DeviceGroups) { $devices += @(Get-Devices $group) }
  if ($project.UngroupedDevicesGroup) { foreach ($d in $project.UngroupedDevicesGroup.Devices) { $devices += $d } }
  $seen = @{}
  foreach ($device in $devices) {
    $stack = New-Object System.Collections.Stack
    foreach ($item in $device.DeviceItems) { $stack.Push($item) }
    while ($stack.Count -gt 0) {
      $item = $stack.Pop()
      $container = $getService.Invoke($item, $null)
      if ($container -and $container.Software -is [Siemens.Engineering.HmiUnified.HmiSoftware]) {
        $key = '{0} / {1}' -f $device.Name, $container.Software.Name
        if (-not $seen.ContainsKey($key)) { $seen[$key] = $true; New-Object PSObject -Property @{ Name = $key; Hmi = $container.Software } }
      }
      foreach ($child in $item.DeviceItems) { $stack.Push($child) }
    }
  }
}`;

export const psEdition = (t: Text) => `  if ($PSVersionTable.PSEdition -eq 'Core') {
    throw ${t('Нужен Windows PowerShell 5.1, а не PowerShell 7. Нажмите на файл правой кнопкой и выберите «Выполнить с помощью PowerShell».', 'Windows PowerShell 5.1 is required, not PowerShell 7. Right-click the file and choose "Run with PowerShell".')}
  }`;

/** Leaves $process, $tia, $project, $target and $hmi for the script. */
export const psConnect = (t: Text) => `  $key = Get-ItemProperty 'HKLM:\\SOFTWARE\\Siemens\\Automation\\Openness\\19.0\\PublicAPI\\19.0.0.0' -ErrorAction SilentlyContinue
  if (-not $key) { throw ${t('TIA Portal V19 с Openness на этом компьютере не найден.', 'TIA Portal V19 with Openness was not found on this computer.')} }
  [void][Reflection.Assembly]::LoadFrom($key.'Siemens.Engineering')

  $running = @([Siemens.Engineering.TiaPortal]::GetProcesses() | Where-Object { $_.ProjectPath -and $_.ProjectPath.Extension -eq '.ap19' })
  if ($running.Count -eq 0) {
    throw ${t('Не найден проект V19, открытый в TIA Portal. Откройте проект и запустите скрипт снова. Если TIA Portal запущен от имени администратора, запустите от имени администратора и PowerShell.', 'No V19 project opened in TIA Portal was found. Open the project and run the script again. If TIA Portal runs as administrator, run PowerShell as administrator too.')}
  }
  $process = Select-One $running ${t('Открыто несколько проектов. Выберите нужный:', 'Several projects are open. Choose one:')} { param($p) $p.ProjectPath.FullName }
  Say ${t('Подключаюсь к TIA Portal. В окне «Openness access» нажмите Yes.', 'Attaching to TIA Portal. Press Yes in the "Openness access" window.')} 'Cyan'
  $tia = $process.Attach()
  $project = $tia.Projects | Where-Object { $_.Path.FullName -eq $process.ProjectPath.FullName } | Select-Object -First 1
  if (-not $project) { throw ${t('Проект недоступен. Многопользовательские сеансы не поддерживаются.', 'The project is not available. Multiuser sessions are not supported.')} }

  $targets = @(Get-UnifiedTargets $project)
  if ($targets.Count -eq 0) { throw ${t('В проекте нет устройства WinCC Unified.', 'The project has no WinCC Unified device.')} }
  $target = Select-One $targets ${t('В проекте несколько устройств WinCC Unified. Выберите нужное:', 'The project has several WinCC Unified devices. Choose one:')} { param($x) $x.Name }
  $hmi = $target.Hmi`;

export const psAttachHint = (t: Text) => `  elseif ($process) { Say ${t('Не удалось подключиться. Проверьте: в окне «Openness access» нажата кнопка Yes; пользователь состоит в группе Windows «Siemens TIA Openness»; если TIA Portal запущен от имени администратора, то и PowerShell тоже.', 'Could not attach. Check that Yes was pressed in the "Openness access" window, that the user belongs to the Windows group "Siemens TIA Openness", and that PowerShell runs as administrator if TIA Portal does.')} }`;

export const psFinally = (t: Text) => `} finally {
  if ($warnings.Count -gt 0) {
    Say (${t('Замечания: {0}', 'Remarks: {0}')} -f $warnings.Count) 'Yellow'
    $warnings | Select-Object -First 30 | ForEach-Object { Say ('  - ' + $_) 'Yellow' }
  }
  if ($tia) { $tia.Dispose() }
  Say ''
  [void](Read-Host ${t('Нажмите Enter, чтобы закрыть окно', 'Press Enter to close the window')})
}`;

export function psFile(script: string): string {
  // Windows PowerShell 5.1 reads a script as UTF-8 only when it starts with a byte order mark
  return `\ufeff${script.replace(/\n/g, '\r\n')}`;
}
