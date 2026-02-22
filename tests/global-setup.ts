import { request } from '@playwright/test';

const PB_URL = process.env['PB_URL'] ?? 'http://localhost:8080';

export default async function globalSetup(): Promise<void> {
  const api = await request.newContext({ baseURL: PB_URL });

  for (let i = 0; i < 10; i++) {
    try {
      const res = await api.get('/api/health');
      if (res.ok()) {
        await api.dispose();
        return;
      }
    } catch {
      // PocketBase not yet ready
    }
    await new Promise<void>((resolve) => setTimeout(resolve, 1000));
  }

  await api.dispose();
  throw new Error(`PocketBase at ${PB_URL} did not become healthy within 10 retries`);
}
