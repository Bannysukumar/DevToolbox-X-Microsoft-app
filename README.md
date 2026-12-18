# DevToolbox X — Offline Developer Toolbox for Windows by Bannysukumar

[![Microsoft Store](https://img.shields.io/badge/Microsoft%20Store-DevToolbox%20X-0078D4?logo=microsoft&logoColor=white)](https://apps.microsoft.com/detail/9MZHQ9ND0RL7)
[![GitHub stars](https://img.shields.io/github/stars/Bannysukumar/DevToolbox-X-Microsoft-app?style=social)](https://github.com/Bannysukumar/DevToolbox-X-Microsoft-app/stargazers)
[![Follow @Bannysukumar](https://img.shields.io/github/followers/Bannysukumar?label=Follow%20Bannysukumar&style=social)](https://github.com/Bannysukumar)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Windows 10 / 11](https://img.shields.io/badge/Windows-10%20%2F%2011%20x64-0078D4?logo=windows&logoColor=white)](https://apps.microsoft.com/detail/9MZHQ9ND0RL7)
[![Electron · React · TypeScript](https://img.shields.io/badge/Electron-React%20%7C%20TypeScript%20%7C%20Vite-47848F?logo=electron&logoColor=white)](https://www.electronjs.org/)

**DevToolbox X** is a free, **offline-first Windows developer tools** app by **[Bannysukumar](https://github.com/Bannysukumar)** — a Microsoft Store desktop suite with **80+ local utilities**: JSON formatter, JWT decoder, Base64 encoder/decoder, API tester, hash generator (SHA-256), SQL formatter, Git helpers, SQLite viewer, Ethereum ABI tools, regex tester, and more.

No account. No cloud database. No subscription for core tools. Built for developers who want a fast Electron + React toolbox on Windows 10 and Windows 11.

**⭐ [Star DevToolbox X on GitHub](https://github.com/Bannysukumar/DevToolbox-X-Microsoft-app)** · **👤 [Follow Bannysukumar](https://github.com/Bannysukumar)** · **🛒 [Install from Microsoft Store](https://apps.microsoft.com/detail/9MZHQ9ND0RL7)** (`9MZHQ9ND0RL7`)

---

## Why DevToolbox X by Bannysukumar?

| Problem | DevToolbox X |
|---|---|
| Browser tabs for JSON, JWT, Base64, UUID | One offline Windows desktop app |
| Online JWT / hash sites upload your tokens | Everything sensitive stays on your PC |
| Heavy IDEs for tiny utilities | Instant Electron app + `Ctrl+K` command palette |
| Scattered Postman / formatter / converter sites | All-in-one Microsoft Store developer toolbox |

If this open-source Windows developer toolbox helps you, **star the repo** and **follow Bannysukumar** for updates.

---

## Table of contents

- [Features](#features)
- [How it works](#how-it-works)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Security model](#security-model)
- [Getting started](#getting-started)
- [Scripts](#scripts)
- [Packaging for Microsoft Store](#packaging-for-microsoft-store)
- [Testing](#testing)
- [About Bannysukumar](#about-bannysukumar)
- [License](#license)

---

## Features

**DevToolbox X** ships **80+ Windows developer utilities** across 12 categories. Most tools are fully offline (JSON formatter, JWT decoder, Base64, hashing, SQL, regex). A few network tools (API tester, DNS lookup, SSL inspector) use the secure main-process network layer when you are online.

### JSON formatter & data tools
| Tool | What it does |
|---|---|
| **JSON Formatter** | Pretty-print, minify, and validate JSON on Windows |
| JSON Validator | Syntax errors with locations |
| JSON ↔ CSV | Bidirectional JSON/CSV conversion |
| JSON Tree Viewer | Explore nested JSON structures |
| XML Formatter / YAML Formatter | Format and convert structured data |
| JSON Diff | Compare two JSON documents side by side |

### API tester & network tools
| Tool | What it does |
|---|---|
| **API Tester** | Desktop HTTP client — send REST requests and inspect responses |
| Header Analyzer | Explain HTTP headers |
| URL Inspector | Parse URLs and query strings |
| DNS Lookup | Resolve hostnames *(online)* |
| IP Lookup | Show public IP *(online)* |
| SSL Certificate Inspector | Inspect TLS certificates *(online)* |
| WebSocket Client | Connect and exchange WebSocket messages *(online)* |
| cURL Generator | Generate cURL from requests |
| HTTP Status Codes / User-Agent Parser | Quick references |

### Encoding, JWT decoder & Base64
**Base64 encoder/decoder** · URL encode/decode · HTML entities · Unicode converter · hex/binary/decimal · **JWT decoder** (header + payload locally — signatures are **not** verified) · UTF-8 inspector

### Security & cryptography
**Hash generator** (SHA-256, SHA-512, SHA-1, MD5) · HMAC generator · password generator · UUID / GUID generator · password strength analyzer · PEM certificate & key inspector

### Text, regex & code formatters
Text diff · word/character counter · case converter · find & replace · **regex tester** · Markdown editor · Lorem Ipsum · SQL / HTML / CSS / JavaScript code formatter

### Database & SQL tools
**SQL formatter** · SQL query builder · SQL type reference · JSON ↔ SQL INSERT · **SQLite database viewer** for local `.db` files · CSV import preview

### Git & development helpers
Git command generator · `.gitignore` generator · conventional commit helper · branch name generator · semver · `package.json` viewer · `.env` inspector · local Git repository inspector

### Blockchain & Ethereum tools
Ethereum address checksum · Wei / Gwei / Ether converter · Keccak-256 · **ABI encoder/decoder** · function selectors · ERC-20 / ERC-721 decoders · EVM opcode reference

### Web development utilities
Color picker & converter · CSS gradient/shadow generators · Flexbox playground · CSS Grid playground · QR code generator · meta / Open Graph tag generator · robots.txt & sitemap · HTML/CSS/JS minifier

### System utilities for Windows developers
Listening ports viewer · process inspector · environment variables · Node / npm / Git / Python / Java version checker · disk space · system information · file hash / checksum · byte size converter · in-app clipboard history

### Generators
Bulk UUID generator · sample JSON generator · HTML / React / Express / Dockerfile boilerplate · README & license generator · API docs templates

### Optional internet tools
Website availability check · npm package metadata · GitHub repository metadata

### App experience
- Command palette (`Ctrl+K`) to search every developer tool instantly
- Multi-tool tabs, favorites, recent tools, local collections
- Dark mode and light mode
- Export / import settings locally
- Secure Electron shell suitable for Microsoft Store distribution

---

## How it works

**DevToolbox X** is an **Electron + React + TypeScript** desktop app. The UI never gets raw Node.js access. Offline tools (JSON formatter, JWT decoder, Base64, hash generator) run locally in the renderer; privileged work (API tester, DNS, files, SQLite, Git) goes through a typed preload bridge into the Electron main process.

```mermaid
flowchart LR
  User([Windows developer]) --> UI[React UI<br/>DevToolbox X]
  UI -->|window.electronAPI| Preload[Preload bridge]
  Preload -->|IPC invoke| Main[Electron main]
  Main --> Local[Offline tools<br/>JSON · JWT · Base64 · hash]
  Main --> OS[Windows services<br/>FS · Git · SQLite · ports]
  Main --> Net[Network layer<br/>API tester · DNS · TLS]
```

### Request flow

1. Open a tool from the sidebar, All Tools page, or command palette.
2. **Offline transforms** (JSON formatter, Base64, JWT decode, SHA-256, regex, SQL format) run with local libraries — data never leaves your PC.
3. **Privileged actions** call `window.electronAPI` (HTTP/API tester, DNS, file dialogs, SQLite, Git, ports).
4. **Preload** exposes only that API via `contextBridge` (`contextIsolation: true`).
5. **Main process** validates IPC, runs `network` / `git` / `sqlite` / system services, returns structured results to the UI.

### Offline vs online

| Mode | Examples | Where it runs |
|---|---|---|
| Offline | JSON formatter, JWT decoder, Base64, hash generator, SQL formatter, regex tester | Renderer utilities |
| Privileged local | SQLite viewer, Git inspector, ports, file checksum | Electron main → Windows |
| Online tools | API tester, DNS lookup, SSL inspector, npm/GitHub lookup | Main network service with URL guards |

Private LAN targets stay blocked unless you enable them in Settings.

---

## Architecture

```mermaid
flowchart TB
  subgraph Renderer["Renderer — React · TypeScript · Vite · Tailwind"]
    App[App shell<br/>Sidebar · Tabs · Command palette]
    Modules[Tool modules<br/>json · api · encoding · security · …]
    Store[Zustand store<br/>favorites · tabs · preferences]
    Utils[Pure helpers<br/>jsonTools · cryptoTools · encodingTools]
    App --> Modules
    Modules --> Store
    Modules --> Utils
  end

  subgraph Preload["Preload"]
    Bridge["contextBridge → window.electronAPI"]
  end

  subgraph Main["Main — Electron Node process"]
    IPC[IPC handlers]
    Guards[Security guards]
    SvcNet[network.ts — API tester / DNS / TLS]
    SvcGit[git.ts]
    SvcSql[sqlite.ts]
    SvcSys[systemInfo.ts]
    Win[BrowserWindow]
    IPC --> Guards
    Guards --> SvcNet
    Guards --> SvcGit
    Guards --> SvcSql
    Guards --> SvcSys
  end

  Modules -->|invoke| Bridge
  Bridge --> IPC
  Win --> App
```

### Design principles

| Principle | How DevToolbox X implements it |
|---|---|
| Context isolation | `contextIsolation: true`, `nodeIntegration: false` |
| Least privilege | Renderer cannot spawn shells or touch the filesystem directly |
| Validated IPC | Shared validators in `src/shared/validators/ipc.ts` |
| Allowlisted Git | Read-oriented inspection; destructive commands need confirm |
| Safe SQLite | Read-only by default; writes require explicit opt-in |
| Honest crypto UX | JWT decoder does not verify signatures; MD5 / SHA-1 show warnings |

### Tech stack

| Layer | Technology |
|---|---|
| Desktop shell | Electron 33 (Microsoft Store / MSIX ready) |
| UI | React 18 + TypeScript |
| Bundler | Vite 6 + vite-plugin-electron |
| Styling | Tailwind CSS |
| State | Zustand (local persistence) |
| Editors | Monaco Editor |
| Packaging | electron-builder · MSIX for Microsoft Store |

---

## Project structure

```text
DevToolbox-X-Microsoft-app/
├── src/
│   ├── main/                 # Electron main — IPC, security, Windows services
│   │   ├── main.ts           # Lifecycle, CSP, navigation locks
│   │   ├── ipc/              # IPC registration for API tester, DNS, FS, Git…
│   │   ├── security/         # URL / hostname / path guards
│   │   ├── services/         # network, git, sqlite
│   │   ├── system/           # ports, processes, disk, env
│   │   └── windows/          # BrowserWindow factory
│   ├── preload/
│   │   └── preload.ts        # Typed bridge → window.electronAPI
│   ├── renderer/             # React developer toolbox UI
│   │   └── src/
│   │       ├── app/          # Root layout
│   │       ├── components/   # UI + tool chrome
│   │       ├── modules/      # JSON, API, encoding, security, blockchain…
│   │       ├── pages/        # Dashboard, All Tools, Settings
│   │       ├── stores/       # Zustand app state
│   │       └── utils/        # Offline JSON / JWT / Base64 / hash helpers
│   └── shared/               # Tool catalog, types, IPC validators
├── tests/                    # Vitest + Playwright
├── resources/icons/          # Windows / Store icons
├── scripts/                  # Icon gen, MSIX pack
├── docs/                     # Store, packaging, privacy
├── electron-builder.store.json
└── package.json
```

Tool definitions live in `src/shared/constants/tools.ts`.  
Panel mapping lives in `src/renderer/src/modules/registry.tsx`.

---

## Security model

```mermaid
flowchart LR
  R[React renderer] -->|typed API only| P[Preload]
  P --> M[Electron main]
  M --> V{Validate IPC}
  V -->|fail| Err[Reject]
  V -->|ok| S[Service]
  S --> Out[Result to DevToolbox X UI]
```

- Clipboard-limited session permissions
- Production Content-Security-Policy
- External links open in the system browser
- Network layer validates schemes; private IPs blocked unless enabled
- Store identity stays in gitignored `store-identity.local.json`

Privacy: [docs/PRIVACY_POLICY.md](docs/PRIVACY_POLICY.md)

---

## Getting started

### Install DevToolbox X from Microsoft Store

1. Open **[DevToolbox X on Microsoft Store](https://apps.microsoft.com/detail/9MZHQ9ND0RL7)**
2. Click **Get** on Windows 10 or Windows 11 (x64)
3. Launch **DevToolbox X** from Start

Store ID: `9MZHQ9ND0RL7` · Developed by **Bannysukumar**

### Run the open-source Electron app from GitHub

```bash
git clone https://github.com/Bannysukumar/DevToolbox-X-Microsoft-app.git
cd DevToolbox-X-Microsoft-app
npm install
npm run electron:dev
```

**Requirements:** Windows 10/11 x64 · Node.js 20+ · npm 10+

---

## Scripts

| Command | Description |
|---|---|
| `npm run electron:dev` | Develop DevToolbox X (Vite + Electron) |
| `npm run build` | Typecheck + production build |
| `npm run electron:build` | Windows NSIS installer + portable EXE |
| `npm run electron:build:store` | Store-oriented electron-builder build |
| `npm run electron:build:msix` | Pack MSIX for Microsoft Store |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Playwright smoke tests |
| `npm run lint` | TypeScript checks |
| `npm run icons` | Regenerate Windows app icons |

---

## Packaging for Microsoft Store

```bash
npm run icons
npm run electron:build
npm run electron:build:msix
```

Artifacts go to `release/`. Store / MSIX docs:

- [docs/MICROSOFT_STORE.md](docs/MICROSOFT_STORE.md)
- [docs/MSIX_PACKAGING.md](docs/MSIX_PACKAGING.md)
- [docs/STORE_CHECKLIST.md](docs/STORE_CHECKLIST.md)
- [docs/PACKAGING_NOTES.md](docs/PACKAGING_NOTES.md)

Use real Partner Center identity only — never invent publisher IDs.

---

## Testing

```bash
npm test
```

Covers JSON formatter helpers, JWT / Base64 encoding, hashing & UUID, regex & URL parsing, SQL formatting, Ethereum helpers, and IPC validators.

---

## About Bannysukumar

**Bannysukumar** builds practical Windows software for developers.

- GitHub: [github.com/Bannysukumar](https://github.com/Bannysukumar)
- Product: **DevToolbox X** — offline developer toolbox on Microsoft Store
- Repo: [DevToolbox-X-Microsoft-app](https://github.com/Bannysukumar/DevToolbox-X-Microsoft-app)

Enjoy the app? **Star** the repository and **follow Bannysukumar** so more Windows developers can find this Electron React TypeScript toolbox.

---

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Prefer offline-first tools; mark internet tools with `requiresInternet: true`.

---

## License

MIT © [Bannysukumar](https://github.com/Bannysukumar) — creator of **DevToolbox X**, the offline Windows developer toolbox on Microsoft Store.
