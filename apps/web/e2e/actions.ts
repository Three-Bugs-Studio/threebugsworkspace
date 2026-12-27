import { randomUUID } from 'crypto';
import { expect, Page } from '@playwright/test';

export const PASSWORD = 'correct-horse';

/** A new address each time, so that the tests never meet each other. */
export const newEmail = (name: string) => `${name}-${randomUUID().slice(0, 8)}@example.com`;

/** The first link in the newest email to this person. */
export async function readLink(email: string, path: string): Promise<string> {
  let link: string | undefined;
  await expect
    .poll(async () => {
      const mails: string[] = await (await fetch(process.env.MAILBOX_URL!)).json();
      const mail = mails.filter((text) => text.includes(email)).pop();
      link = mail?.match(new RegExp(`http://localhost:3000${path}[^\\s"<]*`))?.[0];
      return link;
    })
    .toBeTruthy();
  return link!;
}

/** Lands on the dashboard with the guide open, like every new person. */
export async function createAccount(page: Page, name: string, studio: string) {
  const email = newEmail(name.toLowerCase());
  await page.goto('/register');
  await page.getByLabel('Full name').fill(name);
  await page.getByLabel('Studio name').fill(studio);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').first().fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL('/dashboard');
  return email;
}

export async function skipGuide(page: Page) {
  await page.getByRole('button', { name: 'Skip the guide' }).click();
  await expect(page.getByRole('region', { name: 'Guide' })).toBeHidden();
}

export async function signUp(page: Page, name: string, studio: string) {
  const email = await createAccount(page, name, studio);
  await skipGuide(page);
  return email;
}

export async function signIn(page: Page, email: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password').first().fill(password);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
}

/** Ends on the board of the new project. */
export async function createProject(page: Page, name: string) {
  await page.goto('/projects');
  await page.getByRole('button', { name: 'New project' }).first().click();
  const dialog = page.getByRole('dialog', { name: 'New project' });
  await dialog.getByLabel('Name', { exact: true }).fill(name);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name, level: 1 })).toBeVisible();
}

/** Not only the text, because the title is also in the notifications. */
export const taskCard = (page: Page, title: string) => page.getByRole('button').filter({ hasText: title });

export async function createTask(page: Page, title: string) {
  await page.getByRole('button', { name: 'Add task to To do' }).click();
  // Not anywhere on the page, because the dialog before may still fade out.
  const dialog = page.getByRole('dialog', { name: 'New task' });
  await dialog.getByLabel('Title').fill(title);
  await dialog.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('region', { name: 'To do' }).getByText(title)).toBeVisible();
  // Closing gives the focus back to the button, and would take it from what the test picks next.
  await expect(dialog).toBeHidden();
}
