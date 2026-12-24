import { ChildProcess, spawn } from 'child_process';
import { randomBytes, randomUUID } from 'crypto';
import { createServer as createHttpServer } from 'http';
import { AddressInfo, createServer, Server } from 'net';
import { io } from 'socket.io-client';
import { PrismaClient } from '@threebugs/database';

/**
 * Runs the built server (dist/main.js) against a real Postgres and talks to it over HTTP, like a client does.
 * It creates users and never cleans up, so it only accepts a database named on purpose for it.
 */
const databaseUrl = process.env.E2E_DATABASE_URL;
if (!databaseUrl) throw new Error('Set E2E_DATABASE_URL to a throwaway, migrated Postgres database');

const run = randomUUID().slice(0, 8);
const mails: string[] = [];
let smtp: Server;
let files: ReturnType<typeof createHttpServer>;
const storedFiles = new Map<string, { type?: string; content: Buffer }>();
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

/** Just enough of R2 to store a file and give it back. */
const createFileStore = () =>
  createHttpServer(async (request, response) => {
    const path = request.url!.split('?')[0];
    if (request.method === 'PUT') {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(chunk as Buffer);
      storedFiles.set(path, { type: request.headers['content-type'], content: Buffer.concat(chunks) });
      response.end();
      return;
    }
    const file = storedFiles.get(path);
    response.writeHead(file ? 200 : 404, { 'content-type': file?.type ?? 'text/plain' }).end(file?.content);
  });

// Above the default of 5, so that the tests can create enough accounts within a minute.
const AUTH_LIMIT = 15;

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
    files = createFileStore();
    api = startApi({
      PORT: String(port),
      SMTP_URL: `smtp://127.0.0.1:${smtpPort}`,
      R2_ENDPOINT: `http://127.0.0.1:${await listen(files)}`,
      R2_ACCESS_KEY_ID: 'test',
      R2_SECRET_ACCESS_KEY: 'test',
    });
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
    files?.close();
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
        const received: unknown[][] = [];
        const socket = io(`${new URL(base).origin}/kanban`, {
          transports: ['websocket'],
          reconnection: false,
          forceNew: true,
          extraHeaders: cookie ? { cookie } : undefined,
        });
        socket.on('tasks:changed', (...content) => received.push(content));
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

      const delivered = new Promise((resolve) => member.socket.on('tasks:changed', resolve));
      await call('POST', `/projects/${projectId}/tasks`, { as: alice, body: { title: 'Secret' } });
      await delivered;
      await new Promise((resolve) => setTimeout(resolve, 200));

      // No content: a client on the same board may not see every task.
      expect(member.received).toEqual([[]]);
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

  describe('task collaboration', () => {
    let owner: Session;
    let member: Session;
    let client: Session;
    let tasks: string;
    let open: string;
    let internal: string;

    const join = async (name: string, role: string, projectIds?: string[]) => {
      const email = `${name.replace(' ', '.')}-${run}@example.com`;
      const invitation = await call('POST', '/organizations/invitations', { as: owner, body: { email, role, projectIds } });
      expect(invitation.status).toBe(201);
      const token = /token=([0-9a-f]{48})/.exec(mails[mails.length - 1])![1];
      return toSession(
        await call('POST', '/organizations/invitations/accept', { body: { token, name, password: 'correct-horse' } }),
      );
    };
    const newTask = async (body: object) => {
      const response = await call('POST', tasks, { as: owner, body });
      expect(response.status).toBe(201);
      return response.body.id as string;
    };
    const update = (id: string, body: object, as = owner) => call('PATCH', `${tasks}/${id}`, { as, body });
    const notifications = async (as: Session) => (await call('GET', '/notifications', { as })).body;

    beforeAll(async () => {
      owner = await register('Tess');
      const project = await call('POST', '/projects', { as: owner, body: { name: `Collaboration ${run}` } });
      tasks = `/projects/${project.body.id}/tasks`;
      member = await join('Mai Tran', 'MEMBER');
      client = await join('Clio', 'CLIENT', [project.body.id]);
      open = await newTask({ title: 'Open' });
      internal = await newTask({ title: 'Internal', isInternal: true });
    });

    it('hides internal tasks from clients, also behind a dependency', async () => {
      const link = await call('POST', `${tasks}/${open}/dependencies`, { as: owner, body: { dependsOnTaskId: internal } });
      expect(link.status).toBe(201);
      const list = await call('GET', tasks, { as: client });
      expect(list.body.map(({ id }: { id: string }) => id)).toEqual([open]);
      expect(list.body[0].dependencies).toEqual([]);
      expect(JSON.stringify(list.body)).not.toContain(internal);
      for (const path of ['comments', 'activity']) {
        expect((await call('GET', `${tasks}/${internal}/${path}`, { as: client })).status).toBe(404);
        expect((await call('GET', `${tasks}/${open}/${path}`, { as: alice })).status).toBe(404);
      }
      expect((await call('POST', `${tasks}/${internal}/comments`, { as: client, body: { body: 'hi' } })).status).toBe(404);
      expect((await call('GET', '/organizations/domains', { as: client })).status).toBe(403);
      expect((await call('DELETE', `${tasks}/${open}/dependencies/${internal}`, { as: owner })).status).toBe(200);
    });

    it('assigns tasks only to the team, and tells them', async () => {
      expect((await update(open, { assigneeId: client.user.id })).status).toBe(400);
      expect((await update(open, { assigneeId: alice.user.id })).status).toBe(400);
      const assigned = await update(open, { assigneeId: member.user.id });
      expect(assigned.body.assignee).toEqual({ id: member.user.id, name: 'Mai Tran' });

      const { data, unread } = await notifications(member);
      expect(unread).toBe(1);
      expect(data[0]).toMatchObject({ type: 'ASSIGNED', title: 'Open', actor: { name: 'Tess' }, readAt: null });
      expect(data[0].path).toBe(tasks.replace('/tasks', `?task=${open}`));
      expect((await call('POST', `/notifications/${data[0].id}/read`, { as: client })).status).toBe(404);
      expect((await call('POST', `/notifications/${data[0].id}/read`, { as: member })).status).toBe(204);
      expect((await notifications(member)).unread).toBe(0);
    });

    it('lets clients comment, and keeps deleted comments in place', async () => {
      const comments = `${tasks}/${open}/comments`;
      const added = await call('POST', comments, { as: client, body: { body: 'Please check, @mai tran' } });
      expect(added.status).toBe(201);
      expect((await notifications(member)).data[0].type).toBe('MENTIONED');
      expect((await notifications(owner)).data[0].type).toBe('COMMENTED');
      expect((await call('POST', comments, { as: client, body: { body: '   ' } })).status).toBe(400);

      const path = `${comments}/${added.body.id}`;
      expect((await call('PATCH', path, { as: owner, body: { body: 'Changed' } })).status).toBe(403);
      expect((await call('DELETE', path, { as: member })).status).toBe(403);
      expect((await call('PATCH', path, { as: client, body: { body: 'Better' } })).body.editedAt).toBeTruthy();
      expect((await call('DELETE', path, { as: client })).status).toBe(204);
      expect((await call('GET', comments, { as: owner })).body).toEqual([
        expect.objectContaining({ id: added.body.id, body: '', deletedAt: expect.any(String) }),
      ]);
      expect((await call('PATCH', path, { as: client, body: { body: 'Back' } })).status).toBe(404);
    });

    it('does not tell a client about an internal task', async () => {
      const body = { body: '@Clio and @Mai Tran' };
      expect((await call('POST', `${tasks}/${internal}/comments`, { as: owner, body })).status).toBe(201);
      expect((await notifications(client)).data).toEqual([]);
      expect((await notifications(member)).data[0].path).toBe(tasks.replace('/tasks', `?task=${internal}`));
      // A task that becomes internal later also disappears from the list.
      const visible = { body: '@Clio' };
      await call('POST', `${tasks}/${open}/comments`, { as: owner, body: visible });
      expect((await notifications(client)).unread).toBe(1);
      await update(open, { isInternal: true });
      expect(await notifications(client)).toMatchObject({ data: [], unread: 0 });
      await update(open, { isInternal: false });
    });

    it('keeps the tasks when a label is deleted', async () => {
      const label = await call('POST', '/labels', { as: member, body: { name: 'Design', color: '#ff6a00' } });
      expect(label.status).toBe(201);
      expect((await call('POST', '/labels', { as: owner, body: { name: 'Design', color: '#000000' } })).status).toBe(409);
      expect((await call('POST', '/labels', { as: owner, body: { name: 'Bad', color: 'red;x' } })).status).toBe(400);
      expect((await call('GET', '/labels', { as: client })).status).toBe(403);
      expect((await call('DELETE', `/labels/${label.body.id}`, { as: alice })).status).toBe(404);

      expect((await update(open, { labelIds: [label.body.id] })).body.labels).toEqual([label.body]);
      expect((await call('PATCH', `/projects/${projectId}/tasks/${taskId}`, { as: alice, body: { labelIds: [label.body.id] } })).status).toBe(404);
      expect((await call('DELETE', `/labels/${label.body.id}`, { as: owner })).status).toBe(204);
      const task = (await call('GET', tasks, { as: owner })).body.find(({ id }: { id: string }) => id === open);
      expect(task.labels).toEqual([]);
    });

    it('writes the history of a task, also for changes by the system', async () => {
      await call('POST', `${tasks}/${open}/move`, { as: member, body: { targetStatus: 'IN_REVIEW', targetPosition: 5 } });
      const demote = (role: string) =>
        call('PATCH', `/organizations/members/${member.user.id}`, { as: owner, body: { role } });
      expect((await demote('CLIENT')).status).toBe(204);
      expect((await demote('MEMBER')).status).toBe(204);

      const { body } = await call('GET', `${tasks}/${open}/activity`, { as: client });
      expect(body.slice(0, 2)).toEqual([
        expect.objectContaining({ actor: null, field: 'assignee', from: 'Mai Tran', to: null }),
        expect.objectContaining({ actor: { id: member.user.id, name: 'Mai Tran' }, field: 'status', from: 'TODO', to: 'IN_REVIEW' }),
      ]);
      expect(body[body.length - 1]).toMatchObject({ field: 'created', actor: { name: 'Tess' } });
    });

    it('records every change for the owner only, without secrets', async () => {
      expect((await call('GET', '/audit-logs', { as: member })).status).toBe(403);
      await update(open, { title: '=Renamed' });
      const { body } = await call('GET', '/audit-logs', { as: owner });
      expect(body.data[0]).toMatchObject({
        actorEmail: owner.user.email,
        ip: expect.stringContaining('127.0.0.1'),
        method: 'PATCH',
        path: `/api/v1${tasks}/${open}`,
        action: 'updateTask',
        changes: { title: { from: 'Open', to: '=Renamed' } },
      });
      expect(body.actions).toEqual(expect.arrayContaining(['register', 'createProject', 'acceptInvitation', 'updateMember']));
      expect(body.actions).not.toContain('markNotificationRead');
      const text = JSON.stringify(body);
      expect(text).not.toMatch(/correct-horse|password|token|hash/i);
      expect(text).not.toContain(alice.user.email);

      const removed = await call('GET', '/audit-logs?action=deleteComment', { as: owner });
      expect(removed.body.data).toHaveLength(1);
      expect(removed.body.data[0].changes.deletedAt.from).toBeNull();
      expect((await call('GET', `/audit-logs?to=2020-01-01`, { as: owner })).body.data).toEqual([]);
      expect((await call('GET', '/audit-logs?from=yesterday', { as: owner })).status).toBe(400);
    });

    it('exports the audit log in chunks, and records the export', async () => {
      const db = new PrismaClient({ datasourceUrl: databaseUrl });
      try {
        const { organizationId, id: actorId, email: actorEmail } = owner.user;
        const entry = { organizationId, actorId, actorEmail, method: 'POST', path: '/bulk', action: 'bulk', changes: {} };
        await db.auditLog.createMany({ data: Array.from({ length: 1001 }, () => entry) });

        const all = await call('GET', '/audit-logs/export', { as: owner });
        expect(all.headers.get('content-type')).toContain('text/csv');
        expect(all.body.split('"/bulk"')).toHaveLength(1002);
        const bulk = await call('GET', '/audit-logs/export?action=bulk', { as: owner });
        expect(bulk.body.trim().split('\r\n')).toHaveLength(1002);
        expect((await call('GET', '/audit-logs/export', { as: member })).status).toBe(403);

        const { body } = await call('GET', '/audit-logs?action=exportAuditLogs', { as: owner });
        expect(body.data.map(({ changes }: { changes: object }) => changes)).toEqual([{ action: { to: 'bulk' } }, {}]);

        await expect(db.auditLog.deleteMany()).rejects.toThrow('The audit log cannot be changed');
        await expect(db.auditLog.updateMany({ data: { action: 'x' } })).rejects.toThrow('The audit log cannot be changed');
      } finally {
        await db.$disconnect();
      }
    }, 20_000);
  });

  describe('accounts and settings', () => {
    let dana: Session;
    const login = (email: string, password: string) => call('POST', '/auth/login', { body: { email, password } });
    /** Some emails are sent after the answer. */
    const mailTo = async (address: string, text: string) => {
      for (let i = 0; i < 50; i++) {
        const mail = [...mails].reverse().find((each) => each.includes(`To: ${address}`) && each.includes(text));
        if (mail) return mail;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error(`No email to ${address} with "${text}"`);
    };
    const tokenIn = (mail: string) => /token=([0-9a-f]{48})/.exec(mail)![1];

    beforeAll(async () => {
      dana = await register('dana');
    });

    it('saves the profile and refuses wrong values', async () => {
      const picture = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
      const saved = await call('PATCH', '/auth/me', {
        as: dana,
        body: { name: ' Dana D ', timezone: 'Asia/Ho_Chi_Minh', avatarUrl: picture },
      });
      expect(saved.body).toMatchObject({ name: 'Dana D', timezone: 'Asia/Ho_Chi_Minh', avatarUrl: picture, hasPassword: true });
      expect(saved.body.organization).toEqual({ locale: 'en-US', currency: 'USD', timezone: null, weekStartsOn: 1 });
      expect(JSON.stringify(saved.body)).not.toContain('passwordHash');

      for (const body of [
        { name: '  ' },
        { name: null },
        { timezone: 'Mars/Base' },
        { avatarUrl: 'https://tracker.example/x.jpg' },
        { avatarUrl: 'data:image/svg+xml;base64,AAAA' },
        { mutedNotifications: null },
        { emailNotifications: ['NOPE'] },
        { role: 'OWNER' },
        { email: 'other@example.com' },
      ]) {
        const { status } = await call('PATCH', '/auth/me', { as: dana, body });
        expect({ body, status }).toEqual({ body, status: 400 });
      }
      expect((await call('PATCH', '/auth/me', { as: dana, body: { avatarUrl: null, timezone: null } })).body).toMatchObject({
        avatarUrl: null,
        timezone: null,
      });
    });

    it('lets only owners and admins change the studio formats', async () => {
      const saved = await call('PATCH', '/organizations/settings', { as: dana, body: { locale: 'vi-VN', currency: 'VND', weekStartsOn: 0 } });
      expect(saved.body).toEqual({ locale: 'vi-VN', currency: 'VND', timezone: null, weekStartsOn: 0 });
      expect((await call('GET', '/auth/me', { as: alice })).body.organization.locale).toBe('en-US');
      for (const body of [{ locale: 'xx' }, { currency: 'ABC' }, { currency: null }, { weekStartsOn: 9 }, { slug: 'x' }]) {
        expect((await call('PATCH', '/organizations/settings', { as: dana, body })).status).toBe(400);
      }
      const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
      await prisma.user.update({ where: { id: dana.user.id }, data: { role: 'MEMBER' } });
      expect((await call('PATCH', '/organizations/settings', { as: dana, body: { currency: 'EUR' } })).status).toBe(403);
      await prisma.user.update({ where: { id: dana.user.id }, data: { role: 'OWNER' } });
      await prisma.$disconnect();
    });

    it('changes the email only after the link in the new mailbox was opened', async () => {
      const oldEmail = dana.user.email;
      const newEmail = `dana-new-${run}@example.com`;
      const ask = (body: object) => call('POST', '/auth/me/email', { as: dana, body });
      expect((await ask({ email: newEmail, password: 'wrong' })).status).toBe(400);
      expect((await ask({ email: newEmail })).status).toBe(400);
      expect((await ask({ email: alice.user.email, password: 'correct-horse' })).status).toBe(409);
      expect((await ask({ email: newEmail, password: 'correct-horse' })).status).toBe(204);
      expect((await login(newEmail, 'correct-horse')).status).toBe(401);

      const token = tokenIn(await mailTo(newEmail, 'confirm-email'));
      // A link of one kind must not work as the other.
      expect((await call('POST', '/auth/reset-password', { body: { token, password: 'stolen-horse' } })).status).toBe(400);
      expect((await call('POST', '/auth/confirm-email', { body: { token } })).body.user.email).toBe(newEmail);
      expect((await call('POST', '/auth/confirm-email', { body: { token } })).status).toBe(400);
      expect((await login(newEmail, 'correct-horse')).status).toBe(200);
      await mailTo(oldEmail, 'was changed');
      dana.user.email = newEmail;
    });

    it('resets a password once, ends all sessions, and does not reveal who has an account', async () => {
      const { email } = dana.user;
      const ask = (address: string) => call('POST', '/auth/forgot-password', { body: { email: address } });
      const unknown = await ask(`nobody-${run}@example.com`);
      const known = await ask(email.toUpperCase());
      expect([unknown.status, unknown.body]).toEqual([known.status, known.body]);
      const first = tokenIn(await mailTo(email, 'reset-password'));
      const count = mails.length;
      await ask(email);
      while (mails.length === count) await new Promise((resolve) => setTimeout(resolve, 20));
      const second = tokenIn(await mailTo(email, 'reset-password'));

      const reset = (token: string, password = 'new-battery') => call('POST', '/auth/reset-password', { body: { token, password } });
      expect((await reset(first)).status).toBe(400);
      expect((await reset(second, 'short')).status).toBe(400);
      // Tokens store whole seconds.
      await new Promise((resolve) => setTimeout(resolve, 1100));
      const results = await Promise.all([reset(second), reset(second)]);
      expect(results.map(({ status }) => status).sort()).toEqual([200, 400]);

      expect((await call('GET', '/auth/me', { as: dana })).status).toBe(401);
      expect((await call('POST', '/auth/refresh', { headers: { cookie: dana.cookie }, body: {} })).status).toBe(401);
      expect((await login(email, 'correct-horse')).status).toBe(401);
      dana = toSession(await login(email, 'new-battery'));
      expect((await call('GET', '/auth/me', { as: dana })).status).toBe(200);
    });

    it('refuses a link that is too old', async () => {
      await call('POST', '/auth/forgot-password', { body: { email: bob.user.email } });
      const token = tokenIn(await mailTo(bob.user.email, 'reset-password'));
      const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
      await prisma.accountToken.updateMany({ where: { userId: bob.user.id }, data: { expiresAt: new Date() } });
      await prisma.$disconnect();
      expect((await call('POST', '/auth/reset-password', { body: { token, password: 'new-battery' } })).status).toBe(400);
    });

    it('follows the notification choices of each person', async () => {
      const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
      const { organizationId } = alice.user;
      const picky = await prisma.user.create({ data: { email: `picky-${run}@example.com`, name: 'Picky', organizationId } });
      const assign = async (choices: object, title: string) => {
        await prisma.user.update({ where: { id: picky.id }, data: choices });
        const { status } = await call('POST', `/projects/${projectId}/tasks`, { as: alice, body: { title, assigneeId: picky.id } });
        expect(status).toBe(201);
        return prisma.notification.count({ where: { userId: picky.id, task: { title } } });
      };
      expect(await assign({}, 'default choice')).toBe(1);
      expect(await assign({ mutedNotifications: ['ASSIGNED'] }, 'muted choice')).toBe(0);
      expect(await assign({ emailNotifications: ['ASSIGNED'] }, 'email choice')).toBe(0);
      await prisma.$disconnect();
      expect(await mailTo(picky.email, 'email choice')).toContain(`/projects/${projectId}?task=`);
      expect(mails.some((mail) => /default choice|muted choice/.test(mail))).toBe(false);
    });

    it('keeps pictures and secrets out of the audit log', async () => {
      const { body } = await call('GET', '/audit-logs', { as: dana });
      const log = JSON.stringify(body);
      for (const action of ['updateProfile', 'updateSettings', 'requestEmailChange', 'confirmEmail', 'resetPassword']) {
        expect(log).toContain(`"${action}"`);
      }
      expect(log).not.toMatch(/base64|correct-horse|new-battery|[0-9a-f]{48}/);
    });
  });

  describe('client feedback', () => {
    const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
    let owner: Session;
    let clientA: Session;
    let clientB: Session;
    let ticketId: string;
    const JPEG = Buffer.concat([Buffer.from('ffd8ffe0', 'hex'), randomBytes(2000)]);
    const latest = async (as: Session) => (await call('GET', '/notifications', { as })).body.data[0];
    const sendPicture = (as: Session, id: string, content: Buffer, type = 'image/jpeg') =>
      fetch(`${base}/tickets/${id}/screenshot`, {
        method: 'PUT',
        headers: { authorization: `Bearer ${as.token}`, 'content-type': type },
        body: new Uint8Array(content),
      }).then(({ status }) => status);
    const waitFor = async <T>(read: () => Promise<T | undefined | null | false>): Promise<T> => {
      for (let i = 0; i < 60; i++) {
        const value = await read();
        if (value) return value;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error('Waited too long');
    };

    beforeAll(async () => {
      owner = alice;
      [clientA, clientB] = [await register('fay'), await register('gus')];
      await prisma.user.updateMany({
        where: { id: { in: [clientA.user.id, clientB.user.id] } },
        data: { role: 'CLIENT', organizationId: owner.user.organizationId },
      });
      await prisma.projectClient.create({ data: { userId: clientA.user.id, projectId } });
      await prisma.user.update({ where: { id: clientA.user.id }, data: { timezone: 'Asia/Tokyo' } });
    });
    afterAll(() => prisma.$disconnect());

    it('shows a ticket only to its author and the team', async () => {
      const ticket = { subject: `Form ${run}`, body: 'It does not send', projectId, viewport: '390x844' };
      const created = await call('POST', '/tickets', { as: clientA, body: ticket });
      expect(created.status).toBe(201);
      ticketId = created.body.id;
      // Not shared with this client.
      expect((await call('POST', '/tickets', { as: clientB, body: ticket })).status).toBe(404);
      expect((await call('POST', '/tickets', { as: clientA, body: { subject: ' ', body: 'x' } })).status).toBe(400);

      for (const stranger of [clientB, bob]) {
        expect((await call('GET', `/tickets/${ticketId}`, { as: stranger })).status).toBe(404);
        expect((await call('PATCH', `/tickets/${ticketId}`, { as: stranger, body: { status: 'CLOSED' } })).status).toBe(404);
        expect((await call('POST', `/tickets/${ticketId}/messages`, { as: stranger, body: { body: 'hi' } })).status).toBe(404);
        expect(await sendPicture(stranger, ticketId, JPEG)).toBe(404);
        expect((await call('GET', '/tickets', { as: stranger })).body).toEqual([]);
      }
      expect((await call('GET', '/tickets?status=OPEN', { as: owner })).body.map(({ id }: { id: string }) => id)).toContain(ticketId);
      expect((await call('GET', '/tickets?status=CLOSED', { as: owner })).body).toEqual([]);
      expect(await latest(owner)).toMatchObject({ type: 'TICKET_OPENED', path: `/tickets/${ticketId}`, title: `Form ${run}` });

      const forClient = (await call('GET', `/tickets/${ticketId}`, { as: clientA })).body;
      expect(forClient.messages[0].body).toBe('It does not send');
      expect(forClient.details).toBeUndefined();
    });

    it('confirms a ticket by email and records it', async () => {
      const { details } = await waitFor(async () => {
        const { body } = await call('GET', `/tickets/${ticketId}`, { as: owner });
        return body.details.autoReplySentAt && body;
      });
      expect(details).toMatchObject({ viewport: '390x844', autoReplyError: null });
      const mail = mails.find((each) => each.includes(`To: ${clientA.user.email}`) && each.includes('We received'))!;
      expect(mail).toContain(`/tickets/${ticketId}`);
      expect(mail).toContain('(Asia/Tokyo)');
    });

    it('stores one picture, and only a real JPEG', async () => {
      expect(await sendPicture(clientA, ticketId, Buffer.from('<svg onload=alert(1)>'))).toBe(400);
      expect(await sendPicture(clientA, ticketId, JPEG, 'image/png')).toBe(400);
      expect(await sendPicture(clientA, ticketId, Buffer.concat([JPEG, Buffer.alloc(4 * 1024 * 1024)]))).toBe(413);
      expect(await sendPicture(owner, ticketId, JPEG)).toBe(403);
      expect(await sendPicture(clientA, ticketId, JPEG)).toBe(204);
      expect(await sendPicture(clientA, ticketId, JPEG)).toBe(409);

      const { screenshotUrl } = (await call('GET', `/tickets/${ticketId}`, { as: clientA })).body;
      const picture = await fetch(screenshotUrl);
      expect(picture.headers.get('content-type')).toBe('image/jpeg');
      expect(Buffer.from(await picture.arrayBuffer()).equals(JPEG)).toBe(true);
      // The other way to a file must not open it for another client.
      const { screenshotId } = await prisma.ticket.findUniqueOrThrow({ where: { id: ticketId } });
      expect((await call('GET', `/storage/attachments/${screenshotId}`, { as: clientB })).status).toBe(404);
    });

    it('assigns, answers, closes and reopens a ticket', async () => {
      const change = (as: Session, body: object) => call('PATCH', `/tickets/${ticketId}`, { as, body });
      expect((await change(clientA, { assigneeId: owner.user.id })).status).toBe(403);
      expect((await change(owner, { assigneeId: clientB.user.id })).status).toBe(400);
      expect((await change(owner, { assigneeId: bob.user.id })).status).toBe(400);
      expect((await change(owner, { assigneeId: owner.user.id })).status).toBe(204);
      expect((await call('GET', `/tickets?assigneeId=${owner.user.id}`, { as: owner })).body).toHaveLength(1);

      const answer = await call('POST', `/tickets/${ticketId}/messages`, { as: owner, body: { body: 'Fixed now' } });
      expect(answer.status).toBe(201);
      expect(await latest(clientA)).toMatchObject({ type: 'TICKET_UPDATED', path: `/tickets/${ticketId}` });
      await waitFor(async () => mails.some((mail) => mail.includes(`To: ${clientA.user.email}`) && mail.includes('updated the ticket')));

      expect((await change(owner, { status: 'CLOSED' })).status).toBe(204);
      const status = async () => (await call('GET', `/tickets/${ticketId}`, { as: clientA })).body.status;
      expect(await status()).toBe('CLOSED');
      await call('POST', `/tickets/${ticketId}/messages`, { as: clientA, body: { body: 'Still broken' } });
      expect(await status()).toBe('OPEN');
      expect((await change(clientA, { status: 'CLOSED' })).status).toBe(204);
      expect((await call('GET', '/organizations/team', { as: clientA })).status).toBe(403);
    });

    it('counts one vote per person, and finds ideas by their words', async () => {
      const { body: idea } = await call('POST', '/ideas', { as: clientA, body: { title: `Pay online ${run}`, description: 'By card' } });
      const vote = () => call('PUT', `/ideas/${idea.id}/vote`, { as: clientB });
      expect((await Promise.all([vote(), vote(), vote()])).map(({ status }) => status)).toEqual([204, 204, 204]);
      const list = async (as: Session, search = '') =>
        (await call('GET', `/ideas?search=${encodeURIComponent(search)}`, { as })).body;

      const [forClient] = await list(clientB, 'CARD pay');
      expect(forClient).toMatchObject({ id: idea.id, votes: 2, hasVoted: true, status: 'NEW' });
      expect(forClient.author).toBeUndefined();
      expect((await list(owner, 'online'))[0].author.name).toBe('fay');
      expect(await list(owner, 'crypto')).toEqual([]);
      expect(await list(owner, '100%_')).toEqual([]);
      expect(await list(bob)).toEqual([]);

      const change = (as: Session) => call('PATCH', `/ideas/${idea.id}`, { as, body: { status: 'PLANNED' } });
      expect((await change(clientA)).status).toBe(403);
      expect((await change(bob)).status).toBe(404);
      expect((await change(owner)).status).toBe(204);
      for (const voter of [clientA, clientB]) {
        expect(await latest(voter)).toMatchObject({ type: 'IDEA_UPDATED', path: '/ideas', title: `Pay online ${run}` });
      }
      await call('DELETE', `/ideas/${idea.id}/vote`, { as: clientB });
      expect((await list(clientB))[0]).toMatchObject({ votes: 1, hasVoted: false });
      expect((await call('PUT', `/ideas/${idea.id}/vote`, { as: bob })).status).toBe(404);
      expect((await call('DELETE', `/ideas/${idea.id}`, { as: clientA })).status).toBe(403);
      expect((await call('DELETE', `/ideas/${idea.id}`, { as: owner })).status).toBe(204);
    });
  });

  describe('planning and teamwork', () => {
    const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
    let owner: Session;
    let member: Session;
    let client: Session;
    let project: string;
    let tasks: string;
    const today = new Date().toISOString().slice(0, 10);
    const waitFor = async <T>(read: () => Promise<T | undefined | null | false>): Promise<T> => {
      for (let i = 0; i < 200; i++) {
        const value = await read();
        if (value) return value;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error('Waited too long');
    };

    beforeAll(async () => {
      owner = alice;
      const organizationId = owner.user.organizationId;
      [member, client] = [await register('hana'), await register('ivan')];
      await prisma.user.update({ where: { id: member.user.id }, data: { role: 'MEMBER', organizationId } });
      await prisma.user.update({ where: { id: client.user.id }, data: { role: 'CLIENT', organizationId } });
      project = (await call('POST', '/projects', { as: owner, body: { name: `Planning ${run}` } })).body.id;
      tasks = `/projects/${project}/tasks`;
      await prisma.projectClient.create({ data: { userId: client.user.id, projectId: project } });
    });
    afterAll(() => prisma.$disconnect());

    it('keeps the dates of a task in order, and measures the work', async () => {
      const dates = { startDate: '2026-05-04', dueDate: '2026-05-08' };
      const wrong = { startDate: '2026-05-09', dueDate: '2026-05-08' };
      expect((await call('POST', tasks, { as: owner, body: { title: 'Wrong', ...wrong } })).status).toBe(400);
      const { body: task } = await call('POST', tasks, { as: owner, body: { title: 'Plan', ...dates } });
      expect(task).toMatchObject({ startDate: '2026-05-04T00:00:00.000Z', startedAt: null, completedAt: null });
      const update = (body: object, as = owner) => call('PATCH', `${tasks}/${task.id}`, { as, body });
      expect((await update({ startDate: '2026-05-09' })).status).toBe(400);
      expect((await update({ dueDate: '2026-05-01' })).status).toBe(400);
      expect((await update(dates, client)).status).toBe(403);
      expect((await update({ startDate: '2026-05-11', dueDate: '2026-05-12' })).status).toBe(200);
      expect((await update({ startDate: null })).body.startDate).toBeNull();

      const { startedAt } = (await update({ status: 'IN_PROGRESS' })).body;
      expect(startedAt).toBeTruthy();
      const done = (await update({ status: 'DONE' })).body;
      expect(done.startedAt).toBe(startedAt);
      expect(done.completedAt).toBeTruthy();
      expect((await update({ title: 'Plan 2' })).body.completedAt).toBe(done.completedAt);
      expect((await update({ status: 'TODO' })).body.completedAt).toBeNull();
      await update({ status: 'DONE' });
    });

    it('shows analytics to the team of the studio only', async () => {
      const query = `/analytics?projectId=${project}&from=${today}&to=${today}`;
      const { body } = await call('GET', query, { as: member });
      expect(body.completed).toBe(1);
      expect(body.averageCycleDays).toBeGreaterThanOrEqual(0);
      expect(body.days).toEqual([{ date: today, completed: 1, open: 0, planned: expect.any(Number) }]);
      expect((await call('GET', `${query}&memberId=${member.user.id}`, { as: member })).body.completed).toBe(0);
      expect((await call('GET', query, { as: bob })).body.completed).toBe(0);
      expect((await call('GET', query, { as: client })).status).toBe(403);
      for (const range of ['from=2026-02-02&to=2026-02-01', 'from=2020-01-01&to=2026-01-01', 'from=x&to=y', 'from=2026-02-31&to=2026-03-01']) {
        expect((await call('GET', `/analytics?${range}`, { as: member })).status).toBe(400);
      }
    });

    it('creates recurring tasks once per day, also with two servers', async () => {
      const path = `/projects/${project}/recurring-tasks`;
      const template = { title: 'Weekly report', description: 'Numbers', frequency: 'WEEKLY', startOn: today, assigneeId: member.user.id };
      expect((await call('POST', path, { as: client, body: template })).status).toBe(403);
      expect((await call('POST', path, { as: bob, body: template })).status).toBe(404);
      expect((await call('POST', path, { as: owner, body: { ...template, assigneeId: client.user.id } })).status).toBe(400);
      const created = await call('POST', path, { as: owner, body: template });
      expect(created.status).toBe(201);

      const reports = async () =>
        (await call('GET', tasks, { as: owner })).body.filter(({ title }: { title: string }) => title === 'Weekly report');
      expect(await reports()).toEqual([
        expect.objectContaining({ description: 'Numbers', assigneeId: member.user.id, dueDate: `${today}T00:00:00.000Z` }),
      ]);
      const week = new Date(Date.parse(today) + 7 * 24 * 3600 * 1000).toISOString();
      expect((await call('GET', path, { as: owner })).body[0].nextRunOn).toBe(week);

      // Off and on again on the same day must not create it twice.
      const item = `${path}/${created.body.id}`;
      expect((await call('PATCH', item, { as: bob, body: { isActive: false } })).status).toBe(404);
      for (const isActive of [false, true]) {
        expect((await call('PATCH', item, { as: owner, body: { isActive } })).status).toBe(204);
      }
      expect(await reports()).toHaveLength(1);

      // The day has come, and two servers look at the same time.
      const { id } = created.body;
      await prisma.recurringTask.update({ where: { id }, data: { nextRunOn: new Date('2026-01-01') } });
      const servers = [startApi({ PORT: '0' }), startApi({ PORT: '0' })];
      try {
        await Promise.all(
          servers.map((server) =>
            new Promise<void>((resolve) => server.stdout!.on('data', (chunk) => String(chunk).includes('API Server running') && resolve())),
          ),
        );
        await waitFor(async () => (await reports()).length > 1);
        await new Promise((resolve) => setTimeout(resolve, 500));
        expect(await reports()).toHaveLength(2);
      } finally {
        servers.forEach((server) => server.kill());
      }
      expect((await call('GET', path, { as: owner })).body[0].nextRunOn).toBe(week);

      expect((await call('DELETE', item, { as: member })).status).toBe(204);
      expect(await reports()).toHaveLength(2);
    }, 30_000);

    it('keeps chats inside the team, and direct messages between two people', async () => {
      const room = `/chat/projects/${project}`;
      const direct = (other: Session) => `/chat/people/${other.user.id}`;
      const rooms = async (as: Session) => (await call('GET', '/chat/rooms', { as })).body as { id: string; unread: number }[];
      const unread = async (as: Session, id: string) => (await rooms(as)).find((each) => each.id === id)?.unread;

      let events = 0;
      const socket = io(`${base.replace('/api/v1', '')}/kanban`, { transports: ['websocket'], extraHeaders: { cookie: member.cookie } });
      await new Promise((resolve) => socket.on('ready', resolve));
      socket.on('chat', () => events++);

      expect((await call('POST', `${room}/messages`, { as: owner, body: { body: 'Hello team' } })).status).toBe(201);
      expect((await call('POST', `${direct(member)}/messages`, { as: owner, body: { body: 'Only for you' } })).status).toBe(201);
      await waitFor(async () => events === 2);
      expect(await rooms(owner)).toContainEqual(expect.objectContaining({ id: member.user.id, isOnline: true }));
      socket.close();

      expect([await unread(member, project), await unread(member, owner.user.id)]).toEqual([1, 1]);
      expect(await unread(owner, project)).toBe(0);
      const messages = await call('GET', `${direct(owner)}/messages`, { as: member });
      expect(messages.body.data.map(({ body }: { body: string }) => body)).toEqual(['Only for you']);
      expect((await call('POST', `${direct(owner)}/read`, { as: member })).status).toBe(204);
      expect([await unread(member, project), await unread(member, owner.user.id)]).toEqual([1, 0]);

      for (const path of [room, direct(member), direct(owner)]) {
        expect((await call('GET', `${path}/messages`, { as: client })).status).toBe(403);
        expect((await call('GET', `${path}/messages`, { as: bob })).status).toBe(404);
        expect((await call('POST', `${path}/messages`, { as: bob, body: { body: 'x' } })).status).toBe(404);
      }
      expect((await call('GET', '/chat/rooms', { as: client })).status).toBe(403);
      expect((await call('POST', `${direct(client)}/messages`, { as: owner, body: { body: 'x' } })).status).toBe(404);
      expect((await call('GET', '/chat/other/1/messages', { as: owner })).status).toBe(400);
      // Direct messages stay out of the log that owners read.
      expect(await prisma.auditLog.count({ where: { path: { contains: '/chat/' } } })).toBe(0);
    });
  });

  it('asks for a password before it shows the API docs in production', async () => {
    const probe = createServer();
    const port = await listen(probe);
    await new Promise((resolve) => probe.close(resolve));
    const child = startApi({ PORT: String(port), NODE_ENV: 'production', API_DOCS_PASSWORD: 'open-the-docs' });
    try {
      await new Promise<void>((resolve, reject) => {
        child.stdout!.on('data', (chunk) => String(chunk).includes('API Server running') && resolve());
        child.on('close', () => reject(new Error('The API did not start')));
      });
      const get = async (path: string, password?: string) => {
        const authorization = `Basic ${Buffer.from(`docs:${password}`).toString('base64')}`;
        return (await fetch(`http://127.0.0.1:${port}${path}`, { headers: password ? { authorization } : {} })).status;
      };
      for (const path of ['/api/docs', '/api/docs/', '/api/docs-json', '/api/docs-yaml', '/API/docs-json']) {
        expect(await get(path)).toBe(401);
        expect(await get(path, 'wrong-password')).toBe(401);
        expect(await get(path, 'open-the-docs')).toBe(200);
      }
    } finally {
      child.kill();
    }
  }, 30_000);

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
