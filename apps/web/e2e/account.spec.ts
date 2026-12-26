import { expect, test } from '@playwright/test';
import { PASSWORD, readLink, signIn, signUp } from './actions';

test('sign up, log out and log in again', async ({ page }) => {
  const email = await signUp(page, 'Ada', 'Ada Studio');
  await page.getByRole('button', { name: 'Log out' }).click();
  await expect(page).toHaveURL('/login');

  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login/);
  await signIn(page, email, 'wrong-password');
  await expect(page.getByRole('alert').filter({ hasText: /./ })).toBeVisible();
  await signIn(page, email, PASSWORD);
  await expect(page).toHaveURL('/dashboard');
});

test('a forgotten password can be replaced with the link in the email', async ({ page, browser }) => {
  const email = await signUp(page, 'Finn', 'Finn Studio');
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto('/forgot-password');
  await visitor.getByLabel('Email').fill(email);
  await visitor.getByRole('button', { name: 'Send me a link' }).click();

  await visitor.goto(await readLink(email, '/reset-password'));
  await visitor.getByLabel('New password').first().fill('a-new-password');
  await visitor.getByRole('button', { name: 'Save password' }).click();
  await expect(visitor.getByRole('button', { name: 'Save password' })).toBeHidden();

  await signIn(visitor, email, PASSWORD);
  await expect(visitor.getByRole('alert').filter({ hasText: /./ })).toBeVisible();
  await signIn(visitor, email, 'a-new-password');
  await expect(visitor).toHaveURL('/dashboard');
});
