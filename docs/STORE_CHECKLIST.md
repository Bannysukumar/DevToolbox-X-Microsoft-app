# Microsoft Store submission checklist — DevToolbox X

Based on Microsoft’s [Store readiness checklist for MSIX apps](https://learn.microsoft.com/en-us/windows/apps/publish/store-readiness-checklist) (updated 2026-11-10).

**Status key:** `[x]` done in repo · `[ ]` requires your Partner Center / manual action · `[~]` partially ready

## Account and reservation

- [ ] Partner Center developer account created and verified
- [ ] App name **DevToolbox X** reserved
- [ ] Product identity values copied from Partner Center (Identity Name, Publisher, Publisher display name)

## Package identity and build

- [x] Windows x64 packaging configured (NSIS + portable) — verified artifacts generated
- [x] AppX/MSIX workflow config present: `electron-builder.store.json`
- [x] Application icon generated: `resources/icons/icon.ico`
- [x] `requestedExecutionLevel: asInvoker` (no admin elevation required)
- [x] Packaged EXE smoke-tested (`release/win-unpacked`) launches without Vite/Node
- [ ] Provide Partner Center identity via `store-identity.local.json` or `DTX_STORE_*` env vars (see `docs/MSIX_PACKAGING.md`)
- [x] winCodeSign symlink issue mitigated: `npm run fix:wincodesign`
- [x] MSIX pack script refuses missing/placeholder identity (does not invent IDs)
- [ ] Build store package: `npm run electron:build:msix`
- [ ] Alternate electron-builder path after identity filled: `npm run electron:build:store`
- [ ] Package version uses four-part Store versioning as required by Partner Center / AppX rules
- [ ] Package built in Release (not Debug)

## Signing

- [x] Documented that Store re-signs MSIX/AppX — no CA cert required for Store upload
- [ ] For sideload testing only: local/dev certificate as needed
- [ ] If submitting classic EXE/MSI instead of MSIX: Authenticode-sign the installer yourself

## Capabilities / permissions

- [x] No administrator privilege requested by installer config
- [x] Network used only for user-initiated optional tools
- [x] Sensitive env vars masked in Environment Variable Viewer
- [x] Private network access opt-in only
- [ ] In Partner Center, declare only capabilities you use; be ready to justify `runFullTrust` if required for Desktop Bridge/Electron

## Privacy and listing

- [x] Privacy policy draft: `docs/PRIVACY_POLICY.md`
- [ ] Host privacy policy at a public HTTPS URL and paste into Partner Center
- [ ] Replace placeholder support email in privacy policy
- [ ] Store screenshots (real PNG of current UI)
- [ ] Store logos / tiles meeting Microsoft image requirements
- [ ] Age rating questionnaire completed
- [ ] Listing description / features written

## Local verification before upload

- [x] `npm test` (unit + integration)
- [x] TypeScript checks
- [ ] Install NSIS or AppX package on a clean machine / VM
- [ ] Confirm app launches **without** Node.js or Vite installed
- [ ] Run Windows App Certification Kit (WACK) and address failures
- [ ] Keyboard / screen reader smoke pass on core screens

## Certification honesty

- [x] Do **not** claim Microsoft certification or Store publication until Partner Center approval
- [x] Do **not** invent publisher IDs or package identities

## Exact Partner Center next steps

1. Open [Partner Center](https://partner.microsoft.com/dashboard) → create/verify developer account.
2. Reserve the name **DevToolbox X**.
3. Open the app → **Product identity** → copy Identity name, Publisher, Publisher display name.
4. Paste those values into `electron-builder.store.json` (replace every `REPLACE_WITH_*`).
5. Host `docs/PRIVACY_POLICY.md` (updated contact) at a public URL.
6. Run `npm run electron:build:store` and locate the AppX/MSIX artifact under `release/store/`.
7. Create a Store submission → upload package → complete listing, age ratings, privacy URL.
8. Submit for certification and wait for Microsoft review results.
