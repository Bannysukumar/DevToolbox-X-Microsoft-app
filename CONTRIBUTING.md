# Contributing to DevToolbox X

Thanks for helping improve **DevToolbox X** by **Bannysukumar**.

## Ways to contribute

- Star and share the repo: https://github.com/Bannysukumar/DevToolbox-X-Microsoft-app
- Follow the author: https://github.com/Bannysukumar
- Report bugs and request tools via GitHub Issues
- Submit pull requests for new offline utilities, docs, or tests

## Development

```bash
npm install
npm run electron:dev
npm test
npm run lint
```

## Guidelines

- Prefer offline-first tools; mark internet-dependent tools with `requiresInternet`
- Keep Electron security boundaries (`contextIsolation`, validated IPC)
- Do not commit secrets (`store-identity.local.json`, `.env`, Partner Center cookies)
- Match existing TypeScript + React patterns under `src/`

## Pull requests

1. Fork the repository
2. Create a focused branch
3. Add tests when changing shared helpers
4. Open a PR describing the change and why it helps developers
