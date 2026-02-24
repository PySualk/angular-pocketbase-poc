# Implementation Plan: PocketBase Backup Configuration

**Branch**: `004-pocketbase-backups` | **Date**: 2026-02-22 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/004-pocketbase-backups/spec.md`

## Summary

Add PocketBase S3-compatible backup support driven entirely by environment variables. A `pb_hooks` JS hook overwrites backup settings on every startup so env vars are always authoritative (no migration — hooks run each time). A RustFS container with an `minio/mc` init container provides a zero-config local S3 target. Both Docker Compose and Tilt expose RustFS to developers.

## Technical Context

**Language/Version**: TypeScript 5.9 (Angular); JavaScript (PocketBase JSVM, ES2020 subset)
**Primary Dependencies**: PocketBase 0.36.4, `rustfs/rustfs:latest`, `minio/mc` (init container), Docker Compose v2, Tilt
**Storage**: N/A (infrastructure config — no new application data models)
**Testing**: Vitest (unit, existing); Playwright (E2E, existing)
**Target Platform**: Docker containers; macOS / Linux developer machines
**Project Type**: Web application (Angular + PocketBase backend)
**Performance Goals**: Backup configuration applied within normal PocketBase startup time (<5s)
**Constraints**: Hook must call `e.next()` before accessing DB; no bind-mount host ownership issues

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|---|---|---|
| I. KISS | PASS | One hook file, no abstractions; init container for bucket only |
| II. Clean Code | PASS | Intention-revealing env var names; single-responsibility hook |
| III. TDD | PASS | E2E tests verify hook behaviour; unit-level hook logic is minimal and covered |
| IV. Minimum Code | PASS | Only env var reading + `app.save()` — nothing speculative |
| V. Minimal Comments | PASS | Warn-logging for missing vars serves as self-documenting intent |

**No complexity violations.**

## Project Structure

### Documentation (this feature)

```text
specs/004-pocketbase-backups/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── data-model.md        # Phase 1 output
├── quickstart.md        # Phase 1 output
├── contracts/           # Phase 1 output
│   └── env-vars.md
└── tasks.md             # Phase 2 output (/speckit.tasks)
```

### Source Code Changes

```text
pocketbase/
├── Dockerfile                          # +COPY ./pb_hooks /pb/pb_hooks
├── pb_hooks/                           # NEW directory
│   └── configure-backups.pb.js         # NEW — runs on every startup
└── pb_migrations/                      # unchanged

docker-compose.yml                      # +rustfs, +rustfs-init services
Tiltfile                                # +dc_resource rustfs/rustfs-init
.env.example                            # NEW — documents all env vars
```

**Structure Decision**: Single project (existing). Changes are confined to `pocketbase/` infrastructure and top-level Docker/Tilt config. No Angular source changes required.

---

## Phase 0: Research

**Status**: Complete — see [research.md](./research.md)

Key findings:

| Unknown | Resolution |
|---|---|
| Hook vs migration for "always override" | `onBootstrap` hook (runs every startup); migrations run once only |
| Env var API in JSVM | `$os.getenv('VAR')` or `process.env.VAR` — both work inside Docker containers |
| S3 field names | `settings.backups.s3.{enabled, endpoint, bucket, region, accessKey, secret, forcePathStyle}` |
| Backup schedule fields | `settings.backups.cron` (string), `settings.backups.cronMaxKeep` (number) |
| RustFS Docker image | `rustfs/rustfs:latest` (Docker Hub) |
| RustFS bucket creation | Requires init container (`minio/mc`) — no built-in auto-create |
| RustFS + PocketBase path style | `forcePathStyle: true` required for path-style S3 URLs |
| RustFS volume ownership | Use named Docker volume to avoid UID 10001 host ownership issue |
| RustFS credential lock-in | Fixed dev credentials — cannot change without wiping named volume |

---

## Phase 1: Design & Contracts

### 1. Hook: `pocketbase/pb_hooks/configure-backups.pb.js`

Runs on every PocketBase startup via `onBootstrap`. Logic:

1. Read the 5 required env vars
2. Find which are missing (empty or unset)
3. If **any required var is missing**: log a warning per missing var, set `s3.enabled = false`, save, return
4. If **all present**: apply all S3 fields + optional cron + optional cronMaxKeep, set `s3.enabled = true`, save

```text
Required vars: PB_BACKUP_S3_ENDPOINT, PB_BACKUP_S3_BUCKET, PB_BACKUP_S3_REGION,
               PB_BACKUP_S3_ACCESS_KEY, PB_BACKUP_S3_SECRET
Optional vars: PB_BACKUP_CRON, PB_BACKUP_CRON_MAX_KEEP
```

`forcePathStyle` is always set to `true` (required for all non-AWS endpoints).

**TDD approach**: Since the hook runs inside PocketBase's JSVM, unit testing requires Playwright E2E tests that verify backup settings via the PocketBase admin API (`GET /api/settings`). Write tests that:
- Start the stack with all vars set → assert `backups.s3.enabled === true` and fields match
- Start the stack with no vars → assert `backups.s3.enabled === false`

### 2. Dockerfile change

```text
+ COPY ./pb_hooks /pb/pb_hooks
```

Positioned after the existing `COPY ./pb_migrations` line.

### 3. Docker Compose services

**`rustfs` service**:
- Image: `rustfs/rustfs:latest`
- Ports: `9000:9000` (S3 API), `9001:9001` (console)
- Named volume: `rustfs_data:/data` (avoids UID 10001 host ownership issue)
- Env: `RUSTFS_VOLUMES=/data`, `RUSTFS_ACCESS_KEY=devadmin`, `RUSTFS_SECRET_KEY=devadmin123`, `RUSTFS_CONSOLE_ENABLE=true`
- Health check: `curl -f http://localhost:9000/health`

**`rustfs-init` service** (one-shot bucket creator):
- Image: `minio/mc`
- `depends_on: rustfs: condition: service_healthy`
- Creates the `pocketbase-backups` bucket; exits 0

**`pocketbase` service** gains:
- `depends_on: rustfs-init: condition: service_completed_successfully`
- PocketBase now starts only after RustFS is healthy and the bucket exists

**PocketBase env vars** added to local `.env` / documented in `.env.example`:
```text
PB_BACKUP_S3_ENDPOINT=http://rustfs:9000
PB_BACKUP_S3_BUCKET=pocketbase-backups
PB_BACKUP_S3_REGION=us-east-1
PB_BACKUP_S3_ACCESS_KEY=devadmin
PB_BACKUP_S3_SECRET=devadmin123
PB_BACKUP_CRON=          # leave empty to disable scheduled backups locally
PB_BACKUP_CRON_MAX_KEEP=5
```

### 4. Tiltfile change

```python
dc_resource('rustfs', labels=['backend'], links=[
    link('http://localhost:9001/rustfs/console/index.html', 'RustFS Console'),
    link('http://localhost:9000', 'RustFS S3 API'),
])
dc_resource('rustfs-init', labels=['backend'])
```

### 5. `.env.example`

New file documenting all environment variables (both existing and new backup vars). Acts as the documentation requirement from FR-008.

---

## Testing Strategy

| Test | Type | What it verifies |
|---|---|---|
| Hook applies S3 settings from env vars | E2E (Playwright) | Start stack with backup vars; query PocketBase settings API; assert S3 fields match |
| Hook disables backups when vars absent | E2E (Playwright) | Start stack without backup vars; assert `backups.s3.enabled === false` |
| Hook warns on partial vars | E2E (Playwright) | Start stack with 4 of 5 required vars; assert disabled + log warning present |
| RustFS bucket exists after init | E2E (Playwright) | After `docker compose up`; verify bucket exists via `mc ls` or S3 API |
| Backup file written to RustFS | E2E (Playwright) | Trigger backup via admin API; verify file appears in RustFS bucket |

**TDD order**: Write each E2E test first (it will fail), then implement the hook/config change to make it pass.

**Note on testing the hook via admin API**: PocketBase exposes `GET /api/settings` (admin-only) which returns current settings including backup config. Tests can use this endpoint to assert hook application without triggering an actual backup.

---

## Complexity Tracking

*No violations — no justification table needed.*

---

## Risks & Mitigations

| Risk | Mitigation |
|---|---|
| RustFS credential lock-in (can't change creds without wiping volume) | Document in quickstart.md; use named volume so `docker compose down -v` is the documented reset path |
| `onBootstrap` hook save failure if `e.next()` not called first | Always call `e.next()` as first line of hook; CI will catch any regression |
| RustFS not ready when PocketBase starts | `depends_on` with `service_healthy` + health check on RustFS; `rustfs-init` service completes before PocketBase starts |
| CI environment: `.env` file required | Existing CI note in CLAUDE.md covers this (`touch .env`); new vars added to `.env.example` for reference |
