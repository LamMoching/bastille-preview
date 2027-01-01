# 问一组三个数。直接回车就用括号里的默认值
function Read-Three([string]$Ask, [string]$Default) {
  while ($true) {
    $r = (Read-Host "$Ask（直接回车用 $Default）").Trim()
    if ($r -eq '') { $r = $Default }
    $n = @($r -split '[\s,，、]+' | ? { $_ -ne '' }); $v = @(); $x = 0.0
    foreach ($q in $n) { if ([double]::TryParse($q, [Globalization.NumberStyles]::Float, [Globalization.CultureInfo]::InvariantCulture, [ref]$x)) { $v += $q } }
    if ($n.Count -eq 3 -and $v.Count -eq 3) { return $v }
    Write-Host '要三个数，中间用空格隔开，比如 30 78.8 -45' -ForegroundColor Yellow
  }
}
