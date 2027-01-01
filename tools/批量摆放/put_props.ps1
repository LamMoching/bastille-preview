# 批量摆放：把表里的每一行摆进你项目的地图。每次都先拿掉上次摆的，再照现在的表整张重摆
param([string]$Table)
. "$PSScriptRoot\..\common\读设置.ps1"
Assert-Path 'Game', 'Project', 'Smithbox'
if (-not $Table) { $Table = "$PSScriptRoot\摆放表.csv" }
if (-not (Test-Path -LiteralPath $Table -PathType Leaf)) { Stop-Kit "找不到表：$Table" }

# Excel 存的 CSV 有两种中文编码，都认
try { $raw = [IO.File]::ReadAllBytes($Table) } catch { Stop-Kit '表读不出来。先在 Excel 里关掉它' }
try { $text = (New-Object Text.UTF8Encoding $false, $true).GetString($raw) } catch { $text = [Text.Encoding]::GetEncoding(936).GetString($raw) }
$lines = @($text.TrimStart([char]0xFEFF) -split '\r?\n')
$sep = ','; if ($lines[0].Contains("`t")) { $sep = "`t" } elseif ($lines[0].Contains(';')) { $sep = ';' }
$need = '地图', '物件', 'X', '高度', 'Z', '转向', '大小'
$head = @($lines[0] -split $sep | % { $_.Trim().Trim([char]34) })
$miss = @($need | ? { $head -notcontains $_ }); if ($miss.Count) { Stop-Kit "表的第一行少了这几个字：$($miss -join ' ')。第一行不要改" }

$out = @(); $no = 1
foreach ($line in ($lines | select -Skip 1)) {
  $no++
  if (($line -replace '[,;\s"]', '') -eq '') { continue }
  $r = $line | ConvertFrom-Csv -Delimiter $sep -Header $head
  $c = foreach ($n in $need) { "$($r.$n)" -replace '\s+', ' ' }
  $out += (@($no) + $c) -join "`t"
}
Write-Host "表：$Table，有内容的 $($out.Count) 行"
$tmp = Join-Path ([IO.Path]::GetTempPath()) "props_$PID.tsv"
[IO.File]::WriteAllLines($tmp, [string[]]$out, (New-Object Text.UTF8Encoding $false))
try { Invoke-Tool "$PSScriptRoot\bin\PropTable.dll" put $S.Game $S.Project $tmp } finally { [IO.File]::Delete($tmp) }
Write-Host "文件在你的项目文件夹：$($S.Project)" -ForegroundColor Green
