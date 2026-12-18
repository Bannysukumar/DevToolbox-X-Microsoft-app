# MSIX packaging workflow — DevToolbox X

## Missing Partner Center values (do not invent)

Until you paste real Product identity values, Store packaging must stop.

| Field | Where to copy in Partner Center | Current status |
|---|---|---|
| `identityName` | Product identity → Package / Identity **Name** | **MISSING** |
| `publisher` | Product identity → **Publisher** (`CN=…`) | **MISSING** |
| `publisherDisplayName` | Product identity → **Publisher display name** | **MISSING** |

Optional but configured in repo:

| Field | Value |
|---|---|
| `applicationId` | `DevToolboxX` |
| `displayName` | `DevToolbox X` |

## How to supply identity (pick one)

### A. Local file (recommended)

```bash
copy store-identity.local.json.example store-identity.local.json
```

Edit `store-identity.local.json` with exact Partner Center strings (case-sensitive).  
This file is gitignored.

### B. Environment variables

```powershell
$env:DTX_STORE_IDENTITY_NAME='...'
$env:DTX_STORE_PUBLISHER='CN=...'
$env:DTX_STORE_PUBLISHER_DISPLAY_NAME='...'
```

## Build commands

```powershell
# One-time / when winCodeSign cache breaks
npm run fix:wincodesign

# Preferred MSIX path (Windows SDK makeappx, no invented IDs)
npm run electron:build:msix
```

Output (when identity is present):

- `release/store/DevToolboxX-<version>-x64.msix`
- `release/store/msix-validation.json`

## winCodeSign symlink issue — documented fix

**Cause:** extracting `winCodeSign-2.6.0.7z` tries to create Darwin `.dylib` symlinks. Windows accounts without `SeCreateSymbolicLinkPrivilege` fail.

**Safe fix used by this repo:** `scripts/fix-wincodesign-cache.ps1`

1. Extracts the archive anyway (Windows tools still extract).
2. Replaces Darwin symlink placeholders with ordinary empty files (unused for Windows AppX/MSIX).
3. Installs the tree at `%LOCALAPPDATA%\electron-builder\Cache\winCodeSign\winCodeSign-2.6.0`.

**Permanent OS option:** enable Windows Developer Mode (Settings → System → For developers).

## Install / WACK (after a real package exists)

```powershell
# Sideload requires a matching certificate for the Publisher CN, or Store install.
Add-AppxPackage -Path "release\store\DevToolboxX-1.0.0.0-x64.msix"

# Windows App Certification Kit (if installed)
& "${env:ProgramFiles(x86)}\Windows Kits\10\App Certification Kit\appcert.exe"
```

## Upload readiness rule

A package is **ready to upload** only when:

1. Identity values match Partner Center exactly  
2. MSIX was produced successfully  
3. You manually approve upload  

This repo never uploads to Partner Center automatically.
