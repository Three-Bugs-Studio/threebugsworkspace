import { ChildProcess } from 'child_process';
import { randomUUID } from 'crypto';
import { writeFileSync } from 'fs';
import { join } from 'path';
import { PrismaClient } from '@threebugs/database';
import { databaseUrl, ENDPOINTS_FOLDER, findFreePort, startApi, waitUntilRunning } from './start-api';

// Reads the list of endpoints from the API itself, so that a new one is checked without anyone thinking of it.

/** The only endpoints that answer without a login. Add one here only on purpose. */
const PUBLIC = [
  'GET /health',
  'GET /health/ready',
  'POST /auth/register',
  'POST /auth/login',
  'POST /auth/two-factor',
  'POST /auth/refresh',
  'POST /auth/confirm-email',
  'POST /auth/forgot-password',
  'POST /auth/reset-password',
  'GET /auth/google',
  'GET /auth/google/callback',
  'GET /auth/github',
  'GET /auth/github/callback',
  'GET /auth/sso/{organizationId}',
  'POST /auth/sso/{organizationId}/callback',
  'POST /organizations/invitations/preview',
  'POST /organizations/invitations/accept',
  'POST /billing/webhook',
  'POST /hooks/{id}',
];

/** A valid input for each endpoint that needs one. A wrong one would be refused before the studio is checked. */
const BODIES: Record<string, object> = {
  'PATCH /projects/{id}': { name: 'Taken' },
  'POST /projects/{projectId}/tasks': { title: 'Taken' },
  'PATCH /projects/{projectId}/tasks/{id}': { title: 'Taken' },
  'POST /projects/{projectId}/tasks/{id}/move': { targetStatus: 'DONE', targetPosition: 0 },
  'POST /projects/{projectId}/tasks/{id}/approval': { approved: true, updatedAt: new Date().toISOString() },
  'POST /projects/{projectId}/tasks/{taskId}/comments': { body: 'Taken' },
  'PATCH /projects/{projectId}/tasks/{taskId}/comments/{commentId}': { body: 'Taken' },
  'POST /projects/{projectId}/recurring-tasks': { title: 'Taken', frequency: 'WEEKLY', startOn: '2099-01-04' },
  'PATCH /projects/{projectId}/recurring-tasks/{id}': { isActive: false },
  'PATCH /tickets/{id}': { status: 'CLOSED' },
  'POST /tickets/{id}/messages': { body: 'Taken' },
  'PATCH /ideas/{id}': { status: 'PLANNED' },
  'PATCH /organizations/members/{id}': { role: 'MEMBER' },
  'POST /chat/{kind}/{id}/messages': { body: 'Taken' },
};

const run = randomUUID().slice(0, 8);
const db = new PrismaClient({ datasourceUrl: databaseUrl });
let api: ChildProcess;
let origin: string;
let endpoints: { name: string; method: string; path: string }[];
/** What stands in an address after each word: /projects/<id>, /tasks/<id> and so on. */
let ids: Record<string, string>;
let owner: string;
let outsiders: { role: string; token: string }[];

async function call(method: string, path: string, token?: string, body?: object) {
  const isPicture = path.endsWith('/screenshot');
  const response = await fetch(`${origin}/api/v1${path}`, {
    method,
    redirect: 'manual',
    headers: {
      'content-type': isPicture ? 'image/jpeg' : 'application/json',
      ...(token && { authorization: `Bearer ${token}` }),
    },
    body: method === 'GET' ? undefined : isPicture ? Buffer.from('ffd8ff00', 'hex') : JSON.stringify(body ?? {}),
  });
  const text = await response.text();
  return { status: response.status, body: text && response.headers.get('content-type')?.includes('json') ? JSON.parse(text) : text };
}

async function register(name: string) {
  const { status, body } = await call('POST', '/auth/register', undefined, {
    name, email: `${name}-${run}@example.com`, password: 'correct-horse',
  });
  expect(status).toBe(201);
  return { token: body.accessToken as string, user: body.user as { id: string; organizationId: string } };
}

/** Puts the ids of the first studio into an address. An unknown kind of id stops the test: add it to `ids`. */
function fill(path: string): string {
  const parts = path.split('/');
  return parts
    .map((part, index) => {
      if (!part.startsWith('{')) return part;
      const id = ids[parts[index - 1]];
      if (!id) throw new Error(`Which id belongs into ${path} after "${parts[index - 1]}"? Add it to "ids" in this test.`);
      return id;
    })
    .join('/');
}

/** Everything of the first studio that the endpoints could change. */
async function readStudio(organizationId: string) {
  const where = { organizationId };
  const project = { project: where };
  return JSON.stringify([
    await db.organization.findUnique({ where: { id: organizationId } }),
    await db.project.findMany({ where, orderBy: { id: 'asc' } }),
    await db.task.findMany({ where: project, orderBy: { id: 'asc' }, include: { dependencies: true, comments: true, labels: true } }),
    await db.recurringTask.findMany({ where: project, orderBy: { id: 'asc' } }),
    await db.label.findMany({ where, orderBy: { id: 'asc' } }),
    await db.ticket.findMany({ where, include: { messages: true } }),
    await db.idea.findMany({ where, include: { votes: true } }),
    await db.organizationInvitation.findMany({ where }),
    await db.user.findMany({ where, orderBy: { id: 'asc' } }),
  ]);
}

describe('every endpoint', () => {
  let organizationId: string;

  beforeAll(async () => {
    const port = await findFreePort();
    origin = `http://127.0.0.1:${port}`;
    // This test asks every endpoint without looking at the answer, so it does not count as a test of them.
    api = startApi({ PORT: String(port), THROTTLE_LIMIT: '100000', GITHUB_API_URL: 'http://127.0.0.1:9', ANSWERED_FILE: '' });
    await waitUntilRunning(api);

    const { paths } = await (await fetch(`${origin}/api/docs-json`)).json();
    endpoints = Object.entries<object>(paths).flatMap(([address, methods]) =>
      Object.keys(methods).map((key) => {
        const [method, path] = [key.toUpperCase(), address.replace('/api/v1', '')];
        return { name: `${method} ${path}`, method, path };
      }),
    );
    writeFileSync(join(ENDPOINTS_FOLDER, 'all'), endpoints.map(({ name }) => name).join('\n'));

    const first = await register('separate-owner');
    owner = first.token;
    organizationId = first.user.organizationId;
    const create = async (path: string, body: object) => {
      const response = await call('POST', path, owner, body);
      expect([path, response.status]).toEqual([path, 201]);
      return response.body.id as string;
    };
    const projects = await create('/projects', { name: 'Secret project' });
    const tasks = await create(`/projects/${projects}/tasks`, { title: 'Secret task' });
    const invitation = await db.organizationInvitation.create({
      data: { organizationId, email: `new-${run}@example.com`, token: run, invitedById: first.user.id, expiresAt: new Date('2099-01-01') },
    });
    ids = {
      projects,
      tasks,
      dependencies: await create(`/projects/${projects}/tasks`, { title: 'Second secret task' }),
      comments: await create(`/projects/${projects}/tasks/${tasks}/comments`, { body: 'Secret comment' }),
      'recurring-tasks': await create(`/projects/${projects}/recurring-tasks`, { title: 'Weekly', frequency: 'WEEKLY', startOn: '2099-01-04' }),
      labels: await create('/labels', { name: 'Secret', color: '#ff0000' }),
      tickets: await create('/tickets', { subject: 'Secret ticket', body: 'Please help' }),
      ideas: await create('/ideas', { title: 'Secret idea' }),
      invitations: invitation.id,
      members: first.user.id,
      notifications: (await db.notification.create({
        data: { type: 'COMMENTED', userId: first.user.id, actorId: first.user.id, taskId: tasks },
      })).id,
      connections: 'GITHUB',
      chat: 'projects',
      '{kind}': projects,
      invoices: 'txn_secret',
    };
    BODIES['POST /projects/{projectId}/tasks/{id}/dependencies'] = { dependsOnTaskId: ids.dependencies };

    // Clients reach other rules than the team, so both try.
    const [stranger, client] = [await register('separate-stranger'), await register('separate-client')];
    await db.user.update({ where: { id: client.user.id }, data: { role: 'CLIENT' } });
    outsiders = [{ role: 'owner', token: stranger.token }, { role: 'client', token: client.token }];
  }, 60_000);

  afterAll(() => {
    api?.kill();
    return db.$disconnect();
  });

  it('needs a login, except the public ones', async () => {
    const open: string[] = [];
    for (const { name, method, path } of endpoints) {
      const { status } = await call(method, path.replace(/\{\w+\}/g, randomUUID()));
      if (status !== 401) open.push(name);
    }
    // Renewing a session without its cookie is refused too, but it needs no login.
    expect([...open, 'POST /auth/refresh'].sort()).toEqual([...PUBLIC].sort());
  }, 60_000);

  it('hides one studio from another', async () => {
    const withId = endpoints.filter(({ name, path }) => path.includes('{') && !PUBLIC.includes(name));
    expect(withId.length).toBeGreaterThan(40);
    const before = await readStudio(organizationId);
    const wrong: string[] = [];
    for (const { role, token } of outsiders) {
      for (const { name, method, path } of withId) {
        const { status, body } = await call(method, fill(path), token, BODIES[name]);
        // An empty list gives nothing away. 400 means that BODIES needs a valid input for this endpoint.
        const isSafe = status === 403 || status === 404 || (status === 200 && JSON.stringify(body) === '[]');
        if (!isSafe) wrong.push(`${role}: ${name} answered ${status} ${JSON.stringify(body).slice(0, 200)}`);
      }
    }
    expect(wrong).toEqual([]);
    expect(await readStudio(organizationId)).toBe(before);

    // The same addresses must exist for the studio itself, or the test above proves nothing.
    const missing: string[] = [];
    for (const { name, method, path } of withId.filter((endpoint) => endpoint.method !== 'DELETE')) {
      if ((await call(method, fill(path), owner, BODIES[name])).status === 404) missing.push(name);
    }
    // Invoices live at Paddle, and the billing tests cover them.
    expect(missing).toEqual(['GET /billing/invoices/{id}/pdf']);
  }, 60_000);
});
