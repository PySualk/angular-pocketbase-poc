import { test, expect, type Page } from '@playwright/test';
import { createTestUser } from './helpers/create-user';

async function loginAs(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/auth/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).toHaveURL('/');
}

test.describe('Todo CRUD', () => {
  test('creates a todo and displays it in the list', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await loginAs(page, email, password);
    await page.getByLabel('New todo title').fill('Buy groceries');
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByText('Buy groceries')).toBeVisible();
  });

  test('toggles a todo as completed', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await loginAs(page, email, password);
    await page.getByLabel('New todo title').fill('Walk the dog');
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByText('Walk the dog')).toBeVisible();
    const checkbox = page.getByRole('checkbox', { name: 'Mark Walk the dog as complete' });
    await checkbox.click();
    await expect(checkbox).toBeChecked();
  });

  test('deletes a todo', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await loginAs(page, email, password);
    await page.getByLabel('New todo title').fill('Clean house');
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByText('Clean house')).toBeVisible();
    await page.getByRole('button', { name: 'Delete todo' }).click();
    await expect(page.getByText('Clean house')).not.toBeVisible();
  });
});

test.describe('Real-time Sync', () => {
  test('todo created in one session appears in another session without reload', async ({
    browser,
    request,
  }) => {
    const { email, password } = await createTestUser(request);

    const contextA = await browser.newContext();
    const contextB = await browser.newContext();
    const pageA = await contextA.newPage();
    const pageB = await contextB.newPage();

    await loginAs(pageA, email, password);
    await loginAs(pageB, email, password);

    const todoTitle = `Realtime-${Date.now()}`;
    await pageA.getByLabel('New todo title').fill(todoTitle);
    await pageA.getByRole('button', { name: 'Add' }).click();

    await expect(pageB.getByText(todoTitle)).toBeVisible({ timeout: 5000 });

    await contextA.close();
    await contextB.close();
  });
});

test.describe('User Isolation', () => {
  test("user cannot see another user's todos", async ({ page, request }) => {
    const userA = await createTestUser(request);
    const userB = await createTestUser(request);

    await loginAs(page, userA.email, userA.password);
    const todoTitle = `UserA-todo-${Date.now()}`;
    await page.getByLabel('New todo title').fill(todoTitle);
    await page.getByRole('button', { name: 'Add' }).click();
    await expect(page.getByText(todoTitle)).toBeVisible();

    await page.getByTestId('sign-out').click();
    await loginAs(page, userB.email, userB.password);

    await expect(page.getByText(todoTitle)).not.toBeVisible();
  });
});
