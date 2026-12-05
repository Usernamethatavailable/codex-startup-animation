$ErrorActionPreference = 'Stop'
$local = [IO.Path]::GetFullPath([Environment]::GetFolderPath('LocalApplicationData'))
$root = Join-Path $local 'CodexStartupCompanion'
$desktop = [Environment]::GetFolderPath('DesktopDirectory')

if (Test-Path -LiteralPath $root) {
    $item = Get-Item -LiteralPath $root -Force
    if ($item.FullName -ne $root -or $item.Attributes.HasFlag([IO.FileAttributes]::ReparsePoint)) {
        throw "Unexpected installation path: $($item.FullName)"
    }
    $running = Get-Process -Name CodexStartup -ErrorAction SilentlyContinue |
        Where-Object { $_.Path -and $_.Path.StartsWith("$root\", [StringComparison]::OrdinalIgnoreCase) }
    if ($running) { throw 'Close the startup animation before uninstalling.' }
}

$shell = New-Object -ComObject WScript.Shell
foreach ($name in 'Codex 启动动画.lnk','Codex（无动画）.lnk') {
    $link = Join-Path $desktop $name
    if (!(Test-Path -LiteralPath $link)) { continue }
    $target = $shell.CreateShortcut($link).TargetPath
    if ($target.StartsWith("$root\", [StringComparison]::OrdinalIgnoreCase)) {
        Remove-Item -LiteralPath $link
    }
}
if (Test-Path -LiteralPath $root) {
    Remove-Item -LiteralPath $root -Recurse -Force
}
