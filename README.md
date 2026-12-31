# testrailjs

Typed Node.js client for the [TestRail API (v2)](https://support.testrail.com/hc/en-us/articles/7077083596436-Introduction-to-the-TestRail-API). No runtime dependencies.

Version 1.0.0 is tested against simulated servers, not a live TestRail instance. Please [open an issue](https://github.com/jfcanaveral/testrailjs/issues) if something doesn't match.

## Install

```sh
npm install testrailjs
```

Needs Node.js 22.13 or later. Works with `import` and `require`. TypeScript projects that compile to CommonJS need `module` set to `node20` or `nodenext`.

## Use

```ts
import { TestRail } from 'testrailjs';

const testrail = new TestRail({
  url: 'https://example.testrail.io',
  user: 'qa@example.com',
  apiKey: process.env.TESTRAIL_API_KEY!,
});

const run = await testrail.runs.addRun(1, { name: 'Nightly', include_all: true });
await testrail.results.addResultsForCases(run.id, [
  { case_id: 101, status_id: 1 },
  { case_id: 102, status_id: 5, comment: 'Login button is missing' },
]);
await testrail.runs.closeRun(run.id);
```

`TestRail.fromEnv()` reads `TESTRAIL_URL`, `TESTRAIL_USER` and `TESTRAIL_API_KEY` (or `TESTRAIL_PASSWORD`) instead.

### Options

| Option | Default | |
|---|---|---|
| `url`, `user`, `apiKey` | required | `apiKey` can also be a password |
| `timeoutMs` | `30000` | Limit for each request, not counting retry waits |
| `maxRetries` | `3` | Retries when TestRail's rate limit is hit (HTTP 429). Each wait is at most about 2 minutes |
| `allowInsecureHttp` | `false` | Allow `http://`, which sends credentials unencrypted |
| `fetch` | global `fetch` | Replacement, e.g. for a proxy |

If your server uses a private certificate authority, set `NODE_EXTRA_CA_CERTS` to its certificate file.

### Methods

| | |
|---|---|
| `cases` | `getCase` `getCases` `addCase` `updateCase` `deleteCase` |
| `projects` | `getProject` `getProjects` `addProject` `updateProject` `deleteProject` |
| `results` | `getResults` `getResultsForCase` `getResultsForRun` `addResult` `addResultForCase` `addResults` `addResultsForCases` |
| `runs` | `getRun` `getRuns` `addRun` `updateRun` `closeRun` `deleteRun` |
| `suites` | `getSuite` `getSuites` `addSuite` `updateSuite` `deleteSuite` |
| `tests` | `getTest` `getTests` |

For other JSON endpoints, use the general methods:

```ts
await testrail.get('get_milestone/1');
await testrail.list('get_milestones/1', 'milestones'); // the second argument names the array in the response
await testrail.post('add_milestone/1', { name: 'Release 2.0' });
```

Do not build these paths from untrusted input; pass filters as the last argument. Attachments are not supported.

### Filters and paging

Filters go in the last argument. Arrays become comma-separated lists, and booleans become 1 or 0. Values are encoded for you.

```ts
await testrail.cases.getCases(1, { suite_id: 2, priority_id: [3, 4] }); // every page
await testrail.cases.getCases(1, { suite_id: 2, limit: 50, offset: 100 }); // only this page
```

TestRail limits the page size, so one page can hold fewer items than your `limit`. To get everything, leave out both `limit` and `offset`.

### Errors

An unsuccessful response throws a `TestRailError` with `status` and `body`. Network failures and timeouts throw the errors that `fetch` gives. Only rate-limited requests are retried, because after any other failure TestRail may already have saved the change.

## Upgrade from 0.0.x

**0.0.x turned off TLS certificate checks for your whole process.** When you upgrade:

- Change your TestRail password or API key, and any other secret the same process sent over HTTPS, if you ran 0.0.x on a network you do not fully trust.
- Remove 0.0.x everywhere, and any `NODE_TLS_REJECT_UNAUTHORIZED=0` of your own. Either one turns the checks off for this version too.
- Delete old `nKindler.log` files. They hold error responses from TestRail.

What changed:

- Create a client with `new TestRail({ ... })` or `TestRail.fromEnv()`. The module itself no longer has `cases`, `runs` and so on.
- TLS certificates are verified, and `http://` addresses need `allowInsecureHttp`.
- IDs must be numbers. Strings such as `'123'` throw a `TypeError`.
- Methods return parsed objects, not JSON strings: remove your `JSON.parse`.
- `getCases(projectId, suiteId, sectionId, filters)` is now `getCases(projectId, { suite_id, section_id, ...filters })`.
- `addResults` and `addResultsForCases` take the array itself, not `{ results: [...] }`.
- List methods return every page unless you pass `limit` or `offset`.
- Filter values are encoded, so do not encode them yourself.
- Redirects are reported as errors, not followed.
- Methods return native promises: use `.catch()` and `.finally()` instead of Q's `.fail()` and `.fin()`.
- Errors are `TestRailError` objects, not the string `received non-200 response`.
- Nothing is logged, and `nKindler.log` is no longer written.
- Fixed: `updateCase` always failed, `addResultForCase` called the wrong endpoint, and the section filter in `getCases` was ignored.

## License

[ISC](LICENSE)
