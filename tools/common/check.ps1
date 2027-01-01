# check.ps1 ：查路径、运行环境、Smithbox 的库能不能用。只读，不改任何文件
. "$PSScriptRoot\读设置.ps1"
$wrong = 0
function Show-Good([string]$t) { Write-Host "  好    $t" -ForegroundColor Green }
function Show-Bad([string]$t) { $script:wrong++; Write-Host "  不行  $t" -ForegroundColor Yellow }

Write-Host '一、路径'
foreach ($w in @(@('Game', '黑夜君临'), @('Ds2', '魂2'), @('Project', '项目'), @('Smithbox', 'Smithbox'))) {
  $p = Get-PathProblem $w[0]
  if ($w[0] -eq 'Ds2' -and $S.Ds2 -eq '') { Write-Host '  跳过  魂2  没填。只有单件移植、整图移植要用，不用它们就不用填' }
  elseif ($p) { Show-Bad $p } else { Show-Good "$($w[1])  $($S.($w[0]))" }
}
if (-not (Get-PathProblem 'Project') -and -not (Test-Path -LiteralPath $S.Project)) { Write-Host '        项目文件夹还不存在，第一次用的时候会自动新建' }

Write-Host ''; Write-Host '二、.NET 10 运行环境'
$net = $false
if (Get-Command dotnet -ErrorAction SilentlyContinue) { $net = @(& dotnet --list-runtimes | ? { $_ -match '^Microsoft\.NETCore\.App (\d+)\.' -and [int]$Matches[1] -ge 10 }).Count -gt 0 }
if ($net) { Show-Good '装好了' } else { Show-Bad '没有找到。到微软官网 dotnet.microsoft.com 下载 .NET 10 Desktop Runtime，Windows x64 那个，装好后重新打开这个窗口' }

Write-Host ''; Write-Host '三、Smithbox 的库能不能用（拿你自己的游戏文件试）'
if (-not $net -or (Get-PathProblem 'Smithbox') -or (Get-PathProblem 'Game')) { Write-Host '  跳过  先把上面不行的改好' }
else {
  $exe = Get-ChildItem -LiteralPath $S.Smithbox -Filter 'Smithbox*.exe' | select -First 1
  if ($exe) { $ver = ($exe.VersionInfo.ProductVersion -split '\+')[0]; Write-Host "        你的 Smithbox 是 $ver，这套程序是用 3.0.0 做的" }
  $d = '-'; if (-not (Get-PathProblem 'Ds2')) { $d = $S.Ds2 }
  & dotnet $S.Run $S.Smithbox "$PSScriptRoot\bin\Check.dll" $S.Game $d
  if ($LASTEXITCODE -ne 0) { $wrong++; Write-Host '        上面有不行的。换成 Smithbox 3.0.0 再试' -ForegroundColor Yellow }
}

Write-Host ''
if ($wrong -eq 0) { Write-Host '全部没问题，可以用其他几套程序了。' -ForegroundColor Green } else { Write-Host '还有不行的地方，改好再双击一次「检查环境.bat」。' -ForegroundColor Yellow; exit 1 }
