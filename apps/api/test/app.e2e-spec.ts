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

// Above the default of 5, so that the tests can create enough accounts within a minute.
const AUTH_LIMIT = 10;

const startApi = (env: Record<string, string>) =>
  spawn(process.execPath, ['dist/main.js'], {
    env: { ...process.env, DATABASE_URL: databaseUrl, JWT_SECRET: randomUUID() + randomUUID(), THROTTLE_AUTH_LIMIT: String(AUTH_LIMIT), ...env },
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
    const invite = async (email: string, projectIds?: string[]) => {
      const response = await call('POST', '/organizations/invitations', {
        as: bob,
        body: { email, role: 'CLIENT', projectIds },
      });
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
      const project = await call('POST', '/projects', { as: bob, body: { name: `Client work ${run}` } });
      const { token } = await invite(erin.user.email, [project.body.id]);
      const client = toSession(await call('POST', '/organizations/invitations/join', { as: erin, body: { token } }));
      const path = `/projects/${project.body.id}`;

      expect((await call('GET', path, { as: client })).status).toBe(200);
      expect((await call('POST', '/projects', { as: client, body: { name: 'Mine' } })).status).toBe(403);
      expect((await call('PATCH', path, { as: client, body: { name: 'Changed' } })).status).toBe(403);
      expect((await call('DELETE', path, { as: client })).status).toBe(403);
      expect((await call('PATCH', path, { as: bob, body: { name: `Renamed ${run}` } })).status).toBe(200);
    });
  });

  describe('client access', () => {
    let shared: string;
    let hidden: string;
    let client: Session;

    const newProject = async (name: string) => {
      const { body } = await call('POST', '/projects', { as: bob, body: { name: `${name} ${run}` } });
      await call('POST', `/projects/${body.id}/tasks`, { as: bob, body: { title: `${name} task` } });
      return body.id as string;
    };
    const share = (projectIds: string[], as = bob) =>
      call('PATCH', `/organizations/members/${client.user.id}`, { as, body: { role: 'CLIENT', projectIds } });

    beforeAll(async () => {
      [shared, hidden] = [await newProject('Shared'), await newProject('Hidden')];
      const email = `frank-${run}@example.com`;
      const invitation = await call('POST', '/organizations/invitations', {
        as: bob,
        body: { email, role: 'CLIENT', projectIds: [shared] },
      });
      expect(invitation.status).toBe(201);
      const token = /token=([0-9a-f]{48})/.exec(mails[mails.length - 1])![1];

      const preview = () => call('POST', '/organizations/invitations/preview', { body: { token } });
      expect((await preview()).body).toMatchObject({ email, role: 'CLIENT', hasAccount: false });
      const accept = { token, name: 'Frank', password: 'correct-horse' };
      client = toSession(await call('POST', '/organizations/invitations/accept', { body: accept }));
      expect((await preview()).status).toBe(400);
    });

    it('shows a client only the shared projects', async () => {
      const list = await call('GET', '/projects', { as: client });
      expect(list.body.data.map(({ id }: { id: string }) => id)).toEqual([shared]);
      expect(list.body.meta.total).toBe(1);
      expect((await call('GET', `/projects/${shared}/tasks`, { as: client })).body).toHaveLength(1);
      expect((await call('GET', `/projects/${hidden}`, { as: client })).status).toBe(404);
      expect((await call('GET', `/projects/${hidden}/tasks`, { as: client })).body).toEqual([]);
    });

    it('lets only the studio change the access, and only to its own projects', async () => {
      expect((await share([shared, hidden], client)).status).toBe(403);
      expect((await share([], alice)).status).toBe(404);
      expect((await share([projectId])).status).toBe(404);
      expect((await call('GET', '/organizations/members', { as: client })).status).toBe(403);

      const members = await call('GET', '/organizations/members', { as: bob });
      const frank = members.body.find(({ id }: { id: string }) => id === client.user.id);
      expect(frank).toMatchObject({ role: 'CLIENT', projectIds: [shared] });
      expect(JSON.stringify(members.body)).not.toContain('passwordHash');
    });

    it('closes the live board when the access is taken away', async () => {
      const socket = io(`${new URL(base).origin}/kanban`, {
        transports: ['websocket'],
        reconnection: false,
        forceNew: true,
        extraHeaders: { cookie: client.cookie },
      });
      const next = (event: string) => new Promise((resolve) => socket.once(event, resolve));
      await next('connect');

      const refused = next('exception');
      socket.emit('join_project', { projectId: hidden });
      await refused;
      const joined = next('presence:users');
      socket.emit('join_project', { projectId: shared });
      await joined;

      const closed = next('disconnect');
      expect((await share([hidden])).status).toBe(204);
      await closed;
      expect((await call('GET', `/projects/${shared}`, { as: client })).status).toBe(404);
      expect((await call('GET', `/projects/${hidden}`, { as: client })).status).toBe(200);
    }, 15_000);
  });

  describe('member controls', () => {
    let owner: Session;
    let admin: Session;
    let member: Session;
    let path: string;

    const setRole = (as: Session, target: Session, role: string) =>
      call('PATCH', `/organizations/members/${target.user.id}`, { as, body: { role } });
    const remove = (as: Session, target: Session) =>
      call('DELETE', `/organizations/members/${target.user.id}`, { as });
    const invite = async (email: string, role: string) => {
      const { status } = await call('POST', '/organizations/invitations', { as: owner, body: { email, role } });
      expect(status).toBe(201);
      return /token=([0-9a-f]{48})/.exec(mails[mails.length - 1])![1];
    };
    const accept = async (name: string, token: string) =>
      toSession(await call('POST', '/organizations/invitations/accept', { body: { token, name, password: 'correct-horse' } }));

    beforeAll(async () => {
      owner = await register('olga');
      admin = await accept('Adam', await invite(`adam-${run}@example.com`, 'ADMIN'));
      member = await accept('Mia', await invite(`mia-${run}@example.com`, 'MEMBER'));
      const project = await call('POST', '/projects', { as: owner, body: { name: `Controls ${run}` } });
      path = `/projects/${project.body.id}`;
    });

    it('protects owners, yourself and other organizations', async () => {
      expect((await setRole(member, admin, 'CLIENT')).status).toBe(403);
      expect((await setRole(admin, member, 'OWNER')).status).toBe(403);
      expect((await setRole(admin, owner, 'MEMBER')).status).toBe(403);
      expect((await remove(admin, owner)).status).toBe(403);
      expect((await setRole(owner, owner, 'MEMBER')).status).toBe(400);
      expect((await remove(owner, owner)).status).toBe(400);
      expect((await setRole(alice, member, 'CLIENT')).status).toBe(404);
      expect((await remove(alice, member)).status).toBe(404);
    });

    it('applies a new role to a session that is already open', async () => {
      expect((await call('GET', path, { as: member })).status).toBe(200);
      expect((await setRole(admin, member, 'CLIENT')).status).toBe(204);
      expect((await call('GET', path, { as: member })).status).toBe(404);
      expect((await call('POST', '/projects', { as: member, body: { name: `No ${run}` } })).status).toBe(403);
      expect((await setRole(admin, member, 'MEMBER')).status).toBe(204);
      expect((await call('GET', path, { as: member })).status).toBe(200);
    });

    it('keeps one owner when two owners demote each other', async () => {
      expect((await setRole(owner, admin, 'OWNER')).status).toBe(204);
      const results = await Promise.all([setRole(owner, admin, 'ADMIN'), setRole(admin, owner, 'ADMIN')]);
      expect(results.map(({ status }) => status).sort()).toEqual([204, 403]);
      // Back to the start for the next test.
      if (results[1].status === 204) {
        expect((await setRole(admin, owner, 'OWNER')).status).toBe(204);
        expect((await setRole(owner, admin, 'ADMIN')).status).toBe(204);
      }
    });

    it('locks a removed member out at once, also with an older invitation', async () => {
      const email = `nina-${run}@example.com`;
      const [first, second] = [await invite(email, 'MEMBER'), await invite(email, 'ADMIN')];
      const nina = await accept('Nina', first);

      expect((await remove(admin, nina)).status).toBe(204);
      expect((await call('GET', '/projects', { as: nina })).status).toBe(403);
      expect((await call('POST', '/organizations/invitations/join', { as: nina, body: { token: second } })).status).toBe(400);

      const fresh = await invite(email, 'MEMBER');
      const back = await call('POST', '/organizations/invitations/join', { as: nina, body: { token: fresh } });
      expect(back.status).toBe(200);
      expect((await call('GET', path, { as: nina })).status).toBe(200);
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
      for (let i = 0; i <= AUTH_LIMIT; i++) {
        const { status } = await call('POST', '/auth/login', { body: { email: alice.user.email, password: `wrong-${i}` } });
        statuses.push(status);
      }
      expect(statuses).toContain(401);
      expect(statuses[AUTH_LIMIT]).toBe(429);
    });
  });
});
