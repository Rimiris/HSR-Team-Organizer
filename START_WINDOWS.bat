@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
if not exist "%~dp0start_windows.ps1" (
  echo [BLAD] Rozpakuj caly ZIP w jednym folderze, nie otwieraj BAT z archiwum.
  pause
  exit /b 1
)
if not exist "%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" (
  echo [BLAD] Brak Windows PowerShell. Uruchom program przez Python 3 z instrukcji README.
  pause
  exit /b 1
)
"%SystemRoot%\System32\WindowsPowerShell\v1.0\powershell.exe" -NoLogo -NoProfile -ExecutionPolicy Bypass -File "%~dp0start_windows.ps1" %*
set "CODE=%ERRORLEVEL%"
if not "%CODE%"=="0" echo [BLAD] Organizer nie uruchomil sie. Kod: %CODE%. Sprawdz komunikat powyzej.
echo.
pause
exit /b %CODE%
