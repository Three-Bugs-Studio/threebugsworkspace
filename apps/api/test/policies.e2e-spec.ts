import { ChildProcess } from 'child_process';
import { randomUUID } from 'crypto';
import { Server } from 'net';
import { PrismaClient } from '@threebugs/database';
import { createFakeLogin, toLoginCode } from './fake-login';
import { createIdentityProvider } from './fake-services';
import { databaseUrl, findFreePort, listen, startApi, waitUntilRunning } from './start-api';

// The rules that an owner sets for the studio, and what the log says about logins.

const DAY = 24 * 60 * 60_000;
const password = 'correct-horse';
const run = randomUUID().slice(0, 8);
const mail = (name: string, domain = 'example.com') => `${name}-${run}@${domain}`;
const db = new PrismaClient({ datasourceUrl: databaseUrl });
const login = createFakeLogin();
let api: ChildProcess;
let base: string;
let owner: { token: string; id: string; studio: string };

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
const logIn = (name: string, secret = password) => call('POST', '/auth/login', { email: mail(name), password: secret });
const refresh = (cookie: string) => call('POST', '/auth/refresh', {}, { cookie });
const setRules = (rules: object) => asOwner('PUT', '/organizations/policies', { sessionDays: null, emailDomains: [], ...rules });
const readLog = (action: string, where: object = {}) =>
  db.auditLog.findMany({ where: { organizationId: owner.studio, action, ...where }, orderBy: { createdAt: 'desc' } });

/** Somebody who is already in the studio, with the same password as the owner. */
async function addPerson(name: string, role: 'ADMIN' | 'MEMBER' | 'CLIENT') {
  const { passwordHash } = await db.user.findUniqueOrThrow({ where: { id: owner.id } });
  return db.user.create({ data: { email: mail(name), name, role, passwordHash, organizationId: owner.studio, emailVerifiedAt: new Date() } });
}

/** An invitation as it lies in a mailbox. */
async function invite(email: string, role: 'MEMBER' | 'CLIENT') {
  const token = randomUUID();
  await db.organizationInvitation.create({
    data: { organizationId: owner.studio, email, role, token, invitedById: owner.id, expiresAt: new Date(Date.now() + DAY) },
  });
  return call('POST', '/organizations/invitations/accept', { token, name: 'Guest', password });
}

beforeAll(async () => {
  const port = await findFreePort();
  base = `http://127.0.0.1:${port}/api/v1`;
  api = startApi({ PORT: String(port), FAKE_LOGIN_PORT: String(await listen(login as Server)) });
  await waitUntilRunning(api);
  const { body } = await call('POST', '/auth/register', { name: 'Olga', email: mail('olga'), password });
  owner = { token: body.accessToken, id: body.user.id, studio: body.user.organizationId };
}, 60_000);

afterAll(() => {
  api?.kill();
  login.close();
  return db.$disconnect();
});

describe('logins in the log', () => {
  it('says that a password was used, and nothing about a refresh', async () => {
    const mia = await addPerson('mia', 'MEMBER');
    const { cookie } = await logIn('mia');
    expect((await refresh(cookie)).status).toBe(200);
    const entries = await db.auditLog.findMany({ where: { actorId: mia.id } });
    expect(entries).toMatchObject([
      { action: 'login', actorEmail: mail('mia'), changes: { way: { to: 'password' } }, path: '/api/v1/auth/login' },
    ]);
    expect(entries[0].ip).toBeTruthy();
  });

  it.each([['google', 'Google'], ['github', 'GitHub']])('says that %s was used', async (provider, way) => {
    const person = await addPerson(provider, 'MEMBER');
    const start = await call('GET', `/auth/${provider}`);
    const state = new URL(start.location!).searchParams.get('state');
    const code = toLoginCode({ id: person.id, email: person.email, name: 'Robin', isVerified: true });
    await call('GET', `/auth/${provider}/callback?code=${code}&state=${state}`, undefined, { cookie: start.cookie });
    const entries = await db.auditLog.findMany({ where: { actorId: person.id } });
    expect(entries).toMatchObject([{ action: 'login', changes: { way: { to: way } }, path: `/api/v1/auth/${provider}/callback` }]);
  });

  it('says that the company login was used, and which role it changed', async () => {
    const issuer = 'https://idp.example.com';
    const provider = createIdentityProvider(issuer);
    const settings = {
      entryPoint: `${issuer}/login`, issuer, certificate: provider.certificate, groupAttribute: 'groups',
      adminGroup: 'leads', memberGroup: 'staff', sessionHours: 1, isRequired: false,
    };
    await db.organization.update({ where: { id: owner.studio }, data: { plan: 'UNLIMITED' } });
    expect((await asOwner('PUT', '/auth/sso', settings)).status).toBe(204);
    const sam = await addPerson('sam', 'MEMBER');
    const start = await call('GET', `/auth/sso/${owner.studio}`);
    const RelayState = new URL(start.location!).searchParams.get('RelayState')!;
    const SAMLResponse = provider.answer(start.location!, sam.email, { groups: ['leads'] });
    await fetch(`${base}/auth/sso/${owner.studio}/callback`, {
      method: 'POST', redirect: 'manual', body: new URLSearchParams({ SAMLResponse, RelayState }), headers: { cookie: start.cookie, origin: issuer },
    });
    expect(await readLog('login', { actorId: sam.id })).toMatchObject([{ changes: { way: { to: 'company login' } } }]);
    expect(await readLog('changeRole')).toMatchObject([
      { actorId: 'system', actorEmail: 'system', ip: null, path: `/organizations/members/${sam.id}`, changes: { role: { from: 'MEMBER', to: 'ADMIN' } } },
    ]);

    expect((await asOwner('PUT', '/auth/sso', { ...settings, sessionHours: 5 })).status).toBe(204);
    expect((await readLog('saveSso'))[0].changes).toEqual({ sessionHours: { from: 1, to: 5 } });
    await asOwner('DELETE', '/auth/sso');
    expect((await readLog('deleteSso'))[0].changes).toMatchObject({ issuer: { from: issuer } });
  });

  it('notes a wrong password once an hour, and tells the visitor nothing', async () => {
    const vic = await addPerson('vic', 'MEMBER');
    const wrong = await Promise.all([1, 2, 3].map(() => logIn('vic', 'wrong-password')));
    const unknown = await logIn('nobody', 'wrong-password');
    for (const { status, body } of wrong) {
      expect([status, body.message]).toEqual([401, unknown.body.message]);
    }
    const failures = () => readLog('failedLogin', { actorId: vic.id });
    expect(await failures()).toHaveLength(1);
    await db.rateLimit.updateMany({ where: { key: { contains: vic.id } }, data: { resetAt: new Date(0) } });
    await logIn('vic', 'wrong-password');
    expect(await failures()).toHaveLength(2);
  });

  it('shows the old and the new settings of the studio', async () => {
    await asOwner('PATCH', '/organizations/settings', { currency: 'EUR' });
    expect((await readLog('updateSettings'))[0].changes).toEqual({ currency: { from: 'USD', to: 'EUR' } });
  });
});

describe('rules of the studio', () => {
  afterEach(() => setRules({}));

  it('are for owners, on every plan, and checked', async () => {
    await db.organization.update({ where: { id: owner.studio }, data: { plan: 'FREE' } });
    expect((await asOwner('GET', '/organizations/policies')).body).toEqual({ sessionDays: null, emailDomains: [], requireTwoFactor: false });
    const saved = await setRules({ sessionDays: 7, emailDomains: [' Example.com ', 'example.com'] });
    expect([saved.status, saved.body]).toEqual([200, { sessionDays: 7, emailDomains: ['example.com'], requireTwoFactor: false }]);
    expect((await readLog('savePolicies'))[0].changes).toEqual({
      sessionDays: { from: null, to: 7 }, emailDomains: { from: [], to: ['example.com'] },
    });
    for (const wrong of [{ sessionDays: 2 }, { emailDomains: ['me@example.com'] }, { emailDomains: ['localhost'] }, { emailDomains: 'example.com' }]) {
      expect((await setRules(wrong)).status).toBe(400);
    }
    await addPerson('ada', 'ADMIN');
    const { body } = await logIn('ada');
    expect((await call('GET', '/organizations/policies', undefined, { authorization: `Bearer ${body.accessToken}` })).status).toBe(403);
  });

  it('end a session, also for somebody who was logged in before', async () => {
    const leo = await addPerson('leo', 'MEMBER');
    const sessions = { where: { userId: leo.id } };
    let { cookie } = await logIn('leo');
    // A month ago, and from the server before the update, which did not save this moment.
    await db.refreshToken.updateMany({ ...sessions, data: { loggedInAt: null, createdAt: new Date(Date.now() - 30 * DAY) } });
    await setRules({ sessionDays: 1 });
    const refreshed = await refresh(cookie);
    expect(refreshed.status).toBe(200);
    const { expiresAt } = await db.refreshToken.findFirstOrThrow(sessions);
    expect(Math.abs(expiresAt.getTime() - Date.now() - DAY)).toBeLessThan(60_000);

    await db.organization.update({ where: { id: owner.studio }, data: { sessionDaysSince: new Date(Date.now() - DAY - 1000) } });
    expect((await refresh(refreshed.cookie)).status).toBe(401);

    ({ cookie } = await logIn('leo'));
    ({ cookie } = await refresh(cookie));
    // Being active does not move the end.
    await db.refreshToken.updateMany({ ...sessions, data: { loggedInAt: new Date(Date.now() - DAY - 1000) } });
    expect((await refresh(cookie)).status).toBe(401);
  });

  it('leave clients alone, and do not open the company login', async () => {
    const cleo = await addPerson('cleo', 'CLIENT');
    const { cookie } = await logIn('cleo');
    await setRules({ sessionDays: 1 });
    expect((await refresh(cookie)).status).toBe(200);
    expect((await db.refreshToken.findFirstOrThrow({ where: { userId: cleo.id } })).expiresAt.getTime()).toBeGreaterThan(Date.now() + 6 * DAY);

    await addPerson('max', 'MEMBER');
    const session = await logIn('max');
    await db.ssoConnection.create({
      data: { organizationId: owner.studio, entryPoint: 'https://idp.example.com', issuer: 'x', certificate: 'x', isRequired: true },
    });
    expect((await refresh(session.cookie)).status).toBe(401);
    await db.ssoConnection.delete({ where: { organizationId: owner.studio } });
  });

  it('keep other addresses out of the team', async () => {
    await setRules({ emailDomains: ['studio.com'] });
    const send = (email: string, role: string) => asOwner('POST', '/organizations/invitations', { email, role });
    expect((await send(mail('eve'), 'MEMBER')).status).toBe(403);
    expect((await send(mail('eve', 'notstudio.com'), 'ADMIN')).status).toBe(403);
    // The rule came after these invitations.
    expect((await invite(mail('gus'), 'MEMBER')).status).toBe(403);
    expect((await invite(mail('gus', 'studio.com'), 'MEMBER')).status).toBe(200);
    expect((await invite(mail('carl'), 'CLIENT')).status).toBe(200);

    const carl = await db.user.findUniqueOrThrow({ where: { email: mail('carl') } });
    expect((await asOwner('PATCH', `/organizations/members/${carl.id}`, { role: 'MEMBER' })).status).toBe(403);
    // Who is already in the team stays, and can get another role.
    const tom = await addPerson('tom', 'MEMBER');
    expect((await asOwner('PATCH', `/organizations/members/${tom.id}`, { role: 'ADMIN' })).status).toBe(204);
  });
});
