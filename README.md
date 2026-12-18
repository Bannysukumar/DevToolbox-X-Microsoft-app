# DevToolbox X by Bannysukumar

[![Microsoft Store](https://img.shields.io/badge/Microsoft%20Store-DevToolbox%20X-0078D4?logo=microsoft&logoColor=white)](https://apps.microsoft.com/detail/9MZHQ9ND0RL7)
[![GitHub stars](https://img.shields.io/github/stars/Bannysukumar/DevToolbox-X-Microsoft-app?style=social)](https://github.com/Bannysukumar/DevToolbox-X-Microsoft-app/stargazers)
[![GitHub forks](https://img.shields.io/github/forks/Bannysukumar/DevToolbox-X-Microsoft-app?style=social)](https://github.com/Bannysukumar/DevToolbox-X-Microsoft-app/network/members)
[![Follow Bannysukumar](https://img.shields.io/github/followers/Bannysukumar?label=Follow%20Bannysukumar&style=social)](https://github.com/Bannysukumar)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/Windows-10%20%2F%2011-0078D4?logo=windows&logoColor=white)](https://apps.microsoft.com/detail/9MZHQ9ND0RL7)
[![Built with Electron](https://img.shields.io/badge/Electron-React%20%7C%20TypeScript%20%7C%20Vite-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)

**DevToolbox X** is a premium **offline-first developer toolbox for Windows**, created by **Bannysukumar**.  
It packs **80+ local developer utilities**—JSON formatter, JWT decoder, API tester, Base64 encoder, hash generator, SQL formatter, Git helpers, Ethereum tools, and more—into one fast Microsoft Store desktop app.

> **No account. No cloud database. No subscription for core tools.**  
> Built for developers who want Postman-like speed without leaving the desktop.

**⭐ Star this repo** · **👤 Follow [@Bannysukumar](https://github.com/Bannysukumar)** · **🛒 Get it on the [Microsoft Store](https://apps.microsoft.com/detail/9MZHQ9ND0RL7)**

---

## Why DevToolbox X?

| Pain | DevToolbox X answer |
|---|---|
| Too many browser tabs for JSON / JWT / Base64 | One offline Windows app |
| Online tools send your tokens to the cloud | Everything sensitive stays local |
| Heavy IDEs for tiny utilities | Instant launch, command palette (`Ctrl+K`) |
| Paid “all-in-one” suites | Free core toolkit by **Bannysukumar** |

**Search-friendly keywords:** Windows developer tools, Microsoft Store app, Electron developer toolbox, JSON formatter Windows, JWT decoder offline, Base64 encoder, API tester desktop, hash generator SHA-256, SQL formatter, Git utilities, Ethereum ABI tools, Bannysukumar DevToolbox X.

---

## About the developer — Bannysukumar

**Bannysukumar** builds practical Windows software for developers and creators.

- GitHub: [github.com/Bannysukumar](https://github.com/Bannysukumar)
- Product: **DevToolbox X** — Microsoft Store ID `9MZHQ9ND0RL7`
- Focus: offline-first productivity, clean Electron architecture, Store-ready packaging

If this project helps you, **star the repo** and **follow Bannysukumar** so you catch the next release.

---

## Features (80+ utilities)

### JSON & Data
JSON Formatter · JSON Validator · JSON ↔ CSV · JSON Tree · XML Formatter · YAML Formatter · JSON Diff

### API & Network
API Tester · HTTP Header Analyzer · URL Inspector · DNS Lookup · IP Lookup · SSL Inspector · WebSocket Client · cURL Generator · User-Agent Parser

### Encoding & Decoding
Base64 · URL Encode/Decode · HTML Entities · Unicode · Number Bases · **JWT Decoder** · UTF-8 Inspector

### Security & Cryptography
SHA-256 / SHA-512 / MD5 · HMAC · Password Generator · UUID · Password Strength · PEM Inspector

### Text, SQL, Git & Web
Text Diff · Regex Tester · Markdown · Code Formatter · SQL Formatter · SQLite Viewer · Git helpers · Flexbox/Grid playgrounds · Color & CSS generators

### Blockchain
Ethereum address tools · Wei/Ether converter · Keccak-256 · ABI encode/decode · Function selectors · ERC-20/721 helpers

### System & Generators
Ports · Processes · Env inspection · Boilerplate generators · Internet lookups when online

---

## Install (Microsoft Store)

1. Open the Store listing: [DevToolbox X on Microsoft Store](https://apps.microsoft.com/detail/9MZHQ9ND0RL7)
2. Click **Get** / **Install** on Windows 10 or Windows 11 (x64)
3. Launch **DevToolbox X** from the Start menu

Publisher / developed by: **Bannysukumar**

---

## Quick start (from source)

```bash
git clone https://github.com/Bannysukumar/DevToolbox-X-Microsoft-app.git
cd DevToolbox-X-Microsoft-app
npm install
npm run electron:dev
```

### Requirements
- Windows 10 / 11 (x64)
- Node.js 20+
- npm 10+

### Scripts

| Command | Description |
|---|---|
| `npm run electron:dev` | Vite + Electron development |
| `npm run build` | Typecheck + production build |
| `npm run electron:build` | Windows NSIS + portable |
| `npm run electron:build:msix` | Store MSIX packaging |
| `npm test` | Vitest unit tests |
| `npm run lint` | TypeScript checks |

---

## Architecture

```
src/
  main/          Electron main process, IPC, network/system services
  preload/       contextBridge API (secure)
  renderer/      React UI + tool modules
  shared/        Tool catalog, types, validators
tests/           Unit tests
resources/       Icons & packaging assets
docs/            Store & packaging docs
```

**Stack:** Electron · React 18 · TypeScript · Vite · Tailwind CSS · Zustand · Monaco Editor

---

## Security model

- `contextIsolation` on · no Node integration in the renderer
- Validated IPC · allowlisted Git inspection · read-only SQLite by default
- Optional internet tools go through the main-process networking layer
- JWT decode does **not** verify signatures (stated clearly in-app)
- Legacy hashes (MD5 / SHA-1) show security warnings

Privacy policy: [docs/PRIVACY_POLICY.md](docs/PRIVACY_POLICY.md)

---

## Screenshots & Store assets

Listing screenshots live under `release/store/listing/` when packaged locally.  
Store identity placeholders: `store-identity.local.json.example` (never commit real Partner Center secrets).

---

## Roadmap

- [x] Offline-first 80+ tool suite
- [x] Secure Electron shell + Windows packaging
- [x] Microsoft Store submission (DevToolbox X / `9MZHQ9ND0RL7`)
- [ ] More screenshot packs & Store logos
- [ ] Community feature votes from GitHub Discussions
- [ ] Optional plugin/extension surface

---

## Contributing

Issues and PRs are welcome.

1. Fork → create a branch → open a PR
2. Keep tools offline-first unless marked `requiresInternet`
3. Add/adjust Vitest coverage for shared helpers

---

## SEO / discovery topics

`devtoolbox-x` · `bannysukumar` · `microsoft-store-app` · `electron-developer-tools` · `windows-developer-utilities` · `json-formatter` · `jwt-decoder` · `base64-encoder` · `api-tester` · `offline-first` · `react-typescript-electron` · `sql-formatter` · `hash-generator` · `ethereum-tools`

Suggested GitHub Topics (Settings → Topics):  
`electron`, `react`, `typescript`, `vite`, `windows`, `microsoft-store`, `developer-tools`, `json`, `jwt`, `offline`, `bannysukumar`, `devtools`, `utility`

---

## Support the project

If DevToolbox X saved you time:

1. **⭐ Star** [DevToolbox-X-Microsoft-app](https://github.com/Bannysukumar/DevToolbox-X-Microsoft-app)
2. **👤 Follow** [Bannysukumar](https://github.com/Bannysukumar)
3. **🛒 Install** from the [Microsoft Store](https://apps.microsoft.com/detail/9MZHQ9ND0RL7)
4. Share with other Windows developers

---

## License

MIT © **Bannysukumar**

---

<p align="center">
  <strong>DevToolbox X</strong> — offline developer toolbox for Windows<br/>
  Built with ❤️ by <a href="https://github.com/Bannysukumar">Bannysukumar</a>
</p>
