import type { APIRequestContext } from '@playwright/test';

const PB_URL = process.env['PB_URL'] ?? 'http://localhost:8080';

export async function createTestUser(
  request: APIRequestContext,
): Promise<{ email: string; password: string }> {
  const email = `test-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;
  const password = 'Test1234!';

  const res = await request.post(`${PB_URL}/api/collections/users/records`, {
    data: { email, password, passwordConfirm: password },
  });

  if (!res.ok()) {
    throw new Error(`Failed to create test user: ${await res.text()}`);
  }

  return { email, password };
}
