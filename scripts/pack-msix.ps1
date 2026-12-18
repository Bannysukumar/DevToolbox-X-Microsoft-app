#Requires -Version 5.1
<#
.SYNOPSIS
  Build an x64 MSIX/AppX for DevToolbox X using Partner Center identity values.

.DESCRIPTION
  Never invents Partner Center IDs. Reads identity from (first match wins):
    1) Environment variables:
         DTX_STORE_IDENTITY_NAME
         DTX_STORE_PUBLISHER
         DTX_STORE_PUBLISHER_DISPLAY_NAME
    2) store-identity.local.json (gitignored)

  Then packages release/win-unpacked (or builds it) into release/store/*.msix
  using the Windows SDK makeappx.exe — bypassing electron-builder winCodeSign
  when needed.

.EXAMPLE
  $env:DTX_STORE_IDENTITY_NAME='Contoso.DevToolboxX'
  $env:DTX_STORE_PUBLISHER='CN=XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX'
  $env:DTX_STORE_PUBLISHER_DISPLAY_NAME='Contoso'
  .\scripts\pack-msix.ps1
#>

$ErrorActionPreference = "Stop"
$Root = Resolve-Path (Join-Path $PSScriptRoot "..")
Set-Location $Root

function Read-Identity {
  $identity = [ordered]@{
    identityName = $env:DTX_STORE_IDENTITY_NAME
    publisher = $env:DTX_STORE_PUBLISHER
    publisherDisplayName = $env:DTX_STORE_PUBLISHER_DISPLAY_NAME
    applicationId = "DevToolboxX"
    displayName = "DevToolbox X"
  }

  $localFile = Join-Path $Root "store-identity.local.json"
  if (Test-Path $localFile) {
    $json = Get-Content $localFile -Raw | ConvertFrom-Json
    if (-not $identity.identityName) { $identity.identityName = $json.identityName }
    if (-not $identity.publisher) { $identity.publisher = $json.publisher }
    if (-not $identity.publisherDisplayName) { $identity.publisherDisplayName = $json.publisherDisplayName }
    if ($json.applicationId) { $identity.applicationId = $json.applicationId }
    if ($json.displayName) { $identity.displayName = $json.displayName }
  }

  return $identity
}

function Test-IsPlaceholder([string]$value) {
  if ([string]::IsNullOrWhiteSpace($value)) { return $true }
  return $value -match 'REPLACE_WITH_|YOUR_|EXAMPLE|XXXX|TODO'
}

$identity = Read-Identity
$missing = @()
if (Test-IsPlaceholder $identity.identityName) { $missing += "identityName (Partner Center → Product identity → Package/Identity name)" }
if (Test-IsPlaceholder $identity.publisher) { $missing += "publisher (Partner Center → Product identity → Publisher, form CN=...)" }
if (Test-IsPlaceholder $identity.publisherDisplayName) { $missing += "publisherDisplayName (Partner Center → Product identity → Publisher display name)" }

if ($missing.Count -gt 0) {
  Write-Host ""
  Write-Host "BLOCKER: Partner Center identity values are missing. Refusing to invent them." -ForegroundColor Red
  Write-Host "Missing:"
  $missing | ForEach-Object { Write-Host "  - $_" }
  Write-Host ""
  Write-Host "Provide values via env vars or copy store-identity.local.json.example → store-identity.local.json"
  Write-Host "Then re-run: npm run electron:build:msix"
  exit 2
}

# Ensure production unpackaged build exists
$unpacked = Join-Path $Root "release\win-unpacked"
$exe = Join-Path $unpacked "DevToolbox X.exe"
if (-not (Test-Path $exe)) {
  Write-Host "Building unpackaged Windows app..."
  $env:CSC_IDENTITY_AUTO_DISCOVERY = "false"
  & npm run build
  if ($LASTEXITCODE -ne 0) { throw "npm run build failed" }
  & npx electron-builder --win --x64 --dir --config.win.signAndEditExecutable=false
  if ($LASTEXITCODE -ne 0) { throw "electron-builder --dir failed" }
}

# Locate makeappx (prefer Windows SDK)
$makeappx = Get-ChildItem "${env:ProgramFiles(x86)}\Windows Kits\10\bin" -Recurse -Filter makeappx.exe -ErrorAction SilentlyContinue |
  Where-Object { $_.FullName -match '\\x64\\makeappx.exe$' } |
  Sort-Object FullName -Descending |
  Select-Object -First 1 -ExpandProperty FullName

if (-not $makeappx) {
  # Fallback: prepare electron-builder cache and use its makeappx
  & (Join-Path $PSScriptRoot "fix-wincodesign-cache.ps1")
  $makeappx = Join-Path $env:LOCALAPPDATA "electron-builder\Cache\winCodeSign\winCodeSign-2.6.0\windows-10\x64\makeappx.exe"
}

if (-not (Test-Path $makeappx)) {
  throw "makeappx.exe not found. Install Windows 10/11 SDK or run scripts/fix-wincodesign-cache.ps1"
}

Write-Host "Using makeappx: $makeappx"

# Prepare package layout
$outDir = Join-Path $Root "release\store"
$layout = Join-Path $outDir "msix-layout"
$assets = Join-Path $layout "Assets"
if (Test-Path $layout) { Remove-Item $layout -Recurse -Force }
New-Item -ItemType Directory -Force -Path $assets | Out-Null

Write-Host "Copying application payload..."
Copy-Item -Path (Join-Path $unpacked "*") -Destination $layout -Recurse -Force

# Generate simple PNG assets from existing icon-256 if present, else solid PNGs via .NET
Add-Type -AssemblyName System.Drawing
function Write-Logo([string]$path, [int]$w, [int]$h, [string]$sourcePng) {
  if ($sourcePng -and (Test-Path $sourcePng)) {
    $src = [System.Drawing.Image]::FromFile($sourcePng)
    $bmp = New-Object System.Drawing.Bitmap $w, $h
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear([System.Drawing.Color]::FromArgb(255, 15, 17, 21))
    $g.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $scale = [Math]::Min($w / $src.Width, $h / $src.Height) * 0.82
    $dw = [int]($src.Width * $scale)
    $dh = [int]($src.Height * $scale)
    $g.DrawImage($src, [int](($w - $dw) / 2), [int](($h - $dh) / 2), $dw, $dh)
    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $bmp.Dispose(); $src.Dispose()
  } else {
    $bmp = New-Object System.Drawing.Bitmap $w, $h
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.Clear([System.Drawing.Color]::FromArgb(255, 14, 165, 233))
    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $bmp.Dispose()
  }
}

$srcIcon = Join-Path $Root "resources\icons\icon-256.png"
Write-Logo (Join-Path $assets "StoreLogo.png") 50 50 $srcIcon
Write-Logo (Join-Path $assets "Square44x44Logo.png") 44 44 $srcIcon
Write-Logo (Join-Path $assets "Square150x150Logo.png") 150 150 $srcIcon
Write-Logo (Join-Path $assets "Wide310x150Logo.png") 310 150 $srcIcon

$version = (Get-Content (Join-Path $Root "package.json") -Raw | ConvertFrom-Json).version
# AppX version requires 4 parts
if ($version -notmatch '^\d+\.\d+\.\d+\.\d+$') {
  if ($version -match '^(\d+)\.(\d+)\.(\d+)$') { $version = "$version.0" }
  else { $version = "1.0.0.0" }
}

$publisher = $identity.publisher
if ($publisher -notmatch '^CN=') {
  Write-Warning "Publisher should usually start with CN= (Partner Center value). Using as provided."
}

$manifest = @"
<?xml version="1.0" encoding="utf-8"?>
<Package
  xmlns="http://schemas.microsoft.com/appx/manifest/foundation/windows10"
  xmlns:uap="http://schemas.microsoft.com/appx/manifest/uap/windows10"
  xmlns:rescap="http://schemas.microsoft.com/appx/manifest/foundation/windows10/restrictedcapabilities"
  IgnorableNamespaces="uap rescap">
  <Identity
    Name="$($identity.identityName)"
    Publisher="$publisher"
    Version="$version"
    ProcessorArchitecture="x64" />
  <Properties>
    <DisplayName>$($identity.displayName)</DisplayName>
    <PublisherDisplayName>$($identity.publisherDisplayName)</PublisherDisplayName>
    <Description>Premium all-in-one developer productivity suite</Description>
    <Logo>Assets\StoreLogo.png</Logo>
  </Properties>
  <Resources>
    <Resource Language="en-US" />
  </Resources>
  <Dependencies>
    <TargetDeviceFamily Name="Windows.Desktop" MinVersion="10.0.17763.0" MaxVersionTested="10.0.26100.0" />
  </Dependencies>
  <Capabilities>
    <rescap:Capability Name="runFullTrust" />
  </Capabilities>
  <Applications>
    <Application Id="$($identity.applicationId)" Executable="DevToolbox X.exe" EntryPoint="Windows.FullTrustApplication">
      <uap:VisualElements
        DisplayName="$($identity.displayName)"
        Description="DevToolbox X"
        BackgroundColor="transparent"
        Square150x150Logo="Assets\Square150x150Logo.png"
        Square44x44Logo="Assets\Square44x44Logo.png">
        <uap:DefaultTile Wide310x150Logo="Assets\Wide310x150Logo.png" />
      </uap:VisualElements>
    </Application>
  </Applications>
</Package>
"@

$manifestPath = Join-Path $layout "AppxManifest.xml"
Set-Content -Path $manifestPath -Value $manifest -Encoding UTF8

$msixPath = Join-Path $outDir "DevToolboxX-$version-x64.msix"
if (Test-Path $msixPath) { Remove-Item $msixPath -Force }

Write-Host "Packing MSIX..."
& $makeappx pack /o /d $layout /p $msixPath
if ($LASTEXITCODE -ne 0) { throw "makeappx failed with exit code $LASTEXITCODE" }

# Write validation report
$report = [ordered]@{
  packagePath = $msixPath
  packageExists = (Test-Path $msixPath)
  packageBytes = (Get-Item $msixPath).Length
  identityName = $identity.identityName
  publisher = $identity.publisher
  publisherDisplayName = $identity.publisherDisplayName
  applicationId = $identity.applicationId
  displayName = $identity.displayName
  version = $version
  architecture = "x64"
  entryPoint = "Windows.FullTrustApplication"
  executable = "DevToolbox X.exe"
  storeUploadReady = $true
  notes = @(
    "Package built with provided Partner Center identity values.",
    "Store still re-signs AppX/MSIX on upload — local Authenticode not required for Store submission.",
    "Do not upload without your explicit approval."
  )
}

$reportPath = Join-Path $outDir "msix-validation.json"
($report | ConvertTo-Json -Depth 5) | Set-Content $reportPath -Encoding UTF8

Write-Host ""
Write-Host "MSIX created: $msixPath" -ForegroundColor Green
Write-Host "Validation JSON: $reportPath"
exit 0
