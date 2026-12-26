// Opens the main pages of the API like people do, with more and more people at once.
// Usage: SESSION=<answer of the sign-up> node scripts/load/ask.mjs <address of the API>

const [address] = process.argv.slice(2);
if (!['localhost', '127.0.0.1'].includes(new URL(address).hostname)) {
  console.error(`${address} is not on this computer. A load test of a real server would stop it for everyone.`);
  process.exit(1);
}

const headers = { authorization: `Bearer ${JSON.parse(process.env.SESSION).accessToken}` };
/** What the website asks for when somebody opens this page. */
const PAGES = {
  dashboard: ['/auth/me', '/notifications', '/dashboard'],
  projects: ['/auth/me', '/notifications', '/projects'],
  board: ['/auth/me', '/notifications', '/labels', '/projects/project-2', '/projects/project-2/tasks', '/projects/project-2/people'],
  'board with 500 tasks': ['/auth/me', '/notifications', '/labels', '/projects/project-1', '/projects/project-1/tasks', '/projects/project-1/people'],
};
const PEOPLE = [1, 5, 10, 25, 50, 100];
const SECONDS_PER_STEP = 20;
const SECONDS_BETWEEN_PAGES = 10;
/** Longer than this feels broken. */
const SLOW_MS = 1000;

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** Milliseconds until the page has everything, or an error when one part failed. */
async function open(page) {
  const start = performance.now();
  await Promise.all(
    PAGES[page].map(async (path) => {
      const response = await fetch(`${address}/api/v1${path}`, { headers, signal: AbortSignal.timeout(30_000) });
      await response.arrayBuffer();
      if (!response.ok) throw new Error(`${path} answered ${response.status}`);
    }),
  );
  return performance.now() - start;
}

/** The time that this share of all page views stayed below. */
const share = (times, part) => Math.round(times.sort((a, b) => a - b)[Math.ceil(times.length * part) - 1]);

console.log('One person alone, middle of 5 tries:');
for (const page of Object.keys(PAGES)) {
  const times = [];
  for (let i = 0; i < 5; i++) times.push(await open(page));
  console.log(`  ${page.padEnd(22)} ${share(times, 0.5)} ms`);
}

console.log(`\nPeople who each open a page about every ${SECONDS_BETWEEN_PAGES} seconds:`);
let enoughFor = 0;
for (const people of PEOPLE) {
  const times = [];
  const errors = [];
  const end = Date.now() + SECONDS_PER_STEP * 1000;
  // Everyday pages. The big board is measured above.
  const everyday = ['dashboard', 'projects', 'board'];
  await Promise.all(
    Array.from({ length: people }, async (_, person) => {
      await wait(Math.random() * SECONDS_BETWEEN_PAGES * 1000);
      for (let turn = person; Date.now() < end; turn++) {
        await open(everyday[turn % everyday.length]).then((ms) => times.push(ms), (error) => errors.push(error.message));
        await wait(Math.random() * 2 * SECONDS_BETWEEN_PAGES * 1000);
      }
    }),
  );
  const slowest = times.length > 0 ? share(times, 0.95) : Infinity;
  console.log(
    `  ${String(people).padStart(3)} people: ${times.length} pages, half within ${times.length > 0 ? share(times, 0.5) : '-'} ms, ` +
      `95% within ${slowest} ms, ${errors.length} failed${errors.length > 0 ? ` (${errors[0]})` : ''}`,
  );
  if (slowest > SLOW_MS || errors.length > 0) break;
  enoughFor = people;
}
console.log(`\nFast enough for ${enoughFor} people at the same time.`);
