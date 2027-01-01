# 列出魂2「遗忘囚笼」里每一块模型的名字和大小，写进 模型列表.txt
. "$PSScriptRoot\..\common\读设置.ps1"
Assert-Path 'Ds2', 'Smithbox'
$out = "$PSScriptRoot\模型列表.txt"
$rows = Invoke-Tool "$PSScriptRoot\bin\Mover.dll" list $S.Ds2 m10_16_00_00
[IO.File]::WriteAllLines($out, [string[]]$rows, (New-Object Text.UTF8Encoding $true))
Write-Host "一共 $(@($rows).Count) 块，写在：$out"
