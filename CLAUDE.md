# testrailjs

Node.js client for the TestRail API v2, published on npm as `testrailjs`.

## Commands
- `npm ci`: install exact versions. Where `~/.npm` is not writable, add `--cache "$TMPDIR/npm-cache"`.
- `npm test`, `npm run typecheck`, `npm run build` (output in `dist/`).
- `npm run check:package`: build, pack, install the package in a temporary folder, then load it with `import`, `require` and TypeScript.
- Release with `npm run release`, which runs every check first. Never run `npm publish` directly: `.npmrc` sets `ignore-scripts`, so no hook can stop a package without `dist/`.

## Layout
- `src/http.ts`: requests, authentication, paging, retries and errors.
- `src/client.ts`: the `TestRail` class and one method per endpoint.
- `src/types.ts`: response and filter types.
- `tests/client.test.ts`: Vitest with a stubbed `fetch`. `tests/server.test.ts`: the same client against local HTTP servers. No TestRail server needed.

## Conventions
- The build output is CommonJS (`"type": "commonjs"`), because Jest cannot load an ES module package by default. The package check guards this.
- No runtime dependencies. Dev dependencies are pinned to exact versions.
- Never turn off TLS verification, and never send credentials to a host other than the configured one.
- Retry only HTTP 429. Other failed writes may already have been saved.
