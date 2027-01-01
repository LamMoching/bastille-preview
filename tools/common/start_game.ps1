# start_game.ps1 ：用 me3 打开带着你的项目的游戏，用单独的存档 NRMyMod.sl2，正式存档不动
# 只想看它会怎么开、不真的开游戏，就在后面加 -Show
param([switch]$Show)
. "$PSScriptRoot\读设置.ps1"
Assert-Path 'Project'
$save = 'NRMyMod.sl2'

# 一、找 me3：先看设置，再看有没有装好的
$me3 = $S.Me3
if ($me3 -ne '' -and (Test-Path -LiteralPath $me3 -PathType Container)) { $me3 = @("$me3\bin\me3.exe", "$me3\me3.exe") | ? { Test-Path -LiteralPath $_ } | select -First 1 }
if (-not $me3) { $c = Get-Command me3.exe -CommandType Application -ErrorAction SilentlyContinue | select -First 1; if ($c) { $me3 = $c.Source } else { $me3 = "$env:LOCALAPPDATA\Programs\garyttierney\me3\bin\me3.exe" } }
if (-not (Test-Path -LiteralPath $me3 -PathType Leaf)) { Stop-Kit '找不到 me3。先装 me3，或者在 设置.txt 的「me3」后面填 me3.exe 的完整路径' }

# 二、开哪一份
$mod = $S.Project
$snow = "$($S.Project)_地变"
if (Test-Path -LiteralPath $snow) { $a = Read-Host "有一份换过雪山的。直接按回车开这一份，输入 1 开原来的项目"; if ($a.Trim() -ne '1') { $mod = $snow } }
if (-not (Test-Path -LiteralPath $mod) -or @(Get-ChildItem -LiteralPath $mod -Directory).Count -eq 0) { Stop-Kit "项目文件夹还是空的，先做点东西放进去：$mod" }

# 三、游戏和 Steam
if (Get-Process nightreign -ErrorAction SilentlyContinue) { Stop-Kit '游戏已经开着，先关掉再来' }
if (-not (Get-Process steam -ErrorAction SilentlyContinue)) { Stop-Kit '先打开 Steam，再来一次' }

# 四、第一次用，把正式存档复制一份
$folders = @(Get-ChildItem -LiteralPath "$env:APPDATA\Nightreign" -Directory -ErrorAction SilentlyContinue | ? { Test-Path -LiteralPath "$($_.FullName)\NR0000.sl2" })
if ($folders.Count -eq 0) { Stop-Kit '没有找到正式存档。先从 Steam 正常打开一次游戏，进到圆桌厅堂再退出' }
foreach ($f in $folders) { $to = "$($f.FullName)\$save"; if (-not (Test-Path -LiteralPath $to)) { if ($Show) { Write-Host "会复制一份存档：$to" } else { Copy-Item -LiteralPath "$($f.FullName)\NR0000.sl2" -Destination $to } } }

Write-Host "项目：$mod"; Write-Host "存档：$save（正式存档不动）"
$line = @('launch', '-g', 'nightreign', '--package', $mod, '--savefile', $save)
if ($Show) { Write-Host "只看不开：$me3 $($line -join ' ')"; exit 0 }
Write-Host '正在打开游戏，玩的时候不要关这个窗口'
& $me3 @line
if ($LASTEXITCODE -ne 0) { Stop-Kit '游戏没有打开，上面几行就是原因' }