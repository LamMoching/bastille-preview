# 编译.ps1 <套件文件夹> <程序名> ：只有想改源代码的人才用得到，平时不用管。
# 用 Windows 自带的编译器，把 套件\src\名字.cs 编成 套件\bin\名字.dll
param([string]$Kit, [string]$Name)
. "$PSScriptRoot\读设置.ps1"
Assert-Path 'Smithbox'
$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
$refs = 'System.Private.CoreLib','System.Runtime','System.Console','System.Linq','System.Collections','System.Numerics.Vectors','System.IO','System.Runtime.Extensions','System.Text.RegularExpressions','System.Memory','netstandard','mscorlib','System.Runtime.InteropServices','System.Reflection','System.Runtime.Loader','System.Collections.Concurrent','System.Threading','System.Threading.Tasks.Parallel','System.Security.Cryptography' | ? { Test-Path -LiteralPath "$($S.Lib)\$_.dll" } | % { "/r:`"$($S.Lib)\$_.dll`"" }
$refs += Get-ChildItem -LiteralPath $S.Lib -Filter *.dll | ? { $_.Name -match '^(Andre|Havok|DotNext|CommunityToolkit)' } | % { "/r:`"$($_.FullName)`"" }
New-Item -ItemType Directory -Force "$Kit\bin" | Out-Null
& $csc /nologo /nostdlib /noconfig /target:exe /platform:x64 /unsafe /codepage:65001 "/out:$Kit\bin\$Name.dll" $refs "$Kit\src\$Name.cs"
if ($LASTEXITCODE -ne 0) { Stop-Kit "编译失败：$Name" }
