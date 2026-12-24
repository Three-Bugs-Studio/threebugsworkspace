import { ChildProcess, spawn } from 'child_process';
import { randomUUID } from 'crypto';
import { AddressInfo, createServer, Server } from 'net';
import { io } from 'socket.io-client';

/**
 * Runs the built server (dist/main.js) against a real Postgres and talks to it over HTTP, like a client does.
 * It creates users and never cleans up, so it only accepts a database named on purpose for it.
 */
const databaseUrl = process.env.E2E_DATABASE_URL;
if (!databaseUrl) throw new Error('Set E2E_DATABASE_URL to a throwaway, migrated Postgres database');

const run = randomUUID().slice(0, 8);
const mails: string[] = [];
let smtp: Server;
let api: ChildProcess;
let base: string;

interface Session {
  token: string;
  cookie: string;
  user: { id: string; email: string; role: string; organizationId: string };
}

const listen = (server: Server) =>
  new Promise<number>((resolve) => server.listen(0, '127.0.0.1', () => resolve((server.address() as AddressInfo).port)));

/** Just enough SMTP to receive a message. */
const createSmtpSink = () =>
  createServer((socket) => {
    let inBody = false;
    let body = '';
    socket.write('220 sink\r\n');
    socket.on('data', (chunk) => {
      const text = chunk.toString();
      if (inBody) {
        body += text;
        if (!body.endsWith('\r\n.\r\n')) return;
        mails.push(body.replace(/=\r\n/g, '').replace(/=3D/g, '='));
        inBody = false;
        body = '';
        socket.write('250 ok\r\n');
      } else if (/^DATA/i.test(text)) {
        inBody = true;
        socket.write('354 go\r\n');
      } else {
        socket.write(/^QUIT/i.test(text) ? '221 bye\r\n' : '250 ok\r\n');
      }
    });
    socket.on('error', () => undefined);
  });

const startApi = (env: Record<string, string>) =>
  spawn(process.execPath, ['dist/main.js'], {
    env: { ...process.env, DATABASE_URL: databaseUrl, JWT_SECRET: randomUUID() + randomUUID(), ...env },
  });

async function call(method: string, path: string, options: { as?: Session; body?: unknown; headers?: Record<string, string> } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    redirect: 'manual',
    headers: {
      'content-type': 'application/json',
      ...(options.as && { authorization: `Bearer ${options.as.token}` }),
      ...options.headers,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await response.text();
  let body: any = text;
  try {
    body = JSON.parse(text);
  } catch {
    // Not every response is JSON.
  }
  return { status: response.status, body, headers: response.headers, cookies: response.headers.getSetCookie() };
}

const cookieHeader = (cookies: string[]) => cookies.map((cookie) => cookie.split(';')[0]).join('; ');
const toSession = ({ body, cookies }: Awaited<ReturnType<typeof call>>): Session => ({
  token: body.accessToken,
  cookie: cookieHeader(cookies),
  user: body.user,
});

async function register(name: string) {
  const response = await call('POST', '/auth/register', {
    body: { name, email: `${name}-${run}@example.com`, password: 'correct-horse' },
  });
  expect(response.status).toBe(201);
  return toSession(response);
}

describe('API', () => {
  let alice: Session;
  let bob: Session;
  let projectId: string;
  let taskId: string;

  beforeAll(async () => {
    smtp = createSmtpSink();
    const smtpPort = await listen(smtp);
    const probe = createServer();
    const port = await listen(probe);
    await new Promise((resolve) => probe.close(resolve));

    base = `http://127.0.0.1:${port}/api/v1`;
    let output = '';
    api = startApi({ PORT: String(port), SMTP_URL: `smtp://127.0.0.1:${smtpPort}` });
    api.stdout!.on('data', (chunk) => (output += chunk));
    api.stderr!.on('data', (chunk) => (output += chunk));
    while (!output.includes('API Server running')) {
      if (api.exitCode !== null) throw new Error(`The API did not start:\n${output}`);
      await new Promise((resolve) => setTimeout(resolve, 100));
    }

    alice = await register('alice');
    bob = await register('bob');
    const project = await call('POST', '/projects', { as: alice, body: { name: `Website ${run}` } });
    expect(project.status).toBe(201);
    projectId = project.body.id;
    const task = await call('POST', `/projects/${projectId}/tasks`, { as: alice, body: { title: 'Alice task' } });
    expect(task.status).toBe(201);
    taskId = task.body.id;
  }, 60_000);

  afterAll(() => {
    api?.kill();
    smtp?.close();
  });

  it('refuses to start with the public example secret', async () => {
    const child = startApi({ PORT: '0', JWT_SECRET: 'super-secret-key-change-in-production' });
    let output = '';
    child.stderr!.on('data', (chunk) => (output += chunk));
    const code = await new Promise((resolve) => child.on('close', resolve));
    expect(code).not.toBe(0);
    expect(output).toContain('JWT_SECRET is the public example value');
  }, 30_000);

  describe('two organizations', () => {
    // Bob also claims to be in Alice's organization, which used to be enough.
    const asBob = (method: string, path: string, body?: unknown) =>
      call(method, path, { as: bob, body, headers: { 'x-organization-id': alice.user.organizationId } });

    it('keeps projects apart', async () => {
      expect((await call('GET', '/projects', { as: alice })).body.data).toHaveLength(1);
      expect((await asBob('GET', '/projects')).body.data).toHaveLength(0);
      expect((await asBob('GET', `/projects/${projectId}`)).status).toBe(404);
      expect((await asBob('PATCH', `/projects/${projectId}`, { name: 'Stolen' })).status).toBe(404);
      expect((await asBob('DELETE', `/projects/${projectId}`)).status).toBe(404);
    });

    it('keeps tasks apart', async () => {
      const tasks = `/projects/${projectId}/tasks`;
      expect((await call('GET', tasks, { as: alice })).body).toHaveLength(1);
      expect((await asBob('GET', tasks)).body).toHaveLength(0);
      expect((await asBob('POST', tasks, { title: 'Planted' })).status).toBe(404);
      expect((await asBob('PATCH', `${tasks}/${taskId}`, { title: 'Stolen' })).status).toBe(404);
      expect((await asBob('POST', `${tasks}/${taskId}/move`, { targetStatus: 'DONE', targetPosition: 1 })).status).toBe(404);
      expect((await asBob('DELETE', `${tasks}/${taskId}`)).status).toBe(404);
    });

    it('does not reveal a foreign task through a dependency', async () => {
      const project = await call('POST', '/projects', { as: bob, body: { name: `Bob ${run}` } });
      const tasks = `/projects/${project.body.id}/tasks`;
      const task = await call('POST', tasks, { as: bob, body: { title: 'Bob task' } });
      expect((await asBob('POST', `${tasks}/${task.body.id}/dependencies`, { dependsOnTaskId: taskId })).status).toBe(404);
      expect((await asBob('POST', tasks, { title: 'Peek', dependsOnTaskIds: [taskId] })).status).toBe(404);
    });

    it('does not sign uploads into a foreign folder', async () => {
      const body = { fileKey: `${alice.user.organizationId}/file.pdf`, uploadId: 'any', partsCount: 1 };
      expect((await asBob('POST', '/storage/multipart/presign-parts', body)).status).toBe(404);
    });

    it('sends live updates only to members', async () => {
      const connect = (cookie?: string) => {
        const received: string[] = [];
        const socket = io(`${new URL(base).origin}/kanban`, {
          transports: ['websocket'],
          reconnection: false,
          forceNew: true,
          extraHeaders: cookie ? { cookie } : undefined,
        });
        socket.on('task:created', (task) => received.push(task.title));
        socket.on('connect', () => socket.emit('join_project', { projectId }));
        return { socket, received };
      };
      const member = connect(alice.cookie);
      const outsider = connect(bob.cookie);
      const stranger = connect();
      const joined = new Promise((resolve) => member.socket.on('presence:users', resolve));
      const refused = new Promise((resolve) => outsider.socket.on('exception', resolve));
      const dropped = new Promise((resolve) => stranger.socket.on('disconnect', resolve));
      await Promise.all([joined, refused, dropped]);

      const delivered = new Promise((resolve) => member.socket.on('task:created', resolve));
      await call('POST', `/projects/${projectId}/tasks`, { as: alice, body: { title: 'Secret' } });
      await delivered;
      await new Promise((resolve) => setTimeout(resolve, 200));

      expect(member.received).toEqual(['Secret']);
      expect(outsider.received).toEqual([]);
      expect(stranger.received).toEqual([]);
      [member, outsider, stranger].forEach(({ socket }) => socket.close());
    }, 15_000);
  });

  describe('invitations', () => {
    const invite = async (email: string) => {
      const response = await call('POST', '/organizations/invitations', { as: bob, body: { email, role: 'CLIENT' } });
      expect(response.status).toBe(201);
      const mail = mails[mails.length - 1];
      expect(mail).toContain(email);
      const token = /token=([0-9a-f]{48})/.exec(mail)![1];
      return { response, token };
    };

    it('shows the token only to the invited mailbox', async () => {
      const { response, token } = await invite(`carol-${run}@example.com`);
      const list = await call('GET', '/organizations/invitations', { as: bob });
      expect(JSON.stringify([response.body, list.body])).not.toContain(token);

      const accept = () => call('POST', '/organizations/invitations/accept', { body: { token, name: 'Carol', password: 'correct-horse' } });
      const results = await Promise.all([accept(), accept()]);
      expect(results.map(({ status }) => status).sort()).toEqual([200, 400]);
      const carol = results.find(({ status }) => status === 200)!.body.user;
      expect(carol).toMatchObject({ role: 'CLIENT', organizationId: bob.user.organizationId });
    });

    it('never logs anyone in to an existing account', async () => {
      const { token } = await invite(alice.user.email);
      const accept = await call('POST', '/organizations/invitations/accept', { body: { token, name: 'x', password: 'whatever' } });
      expect(accept.status).toBe(409);
      expect(accept.cookies).toEqual([]);

      const join = (as: Session) => call('POST', '/organizations/invitations/join', { as, body: { token } });
      expect((await join(bob)).status).toBe(403);
      // Alice is the only owner of an organization that has a project.
      expect((await join(alice)).status).toBe(409);
      expect((await call('GET', '/auth/me', { as: alice })).body.organizationId).toBe(alice.user.organizationId);
    });

    it('lets the invited person join when logged in', async () => {
      const dave = await register('dave');
      const { token } = await invite(dave.user.email);
      const joined = await call('POST', '/organizations/invitations/join', { as: dave, body: { token } });
      expect(joined.status).toBe(200);
      expect(joined.body.user).toMatchObject({ id: dave.user.id, organizationId: bob.user.organizationId, role: 'CLIENT' });
    });

    it('lets a client read projects but not change them', async () => {
      const erin = await register('erin');
      const { token } = await invite(erin.user.email);
      const client = toSession(await call('POST', '/organizations/invitations/join', { as: erin, body: { token } }));
      const project = await call('POST', '/projects', { as: bob, body: { name: `Client work ${run}` } });
      const path = `/projects/${project.body.id}`;

      expect((await call('GET', path, { as: client })).status).toBe(200);
      expect((await call('POST', '/projects', { as: client, body: { name: 'Mine' } })).status).toBe(403);
      expect((await call('PATCH', path, { as: client, body: { name: 'Changed' } })).status).toBe(403);
      expect((await call('DELETE', path, { as: client })).status).toBe(403);
      expect((await call('PATCH', path, { as: bob, body: { name: `Renamed ${run}` } })).status).toBe(200);
    });
  });

  describe('sessions', () => {
    const login = () => call('POST', '/auth/login', { body: { email: bob.user.email, password: 'correct-horse' } });
    const refresh = (cookie: string) => call('POST', '/auth/refresh', { body: {}, headers: { cookie } });

    it('uses each refresh token once and keeps a logout final', async () => {
      const first = await refresh(bob.cookie);
      expect(first.status).toBe(200);
      expect((await refresh(bob.cookie)).status).toBe(401);

      const second = toSession(first);
      expect((await call('POST', '/auth/logout', { as: second })).status).toBe(200);
      const third = toSession(await login());
      expect((await refresh(second.cookie)).status).toBe(401);
      expect((await refresh(third.cookie)).status).toBe(200);
    });

    it('rejects an OAuth callback that this browser did not start', async () => {
      const start = await call('GET', '/auth/google');
      expect(start.status).toBe(302);
      expect(new URL(start.headers.get('location')!).searchParams.get('state')).toMatch(/^[0-9a-f]{48}$/);
      const callback = await call('GET', '/auth/google/callback?code=x&state=forged', {
        headers: { cookie: cookieHeader(start.cookies) },
      });
      expect(callback.status).toBe(401);
    });

    it('blocks password guessing', async () => {
      const statuses: number[] = [];
      for (let i = 0; i < 6; i++) {
        const { status } = await call('POST', '/auth/login', { body: { email: alice.user.email, password: `wrong-${i}` } });
        statuses.push(status);
      }
      expect(statuses).toContain(401);
      expect(statuses[5]).toBe(429);
    });
  });
});
