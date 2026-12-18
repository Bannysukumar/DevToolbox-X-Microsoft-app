# Microsoft Store submission guide — DevToolbox X

This document explains how to prepare DevToolbox X for Microsoft Store distribution **without fabricating publisher IDs**.

For the day-of-submission checklist, see [STORE_CHECKLIST.md](./STORE_CHECKLIST.md).  
For the privacy policy draft, see [PRIVACY_POLICY.md](./PRIVACY_POLICY.md).

## 1. Partner Center prerequisites

1. Create a Microsoft Partner Center developer account.
2. Reserve the application name **DevToolbox X** (or your approved name).
3. From **Product identity**, copy the real values:
   - Publisher display name
   - Publisher ID (`CN=…`)
   - Package identity name

Never invent or commit fake publisher IDs.

## 2. Packaging paths

### A. Classic Windows installer (works today)

```bash
npm run electron:build
```

Outputs NSIS installer + portable EXE under `release/`.  
Users do **not** need Node.js. The app bundles Electron runtime.

### B. Microsoft Store AppX/MSIX workflow

1. Copy Partner Center identity values into `electron-builder.store.json` (replace every `REPLACE_WITH_*`).
2. Build:

```bash
npm run electron:build:store
```

3. Upload the generated AppX/MSIX (or upload archive) from `release/store/` in Partner Center.

Notes from Microsoft docs (2026):

- Prefer MSIX/AppX for Store desktop submissions.
- The Store re-signs MSIX/AppX packages — you do not need a CA code-signing cert for Store upload.
- EXE/MSI submissions are different and require your own Authenticode signature.
- A privacy policy URL is required for desktop apps even when data stays local.

### C. Manual MSIX Packaging Tool

1. `npm run electron:build:dir`
2. Use Microsoft’s MSIX Packaging Tool against the unpackaged output.
3. Align manifest identity with Partner Center.

## 3. Local verification before submission

1. Install the package on a clean Windows 10/11 machine.
2. Confirm launch without Node.js / Vite.
3. Exercise offline tools with network disabled.
4. Exercise one online tool and a failure case (bad host / offline).
5. Run the Windows App Certification Kit (WACK).

## 4. What this repo intentionally does not include

- Fake `publisher` / `identityName` values
- Pre-generated Store certificates
- Claims of Microsoft certification or publication
