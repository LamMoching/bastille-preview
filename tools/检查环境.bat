@echo off
for /D %%D in ("%~dp0*") do if exist "%%D\check.ps1" powershell -NoProfile -ExecutionPolicy Bypass -File "%%D\check.ps1"
pause
