@echo off
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0make_model.ps1" "%~1"
pause
