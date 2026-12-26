import { ChildProcess } from 'child_process';
import { randomUUID } from 'crypto';
import { createServer, Server } from 'http';
import { gunzipSync } from 'zlib';
import { findFreePort, listen, startApi, waitUntilRunning } from './start-api';

/** What we get to know about an error, and what stays private. */
const run = randomUUID().slice(0, 8);
const password = `private-${run}`;
const email = `monitored-${run}@example.com`;
const servers: ChildProcess[] = [];
let reports: string;
let sentry: Server;

/** Just enough of Sentry to receive reports. */
const createFakeSentry = () =>
  createServer(async (request, response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    const body = Buffer.concat(chunks);
    reports += request.headers['content-encoding'] === 'gzip' ? gunzipSync(body).toString() : body.toString();
    response.end('{}');
  });

async function start(env: Record<string, string>) {
  const port = await findFreePort();
  const process = startApi({ PORT: String(port), ...env });
  servers.push(process);
  let output = '';
  process.stdout!.on('data', (chunk) => (output += chunk));
  process.stderr!.on('data', (chunk) => (output += chunk));
  await waitUntilRunning(process);
  const address = `http://127.0.0.1:${port}/api/v1`;
  const register = (name: string, email: string) =>
    fetch(`${address}/auth/register?hint=${email}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
  return { address, register, getOutput: () => output };
}

const production = {
  NODE_ENV: 'production',
  FRONTEND_URL: 'https://app.example.com',
  ALLOWED_ORIGINS: 'https://app.example.com',
  API_URL: 'https://api.example.com',
  SMTP_URL: 'smtps://mail.example.com',
};

/** Postgres cannot store this character, and no check of ours expects it. */
const BREAKS = 'Ann\u0000Lee';

const waitFor = async (check: () => boolean) => {
  for (let i = 0; i < 100 && !check(); i++) await new Promise((resolve) => setTimeout(resolve, 50));
  expect(check()).toBe(true);
};

describe('monitoring', () => {
  beforeEach(() => {
    reports = '';
    sentry = createFakeSentry();
  });
  afterEach(() => {
    servers.splice(0).forEach((server) => server.kill('SIGKILL'));
    sentry.close();
  });

  it('reports an unexpected error with its number, and without anything personal', async () => {
    const api = await start({ ...production, SENTRY_DSN: `http://key@127.0.0.1:${await listen(sentry)}/1` });
    const response = await api.register(BREAKS, email);
    expect(response.status).toBe(500);
    const id = response.headers.get('x-request-id')!;
    expect(id).toMatch(/^[0-9a-f]{12}$/);
    await waitFor(() => reports.includes(id));
    expect(reports).toContain('"stacktrace"');
    expect(reports).not.toContain(email);
    expect(reports).not.toContain(password);
    expect(reports).not.toContain('Lee');
    // Sentry must not store network addresses either.
    expect(reports).not.toContain('"infer_ip":"auto"');

    // One line for the request, which a log service can search.
    const lines = api.getOutput().split('\n').filter((line) => line.startsWith('{')).map((line) => JSON.parse(line));
    expect(lines).toContainEqual(
      expect.objectContaining({ context: 'Request', method: 'POST', path: '/api/v1/auth/register', status: 500, ms: expect.any(Number), requestId: id }),
    );
    expect(JSON.stringify(lines.filter(({ context }) => context === 'Request'))).not.toContain(email);

    // A mistake of the visitor is no error of ours.
    reports = '';
    expect((await fetch(`${api.address}/projects`)).status).toBe(401);
    expect((await api.register('Ann', 'not-an-address')).status).toBe(400);
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(reports).toBe('');
  }, 30_000);

  it('sends nothing anywhere without the setting', async () => {
    await listen(sentry);
    const api = await start({ SENTRY_DSN: undefined as unknown as string });
    expect((await api.register(BREAKS, email)).status).toBe(500);
    await new Promise((resolve) => setTimeout(resolve, 500));
    expect(reports).toBe('');
  }, 30_000);
});
