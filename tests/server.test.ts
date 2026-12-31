import { createServer, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, expect, it, vi } from 'vitest';
import { TestRail } from '../src/index.js';

const servers: Server[] = [];

async function listen(handler: RequestListener): Promise<string> {
  const server = createServer(handler).listen(0, '127.0.0.1');
  servers.push(server);
  await new Promise((resolve) => server.once('listening', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

const connect = (url: string) => new TestRail({ url, user: 'u', apiKey: 'k', allowInsecureHttp: true });

afterEach(() => {
  vi.restoreAllMocks();
  for (const server of servers.splice(0)) server.close();
});

it('sends the same request again after a 429, to an address with a subfolder', async () => {
  vi.spyOn(Math, 'random').mockReturnValue(0);
  const received: string[] = [];
  const url = await listen((request, response) => {
    let body = '';
    request.setEncoding('utf8');
    request.on('data', (chunk) => (body += chunk));
    request.on('end', () => {
      received.push(`${request.method} ${request.url} ${request.headers.authorization} ${body}`);
      if (received.length === 1) response.writeHead(429, { 'Retry-After': '0' }).end();
      else response.end('{"id":1}');
    });
  });

  expect(await connect(`${url}/testrail//`).runs.addRun(1, { name: 'é' })).toEqual({ id: 1 });
  const expected = 'POST /testrail/index.php?/api/v2/add_run/1 Basic dTpr {"name":"é"}';
  expect(received).toEqual([expected, expected]);
});

it('does not follow a redirect to another server', async () => {
  let reached = 0;
  const other = await listen((_request, response) => {
    reached++;
    response.end('{}');
  });
  const url = await listen((_request, response) => response.writeHead(302, { Location: other }).end());

  await expect(connect(url).runs.getRun(1)).rejects.toMatchObject({ status: 302 });
  await expect(connect(url).runs.addRun(1, {})).rejects.toMatchObject({ status: 302 });
  expect(reached).toBe(0);
});
