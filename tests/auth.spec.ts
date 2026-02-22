import { test, expect } from '@playwright/test';
import { createTestUser } from './helpers/create-user';

test.describe('Login', () => {
  test('redirects unauthenticated user to login', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL('/auth/login');
    await expect(page.getByRole('heading', { name: 'Sign In' })).toBeVisible();
  });

  test('shows error on invalid credentials', async ({ page }) => {
    await page.goto('/auth/login');
    await page.getByLabel('Email', { exact: true }).fill('wrong@example.com');
    await page.getByLabel('Password', { exact: true }).fill('wrongpassword');
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page.getByRole('alert')).toHaveText('Invalid email or password.');
  });

  test('redirects to todo list on valid credentials', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await page.goto('/auth/login');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { name: 'Todo List' })).toBeVisible();
  });
});

test.describe('Logout', () => {
  test.beforeEach(async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await page.goto('/auth/login');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL('/');
  });

  test('sign out button redirects to login page', async ({ page }) => {
    await page.getByTestId('sign-out').click();
    await expect(page).toHaveURL('/auth/login');
    await expect(page.getByRole('heading', { name: 'Sign In' })).toBeVisible();
  });

  test('after sign out, navigating to / redirects to login', async ({ page }) => {
    await page.getByTestId('sign-out').click();
    await page.goto('/');
    await expect(page).toHaveURL('/auth/login');
  });
});

test.describe('Registration', () => {
  test('registers successfully and redirects to todo list', async ({ page }) => {
    const email = `test-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;
    const password = 'Test1234!';
    await page.goto('/auth/register');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByLabel('Confirm Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Create Account' }).click();
    await expect(page).toHaveURL('/');
    await expect(page.getByRole('heading', { name: 'Todo List' })).toBeVisible();
  });

  test('shows error when email is already registered', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await page.goto('/auth/register');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByLabel('Confirm Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Create Account' }).click();
    await expect(page.getByRole('alert')).toBeVisible();
  });
});

test.describe('Route Guards', () => {
  test('redirects unauthenticated user from / to /auth/login', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL('/auth/login');
  });

  test('redirects authenticated user from /auth/login to /', async ({ page, request }) => {
    const { email, password } = await createTestUser(request);
    await page.goto('/auth/login');
    await page.getByLabel('Email', { exact: true }).fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Sign In' }).click();
    await expect(page).toHaveURL('/');
    await page.goto('/auth/login');
    await expect(page).toHaveURL('/');
  });
});

test.describe('Password Reset', () => {
  test('shows confirmation message after requesting password reset', async ({ page, request }) => {
    const { email } = await createTestUser(request);
    await page.goto('/auth/login');
    await page.getByText('Forgot password?').click();
    await page.getByLabel('Your email address').fill(email);
    await page.getByRole('button', { name: 'Send Reset Link' }).click();
    await expect(page.getByRole('status')).toHaveText('Check your email for a reset link.');
  });
});
