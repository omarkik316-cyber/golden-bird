# إزالة مشغّل «أدواتي» من هذا الجهاز
Remove-Item -Path 'HKCU:\Software\Classes\adawati' -Recurse -Force -ErrorAction SilentlyContinue
Remove-Item -Path (Join-Path $env:LOCALAPPDATA 'Adawati') -Recurse -Force -ErrorAction SilentlyContinue
Write-Host ''
Write-Host 'انشال مشغّل أدواتي من الجهاز.' -ForegroundColor Green
Write-Host ''
