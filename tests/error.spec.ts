import { test, expect } from '@playwright/test';
import { createTestUser } from './helpers/create-user';

test('shows error screen when backend is unreachable', async ({ page, request }) => {
  // Establish an authenticated session via the UI so the auth guard passes after reload
  const { email, password } = await createTestUser(request);
  await page.goto('/auth/login');
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign In' }).click();
  await expect(page).toHaveURL('/');

  // page.route() intercepts browser-level requests — simulates backend being unreachable
  // without stopping the actual server, so other parallel tests are unaffected
  await page.route('**/api/**', (route) => route.abort());

  // Reload forces TodoListComponent.ngOnInit() to call todoService.load() against the blocked API
  await page.reload();

  await expect(page.getByText('Cannot connect to backend.')).toBeVisible();
});
