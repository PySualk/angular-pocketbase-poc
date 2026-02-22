# Research: PocketBase Backups with RustFS

**Branch**: `004-pocketbase-backups` | **Date**: 2026-02-22

---

## Decision 1: Hook vs Migration for applying backup configuration

**Decision**: PocketBase `onBootstrap` hook (in `pb_hooks/`)

**Rationale**: Migrations run only once per installation (tracked in the database). Our clarified requirement is that env vars always override persisted settings on every startup. This requires something that runs on every startup. The `onBootstrap` hook fires every time PocketBase starts. The maintainer explicitly notes it can overwrite Admin UI changes on restart — which is exactly what we want.

**Alternatives considered**:
- Migrations: Rejected — run once only, cannot satisfy "env vars always win"
- `entrypoint.sh` + REST API call: Rejected — requires the server to be up first, adds polling complexity and shell scripting
- `onAfterBootstrap`: Viable alternative; `onBootstrap` with `e.next()` called first is preferred as it is the documented pattern for settings initialisation

**Key constraint**: `e.next()` must be called before accessing the database in an `onBootstrap` hook. Failing to call it first will result in an error.

---

## Decision 2: Hook location and filename convention

**Decision**: `pocketbase/pb_hooks/configure-backups.pb.js`

**Rationale**: PocketBase automatically loads all `.pb.js` files from the `pb_hooks/` directory (sibling to `pb_data/`, `pb_migrations/`). File naming mirrors the existing migration convention — descriptive name indicating purpose.

**Dockerfile impact**: A new `COPY ./pb_hooks /pb/pb_hooks` line is needed.

---

## Decision 3: Environment variable naming

**Decision**: Prefix `PB_BACKUP_` to distinguish backup vars from existing `PB_SUPERUSER_*` vars.

| Variable | Required | Description | Example |
|---|---|---|---|
| `PB_BACKUP_S3_ENDPOINT` | Yes | Full URL of S3-compatible endpoint | `http://rustfs:9000` |
| `PB_BACKUP_S3_BUCKET` | Yes | Bucket name | `pocketbase-backups` |
| `PB_BACKUP_S3_REGION` | Yes | Region (any string for local) | `us-east-1` |
| `PB_BACKUP_S3_ACCESS_KEY` | Yes | Access key | `devadmin` |
| `PB_BACKUP_S3_SECRET` | Yes | Secret key | `devadmin123` |
| `PB_BACKUP_CRON` | No | Cron expression for auto-backups | `0 2 * * *` |
| `PB_BACKUP_CRON_MAX_KEEP` | No | Max backups to retain | `5` |

**Partial config behaviour**: If any of the 5 required vars is absent or empty, the hook logs a warning listing the missing variables and disables S3 backups. The app starts normally.

---

## Decision 4: PocketBase JSVM API for backup settings

**Decision**: Use `$os.getenv()` (preferred) to read env vars; use the `app.settings()` / `app.save(settings)` pattern consistent with existing migrations.

**Confirmed field names** (camelCase, lowercase-first):

```javascript
const settings = e.app.settings();
settings.backups.s3.enabled      = true;        // bool
settings.backups.s3.endpoint     = '...';       // string
settings.backups.s3.bucket       = '...';       // string
settings.backups.s3.region       = '...';       // string
settings.backups.s3.accessKey    = '...';       // string
settings.backups.s3.secret       = '...';       // string
settings.backups.s3.forcePathStyle = true;      // bool — required for local non-AWS S3
settings.backups.cron            = '0 2 * * *'; // string — empty string disables
settings.backups.cronMaxKeep     = 5;           // number
e.app.save(settings);
```

**Note on `process.env`**: Also available as `process.env.VAR_NAME` (Node.js-style). Only OS-level environment variables are accessible — `.env` files have no special meaning in PocketBase's JSVM. Variables injected via `env_file` in Docker Compose are OS-level inside the container and work correctly.

---

## Decision 5: RustFS Docker setup

**Decision**: Use `rustfs/rustfs:latest` from Docker Hub, with a `minio/mc` init container for bucket creation.

**Ports**:
- `9000` — S3 API
- `9001` — Management console (requires `RUSTFS_CONSOLE_ENABLE=true`)

**Console URL**: `http://localhost:9001/rustfs/console/index.html` (non-obvious path)

**forcePathStyle required**: PocketBase's S3 client defaults to virtual-hosted-style URLs (`{bucket}.{host}`), which fails for local dev. Setting `forcePathStyle: true` in the hook switches to path-style (`{host}/{bucket}`).

**Bucket creation**: RustFS has no `RUSTFS_DEFAULT_BUCKETS` env var. An init container using `minio/mc` creates the bucket after RustFS passes its health check.

**Alternatives considered**:
- MinIO: More stable, has `MINIO_DEFAULT_BUCKETS`, proven PocketBase integration. Rejected because the user explicitly requested RustFS.

---

## Decision 6: RustFS credential gotcha

**Decision**: Use fixed dev credentials (`devadmin` / `devadmin123`) and document that they cannot be changed after first run without wiping the volume.

**Rationale**: RustFS encrypts its IAM config using the secret key. Changing `RUSTFS_SECRET_KEY` after the first run prevents RustFS from starting. For local dev, fixed credentials are acceptable. The data volume is ephemeral for dev purposes.

**Mitigation documented**: In docker-compose.yml comments and quickstart.md, note: "to change credentials, run `docker compose down -v` first to wipe the RustFS data volume."

---

## Decision 7: UID for RustFS volume

**Decision**: RustFS container runs as non-root UID 10001. The data volume is a named Docker volume (not a bind mount), which avoids the host ownership problem entirely.

**Rationale**: Using a named volume (`rustfs_data`) means Docker manages ownership automatically. Bind mounts would require `chown 10001:10001` on the host directory.

---

## Decision 8: Tilt integration

**Decision**: Add `rustfs` and `rustfs-init` to Tiltfile via `dc_resource()`, consistent with how `mailpit` is surfaced.

**RustFS link**: `http://localhost:9001/rustfs/console/index.html`
