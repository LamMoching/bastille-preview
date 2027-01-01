@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0put_props.ps1" "%~1"
pause
