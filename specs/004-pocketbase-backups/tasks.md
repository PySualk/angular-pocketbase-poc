---

description: "Task list for 004-pocketbase-backups"
---

# Tasks: PocketBase Backup Configuration

**Input**: Design documents from `/specs/004-pocketbase-backups/`
**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/env-vars.md ✅, quickstart.md ✅

**Organization**: Tasks are grouped by user story to enable independent implementation and testing of each story.
**TDD**: Constitution requires TDD. E2E tests (Playwright) must be written and confirmed failing before each implementation task is started.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies)
- **[Story]**: Which user story this task belongs to (US1, US2, US3)

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: Create the `pb_hooks` directory and `.env.example`; these are prerequisites for all user stories.

- [x] T001 Create `pocketbase/pb_hooks/` directory (empty, with `.gitkeep`)
- [x] T002 [P] Create `.env.example` at repo root documenting all 7 backup env vars (see `contracts/env-vars.md`) and existing `PB_SUPERUSER_*` vars with inline format notes

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Infrastructure changes that all user stories build on — the Dockerfile must copy `pb_hooks/` and RustFS must be wired into the compose stack before any story can be verified end-to-end.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

- [x] T003 Add `COPY ./pb_hooks /pb/pb_hooks` to `pocketbase/Dockerfile` (after the existing `COPY ./pb_migrations` line)
- [x] T004 Add `rustfs` service to `docker-compose.yml`: image `rustfs/rustfs:latest`, ports `9000:9000` and `9001:9001`, named volume `rustfs_data:/data`, env vars `RUSTFS_VOLUMES`, `RUSTFS_ACCESS_KEY=devadmin`, `RUSTFS_SECRET_KEY=devadmin123`, `RUSTFS_CONSOLE_ENABLE=true`, health check `curl -f http://localhost:9000/health`
- [x] T005 Add `rustfs-init` one-shot service to `docker-compose.yml`: image `minio/mc`, `depends_on: rustfs: condition: service_healthy`, creates the `pocketbase-backups` bucket then exits
- [x] T006 Update `pocketbase` service in `docker-compose.yml` to `depends_on: rustfs-init: condition: service_completed_successfully` so PocketBase only starts after the bucket exists
- [x] T007 [P] Add `rustfs` and `rustfs-init` resources to `Tiltfile` via `dc_resource()` with `labels=['backend']` and a link to the RustFS console (`http://localhost:9001/rustfs/console/index.html`)

**Checkpoint**: Run `docker compose up --build` — RustFS should be healthy, the `pocketbase-backups` bucket should exist, and PocketBase should start. Confirm via `docker compose ps`.

---

## Phase 3: User Story 1 — Configure Backup Destination via Env Vars (Priority: P1) 🎯 MVP

**Goal**: PocketBase reads backup S3 settings from env vars on every startup, overriding any persisted values. Backups are disabled silently when vars are absent.

**Independent Test**: Start stack with all 5 required env vars set → query `GET /api/settings` (admin token) → assert `backups.s3.enabled === true` and each field matches the env var value. Start stack with no backup vars → assert `backups.s3.enabled === false`.

### E2E Tests for User Story 1 (write first, confirm failing)

- [x] T008 [P] [US1] Write Playwright E2E test: "backup settings applied from env vars" — starts the compose stack, authenticates as superuser, calls `GET /api/settings`, asserts `backups.s3.enabled === true` and all S3 fields match env var values — in `tests/backup.spec.ts`
- [x] T009 [P] [US1] Write Playwright E2E test: "backups disabled when no env vars set" — starts stack without backup vars, asserts `backups.s3.enabled === false` — in `tests/backup.spec.ts`
- [x] T010 [US1] Write Playwright E2E test: "backups disabled with warning when env vars are partial" — starts stack with 4 of 5 required vars, asserts `backups.s3.enabled === false` — in `tests/backup.spec.ts`

### Implementation for User Story 1

- [x] T011 [US1] Create `pocketbase/pb_hooks/configure-backups.pb.js`: `onBootstrap` hook that (1) calls `e.next()`, (2) reads the 5 required env vars via `$os.getenv()`, (3) identifies missing vars, (4) if any missing logs a warning per missing var and sets `backups.s3.enabled = false`, (5) if all present sets all S3 fields including `forcePathStyle: true`, calls `e.app.save(settings)`

**Checkpoint**: All 3 E2E tests in `tests/backup.spec.ts` should now pass. The hook applies on every startup and env vars always override persisted values.

---

## Phase 4: User Story 2 — Local Backup Testing with RustFS (Priority: P2)

**Goal**: A developer can trigger a backup and see the resulting file in the RustFS bucket, confirming the full pipeline end-to-end.

**Independent Test**: Trigger a manual backup via the PocketBase admin API (`POST /api/backups`), then list the bucket contents via the S3 API or `mc ls`, and assert a backup file is present.

### E2E Tests for User Story 2 (write first, confirm failing)

- [x] T012 [P] [US2] Write Playwright E2E test: "triggered backup creates file in RustFS bucket" — authenticates as superuser, calls `POST /api/backups` to trigger a manual backup, waits for completion, then verifies a file exists in the `pocketbase-backups` bucket via the S3 API or mc — in `tests/backup.spec.ts`
- [x] T013 [P] [US2] Write Playwright E2E test: "RustFS console is accessible" — navigates to `http://localhost:9001/rustfs/console/index.html` and asserts the page loads — in `tests/backup.spec.ts`

### Implementation for User Story 2

- [x] T014 [US2] Add the local dev backup env vars (`PB_BACKUP_S3_ENDPOINT=http://rustfs:9000`, `PB_BACKUP_S3_BUCKET=pocketbase-backups`, `PB_BACKUP_S3_REGION=us-east-1`, `PB_BACKUP_S3_ACCESS_KEY=devadmin`, `PB_BACKUP_S3_SECRET=devadmin123`) to `.env` (local only, gitignored) and document them in `.env.example`

**Checkpoint**: Trigger a manual backup via `http://localhost:8080/_/` (Settings → Backups → Create new backup) and confirm the file appears in the RustFS console at `http://localhost:9001/rustfs/console/index.html`. Both E2E tests pass.

---

## Phase 5: User Story 3 — Backup Schedule Configuration (Priority: P3)

**Goal**: An operator can configure auto-backup schedule and retention count via env vars; PocketBase runs scheduled backups at the configured interval and prunes old ones.

**Independent Test**: Set `PB_BACKUP_CRON` to `* * * * *` (every minute) and `PB_BACKUP_CRON_MAX_KEEP=2`, start the stack, wait 2+ minutes, then assert there are no more than 2 backup files in the bucket.

### E2E Tests for User Story 3 (write first, confirm failing)

- [x] T015 [P] [US3] Write Playwright E2E test: "cron schedule applied from env var" — starts stack with `PB_BACKUP_CRON=0 2 * * *`, queries `GET /api/settings`, asserts `backups.cron === '0 2 * * *'` — in `tests/backup.spec.ts`
- [x] T016 [P] [US3] Write Playwright E2E test: "cronMaxKeep applied from env var" — starts stack with `PB_BACKUP_CRON_MAX_KEEP=3`, asserts `backups.cronMaxKeep === 3` — in `tests/backup.spec.ts`
- [x] T017 [US3] Write Playwright E2E test: "no schedule when cron env var absent" — starts stack without `PB_BACKUP_CRON`, asserts `backups.cron === ''` — in `tests/backup.spec.ts`

### Implementation for User Story 3

- [x] T018 [US3] Update `pocketbase/pb_hooks/configure-backups.pb.js` to read `PB_BACKUP_CRON` and `PB_BACKUP_CRON_MAX_KEEP` from env vars and apply them to `settings.backups.cron` and `settings.backups.cronMaxKeep` when present (optional vars, do not override PocketBase defaults when absent)

**Checkpoint**: All 3 schedule E2E tests pass. Setting `PB_BACKUP_CRON=* * * * *` causes an auto-backup to appear in RustFS within 1 minute.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [x] T019 [P] Update `CLAUDE.md` "Recent Changes" section to document the `004-pocketbase-backups` feature: RustFS service, `pb_hooks/configure-backups.pb.js`, env var contract, and Tiltfile updates
- [x] T020 [P] Add a "PocketBase health check" wait step to `tests/global-setup.ts` if needed (verify the existing health check still works when RustFS adds startup time)
- [x] T021 Add a comment to `.env.example` warning that RustFS credentials cannot be changed after first run without running `docker compose down -v`
- [ ] T022 Run `npx playwright test tests/backup.spec.ts` — confirm all backup E2E tests pass with the full stack running
- [x] T023 Run `npm test` — confirm no existing unit tests are broken by the infrastructure changes

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: Depends on Phase 1 — BLOCKS all user stories
- **US1 (Phase 3)**: Depends on Phase 2 — write E2E tests first, then implement hook
- **US2 (Phase 4)**: Depends on Phase 2 — the RustFS file-write test requires the hook (T011) to be in place, so implement after US1
- **US3 (Phase 5)**: Depends on US1 hook being in place (T011) — schedule vars are added to the same hook file
- **Polish (Phase 6)**: Depends on all user story phases being complete

### User Story Dependencies

- **US1 (P1)**: No story dependencies — foundational hook, implement first
- **US2 (P2)**: Depends on US1 hook (T011) for backup to reach RustFS; bucket setup (T004–T006) must be complete
- **US3 (P3)**: Depends on US1 hook (T011) since optional cron vars are added to the same file

### Within Each Phase

- E2E tests MUST be written and confirmed failing before corresponding implementation
- T008–T010 can run in parallel (different `describe` blocks, same file)
- T012–T013 can run in parallel
- T015–T017 can run in parallel

---

## Parallel Execution Examples

### Phase 2 (Infrastructure — safe to parallelise)

```
Task A: T003 — Dockerfile update
Task B: T004 + T005 + T006 — docker-compose.yml changes (same file, do sequentially)
Task C: T007 — Tiltfile update
Task D: T002 — .env.example
```

### Phase 3 E2E tests (write all failing tests first)

```
Task A: T008 — "backup settings applied" test
Task B: T009 — "backups disabled when no vars" test
Task C: T010 — "backups disabled, warning on partial vars" test
```

---

## Implementation Strategy

### MVP First (User Story 1 Only)

1. Complete Phase 1: Setup (T001–T002)
2. Complete Phase 2: Foundational (T003–T007)
3. Write E2E tests T008–T010 (confirm they fail)
4. Implement hook T011
5. **STOP and VALIDATE**: All 3 Phase 3 E2E tests pass
6. Env vars are the authoritative source for backup config — MVP delivered

### Incremental Delivery

1. Setup + Foundational → RustFS running, PocketBase wired up
2. US1 → Env-var-driven backup config working, tests pass
3. US2 → Full pipeline verified: trigger backup → file appears in RustFS
4. US3 → Schedule and retention configurable via env vars
5. Polish → Docs and CI confirmed

---

## Notes

- `[P]` tasks = different files, no write conflicts, safe to run in parallel
- `[Story]` label maps each task to its user story for traceability
- The `onBootstrap` hook runs **on every startup** — this is intentional (env vars always win)
- `forcePathStyle: true` is hardcoded in the hook — required for RustFS and all non-AWS S3 endpoints
- RustFS data lives in a named Docker volume (`rustfs_data`) — run `docker compose down -v` to wipe it
- CI note: the existing `touch .env` step in CI covers the new backup vars defaulting to absent (backups disabled, no error)
- The `GET /api/settings` endpoint requires an admin auth token — E2E tests must authenticate first via `POST /api/admins/auth-with-password` or the existing superuser helper
