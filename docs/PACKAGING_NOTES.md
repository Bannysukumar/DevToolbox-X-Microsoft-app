# Packaging notes — DevToolbox X

## Generated artifacts

After `npm run electron:build` (with `CSC_IDENTITY_AUTO_DISCOVERY=false` if needed):

- `release/DevToolbox X-Setup-1.0.0-x64.exe` — NSIS installer
- `release/DevToolbox X-Portable-1.0.0-x64.exe` — portable EXE
- `release/win-unpacked/` — unpacked app (no Node.js required)

## Windows symlink / winCodeSign issue

On some Windows developer machines, electron-builder fails extracting `winCodeSign` because creating Darwin symlinks requires elevated symlink privilege.

Mitigations already applied in this repo:

- `"signAndEditExecutable": false` under `build.win`
- Run packaging with `CSC_IDENTITY_AUTO_DISCOVERY=false` when you are not Authenticode-signing locally

Optional OS fixes:

- Enable Windows **Developer Mode** (allows symlinks without admin), or
- Run the packaging terminal as Administrator

## Store / AppX build

`npm run electron:build:store` uses `electron-builder.store.json`.

Current blockers observed on this machine:

1. **Partner Center placeholders** — `REPLACE_WITH_*` must be replaced with exact Product identity values before a Store-valid AppX can be produced.
2. **winCodeSign symlink privilege** — AppX packaging still pulls `winCodeSign`. If extraction fails with “Cannot create symbolic link”, enable Windows **Developer Mode** (Settings → System → For developers) or run an elevated terminal, clear `%LOCALAPPDATA%\electron-builder\Cache\winCodeSign`, and retry.

Until both are resolved, use the verified NSIS/portable artifacts for distribution testing, and/or package via Microsoft MSIX Packaging Tool against `release/win-unpacked`.

## Unsigned builds

Unsigned installers are fine for local QA. Microsoft Store AppX/MSIX uploads are re-signed by the Store. Classic EXE Store submissions require your Authenticode certificate.
