# 在「每局必出」和「正式」两份数值之间换。用法：switch.ps1 test 或 switch.ps1 normal
param([Parameter(Mandatory = $true)][ValidateSet('test', 'normal')][string]$To)
. "$PSScriptRoot\..\common\读设置.ps1"
Assert-Path 'Project'
$Out = "$($S.Project)_地变"; $name = if ($To -eq 'test') { '每局必出' } else { '正式' }; $from = "$Out\_数值\$name.bin"
if (-not (Test-Path -LiteralPath $from)) { Stop-Kit "还没有做出来，先双击「1_生成.bat」。找的是：$from" }
if (Get-Process nightreign -ErrorAction SilentlyContinue) { Stop-Kit '游戏开着，先关掉再换' }
Copy-Item -LiteralPath $from "$Out\regulation.bin" -Force
if ((Get-FileHash -LiteralPath $from).Hash -ne (Get-FileHash -LiteralPath "$Out\regulation.bin").Hash) { Stop-Kit '抄过去的文件对不上，再试一次' }
Write-Host "换好了，现在是：$name" -ForegroundColor Green
