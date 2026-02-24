import { test, expect, type Page, type APIRequestContext } from '@playwright/test';
import { createTestUser } from './helpers/create-user';

const PB_URL = process.env['PB_URL'] ?? 'http://localhost:8080';

async function loginAs(page: Page, email: string, password: string): Promise<void> {
  await page.goto('/auth/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).toHaveURL('/');
}

async function pbLogin(
  request: APIRequestContext,
  email: string,
  password: string,
): Promise<string> {
  const res = await request.post(`${PB_URL}/api/collections/users/auth-with-password`, {
    data: { identity: email, password },
  });
  const body = await res.json() as { token: string };
  return body.token;
}

async function createTask(
  request: APIRequestContext,
  token: string,
  ownerId: string,
  fields: { title: string; due_date?: string; completed?: boolean },
): Promise<void> {
  await request.post(`${PB_URL}/api/collections/todos/records`, {
    headers: { Authorization: token },
    data: {
      title: fields.title,
      completed: fields.completed ?? false,
      owner: ownerId,
      description: '',
      due_date: fields.due_date ?? '',
      priority: '',
      label: '',
    },
  });
}

async function pbGetUserId(request: APIRequestContext, token: string): Promise<string> {
  const res = await request.get(`${PB_URL}/api/collections/users/records`, {
    headers: { Authorization: token },
    params: { page: '1', perPage: '1' },
  });
  const body = await res.json() as { items: { id: string }[] };
  return body.items[0].id;
}

async function addTaskInline(page: Page, title: string): Promise<void> {
  await page.getByRole('button', { name: 'Add a new task' }).click();
  await page.getByPlaceholder('Task title...').fill(title);
  await page.getByPlaceholder('Task title...').press('Enter');
}

test.describe('Todo CRUD', () => {
  test('creates a todo via inline add and displays it in All Tasks', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await loginAs(page, email, password);
    await page.getByText('All Tasks').click();
    await addTaskInline(page, 'Buy groceries');
    await expect(page.getByText('Buy groceries')).toBeVisible();
  });

  test('toggles a todo as completed', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await loginAs(page, email, password);
    await page.getByText('All Tasks').click();
    await addTaskInline(page, 'Walk the dog');
    await expect(page.getByText('Walk the dog')).toBeVisible();
    const checkbox = page.locator('[data-todo-id]').filter({ hasText: 'Walk the dog' }).getByRole('button').first();
    // Use the circular button (toggle)
    await page.locator('[data-todo-id]').filter({ hasText: 'Walk the dog' }).locator('button').first().click();
    // Task should move to Completed view
    await page.getByText('Completed').click();
    await expect(page.getByText('Walk the dog')).toBeVisible();
    // suppress unused variable warning
    void checkbox;
  });

  test('deletes a todo', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await loginAs(page, email, password);
    await page.getByText('All Tasks').click();
    await addTaskInline(page, 'Clean house');
    await expect(page.getByText('Clean house')).toBeVisible();
    await page.locator('[data-delete]').click();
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

    // Switch both to All Tasks so the inline-added task is visible
    await pageA.getByText('All Tasks').click();
    await pageB.getByText('All Tasks').click();

    const todoTitle = `Realtime-${Date.now()}`;
    await addTaskInline(pageA, todoTitle);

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
    await page.getByText('All Tasks').click();
    const todoTitle = `UserA-todo-${Date.now()}`;
    await addTaskInline(page, todoTitle);
    await expect(page.getByText(todoTitle)).toBeVisible();

    await page.getByTestId('sign-out').click();
    await loginAs(page, userB.email, userB.password);
    await page.getByText('All Tasks').click();

    await expect(page.getByText(todoTitle)).not.toBeVisible();
  });
});

test.describe('Task Creation Modal', () => {
  test('opens modal when New Task button is clicked', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await loginAs(page, email, password);
    await page.getByTestId('new-task-btn').click();
    await expect(page.getByText('Create New Task')).toBeVisible();
  });

  test('shows validation error on empty title submit', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await loginAs(page, email, password);
    await page.getByTestId('new-task-btn').click();
    await page.getByTestId !== undefined && await page.locator('[data-submit]').click();
    await expect(page.getByText(/required/i)).toBeVisible();
  });

  test('creates task with title and due date via modal and shows in Upcoming', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await loginAs(page, email, password);

    const tomorrow = new Date(Date.now() + 86400000).toISOString().split('T')[0];

    await page.getByTestId('new-task-btn').click();
    await page.locator('input[placeholder="What needs to be done?"]').fill('Modal task');
    await page.locator('input[type="date"]').fill(tomorrow);
    await page.locator('[data-priority="high"]').click();
    await page.locator('[data-submit]').click();

    await page.getByText('Upcoming').first().click();
    await expect(page.getByText('Modal task')).toBeVisible();
  });

  test('pressing Escape closes modal without creating a task', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await loginAs(page, email, password);
    await page.getByTestId('new-task-btn').click();
    await expect(page.getByText('Create New Task')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByText('Create New Task')).not.toBeVisible();
  });
});

test.describe('Task List Interaction', () => {
  test('inline add creates task and shows in All Tasks', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await loginAs(page, email, password);
    await page.getByText('All Tasks').click();
    await addTaskInline(page, 'Quick task');
    await expect(page.getByText('Quick task')).toBeVisible();
  });

  test('toggle moves task to Completed view', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await loginAs(page, email, password);
    await page.getByText('All Tasks').click();
    await addTaskInline(page, 'Toggle me');
    await expect(page.getByText('Toggle me')).toBeVisible();
    await page.locator('[data-todo-id]').filter({ hasText: 'Toggle me' }).locator('[aria-label*="Mark"]').click();
    await page.getByText('Completed').first().click();
    await expect(page.getByText('Toggle me')).toBeVisible();
  });

  test('delete removes task from all views', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await loginAs(page, email, password);
    await page.getByText('All Tasks').click();
    await addTaskInline(page, 'Delete me');
    await page.locator('[data-todo-id]').filter({ hasText: 'Delete me' }).hover();
    await page.locator('[data-todo-id]').filter({ hasText: 'Delete me' }).locator('[data-delete]').click();
    await expect(page.getByText('Delete me')).not.toBeVisible();
  });

  test('real-time: task created in tab 1 appears in tab 2', async ({ browser, request }) => {
    const { email, password } = await createTestUser(request);
    const ctx1 = await browser.newContext();
    const ctx2 = await browser.newContext();
    const page1 = await ctx1.newPage();
    const page2 = await ctx2.newPage();

    await loginAs(page1, email, password);
    await loginAs(page2, email, password);
    await page1.getByText('All Tasks').click();
    await page2.getByText('All Tasks').click();

    const title = `RT-${Date.now()}`;
    await addTaskInline(page1, title);
    await expect(page2.getByText(title)).toBeVisible({ timeout: 5000 });

    await ctx1.close();
    await ctx2.close();
  });
});

test.describe('Search', () => {
  test('filters tasks by title as user types', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    const token = await pbLogin(request, email, password);
    const ownerId = await pbGetUserId(request, token);

    await createTask(request, token, ownerId, { title: 'Buy coffee' });
    await createTask(request, token, ownerId, { title: 'Write report' });
    await createTask(request, token, ownerId, { title: 'Buy groceries' });

    await loginAs(page, email, password);
    await page.getByText('All Tasks').click();

    await page.locator('input[placeholder="Search tasks..."]').fill('buy');
    await expect(page.getByText('Buy coffee')).toBeVisible();
    await expect(page.getByText('Buy groceries')).toBeVisible();
    await expect(page.getByText('Write report')).not.toBeVisible();
  });

  test('search is case-insensitive', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    const token = await pbLogin(request, email, password);
    const ownerId = await pbGetUserId(request, token);

    await createTask(request, token, ownerId, { title: 'Buy coffee' });
    await createTask(request, token, ownerId, { title: 'Write report' });

    await loginAs(page, email, password);
    await page.getByText('All Tasks').click();

    await page.locator('input[placeholder="Search tasks..."]').fill('BUY');
    await expect(page.getByText('Buy coffee')).toBeVisible();
    await expect(page.getByText('Write report')).not.toBeVisible();
  });

  test('clearing search restores all tasks', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    const token = await pbLogin(request, email, password);
    const ownerId = await pbGetUserId(request, token);

    await createTask(request, token, ownerId, { title: 'Buy coffee' });
    await createTask(request, token, ownerId, { title: 'Write report' });

    await loginAs(page, email, password);
    await page.getByText('All Tasks').click();

    const searchInput = page.locator('input[placeholder="Search tasks..."]');
    await searchInput.fill('buy');
    await expect(page.getByText('Write report')).not.toBeVisible();
    await searchInput.clear();
    await expect(page.getByText('Buy coffee')).toBeVisible();
    await expect(page.getByText('Write report')).toBeVisible();
  });
});

test.describe('Dashboard Navigation', () => {
  test('sidebar shows correct view after clicking each nav link', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    const token = await pbLogin(request, email, password);
    const ownerId = await pbGetUserId(request, token);

    const todayStr = new Date().toISOString().split('T')[0];
    const tomorrowStr = new Date(Date.now() + 86400000).toISOString().split('T')[0];

    await createTask(request, token, ownerId, { title: 'Today task', due_date: todayStr });
    await createTask(request, token, ownerId, { title: 'Upcoming task', due_date: tomorrowStr });
    await createTask(request, token, ownerId, { title: 'Done task', completed: true });

    await loginAs(page, email, password);

    // Today view (default)
    await expect(page.getByText('Today task')).toBeVisible();
    await expect(page.getByText('Upcoming task')).not.toBeVisible();

    // Upcoming view
    await page.getByText('Upcoming').first().click();
    await expect(page.getByText('Upcoming task')).toBeVisible();
    await expect(page.getByText('Today task')).not.toBeVisible();

    // All Tasks view
    await page.getByText('All Tasks').click();
    await expect(page.getByText('Today task')).toBeVisible();
    await expect(page.getByText('Upcoming task')).toBeVisible();
    await expect(page.getByText('Done task')).toBeVisible();

    // Completed view
    await page.getByText('Completed').first().click();
    await expect(page.getByText('Done task')).toBeVisible();
    await expect(page.getByText('Today task')).not.toBeVisible();
  });

  test('active sidebar nav link has active-nav class', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await loginAs(page, email, password);

    // Default is Today
    const todayLink = page.locator('[data-nav]').filter({ hasText: 'Today' });
    await expect(todayLink).toHaveClass(/active-nav/);

    // Click Upcoming
    await page.getByText('Upcoming').first().click();
    const upcomingLink = page.locator('[data-nav]').filter({ hasText: 'Upcoming' });
    await expect(upcomingLink).toHaveClass(/active-nav/);
    await expect(todayLink).not.toHaveClass(/active-nav/);
  });
});
