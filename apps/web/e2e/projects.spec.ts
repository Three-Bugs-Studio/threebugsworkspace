import { expect, test } from '@playwright/test';
import { createProject, createTask, newEmail, PASSWORD, readLink, signUp, skipGuide, taskCard } from './actions';

test('a moved task stays in its new column after a reload', async ({ page }) => {
  await signUp(page, 'Mia', 'Mia Studio');
  await createProject(page, 'Shop');
  await createTask(page, 'Draw the logo');

  // With the keyboard, because the board says each step aloud, and the test can wait for it.
  const said = page.locator('[aria-live="assertive"]');
  await taskCard(page, 'Draw the logo').focus();
  await page.keyboard.press('Space');
  await expect(said.filter({ hasText: 'lifted' })).toBeAttached();
  await page.keyboard.press('ArrowRight');
  await expect(said.filter({ hasText: 'moved' })).toBeAttached();
  const saved = page.waitForResponse((response) => response.url().endsWith('/move') && response.ok());
  await page.keyboard.press('Space');
  await saved;

  await page.reload();
  await expect(page.getByRole('region', { name: 'In progress' }).getByText('Draw the logo')).toBeVisible();
  await expect(page.getByRole('region', { name: 'To do' }).getByText('Draw the logo')).toBeHidden();
});

test('an invited client sees only the shared project, and approves a task', async ({ page, browser }) => {
  await signUp(page, 'Olga', 'Olga Studio');
  await createProject(page, 'Secret');
  await createProject(page, 'Website');
  await createTask(page, 'Start page');
  const board = page.url();

  await page.goto('/people');
  await page.getByRole('button', { name: 'Invite someone' }).click();
  const email = newEmail('client');
  const dialog = page.getByRole('dialog', { name: 'Invite someone' });
  await dialog.getByLabel('Email').fill(email);
  await dialog.getByLabel('Website').check();
  await dialog.getByRole('button', { name: 'Send invite' }).click();

  const client = await (await browser.newContext()).newPage();
  await client.goto(await readLink(email, '/invite'));
  await expect(client.getByRole('heading', { name: 'Join Olga Studio' })).toBeVisible();
  await client.getByLabel('Full name').fill('Carl');
  await client.getByLabel('Choose a password').first().fill(PASSWORD);
  await client.getByRole('button', { name: 'Join' }).click();
  await expect(client).toHaveURL('/dashboard');
  await skipGuide(client);
  await client.goto('/projects');
  await expect(client.getByRole('link', { name: 'Website' })).toBeVisible();
  await expect(client.getByText('Secret')).toBeHidden();

  await page.goto(board);
  await taskCard(page, 'Start page').click();
  await page.getByRole('button', { name: 'Ask for approval' }).click();
  await expect(page.getByRole('region', { name: 'Client approval' }).getByText('Waiting for approval')).toBeVisible();

  await client.goto(board);
  await taskCard(client, 'Start page').click();
  await client.getByRole('region', { name: 'Client approval' }).getByRole('button', { name: 'Approve' }).click();
  await client.getByRole('dialog', { name: 'Approve "Start page"?' }).getByRole('button', { name: 'Approve' }).click();
  await expect(client.getByRole('region', { name: 'Client approval' }).getByText('Approved', { exact: true })).toBeVisible();

  await page.goto(board);
  await expect(page.getByRole('region', { name: 'To do' }).getByText('Approved')).toBeVisible();
});
