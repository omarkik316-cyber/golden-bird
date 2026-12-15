# مشغّل «أدواتي»
# يخلي زر «تشغيل» في موقع أدواتي يشغّل الأمر على هذا الجهاز على طول.
#
# وش يسوي هذا الملف:
#  - يحط ملف runner.ps1 في مجلد %LOCALAPPDATA%\Adawati
#  - يسجّل رابط adawati:// لمستخدمك أنت بس (ما يحتاج صلاحيات مسؤول)
#
# وش يسوي المشغّل لما تضغط «تشغيل»:
#  - يقرأ رقم الأمر من الرابط، ويجيب الأمر نفسه من ملف data.json في مستودع golden-bird فقط
#  - يعرض لك الأمر كامل ويسألك قبل التشغيل
#  - إذا الأمر يحتاج مسؤول، ويندوز يطلب إذنك
#
# للإزالة: شغّل runner/uninstall.ps1 من نفس المستودع.

$ErrorActionPreference = 'Stop'
$Dir = Join-Path $env:LOCALAPPDATA 'Adawati'
New-Item -ItemType Directory -Force -Path $Dir | Out-Null
$Runner = Join-Path $Dir 'runner.ps1'

$RunnerCode = @'
param([string]$Uri)
$ErrorActionPreference = 'Stop'
$Owner = 'omarkik316-cyber'
$Repo = 'golden-bird'
Add-Type -AssemblyName System.Windows.Forms
$Rtl = [System.Windows.Forms.MessageBoxOptions]::RtlReading -bor [System.Windows.Forms.MessageBoxOptions]::RightAlign
$Top = New-Object System.Windows.Forms.Form
$Top.TopMost = $true

function Show-Box([string]$Text, [string]$Buttons, [string]$Icon, [string]$Default) {
  return [System.Windows.Forms.MessageBox]::Show($Top, $Text, 'أدواتي',
    [System.Windows.Forms.MessageBoxButtons]$Buttons,
    [System.Windows.Forms.MessageBoxIcon]$Icon,
    [System.Windows.Forms.MessageBoxDefaultButton]$Default, $Rtl)
}
function Fail([string]$Text) {
  Show-Box $Text 'OK' 'Error' 'Button1' | Out-Null
  exit 1
}

if ($Uri -notmatch '^adawati://run/([A-Za-z0-9-]{1,80})/?$') { Fail 'رابط التشغيل غير صالح.' }
$Id = $Matches[1]

try {
  [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
  $Url = "https://api.github.com/repos/$Owner/$Repo/contents/data.json?ref=main"
  $Res = Invoke-WebRequest -UseBasicParsing -TimeoutSec 20 -Uri $Url -UserAgent 'adawati-runner' -Headers @{ 'Accept' = 'application/vnd.github.raw+json' }
  $Text = [Text.Encoding]::UTF8.GetString($Res.RawContentStream.ToArray())
  $Data = $Text | ConvertFrom-Json
} catch {
  Fail ("ما قدرت أجيب قائمة الأوامر من GitHub. تأكد من الإنترنت وجرب مرة ثانية.`n`n" + $_.Exception.Message)
}

$Item = $Data.items | Where-Object { $_.id -eq $Id -and $_.kind -eq 'cmd' } | Select-Object -First 1
if (-not $Item) { Fail 'ما لقيت هذا الأمر في قائمتك. إذا توك أضفته، انتظر ثواني وجرب مرة ثانية.' }
$Code = [string]$Item.code
if (-not $Code.Trim()) { Fail 'هذا العنصر ما فيه أمر محفوظ.' }

$IsCmd = $Item.shell -eq 'cmd'
$Shell = if ($IsCmd) { 'CMD' } else { 'PowerShell' }
$Preview = $Code
if ($Preview.Length -gt 800) { $Preview = $Preview.Substring(0, 800) + ' ...' }
$Msg = "تشغيل «" + $Item.name + "» في " + $Shell + "؟"
if ($Item.admin) { $Msg += "`nهذا الأمر يحتاج صلاحيات المسؤول، وويندوز بيطلب إذنك." }
$Msg += "`n`n" + $Preview
$Answer = Show-Box $Msg 'YesNo' 'Warning' 'Button2'
if ($Answer -ne [System.Windows.Forms.DialogResult]::Yes) { exit 0 }

$Tmp = Join-Path $env:TEMP ('adawati-' + $Id)
if ($IsCmd) {
  $File = "$Tmp.cmd"
  $Body = "@echo off`r`nchcp 65001 >nul`r`n" + ($Code -replace "`r?`n", "`r`n") + "`r`n"
  [IO.File]::WriteAllText($File, $Body, (New-Object Text.UTF8Encoding $false))
  $Exe = 'cmd.exe'
  $ArgList = @('/k', ('"' + $File + '"'))
} else {
  $File = "$Tmp.ps1"
  [IO.File]::WriteAllText($File, $Code, (New-Object Text.UTF8Encoding $true))
  $Exe = 'powershell.exe'
  $ArgList = @('-NoExit', '-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', ('"' + $File + '"'))
}
$Start = @{ FilePath = $Exe; ArgumentList = $ArgList }
if ($Item.admin) { $Start.Verb = 'RunAs' }
try { Start-Process @Start } catch { exit 0 }
'@

[IO.File]::WriteAllText($Runner, $RunnerCode, (New-Object Text.UTF8Encoding $true))

$Key = 'HKCU:\Software\Classes\adawati'
foreach ($Path in @($Key, "$Key\shell", "$Key\shell\open", "$Key\shell\open\command")) {
  if (-not (Test-Path $Path)) { New-Item -Path $Path | Out-Null }
}
Set-Item -Path $Key -Value 'URL:Adawati'
New-ItemProperty -Path $Key -Name 'URL Protocol' -Value '' -PropertyType String -Force | Out-Null
$Command = 'powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "' + $Runner + '" "%1"'
Set-Item -Path "$Key\shell\open\command" -Value $Command

Write-Host ''
Write-Host 'تم تثبيت مشغّل أدواتي.' -ForegroundColor Green
Write-Host 'ارجع للموقع واضغط «تشغيل» على أي أمر. أول مرة المتصفح بيسألك، اختر فتح.'
Write-Host ''
