import { ChildProcess } from 'child_process';
import { randomUUID } from 'crypto';
import { connect, createServer, Socket } from 'net';
import { PrismaClient } from '@threebugs/database';
import { databaseUrl, findFreePort, listen, startApi, waitUntilRunning } from './start-api';

// What the server deletes by age, and what it says when the database is gone.

const DAY = 24 * 60 * 60_000;
const HOUR = DAY / 24;
const run = randomUUID().slice(0, 8);
const db = new PrismaClient({ datasourceUrl: databaseUrl });
const servers: ChildProcess[] = [];
const ago = (time: number) => new Date(Date.now() - time);
/** Twelve months back, plus or minus some hours. */
const aYearAgo = (hours: number) => {
  const date = new Date(Date.now() + hours * HOUR);
  date.setUTCFullYear(date.getUTCFullYear() - 1);
  return date;
};

async function start(url = databaseUrl) {
  const port = await findFreePort();
  const api = startApi({ PORT: String(port), DATABASE_URL: url });
  servers.push(api);
  await waitUntilRunning(api);
  return `http://127.0.0.1:${port}/api/v1`;
}

afterAll(() => {
  servers.forEach((server) => server.kill());
  return db.$disconnect();
});

describe('deleting by age', () => {
  it('deletes what is too old, and nothing younger', async () => {
    const { id: organizationId } = await db.organization.create({ data: { name: 'Old', slug: `old-${run}` } });
    const { id: userId } = await db.user.create({ data: { email: `old-${run}@example.com`, name: 'Old', organizationId } });
    const entry = { organizationId, actorId: userId, actorEmail: 'x', method: 'POST', path: '/x', changes: {} };
    // More than one portion.
    await db.auditLog.createMany({ data: Array.from({ length: 1100 }, () => ({ ...entry, action: 'old', createdAt: aYearAgo(-1) })) });
    await db.auditLog.create({ data: { ...entry, action: 'young', createdAt: aYearAgo(1) } });

    const notification = { userId, actorId: userId, type: 'ASSIGNED' as const };
    await db.notification.createMany({
      data: [{ ...notification, createdAt: ago(90 * DAY + HOUR) }, { ...notification, createdAt: ago(90 * DAY - HOUR) }],
    });

    const invitation = (name: string, status: 'PENDING' | 'REVOKED', endedAt: Date) => ({
      organizationId, invitedById: userId, email: name, token: `${name}-${run}`, status,
      expiresAt: status === 'PENDING' ? endedAt : new Date(Date.now() + DAY), updatedAt: endedAt,
    });
    await db.organizationInvitation.createMany({
      data: [
        invitation('expired-old', 'PENDING', ago(30 * DAY + HOUR)),
        invitation('expired-young', 'PENDING', ago(30 * DAY - HOUR)),
        invitation('revoked-old', 'REVOKED', ago(30 * DAY + HOUR)),
        invitation('revoked-young', 'REVOKED', ago(30 * DAY - HOUR)),
      ],
    });
    const hash = () => randomUUID();
    await db.refreshToken.createMany({
      data: [{ userId, tokenHash: hash(), expiresAt: ago(HOUR) }, { userId, tokenHash: hash(), expiresAt: ago(-HOUR) }],
    });
    await db.accountToken.createMany({
      data: [
        { userId, type: 'PASSWORD_RESET', tokenHash: hash(), expiresAt: ago(HOUR) },
        { userId, type: 'PASSWORD_RESET', tokenHash: hash(), expiresAt: ago(-HOUR) },
      ],
    });

    await start();
    // Email links are deleted last.
    for (let i = 0; i < 100 && (await db.accountToken.count({ where: { userId } })) > 1; i++) {
      await new Promise((resolve) => setTimeout(resolve, 100));
    }
    expect(await db.accountToken.count({ where: { userId } })).toBe(1);
    expect(await db.refreshToken.count({ where: { userId } })).toBe(1);
    expect(await db.notification.count({ where: { userId } })).toBe(1);
    expect(await db.auditLog.findMany({ where: { organizationId }, select: { action: true } })).toEqual([{ action: 'young' }]);
    const invitations = await db.organizationInvitation.findMany({ where: { organizationId }, orderBy: { email: 'asc' } });
    expect(invitations.map(({ email }) => email)).toEqual(['expired-young', 'revoked-young']);

    // Not even somebody who controls the server can erase fresh traces.
    await expect(db.auditLog.deleteMany({ where: { organizationId } })).rejects.toThrow('The audit log cannot be changed');
  }, 40_000);
});

describe('without the database', () => {
  it('says so at one address, while the other still answers', async () => {
    const target = new URL(databaseUrl);
    const sockets = new Set<Socket>();
    // Stands between the server and its database, so that the test can cut the line.
    const line = createServer((socket) => {
      const database = connect(Number(target.port || 5432), target.hostname);
      for (const side of [socket, database]) {
        sockets.add(side);
        side.on('error', () => undefined);
      }
      socket.pipe(database).pipe(socket);
    });
    const url = new URL(databaseUrl);
    url.host = `127.0.0.1:${await listen(line)}`;
    const base = await start(url.toString());
    const ask = async (path: string) => (await fetch(`${base}${path}`)).status;
    expect([await ask('/health'), await ask('/health/ready')]).toEqual([200, 200]);

    line.close();
    sockets.forEach((socket) => socket.destroy());
    expect([await ask('/health'), await ask('/health/ready')]).toEqual([200, 503]);
  }, 40_000);
});
