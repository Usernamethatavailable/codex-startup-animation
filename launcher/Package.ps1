$ErrorActionPreference = 'Stop'
$dist = Join-Path $PSScriptRoot 'dist'
$output = Join-Path $PSScriptRoot 'release'
$archive = Join-Path $output 'Codex-Startup-Windows-x64.zip'
$paths = @(
    'CodexStartup.exe', 'content', 'Microsoft.Web.WebView2.Core.dll',
    'Microsoft.Web.WebView2.WinForms.dll', 'WebView2Loader.dll', 'WebView2-LICENSE.txt'
) | ForEach-Object {
    $path = Join-Path $dist $_
    if (!(Test-Path -LiteralPath $path)) { throw "Build the Windows release before packaging. Missing: $path" }
    $path
}
$paths += @(
    (Join-Path (Split-Path $PSScriptRoot -Parent) 'README.md'),
    (Join-Path $PSScriptRoot 'Install.ps1'),
    (Join-Path $PSScriptRoot 'Uninstall.ps1')
)
New-Item -ItemType Directory -Path $output -Force | Out-Null
Compress-Archive -LiteralPath $paths -DestinationPath $archive -CompressionLevel Optimal -Force
Get-Item -LiteralPath $archive
