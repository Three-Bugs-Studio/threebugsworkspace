import { ChildProcess } from 'child_process';
import { randomUUID } from 'crypto';
import { Server } from 'net';
import { io } from 'socket.io-client';
import { PrismaClient } from '@threebugs/database';
import { codeAt, findStep } from '../src/modules/auth/one-time-code';
import { createFakeLogin, toLoginCode } from './fake-login';
import { createIdentityProvider } from './fake-services';
import { createSmtpSink } from './fake-smtp';
import { databaseUrl, findFreePort, listen, startApi, waitUntilRunning } from './start-api';

// The second step of the login, for one person and as a rule of the studio.

const password = 'correct-horse';
const run = randomUUID().slice(0, 8);
const mail = (name: string) => `${name}-${run}@example.com`;
const db = new PrismaClient({ datasourceUrl: databaseUrl });
const fakeLogin = createFakeLogin();
const mails: string[] = [];
const mailServer = createSmtpSink(mails);
let api: ChildProcess;
let base: string;

interface Person {
  id: string;
  email: string;
  studio: string;
  cookie: string;
}
interface Protected extends Person {
  secret: string;
  recoveryCodes: string[];
}

async function call(method: string, path: string, { body, cookie }: { body?: object; cookie?: string } = {}) {
  const response = await fetch(`${base}${path}`, {
    method,
    redirect: 'manual',
    headers: { 'content-type': 'application/json', ...(cookie && { cookie }) },
    body: method === 'GET' ? undefined : JSON.stringify(body ?? {}),
  });
  const text = await response.text();
  const isJson = response.headers.get('content-type')?.includes('json');
  const cookies = response.headers.getSetCookie().map((line) => line.split(';')[0]);
  return {
    status: response.status, body: text && isJson ? JSON.parse(text) : text,
    cookie: cookies.join('; '), cookies, location: response.headers.get('location'),
  };
}

async function signUp(name: string): Promise<Person> {
  const { status, body, cookie } = await call('POST', '/auth/register', { body: { name, email: mail(name), password } });
  expect(status).toBe(201);
  await db.user.update({ where: { id: body.user.id }, data: { emailVerifiedAt: new Date() } });
  return { id: body.user.id, email: mail(name), studio: body.user.organizationId, cookie };
}

/** Moves somebody into the studio of another person. */
async function join(person: Person, owner: Person, role: 'OWNER' | 'ADMIN' | 'MEMBER' | 'CLIENT') {
  await db.user.update({ where: { id: person.id }, data: { role, organizationId: owner.studio } });
  person.studio = owner.studio;
}

/** A code that works now, also when another one was just used. */
async function freshCode({ id, secret }: Protected) {
  await db.user.update({ where: { id }, data: { twoFactorLastStep: null } });
  return codeAt(secret, Math.floor(Date.now() / 30_000));
}

async function turnOn(person: Person): Promise<Protected> {
  const start = await call('POST', '/auth/me/two-factor', { cookie: person.cookie, body: { password } });
  expect(start.status).toBe(200);
  const { secret } = start.body;
  const code = codeAt(secret, Math.floor(Date.now() / 30_000));
  const done = await call('POST', '/auth/me/two-factor/confirm', { cookie: person.cookie, body: { code } });
  expect(done.status).toBe(200);
  return { ...person, secret, recoveryCodes: done.body.recoveryCodes };
}

const enterPassword = (person: Person, secret = password) =>
  call('POST', '/auth/login', { body: { email: person.email, password: secret } });
/** Whether live updates let this person in. */
const openLive = ({ cookie }: Person) =>
  new Promise<string>((resolve) => {
    const socket = io(`${new URL(base).origin}/kanban`, {
      transports: ['websocket'], reconnection: false, forceNew: true, extraHeaders: { cookie, origin: 'http://localhost:3000' },
    });
    for (const [event, result] of [['ready', 'open'], ['disconnect', 'closed'], ['connect_error', 'refused']]) {
      socket.once(event, () => {
        resolve(result);
        socket.close();
      });
    }
  });
const enterCode = (cookie: string, code: string) => call('POST', '/auth/two-factor', { cookie, body: { code } });
const setRule = (owner: Person, requireTwoFactor: boolean) =>
  call('PUT', '/organizations/policies', { cookie: owner.cookie, body: { sessionDays: null, emailDomains: [], requireTwoFactor } });
/** The next access token of the session, as the website gets it after at most 15 minutes. */
const refresh = async (person: Person) => {
  const { status, cookie } = await call('POST', '/auth/refresh', { cookie: person.cookie });
  expect(status).toBe(200);
  person.cookie = cookie;
};

async function waitForMail({ email }: Person, what: string) {
  const isThere = () => mails.some((text) => text.includes(`To: ${email}`) && text.includes(`Subject: Two-factor login was ${what}`));
  for (let i = 0; i < 100 && !isThere(); i++) await new Promise((resolve) => setTimeout(resolve, 50));
  expect(isThere()).toBe(true);
}

beforeAll(async () => {
  const port = await findFreePort();
  base = `http://127.0.0.1:${port}/api/v1`;
  // Everything here comes from one address, and the limit for each account is what we test.
  api = startApi({
    PORT: String(port), FAKE_LOGIN_PORT: String(await listen(fakeLogin as Server)), THROTTLE_AUTH_LIMIT: '500',
    THROTTLE_LIMIT: '5000', SMTP_URL: `smtp://127.0.0.1:${await listen(mailServer)}`,
  });
  await waitUntilRunning(api);
}, 60_000);

afterAll(() => {
  api?.kill();
  fakeLogin.close();
  mailServer.close();
  return db.$disconnect();
});

describe('turning it on', () => {
  it('needs the password and a right first code', async () => {
    const ann = await signUp('ann');
    expect((await call('POST', '/auth/me/two-factor', { cookie: ann.cookie, body: { password: 'wrong' } })).status).toBe(400);
    expect((await call('POST', '/auth/me/two-factor/confirm', { cookie: ann.cookie, body: { code: '123456' } })).status).toBe(400);

    const { body } = await call('POST', '/auth/me/two-factor', { cookie: ann.cookie, body: { password } });
    expect(body.address).toBe(`otpauth://totp/Three%20Bugs:${encodeURIComponent(ann.email)}?secret=${body.secret}&issuer=Three%20Bugs`);
    const wrong = ['000000', '000001'].find((code) => findStep(body.secret, code) === null)!;
    expect((await call('POST', '/auth/me/two-factor/confirm', { cookie: ann.cookie, body: { code: wrong } })).status).toBe(400);
    // It is still off, so the password is enough.
    expect((await enterPassword(ann)).body.user.id).toBe(ann.id);
  });

  it('shows 10 recovery codes, stores nothing readable and cannot be started again', async () => {
    const ben = await turnOn(await signUp('ben'));
    expect(new Set(ben.recoveryCodes).size).toBe(10);
    const stored = JSON.stringify(await db.user.findUniqueOrThrow({ where: { id: ben.id } }));
    for (const text of [ben.secret, ...ben.recoveryCodes, ...ben.recoveryCodes.map((code) => code.replaceAll('-', ''))]) {
      expect(stored).not.toContain(text);
    }
    expect((await call('GET', '/auth/me', { cookie: ben.cookie })).body.twoFactor).toEqual({ isOn: true, recoveryCodesLeft: 10 });
    expect((await call('POST', '/auth/me/two-factor', { cookie: ben.cookie, body: { password } })).status).toBe(409);

    const entries = await db.auditLog.findMany({ where: { actorId: ben.id, action: { contains: 'TwoFactor' } } });
    expect(entries).toMatchObject([{ action: 'turnOnTwoFactor', changes: {} }]);
    await waitForMail(ben, 'turned on');
  });
});

describe('logging in', () => {
  let cleo: Protected;
  beforeAll(async () => (cleo = await turnOn(await signUp('cleo'))));

  it('gives no session after the password, and one after the code', async () => {
    const first = await enterPassword(cleo);
    expect([first.status, first.body]).toEqual([200, { twoFactorRequired: true }]);
    expect(first.cookies.map((line) => line.split('=')[0])).toEqual(['two_factor']);

    const step = first.cookie.slice('two_factor='.length);
    for (const cookie of [first.cookie, `access_token=${step}`]) {
      expect((await call('GET', '/auth/me', { cookie })).status).toBe(401);
    }
    expect((await call('POST', '/auth/refresh', { cookie: `refresh_token=${step}` })).status).toBe(401);
    // A real session is not the first step either.
    expect((await enterCode(cleo.cookie.replace('access_token', 'two_factor'), await freshCode(cleo))).status).toBe(401);

    const second = await enterCode(first.cookie, await freshCode(cleo));
    expect(second.body.user.id).toBe(cleo.id);
    expect((await call('GET', '/auth/me', { cookie: second.cookie })).status).toBe(200);
    expect(await db.auditLog.findMany({ where: { actorId: cleo.id, action: 'login' } })).toMatchObject([
      { changes: { way: { to: 'password' } }, path: '/api/v1/auth/two-factor' },
    ]);
  });

  it('takes a code once, also when it comes twice at the same moment', async () => {
    const { cookie } = await enterPassword(cleo);
    const code = await freshCode(cleo);
    const answers = await Promise.all([enterCode(cookie, code), enterCode(cookie, code)]);
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 401]);
    expect((await enterCode(cookie, code)).status).toBe(401);
  });

  it('takes each recovery code once, however it is typed', async () => {
    const { cookie } = await enterPassword(cleo);
    const typed = ` ${cleo.recoveryCodes[0].toUpperCase().replaceAll('-', ' ')} `;
    const answers = await Promise.all([enterCode(cookie, typed), enterCode(cookie, typed)]);
    expect(answers.map(({ status }) => status).sort()).toEqual([200, 401]);
    const session = answers.find(({ status }) => status === 200)!;
    expect((await call('GET', '/auth/me', { cookie: session.cookie })).body.twoFactor.recoveryCodesLeft).toBe(9);
  });

  it.each(['google', 'github'])('asks for the code after %s', async (provider) => {
    const person = await turnOn(await signUp(provider));
    const start = await call('GET', `/auth/${provider}`);
    const state = new URL(start.location!).searchParams.get('state');
    const code = toLoginCode({ id: person.id, email: person.email, name: 'Robin', isVerified: true });
    const back = await call('GET', `/auth/${provider}/callback?code=${code}&state=${state}`, { cookie: start.cookie });
    expect(back.location).toMatch(/\/login\?step=code$/);
    expect(back.cookie).not.toContain('access_token');
    const step = back.cookies.find((line) => line.startsWith('two_factor='))!;
    expect((await enterCode(step, await freshCode(person))).status).toBe(200);
  });

  it('refuses after 10 tries, and logs one failed login', async () => {
    const dan = await turnOn(await signUp('dan'));
    const { cookie } = await enterPassword(dan);
    const wrong = ['000000', '000001'].find((code) => findStep(dan.secret, code) === null)!;
    for (let i = 0; i < 10; i++) expect((await enterCode(cookie, wrong)).status).toBe(401);
    expect((await enterCode(cookie, await freshCode(dan))).status).toBe(429);
    expect((await enterCode(cookie, dan.recoveryCodes[0])).status).toBe(429);
    expect(await db.auditLog.count({ where: { actorId: dan.id, action: 'failedLogin' } })).toBe(1);
  });

  it('starts again after a new password, which does not turn it off', async () => {
    const eve = await turnOn(await signUp('eve'));
    const { cookie } = await enterPassword(eve);
    // Tokens count in whole seconds.
    await db.user.update({ where: { id: eve.id }, data: { passwordChangedAt: new Date(Date.now() + 2000) } });
    expect((await enterCode(cookie, await freshCode(eve))).status).toBe(401);
    await db.user.update({ where: { id: eve.id }, data: { passwordChangedAt: new Date() } });
    expect((await enterPassword(eve)).body).toEqual({ twoFactorRequired: true });
  });
});

describe('turning it off', () => {
  it('needs a code, and then the password is enough again', async () => {
    const finn = await turnOn(await signUp('finn'));
    const turnOff = (code: string) => call('DELETE', '/auth/me/two-factor', { cookie: finn.cookie, body: { code } });
    expect((await turnOff('abcdef')).status).toBe(400);
    expect((await turnOff(await freshCode(finn))).status).toBe(204);
    expect((await enterPassword(finn)).body.user.id).toBe(finn.id);
    expect(await db.user.findUniqueOrThrow({ where: { id: finn.id } })).toMatchObject({
      twoFactorSecret: null, twoFactorEnabledAt: null, twoFactorLastStep: null, recoveryCodes: [],
    });
    const [entry] = await db.auditLog.findMany({ where: { actorId: finn.id, action: 'turnOffTwoFactor' } });
    expect(entry.changes).toEqual({});
    await waitForMail(finn, 'turned off');
  });

  it('is gone with the account', async () => {
    const gus = await signUp('gus');
    await join(gus, await signUp('gwen'), 'MEMBER');
    await turnOn(gus);
    expect((await call('DELETE', '/auth/me', { cookie: gus.cookie, body: { password } })).status).toBe(204);
    expect(await db.user.findUniqueOrThrow({ where: { id: gus.id } })).toMatchObject({
      twoFactorSecret: null, twoFactorEnabledAt: null, recoveryCodes: [],
    });
  });
});

describe('the rule of a studio', () => {
  let owner: Person, admin: Person, member: Person, client: Person;
  beforeAll(async () => {
    [owner, admin, member, client] = [await signUp('hana'), await signUp('ivan'), await signUp('jule'), await signUp('kim')];
    await join(admin, owner, 'ADMIN');
    await join(member, owner, 'MEMBER');
    await join(client, owner, 'CLIENT');
  });

  it('can only be set by an owner who has it', async () => {
    expect((await setRule(owner, true)).status).toBe(409);
    owner = await turnOn(owner);
    expect((await setRule(owner, true)).body).toEqual({ sessionDays: null, emailDomains: [], requireTwoFactor: true });
    // The website from before this change does not send it, and must not switch it off.
    const { body } = await call('PUT', '/organizations/policies', { cookie: owner.cookie, body: { sessionDays: null, emailDomains: [] } });
    expect(body.requireTwoFactor).toBe(true);
  });

  it('keeps the team out until they have it, and leaves clients alone', async () => {
    for (const person of [admin, member, client]) await refresh(person);
    for (const path of ['/projects', '/organizations/team', '/notifications']) {
      expect((await call('GET', path, { cookie: member.cookie })).status).toBe(403);
    }
    expect((await call('GET', '/organizations/members', { cookie: admin.cookie })).status).toBe(403);
    expect((await call('GET', '/auth/me', { cookie: member.cookie })).body.needsTwoFactor).toBe(true);
    expect(await openLive(member)).toBe('closed');
    expect((await call('GET', '/projects', { cookie: client.cookie })).status).toBe(200);
    expect((await call('GET', '/projects', { cookie: owner.cookie })).status).toBe(200);

    // The same session works at once.
    member = await turnOn(member);
    expect(await openLive(member)).toBe('open');
    expect((await call('GET', '/projects', { cookie: member.cookie })).status).toBe(200);
    expect((await call('GET', '/auth/me', { cookie: member.cookie })).body.needsTwoFactor).toBe(false);
  });

  it('does not count for a company login, which is never asked for a code', async () => {
    const issuer = 'https://idp.example.com';
    const provider = createIdentityProvider(issuer);
    const settings = {
      entryPoint: `${issuer}/login`, issuer, certificate: provider.certificate, groupAttribute: 'groups',
      adminGroup: 'leads', memberGroup: 'staff', sessionHours: 1, isRequired: false,
    };
    await db.organization.update({ where: { id: owner.studio }, data: { plan: 'UNLIMITED' } });
    expect((await call('PUT', '/auth/sso', { cookie: owner.cookie, body: settings })).status).toBe(204);
    const logIn = async (person: Person) => {
      const start = await call('GET', `/auth/sso/${owner.studio}`);
      const RelayState = new URL(start.location!).searchParams.get('RelayState')!;
      const SAMLResponse = provider.answer(start.location!, person.email, { groups: ['staff'] });
      const response = await fetch(`${base}/auth/sso/${owner.studio}/callback`, {
        method: 'POST', redirect: 'manual', body: new URLSearchParams({ SAMLResponse, RelayState }), headers: { cookie: start.cookie, origin: issuer },
      });
      return response.headers.getSetCookie().map((line) => line.split(';')[0]).join('; ');
    };
    const lea = await signUp('lea');
    await join(lea, owner, 'MEMBER');
    for (const person of [lea, member]) {
      const session = { ...person, cookie: await logIn(person) };
      expect((await call('GET', '/projects', { cookie: session.cookie })).status).toBe(200);
      await refresh(session);
      expect((await call('GET', '/projects', { cookie: session.cookie })).status).toBe(200);
    }
  });

  it('lets only an owner see and remove it for others in the studio', async () => {
    admin = await turnOn(admin);
    const list = await call('GET', '/organizations/members', { cookie: admin.cookie });
    const has = Object.fromEntries(list.body.map((person: any) => [person.id, person.hasTwoFactor]));
    expect([has[owner.id], has[member.id], has[client.id]]).toEqual([true, true, false]);

    const remove = (actor: Person, person: Person) =>
      call('DELETE', `/organizations/members/${person.id}/two-factor`, { cookie: actor.cookie });
    const stranger = await turnOn(await signUp('mona'));
    expect((await remove(admin, member)).status).toBe(403);
    expect((await remove(stranger, member)).status).toBe(404);
    // The own one needs a code.
    expect((await remove(owner, owner)).status).toBe(400);
    expect((await remove(owner, member)).status).toBe(204);
    expect((await enterPassword(member)).body.user.id).toBe(member.id);
    expect(await db.auditLog.findMany({ where: { action: 'removeTwoFactor' } })).toMatchObject([
      { actorId: owner.id, path: `/api/v1/organizations/members/${member.id}/two-factor` },
    ]);
    await waitForMail(member, 'removed');
  });
});
