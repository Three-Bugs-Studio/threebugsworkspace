import { expect, Page, test } from '@playwright/test';
import { createAccount, createProject, newEmail, PASSWORD, readLink, signIn, signUp } from './actions';

const guide = (page: Page) => page.getByRole('region', { name: 'Guide' });

/** Goes through all steps and returns the pages that were shown. */
async function walk(page: Page, count: number) {
  const pages: string[] = [];
  for (let step = 1; step <= count; step++) {
    await expect(guide(page).getByText(`${step} of ${count}`)).toBeVisible();
    pages.push(new URL(page.url()).pathname);
    if (step < count) await guide(page).getByRole('link', { name: 'Next' }).click();
  }
  await expect(guide(page).getByRole('link', { name: 'Next' })).toBeHidden();
  return pages;
}

test('an owner is guided through every page of the menu, once', async ({ page }) => {
  const email = await createAccount(page, 'Gina', 'Gina Studio');
  await expect(guide(page).getByRole('heading', { name: 'Welcome, Gina' })).toBeVisible();
  const menu = await page.getByRole('navigation', { name: 'Main', exact: true }).getByRole('link').all();
  const hrefs = await Promise.all(menu.map((link) => link.getAttribute('href')));
  expect(await walk(page, 12)).toEqual(['/dashboard', ...hrefs, '/dashboard']);

  await page.reload();
  await expect(guide(page).getByText('12 of 12')).toBeVisible();
  await guide(page).getByRole('link', { name: 'Back' }).click();
  await expect(page).toHaveURL('/settings?guide=11');
  await guide(page).getByRole('link', { name: 'Next' }).click();
  await guide(page).getByRole('button', { name: 'Finish' }).click();
  await expect(guide(page)).toBeHidden();
  await expect(page).toHaveURL('/dashboard');

  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL('/login');
  await signIn(page, email, PASSWORD);
  await expect(page.getByRole('heading', { name: 'Hi, Gina' })).toBeVisible();
  await expect(guide(page)).toBeHidden();

  await page.goto('/settings');
  await page.getByRole('link', { name: 'Show the guide again' }).click();
  await expect(guide(page).getByText('1 of 12')).toBeVisible();
});

test('the guide follows the menu, and does not lose text that is not saved', async ({ page }) => {
  await createAccount(page, 'Hugo', 'Hugo Studio');
  await page.getByRole('navigation', { name: 'Main', exact: true }).getByRole('link', { name: 'Settings' }).click();
  await expect(guide(page).getByRole('heading', { name: 'Settings' })).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill('Hugo Boss');
  await guide(page).getByRole('link', { name: 'Next' }).click();
  await expect(page.getByText('Leave without saving?')).toBeVisible();
  await page.getByRole('button', { name: 'Stay' }).click();
  await guide(page).getByRole('button', { name: 'Skip the guide' }).click();
  await expect(guide(page)).toBeHidden();
  await expect(page.getByLabel('Name', { exact: true })).toHaveValue('Hugo Boss');
});

test('an invited client only hears about their own pages', async ({ page, browser }) => {
  await signUp(page, 'Ines', 'Ines Studio');
  await createProject(page, 'Website');
  await page.goto('/people');
  await page.getByRole('button', { name: 'Invite someone' }).click();
  const email = newEmail('client');
  const dialog = page.getByRole('dialog', { name: 'Invite someone' });
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByLabel('Website').check();
  await dialog.getByRole('button', { name: 'Send invite' }).click();

  const client = await (await browser.newContext()).newPage();
  await client.goto(await readLink(email, '/invite'));
  await client.getByLabel('Full name').fill('Carl');
  await client.getByLabel('Choose a password').first().fill(PASSWORD);
  await client.getByRole('button', { name: 'Join' }).click();
  expect(await walk(client, 7)).toEqual(['/dashboard', '/dashboard', '/projects', '/tickets', '/ideas', '/settings', '/projects']);
});

test('the guide waits for two-factor login, and says what needs a paid plan', async ({ page }) => {
  await createAccount(page, 'Jana', 'Jana Studio');
  let changes: object = { needsTwoFactor: true };
  await page.route('**/api/v1/auth/me', async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), ...changes } });
  });
  await page.goto('/dashboard');
  await expect(page.getByRole('heading', { name: 'Turn on two-factor login' })).toBeVisible();
  await expect(guide(page)).toBeHidden();

  changes = { plan: 'FREE' };
  await page.goto('/analytics');
  await expect(guide(page).getByText('Analytics is part of the Starter plan.')).toBeVisible();
});
