@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo กำลังติดตั้งไอคอนแอป Tube12 ลงบนหน้า Desktop และ Start Menu...

powershell -NoProfile -ExecutionPolicy Bypass -Command "$ws = New-Object -ComObject WScript.Shell; $desktop = [Environment]::GetFolderPath('Desktop'); $programs = [Environment]::GetFolderPath('Programs'); foreach ($dir in @($desktop, $programs)) { $lnk = $ws.CreateShortcut((Join-Path $dir 'Tube12.lnk')); $lnk.TargetPath = (Join-Path '%~dp0' 'start-app.bat'); $lnk.WorkingDirectory = '%~dp0'; $lnk.WindowStyle = 7; $lnk.Description = 'Tube12 — YouTube สำหรับทุกอุปกรณ์'; $lnk.Save() }"

echo ติดตั้งเรียบร้อยแล้ว! สามารถกดเปิด Tube12 จากหน้า Desktop ได้เลย
pause
