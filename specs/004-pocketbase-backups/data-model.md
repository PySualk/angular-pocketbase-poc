# Data Model: PocketBase Backup Configuration

**Branch**: `004-pocketbase-backups` | **Date**: 2026-02-22

## No new application entities

This feature introduces no new database collections or application-level data models. All configuration is applied at runtime via environment variables; PocketBase stores the resulting settings in its own internal `_params` table (managed entirely by PocketBase).

## Existing settings structure (read-only reference)

PocketBase's internal `BackupsConfig` structure (accessed via `app.settings().backups`):

| Field | Type | Description |
|---|---|---|
| `backups.s3.enabled` | boolean | Whether to use S3 for backup storage |
| `backups.s3.endpoint` | string | Full S3-compatible endpoint URL |
| `backups.s3.bucket` | string | Bucket name |
| `backups.s3.region` | string | Region identifier |
| `backups.s3.accessKey` | string | Access key credential |
| `backups.s3.secret` | string | Secret key credential |
| `backups.s3.forcePathStyle` | boolean | Use path-style URLs (required for non-AWS) |
| `backups.cron` | string | Cron expression for scheduled backups; empty = disabled |
| `backups.cronMaxKeep` | number | Max auto-backup files to retain |

These fields are set by the `configure-backups.pb.js` hook and surfaced read-only via the PocketBase admin API at `GET /api/settings` (requires admin auth).
