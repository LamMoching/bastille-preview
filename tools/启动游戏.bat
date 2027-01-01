@echo off
for /D %%D in ("%~dp0*") do if exist "%%D\start_game.ps1" powershell -NoProfile -ExecutionPolicy Bypass -File "%%D\start_game.ps1" %*
pause
