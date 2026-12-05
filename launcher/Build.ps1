param(
    [Parameter(Mandatory)]
    [string] $SdkPackage
)

$ErrorActionPreference = 'Stop'
$project = Split-Path $PSScriptRoot -Parent
$output = Join-Path $PSScriptRoot 'dist'
$content = Join-Path $output 'content'
New-Item -ItemType Directory -Path $output, $content -Force | Out-Null

Add-Type -AssemblyName System.IO.Compression.FileSystem
$archive = [IO.Compression.ZipFile]::OpenRead((Resolve-Path -LiteralPath $SdkPackage).Path)
try {
    $entries = @{
        'lib/net462/Microsoft.Web.WebView2.Core.dll' = 'Microsoft.Web.WebView2.Core.dll'
        'lib/net462/Microsoft.Web.WebView2.WinForms.dll' = 'Microsoft.Web.WebView2.WinForms.dll'
        'runtimes/win-x64/native/WebView2Loader.dll' = 'WebView2Loader.dll'
        'LICENSE.txt' = 'WebView2-LICENSE.txt'
    }
    foreach ($asset in $entries.GetEnumerator()) {
        $entry = $archive.GetEntry($asset.Key)
        if (!$entry) { throw "Missing WebView2 SDK asset $($asset.Key)" }
        [IO.Compression.ZipFileExtensions]::ExtractToFile($entry, (Join-Path $output $asset.Value), $true)
    }
} finally {
    $archive.Dispose()
}

$assets = @(
    'v2/ring.png', 'v3/mark.js', 'v5/ring-backdrop.png', 'v5/sound.js',
    'v6-voice-preview/index.html', 'v6-voice-preview/motion.js',
    'v6-voice-preview/voice.js', 'v6-voice-preview/stereo-scan.js'
)
foreach ($asset in $assets) {
    $destination = Join-Path $content $asset
    New-Item -ItemType Directory -Path (Split-Path $destination -Parent) -Force | Out-Null
    Copy-Item -LiteralPath (Join-Path (Join-Path $project 'prototype') $asset) -Destination $destination -Force
}

$compiler = Join-Path $env:WINDIR 'Microsoft.NET/Framework64/v4.0.30319/csc.exe'
$source = Join-Path $PSScriptRoot 'CodexStartup.cs'
$window = Join-Path $PSScriptRoot 'CodexDesktopWindow.cs'
$exe = Join-Path $output 'CodexStartup.exe'
& $compiler /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 "/out:$exe" `
  /reference:System.Windows.Forms.dll /reference:System.Drawing.dll `
  "/reference:$(Join-Path $output 'Microsoft.Web.WebView2.Core.dll')" `
  "/reference:$(Join-Path $output 'Microsoft.Web.WebView2.WinForms.dll')" $source $window
if ($LASTEXITCODE -ne 0) { throw "Launcher compiler exited $LASTEXITCODE" }
Get-Item -LiteralPath $exe
