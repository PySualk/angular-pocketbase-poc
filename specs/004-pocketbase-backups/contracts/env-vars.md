# Contract: Backup Environment Variables

**Branch**: `004-pocketbase-backups` | **Date**: 2026-02-22

This is the primary integration contract for this feature. It defines all environment variables that control backup behaviour, their semantics, and the rules the hook enforces.

---

## Required variables (all must be present to enable backups)

| Variable | Type | Description | Local dev value |
|---|---|---|---|
| `PB_BACKUP_S3_ENDPOINT` | URL | Full URL of the S3-compatible endpoint (including port) | `http://rustfs:9000` |
| `PB_BACKUP_S3_BUCKET` | string | Bucket name where backups are stored | `pocketbase-backups` |
| `PB_BACKUP_S3_REGION` | string | Region identifier (any string for local) | `us-east-1` |
| `PB_BACKUP_S3_ACCESS_KEY` | string | S3 access key | `devadmin` |
| `PB_BACKUP_S3_SECRET` | string | S3 secret key | `devadmin123` |

## Optional variables

| Variable | Type | Default | Description |
|---|---|---|---|
| `PB_BACKUP_CRON` | string | `""` (disabled) | Cron expression for scheduled auto-backups (e.g., `0 2 * * *` = daily at 2am) |
| `PB_BACKUP_CRON_MAX_KEEP` | integer | `2` (PocketBase default) | Max number of auto-backup files to retain before removing oldest |

---

## Behaviour rules

1. **All 5 required vars present and non-empty** → S3 backup enabled; optional vars applied if set
2. **Any required var absent or empty** → S3 backup disabled; warning logged per missing var; app starts normally
3. **No vars set at all** → S3 backup disabled silently; app starts normally
4. **Applied on every startup** → env vars always override any previously persisted backup settings

## `forcePathStyle`

Always set to `true` automatically. PocketBase defaults to virtual-hosted-style URLs (`{bucket}.{host}`) which fails for local S3. Path-style (`{host}/{bucket}`) is required for RustFS and most non-AWS S3-compatible services.

---

## RustFS local service

| Property | Value |
|---|---|
| S3 API endpoint | `http://localhost:9000` (host) / `http://rustfs:9000` (container-to-container) |
| Management console | `http://localhost:9001/rustfs/console/index.html` |
| Default access key | `devadmin` |
| Default secret key | `devadmin123` |
| Bucket | `pocketbase-backups` (created by init container) |

**Credential reset**: To change RustFS credentials, run `docker compose down -v` first to wipe the named volume. RustFS encrypts its IAM config with the secret key and cannot start if the key changes after first run.

---

## Existing variables (unchanged)

| Variable | Description |
|---|---|
| `PB_SUPERUSER_EMAIL` | PocketBase superuser email (set in entrypoint.sh) |
| `PB_SUPERUSER_PASSWORD` | PocketBase superuser password |
