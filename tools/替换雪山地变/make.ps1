# 替换雪山地变：把你的 mod 做成「抽到雪山那一局才出现」的版本。只读你的 mod 和游戏，只写输出文件夹
. "$PSScriptRoot\..\common\读设置.ps1"
Assert-Path 'Game', 'Project', 'Smithbox'
$Mod = $S.Project; $Out = "$($S.Project)_地变"; $mark = "$Out\_地变输出.txt"; $u = New-Object Text.UTF8Encoding $true
if (-not (Test-Path -LiteralPath "$Mod\map\mapstudio")) { Stop-Kit "你的 mod 里没有 map\mapstudio 文件夹，还没有东西可以搬：$Mod" }

# 读 地变设置.txt
$K = @{ '中文名字' = '我的地貌'; '英文名字' = 'My Land'; '中文介绍' = ''; '英文介绍' = ''; '不用的圈' = ''; '不用的出生点' = ''; '自带灯光的格子' = ''; '灯光编号' = '' }
foreach ($l in [IO.File]::ReadAllLines("$PSScriptRoot\地变设置.txt", [Text.Encoding]::UTF8)) { $t = $l.Trim(); if ($t -eq '' -or $t.StartsWith('#')) { continue }; $i = $t.IndexOfAny([char[]]@([char]'=', [char]0xFF1D)); if ($i -lt 1) { continue }; $n = $t.Substring(0, $i).Trim(); if (-not $K.ContainsKey($n)) { Stop-Kit "地变设置.txt 里这一行看不懂：$t" }; $K[$n] = $t.Substring($i + 1).Trim() }
function Read-Numbers([string]$Name) { $v = $K[$Name] -replace '，', ',' -replace '\s', ''; if ($v -ne '' -and $v -notmatch '^\d+(,\d+)*$') { Stop-Kit "地变设置.txt 里「$Name」只能填数字，用逗号隔开" }; return $v }
$circles = Read-Numbers '不用的圈'; $starts = Read-Numbers '不用的出生点'

# 输出文件夹：只清掉这个程序自己做的
if (Test-Path -LiteralPath $Out) { if (-not (Test-Path -LiteralPath $mark) -and (Get-ChildItem -LiteralPath $Out | select -First 1)) { Stop-Kit "输出文件夹里有别的东西，先挪走：$Out" }; Get-ChildItem -LiteralPath $Out -Force | Remove-Item -Recurse -Force }
New-Item -ItemType Directory -Force "$Out\_数值" | Out-Null; [IO.File]::WriteAllText($mark, "替换雪山地变  $(Get-Date -Format 'yyyy-MM-dd HH:mm')`r`n", $u)
$script:bad = 0; $script:step = 0
function Start-Step([string]$Title, [string]$Tool, [string[]]$Arg) {
  $script:step++; Write-Host ''; Write-Host "第 $($script:step) 步  $Title"
  $r = @(& dotnet $S.Run $S.Smithbox "$PSScriptRoot\bin\$Tool.dll" @Arg); $code = $LASTEXITCODE
  [IO.File]::AppendAllText($mark, "`r`n---- $Title`r`n" + ($r -join "`r`n") + "`r`n", $u)
  $r | ? { $_ -match '^!!' } | % { Write-Host "  $_" -ForegroundColor Yellow }
  if ($code -ne 0) { $script:bad++; if (-not ($r -match '^!!')) { $r | select -Last 6 | % { Write-Host "  $_" -ForegroundColor Yellow } } } else { Write-Host '  好' -ForegroundColor Green }
}
$reg = if (Test-Path -LiteralPath "$Mod\regulation.bin") { "$Mod\regulation.bin" } else { "$($S.Game)\regulation.bin" }
$texts = foreach ($l in [IO.File]::ReadAllLines("$PSScriptRoot\texts.tsv", [Text.Encoding]::UTF8)) { if ($l -match '\{中文介绍\}' -and $K['中文介绍'] -eq '') { continue }; if ($l -match '\{英文介绍\}' -and $K['英文介绍'] -eq '') { continue }; $l.Replace('{中文名字}', $K['中文名字']).Replace('{英文名字}', $K['英文名字']).Replace('{中文介绍}', $K['中文介绍']).Replace('{英文介绍}', $K['英文介绍']) }
[IO.File]::WriteAllLines("$Out\_数值\文字.tsv", [string[]]$texts, $u)

$c = if ($circles) { $circles } else { '-' }; $p = if ($starts) { $starts } else { '-' }
Start-Step '看你的东西离圈和出生点多远' 'QkNear' @($S.Game, $Mod, $S.Defs, "$Out\_圈和出生点.txt", $c, $p)
Start-Step '找出沉到地下的据点和敌人' 'QkSunk' @($S.Game, $Mod, "$Out\_数值\沉下去的.txt")
Start-Step '搬地面、碰撞、认路网格（最久，几分钟）' 'QkMap' @($S.Game, $Mod, $Out, 'files')
Start-Step '搬布局和事件' 'QkMap' @($S.Game, $Mod, $Out, 'layouts')
Start-Step '搬你自己加的其他文件' 'QkMap' @($S.Game, $Mod, $Out, 'rest')
$x = @("circles=$circles", "starts=$starts")
Start-Step '改数值：正式的一份' 'QkReg' (@("$($S.Game)\regulation.bin", "$($S.Game)\regulation.bin", $reg, $S.Defs, "$Out\_数值\正式.bin", "$Out\_数值\正式_改了什么.txt", "$Out\_数值\沉下去的.txt", 'normal') + $x)
Start-Step '改数值：每局必出的一份，试的时候用' 'QkReg' (@("$($S.Game)\regulation.bin", "$($S.Game)\regulation.bin", $reg, $S.Defs, "$Out\_数值\每局必出.bin", "$Out\_数值\每局必出_改了什么.txt", "$Out\_数值\沉下去的.txt", 'test') + $x)
Start-Step '改名字' 'QkText' @($S.Game, $Mod, $Out, "$Out\_数值\文字.tsv")
$light = ($K['自带灯光的格子'] -replace '，', ',' -replace '\s', '').Split(',') | ? { $_ }
foreach ($t in $light) { $m = [regex]::Match($K['灯光编号'], '^\s*(\d+)\s*[,，]\s*(\d+)\s*$'); if ($t -notmatch '^60_4[1-3]_3[6-9]$' -or -not $m.Success) { Stop-Kit '地变设置.txt 里灯光两项填得不对，照里面的例子填；没有自己拍过灯光就都留空' }; Start-Step "灯光换成自己的编号 $t" 'EnvOwn' @($S.Game, $Mod, $Out, $t, $m.Groups[1].Value, $m.Groups[2].Value) }

Write-Host ''
if ($script:bad -gt 0) { Write-Host "有 $($script:bad) 步不行，这一份先别用。黄字就是原因，改好再做一遍。全部记录在：$mark" -ForegroundColor Yellow; exit 1 }
Copy-Item -LiteralPath "$Out\_数值\每局必出.bin" "$Out\regulation.bin" -Force
$sum = Get-ChildItem -LiteralPath $Out -Recurse -File | measure Length -Sum
Write-Host "全部做完：$Out（$($sum.Count) 个文件，$([math]::Round($sum.Sum/1MB)) MB）" -ForegroundColor Green
Write-Host '现在放着的是「每局必出」的数值，方便你先试。试好了双击「3_正式版.bat」。'
Write-Host ''; Get-Content -LiteralPath "$Out\_圈和出生点.txt" -Encoding UTF8 | ? { $_ -match '建议|不用的|提醒|没有要关|一样都没有' } | % { Write-Host $_ }
