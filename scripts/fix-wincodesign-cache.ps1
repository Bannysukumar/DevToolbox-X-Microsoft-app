#Requires -Version 5.1
<#
.SYNOPSIS
  Prepares electron-builder winCodeSign cache without requiring symlink privilege.

.DESCRIPTION
  electron-builder extracts winCodeSign-*.7z with 7za -snld, which fails on Windows
  accounts that lack SeCreateSymbolicLinkPrivilege (Darwin dylib symlinks in the archive).

  Safe approach:
  1. Extract the archive (ignore symlink errors — Windows tools still extract).
  2. Replace failed Darwin symlinks with ordinary empty files (unused on Windows packaging).
  3. Place the tree at the stable cache path electron-builder expects.

  Enable Windows Developer Mode for a permanent OS-level fix:
  Settings → System → For developers → Developer Mode = On
#>

$ErrorActionPreference = "Stop"

$Version = "2.6.0"
$Name = "winCodeSign-$Version"
$CacheRoot = Join-Path $env:LOCALAPPDATA "electron-builder\Cache\winCodeSign"
$ArchiveUrl = "https://github.com/electron-userland/electron-builder-binaries/releases/download/$Name/$Name.7z"
$ArchivePath = Join-Path $CacheRoot "$Name.7z"
$TargetDir = Join-Path $CacheRoot $Name
$SevenZip = Join-Path $PSScriptRoot "..\node_modules\7zip-bin\win\x64\7za.exe"

New-Item -ItemType Directory -Force -Path $CacheRoot | Out-Null

if (-not (Test-Path $SevenZip)) {
  throw "7za.exe not found at $SevenZip — run npm install first"
}

if (-not (Test-Path $ArchivePath)) {
  Write-Host "Downloading $ArchiveUrl"
  Invoke-WebRequest -Uri $ArchiveUrl -OutFile $ArchivePath -UseBasicParsing
}

$staging = Join-Path $CacheRoot "_staging_$Name"
if (Test-Path $staging) { Remove-Item $staging -Recurse -Force }
New-Item -ItemType Directory -Force -Path $staging | Out-Null

Write-Host "Extracting (symlink errors for Darwin libs are expected and harmless on Windows)..."
& $SevenZip x -bd $ArchivePath "-o$staging" | Out-Host
# Exit code 2 = warnings (symlinks). Exit code >= 3 is fatal.
if ($LASTEXITCODE -ge 3) {
  throw "7za extraction failed with exit code $LASTEXITCODE"
}

# Convert broken/missing Darwin symlink placeholders into regular empty files
$darwinLib = Join-Path $staging "darwin\10.12\lib"
if (Test-Path $darwinLib) {
  foreach ($name in @("libcrypto.dylib", "libssl.dylib")) {
    $p = Join-Path $darwinLib $name
    if (-not (Test-Path $p) -or ((Get-Item $p).Length -eq 0 -and (Get-Item $p).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
      Remove-Item $p -Force -ErrorAction SilentlyContinue
      New-Item -ItemType File -Path $p -Force | Out-Null
    } elseif (-not (Test-Path $p)) {
      New-Item -ItemType File -Path $p -Force | Out-Null
    }
  }
}

# Required Windows packaging tools must exist
$makeAppx = Join-Path $staging "windows-10\x64\makeappx.exe"
if (-not (Test-Path $makeAppx)) {
  throw "Extraction incomplete: windows-10\x64\makeappx.exe missing"
}

if (Test-Path $TargetDir) { Remove-Item $TargetDir -Recurse -Force }
Move-Item $staging $TargetDir

$finalMakeAppx = Join-Path $TargetDir "windows-10\x64\makeappx.exe"
Write-Host "winCodeSign cache ready: $TargetDir"
Write-Host "makeappx: $finalMakeAppx"
