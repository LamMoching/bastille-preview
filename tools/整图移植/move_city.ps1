# 整图移植：整座「遗忘囚笼」从你自己的魂2 里重新算出来
. "$PSScriptRoot\..\common\读设置.ps1"
. "$PSScriptRoot\..\common\问坐标.ps1"
Assert-Path 'Game', 'Ds2', 'Project', 'Smithbox'
# 下面几个是移植日志里用的数，想换再改
$map   = 'm10_16_00_00'          # 魂2 的地图号，这个是遗忘囚笼
$skip  = 'm0030,m0031,m1110'     # 不搬的块：两块远山，一艘船
$pivot = '-124,-5,563'           # 魂2 里这座城的中心，上面问的坐标就是把这一点放过去
$turn  = -90                     # 转多少度
$size  = 1.5                     # 放大几倍
$both  = 1                       # 1 两面都看得见，0 只有正面

$p = Read-Three '城的中心摆在哪里，三个数 X 高度 Z' '229.6 60.1 -22.9'
Write-Host '实测约两分半钟，较慢的电脑需要更久。中间不要关窗口'
Invoke-Tool "$PSScriptRoot\bin\Mover.dll" city $S.Game $S.Ds2 $S.Project $map $skip 00 $p[0] $p[1] $p[2] $turn $size $both $pivot
Write-Host "文件在你的项目文件夹：$($S.Project)" -ForegroundColor Green
