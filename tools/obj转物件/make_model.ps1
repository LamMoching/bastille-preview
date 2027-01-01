# obj转物件：把 Blender 导出的 obj 做成黑夜君临能用的物件。只问三件事：哪个模型、编号、借哪套贴图
param([string]$Obj)
. "$PSScriptRoot\..\common\读设置.ps1"
Assert-Path 'Game', 'Project', 'Smithbox'

while ($true) {
  if (-not $Obj) { $Obj = (Read-Host '模型文件（把 obj 拖进这个窗口再按回车。直接回车用示例石板）').Trim().Trim([char]34, [char]39); if ($Obj -eq '') { $Obj = "$PSScriptRoot\示例\石板.obj" } }
  if ((Test-Path -LiteralPath $Obj -PathType Leaf) -and $Obj -match '\.obj$') { break }
  Write-Host "不是 obj 文件，或者找不到：$Obj" -ForegroundColor Yellow; $Obj = ''
}
Write-Host "模型：$Obj"
do { $num = (Read-Host '编号，三个数字（直接回车用 934）').Trim(); if ($num -eq '') { $num = '934' }
  $ok = $num -match '^\d{3}$'; if (-not $ok) { Write-Host '要三个数字，比如 934。每做一件新东西换一个号，用同一个号会盖掉上一件' -ForegroundColor Yellow } } until ($ok)
do { $tex = (Read-Host '借哪套贴图（直接回车用 AET350_096，旧石头）').Trim().ToUpper(); if ($tex -eq '') { $tex = 'AET350_096' }
  $ok = $tex -match '^AET\d{3}_\d{3}$'; if (-not $ok) { Write-Host '写法是 AET 加三个数字、下划线、三个数字，比如 AET350_096' -ForegroundColor Yellow } } until ($ok)

Invoke-Tool "$PSScriptRoot\bin\ObjMaker.dll" $S.Game $S.Project $S.Defs "350_$num" $tex $Obj
Write-Host "文件在你的项目文件夹：$($S.Project)" -ForegroundColor Green