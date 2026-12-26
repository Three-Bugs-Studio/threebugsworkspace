import { ChildProcess, spawn } from 'child_process';
import { randomUUID } from 'crypto';
import { AddressInfo, createServer, Server } from 'net';
import { join } from 'path';

/**
 * Starts the built server (dist/main.js) against a real Postgres.
 * The tests create users and never clean up, so they only accept a database named on purpose for them.
 */
export const databaseUrl = process.env.E2E_DATABASE_URL!;
if (!databaseUrl) throw new Error('Set E2E_DATABASE_URL to a throwaway, migrated Postgres database');

// Above the default of 5, so that the tests can create enough accounts within a minute.
export const AUTH_LIMIT = 40;

/** Here the tests note all endpoints, and those that answered well. See check-endpoints.js. */
export const ENDPOINTS_FOLDER = join(__dirname, '../node_modules/.cache/endpoints');

export const startApi = (env: Record<string, string>) =>
  spawn(process.execPath, ['--require', join(__dirname, 'preload.js'), 'dist/main.js'], {
    env: {
      ...process.env,
      DATABASE_URL: databaseUrl,
      JWT_SECRET: randomUUID() + randomUUID(),
      THROTTLE_AUTH_LIMIT: String(AUTH_LIMIT),
      ANSWERED_FILE: join(ENDPOINTS_FOLDER, 'answered'),
      ...env,
    },
  });

export const listen = (server: Server) =>
  new Promise<number>((resolve) => server.listen(0, '127.0.0.1', () => resolve((server.address() as AddressInfo).port)));

/** A port that nobody uses right now. */
export async function findFreePort(): Promise<number> {
  const probe = createServer();
  const port = await listen(probe);
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

/** Waits until the server answers, and shows what it wrote when it stops instead. */
export async function waitUntilRunning(api: ChildProcess): Promise<void> {
  let output = '';
  api.stdout!.on('data', (chunk) => (output += chunk));
  api.stderr!.on('data', (chunk) => (output += chunk));
  while (!output.includes('API Server running')) {
    if (api.exitCode !== null) throw new Error(`The API did not start:\n${output}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
