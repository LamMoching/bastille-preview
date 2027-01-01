# 导出地图：从你自己的游戏和 mod 里抄出网页要用的数据，放进 数据 文件夹。只读游戏和 mod
. "$PSScriptRoot\..\common\读设置.ps1"
Assert-Path 'Game', 'Smithbox'
$K = @{ '看哪一份' = '我的mod'; '中心的格子' = '42_36'; '往外几格' = '1'; '贴图大小' = '1024' }
foreach ($l in [IO.File]::ReadAllLines("$PSScriptRoot\预览设置.txt", [Text.Encoding]::UTF8)) { $t = $l.Trim(); if ($t -eq '' -or $t.StartsWith('#')) { continue }; $i = $t.IndexOfAny([char[]]@([char]'=', [char]0xFF1D)); if ($i -lt 1) { continue }; $n = $t.Substring(0, $i).Trim(); if (-not $K.ContainsKey($n)) { Stop-Kit "预览设置.txt 里这一行看不懂：$t" }; $K[$n] = $t.Substring($i + 1).Trim() }
if ($K['中心的格子'] -notmatch '^\d\d_\d\d$') { Stop-Kit '「中心的格子」要写成 42_36 这样，两个数字中间一条下划线' }
if ($K['往外几格'] -notmatch '^[0-3]$') { Stop-Kit '「往外几格」只能填 0 到 3' }
if ($K['贴图大小'] -notmatch '^(256|512|1024)$') { Stop-Kit '「贴图大小」只能填 256、512 或 1024' }
$layer = '00'
switch ($K['看哪一份'] -replace '\s', '') {
  '原版' { $mod = '-' }
  '我的mod' { Assert-Path 'Project'; $mod = $S.Project; if (-not (Test-Path -LiteralPath "$mod\map")) { Write-Host "你的 mod 里还没有 map 文件夹，这次看到的全是原版：$mod" -ForegroundColor Yellow } }
  '地变' { Assert-Path 'Project'; $mod = "$($S.Project)_地变"; $layer = '10'; if (-not (Test-Path -LiteralPath "$mod\map")) { Stop-Kit "还没有做过替换雪山地变，先去做那一套。找的是：$mod" } }
  default { Stop-Kit '「看哪一份」只能填 原版、我的mod 或 地变' }
}
Write-Host "正在取：$($K['看哪一份'])，中心 $($K['中心的格子'])，往外 $($K['往外几格']) 格。要一两分钟"
Invoke-Tool "$PSScriptRoot\bin\PvOut.dll" $S.Game $mod "$PSScriptRoot\数据" $K['中心的格子'] $K['往外几格'] $layer $K['贴图大小']
Write-Host ''; Write-Host '取好了。双击「2_打开预览.bat」。' -ForegroundColor Green
Write-Host '数据 文件夹里是游戏的模型和贴图，只能自己看，不要发给别人，也不要传到网上。'
