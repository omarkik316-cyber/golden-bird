﻿# مشغّل «أدواتي» (الإصدار 2)
# يخلي أزرار الموقع تشتغل على هذا الجهاز:
#  - «تشغيل»: يشغّل الأمر بعد ما توافق على نافذة فيها الأمر كامل
#  - «ملف كبير بالمشغّل»: ترفع ملفاتك لإصدار files في مستودع golden-bird (والأكبر من 1.9 جيجا يتقسّم أجزاء)
#  - «تحميل» للملفات المقسّمة: ينزّل الأجزاء ويدمجها في ملف واحد
#
# وش يسوي هذا الملف:
#  - يحط runner.ps1 في مجلد %LOCALAPPDATA%\Adawati
#  - يسجّل رابط adawati:// لمستخدمك أنت بس (ما يحتاج صلاحيات مسؤول)
# المشغّل يتعامل مع مستودع golden-bird فقط. مفتاح GitHub (للرفع بس) ينحفظ مشفّر بحماية ويندوز لمستخدمك.
# للإزالة: runner/uninstall.ps1

$ErrorActionPreference = 'Stop'
$Dir = Join-Path $env:LOCALAPPDATA 'Adawati'
New-Item -ItemType Directory -Force -Path $Dir | Out-Null
$Runner = Join-Path $Dir 'runner.ps1'

$RunnerCode = @'
param([string]$Uri)
$ErrorActionPreference = 'Stop'
$Owner = 'omarkik316-cyber'
$Repo = 'golden-bird'
$Tag = 'files'
$Api = "https://api.github.com/repos/$Owner/$Repo"
$Dir = Join-Path $env:LOCALAPPDATA 'Adawati'
$TokenFile = Join-Path $Dir 'token.dat'
$PartSize = [int64]1900MB
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
[Net.ServicePointManager]::Expect100Continue = $false
$Rtl = [System.Windows.Forms.MessageBoxOptions]::RtlReading -bor [System.Windows.Forms.MessageBoxOptions]::RightAlign
$Top = New-Object System.Windows.Forms.Form
$Top.TopMost = $true
$script:Cancel = $false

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
function Fmt([double]$B) {
  if ($B -ge 1GB) { return ('{0:N2} GB' -f ($B / 1GB)) }
  if ($B -ge 1MB) { return ('{0:N1} MB' -f ($B / 1MB)) }
  return ('{0:N0} KB' -f ($B / 1KB))
}
function Get-Status($Err) {
  $E = $Err.Exception
  while ($E) {
    if ($E.Response) { try { return [int]$E.Response.StatusCode } catch { } }
    $E = $E.InnerException
  }
  return 0
}
function Get-Json([string]$Url, [string]$Token, [string]$Accept = 'application/vnd.github+json') {
  $H = @{ 'Accept' = $Accept; 'X-GitHub-Api-Version' = '2022-11-28' }
  if ($Token) { $H['Authorization'] = "Bearer $Token" }
  $R = Invoke-WebRequest -UseBasicParsing -TimeoutSec 30 -Uri $Url -UserAgent 'adawati-runner' -Headers $H
  return ([Text.Encoding]::UTF8.GetString($R.RawContentStream.ToArray()) | ConvertFrom-Json)
}

# ---------- نافذة التقدم ----------
function New-Progress([string]$Title) {
  $F = New-Object System.Windows.Forms.Form
  $F.Text = 'أدواتي'
  $F.ClientSize = New-Object System.Drawing.Size(500, 150)
  $F.StartPosition = 'CenterScreen'
  $F.TopMost = $true
  $F.FormBorderStyle = 'FixedDialog'
  $F.MaximizeBox = $false
  $F.RightToLeft = 'Yes'
  $F.RightToLeftLayout = $true
  $L = New-Object System.Windows.Forms.Label
  $L.SetBounds(16, 14, 468, 40)
  $L.Text = $Title
  $P = New-Object System.Windows.Forms.ProgressBar
  $P.SetBounds(16, 58, 468, 22)
  $P.Minimum = 0
  $P.Maximum = 1000
  $S = New-Object System.Windows.Forms.Label
  $S.SetBounds(16, 86, 468, 22)
  $B = New-Object System.Windows.Forms.Button
  $B.Text = 'إلغاء'
  $B.SetBounds(16, 112, 100, 30)
  $B.Add_Click({ $script:Cancel = $true })
  $F.Add_FormClosing({ $script:Cancel = $true })
  $F.Controls.AddRange(@($L, $P, $S, $B))
  $F.Show()
  [System.Windows.Forms.Application]::DoEvents()
  return @{ Form = $F; Label = $L; Bar = $P; Status = $S; Watch = [Diagnostics.Stopwatch]::StartNew(); Base = [int64]0 }
}
function Update-Progress($Ui, [int64]$Now, [int64]$Total) {
  $Pct = 1000
  if ($Total -gt 0) { $Pct = [int][Math]::Min(1000, [Math]::Max(0, 1000 * $Now / $Total)) }
  $Ui.Bar.Value = $Pct
  $Sec = $Ui.Watch.Elapsed.TotalSeconds
  $Speed = ''
  if ($Sec -gt 1) { $Speed = ' · ' + (Fmt (($Now - $Ui.Base) / $Sec)) + '/ث' }
  $Ui.Status.Text = (Fmt $Now) + ' من ' + (Fmt $Total) + $Speed
  [System.Windows.Forms.Application]::DoEvents()
}

# ---------- مفتاح GitHub للرفع ----------
function Ask-Token {
  $F = New-Object System.Windows.Forms.Form
  $F.Text = 'أدواتي'
  $F.ClientSize = New-Object System.Drawing.Size(500, 190)
  $F.StartPosition = 'CenterScreen'
  $F.TopMost = $true
  $F.FormBorderStyle = 'FixedDialog'
  $F.MaximizeBox = $false
  $F.MinimizeBox = $false
  $F.RightToLeft = 'Yes'
  $F.RightToLeftLayout = $true
  $L = New-Object System.Windows.Forms.Label
  $L.SetBounds(16, 14, 468, 76)
  $L.Text = 'عشان يرفع الملفات، المشغّل يحتاج نفس مفتاح GitHub اللي دخلت فيه الموقع (صلاحية Contents عليها Read and write). الصقه هنا مرة وحدة، وينحفظ مشفّر على هذا الجهاز لمستخدمك بس.'
  $T = New-Object System.Windows.Forms.TextBox
  $T.SetBounds(16, 98, 468, 26)
  $T.UseSystemPasswordChar = $true
  $T.RightToLeft = 'No'
  $Ok = New-Object System.Windows.Forms.Button
  $Ok.Text = 'حفظ'
  $Ok.SetBounds(16, 142, 110, 32)
  $Ok.DialogResult = [System.Windows.Forms.DialogResult]::OK
  $No = New-Object System.Windows.Forms.Button
  $No.Text = 'إلغاء'
  $No.SetBounds(136, 142, 110, 32)
  $No.DialogResult = [System.Windows.Forms.DialogResult]::Cancel
  $F.AcceptButton = $Ok
  $F.CancelButton = $No
  $F.Controls.AddRange(@($L, $T, $Ok, $No))
  if ($F.ShowDialog() -ne [System.Windows.Forms.DialogResult]::OK) { return $null }
  return $T.Text.Trim()
}
function Get-Token {
  if (Test-Path $TokenFile) {
    try {
      $Sec = ConvertTo-SecureString ((Get-Content -Path $TokenFile -Raw).Trim())
      $Ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($Sec)
      try { $T = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($Ptr) } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($Ptr) }
      if ($T) { return $T }
    } catch { }
  }
  $T = Ask-Token
  if (-not $T) { exit 0 }
  $Info = $null
  try { $Info = Get-Json $Api $T } catch { Fail 'المفتاح غير صحيح أو انتهت صلاحيته.' }
  if (-not $Info.permissions.push) { Fail 'هذا المفتاح ما يقدر يكتب في مستودع golden-bird. تأكد إن صلاحية Contents عليه Read and write.' }
  (ConvertTo-SecureString $T -AsPlainText -Force | ConvertFrom-SecureString) | Set-Content -Path $TokenFile -Encoding ASCII
  return $T
}

# ---------- إصدار الملفات ----------
function Get-Release([string]$Token, [bool]$Create) {
  try { return (Get-Json "$Api/releases/tags/$Tag" $Token) }
  catch { if ((Get-Status $_) -ne 404 -or -not $Create) { throw } }
  $Body = @{ tag_name = $Tag; name = 'ملفات أدواتي'; body = 'ملفات مرفوعة من موقع أدواتي.'; target_commitish = 'main' } | ConvertTo-Json
  $R = Invoke-WebRequest -UseBasicParsing -TimeoutSec 30 -Method Post -Uri "$Api/releases" -UserAgent 'adawati-runner' -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($Body)) -Headers @{ 'Authorization' = "Bearer $Token"; 'Accept' = 'application/vnd.github+json' }
  return ([Text.Encoding]::UTF8.GetString($R.RawContentStream.ToArray()) | ConvertFrom-Json)
}
function Get-Assets([string]$RelId, [string]$Token) {
  $All = @()
  $Page = 1
  while ($true) {
    $Batch = @(Get-Json "$Api/releases/$RelId/assets?per_page=100&page=$Page" $Token)
    if ($Batch.Count -eq 0) { break }
    $All += $Batch
    if ($Batch.Count -lt 100) { break }
    $Page++
  }
  return $All
}

# ---------- رفع جزء ----------
function Send-Part([string]$Token, [string]$UploadBase, [string]$Name, [string]$Label, [string]$Path, [int64]$Offset, [int64]$Length, $Ui, [int64]$Before, [int64]$Total) {
  $Url = $UploadBase + '?name=' + [Uri]::EscapeDataString($Name) + '&label=' + [Uri]::EscapeDataString($Label)
  $Req = [System.Net.HttpWebRequest]::Create($Url)
  $Req.Method = 'POST'
  $Req.UserAgent = 'adawati-runner'
  $Req.Accept = 'application/vnd.github+json'
  $Req.Headers.Add('Authorization', "Bearer $Token")
  $Req.Headers.Add('X-GitHub-Api-Version', '2022-11-28')
  $Req.ContentType = 'application/octet-stream'
  $Req.ContentLength = $Length
  $Req.AllowWriteStreamBuffering = $false
  $Req.SendChunked = $false
  $Req.Timeout = [System.Threading.Timeout]::Infinite
  $Req.ReadWriteTimeout = 300000
  $Fs = [IO.File]::OpenRead($Path)
  try {
    [void]$Fs.Seek($Offset, [IO.SeekOrigin]::Begin)
    $Rs = $Req.GetRequestStream()
    try {
      $Buf = New-Object byte[] (4MB)
      $Left = $Length
      $Sent = [int64]0
      $Tick = [Environment]::TickCount
      while ($Left -gt 0) {
        if ($script:Cancel) { $Req.Abort(); throw 'cancel' }
        $N = $Fs.Read($Buf, 0, [int][Math]::Min([int64]$Buf.Length, $Left))
        if ($N -le 0) { throw 'read' }
        $Rs.Write($Buf, 0, $N)
        $Left -= $N
        $Sent += $N
        if ([Environment]::TickCount - $Tick -gt 250) { Update-Progress $Ui ($Before + $Sent) $Total; $Tick = [Environment]::TickCount }
      }
    } finally { $Rs.Close() }
    $Resp = $Req.GetResponse()
    $Sr = New-Object IO.StreamReader($Resp.GetResponseStream(), [Text.Encoding]::UTF8)
    $Json = $Sr.ReadToEnd()
    $Sr.Close()
    $Resp.Close()
    return ($Json | ConvertFrom-Json)
  } finally { $Fs.Close() }
}

# ---------- الأوضاع ----------
function Do-Run([string]$Id) {
  try {
    $Data = Get-Json "$Api/contents/data.json?ref=main" $null 'application/vnd.github.raw+json'
  } catch {
    Fail ("ما قدرت أجيب قائمة الأوامر من GitHub. تأكد من الإنترنت وجرب مرة ثانية.`n`n" + $_.Exception.Message)
  }
  $Item = $Data.items | Where-Object { $_.id -eq $Id -and $_.kind -eq 'cmd' } | Select-Object -First 1
  if (-not $Item) { Fail 'ما لقيت هذا الأمر في قائمتك. إذا توك أضفته، انتظر ثواني وجرب مرة ثانية.' }
  $Code = [string]$Item.code
  if (-not $Code.Trim()) { Fail 'هذا العنصر ما فيه أمر محفوظ.' }
  $IsCmd = $Item.shell -eq 'cmd'
  $Shell = 'PowerShell'
  if ($IsCmd) { $Shell = 'CMD' }
  $Preview = $Code
  if ($Preview.Length -gt 800) { $Preview = $Preview.Substring(0, 800) + ' ...' }
  $Msg = 'تشغيل «' + $Item.name + '» في ' + $Shell + '؟'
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
}

function Do-Upload([string]$Id) {
  $Tok = Get-Token
  $Dlg = New-Object System.Windows.Forms.OpenFileDialog
  $Dlg.Title = 'اختر الملفات اللي تبي ترفعها'
  $Dlg.Multiselect = $true
  if ($Dlg.ShowDialog($Top) -ne [System.Windows.Forms.DialogResult]::OK) { exit 0 }
  try { $Rel = Get-Release $Tok $true }
  catch {
    if ((Get-Status $_) -eq 401) { Remove-Item -LiteralPath $TokenFile -Force -ErrorAction SilentlyContinue; Fail 'انتهت صلاحية المفتاح. جرب مرة ثانية وبيطلب منك مفتاح جديد.' }
    Fail ("ما قدرت أجهّز مكان الملفات في GitHub.`n`n" + $_.Exception.Message)
  }
  $UploadBase = ([string]$Rel.upload_url) -replace '\{.*\}$', ''
  $Files = @($Dlg.FileNames | ForEach-Object { Get-Item -LiteralPath $_ })
  $Total = [int64]0
  foreach ($F in $Files) { $Total += $F.Length }
  $Ui = New-Progress 'يجهّز الرفع…'
  $Done = [int64]0
  $I = 0
  try {
    foreach ($F in $Files) {
      $I++
      $Orig = $F.Name
      if ($Orig.Length -gt 120) { $Orig = $Orig.Substring(0, 120) }
      $Stamp = (Get-Date -Format 'yyyyMMddHHmmss') + $I
      $Ext = ($F.Extension -replace '[^A-Za-z0-9.]', '')
      $Safe = ([IO.Path]::GetFileNameWithoutExtension($F.Name) -replace '[^A-Za-z0-9._-]+', '-').Trim('-', '.')
      if (-not $Safe) { $Safe = 'file' }
      if ($Safe.Length -gt 60) { $Safe = $Safe.Substring(0, 60) }
      $Count = [int][Math]::Max(1, [Math]::Ceiling($F.Length / [double]$PartSize))
      for ($K = 1; $K -le $Count; $K++) {
        $Off = [int64]($K - 1) * $PartSize
        $Len = [Math]::Min($PartSize, $F.Length - $Off)
        $Name = $Safe + '-' + $Stamp + $Ext
        if ($Count -gt 1) { $Name += '.' + $K.ToString('000') }
        $Label = $Id + '|' + $Stamp + '|' + $K + '|' + $Count + '|' + $Orig
        if ($Count -gt 1) { $Ui.Label.Text = 'يرفع «' + $F.Name + '» (الجزء ' + $K + ' من ' + $Count + ')' }
        else { $Ui.Label.Text = 'يرفع «' + $F.Name + '»' }
        Send-Part $Tok $UploadBase $Name $Label $F.FullName $Off $Len $Ui $Done $Total | Out-Null
        $Done += $Len
        Update-Progress $Ui $Done $Total
      }
    }
  } catch {
    $Code = Get-Status $_
    $WasCancel = $script:Cancel
    $Ui.Form.Close()
    if ($WasCancel) { Show-Box 'انلغى الرفع. الأجزاء اللي ارتفعت كاملة باقية في GitHub.' 'OK' 'Information' 'Button1' | Out-Null; exit 0 }
    if ($Code -eq 401) { Remove-Item -LiteralPath $TokenFile -Force -ErrorAction SilentlyContinue; Fail 'انتهت صلاحية المفتاح. جرب مرة ثانية وبيطلب منك مفتاح جديد.' }
    Fail ("صار خطأ أثناء الرفع.`n`n" + $_.Exception.Message)
  }
  $Ui.Form.Close()
  Show-Box ('خلص الرفع ✓' + "`n" + $Files.Count + ' ملف، ' + (Fmt $Total) + '.' + "`n" + 'ارجع للموقع وبيطلع تحت العنصر خلال ثواني.') 'OK' 'Information' 'Button1' | Out-Null
}

function Do-Get([string]$Id, [string]$Stamp) {
  try {
    $Rel = Get-Release $null $false
    $Assets = Get-Assets ([string]$Rel.id) $null
  } catch {
    Fail ("ما قدرت أجيب قائمة الملفات من GitHub.`n`n" + $_.Exception.Message)
  }
  $Prefix = $Id + '|' + $Stamp + '|'
  $Parts = @($Assets | Where-Object { $_.state -eq 'uploaded' -and ([string]$_.label).StartsWith($Prefix) } | Sort-Object { [int](([string]$_.label).Split('|')[2]) })
  if ($Parts.Count -eq 0) { Fail 'ما لقيت هذا الملف في GitHub.' }
  $Bits = ([string]$Parts[0].label).Split([char[]]'|', 5)
  $Orig = $Bits[4]
  $Count = [int]$Bits[3]
  if ($Parts.Count -lt $Count) { Fail ('الملف ناقص: موجود ' + $Parts.Count + ' من ' + $Count + ' أجزاء. يمكن الرفع لسه ما خلص.') }
  $Total = [int64]0
  foreach ($P in $Parts) { $Total += [int64]$P.size }
  $Save = New-Object System.Windows.Forms.SaveFileDialog
  $Save.Title = 'وين تحفظ الملف؟'
  $Save.FileName = $Orig
  $Save.InitialDirectory = Join-Path $env:USERPROFILE 'Downloads'
  if ($Save.ShowDialog($Top) -ne [System.Windows.Forms.DialogResult]::OK) { exit 0 }
  $Out = $Save.FileName
  $Ui = New-Progress ('يحمّل «' + $Orig + '» ويدمج ' + $Count + ' أجزاء')
  $Done = [int64]0
  $Fs = [IO.File]::Create($Out)
  try {
    foreach ($P in $Parts) {
      $Req = [System.Net.HttpWebRequest]::Create([string]$P.browser_download_url)
      $Req.UserAgent = 'adawati-runner'
      $Req.AllowAutoRedirect = $true
      $Req.Timeout = 60000
      $Req.ReadWriteTimeout = 300000
      $Resp = $Req.GetResponse()
      $Rs = $Resp.GetResponseStream()
      try {
        $Buf = New-Object byte[] (4MB)
        $Tick = [Environment]::TickCount
        while (($N = $Rs.Read($Buf, 0, $Buf.Length)) -gt 0) {
          if ($script:Cancel) { throw 'cancel' }
          $Fs.Write($Buf, 0, $N)
          $Done += $N
          if ([Environment]::TickCount - $Tick -gt 250) { Update-Progress $Ui $Done $Total; $Tick = [Environment]::TickCount }
        }
      } finally { $Rs.Close(); $Resp.Close() }
    }
    $Fs.Close()
  } catch {
    $WasCancel = $script:Cancel
    $Fs.Close()
    Remove-Item -LiteralPath $Out -Force -ErrorAction SilentlyContinue
    $Ui.Form.Close()
    if ($WasCancel) { exit 0 }
    Fail ("صار خطأ أثناء التحميل.`n`n" + $_.Exception.Message)
  }
  $Ui.Form.Close()
  if ($Done -ne $Total) { Remove-Item -LiteralPath $Out -Force -ErrorAction SilentlyContinue; Fail 'الملف ما نزل كامل. جرب مرة ثانية.' }
  Show-Box ('خلص التحميل ✓' + "`n" + $Out) 'OK' 'Information' 'Button1' | Out-Null
  Start-Process explorer.exe ('/select,"' + $Out + '"')
}

if ($Uri -match '^adawati://run/([A-Za-z0-9-]{1,80})/?$') { Do-Run $Matches[1] }
elseif ($Uri -match '^adawati://upload/([A-Za-z0-9-]{1,80})/?$') { Do-Upload $Matches[1] }
elseif ($Uri -match '^adawati://get/([A-Za-z0-9-]{1,80})/([0-9]{14,20})/?$') { Do-Get $Matches[1] $Matches[2] }
else { Fail 'رابط غير معروف. حدّث المشغّل من الموقع.' }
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
Write-Host 'تم تثبيت مشغّل أدواتي (الإصدار 2).' -ForegroundColor Green
Write-Host 'ارجع للموقع: «تشغيل» للأوامر، و«ملف كبير بالمشغّل» لرفع الملفات. أول مرة المتصفح بيسألك، اختر فتح.'
Write-Host ''
