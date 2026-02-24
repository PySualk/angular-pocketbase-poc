import { test, expect, type APIRequestContext } from '@playwright/test';

const PB_URL = process.env['PB_URL'] ?? 'http://localhost:8080';
const SUPERUSER_EMAIL = process.env['PB_SUPERUSER_EMAIL'] ?? '';
const SUPERUSER_PASSWORD = process.env['PB_SUPERUSER_PASSWORD'] ?? '';

const backupEndpoint = process.env['PB_BACKUP_S3_ENDPOINT'] ?? '';
const backupBucket = process.env['PB_BACKUP_S3_BUCKET'] ?? '';
const backupRegion = process.env['PB_BACKUP_S3_REGION'] ?? '';
const backupAccessKey = process.env['PB_BACKUP_S3_ACCESS_KEY'] ?? '';
const backupSecret = process.env['PB_BACKUP_S3_SECRET'] ?? '';
const backupCron = process.env['PB_BACKUP_CRON'] ?? '';
const backupCronMaxKeep = process.env['PB_BACKUP_CRON_MAX_KEEP'] ?? '';

const backupConfigured = !!(
  backupEndpoint && backupBucket && backupRegion && backupAccessKey && backupSecret
);

async function superuserToken(request: APIRequestContext): Promise<string> {
  const res = await request.post(`${PB_URL}/api/collections/_superusers/auth-with-password`, {
    data: { identity: SUPERUSER_EMAIL, password: SUPERUSER_PASSWORD },
  });
  if (!res.ok()) throw new Error(`Superuser auth failed: ${await res.text()}`);
  const body = (await res.json()) as { token: string };
  return body.token;
}

async function fetchSettings(
  request: APIRequestContext,
  token: string,
): Promise<Record<string, unknown>> {
  const res = await request.get(`${PB_URL}/api/settings`, {
    headers: { Authorization: token },
  });
  if (!res.ok()) throw new Error(`GET /api/settings failed: ${await res.text()}`);
  return res.json() as Promise<Record<string, unknown>>;
}

// ---------------------------------------------------------------------------
// US1: Configure backup destination via env vars
// ---------------------------------------------------------------------------

test.describe('Backup settings — env vars configured', () => {
  test.skip(!backupConfigured, 'Backup env vars not set — skipping configured-state tests');

  test('S3 backup is enabled and fields match env vars', async ({ request }) => {
    const token = await superuserToken(request);
    const settings = await fetchSettings(request, token);
    const backups = settings['backups'] as {
      s3: {
        enabled: boolean;
        endpoint: string;
        bucket: string;
        region: string;
        accessKey: string;
        forcePathStyle: boolean;
      };
    };

    expect(backups.s3.enabled).toBe(true);
    expect(backups.s3.endpoint).toBe(backupEndpoint);
    expect(backups.s3.bucket).toBe(backupBucket);
    expect(backups.s3.region).toBe(backupRegion);
    expect(backups.s3.accessKey).toBe(backupAccessKey);
    expect(backups.s3.forcePathStyle).toBe(true);
  });
});

test.describe('Backup settings — env vars not configured', () => {
  test.skip(backupConfigured, 'Backup env vars are set — skipping disabled-state tests');

  test('S3 backup is disabled when no env vars are set', async ({ request }) => {
    const token = await superuserToken(request);
    const settings = await fetchSettings(request, token);
    const backups = settings['backups'] as { s3: { enabled: boolean } };

    expect(backups.s3.enabled).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// US2: Local backup testing with RustFS
// ---------------------------------------------------------------------------

test.describe('Backup pipeline — RustFS', () => {
  test.skip(!backupConfigured, 'Backup env vars not set — skipping pipeline tests');

  test('triggered backup creates a file in the storage bucket', async ({ request }) => {
    const token = await superuserToken(request);

    const createRes = await request.post(`${PB_URL}/api/backups`, {
      headers: { Authorization: token },
      data: {},
    });
    expect(createRes.ok(), `POST /api/backups failed: ${await createRes.text()}`).toBe(true);

    const listRes = await request.get(`${PB_URL}/api/backups`, {
      headers: { Authorization: token },
    });
    expect(listRes.ok()).toBe(true);

    const list = (await listRes.json()) as Array<unknown>;
    expect(list.length).toBeGreaterThan(0);
  });

  test('RustFS console is accessible', async ({ page }) => {
    await page.goto('http://localhost:9001/rustfs/console/index.html');
    await expect(page).not.toHaveURL(/error/);
    // Console loads if the page has any visible content
    await expect(page.locator('body')).not.toBeEmpty();
  });
});

// ---------------------------------------------------------------------------
// US3: Backup schedule configuration
// ---------------------------------------------------------------------------

test.describe('Backup schedule settings', () => {
  test.skip(!backupConfigured, 'Backup env vars not set — skipping schedule tests');

  test('cron schedule matches env var when set', async ({ request }) => {
    const token = await superuserToken(request);
    const settings = await fetchSettings(request, token);
    const backups = settings['backups'] as { cron: string };

    expect(backups.cron).toBe(backupCron);
  });

  test('cronMaxKeep matches env var when set', async ({ request }) => {
    test.skip(!backupCronMaxKeep, 'PB_BACKUP_CRON_MAX_KEEP not set');

    const token = await superuserToken(request);
    const settings = await fetchSettings(request, token);
    const backups = settings['backups'] as { cronMaxKeep: number };

    expect(backups.cronMaxKeep).toBe(Number(backupCronMaxKeep));
  });

  test('cron is empty when PB_BACKUP_CRON env var is not set', async ({ request }) => {
    test.skip(!!backupCron, 'PB_BACKUP_CRON is set — skipping empty-cron test');

    const token = await superuserToken(request);
    const settings = await fetchSettings(request, token);
    const backups = settings['backups'] as { cron: string };

    expect(backups.cron).toBe('');
  });
});
