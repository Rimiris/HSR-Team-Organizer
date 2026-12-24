@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
if not exist "%~dp0start_windows.ps1" (
  echo [ERROR] Extract the entire ZIP into one folder. Do not run the BAT file from inside the archive.
  pause
  exit /b 1
)
if not exist "%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" (
  echo [ERROR] Windows PowerShell is missing. Run the program using Python 3 as described in README.
  pause
  exit /b 1
)
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0start_windows.ps1" %*
set "CODE=%ERRORLEVEL%"
if not "%CODE%"=="0" echo [ERROR] Organizer failed to start. Code: %CODE%. See the message above.
echo.
pause
exit /b %CODE%
