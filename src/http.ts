import type { Fields, Filters } from './types.js';

const API = 'index.php?/api/v2/';
const MAX_RETRY_DELAY_MS = 120_000;

export interface ClientOptions {
  /** Address of the TestRail instance, e.g. `https://example.testrail.io`. */
  url: string;
  user: string;
  /** API key (recommended) or password. */
  apiKey: string;
  /** Time limit for each request in milliseconds. Default 30000. */
  timeoutMs?: number;
  /** How often to retry a rate-limited (429) request. Default 3. */
  maxRetries?: number;
  /** Allow `http://`, which sends the credentials unencrypted. Default false. */
  allowInsecureHttp?: boolean;
  /** Replacement for the global `fetch`, e.g. for a proxy or tests. */
  fetch?: typeof fetch;
}

/** TestRail answered with something other than a usable success response. */
export class TestRailError extends Error {
  override name = 'TestRailError';

  constructor(
    message: string,
    readonly status: number,
    /** Parsed JSON body, or the raw text if it was not JSON. */
    readonly body: unknown,
  ) {
    super(message);
  }
}

export class Http {
  readonly #base: string;
  readonly #authorization: string;
  readonly #timeoutMs: number;
  readonly #maxRetries: number;
  readonly #fetch: typeof fetch;

  constructor(options: ClientOptions) {
    const { url, user, apiKey } = options;
    if (!url || !user || !apiKey) throw new TypeError('url, user and apiKey are required');

    const { protocol, username, password, search, hash } = new URL(url);
    if (protocol !== 'https:' && !(protocol === 'http:' && options.allowInsecureHttp)) {
      throw new TypeError('url must use https (or http with allowInsecureHttp)');
    }
    if (username || password || search || hash) {
      throw new TypeError('url must not contain credentials, a query or a fragment');
    }

    this.#base = `${url.replace(/\/+$/, '')}/${API}`;
    this.#authorization = `Basic ${Buffer.from(`${user}:${apiKey}`).toString('base64')}`;
    this.#timeoutMs = options.timeoutMs ?? 30_000;
    this.#maxRetries = options.maxRetries ?? 3;
    this.#fetch = options.fetch ?? globalThis.fetch;
  }

  get<T>(path: string, filters?: Filters): Promise<T> {
    return this.#send('GET', path + query(filters)) as Promise<T>;
  }

  post<T>(path: string, fields?: Fields): Promise<T> {
    return this.#send('POST', path, fields) as Promise<T>;
  }

  /** GET a list. `key` names the array in a paged response, e.g. `cases`. */
  async list<T>(path: string, key: string, filters?: Filters): Promise<T[]> {
    const onePage = filters?.limit !== undefined || filters?.offset !== undefined;
    const items: T[] = [];
    const seen = new Set<string>();
    let next: string | undefined = path + query(filters);

    while (next !== undefined) {
      seen.add(next);
      const page = await this.#send('GET', next);
      for (const item of itemsOf<T>(page, key)) items.push(item);
      next = onePage ? undefined : nextPath(page);
      if (next !== undefined && seen.has(next)) {
        throw new TestRailError(`TestRail repeated the page ${next}`, 200, page);
      }
    }
    return items;
  }

  async #send(method: 'GET' | 'POST', path: string, fields?: Fields): Promise<unknown> {
    for (let attempt = 0; ; attempt++) {
      const response = await this.#fetch(this.#base + path, {
        method,
        headers: { Authorization: this.#authorization, 'Content-Type': 'application/json' },
        // A followed redirect would turn a POST into a GET, so report it instead.
        redirect: 'manual',
        signal: AbortSignal.timeout(this.#timeoutMs),
        ...(method === 'POST' && { body: JSON.stringify(fields ?? {}) }),
      });
      const text = await response.text();

      if (response.status === 429 && attempt < this.#maxRetries) {
        const delay = retryDelay(response.headers.get('retry-after'), attempt);
        if (delay <= MAX_RETRY_DELAY_MS) {
          await new Promise((resolve) => setTimeout(resolve, delay));
          continue;
        }
      }

      const { json, body } = parse(text);
      const endpoint = `${method} ${path.split('&')[0]}`;
      if (!response.ok) {
        const detail = isObject(body) && typeof body.error === 'string' ? `: ${body.error}` : '';
        throw new TestRailError(`${endpoint} failed with HTTP ${response.status}${detail}`, response.status, body);
      }
      if (!json) {
        throw new TestRailError(`${endpoint} did not return JSON; check the url`, response.status, body);
      }
      return body;
    }
  }
}

/** Checks an ID before it goes into a path. */
export function id(value: number): number {
  if (!Number.isSafeInteger(value) || value <= 0) {
    throw new TypeError(`Expected a positive integer ID, got ${String(value)}`);
  }
  return value;
}

export function itemsOf<T>(body: unknown, key: string): T[] {
  // TestRail before 6.7, and endpoints without paging, return a bare array.
  const items = isObject(body) ? body[key] : body;
  if (!Array.isArray(items)) throw new TestRailError(`Expected a list of ${key}`, 200, body);
  return items as T[];
}

function nextPath(page: unknown): string | undefined {
  const links = isObject(page) ? page._links : undefined;
  const next = isObject(links) ? links.next : undefined;
  if (next === null || next === undefined) return undefined;
  // Keep only the API path, so the credentials always go to the configured host.
  const path = typeof next === 'string' ? next.split('api/v2/')[1] : undefined;
  if (!path) throw new TestRailError('TestRail returned an unusable next page link', 200, page);
  return path;
}

function query(filters: Filters = {}): string {
  let result = '';
  for (const [name, value] of Object.entries(filters)) {
    if (value === undefined) continue;
    const values = Array.isArray(value) ? value : [typeof value === 'boolean' ? Number(value) : value];
    // TestRail paths already follow a "?", so every filter starts with "&".
    result += `&${encodeURIComponent(name)}=${values.map((v) => encodeURIComponent(String(v))).join(',')}`;
  }
  return result;
}

function retryDelay(retryAfter: string | null, attempt: number): number {
  const seconds = retryAfter ? Number(retryAfter) : NaN;
  return seconds >= 0 ? seconds * 1000 : 1000 * 2 ** attempt;
}

function parse(text: string): { json: boolean; body: unknown } {
  if (text.trim() === '') return { json: true, body: undefined };
  try {
    return { json: true, body: JSON.parse(text) };
  } catch {
    return { json: false, body: text };
  }
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
