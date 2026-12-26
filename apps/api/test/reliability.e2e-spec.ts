import { ChildProcess } from 'child_process';
import { randomUUID } from 'crypto';
import { createServer, Server } from 'net';
import { PrismaClient } from '@threebugs/database';
import { createSmtpSink } from './fake-smtp';
import { databaseUrl, findFreePort, startApi, waitUntilRunning } from './start-api';

/** What happens to work and limits when the mail server or our own server goes down. */
const LIMIT = 4;
const MINUTE = 60_000;
const run = randomUUID().slice(0, 8);
const secret = randomUUID() + randomUUID();
const db = new PrismaClient({ datasourceUrl: databaseUrl });
const mails: string[] = [];
const servers = new Set<ChildProcess>();
let mailPort: number;
let mailServer: Server | undefined;

interface Api {
  address: string;
  process: ChildProcess;
}

/** All servers here share the database, the secret and the mail server, like in production. */
async function start(env: Record<string, string> = {}): Promise<Api> {
  const port = await findFreePort();
  const process = startApi({
    PORT: String(port),
    JWT_SECRET: secret,
    SMTP_URL: `smtp://127.0.0.1:${mailPort}`,
    THROTTLE_AUTH_LIMIT: String(LIMIT),
    CLIENT_IP_HEADER: 'x-test-ip',
    ...env,
  });
  servers.add(process);
  await waitUntilRunning(process);
  return { address: `http://127.0.0.1:${port}/api/v1`, process };
}

/** At once, without a chance to finish anything. */
const crash = ({ process }: Api) =>
  new Promise<void>((resolve) => {
    process.once('exit', () => resolve());
    process.kill('SIGKILL');
  });

/** Each call comes from another visitor, unless the test names one. */
const post = (api: Api, path: string, body: object, ip: string = randomUUID()) =>
  fetch(`${api.address}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-test-ip': ip },
    body: JSON.stringify(body),
  });

async function waitFor<T>(check: () => T | Promise<T>): Promise<NonNullable<T>> {
  for (let i = 0; i < 200; i++) {
    const result = await check();
    if (result) return result as NonNullable<T>;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`Never happened: ${check}`);
}

async function register(api: Api, name: string): Promise<{ id: string; email: string }> {
  const email = `${name}-${run}@example.com`;
  const response = await post(api, '/auth/register', { email, password: 'correct-horse', name });
  expect(response.status).toBe(201);
  return db.user.findUniqueOrThrow({ where: { email } });
}

const openMailServer = (server: Server) =>
  new Promise<void>((resolve) => {
    mailServer = server;
    server.listen(mailPort, '127.0.0.1', () => resolve());
  });
const closeMailServer = () => {
  mailServer?.close();
  mailServer = undefined;
};
const mailsTo = (email: string) => mails.filter((mail) => mail.includes(`To: ${email}`));

describe('reliability', () => {
  beforeAll(async () => {
    mailPort = await findFreePort();
    // Other test files leave work behind that no server here can do.
    await db.job.deleteMany();
  });

  afterEach(async () => {
    servers.forEach((server) => server.kill('SIGKILL'));
    servers.clear();
    closeMailServer();
  });

  afterAll(() => db.$disconnect());

  it('keeps an email while the mail server is down, also when our server dies, and sends it once', async () => {
    const first = await start();
    const { email } = await register(first, 'kept');
    expect((await post(first, '/auth/forgot-password', { email })).status).toBe(204);

    const job = await waitFor(() => db.job.findFirst({ where: { lastError: { not: null } } }));
    expect(job.tries).toBe(1);
    expect(job.nextTryAt.getTime() - Date.now()).toBeGreaterThan(MINUTE / 2);
    // It has the link for a new password in it.
    expect(JSON.stringify(job)).not.toMatch(/reset-password|token=/);
    expect(job.content).not.toContain(email);

    await crash(first);
    await openMailServer(createSmtpSink(mails));
    await db.job.update({ where: { id: job.id }, data: { nextTryAt: new Date() } });
    // A server with another secret, such as one on the computer of a developer, leaves it alone.
    await start({ JWT_SECRET: randomUUID() + randomUUID() });
    await Promise.all([start(), start()]);
    await waitFor(() => mailsTo(email).length > 0);
    await waitFor(async () => (await db.job.count()) === 0);
    expect(mailsTo(email)).toHaveLength(1);
    expect(mailsTo(email)[0]).toContain('/reset-password?token=');
  }, 60_000);

  it('tries again when the server dies in the middle of sending', async () => {
    let isAsked = false;
    // It accepts the connection and never says a word.
    await openMailServer(createServer((socket) => void socket.on('error', () => undefined)).on('connection', () => (isAsked = true)));
    const api = await start();
    const { email } = await register(api, 'middle');
    await post(api, '/auth/forgot-password', { email });
    await waitFor(() => isAsked);
    await crash(api);
    const job = await db.job.findFirstOrThrow();
    const wait = job.nextTryAt.getTime() - Date.now();
    expect(wait).toBeGreaterThan(3 * MINUTE);
    expect(wait).toBeLessThan(6 * MINUTE);
    await db.job.deleteMany();
  }, 60_000);

  it('gives up after the last try, says so, and forgets the job a week later', async () => {
    const api = await start();
    let output = '';
    api.process.stdout!.on('data', (chunk) => (output += chunk));
    api.process.stderr!.on('data', (chunk) => (output += chunk));
    const { email } = await register(api, 'never');
    await post(api, '/auth/forgot-password', { email });
    const { id } = await waitFor(() => db.job.findFirst({ where: { lastError: { not: null } } }));
    await db.job.update({ where: { id }, data: { tries: 5, nextTryAt: new Date() } });
    // Any new work makes the server look.
    await post(api, '/auth/forgot-password', { email });
    await waitFor(async () => (await db.job.findUniqueOrThrow({ where: { id } })).failedAt);
    expect(output).toContain(`Job ${id} (email) failed for good`);
    expect(output).not.toContain(email);

    await db.job.update({ where: { id }, data: { createdAt: new Date(Date.now() - 8 * 24 * 60 * MINUTE) } });
    await start();
    await waitFor(async () => !(await db.job.findUnique({ where: { id } })));
    await db.job.deleteMany();
  }, 60_000);

  it('does not lose a reminder when the mail server is down', async () => {
    const setup = await start();
    const { id, email } = await register(setup, 'reminded');
    await crash(setup);
    const { organizationId, workspaceId } = await db.user.findUniqueOrThrow({ where: { id } });
    const owner = { organizationId: organizationId!, workspaceId: workspaceId! };
    // A place where it is already after 8:00 and still the same day.
    const timezone = new Date().getUTCHours() >= 8 ? 'UTC' : 'Asia/Tokyo';
    const project = await db.project.create({ data: { name: 'Due', slug: `due-${run}`, ...owner } });
    await db.task.create({
      data: { title: 'Is late', number: 1, position: 1, assigneeId: id, creatorId: id, projectId: project.id, dueDate: new Date('2026-01-01'), ...owner },
    });
    await db.user.update({ where: { id }, data: { timezone, remindedOn: null } });

    const down = await start();
    await waitFor(() => db.job.findFirst({ where: { lastError: { not: null } } }));
    expect((await db.user.findUniqueOrThrow({ where: { id } })).remindedOn).not.toBeNull();
    await crash(down);
    await openMailServer(createSmtpSink(mails));
    await db.job.updateMany({ data: { nextTryAt: new Date() } });
    await start();
    await waitFor(() => mailsTo(email).length > 0);
    expect(mailsTo(email)).toHaveLength(1);
  }, 60_000);

  it('counts login attempts for all servers together, also after a restart', async () => {
    const [one, two] = await Promise.all([start(), start()]);
    const guess = async (api: Api, ip = `visitor-${run}`) =>
      (await post(api, '/auth/login', { email: `nobody-${run}@example.com`, password: 'wrong-guess' }, ip)).status;
    for (const api of [one, two, one, two]) expect(await guess(api)).toBe(401);
    expect(await guess(one)).toBe(429);
    expect(await guess(two)).toBe(429);
    await crash(one);
    expect(await guess(await start())).toBe(429);
    expect(await guess(two, `another-${run}`)).toBe(401);

    // The address of a visitor is personal.
    expect(JSON.stringify(await db.rateLimit.findMany())).not.toContain(`visitor-${run}`);
    await db.rateLimit.updateMany({ data: { resetAt: new Date(Date.now() - 1) } });
    expect(await guess(two)).toBe(401);
    // Old rows do not pile up.
    await db.rateLimit.updateMany({ data: { resetAt: new Date(Date.now() - 1) } });
    await start();
    await waitFor(async () => (await db.rateLimit.count()) === 0);
  }, 60_000);
});
