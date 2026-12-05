$ErrorActionPreference = 'Stop'
$package = Join-Path $PSScriptRoot 'dist'
$portable = Join-Path $PSScriptRoot 'CodexStartup.exe'
if (Test-Path -LiteralPath $portable -PathType Leaf) { $package = $PSScriptRoot }
$binary = Join-Path $package 'CodexStartup.exe'
if (!(Test-Path -LiteralPath $binary -PathType Leaf)) { throw 'Build the launcher before installing it.' }
if (!(Get-StartApps | Where-Object AppID -CEQ 'OpenAI.Codex_2p2nqsd0c76g0!App')) {
    throw 'Windows could not find the installed Codex desktop app.'
}

$root = Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'CodexStartupCompanion'
$desktop = [Environment]::GetFolderPath('DesktopDirectory')
$entries = @(
    @{ Name = 'Codex 启动动画.lnk'; Args = ''; Description = 'Play the startup animation and open Codex' }
    @{ Name = 'Codex（无动画）.lnk'; Args = '--direct'; Description = 'Open Codex after the previous instance exits' }
)
$shell = New-Object -ComObject WScript.Shell
foreach ($entry in $entries) {
    $link = Join-Path $desktop $entry.Name
    if (Test-Path -LiteralPath $link) {
        $oldTarget = $shell.CreateShortcut($link).TargetPath
        if (!$oldTarget.StartsWith("$root\", [StringComparison]::OrdinalIgnoreCase)) {
            throw "A different shortcut already exists at $link"
        }
    }
}

$id = (Get-Date -Format 'yyyyMMddHHmmss') + '-' + [Guid]::NewGuid().ToString('N').Substring(0, 8)
$app = Join-Path $root "app-$id"
New-Item -ItemType Directory -Path $app -Force | Out-Null
Get-ChildItem -LiteralPath $package | Copy-Item -Destination $app -Recurse -Force
$target = Join-Path $app 'CodexStartup.exe'
foreach ($entry in $entries) {
    $link = Join-Path $desktop $entry.Name
    $shortcut = $shell.CreateShortcut($link)
    $shortcut.TargetPath = $target
    $shortcut.WorkingDirectory = $app
    $shortcut.Arguments = $entry.Args
    $shortcut.Description = $entry.Description
    $shortcut.Save()

    $saved = $shell.CreateShortcut($link)
    if ($saved.TargetPath -ne $target -or $saved.Arguments -ne $entry.Args -or !(Test-Path -LiteralPath $target -PathType Leaf)) {
        throw "Windows did not save a usable shortcut: $link"
    }
    [PSCustomObject]@{ Shortcut = $link; Executable = $target; Arguments = $saved.Arguments }
}
