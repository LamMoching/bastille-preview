# 读设置.ps1 ：每个脚本开头都先运行它。读最外层的 设置.txt，检查四条路径，准备好 $S 和 Invoke-Tool
# 用法：. "$PSScriptRoot\..\common\读设置.ps1"      然后 Assert-Path 'Game','Project'
# 提醒：这里的中文引号只用「」。PowerShell 会把弯引号当成代码里的引号。
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
$S = [pscustomobject]@{ Root = (Split-Path $PSScriptRoot -Parent); Game = ''; Ds2 = ''; Project = ''; Smithbox = ''; Me3 = ''; Defs = ''; Lib = ''; Run = "$PSScriptRoot\bin\Run.dll" }

function Stop-Kit([string]$Text) { Write-Host ''; Write-Host "停下了：$Text" -ForegroundColor Yellow; exit 1 }

$SettingFile = Join-Path $S.Root '设置.txt'
if (-not (Test-Path -LiteralPath $SettingFile)) { Stop-Kit "找不到设置文件：$SettingFile" }
$SettingNames = @{ '黑夜君临' = 'Game'; '魂2' = 'Ds2'; '项目' = 'Project'; 'Smithbox' = 'Smithbox'; 'me3' = 'Me3' }
foreach ($line in [IO.File]::ReadAllLines($SettingFile, [Text.Encoding]::UTF8)) {
  $t = $line.Trim()
  if ($t -eq '' -or $t.StartsWith('#')) { continue }
  $i = $t.IndexOfAny([char[]]@([char]'=', [char]0xFF1D))
  if ($i -lt 1) { continue }
  $k = $t.Substring(0, $i) -replace '\s', ''
  $v = $t.Substring($i + 1).Trim().Trim([char[]]@([char]34, [char]0x201C, [char]0x201D)).TrimEnd('\', '/')
  if ($SettingNames.ContainsKey($k)) { $S.($SettingNames[$k]) = $v }
}
$S.Lib = "$($S.Smithbox)\Libs"
$S.Defs = "$($S.Smithbox)\Assets\PARAM\NR\Defs"

# 某条路径有问题就返回一句话，没问题返回空
function Get-PathProblem([string]$Which) {
  switch ($Which) {
    'Game' {
      if ($S.Game -eq '') { return '「黑夜君临」后面还没填' }
      if (-not (Test-Path -LiteralPath "$($S.Game)\regulation.bin")) { return "「黑夜君临」填得不对，这里没有 regulation.bin：$($S.Game)" }
      if (-not (Test-Path -LiteralPath "$($S.Game)\map\mapstudio")) { return "黑夜君临的文件还没解开，这里没有 map\mapstudio 文件夹：$($S.Game)" }
    }
    'Ds2' {
      if ($S.Ds2 -eq '') { return '「魂2」后面还没填' }
      if (-not (Test-Path -LiteralPath "$($S.Ds2)\DarkSoulsII.exe")) { return "「魂2」填得不对，这里没有 DarkSoulsII.exe：$($S.Ds2)" }
    }
    'Project' {
      if ($S.Project -eq '') { return '「项目」后面还没填' }
      foreach ($g in $S.Game, $S.Ds2) { if ($g -ne '' -and "$($S.Project)\".StartsWith("$g\", [StringComparison]::OrdinalIgnoreCase)) { return '「项目」不能放在游戏文件夹里，换一个自己的空文件夹' } }
    }
    'Smithbox' {
      if ($S.Smithbox -eq '') { return '「Smithbox」后面还没填' }
      if (-not (Test-Path -LiteralPath "$($S.Lib)\Andre.SoulsFormats.dll")) { return "「Smithbox」填得不对，这里没有 Libs\Andre.SoulsFormats.dll：$($S.Smithbox)" }
    }
  }
  return ''
}
function Assert-Path([string[]]$Which) { foreach ($w in $Which) { $p = Get-PathProblem $w; if ($p) { Stop-Kit "$p。改好 设置.txt 再来一次" } } }

# 运行一个工具。库直接用读者自己 Smithbox 里的，不复制
function Invoke-Tool([string]$Tool) {
  & dotnet $S.Run $S.Smithbox $Tool @args
  if ($LASTEXITCODE -ne 0) { Stop-Kit "程序 $([IO.Path]::GetFileName($Tool)) 出错了，上面几行就是原因" }
}
