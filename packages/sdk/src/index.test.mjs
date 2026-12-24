import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { ThreeBugsClient } from './index.ts';

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

const json = (status, body) => new Response(JSON.stringify(body), { status });

/** A server whose access cookie has expired. Refreshing works only when canRefresh is true. */
function expiredSession(canRefresh) {
  const calls = [];
  let loggedIn = false;
  globalThis.fetch = async (url, options) => {
    const path = url.replace('http://api/api/v1', '');
    calls.push(path);
    assert.equal(options.credentials, 'include');
    await new Promise((resolve) => setTimeout(resolve, 5));
    if (path === '/auth/refresh') {
      loggedIn = canRefresh;
      return json(canRefresh ? 200 : 401, {});
    }
    return loggedIn ? json(200, { path }) : json(401, { message: 'Unauthorized' });
  };
  return calls;
}

const client = () => new ThreeBugsClient({ baseUrl: 'http://api/' });

test('requests that fail together share one refresh, then succeed', async () => {
  const calls = expiredSession(true);
  const api = client();
  const results = await Promise.all([api.auth.me(), api.projects.getById('1'), api.tasks.list('1')]);
  assert.deepEqual(results.map(({ path }) => path), ['/auth/me', '/projects/1', '/projects/1/tasks']);
  assert.equal(calls.filter((path) => path === '/auth/refresh').length, 1);
});

test('an ended session fails once instead of looping', async () => {
  const calls = expiredSession(false);
  await assert.rejects(client().auth.me(), { status: 401, message: 'Unauthorized' });
  assert.deepEqual(calls, ['/auth/me', '/auth/refresh', '/auth/me']);
});

test('a wrong password does not trigger a refresh', async () => {
  const calls = expiredSession(true);
  await assert.rejects(client().auth.login({ email: 'a@b.co', password: 'x' }), { status: 401 });
  assert.deepEqual(calls, ['/auth/login']);
});

test('errors are readable and an empty answer is fine', async () => {
  globalThis.fetch = async () => json(400, { message: ['name is required', 'name is short'] });
  await assert.rejects(client().projects.create({ name: '' }), { message: 'name is required. name is short' });
  globalThis.fetch = async () => new Response('<html>', { status: 502 });
  await assert.rejects(client().auth.me(), { message: 'Something went wrong (error 502)' });
  globalThis.fetch = async () => {
    throw new TypeError('Failed to fetch');
  };
  await assert.rejects(client().auth.me(), { status: 0 });
  globalThis.fetch = async () => new Response(null, { status: 204 });
  assert.equal(await client().projects.delete('1'), undefined);
});
