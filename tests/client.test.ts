import { inspect } from 'node:util';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TestRail, TestRailError, type ClientOptions } from '../src/index.js';

const BASE = 'https://example.testrail.io/index.php?/api/v2/';

type Reply = { status?: number; body?: unknown; headers?: Record<string, string> } | Error;

/** A client whose server gives these replies in order. */
function setup(replies: Reply[] = [{}], options: Partial<ClientOptions> = {}) {
  const calls: { method: string; path: string; body: unknown; init: RequestInit }[] = [];
  const client = new TestRail({
    url: 'https://example.testrail.io',
    user: 'qa@example.com',
    apiKey: 'secret-key',
    fetch: async (input, init = {}) => {
      const url = String(input);
      expect(url.startsWith(BASE)).toBe(true);
      const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ method: init.method ?? 'GET', path: url.slice(BASE.length), body, init });
      const reply = replies[calls.length - 1];
      if (!reply) throw new Error(`Unexpected request: ${url}`);
      if (reply instanceof Error) throw reply;
      const text = typeof reply.body === 'string' ? reply.body : JSON.stringify(reply.body);
      return new Response(text, { status: reply.status ?? 200, headers: reply.headers });
    },
    ...options,
  });
  return { client, calls };
}

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe('endpoints', () => {
  const f = { name: 'x' };
  const table: [string, (c: TestRail) => Promise<unknown>, string, string, unknown?][] = [
    ['getCase', (c) => c.cases.getCase(1), 'GET', 'get_case/1'],
    ['getCases', (c) => c.cases.getCases(1), 'GET', 'get_cases/1'],
    ['addCase', (c) => c.cases.addCase(1, f), 'POST', 'add_case/1', f],
    ['updateCase', (c) => c.cases.updateCase(1, f), 'POST', 'update_case/1', f],
    ['deleteCase', (c) => c.cases.deleteCase(1), 'POST', 'delete_case/1', {}],
    ['getProject', (c) => c.projects.getProject(1), 'GET', 'get_project/1'],
    ['getProjects', (c) => c.projects.getProjects(), 'GET', 'get_projects'],
    ['addProject', (c) => c.projects.addProject(f), 'POST', 'add_project', f],
    ['updateProject', (c) => c.projects.updateProject(1, f), 'POST', 'update_project/1', f],
    ['deleteProject', (c) => c.projects.deleteProject(1), 'POST', 'delete_project/1', {}],
    ['getResults', (c) => c.results.getResults(1), 'GET', 'get_results/1'],
    ['getResultsForCase', (c) => c.results.getResultsForCase(1, 2), 'GET', 'get_results_for_case/1/2'],
    ['getResultsForRun', (c) => c.results.getResultsForRun(1), 'GET', 'get_results_for_run/1'],
    ['addResult', (c) => c.results.addResult(1, f), 'POST', 'add_result/1', f],
    ['addResultForCase', (c) => c.results.addResultForCase(1, 2, f), 'POST', 'add_result_for_case/1/2', f],
    ['addResults', (c) => c.results.addResults(1, [f]), 'POST', 'add_results/1', { results: [f] }],
    ['addResultsForCases', (c) => c.results.addResultsForCases(1, [f]), 'POST', 'add_results_for_cases/1', { results: [f] }],
    ['getRun', (c) => c.runs.getRun(1), 'GET', 'get_run/1'],
    ['getRuns', (c) => c.runs.getRuns(1), 'GET', 'get_runs/1'],
    ['addRun', (c) => c.runs.addRun(1, f), 'POST', 'add_run/1', f],
    ['updateRun', (c) => c.runs.updateRun(1, f), 'POST', 'update_run/1', f],
    ['closeRun', (c) => c.runs.closeRun(1), 'POST', 'close_run/1', {}],
    ['deleteRun', (c) => c.runs.deleteRun(1), 'POST', 'delete_run/1', {}],
    ['getSuite', (c) => c.suites.getSuite(1), 'GET', 'get_suite/1'],
    ['getSuites', (c) => c.suites.getSuites(1), 'GET', 'get_suites/1'],
    ['addSuite', (c) => c.suites.addSuite(1, f), 'POST', 'add_suite/1', f],
    ['updateSuite', (c) => c.suites.updateSuite(1, f), 'POST', 'update_suite/1', f],
    ['deleteSuite', (c) => c.suites.deleteSuite(1), 'POST', 'delete_suite/1', {}],
    ['getTest', (c) => c.tests.getTest(1), 'GET', 'get_test/1'],
    ['getTests', (c) => c.tests.getTests(1), 'GET', 'get_tests/1'],
    ['get', (c) => c.get('get_milestone/1'), 'GET', 'get_milestone/1'],
    ['list', (c) => c.list('get_milestones/1', 'milestones'), 'GET', 'get_milestones/1'],
    ['post', (c) => c.post('add_milestone/1', f), 'POST', 'add_milestone/1', f],
  ];

  it.each(table)('%s', async (_name, call, method, path, body) => {
    const { client, calls } = setup([{ body: [] }]);
    await call(client);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ method, path });
    expect(calls[0]!.body).toEqual(body);
  });
});

describe('every list method', () => {
  const filters = { created_by: 5 };
  const table: [string, string, (c: TestRail) => Promise<unknown>][] = [
    ['get_cases/1', 'cases', (c) => c.cases.getCases(1, filters)],
    ['get_projects', 'projects', (c) => c.projects.getProjects(filters)],
    ['get_results/1', 'results', (c) => c.results.getResults(1, filters)],
    ['get_results_for_case/1/2', 'results', (c) => c.results.getResultsForCase(1, 2, filters)],
    ['get_results_for_run/1', 'results', (c) => c.results.getResultsForRun(1, filters)],
    ['get_runs/1', 'runs', (c) => c.runs.getRuns(1, filters)],
    ['get_suites/1', 'suites', (c) => c.suites.getSuites(1, filters)],
    ['get_tests/1', 'tests', (c) => c.tests.getTests(1, filters)],
    ['get_milestones/1', 'milestones', (c) => c.list('get_milestones/1', 'milestones', filters)],
  ];

  it.each(table)('%s reads a paged response and sends filters', async (path, key, call) => {
    const { client, calls } = setup([{ body: { _links: { next: null }, [key]: [{ id: 7 }] } }]);
    expect(await call(client)).toEqual([{ id: 7 }]);
    expect(calls[0]!.path).toBe(`${path}&created_by=5`);
  });

  it.each(['addResults', 'addResultsForCases'] as const)('%s reads a paged response', async (method) => {
    const { client } = setup([{ body: { results: [{ id: 7 }] } }]);
    expect(await client.results[method](1, [])).toEqual([{ id: 7 }]);
  });
});

describe('IDs', () => {
  const bad = '1&x=2' as never;
  const table: [string, (c: TestRail) => Promise<unknown>][] = [
    ['getCase', (c) => c.cases.getCase(bad)],
    ['getCases', (c) => c.cases.getCases(bad)],
    ['addCase', (c) => c.cases.addCase(bad, {})],
    ['updateCase', (c) => c.cases.updateCase(bad, {})],
    ['deleteCase', (c) => c.cases.deleteCase(bad)],
    ['getProject', (c) => c.projects.getProject(bad)],
    ['updateProject', (c) => c.projects.updateProject(bad, {})],
    ['deleteProject', (c) => c.projects.deleteProject(bad)],
    ['getResults', (c) => c.results.getResults(bad)],
    ['getResultsForCase, run', (c) => c.results.getResultsForCase(bad, 1)],
    ['getResultsForCase, case', (c) => c.results.getResultsForCase(1, bad)],
    ['getResultsForRun', (c) => c.results.getResultsForRun(bad)],
    ['addResult', (c) => c.results.addResult(bad, {})],
    ['addResultForCase, run', (c) => c.results.addResultForCase(bad, 1, {})],
    ['addResultForCase, case', (c) => c.results.addResultForCase(1, bad, {})],
    ['addResults', (c) => c.results.addResults(bad, [])],
    ['addResultsForCases', (c) => c.results.addResultsForCases(bad, [])],
    ['getRun', (c) => c.runs.getRun(bad)],
    ['getRuns', (c) => c.runs.getRuns(bad)],
    ['addRun', (c) => c.runs.addRun(bad, {})],
    ['updateRun', (c) => c.runs.updateRun(bad, {})],
    ['closeRun', (c) => c.runs.closeRun(bad)],
    ['deleteRun', (c) => c.runs.deleteRun(bad)],
    ['getSuite', (c) => c.suites.getSuite(bad)],
    ['getSuites', (c) => c.suites.getSuites(bad)],
    ['addSuite', (c) => c.suites.addSuite(bad, {})],
    ['updateSuite', (c) => c.suites.updateSuite(bad, {})],
    ['deleteSuite', (c) => c.suites.deleteSuite(bad)],
    ['getTest', (c) => c.tests.getTest(bad)],
    ['getTests', (c) => c.tests.getTests(bad)],
  ];

  it.each(table)('%s rejects a malformed ID without a request', async (_name, call) => {
    const { client, calls } = setup();
    await expect(call(client)).rejects.toThrow(TypeError);
    expect(calls).toHaveLength(0);
  });

  it.each([0, -1, 1.5, NaN, 2 ** 53, '123' as never])('rejects %s', async (value) => {
    const { client, calls } = setup();
    await expect(client.runs.getRun(value)).rejects.toThrow(`got ${typeof value} ${value}`);
    expect(calls).toHaveLength(0);
  });
});

describe('requests', () => {
  it('sends basic auth and JSON headers', async () => {
    const { client, calls } = setup();
    await client.runs.getRun(1);
    expect(calls[0]!.init.headers).toEqual({
      Authorization: `Basic ${Buffer.from('qa@example.com:secret-key').toString('base64')}`,
      'Content-Type': 'application/json',
    });
  });

  it('encodes filters and skips undefined ones', async () => {
    const { client, calls } = setup([{ body: [] }]);
    await client.cases.getCases(1, {
      suite_id: 2, section_id: undefined, priority_id: [3, 4], is_completed: false, filter: 'a&b=c',
    });
    expect(calls[0]!.path).toBe('get_cases/1&suite_id=2&priority_id=3,4&is_completed=0&filter=a%26b%3Dc');
  });

  it('does not carry a body over to the next request', async () => {
    const { client, calls } = setup([{}, {}]);
    await client.runs.addRun(1, { name: 'x' });
    await client.runs.getRun(1);
    expect(calls[1]!.init.body).toBeUndefined();
  });

  it('encodes filter names and list items', async () => {
    const { client, calls } = setup([{ body: [] }]);
    await client.runs.getRuns(1, { 'a&b': true, c: ['x&y', 'z'] });
    expect(calls[0]!.path).toBe('get_runs/1&a%26b=1&c=x%26y,z');
  });

  it('sends filters with the general get method', async () => {
    const { client, calls } = setup();
    await client.get('get_x/1', { created_by: 5 });
    expect(calls[0]!.path).toBe('get_x/1&created_by=5');
  });

  it.each([null, NaN, {}, [], [null]])('rejects the filter value %o', async (value) => {
    const { client, calls } = setup();
    await expect(client.runs.getRuns(1, { created_by: value })).rejects.toThrow('Filter created_by');
    await expect(client.get('get_x/1', { created_by: value })).rejects.toThrow('Filter created_by');
    expect(calls).toHaveLength(0);
  });

  it('accepts values typed with an interface, and read-only lists', async () => {
    interface NewResult { case_id: number; status_id: number }
    interface RunFilters { is_completed: boolean }
    const entries: readonly NewResult[] = [{ case_id: 1, status_id: 1 }];
    const filters: RunFilters = { is_completed: true };
    const { client, calls } = setup([{ body: [] }, { body: [] }]);
    await client.results.addResultsForCases(1, entries);
    await client.runs.getRuns(1, filters);
    expect(calls[0]!.body).toEqual({ results: entries });
    expect(calls[1]!.path).toBe('get_runs/1&is_completed=1');
  });

  it('times out', async () => {
    const { client } = setup([], {
      timeoutMs: 5,
      fetch: (_url, init) =>
        new Promise((_resolve, reject) => {
          init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason));
        }),
    });
    await expect(client.runs.getRun(1)).rejects.toMatchObject({ name: 'TimeoutError' });
  });
});

describe('paging', () => {
  const page = (ids: number[], next: string | null) => ({
    body: { offset: 0, limit: 2, size: ids.length, _links: { next, prev: null }, cases: ids.map((id) => ({ id })) },
  });

  it('follows next links to the end', async () => {
    const { client, calls } = setup([page([1, 2], '/api/v2/get_cases/1&limit=2&offset=2'), page([3], null)]);
    expect((await client.cases.getCases(1)).map((c) => c.id)).toEqual([1, 2, 3]);
    expect(calls[1]!.path).toBe('get_cases/1&limit=2&offset=2');
  });

  it.each([{ limit: 2 }, { offset: 0 }])('returns one page for %o', async (filters) => {
    const { client, calls } = setup([page([1, 2], '/api/v2/get_cases/1&limit=2&offset=2')]);
    expect(await client.cases.getCases(1, filters)).toHaveLength(2);
    expect(calls).toHaveLength(1);
  });

  it('never sends credentials to another host', async () => {
    // setup() fails the test if a request leaves the configured host.
    const { client, calls } = setup([page([1], 'https://evil.example/api/v2/get_cases/1&offset=1'), page([2], null)]);
    await client.cases.getCases(1);
    expect(calls).toHaveLength(2);
  });

  it('stops when the server repeats a page', async () => {
    const { client } = setup([page([1], '/api/v2/get_cases/1')]);
    await expect(client.cases.getCases(1)).rejects.toThrow('repeated the page');
  });

  it('stops a server that never ends the list', async () => {
    let requests = 0;
    const { client } = setup([], {
      fetch: async () => {
        requests++;
        return new Response(JSON.stringify({ cases: [], _links: { next: `/api/v2/get_cases/1&offset=${requests}` } }));
      },
    });
    await expect(client.cases.getCases(1)).rejects.toThrow('more than 10000 pages');
    expect(requests).toBe(10_000);
  });

  it('rejects an unusable next link instead of returning part of the list', async () => {
    const { client } = setup([page([1], '/nope')]);
    await expect(client.cases.getCases(1)).rejects.toThrow('unusable next page link');
  });

  it('rejects a response without the list', async () => {
    const { client } = setup([{ body: { runs: [] } }]);
    await expect(client.cases.getCases(1)).rejects.toThrow('Expected a list of cases');
  });
});

describe('responses', () => {
  it('returns undefined for an empty body', async () => {
    const { client } = setup([{ body: '' }]);
    expect(await client.cases.deleteCase(1)).toBeUndefined();
  });

  it('reports the status and the message from TestRail', async () => {
    const { client } = setup([{ status: 400, body: { error: 'Field :case_id is not valid' } }]);
    const error = await client.cases.getCase(1).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(TestRailError);
    expect(error).toMatchObject({
      status: 400,
      message: 'GET get_case/1 failed with HTTP 400: Field :case_id is not valid',
      body: { error: 'Field :case_id is not valid' },
    });
  });

  it('reports redirects and HTML pages as errors', async () => {
    const { client, calls } = setup([{ status: 302 }, { body: '<html>Log in</html>' }]);
    await expect(client.runs.addRun(1, {})).rejects.toMatchObject({ status: 302 });
    await expect(client.runs.getRun(1)).rejects.toThrow('did not return JSON');
    expect(calls[0]!.init.redirect).toBe('manual');
  });

  it.each([200, 502])('keeps the text of an HTML page with status %i', async (status) => {
    const { client } = setup([{ status, body: '<html>Bad</html>' }]);
    await expect(client.runs.getRun(1)).rejects.toMatchObject({ status, body: '<html>Bad</html>' });
  });

  it.each([new TypeError('fetch failed'), { status: 500 }, { status: 502 }, { status: 503 }, { status: 504 }])(
    'never repeats a write that may have been saved: %o',
    async (reply) => {
      const { client, calls } = setup([reply, {}]);
      await expect(client.results.addResult(1, {})).rejects.toThrow();
      expect(calls).toHaveLength(1);
    },
  );
});

describe('rate limits', () => {
  it('waits for Retry-After, then tries again', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0);
    const { client, calls } = setup([{ status: 429, headers: { 'Retry-After': '7' } }, { body: { id: 1 } }]);
    const run = client.runs.getRun(1);
    await vi.advanceTimersByTimeAsync(6_999);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(await run).toEqual({ id: 1 });
  });

  it('adds up to a second, so that clients do not retry together', async () => {
    vi.useFakeTimers();
    vi.spyOn(Math, 'random').mockReturnValue(0.5);
    const { client, calls } = setup([{ status: 429, headers: { 'Retry-After': '7' } }, {}]);
    const run = client.runs.getRun(1);
    await vi.advanceTimersByTimeAsync(7_499);
    expect(calls).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    await run;
    expect(calls).toHaveLength(2);
  });

  it.each([undefined, { 'Retry-After': 'Wed, 21 Oct 2026 07:28:00 GMT' }])(
    'doubles the wait, up to 2 minutes, without a usable Retry-After: %o',
    async (headers) => {
      vi.useFakeTimers();
      vi.spyOn(Math, 'random').mockReturnValue(0);
      const { client, calls } = setup([...Array(9).fill({ status: 429, headers }), {}], { maxRetries: 9 });
      const run = client.runs.addRun(1, {});
      const waits = [1, 2, 4, 8, 16, 32, 64, 120, 120];
      for (const [i, seconds] of waits.entries()) {
        await vi.advanceTimersByTimeAsync(seconds * 1000 - 1);
        expect(calls).toHaveLength(i + 1);
        await vi.advanceTimersByTimeAsync(1);
        expect(calls).toHaveLength(i + 2);
      }
      await run;
    },
  );

  it('gives up after maxRetries', async () => {
    vi.useFakeTimers();
    const { client, calls } = setup([{ status: 429 }, { status: 429 }, { status: 429 }], { maxRetries: 2 });
    const run = expect(client.runs.getRun(1)).rejects.toMatchObject({ status: 429 });
    await vi.runAllTimersAsync();
    await run;
    expect(calls).toHaveLength(3);
  });

  it('accepts a Retry-After of two minutes and refuses more', async () => {
    vi.useFakeTimers();
    const accepted = setup([{ status: 429, headers: { 'Retry-After': '120' } }, {}]);
    const run = accepted.client.runs.getRun(1);
    await vi.runAllTimersAsync();
    await run;
    expect(accepted.calls).toHaveLength(2);

    const refused = setup([{ status: 429, headers: { 'Retry-After': '121' } }]);
    await expect(refused.client.runs.getRun(1)).rejects.toMatchObject({ status: 429 });
    expect(refused.calls).toHaveLength(1);
  });
});

describe('credentials', () => {
  it.each<Reply>([
    { status: 401, body: { error: 'Authentication failed' } },
    { body: '<html>Log in</html>' },
    new TypeError('fetch failed'),
  ])('stay out of errors, the client and the console: %o', async (reply) => {
    const spies = (['log', 'info', 'warn', 'error', 'debug'] as const).map((m) =>
      vi.spyOn(console, m).mockImplementation(() => {}),
    );
    const { client } = setup([reply]);
    const error = await client.runs.getRun(1).catch((e: unknown) => e);
    const shown = inspect([error, client], { depth: 10, showHidden: true });
    expect(shown).not.toContain('secret-key');
    expect(shown).not.toContain('Basic ');
    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
  });

  it.each(['https://me:pa#ss-SECRET@example.testrail.io', 'https://u:SECRET@host:99999', 'SECRET', 'https://u:SECRET@host'])(
    'stay out of the error for an unusable url',
    (url) => {
      let error: unknown;
      try {
        setup([], { url });
      } catch (e) {
        error = e;
      }
      expect(error).toBeInstanceOf(TypeError);
      expect(inspect(error, { showHidden: true })).not.toContain('SECRET');
    },
  );
});

describe('configuration', () => {
  const create = (options: Partial<ClientOptions>) => () => setup([], options);

  it('requires https unless told otherwise', () => {
    expect(create({ url: 'http://testrail.local' })).toThrow('https');
    expect(create({ url: 'http://testrail.local', allowInsecureHttp: true })).not.toThrow();
    expect(create({ url: 'ftp://testrail.local', allowInsecureHttp: true })).toThrow('https');
  });

  it('rejects missing or unusable settings', () => {
    expect(create({ apiKey: '' })).toThrow('required');
    expect(create({ url: 'https://u:p@example.testrail.io' })).toThrow('credentials');
    expect(create({ user: '' })).toThrow('required');
    expect(create({ url: 'https://u@example.testrail.io' })).toThrow('credentials');
    expect(create({ url: 'https://example.testrail.io/?x=1' })).toThrow('query');
    expect(create({ url: 'https://example.testrail.io/#' })).toThrow('fragment');
  });

  it('accepts a trailing slash', async () => {
    const { client, calls } = setup([{}], { url: 'https://example.testrail.io/' });
    await client.runs.getRun(1);
    expect(calls[0]!.path).toBe('get_run/1');
  });

  it('reads the environment, including the old password variable', async () => {
    vi.stubEnv('TESTRAIL_URL', 'https://example.testrail.io');
    vi.stubEnv('TESTRAIL_USER', 'u');
    vi.stubEnv('TESTRAIL_API_KEY', '');
    vi.stubEnv('TESTRAIL_PASSWORD', '');
    expect(() => TestRail.fromEnv()).toThrow('TESTRAIL_API_KEY');

    vi.stubEnv('TESTRAIL_PASSWORD', 'p');
    const fetch = vi.fn(async (_url: unknown, _init?: RequestInit) => new Response('{}'));
    await TestRail.fromEnv({ fetch: fetch as typeof globalThis.fetch }).runs.getRun(1);
    expect(fetch.mock.calls[0]![1]!.headers).toMatchObject({
      Authorization: `Basic ${Buffer.from('u:p').toString('base64')}`,
    });
  });

  it('prefers the API key, and passes the other options on', async () => {
    vi.stubEnv('TESTRAIL_URL', 'https://env.example');
    vi.stubEnv('TESTRAIL_USER', 'ü');
    vi.stubEnv('TESTRAIL_API_KEY', 'k');
    vi.stubEnv('TESTRAIL_PASSWORD', 'p');
    const fetch = vi.fn(async (_url: unknown, _init?: RequestInit) => new Response('{}', { status: 429 }));
    const client = TestRail.fromEnv({ fetch: fetch as typeof globalThis.fetch, maxRetries: 0 });
    await expect(client.runs.getRun(1)).rejects.toMatchObject({ status: 429 });
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0]![0]).toBe('https://env.example/index.php?/api/v2/get_run/1');
    expect(fetch.mock.calls[0]![1]!.headers).toMatchObject({
      Authorization: `Basic ${Buffer.from('ü:k').toString('base64')}`,
    });
  });

  it('leaves TLS verification on', () => {
    expect(process.env.NODE_TLS_REJECT_UNAUTHORIZED).toBeUndefined();
  });
});
