# testrailjs

Node.js client for the TestRail API v2, published on npm as `testrailjs`.

## Commands
- `npm ci`: install exact versions. Where `~/.npm` is not writable, add `--cache "$TMPDIR/npm-cache"`.
- `npm test`, `npm run typecheck`, `npm run build` (output in `dist/`).
- Release: run `npm run build` before `npm publish`. `.npmrc` sets `ignore-scripts`, so a `prepublishOnly` script would not run.

## Layout
- `src/http.ts`: requests, authentication, paging, retries and errors.
- `src/client.ts`: the `TestRail` class and one method per endpoint.
- `src/types.ts`: response and filter types.
- `tests/`: Vitest with a stubbed `fetch`; no TestRail server needed.

## Conventions
- No runtime dependencies. Dev dependencies are pinned to exact versions.
- Never turn off TLS verification, and never send credentials to a host other than the configured one.
- Retry only HTTP 429. Other failed writes may already have been saved.
