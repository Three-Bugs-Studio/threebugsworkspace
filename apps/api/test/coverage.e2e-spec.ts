import { ChildProcess } from 'child_process';
import { randomUUID } from 'crypto';
import { Server } from 'net';
import { PrismaClient } from '@threebugs/database';
import { createFakeLogin, toLoginCode } from './fake-login';
import { createFakeServices, createIdentityProvider } from './fake-services';
import { databaseUrl, findFreePort, listen, startApi, waitUntilRunning } from './start-api';

// Endpoints that no other test needs: logins of other companies, switching a service off, and short lists.

const run = randomUUID().slice(0, 8);
const db = new PrismaClient({ datasourceUrl: databaseUrl });
const services = createFakeServices();
const login = createFakeLogin();
let api: ChildProcess;
let base: string;
let servicesUrl: string;
let owner: { token: string; user: { id: string; name: string; organizationId: string } };

async function call(method: string, path: string, body?: object, headers: Record<string, string> = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    redirect: 'manual',
    headers: { 'content-type': 'application/json', ...headers },
    body: body && JSON.stringify(body),
  });
  const text = await response.text();
  const isJson = response.headers.get('content-type')?.includes('json');
  const cookie = response.headers.getSetCookie().map((line) => line.split(';')[0]).join('; ');
  return { status: response.status, body: text && isJson ? JSON.parse(text) : text, cookie, location: response.headers.get('location') };
}

const asOwner = (method: string, path: string, body?: object) => call(method, path, body, { authorization: `Bearer ${owner.token}` });

async function register(name: string) {
  const { status, body } = await call('POST', '/auth/register', { name, email: `${name}-${run}@example.com`, password: 'correct-horse' });
  expect(status).toBe(201);
  return { token: body.accessToken as string, user: body.user as (typeof owner)['user'] };
}

beforeAll(async () => {
  const port = await findFreePort();
  base = `http://127.0.0.1:${port}/api/v1`;
  servicesUrl = `http://127.0.0.1:${await listen(services.server)}`;
  api = startApi({
    PORT: String(port),
    SLACK_WEBHOOK_ORIGIN: servicesUrl,
    GITHUB_API_URL: servicesUrl,
    FAKE_LOGIN_PORT: String(await listen(login as Server)),
  });
  await waitUntilRunning(api);
  owner = await register('cleo');
}, 60_000);

afterAll(() => {
  api?.kill();
  login.close();
  services.server.close();
  return db.$disconnect();
});

describe.each(['google', 'github'])('login with %s', (provider) => {
  /** Goes there and back like a browser, and returns what our server answers. */
  const logIn = async (person: Partial<Parameters<typeof toLoginCode>[0]> = {}) => {
    const start = await call('GET', `/auth/${provider}`);
    expect(start.status).toBe(302);
    const state = new URL(start.location!).searchParams.get('state');
    const code = toLoginCode({ id: `${provider}-${run}`, email: `${provider}-${run}@example.com`, name: 'Robin', isVerified: true, ...person });
    return call('GET', `/auth/${provider}/callback?code=${code}&state=${state}`, undefined, { cookie: start.cookie });
  };
  const readMe = async (cookie: string) => (await call('GET', '/auth/me', undefined, { cookie })).body;

  it('creates a studio on the first visit, and finds the same person later', async () => {
    const first = await logIn();
    expect([first.status, first.location]).toEqual([302, expect.stringMatching(/\/dashboard$/)]);
    const person = await readMe(first.cookie);
    expect(person).toMatchObject({ email: `${provider}-${run}@example.com`, role: 'OWNER' });

    // They may change their address there. The account stays the same.
    const second = await logIn({ email: `changed-${provider}-${run}@example.com` });
    expect((await readMe(second.cookie)).id).toBe(person.id);
  });

  it('refuses an address that is not proven, there or here', async () => {
    expect((await logIn({ id: 'other', email: `fake-${provider}-${run}@example.com`, isVerified: false })).status).toBe(401);
    // Cleo registered with a password and never opened a link in this mailbox.
    expect((await logIn({ id: 'other', email: `cleo-${run}@example.com` })).status).toBe(409);
  });
});

describe('switching off', () => {
  beforeAll(() => db.organization.update({ where: { id: owner.user.organizationId }, data: { plan: 'UNLIMITED' } }));

  it('forgets Slack', async () => {
    expect((await asOwner('PUT', '/integrations/slack', { secretUrl: `${servicesUrl}/services/T/B/x` })).status).toBe(204);
    expect((await asOwner('GET', '/integrations/slack')).body.connection).not.toBeNull();
    expect((await asOwner('DELETE', '/integrations/slack')).status).toBe(204);
    expect((await asOwner('GET', '/integrations/slack')).body.connection).toBeNull();
  });

  it('forgets the connection of a project', async () => {
    const { id } = (await asOwner('POST', '/projects', { name: 'Connected' })).body;
    const path = `/projects/${id}/connections`;
    const connected = await asOwner('PUT', `${path}/GITHUB`, { repository: 'studio/site', token: 'ghp_test' });
    expect(connected.status).toBe(200);
    expect(await db.projectConnection.count({ where: { projectId: id } })).toBe(1);
    expect((await asOwner('DELETE', `${path}/GITHUB`)).status).toBe(204);
    expect(await db.projectConnection.count({ where: { projectId: id } })).toBe(0);
  });

  it('forgets the company login', async () => {
    const issuer = 'https://idp.example.com';
    const settings = {
      entryPoint: `${issuer}/login`, issuer, certificate: createIdentityProvider(issuer).certificate, groupAttribute: 'groups',
      adminGroup: 'leads', memberGroup: 'staff', sessionHours: 1, isRequired: false,
    };
    const start = () => call('GET', `/auth/sso/${owner.user.organizationId}`);
    expect((await asOwner('PUT', '/auth/sso', settings)).status).toBe(204);
    expect((await start()).status).toBe(302);
    expect((await asOwner('DELETE', '/auth/sso')).status).toBe(204);
    expect((await start()).status).toBe(404);
  });

  it('takes an invitation back', async () => {
    const token = randomUUID();
    const { id } = await db.organizationInvitation.create({
      data: {
        organizationId: owner.user.organizationId, email: `late-${run}@example.com`, token,
        invitedById: owner.user.id, expiresAt: new Date('2099-01-01'),
      },
    });
    const revoked = await asOwner('DELETE', `/organizations/invitations/${id}`);
    expect([revoked.status, revoked.body.status]).toEqual([200, 'REVOKED']);
    expect(JSON.stringify(revoked.body)).not.toContain(token);
    const open = await call('POST', '/organizations/invitations/accept', { token, name: 'Late', password: 'correct-horse' });
    expect(open.status).toBe(400);
  });
});

describe('lists', () => {
  it('shows labels, the team, and who can open a project', async () => {
    const { organizationId } = owner.user;
    const [invited, other] = [await register('invited'), await register('other')];
    for (const { user } of [invited, other]) {
      await db.user.update({ where: { id: user.id }, data: { organizationId, role: 'CLIENT' } });
    }
    const { id: projectId } = (await asOwner('POST', '/projects', { name: 'Listed' })).body;
    await db.projectClient.create({ data: { projectId, userId: invited.user.id } });
    await asOwner('POST', '/labels', { name: 'Design', color: '#ff0000' });

    expect((await asOwner('GET', '/labels')).body).toEqual([expect.objectContaining({ name: 'Design' })]);
    expect((await asOwner('GET', '/organizations/team')).body).toEqual([{ id: owner.user.id, name: 'cleo' }]);
    const people = (await asOwner('GET', `/projects/${projectId}/people`)).body.map(({ name }: { name: string }) => name);
    expect(people.sort()).toEqual(['cleo', 'invited']);
  });
});
