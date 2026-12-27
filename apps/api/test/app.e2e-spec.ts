import { ChildProcess } from 'child_process';
import { createHash, createHmac, randomBytes, randomUUID } from 'crypto';
import { createServer as createHttpServer } from 'http';
import { Server } from 'net';
import { io } from 'socket.io-client';
import { PrismaClient, UserRole } from '@threebugs/database';
import { createFakeServices, createIdentityProvider, PADDLE_WEBHOOK_SECRET } from './fake-services';
import { createSmtpSink } from './fake-smtp';
import { AUTH_LIMIT, databaseUrl, findFreePort, listen, startApi, waitUntilRunning } from './start-api';

/** Talks to the built server over HTTP, like a client does. */
const run = randomUUID().slice(0, 8);
const mails: string[] = [];
let smtp: Server;
let files: ReturnType<typeof createHttpServer>;
const storedFiles = new Map<string, { type?: string; content: Buffer }>();
const services = createFakeServices();
const plans = new PrismaClient({ datasourceUrl: databaseUrl });
let apiEnv: Record<string, string>;
let mailUrl: string;
let api: ChildProcess;
let base: string;

interface Session {
  token: string;
  cookie: string;
  user: { id: string; email: string; role: string; organizationId: string };
}

/** Addresses that a server in production accepts. Nothing in these tests calls them. */
const PRODUCTION = {
  FRONTEND_URL: 'https://app.example.com',
  ALLOWED_ORIGINS: 'https://app.example.com',
  API_URL: 'https://api.example.com',
  SMTP_URL: 'smtps://mail.example.com',
};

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
    if (request.method === 'DELETE') {
      storedFiles.delete(path);
      response.writeHead(204).end();
      return;
    }
    const file = storedFiles.get(path);
    response.writeHead(file ? 200 : 404, { 'content-type': file?.type ?? 'text/plain' }).end(file?.content);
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

/** A new studio with every extra. Only the billing tests look at the plans. */
async function register(name: string) {
  const response = await call('POST', '/auth/register', {
    body: { name, email: `${name}-${run}@example.com`, password: 'correct-horse' },
  });
  expect(response.status).toBe(201);
  const session = toSession(response);
  await plans.organization.update({ where: { id: session.user.organizationId }, data: { plan: 'UNLIMITED' } });
  return session;
}

describe('API', () => {
  let alice: Session;
  let bob: Session;
  let projectId: string;
  let taskId: string;

  beforeAll(async () => {
    smtp = createSmtpSink(mails);
    mailUrl = `smtp://127.0.0.1:${await listen(smtp)}`;
    const port = await findFreePort();
    base = `http://127.0.0.1:${port}/api/v1`;
    files = createFileStore();
    const servicesUrl = `http://127.0.0.1:${await listen(services.server)}`;
    apiEnv = {
      API_URL: `http://127.0.0.1:${port}`,
      PADDLE_API_KEY: 'pdl_sdbx_apikey_fake',
      PADDLE_WEBHOOK_SECRET,
      PADDLE_PRICE_STARTER: 'pri_starter',
      PADDLE_PRICE_PRO: 'pri_pro',
      PADDLE_PRICE_UNLIMITED: 'pri_unlimited',
      PADDLE_API_URL: servicesUrl,
      SLACK_WEBHOOK_ORIGIN: servicesUrl,
      GITHUB_API_URL: servicesUrl,
      JWT_SECRET: randomUUID() + randomUUID(),
    };
    api = startApi({
      ...apiEnv,
      PORT: String(port),
      SMTP_URL: mailUrl,
      R2_ENDPOINT: `http://127.0.0.1:${await listen(files)}`,
      R2_ACCESS_KEY_ID: 'test',
      R2_SECRET_ACCESS_KEY: 'test',
      CLIENT_IP_HEADER: 'cf-connecting-ip',
    });
    await waitUntilRunning(api);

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
    services.server.close();
    return plans.$disconnect();
  });

  it('tells a monitor that it runs, without a login', async () => {
    const health = await call('GET', '/health');
    expect([health.status, health.body]).toEqual([200, { status: 'ok' }]);
    expect((await call('HEAD', '/health')).status).toBe(200);
  });

  it('refuses to start with wrong settings, and names them without their value', async () => {
    const production = { ...PRODUCTION, NODE_ENV: 'production' };
    const wrong: [string, Record<string, string>][] = [
      ['JWT_SECRET is the public example value', { JWT_SECRET: 'super-secret-key-change-in-production' }],
      ['Set both GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, or none', { GOOGLE_CLIENT_ID: '', GOOGLE_CLIENT_SECRET: 'half-a-pair' }],
      ['Set both GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET, or none', { GITHUB_CLIENT_ID: 'half-a-pair', GITHUB_CLIENT_SECRET: '' }],
      ['Set R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY and R2_ACCOUNT_ID, or none', { R2_ACCESS_KEY_ID: 'half-a-pair', R2_SECRET_ACCESS_KEY: '' }],
      ['FRONTEND_URL must be', { ...production, FRONTEND_URL: 'http://half-a-pair.example' }],
      ['API_URL must be', { ...production, API_URL: 'https://half-a-pair.example/' }],
      ['ALLOWED_ORIGINS must be', { ...production, ALLOWED_ORIGINS: 'https://app.example.com,half-a-pair' }],
      ['SMTP_URL must not point to this computer', { ...production, SMTP_URL: 'smtp://user:half-a-pair@localhost:1025' }],
    ];
    await Promise.all(
      wrong.map(async ([message, settings]) => {
        const child = startApi({ PORT: '0', ...settings });
        let output = '';
        child.stdout!.on('data', (chunk) => String(chunk).includes('API Server running') && child.kill());
        child.stderr!.on('data', (chunk) => (output += chunk));
        await new Promise((resolve) => child.on('close', resolve));
        expect(output).toContain(message);
        expect(output).not.toContain('half-a-pair');
      }),
    );
  }, 60_000);

  describe('requests from other websites', () => {
    const FOREIGN = 'https://other.example';

    it('refuses them when they change something', async () => {
      // A form of another website: browsers send it without asking us first.
      const send = (path: string, origin: string | undefined, fields: Record<string, string> = {}, cookie = alice.cookie) =>
        fetch(`${base}${path}`, {
          method: 'POST', redirect: 'manual', body: new URLSearchParams(fields), headers: { cookie, ...(origin && { origin }) },
        });
      const login = { email: alice.user.email, password: 'correct-horse' };
      for (const origin of [FOREIGN, 'null', 'http://localhost:3000.other.example']) {
        const refused = await send('/auth/login', origin, login, '');
        expect([origin, refused.status, refused.headers.getSetCookie()]).toEqual([origin, 403, []]);
        expect((await send('/projects', origin, { name: `Foreign ${run}` })).status).toBe(403);
        expect((await send('/auth/logout-everywhere', origin)).status).toBe(403);
      }
      const { body } = await call('GET', '/projects', { as: alice });
      expect(JSON.stringify(body)).not.toContain(`Foreign ${run}`);

      // Our website, the API docs, and programs that send no origin.
      for (const origin of ['http://localhost:3000', new URL(base).origin, undefined]) {
        expect((await send('/auth/login', origin, login, '')).status).toBe(200);
      }
    });

    it('refuses their live connections', async () => {
      const connect = (origin: string) =>
        new Promise<string>((resolve) => {
          const socket = io(`${new URL(base).origin}/kanban`, {
            transports: ['websocket'], reconnection: false, forceNew: true, extraHeaders: { cookie: alice.cookie, origin },
          });
          const finish = (result: string) => {
            resolve(result);
            socket.close();
          };
          socket.on('ready', () => finish('accepted'));
          socket.on('connect_error', () => finish('refused'));
        });
      expect(await connect('http://localhost:3000')).toBe('accepted');
      expect(await connect(FOREIGN)).toBe('refused');
    });
  });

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

    it('lets each studio use the same project name once', async () => {
      const body = { name: `Website ${run}` };
      const project = await call('POST', '/projects', { as: bob, body });
      expect(project.status).toBe(201);
      expect((await call('POST', '/projects', { as: bob, body })).status).toBe(409);
      const other = await call('POST', '/projects', { as: bob, body: { name: 'Other' } });
      expect((await call('PATCH', `/projects/${other.body.id}`, { as: bob, body })).status).toBe(409);
      for (const { id } of [project.body, other.body]) await call('DELETE', `/projects/${id}`, { as: bob });
    });

    it('takes names in every language, and refuses only the same name', async () => {
      const create = (name: string) => call('POST', '/projects', { as: bob, body: { name } });
      const created = [];
      for (const name of ['Bán hàng', 'Bún hàng', '网站', 'Сайт', 'C++', 'C#']) created.push(await create(name));
      expect(created.map(({ status }) => status)).toEqual([201, 201, 201, 201, 201, 201]);
      const again = await create('  bán  HÀNG ');
      expect([again.status, again.body.message]).toEqual([409, 'You already have a project with this name']);
      expect((await create('   ')).status).toBe(400);
      for (const { body } of created) await call('DELETE', `/projects/${body.id}`, { as: bob });
    });

    it('lists the active projects first, finds them by name, and shows the progress', async () => {
      const ids: Record<string, string> = {};
      for (const name of ['Order done', 'Order first', 'Order second']) {
        ids[name] = (await call('POST', '/projects', { as: bob, body: { name } })).body.id;
      }
      await call('PATCH', `/projects/${ids['Order second']}`, { as: bob, body: { status: 'ON_HOLD' } });
      await call('PATCH', `/projects/${ids['Order done']}`, { as: bob, body: { status: 'COMPLETED' } });
      const list = async (query: string) => (await call('GET', `/projects?${query}`, { as: bob })).body;
      const pages = [await list('limit=2&page=1&search=ORDER'), await list('limit=2&page=2&search=ORDER')];
      expect(pages.map(({ data }) => data.map(({ name }: { name: string }) => name))).toEqual([
        ['Order first', 'Order second'],
        ['Order done'],
      ]);
      expect(pages[1].meta).toMatchObject({ total: 3, totalPages: 2, hasNextPage: false });
      expect((await list('search=nowhere')).data).toEqual([]);

      const add = (body: object) => call('POST', `/projects/${ids['Order first']}/tasks`, { as: bob, body });
      await add({ title: 'late', dueDate: '2020-01-01' });
      await add({ title: 'later', dueDate: '2099-02-01' });
      await add({ title: 'next', dueDate: '2099-01-01' });
      const done = (await add({ title: 'done', dueDate: '2020-01-01' })).body.id;
      await call('PATCH', `/projects/${ids['Order first']}/tasks/${done}`, { as: bob, body: { status: 'DONE' } });
      expect((await list('search=first')).data[0].progress).toEqual({ total: 4, done: 1, late: 1, nextDueDate: '2099-01-01T00:00:00.000Z' });
      expect((await list('search=second')).data[0].progress).toEqual({ total: 0, done: 0, late: 0, nextDueDate: null });
      for (const id of Object.values(ids)) await call('DELETE', `/projects/${id}`, { as: bob });
    });

    it('refuses texts that are too long', async () => {
      const tasks = `/projects/${projectId}/tasks`;
      const [name, text] = ['x'.repeat(201), 'x'.repeat(10_001)];
      const answers = await Promise.all([
        call('POST', '/projects', { as: alice, body: { name } }),
        call('POST', '/projects', { as: alice, body: { name: 'Long', description: text } }),
        call('PATCH', `/projects/${projectId}`, { as: alice, body: { name } }),
        call('PATCH', `/projects/${projectId}`, { as: alice, body: { description: text } }),
        call('POST', tasks, { as: alice, body: { title: name } }),
        call('POST', tasks, { as: alice, body: { title: 'Long', description: text } }),
        call('PATCH', `${tasks}/${taskId}`, { as: alice, body: { title: name } }),
        call('PATCH', `${tasks}/${taskId}`, { as: alice, body: { description: text } }),
        call('POST', '/auth/register', { body: { name, email: `long-${run}@example.com`, password: 'correct-horse' } }),
        call('POST', '/organizations/invitations/accept', { body: { token: 'any', name, password: 'correct-horse' } }),
      ]);
      expect(answers.map(({ status }) => status)).toEqual(answers.map(() => 400));
      expect(answers.every(({ body }) => /must be shorter than or equal to/.test(String(body.message)))).toBe(true);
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
      const [people] = await Promise.all([joined, refused, dropped]);
      // Clients are on the same board: they may see who is there, but no addresses.
      expect(people).toMatchObject([{ name: 'alice' }]);
      expect(JSON.stringify(people)).not.toContain('@');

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
      const [first, second] = [await invite(email, 'ADMIN'), await invite(email, 'MEMBER')];
      // Only the newest link works.
      expect((await call('POST', '/organizations/invitations/preview', { body: { token: first } })).status).toBe(400);
      // Before that rule, two could be open at once. Using one closes the other.
      await plans.organizationInvitation.update({ where: { token: first }, data: { status: 'PENDING' } });
      const nina = await accept('Nina', second);
      expect((await call('POST', '/organizations/invitations/join', { as: nina, body: { token: first } })).status).toBe(400);
      expect((await call('GET', '/auth/me', { as: nina })).body.role).toBe('MEMBER');

      expect((await remove(admin, nina)).status).toBe(204);
      expect((await call('GET', '/projects', { as: nina })).status).toBe(403);
      expect((await call('POST', '/organizations/invitations/join', { as: nina, body: { token: first } })).status).toBe(400);

      const fresh = await invite(email, 'MEMBER');
      const back = await call('POST', '/organizations/invitations/join', { as: nina, body: { token: fresh } });
      expect(back.status).toBe(200);
      expect((await call('GET', path, { as: nina })).status).toBe(200);
    });
  });

  describe('new studios', () => {
    // Sign-ups are limited per address, and the other tests need theirs.
    const headers = { 'cf-connecting-ip': '203.0.113.77' };

    it('makes one account and one studio when the form is sent several times at once', async () => {
      const body = { name: `Race ${run}`, email: `race-${run}@example.com`, password: 'correct-horse' };
      const answers = await Promise.all([1, 2, 3].map(() => call('POST', '/auth/register', { body, headers })));
      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409, 409]);
      expect(await plans.organization.count({ where: { name: { startsWith: body.name } } })).toBe(1);
    });

    it('signs up many people in the same moment', async () => {
      const people = Array.from({ length: 5 }, (_, i) => ({ name: `Many ${i}`, email: `many${i}-${run}@example.com`, password: 'correct-horse' }));
      const answers = await Promise.all(people.map((body) => call('POST', '/auth/register', { body, headers })));
      expect(answers.map(({ status }) => status)).toEqual([201, 201, 201, 201, 201]);
    });

    it('lets a removed person start an own studio, once', async () => {
      const { body } = await call('POST', '/organizations/invitations', {
        as: bob,
        body: { email: `rosa-${run}@example.com`, role: 'CLIENT' },
      });
      const token = /token=([0-9a-f]{48})/.exec(mails[mails.length - 1])![1];
      const name = `Rosa ${run}`;
      const rosa = toSession(
        await call('POST', '/organizations/invitations/accept', { headers, body: { token, name, password: 'correct-horse' } }),
      );
      expect(body.role).toBe('CLIENT');
      const start = () => call('POST', '/auth/me/studio', { as: rosa });

      // Who is in a studio stays there.
      expect((await start()).status).toBe(409);
      expect((await call('DELETE', `/organizations/members/${rosa.user.id}`, { as: bob })).status).toBe(204);

      const answers = await Promise.all([start(), start()]);
      expect(answers.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(await plans.organization.count({ where: { name: { startsWith: name } } })).toBe(1);
      const me = (await call('GET', '/auth/me', { as: rosa })).body;
      expect(me.role).toBe('OWNER');
      expect(me.organizationId).not.toBe(bob.user.organizationId);
      expect((await call('POST', '/projects', { as: rosa, body: { name: 'My first' } })).status).toBe(201);
      expect((await call('POST', '/auth/me/studio')).status).toBe(401);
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
      const again = await call('POST', `${tasks}/${open}/dependencies`, { as: owner, body: { dependsOnTaskId: internal } });
      expect(again.status).toBe(409);
      expect(again.body.message).toBe('This task already waits for that one');
      expect(link.status).toBe(201);
      const list = await call('GET', tasks, { as: client });
      expect(list.body.map(({ id }: { id: string }) => id)).toEqual([open]);
      expect(list.body[0].dependencies).toEqual([]);
      expect(JSON.stringify(list.body)).not.toContain(internal);
      const progress = async (as: Session) =>
        (await call('GET', '/projects', { as })).body.data.find(({ id }: { id: string }) => tasks.includes(id)).progress.total;
      expect([await progress(owner), await progress(client)]).toEqual([2, 1]);
      for (const path of ['comments', 'activity']) {
        expect((await call('GET', `${tasks}/${internal}/${path}`, { as: client })).status).toBe(404);
        expect((await call('GET', `${tasks}/${open}/${path}`, { as: alice })).status).toBe(404);
      }
      expect((await call('POST', `${tasks}/${internal}/comments`, { as: client, body: { body: 'hi' } })).status).toBe(404);
      expect((await call('GET', '/organizations/members', { as: client })).status).toBe(403);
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

    it('lets only the client approve, and only the text they saw', async () => {
      const id = await newTask({ title: 'Homepage', description: 'Blue' });
      const path = `${tasks}/${id}`;
      const ask = (as = member) => call('POST', `${path}/approval-request`, { as });
      const see = async () => (await call('GET', tasks, { as: client })).body.find((task: { id: string }) => task.id === id);
      const answer = (body: object, as = client) => call('POST', `${path}/approval`, { as, body });

      expect((await call('POST', `${tasks}/${internal}/approval-request`, { as: owner })).status).toBe(400);
      expect((await call('POST', `/projects/${projectId}/tasks/${taskId}/approval-request`, { as: alice })).status).toBe(400);
      expect((await ask(alice)).status).toBe(404);
      expect((await ask(client)).status).toBe(403);
      expect((await answer({ approved: true, updatedAt: (await see()).updatedAt })).status).toBe(409);
      expect((await ask()).status).toBe(204);
      expect((await ask()).status).toBe(409);
      expect((await notifications(client)).data[0]).toMatchObject({ type: 'APPROVAL_REQUESTED', title: 'Homepage' });
      for (let i = 0; i < 40 && !mails.some((mail) => mail.includes('asks you to approve')); i++) {
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      expect(mails.some((mail) => mail.includes('asks you to approve') && mail.includes(`?task=${id}`))).toBe(true);

      const old = (await see()).updatedAt;
      await update(id, { description: 'Red' });
      expect((await answer({ approved: true, updatedAt: old })).status).toBe(409);
      const { updatedAt } = await see();
      expect((await answer({ approved: true, updatedAt }, owner)).status).toBe(403);
      expect((await answer({ approved: false, updatedAt })).status).toBe(400);
      expect((await answer({ approved: false, comment: 'Darker, please', updatedAt })).status).toBe(204);
      expect((await call('GET', `${path}/comments`, { as: owner })).body[0].body).toBe('Darker, please');
      // The person who asked and the person who made the task are both told.
      expect((await notifications(member)).data[0].type).toBe('CHANGES_REQUESTED');
      expect((await notifications(owner)).data[0].type).toBe('CHANGES_REQUESTED');

      expect((await ask()).status).toBe(204);
      const body = { approved: true, updatedAt: (await see()).updatedAt };
      const answers = await Promise.all([answer(body), answer(body)]);
      expect(answers.map(({ status }) => status).sort()).toEqual([204, 409]);
      await update(id, { priority: 'HIGH', title: 'Homepage' });
      expect((await see()).approval).toBe('APPROVED');
      await update(id, { title: 'Homepage and footer' });
      expect((await see()).approval).toBeNull();

      expect((await ask()).status).toBe(204);
      expect((await call('DELETE', `${path}/approval-request`, { as: member })).status).toBe(204);
      expect((await see()).approval).toBeNull();
      expect((await ask()).status).toBe(204);
      expect((await update(id, { isInternal: true })).body.approval).toBeNull();
      await update(id, { isInternal: false });

      const { body: history } = await call('GET', `${path}/activity`, { as: client });
      expect(history.find(({ to }: { to: string }) => to === 'APPROVED')).toMatchObject({
        field: 'approval',
        from: 'REQUESTED',
        actor: { name: 'Clio' },
      });
      expect((await call('DELETE', path, { as: owner })).status).toBe(200);
    });

    it('shows on the dashboard what waits for each person', async () => {
      const dashboard = async (as: Session) => (await call('GET', '/dashboard', { as })).body;
      const titles = async (as: Session) => (await dashboard(as)).waiting.map(({ title }: { title: string }) => title);
      const day = (offset: number) => new Date(Date.now() + offset * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

      const fresh = await register('Dina');
      expect(await dashboard(fresh)).toEqual({
        today: day(0),
        waiting: [],
        waitingTotal: 0,
        projects: [],
        taskCounts: { TODO: 0, IN_PROGRESS: 0, IN_REVIEW: 0, DONE: 0 },
        due: [],
        steps: { project: false, task: false, client: false },
      });

      const ids = [
        await newTask({ title: 'Late and mine', dueDate: day(-5), assigneeId: member.user.id }),
        await newTask({ title: 'Late and of the owner', dueDate: day(-4), assigneeId: owner.user.id }),
        await newTask({ title: 'Late, internal, of nobody', dueDate: day(-3), isInternal: true }),
        await newTask({ title: 'Late but done', dueDate: day(-3), status: 'DONE' }),
        await newTask({ title: 'Due later', dueDate: day(5) }),
      ];
      const design = await newTask({ title: 'Design', status: 'DONE', dueDate: day(-2) });
      ids.push(design);
      expect((await call('POST', `${tasks}/${design}/approval-request`, { as: owner })).status).toBe(204);

      expect(await titles(owner)).toEqual(['Late and mine', 'Late and of the owner', 'Late, internal, of nobody']);
      expect(await titles(member)).toEqual(['Late and mine', 'Late, internal, of nobody']);
      expect(await titles(client)).toEqual(['Design']);
      expect((await dashboard(client)).waiting[0].isLate).toBe(false);
      expect(await titles(alice)).not.toContain('Design');

      const { updatedAt } = (await call('GET', tasks, { as: client })).body.find(({ id }: { id: string }) => id === design);
      const answer = { approved: false, comment: 'Bigger, please', updatedAt };
      expect((await call('POST', `${tasks}/${design}/approval`, { as: client, body: answer })).status).toBe(204);
      expect(await titles(client)).toEqual([]);
      expect(await titles(member)).toEqual(['Design', 'Late and mine', 'Late, internal, of nobody']);

      const seen = await dashboard(client);
      expect(seen.steps).toBeNull();
      expect((await dashboard(member)).steps).toBeNull();
      expect((await dashboard(owner)).steps).toEqual({ project: true, task: true, client: true });
      const { progress } = (await dashboard(owner)).projects[0];
      expect(progress).toMatchObject({ done: 2, late: 3 });
      expect(progress.nextDueDate.slice(0, 10)).toBe(day(5));
      // Clients must not learn from the numbers that there are internal tasks.
      expect(seen.projects[0].progress).toMatchObject({ late: 2, total: (await call('GET', tasks, { as: client })).body.length });
      expect(JSON.stringify(seen)).not.toContain('internal');
      expect(seen.projects[0]).not.toHaveProperty('lastTaskNumber');

      const dueTitles = ({ due }: { due: { title: string }[] }) => due.map(({ title }) => title);
      expect(dueTitles(await dashboard(owner))).toEqual([
        'Late and mine', 'Late and of the owner', 'Late, internal, of nobody', 'Due later',
      ]);
      expect(dueTitles(seen)).toEqual(['Late and mine', 'Late and of the owner', 'Due later']);
      const sum = (counts: Record<string, number>) => Object.values(counts).reduce((total, each) => total + each, 0);
      expect(sum(seen.taskCounts)).toBe(seen.projects[0].progress.total);
      expect(seen.taskCounts.DONE).toBe(2);

      const newer = await call('POST', '/projects', { as: owner, body: { name: `Finished ${run}` } });
      await call('PATCH', `/projects/${newer.body.id}`, { as: owner, body: { status: 'COMPLETED' } });
      expect((await dashboard(owner)).projects.map(({ status }: { status: string }) => status)).toEqual(['ACTIVE', 'COMPLETED']);
      const hidden = await call('POST', `/projects/${newer.body.id}/tasks`, { as: owner, body: { title: 'In a finished project', dueDate: day(1) } });
      expect(hidden.status).toBe(201);
      expect(dueTitles(await dashboard(owner))).not.toContain('In a finished project');

      for (const id of ids) expect((await call('DELETE', `${tasks}/${id}`, { as: owner })).status).toBe(200);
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
        await expect(db.$executeRaw`TRUNCATE "tb_audit_logs"`).rejects.toThrow('The audit log cannot be changed');

        // Erasing a person must not open a way to change what happened, or who somebody else was.
        const saved = await db.auditLog.findFirstOrThrow();
        for (const [person, data] of [
          [saved.actorId, { action: 'x' }],
          [saved.actorId, { actorEmail: 'someone@example.com' }],
          [saved.actorId, { createdAt: new Date(0) }],
          ['somebody else', { actorEmail: 'deleted account', ip: null }],
        ] as const) {
          const change = db.$transaction([
            db.$executeRaw`SELECT set_config('app.erase_person', ${person}, true)`,
            db.auditLog.update({ where: { id: saved.id }, data }),
          ]);
          await expect(change).rejects.toThrow('The audit log cannot be changed');
        }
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

    it('remembers for each person that they have seen the guide, and does not log it', async () => {
      const isSeen = async (as: Session) => Boolean((await call('GET', '/auth/me', { as })).body.guideDoneAt);
      expect(await isSeen(dana)).toBe(false);
      expect((await call('POST', '/auth/me/guide-done')).status).toBe(401);
      expect((await call('POST', '/auth/me/guide-done', { as: dana })).status).toBe(204);
      expect([await isSeen(dana), await isSeen(alice)]).toEqual([true, false]);
      expect(await plans.auditLog.count({ where: { path: { contains: 'guide-done' } } })).toBe(0);
    });

    it('saves the profile and refuses wrong values', async () => {
      const picture = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
      const saved = await call('PATCH', '/auth/me', {
        as: dana,
        body: { name: ' Dana D ', timezone: 'Asia/Ho_Chi_Minh', avatarUrl: picture },
      });
      expect(saved.body).toMatchObject({ name: 'Dana D', timezone: 'Asia/Ho_Chi_Minh', avatarUrl: picture, hasPassword: true });
      expect(saved.body.organization).toEqual({ name: "dana's studio", locale: 'en-US', currency: 'USD', timezone: null, weekStartsOn: 1 });
      expect(JSON.stringify(saved.body)).not.toContain('passwordHash');

      for (const body of [
        { name: '  ' },
        { name: null },
        { timezone: 'Mars/Base' },
        { avatarUrl: 'https://tracker.example/x.jpg' },
        { avatarUrl: 'data:image/svg+xml;base64,AAAA' },
        { mutedNotifications: null },
        { emailNotifications: ['NOPE'] },
        { dueReminders: 'yes' },
        { dueReminders: null },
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

    it('takes the studio name from the sign-up, and clears old sessions', async () => {
      const body = { name: 'Newcomer', email: `newcomer-${run}@example.com`, password: 'browser-test-pass', studioName: ' New & Co ' };
      const newcomer = await call('POST', '/auth/register', { headers: { 'cf-connecting-ip': '203.0.113.78' }, body });
      expect(newcomer.status).toBe(201);
      const prisma = new PrismaClient({ datasourceUrl: databaseUrl });
      const { organizationId, id: userId } = newcomer.body.user;
      expect((await prisma.organization.findUniqueOrThrow({ where: { id: organizationId } })).name).toBe('New & Co');
      await prisma.refreshToken.updateMany({ where: { userId }, data: { expiresAt: new Date('2026-01-01') } });
      expect((await login(body.email, body.password)).status).toBe(200);
      expect(await prisma.refreshToken.count({ where: { userId } })).toBe(1);
      await prisma.$disconnect();
    });

    it('names the studio in its invitations', async () => {
      const saved = await call('PATCH', '/organizations/settings', { as: dana, body: { name: '  Northwind Studio ' } });
      expect(saved.body.name).toBe('Northwind Studio');
      expect((await call('GET', '/auth/me', { as: dana })).body.organization.name).toBe('Northwind Studio');
      const body = { email: `named-${run}@example.com`, role: 'CLIENT' };
      const invited = await call('POST', '/organizations/invitations', { as: dana, body });
      expect(invited.status).toBe(201);
      expect(invited.body).not.toHaveProperty('organization');
      const mail = mails[mails.length - 1];
      expect(mail).toContain('Subject: Northwind Studio invites you');
      const token = /token=([0-9a-f]{48})/.exec(mail)![1];
      const preview = await call('POST', '/organizations/invitations/preview', { body: { token } });
      expect(preview.body.organizationName).toBe('Northwind Studio');
      await call('PATCH', '/organizations/settings', { as: dana, body: { name: "dana's studio" } });
    });

    it('lets only owners and admins change the studio formats', async () => {
      const saved = await call('PATCH', '/organizations/settings', { as: dana, body: { locale: 'vi-VN', currency: 'VND', weekStartsOn: 0 } });
      expect(saved.body).toEqual({ name: "dana's studio", locale: 'vi-VN', currency: 'VND', timezone: null, weekStartsOn: 0 });
      expect((await call('GET', '/auth/me', { as: alice })).body.organization.locale).toBe('en-US');
      for (const body of [{ locale: 'xx' }, { currency: 'ABC' }, { currency: null }, { weekStartsOn: 9 }, { slug: 'x' }, { name: ' ' }, { name: null }, { name: 'x'.repeat(121) }]) {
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
      expect((await call('GET', `/tickets/${ticketId}`, { as: clientB })).status).toBe(404);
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

    it('reminds each person once a day of their own work that is due', async () => {
      const { organizationId } = owner.user;
      // A place where it is already after 8:00 and still the same day.
      const timezone = new Date().getUTCHours() >= 8 ? 'UTC' : 'Asia/Tokyo';
      const day = (days: number) => {
        const local = new Date().toLocaleDateString('sv-SE', { timeZone: timezone });
        return new Date(Date.parse(local) + days * 24 * 3600 * 1000);
      };
      const broken = await prisma.user.create({
        data: { email: `broken-${run}@example.com`, name: 'Broken', role: 'MEMBER', organizationId, timezone, passwordHash: 'x' },
      });
      const { workspaceId } = await prisma.project.findUniqueOrThrow({ where: { id: project } });
      const finished = await prisma.project.create({
        data: { name: 'Finished', slug: `finished-${run}`, status: 'COMPLETED', organizationId, workspaceId },
      });
      const people = [owner, member, client].map(({ user }) => user.id);
      let number = 9000;
      const add = (title: string, assigneeId: string, dueDate: Date, more = {}) =>
        prisma.task.create({
          data: { title, assigneeId, dueDate, projectId: project, organizationId, workspaceId, number: ++number, position: 1, creatorId: owner.user.id, ...more } as any,
        });
      await add('is late', member.user.id, day(-3));
      await add('is due today', member.user.id, day(0));
      await add('is due tomorrow', member.user.id, day(1));
      await add('is due later', member.user.id, day(2));
      await add('is done', member.user.id, day(0), { status: 'DONE' });
      await add('is finished', member.user.id, day(0), { projectId: finished.id });
      for (const id of [owner.user.id, client.user.id, broken.id]) await add('of somebody else', id, day(0));
      expect((await call('PATCH', '/auth/me', { as: owner, body: { dueReminders: false } })).body.dueReminders).toBe(false);
      await prisma.user.updateMany({ where: { id: { in: [...people, bob.user.id] } }, data: { timezone, remindedOn: null } });

      const reminders = ({ email }: { email: string }) =>
        mails.filter((mail) => mail.includes(`To: ${email}`) && mail.includes('These tasks are assigned to you'));
      // Two servers look at the same time.
      const servers = [startApi({ PORT: '0', SMTP_URL: mailUrl }), startApi({ PORT: '0', SMTP_URL: mailUrl })];
      try {
        await waitFor(async () => reminders(member.user).length > 0);
        await waitFor(async () => (await prisma.user.findUniqueOrThrow({ where: { id: bob.user.id } })).remindedOn);
        await waitFor(async () => (await prisma.user.findUniqueOrThrow({ where: { id: broken.id } })).remindedOn);
        await new Promise((resolve) => setTimeout(resolve, 1000));
      } finally {
        servers.forEach((server) => server.kill());
      }
      const [mail, ...second] = reminders(member.user);
      expect(second).toEqual([]);
      expect(mail).toContain('Subject: 3 of your tasks are due');
      expect(mail).toMatch(/Late since .*is late[^]*Today: is due today[^]*Tomorrow: is due tomorrow/);
      expect(mail).not.toMatch(/due later|is done|is finished|somebody else/);
      expect(mail).toContain('/settings?tab=notifications');
      for (const { user } of [owner, client, bob]) expect(reminders(user)).toEqual([]);

      // The next tests count the tasks and the people.
      await prisma.task.deleteMany({ where: { number: { gt: 9000 }, organizationId } });
      await prisma.project.delete({ where: { id: finished.id } });
      await prisma.user.delete({ where: { id: broken.id } });
      await prisma.user.updateMany({ where: { id: { in: [...people, bob.user.id] } }, data: { timezone: null } });
    }, 30_000);

    it('creates no recurring tasks in a closed project', async () => {
      const { id: closing } = (await call('POST', '/projects', { as: owner, body: { name: `Closing ${run}` } })).body;
      const path = `/projects/${closing}/recurring-tasks`;
      const template = { title: 'Weekly report', frequency: 'WEEKLY', startOn: today };
      const { id } = (await call('POST', path, { as: owner, body: template })).body;
      const count = async () => (await call('GET', `/projects/${closing}/tasks`, { as: owner })).body.length;
      /** The day has come again, and switching it on makes the server look. */
      const runAgain = async () => {
        await prisma.recurringTask.update({ where: { id }, data: { nextRunOn: new Date(today) } });
        expect((await call('PATCH', `${path}/${id}`, { as: owner, body: { isActive: true } })).status).toBe(204);
      };
      await waitFor(async () => (await count()) === 1);
      for (const status of ['COMPLETED', 'ARCHIVED']) {
        expect((await call('PATCH', `/projects/${closing}`, { as: owner, body: { status } })).status).toBe(200);
        await runAgain();
      }
      // Long enough for a task that should not come.
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(await count()).toBe(1);
      expect((await call('PATCH', `/projects/${closing}`, { as: owner, body: { status: 'ACTIVE' } })).status).toBe(200);
      await runAgain();
      await waitFor(async () => (await count()) === 2);
      expect((await call('DELETE', `/projects/${closing}`, { as: owner })).status).toBeLessThan(300);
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
      await waitFor(async () => (await reports()).length > 0);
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
    const port = await findFreePort();
    const child = startApi({ ...PRODUCTION, PORT: String(port), NODE_ENV: 'production', API_DOCS_PASSWORD: 'open-the-docs' });
    try {
      await waitUntilRunning(child);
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

  describe('connected services', () => {
    let nora: Session;
    let site: string;
    let tasksPath: string;
    const db = new PrismaClient({ datasourceUrl: databaseUrl });
    const { state } = services;

    const waitFor = async (check: () => boolean | Promise<boolean>) => {
      for (let i = 0; i < 300; i++) {
        if (await check()) return;
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error(`Never happened: ${check}`);
    };
    const createTask = async (title: string) => {
      const { status, body } = await call('POST', tasksPath, { as: nora, body: { title } });
      expect(status).toBe(201);
      return body;
    };
    const getTask = async (id: string) =>
      (await call('GET', tasksPath, { as: nora })).body.find((task: any) => task.id === id);
    const history = async (id: string, as = nora) => (await call('GET', `${tasksPath}/${id}/activity`, { as })).body;

    beforeAll(async () => {
      nora = await register('nora');
      site = (await call('POST', '/projects', { as: nora, body: { name: 'Site' } })).body.id;
      tasksPath = `/projects/${site}/tasks`;
    });
    afterAll(() => db.$disconnect());

    /** Someone of the studio of Nora, without spending an invitation. */
    const join = async (name: string, role: string) => {
      const session = await register(name);
      const { organizationId } = nora.user;
      await db.user.update({ where: { id: session.user.id }, data: { role: role as UserRole, organizationId } });
      if (role === 'CLIENT') await db.projectClient.create({ data: { projectId: site, userId: session.user.id } });
      return session;
    };

    it('numbers the tasks of a project without gaps or doubles', async () => {
      const tasks = await Promise.all(['a', 'b', 'c', 'd', 'e'].map(createTask));
      expect(tasks.map(({ number }) => number).sort()).toEqual([1, 2, 3, 4, 5]);
    });

    it('tells Slack, and stops after three failures', async () => {
      const url = `${apiEnv.SLACK_WEBHOOK_ORIGIN}/services/T/B/x`;
      const save = (secretUrl?: string, as = nora) => call('PUT', '/integrations/slack', { as, body: { secretUrl } });
      expect((await save('http://169.254.169.254/latest')).status).toBe(400);
      expect((await save(`${apiEnv.SLACK_WEBHOOK_ORIGIN}@evil.example/services`)).status).toBe(400);
      expect((await save(url)).status).toBe(204);
      expect(state.slack).toHaveLength(1);

      await createTask('<!channel> & more');
      await waitFor(() => state.slack.length === 2);
      expect(state.slack[1].blocks[0].text.text).toContain('&lt;!channel&gt; &amp; more');
      await call('PATCH', `/projects/${site}`, { as: nora, body: { status: 'COMPLETED' } });
      await waitFor(() => state.slack.length === 3);
      await call('PATCH', `/projects/${site}`, { as: nora, body: { status: 'COMPLETED' } });

      const stored = await db.slackConnection.findUniqueOrThrow({ where: { organizationId: nora.user.organizationId } });
      expect(stored.secretUrl).not.toContain('services');
      const audit = await call('GET', '/audit-logs', { as: nora });
      expect(JSON.stringify([(await call('GET', '/integrations/slack', { as: nora })).body, audit.body])).not.toContain('/services/T');

      state.slackStatus = 500;
      const before = mails.length;
      for (let i = 4; i <= 6; i++) {
        await createTask(`fails ${i}`);
        await waitFor(() => state.slack.length === i);
      }
      await waitFor(() => mails.length > before);
      expect(mails.slice(before)).toHaveLength(1);
      expect((await call('GET', '/integrations/slack', { as: nora })).body.connection).toEqual({ isActive: false, lastError: 'error 500' });
      await createTask('silent');
      state.slackStatus = 200;
      expect((await save()).status).toBe(204);
      expect(state.slack).toHaveLength(7);
      expect((await call('GET', '/integrations/slack', { as: bob })).body.connection).toBeNull();
    }, 20_000);

    describe('GitHub and deployments', () => {
      let github: { id: string; secret: string };
      const connect = async (provider: string, body: object, as = nora) =>
        call('PUT', `/projects/${site}/connections/${provider}`, { as, body });
      const hookId = ({ hookUrl }: { hookUrl: string }) => hookUrl.split('/').pop()!;
      const post = async (id: string, payload: object, sign: (body: string) => Record<string, string>) => {
        const body = JSON.stringify(payload);
        const headers = { 'content-type': 'application/json', ...sign(body) };
        return (await fetch(`${base}/hooks/${id}`, { method: 'POST', headers, body })).status;
      };
      const hmac = (algorithm: string, secret: string, body: string) => createHmac(algorithm, secret).update(body).digest('hex');
      const repository = { full_name: 'studio/site', default_branch: 'main' };
      const send = (event: string, payload: object, secret = github.secret) =>
        post(github.id, { repository, ...payload }, (body) => ({
          'x-github-event': event,
          'x-hub-signature-256': `sha256=${hmac('sha256', secret, body)}`,
        }));
      const commit = (message: string, id = randomBytes(20).toString('hex')) => ({ id, message, url: `https://github.com/studio/site/commit/${id}` });

      beforeAll(async () => {
        expect((await connect('GITHUB', { repository: 'studio/site' }, bob)).status).toBe(404);
        expect((await connect('GITHUB', {})).status).toBe(400);
        const { status, body } = await connect('GITHUB', { repository: 'studio/site', token: 'ghp_test' });
        expect(status).toBe(200);
        github = { id: hookId(body), secret: body.secret };
        const list = (await call('GET', `/projects/${site}/connections`, { as: nora })).body;
        expect(list[0]).toEqual({ provider: 'GITHUB', hookUrl: body.hookUrl, repository: 'studio/site', hasToken: true });
      });

      it('refuses what is not signed, and another repository', async () => {
        const { id, number } = await createTask('Untouched');
        const payload = { ref: 'refs/heads/main', commits: [commit(`Fixes TASK-${number}`)] };
        expect(await send('push', payload, 'wrong')).toBe(401);
        expect(await post(randomUUID(), payload, () => ({}))).toBe(404);
        expect(await send('push', { ...payload, repository: { full_name: 'evil/site', default_branch: 'main' } })).toBe(204);
        expect((await getTask(id)).status).toBe('TODO');
      });

      it('moves tasks with commits', async () => {
        const task = await createTask('Menu');
        const first = commit(`Start TASK-${task.number}\n\nmore`);
        expect(await send('push', { ref: 'refs/heads/menu', commits: [first] })).toBe(204);
        expect((await getTask(task.id)).status).toBe('IN_PROGRESS');
        // The same push again changes nothing.
        await call('PATCH', `${tasksPath}/${task.id}`, { as: nora, body: { status: 'TODO' } });
        await send('push', { ref: 'refs/heads/menu', commits: [first] });
        expect((await getTask(task.id)).status).toBe('TODO');
        expect((await history(task.id)).filter(({ field }: any) => field === 'commit')).toHaveLength(1);

        // Closing counts only on the main branch, also for a commit that was seen before.
        const last = commit(`Fixes TASK-${task.number}`);
        await send('push', { ref: 'refs/heads/menu', commits: [last] });
        expect((await getTask(task.id)).status).toBe('IN_PROGRESS');
        await send('push', { ref: 'refs/heads/main', commits: [last] });
        expect((await getTask(task.id)).status).toBe('DONE');
      });

      it('notes why a blocked task was not closed', async () => {
        const [blocker, blocked] = [await createTask('First'), await createTask('Second')];
        await call('POST', `${tasksPath}/${blocked.id}/dependencies`, { as: nora, body: { dependsOnTaskId: blocker.id } });
        expect(await send('push', { ref: 'refs/heads/main', commits: [commit(`Fix TASK-${blocked.number}`)] })).toBe(204);
        expect((await getTask(blocked.id)).status).not.toBe('DONE');
        expect((await history(blocked.id)).some(({ field }: any) => field === 'note')).toBe(true);
      });

      it('makes tasks from issues and keeps both conversations together', async () => {
        const issue = { number: 7, title: 'Broken link', body: 'On the home page', html_url: 'https://github.com/studio/site/issues/7' };
        await send('issues', { action: 'opened', issue });
        await send('issues', { action: 'opened', issue });
        const made = (await call('GET', tasksPath, { as: nora })).body.filter(({ title }: any) => title === 'Broken link');
        expect(made).toHaveLength(1);
        expect(made[0].isInternal).toBe(true);

        const comment = { id: 1, body: 'I can see it too', user: { login: 'octo', type: 'User' } };
        await send('issue_comment', { action: 'created', issue, comment });
        await send('issue_comment', { action: 'created', issue, comment });
        await send('issue_comment', { action: 'created', issue, comment: { ...comment, id: 2, user: { login: 'ci', type: 'Bot' } } });
        const comments = `${tasksPath}/${made[0].id}/comments`;
        expect((await call('GET', comments, { as: nora })).body).toMatchObject([{ author: null, githubAuthor: 'octo', body: 'I can see it too' }]);

        await call('POST', comments, { as: nora, body: { body: 'Fixed soon' } });
        await waitFor(() => state.github.length === 1);
        const [sent] = state.github;
        expect(sent).toMatchObject({ path: '/repos/studio/site/issues/7/comments', authorization: 'Bearer ghp_test' });
        // Our own comment comes back as an event.
        await send('issue_comment', { action: 'created', issue, comment: { ...comment, id: 3, body: sent.body.body } });
        expect((await call('GET', comments, { as: nora })).body).toHaveLength(2);

        await send('issues', { action: 'closed', issue });
        expect((await getTask(made[0].id)).status).toBe('DONE');
        await send('issues', { action: 'reopened', issue });
        expect((await getTask(made[0].id)).status).toBe('TODO');
      });

      it('links pull requests and hides the work on the code from clients', async () => {
        const task = await createTask('Header');
        const pull_request = {
          number: 8, title: 'Header', body: `Closes TASK-${task.number}`, merged: false,
          html_url: 'https://github.com/studio/site/pull/8', head: { ref: 'header' }, base: { ref: 'main' },
        };
        await send('pull_request', { action: 'opened', pull_request });
        await send('pull_request_review_comment', { action: 'created', pull_request, comment: { id: 1, body: 'Rename this', user: { login: 'octo', type: 'User' } } });
        const client = await join('cleo', 'CLIENT');
        const comments = `${tasksPath}/${task.id}/comments`;
        expect((await call('GET', comments, { as: nora })).body).toHaveLength(1);
        expect((await call('GET', comments, { as: client })).body).toEqual([]);
        expect((await history(task.id, client)).map(({ field }: any) => field)).toEqual(['created']);

        // What a client writes stays here.
        await call('POST', comments, { as: client, body: { body: 'Private words' } });
        await send('pull_request', { action: 'closed', pull_request: { ...pull_request, merged: true } });
        expect((await getTask(task.id)).status).toBe('DONE');
        expect(JSON.stringify(state.github)).not.toContain('Private words');
      });

      it('shows deployments of Vercel and Netlify', async () => {
        const task = await createTask('Footer');
        const vercel = hookId((await connect('VERCEL', { secret: 'secret-made-by-vercel' })).body);
        const deployment = { url: 'site-abc.vercel.app', meta: { githubCommitMessage: `Footer TASK-${task.number}`, githubCommitRef: 'x' } };
        const fromVercel = (type: string, secret = 'secret-made-by-vercel') =>
          post(vercel, { type, payload: { deployment } }, (body) => ({ 'x-vercel-signature': hmac('sha1', secret, body) }));
        expect(await fromVercel('deployment.created', 'wrong')).toBe(401);
        expect(await fromVercel('deployment.created')).toBe(204);
        expect(await fromVercel('deployment.error')).toBe(204);
        expect(await fromVercel('deployment.error')).toBe(204);

        const { body } = await connect('NETLIFY', {});
        const part = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
        const event = { state: 'ready', branch: `task-${task.number}`, title: null, deploy_ssl_url: 'javascript:alert(1)' };
        expect(await post(hookId(body), event, (text) => {
          const token = `${part({ alg: 'HS256', typ: 'JWT' })}.${part({ iss: 'netlify', sha256: createHash('sha256').update(text).digest('hex') })}`;
          return { 'x-webhook-signature': `${token}.${createHmac('sha256', body.secret).update(token).digest('base64url')}` };
        })).toBe(204);

        const entries = (await history(task.id)).filter(({ field }: any) => field === 'deployment');
        expect(entries.map(({ to, url }: any) => [to, url]).reverse()).toEqual([
          ['Building on Vercel', 'https://site-abc.vercel.app'],
          ['Failed on Vercel', 'https://site-abc.vercel.app'],
          ['Succeeded on Netlify', null],
        ]);
      });

      it('forgets the token when the repository changes', async () => {
        const { body } = await connect('GITHUB', { repository: 'studio/other' });
        expect(body).toMatchObject({ hasToken: false });
        expect(body.secret).toBeUndefined();
      });
    });

    describe('billing', () => {
      const customer = () => `ctm_${nora.user.organizationId}`;
      const webhook = async (event_type: string, secret = PADDLE_WEBHOOK_SECRET) => {
        const body = JSON.stringify({ event_id: 'evt_1', event_type, data: { customer_id: customer() } });
        const ts = Math.floor(Date.now() / 1000);
        const h1 = createHmac('sha256', secret).update(`${ts}:${body}`).digest('hex');
        const headers = { 'content-type': 'application/json', 'paddle-signature': `ts=${ts};h1=${h1}` };
        return (await fetch(`${base}/billing/webhook`, { method: 'POST', headers, body })).status;
      };
      /** What Paddle knows about the subscription of Nora. A message tells the API to look. */
      const subscribe = async (status: string, price = 'pri_unlimited') => {
        const items = [{ quantity: 1, price: { id: price } }];
        state.subscriptions = [{ id: 'sub_1', customer_id: customer(), status, items }];
        expect(await webhook('subscription.updated')).toBe(204);
      };
      const billing = async () => (await call('GET', '/billing', { as: nora })).body;
      const createProject = (name: string) => call('POST', '/projects', { as: nora, body: { name } });
      const setStatus = (id: string, status: string) => call('PATCH', `/projects/${id}`, { as: nora, body: { status } });
      let milo: Session;

      beforeAll(async () => {
        milo = await join('milo', 'MEMBER');
        await db.organization.update({ where: { id: nora.user.organizationId }, data: { plan: 'FREE' } });
      });
      // The tests after this block use everything.
      afterAll(() => subscribe('active'));

      it('shows the price of each plan with coupons, and refuses codes that do not work', async () => {
        const preview = (plan: string, coupon?: string) => call('POST', '/billing/preview', { as: nora, body: { plan, coupon } });
        // The team has two people now, which changes nothing.
        expect((await preview('STARTER', 'WELCOME20')).body).toEqual({ currency: 'USD', subtotal: 800, discount: 160, tax: 0, total: 640 });
        expect((await preview('PRO')).body.total).toBe(1600);
        expect((await preview('UNLIMITED')).body.total).toBe(5000);
        for (const plan of ['FREE', 'NOPE', undefined]) expect((await preview(plan as string)).status).toBe(400);
        for (const code of ['NOPE', 'OTHERPLAN', 'USEDUP']) expect((await preview('PRO', code)).status).toBe(400);
      });

      it('starts a checkout for one studio, never for seats', async () => {
        const checkout = (plan: string, coupon?: string) => call('POST', '/billing/checkout', { as: nora, body: { plan, coupon } });
        // Her address already pays for another studio, whose invoices she must not see here.
        state.customers = [{ id: 'ctm_other', email: nora.user.email, custom_data: { organizationId: 'other' } }];
        expect((await checkout('STARTER')).status).toBe(409);
        // A first try that stopped halfway left her own customer behind.
        state.customers = [{ id: customer(), email: nora.user.email, custom_data: { organizationId: nora.user.organizationId } }];
        expect((await checkout('STARTER', 'WELCOME20')).body.url).toMatch(/\/pay\?_ptxn=txn_new$/);
        await checkout('PRO');
        await checkout('UNLIMITED');
        expect(state.checkouts).toEqual([
          { items: [{ price_id: 'pri_starter', quantity: 1 }], customer_id: customer(), discount_id: 'dsc_WELCOME20' },
          { items: [{ price_id: 'pri_pro', quantity: 1 }], customer_id: customer() },
          { items: [{ price_id: 'pri_unlimited', quantity: 1 }], customer_id: customer() },
        ]);
      });

      it('takes the plan from the subscription, and falls back to Free when it ends', async () => {
        state.subscriptions = [{ id: 'sub_1', customer_id: customer(), status: 'active', items: [{ quantity: 1, price: { id: 'pri_pro' } }] }];
        expect(await webhook('subscription.updated', 'wrong')).toBe(400);
        expect(await billing()).toMatchObject({ plan: 'FREE', status: null });

        for (const [status, plan] of [['active', 'PRO'], ['past_due', 'PRO'], ['canceled', 'FREE'], ['active', 'PRO'], ['paused', 'FREE']]) {
          await subscribe(status, 'pri_pro');
          expect([status, (await billing()).plan]).toEqual([status, plan]);
          // Nobody is locked out, whatever happens to the payment.
          expect((await call('GET', '/projects', { as: milo })).status).toBe(200);
        }
        const changes = await db.auditLog.findMany({
          where: { organizationId: nora.user.organizationId, action: 'changePlan', actorId: 'system' }, orderBy: { createdAt: 'asc' },
        });
        // Only the four real changes, not the messages that changed nothing.
        expect(changes.slice(-4).map((entry) => (entry.changes as any).plan)).toEqual([
          { from: 'FREE', to: 'PRO' }, { from: 'PRO', to: 'FREE' }, { from: 'FREE', to: 'PRO' }, { from: 'PRO', to: 'FREE' },
        ]);
        expect((await call('GET', '/auth/me', { as: milo })).body.plan).toBe('FREE');
        expect((await call('GET', '/billing', { as: milo })).status).toBe(403);
        expect((await call('POST', '/billing/portal', { as: nora })).body.url).toContain('customer-portal.paddle.com');

        // A new subscription counts, although Paddle keeps the old one.
        const [paused] = state.subscriptions;
        state.subscriptions = [paused, { ...paused, id: 'sub_2', status: 'active' }];
        await webhook('subscription.created');
        expect((await billing()).plan).toBe('PRO');
        // A price that is missing in our settings must not take the plan away.
        await subscribe('active', 'pri_unknown');
        expect((await billing()).plan).toBe('PRO');
      });

      it('moves a running subscription up and down', async () => {
        await subscribe('active', 'pri_starter');
        const change = (plan: string, as = nora) => call('PUT', '/billing/plan', { as, body: { plan } });
        const preview = async (plan: string) => (await call('POST', '/billing/preview', { as: nora, body: { plan } })).body;
        expect((await change('PRO', milo)).status).toBe(403);
        expect((await change('STARTER')).status).toBe(409);
        expect((await change('FREE')).status).toBe(400);
        expect((await call('POST', '/billing/checkout', { as: nora, body: { plan: 'PRO' } })).status).toBe(409);

        state.updates = [];
        expect(await preview('PRO')).toMatchObject({ total: 1600, change: { isCharge: true, amount: 400 } });
        expect((await change('PRO')).status).toBe(204);
        expect((await billing()).plan).toBe('PRO');
        expect(await preview('STARTER')).toMatchObject({ total: 800, change: { isCharge: false, amount: 400 } });
        expect((await change('STARTER')).status).toBe(204);
        expect((await billing()).plan).toBe('STARTER');
        expect(state.updates.map(({ path, body }) => [path, body])).toEqual([
          ['/subscriptions/sub_1', { items: [{ price_id: 'pri_pro', quantity: 1 }], proration_billing_mode: 'prorated_immediately' }],
          ['/subscriptions/sub_1', { items: [{ price_id: 'pri_starter', quantity: 1 }], proration_billing_mode: 'prorated_next_billing_period' }],
        ]);

        await subscribe('past_due', 'pri_starter');
        expect((await change('PRO')).status).toBe(409);
        expect((await call('POST', '/billing/preview', { as: nora, body: { plan: 'PRO' } })).status).toBe(409);
      });

      it('limits open projects, and lets a studio above the limit keep them', async () => {
        await subscribe('active');
        // The first project of Nora is completed, so it does not count.
        const ids: string[] = [];
        for (const name of ['One', 'Two', 'Three', 'Four', 'Five']) ids.push((await createProject(name)).body.id);
        await subscribe('canceled');
        expect(await billing()).toMatchObject({ plan: 'FREE', openProjects: 5 });
        expect((await call('GET', '/projects', { as: nora })).body.data).toHaveLength(6);
        for (const id of ids) {
          expect((await call('PATCH', `/projects/${id}`, { as: nora, body: { description: 'Still ours' } })).status).toBe(200);
          expect((await call('POST', `/projects/${id}/tasks`, { as: nora, body: { title: 'Still works' } })).status).toBe(201);
        }

        const refused = await createProject('Six');
        expect(refused.status).toBe(403);
        expect(refused.body.message).toContain('room for 3 projects');
        // Three of five stay open, in every status that counts.
        await setStatus(ids[0], 'COMPLETED');
        await setStatus(ids[1], 'ARCHIVED');
        await setStatus(ids[2], 'ON_HOLD');
        await setStatus(ids[3], 'PLANNED');
        expect((await billing()).openProjects).toBe(3);
        expect((await createProject('Six')).status).toBe(403);
        for (const id of [ids[0], ids[1]]) expect((await setStatus(id, 'ACTIVE')).status).toBe(403);
        await setStatus(ids[4], 'COMPLETED');
        expect((await setStatus(ids[0], 'ACTIVE')).status).toBe(200);
      });

      it('opens each extra on its own plan, and not one plan below', async () => {
        const day = new Date().toISOString().slice(0, 10);
        const slack = { secretUrl: `${apiEnv.SLACK_WEBHOOK_ORIGIN}/services/T/B/x` };
        const extras: [string, string, string, string, object?][] = [
          ['pri_none', 'pri_starter', 'GET', `/analytics?from=${day}&to=${day}`],
          ['pri_none', 'pri_starter', 'PUT', '/integrations/slack', slack],
          ['pri_starter', 'pri_pro', 'GET', '/audit-logs'],
          ['pri_starter', 'pri_pro', 'GET', '/audit-logs/export'],
          // Empty settings: past the plan, the API refuses them as wrong.
          ['pri_pro', 'pri_unlimited', 'PUT', '/auth/sso', {}],
        ];
        for (const [below, own, method, path, body] of extras) {
          await subscribe(below === 'pri_none' ? 'canceled' : 'active', below);
          const refused = await call(method, path, { as: nora, body });
          expect([path, refused.status]).toEqual([path, 403]);
          expect(refused.body.message).toContain('is part of the');
          await subscribe('active', own);
          expect([path, (await call(method, path, { as: nora, body })).status]).toEqual([path, body && !('secretUrl' in body) ? 400 : body ? 204 : 200]);
        }
      });

      it('deletes nothing when a plan ends: Slack is silent and the audit log has no gap', async () => {
        await subscribe('canceled');
        const before = state.slack.length;
        await createTask('On the free plan');
        const { body: slack } = await call('GET', '/integrations/slack', { as: nora });
        expect(slack.connection).toEqual({ isActive: true, lastError: null });

        await subscribe('active');
        await createTask('On a paid plan');
        await waitFor(() => state.slack.length > before);
        expect(state.slack.slice(before).map((message) => JSON.stringify(message))).toEqual([expect.stringContaining('On a paid plan')]);
        const { body: log } = await call('GET', '/audit-logs?action=createTask', { as: nora });
        expect(JSON.stringify(log.data)).toContain('On the free plan');
      });

      it('gives everything to everyone on a server without billing', async () => {
        await subscribe('canceled');
        const { API_URL, JWT_SECRET } = apiEnv;
        const port = await findFreePort();
        const other = startApi({ API_URL, JWT_SECRET, PORT: String(port), PADDLE_API_KEY: '', PADDLE_WEBHOOK_SECRET: '' });
        try {
          const ask = (method: string, path: string, body?: object) =>
            fetch(`http://127.0.0.1:${port}/api/v1${path}`, {
              method,
              headers: { 'content-type': 'application/json', authorization: `Bearer ${nora.token}` },
              body: body && JSON.stringify(body),
            });
          await waitFor(() => ask('GET', '/health').then(({ ok }) => ok, () => false));
          expect(await (await ask('GET', '/billing')).json()).toMatchObject({ isEnabled: false, plan: 'UNLIMITED' });
          expect((await ask('POST', '/projects', { name: 'Without a limit' })).status).toBe(201);
          expect((await ask('GET', '/audit-logs')).status).toBe(200);
        } finally {
          other.kill();
        }
      }, 30_000);

      it('lists invoices, only for the studio', async () => {
        await subscribe('active', 'pri_pro');
        expect((await call('GET', '/billing/invoices', { as: nora })).body).toMatchObject([{ id: 'txn_1', number: 'A-1', total: 1600, currency: 'USD', hasPdf: true }]);
        expect((await call('GET', '/billing/invoices/txn_1/pdf', { as: nora })).body.url).toContain('txn_1.pdf');
        expect((await call('GET', '/billing/invoices/txn_1/pdf', { as: bob })).status).toBe(404);
        expect((await call('GET', '/billing/invoices', { as: bob })).body).toEqual([]);
        expect((await call('POST', '/billing/coupon', { as: nora, body: { coupon: 'WELCOME20' } })).status).toBe(204);
        expect((await call('POST', '/billing/coupon', { as: nora, body: { coupon: 'NOPE' } })).status).toBe(400);
      });
    });

    describe('company login', () => {
      const issuer = 'https://idp.example.com';
      const provider = createIdentityProvider(issuer);
      const settings = {
        entryPoint: 'https://idp.example.com/login', issuer, certificate: provider.certificate, groupAttribute: 'groups',
        adminGroup: 'leads', memberGroup: 'staff', sessionHours: 1, isRequired: false,
      };
      /** What the browser and the identity provider keep from the last start. */
      let browser: { cookie: string; RelayState: string };
      const start = async () => {
        const response = await call('GET', `/auth/sso/${nora.user.organizationId}`);
        const location = response.headers.get('location')!;
        browser = { cookie: cookieHeader(response.cookies), RelayState: new URL(location).searchParams.get('RelayState') ?? '' };
        return location;
      };
      const finish = async (SAMLResponse: string, organizationId = nora.user.organizationId, { cookie, RelayState } = browser) => {
        const response = await fetch(`${base}/auth/sso/${organizationId}/callback`, {
          method: 'POST', redirect: 'manual', body: new URLSearchParams({ SAMLResponse, RelayState }),
          headers: { cookie, origin: issuer },
        });
        return { isIn: response.headers.get('location')!.endsWith('/dashboard'), cookie: cookieHeader(response.headers.getSetCookie()) };
      };
      const login = async (email: string, groups = ['staff'], idp = provider) =>
        finish(idp.answer(await start(), email, { groups, displayName: ['Sam Staff'] }));
      const save = (changes: object = {}, as = nora) => call('PUT', '/auth/sso', { as, body: { ...settings, ...changes } });
      const mail = (name: string) => `${name}-${run}@example.com`;
      const role = async (name: string) => (await db.user.findUnique({ where: { email: mail(name) } }))?.role;

      it('is set up by an owner only', async () => {
        const admin = await join('astrid', 'ADMIN');
        expect((await save({}, admin)).status).toBe(403);
        expect((await save({ certificate: 'nonsense' })).status).toBe(400);
        expect((await save({ entryPoint: 'javascript:alert(1)' })).status).toBe(400);
        expect((await save()).status).toBe(204);
        expect(await start()).toContain('https://idp.example.com/login?SAMLRequest=');
      });

      it('lets the team in with the role of their group', async () => {
        const { isIn, cookie } = await login(mail('sam'));
        expect(isIn).toBe(true);
        const me = await call('GET', '/auth/me', { headers: { cookie } });
        expect(me.body).toMatchObject({ name: 'Sam Staff', role: 'MEMBER' });
        expect((await login(mail('sam'), ['staff', 'leads'])).isIn).toBe(true);
        expect(await role('sam')).toBe('ADMIN');
        expect((await login(mail('eve'), ['guests'])).isIn).toBe(false);
        expect(await role('eve')).toBeUndefined();
        await login(mail('nora'));
        expect(await role('nora')).toBe('OWNER');
        await login(mail('cleo'));
        expect(await role('cleo')).toBe('CLIENT');
      });

      it('still lets the team in after the plan ended, but takes no new settings', async () => {
        const setPlan = (plan: 'FREE' | 'UNLIMITED') =>
          db.organization.update({ where: { id: nora.user.organizationId }, data: { plan } });
        await setPlan('FREE');
        expect((await login(mail('sam'))).isIn).toBe(true);
        expect((await call('GET', '/auth/sso', { as: nora })).body.connection.issuer).toBe(issuer);
        expect((await save({ sessionHours: 2 })).status).toBe(403);
        await setPlan('UNLIMITED');
      });

      it('never opens an account of another studio', async () => {
        expect((await login(mail('alice'), ['leads'])).isIn).toBe(false);
      });

      it('counts only in the browser that started it', async () => {
        const answer = provider.answer(await start(), mail('sam'), { groups: ['staff'] });
        const mine = browser;
        await start();
        const victim = browser;
        const studio = nora.user.organizationId;
        expect((await finish(answer, studio, { ...mine, cookie: '' })).isIn).toBe(false);
        expect((await finish(answer, studio, { ...mine, cookie: victim.cookie })).isIn).toBe(false);
        expect((await finish(answer, studio, { cookie: '', RelayState: '' })).isIn).toBe(false);
        expect((await finish(answer, studio, mine)).isIn).toBe(true);
      });

      it('refuses forged, repeated and misdirected answers', async () => {
        const answer = (isSigned = true, address?: string) =>
          start().then((location) => provider.answer(address ?? location, mail('sam'), { groups: ['staff'] }, isSigned));
        expect((await finish(await answer(false))).isIn).toBe(false);
        expect((await login(mail('sam'), ['staff'], createIdentityProvider(issuer))).isIn).toBe(false);
        const changed = Buffer.from(await answer(), 'base64').toString().replace(mail('sam'), mail('nora'));
        expect((await finish(Buffer.from(changed).toString('base64'))).isIn).toBe(false);
        expect((await finish(await answer(), alice.user.organizationId)).isIn).toBe(false);
        expect((await finish('')).isIn).toBe(false);

        const good = await answer();
        const twice = await Promise.all([finish(good), finish(good)]);
        expect(twice.filter(({ isIn }) => isIn)).toHaveLength(1);
        expect((await finish(good)).isIn).toBe(false);

        const late = await answer();
        await db.ssoRequest.updateMany({ data: { createdAt: new Date(Date.now() - 61 * 60_000) } });
        expect((await finish(late)).isIn).toBe(false);
      });

      it('closes the other ways in when it is required, and ends its sessions', async () => {
        const { cookie } = await login(mail('sam'));
        expect((await save({ isRequired: true })).status).toBe(204);
        const password = (name: string) => call('POST', '/auth/login', { body: { email: mail(name), password: 'correct-horse' } });
        expect((await password('milo')).status).toBe(401);
        expect((await password('nora')).status).toBe(200);

        const refresh = (value: string) => call('POST', '/auth/refresh', { headers: { cookie: value }, body: {} });
        const refreshed = await refresh(cookie);
        expect(refreshed.status).toBe(200);
        const newest = await db.refreshToken.findFirstOrThrow({ where: { user: { email: mail('sam') } }, orderBy: { createdAt: 'desc' } });
        expect(newest.expiresAt.getTime()).toBeLessThan(Date.now() + 61 * 60_000);
        expect(newest.sessionEndsAt).toEqual(newest.expiresAt);
        await db.refreshToken.updateMany({ where: { id: newest.id }, data: { expiresAt: new Date() } });
        expect((await refresh(cookieHeader(refreshed.cookies))).status).toBe(401);
      });
    });
  });

  // Last, because it uses up the logins of this minute.
  describe('deleting for good', () => {
    const db = new PrismaClient({ datasourceUrl: databaseUrl });
    const { state } = services;
    // Sign-ups are limited per address, and the other tests need theirs.
    const headers = { 'cf-connecting-ip': '203.0.113.99' };
    const password = 'correct-horse';
    let dora: Session;
    let dov: Session;
    let dan: Session;
    let dia: Session;
    let zoe: Session;
    let tasks: string;
    let taskId: string;

    const signUp = async (name: string) =>
      toSession(
        await call('POST', '/auth/register', {
          headers,
          body: { name: `${name}-${run}`, email: `${name}-${run}@example.com`, password, studioName: `Studio ${name}` },
        }),
      );
    const deleteMe = (as: Session, body: object) => call('DELETE', '/auth/me', { as, body });
    const deleteStudio = (as: Session, body: object) => call('DELETE', '/organizations', { as, body });
    const tablesWith = async (column?: string) => {
      const rows = await db.$queryRawUnsafe<{ table_name: string }[]>(
        `SELECT DISTINCT table_name FROM information_schema.columns WHERE table_schema = 'public' AND table_name LIKE 'tb_%' ${column ? `AND column_name = '${column}'` : ''}`,
      );
      return rows.map(({ table_name }) => table_name);
    };
    /** The tables that contain a text anywhere, also inside of lists and logs. */
    const tablesContaining = async (text: string) => {
      const found: string[] = [];
      for (const table of await tablesWith()) {
        const [{ n }] = await db.$queryRawUnsafe<{ n: number }[]>(
          `SELECT count(*)::int AS n FROM "${table}" t WHERE row_to_json(t)::text ILIKE '%' || $1 || '%'`,
          text,
        );
        if (n > 0) found.push(table);
      }
      return found;
    };
    /** How many rows each table has for a studio. */
    const rowsOf = async (organizationId: string) => {
      const rows: Record<string, number> = {};
      for (const table of await tablesWith('organizationId')) {
        const [{ n }] = await db.$queryRawUnsafe<{ n: number }[]>(
          `SELECT count(*)::int AS n FROM "${table}" WHERE "organizationId" = $1`,
          organizationId,
        );
        rows[table] = n;
      }
      return rows;
    };
    const waitFor = async (check: () => boolean) => {
      for (let i = 0; i < 100 && !check(); i++) await new Promise((resolve) => setTimeout(resolve, 50));
      expect(check()).toBe(true);
    };

    beforeAll(async () => {
      [dora, dov, dan, dia, zoe] = [await signUp('dora'), await signUp('dov'), await signUp('dan'), await signUp('dia'), await signUp('zoe')];
      const { organizationId } = dora.user;
      const invitation = { email: dan.user.email, role: 'MEMBER' };
      expect((await call('POST', '/organizations/invitations', { as: dora, body: invitation })).status).toBe(201);
      for (const [person, role] of [[dov, 'ADMIN'], [dan, 'MEMBER'], [dia, 'CLIENT']] as const) {
        await db.user.update({ where: { id: person.user.id }, data: { role, organizationId } });
      }
      for (const as of [dora, zoe]) {
        const project = (await call('POST', '/projects', { as, body: { name: 'Work' } })).body.id;
        const created = await call('POST', `/projects/${project}/tasks`, { as, body: { title: 'First' } });
        expect(created.status).toBe(201);
        if (as !== dora) continue;
        await db.projectClient.create({ data: { projectId: project, userId: dia.user.id } });
        [tasks, taskId] = [`/projects/${project}/tasks`, created.body.id];
      }
    });
    afterAll(() => db.$disconnect());

    it('erases a person, and keeps their work for the studio', async () => {
      await call('PATCH', `${tasks}/${taskId}`, { as: dora, body: { assigneeId: dan.user.id } });
      expect((await call('POST', `${tasks}/${taskId}/comments`, { as: dan, body: { body: 'Looks good' } })).status).toBe(201);
      await call('PATCH', '/auth/me', { as: dan, body: { name: `dan-${run} the second` } });
      // They had another address before, and an earlier studio knows them by it.
      const old = { actorId: dan.user.id, actorEmail: `old-dan-${run}@example.com`, method: 'POST', path: '/tasks', action: 'create' };
      await db.auditLog.create({ data: { ...old, organizationId: zoe.user.organizationId, changes: {} } });
      await db.auditLog.create({
        data: { ...old, organizationId: zoe.user.organizationId, actorId: zoe.user.id, actorEmail: zoe.user.email, changes: { email: { to: old.actorEmail } } },
      });
      // A studio that invited them once. They never joined, and the invitation is deleted by age.
      const stranger = await db.organization.create({ data: { name: 'Stranger', slug: `stranger-${run}` } });
      await db.auditLog.create({
        data: {
          ...old, organizationId: stranger.id, actorId: 'someone', actorEmail: 'someone@example.com',
          action: 'inviteMember', changes: { email: { to: dan.user.email } },
        },
      });
      const known = await db.task.findFirstOrThrow({ where: { organizationId: zoe.user.organizationId } });
      await db.taskActivity.create({ data: { taskId: known.id, field: 'assignee', to: `dan-${run}` } });
      expect(await tablesContaining(`dan-${run}`)).toEqual(expect.arrayContaining(['tb_users', 'tb_audit_logs', 'tb_organization_invitations']));

      expect((await deleteMe(dan, { password: 'wrong' })).status).toBe(400);
      expect((await deleteMe(dan, { email: dan.user.email })).status).toBe(400);
      expect((await call('GET', '/auth/me', { as: dan })).status).toBe(200);

      expect((await deleteMe(dan, { password })).status).toBe(204);
      expect(await tablesContaining(`dan-${run}`)).toEqual([]);
      expect((await call('POST', '/auth/refresh', { headers: { cookie: dan.cookie } })).status).toBe(401);
      expect((await call('GET', '/auth/me', { headers: { cookie: dan.cookie } })).status).toBe(401);

      const [task] = (await call('GET', tasks, { as: dora })).body;
      expect(task.assigneeId).toBeNull();
      const comments = (await call('GET', `${tasks}/${taskId}/comments`, { as: dora })).body;
      expect(comments).toEqual([expect.objectContaining({ body: 'Looks good', author: expect.objectContaining({ name: 'Deleted person' }) })]);
      const entries = await db.auditLog.findMany({ where: { actorId: dan.user.id } });
      expect(entries.length).toBeGreaterThan(1);
      expect(entries.every(({ actorEmail, ip }) => actorEmail === 'deleted account' && ip === null)).toBe(true);

      // The address is free again.
      expect((await signUp('dan')).user.id).not.toBe(dan.user.id);
    });

    it('asks for the address when there is no password, and keeps the only owner', async () => {
      await db.user.update({ where: { id: dia.user.id }, data: { passwordHash: null } });
      expect((await deleteMe(dia, { email: 'dia@example.com' })).status).toBe(400);
      expect((await deleteMe(dia, { email: ` ${dia.user.email.toUpperCase()} ` })).status).toBe(204);
      expect(await tablesContaining(dia.user.email)).toEqual([]);

      const refused = await deleteMe(dora, { password });
      expect([refused.status, refused.body.message]).toEqual([409, expect.stringContaining('only owner')]);
    });

    it('deletes a studio completely, after its subscription, and nothing of another one', async () => {
      const { organizationId, id: userId } = dora.user;
      const contents = await call('GET', '/organizations/contents', { as: dora });
      expect(contents.body).toEqual({ projects: 1, tasks: 1, people: 2 });
      const customerId = `ctm_${organizationId}`;
      await db.organization.update({ where: { id: organizationId }, data: { paddleCustomerId: customerId } });
      state.customers.push({ id: customerId, email: dora.user.email, custom_data: { organizationId } });
      const items = [{ quantity: 1, price: { id: 'pri_pro' } }];
      const subscriptions = ['active', 'paused', 'canceled'].map((status) => ({ id: `sub_${status}`, customer_id: customerId, status, items }));
      state.subscriptions.push(...subscriptions);
      // Rows that the database does not connect to the studio, and a file.
      const fileKey = `${organizationId}/screenshots/1.jpg`;
      storedFiles.set(`/three-bugs-attachments/${fileKey}`, { content: Buffer.from('x') });
      await db.attachment.create({
        data: { organizationId, uploaderId: userId, filename: '1.jpg', fileKey, mimeType: 'image/jpeg', sizeBytes: 1, publicUrl: 'x' },
      });
      await db.chatMessage.create({ data: { organizationId, authorId: userId, recipientId: dov.user.id, body: 'Hi' } });
      await db.chatRead.create({ data: { userId, roomId: dov.user.id, readAt: new Date() } });

      const name = 'Studio dora';
      expect((await deleteStudio(dov, { name, password })).status).toBe(403);
      expect((await call('GET', '/organizations/contents', { as: dov })).status).toBe(403);
      expect((await deleteStudio(dora, { name: 'Studio zoe', password })).status).toBe(400);
      expect((await deleteStudio(dora, { name, password: 'wrong' })).status).toBe(400);
      const before = await rowsOf(organizationId);
      expect(before).toMatchObject({ tb_projects: 1, tb_tasks: 1, tb_chat_messages: 1, tb_attachments: 1 });
      const zoeBefore = await rowsOf(zoe.user.organizationId);

      state.isCancelBroken = true;
      const failed = await deleteStudio(dora, { name, password });
      state.isCancelBroken = false;
      expect([failed.status, failed.body.message]).toEqual([503, expect.stringContaining('nothing was deleted')]);
      expect(await rowsOf(organizationId)).toEqual(before);

      await db.user.update({ where: { id: dov.user.id }, data: { role: 'OWNER' } });
      expect((await deleteStudio(dora, { name, password })).status).toBe(204);
      expect(subscriptions.map(({ status }) => status)).toEqual(['canceled', 'canceled', 'canceled']);
      expect(Object.entries(await rowsOf(organizationId)).filter(([, n]) => n > 0)).toEqual([]);
      expect(await tablesContaining(organizationId)).toEqual([]);
      expect(await db.chatRead.count({ where: { userId } })).toBe(0);
      expect(await rowsOf(zoe.user.organizationId)).toEqual(zoeBefore);
      await waitFor(() => ![...storedFiles.keys()].some((key) => key.includes(organizationId)));
      for (const { user } of [dora, dov]) {
        await waitFor(() => mails.some((mail) => mail.includes(`To: ${user.email}`) && mail.includes('deleted the studio')));
      }

      // The people are still there, and can pay for a new studio with the same address.
      expect((await call('GET', '/auth/me', { as: dov })).body.organization).toBeNull();
      expect((await call('POST', '/auth/me/studio', { as: dora })).status).toBe(201);
      expect((await call('POST', '/billing/checkout', { as: dora, body: { plan: 'PRO' } })).status).toBe(201);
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
      expect((await call('POST', '/auth/logout', { as: second, headers: { cookie: second.cookie } })).status).toBe(200);
      const third = toSession(await login());
      expect((await refresh(second.cookie)).status).toBe(401);
      expect((await refresh(third.cookie)).status).toBe(200);
    });

    it('ends only this session on logout, and all of them on request', async () => {
      const phone = toSession(await login());
      const computer = toSession(await login());
      expect((await call('POST', '/auth/logout', { as: phone, headers: { cookie: phone.cookie } })).status).toBe(200);
      expect((await refresh(phone.cookie)).status).toBe(401);
      const stillIn = toSession(await refresh(computer.cookie));
      const tablet = toSession(await login());

      // An access token from the first minute of this test run, still valid by its own date.
      expect((await call('GET', '/auth/me', { as: bob })).status).toBe(200);
      expect((await call('POST', '/auth/logout-everywhere', { as: stillIn })).status).toBe(204);
      expect((await call('GET', '/auth/me', { as: bob })).status).toBe(401);
      expect((await refresh(stillIn.cookie)).status).toBe(401);
      expect((await refresh(tablet.cookie)).status).toBe(401);
      expect((await login()).status).toBe(200);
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

    it('blocks password guessing, but nobody else behind the same proxy', async () => {
      const guess = async (visitor: string) => {
        const headers = { 'cf-connecting-ip': visitor, 'x-forwarded-for': `${visitor}, 172.70.1.1` };
        return (await call('POST', '/auth/login', { headers, body: { email: alice.user.email, password: 'wrong' } })).status;
      };
      const statuses: number[] = [];
      for (let i = 0; i <= AUTH_LIMIT; i++) statuses.push(await guess('203.0.113.1'));
      expect(statuses).toContain(401);
      expect(statuses[AUTH_LIMIT]).toBe(429);
      expect(await guess('203.0.113.2')).toBe(401);
      // Checking a password is slow on purpose.
    }, 20_000);
  });
});
