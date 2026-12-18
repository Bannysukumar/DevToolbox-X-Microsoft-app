# Privacy Policy — DevToolbox X

**Last updated:** 2026-12-18

DevToolbox X (“the App”) is an offline-first developer productivity desktop application.

## Summary

- No account is required.
- No cloud database is used by the App.
- Preferences, favorites, history, and snippets are stored locally on your device.
- Optional online tools only contact third-party public endpoints when you explicitly run them.
- The App does not sell personal data.

## Data stored locally

Depending on how you use the App, the following may be stored on your device:

- Theme and UI preferences
- Favorite and recently used tools
- Local operation counters
- API request history (URL/method/status/timing — not automatically including secrets you type unless you save them into history fields)
- Application clipboard history of outputs you copy inside the App
- Saved collections and exported setting backups you create

You can export, import, or clear local history from Settings.

## Network access

When you use online features (for example API Tester, DNS Lookup, public IP lookup, SSL inspection, npm/GitHub metadata, website availability), the App sends requests through the desktop networking layer to destinations you choose or that the tool documents.

Private network destinations (localhost / RFC1918) are blocked unless you explicitly enable that setting.

## Secrets and credentials

- Do not paste seed phrases or private keys into the App.
- JWT decoding does not verify signatures and should not be treated as authentication.
- Password generation and strength analysis run locally.
- Environment Variable Viewer masks values for keys that look sensitive.

## Third parties

Optional tools may contact public services such as:

- Public HTTP endpoints you enter
- DNS resolvers via the operating system
- `api.ipify.org` (public IP tool)
- `registry.npmjs.org` (package info tool)
- `api.github.com` (public repository metadata tool)

Those services have their own privacy policies.

## Children

The App is intended for developers and is not directed at children under 13.

## Contact

Replace this section with your real support contact before Store publication:

- Support email: `support@example.com` (placeholder — update before submission)
- Privacy questions: same contact

## Changes

We may update this policy for product or legal changes. The “Last updated” date will change when material updates are made.
