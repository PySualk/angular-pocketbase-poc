# Quickstart: PocketBase Backups with RustFS

**Branch**: `004-pocketbase-backups`

## Local development

Backups are pre-configured in the local dev stack. After implementing this feature, no extra setup is needed:

```bash
# Start everything (PocketBase + RustFS + Angular)
docker compose up --build
# or
tilt up
```

RustFS will be running and the `pocketbase-backups` bucket will be created automatically. PocketBase will have S3 backup enabled pointing at RustFS.

### Trigger a manual backup

1. Open the PocketBase admin at `http://localhost:8080/_/`
2. Go to **Settings → Backups**
3. Click **Create new backup**
4. The backup file will appear in RustFS

### Browse backup files

Open the RustFS console at `http://localhost:9001/rustfs/console/index.html`

Credentials: `devadmin` / `devadmin123`

### Reset RustFS data

To wipe all backup files and reset RustFS:

```bash
docker compose down -v   # destroys the rustfs_data volume
docker compose up --build
```

> **Important**: If you want to change RustFS credentials (the `RUSTFS_ACCESS_KEY` / `RUSTFS_SECRET_KEY` values in docker-compose.yml), you *must* run `docker compose down -v` first. RustFS encrypts its IAM config using the secret key — changing it without wiping the volume will prevent RustFS from starting.

---

## Disabling backups

Remove or leave empty the `PB_BACKUP_S3_*` variables in your `.env` file. PocketBase will start normally with backups disabled.

---

## Production configuration

Set the following environment variables for your production deployment:

```bash
PB_BACKUP_S3_ENDPOINT=https://s3.amazonaws.com       # or any S3-compatible URL
PB_BACKUP_S3_BUCKET=my-prod-backups
PB_BACKUP_S3_REGION=eu-west-1
PB_BACKUP_S3_ACCESS_KEY=<your-access-key>
PB_BACKUP_S3_SECRET=<your-secret-key>
PB_BACKUP_CRON=0 2 * * *                              # daily at 2am
PB_BACKUP_CRON_MAX_KEEP=30                            # keep 30 days
```

For non-AWS providers (Cloudflare R2, Backblaze B2, etc.), `forcePathStyle` is applied automatically — no extra configuration needed.
