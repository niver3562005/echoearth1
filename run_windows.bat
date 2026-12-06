@echo off
cd /d "%~dp0"
where python >nul 2>&1
if errorlevel 1 (
  echo Python 3.11+ is required on Windows. Please install Python and try again.
  pause
  exit /b 1
)
python start_web.py
