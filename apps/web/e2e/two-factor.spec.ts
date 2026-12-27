import { expect, Page, test } from '@playwright/test';
import { codeAt } from '../../api/src/modules/auth/one-time-code';
import { PASSWORD, signIn, signUp } from './actions';

const STEP = 30_000;
let lastStep = 0;

/** Each code works once, so this waits for the next one when the last was just used. */
async function nextCode(secret: string) {
  // One step ahead is allowed, which saves most of the waiting.
  const step = Math.max(lastStep + 1, Math.floor(Date.now() / STEP));
  await new Promise((resolve) => setTimeout(resolve, (step - 1) * STEP - Date.now()));
  lastStep = step;
  return codeAt(secret, step);
}

async function logOut(page: Page) {
  await page.getByRole('button', { name: 'Log out', exact: true }).click();
  await expect(page).toHaveURL('/login');
}

test('two-factor login: turn on, log in with both kinds of codes, turn off', async ({ page }) => {
  test.setTimeout(120_000);
  const email = await signUp(page, 'Tess', 'Tess Studio');
  await page.goto('/settings');
  await page.getByRole('button', { name: 'Turn on' }).click();
  const setup = page.getByRole('dialog', { name: 'Turn on two-factor login' });
  await setup.getByLabel('Your password').fill(PASSWORD);
  await setup.getByRole('button', { name: 'Continue' }).click();
  await expect(setup.getByRole('img', { name: 'Picture to scan with your app' })).toBeVisible();
  const secret = await setup.getByLabel('Key', { exact: true }).inputValue();
  await setup.getByLabel('Code from your app').fill(await nextCode(secret));
  await setup.getByRole('button', { name: 'Turn on' }).click();
  const list = setup.getByRole('list', { name: 'Recovery codes' }).getByRole('listitem');
  await expect(list).toHaveCount(10);
  const codes = await list.allTextContents();
  await setup.getByRole('button', { name: 'I saved them' }).click();
  await expect(page.getByText('You have 10 recovery codes left.')).toBeVisible();

  await logOut(page);
  await signIn(page, email, PASSWORD);
  await page.getByLabel('Code from your app').fill(await nextCode(secret));
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL('/dashboard');

  await logOut(page);
  await signIn(page, email, PASSWORD);
  await page.getByRole('button', { name: 'No phone? Use a recovery code' }).click();
  await page.getByLabel('Recovery code').fill('not-a-code');
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'not right' })).toBeVisible();
  await page.getByLabel('Recovery code').fill(codes[0]);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page).toHaveURL('/dashboard');

  await page.goto('/settings');
  await expect(page.getByText('You have 9 recovery codes left.')).toBeVisible();
  await page.getByRole('button', { name: 'Turn off' }).click();
  const off = page.getByRole('dialog', { name: 'Turn off two-factor login?' });
  await off.getByRole('button', { name: 'No phone? Use a recovery code' }).click();
  await off.getByLabel('Recovery code').fill(codes[1]);
  await off.getByRole('button', { name: 'Turn off' }).click();
  await expect(page.getByRole('button', { name: 'Turn on' })).toBeVisible();
});
