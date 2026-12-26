import { spawn } from 'child_process';
import { randomUUID } from 'crypto';
import { createServer as createHttpServer } from 'http';
import { AddressInfo, createServer, Server } from 'net';
import { join } from 'path';
import { createSmtpSink } from '../../api/test/fake-smtp';

const WEBSITE = 'http://localhost:3000';
const API = 'http://localhost:4000';

const listen = (server: Server, port = 0) =>
  new Promise<number>((resolve, reject) =>
    server.once('error', reject).listen(port, () => resolve((server.address() as AddressInfo).port)),
  );

/** Something that already runs there may use a real database, and the tests would write into it. */
async function assertFree(port: number) {
  const probe = createServer();
  await listen(probe, port).catch(() => {
    throw new Error(`Port ${port} is in use. Stop the website and the API first.`);
  });
  await new Promise((resolve) => probe.close(resolve));
}

/** Starts a program of Node and waits until its address answers. */
async function start(folder: string, args: string[], url: string, env: Record<string, string>) {
  const child = spawn(process.execPath, args, { cwd: folder, env: { ...process.env, ...env } });
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk));
  child.stderr.on('data', (chunk) => (output += chunk));
  for (;;) {
    if (child.exitCode !== null) throw new Error(`${url} did not start:\n${output}`);
    if (await fetch(url).then(({ ok }) => ok, () => false)) return child;
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
}

/** Runs once before all tests. What it returns runs once after them. */
export default async function startAll() {
  const databaseUrl = process.env.E2E_DATABASE_URL;
  if (!databaseUrl) throw new Error('Set E2E_DATABASE_URL to a throwaway, migrated Postgres database');
  await Promise.all([assertFree(3000), assertFree(4000)]);

  const mails: string[] = [];
  const smtp = createSmtpSink(mails);
  // The tests run in other processes, so they read the emails over HTTP. See mailbox.ts.
  const mailbox = createHttpServer((_, response) => response.end(JSON.stringify(mails)));
  process.env.MAILBOX_URL = `http://localhost:${await listen(mailbox)}`;

  const web = join(__dirname, '..');
  const children = await Promise.all([
    start(join(web, '../api'), ['dist/main.js'], `${API}/api/v1/health`, {
      PORT: '4000',
      DATABASE_URL: databaseUrl,
      JWT_SECRET: randomUUID() + randomUUID(),
      API_URL: API,
      FRONTEND_URL: WEBSITE,
      ALLOWED_ORIGINS: WEBSITE,
      SMTP_URL: `smtp://localhost:${await listen(smtp)}`,
      THROTTLE_LIMIT: '10000',
      THROTTLE_AUTH_LIMIT: '1000',
    }),
    start(web, [join(web, 'node_modules/next/dist/bin/next'), 'start', '--port', '3000'], WEBSITE, {}),
  ]);

  return () => {
    children.forEach((child) => child.kill());
    smtp.close();
    mailbox.close();
  };
}
