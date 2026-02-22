# Feature Specification: PocketBase Backup Configuration

**Feature Branch**: `004-pocketbase-backups`
**Created**: 2026-02-22
**Status**: Draft
**Input**: User description: "I want to setup backups on pocketbase. make them configurable via environment variables. add a rustfs instance for local testing"

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Configure Backup Destination via Environment Variables (Priority: P1)

A developer or operator needs to configure where PocketBase sends backups without modifying any code. All backup-related settings — storage endpoint, credentials, bucket, and schedule — are controlled exclusively through environment variables so the same container image works in any environment (local, staging, production) with no rebuild required.

**Why this priority**: Without a working backup destination, there is nothing to test or operate. This is the foundation for all other stories.

**Independent Test**: Can be fully tested by starting the stack with backup env vars set and verifying that PocketBase backup settings reflect those values, delivering a configured and operational backup target.

**Acceptance Scenarios**:

1. **Given** the Docker Compose stack is started with backup env vars defined, **When** PocketBase initialises, **Then** its backup settings match the values supplied in those env vars.
2. **Given** backup env vars are not set, **When** PocketBase initialises, **Then** backups are disabled and no error is raised during startup.
3. **Given** an invalid or unreachable backup endpoint is configured, **When** PocketBase attempts a backup, **Then** the failure is surfaced in PocketBase logs with a meaningful error message.

---

### User Story 2 - Local Backup Testing with RustFS (Priority: P2)

A developer running the stack locally can exercise the full backup flow — including actual file writes to object storage — without needing cloud credentials. A RustFS container (S3-compatible) is included in the local development stack and pre-configured as the backup destination so backups work end-to-end on a developer's machine.

**Why this priority**: Without a local S3-compatible target, developers cannot verify backup behaviour before promoting changes. This story unlocks local validation of the full backup pipeline.

**Independent Test**: Can be fully tested by running the local dev stack and triggering a backup, then confirming the backup file appears in the RustFS bucket.

**Acceptance Scenarios**:

1. **Given** the local dev stack is started with `docker compose up`, **When** a backup is triggered, **Then** the backup file appears in the RustFS bucket.
2. **Given** the local dev stack is running, **When** a developer navigates to the RustFS management interface, **Then** they can browse stored backup files.
3. **Given** the RustFS container is not yet running, **When** `docker compose up` is executed, **Then** RustFS starts and is ready before PocketBase attempts its first backup.

---

### User Story 3 - Backup Schedule Configuration (Priority: P3)

An operator can control how often automated backups are taken and how many historical backups are retained, via environment variables, so that backup frequency and storage cost can be tuned per environment without code changes.

**Why this priority**: Scheduling is a quality-of-life concern that enhances automation but does not block the core capability.

**Independent Test**: Can be fully tested by setting a high-frequency schedule (e.g., every minute), waiting for at least two backup cycles, and confirming the correct number of backup files exist in the storage bucket.

**Acceptance Scenarios**:

1. **Given** a backup schedule is supplied via env var, **When** the scheduled time arrives, **Then** a new backup file appears in the storage bucket.
2. **Given** a backup retention count is supplied via env var, **When** the number of stored backups exceeds that count, **Then** the oldest backups are automatically removed.
3. **Given** no schedule env var is set, **When** PocketBase initialises, **Then** automated backups are disabled and manual-only backups remain available.

---

### Edge Cases

- What happens when the storage bucket does not exist at startup?
- When backup env vars are partially defined (e.g., endpoint set but credentials missing), the system logs a warning identifying the missing variables and disables backups — the application starts normally.
- What happens if a backup is in progress when the container shuts down?
- When PocketBase has persisted backup settings from a previous run that differ from the current env vars, env vars always win — persisted settings are overwritten on every startup.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The system MUST support configuring the backup storage endpoint, access key, secret key, bucket name, and region via environment variables.
- **FR-002**: The system MUST apply backup configuration at startup without requiring manual intervention in the PocketBase admin UI. Env vars are the authoritative source of truth — any previously persisted backup settings MUST be overwritten by the current env var values on every startup.
- **FR-003**: The system MUST allow backup configuration to be omitted entirely, leaving backups disabled by default with no startup errors. If env vars are only partially defined, the system MUST log a warning identifying the missing variables and disable backups rather than failing startup.
- **FR-004**: The local development stack MUST include an S3-compatible object storage service (RustFS) that acts as the backup destination. RustFS MUST be available when running both `docker compose up` and `tilt up`.
- **FR-005**: The RustFS service MUST be pre-configured to accept PocketBase backup files without additional manual setup by the developer.
- **FR-006**: The system MUST support configuring an automated backup schedule via environment variable.
- **FR-007**: The system MUST support configuring the number of backups to retain via environment variable, with automatic removal of backups beyond that count.
- **FR-008**: The available backup environment variables and their expected formats MUST be documented so developers know how to configure them.

### Key Entities

- **Backup**: A point-in-time snapshot of PocketBase data, stored as a file in object storage.
- **Backup Configuration**: The set of environment variables that define where and how often backups are stored (endpoint, credentials, bucket, region, schedule, retention count).
- **Object Storage Service**: The S3-compatible storage target that receives backup files. In local development this is RustFS; in production it is any S3-compatible provider.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A developer can start the full local stack for the first time with no prior configuration and successfully trigger a backup — end-to-end — in under 5 minutes.
- **SC-002**: Changing the backup destination requires only an environment variable update with no code changes, no image rebuilds, and no admin UI interaction.
- **SC-003**: A backup triggered locally produces a retrievable file in RustFS that can be browsed via the RustFS management interface.
- **SC-004**: When backup env vars are absent, the application starts without errors and backups are simply disabled with no breakage of existing functionality.

## Clarifications

### Session 2026-02-22

- Q: When PocketBase already has persisted backup settings from a previous run that differ from env vars, which takes precedence? → A: Env vars always win — they override any persisted settings on every startup.
- Q: When backup env vars are partially defined (some set, some missing), what should the system do? → A: Log a warning identifying missing variables and disable backups; application starts normally.
- Q: Should RustFS be added to Tiltfile as well as Docker Compose, or Docker Compose only? → A: Both — RustFS must be available via both `docker compose up` and `tilt up`.

## Assumptions

- PocketBase's built-in backup mechanism supports S3-compatible object storage as a backup destination.
- The RustFS S3-compatible API surface is sufficient for PocketBase's backup client without custom adaptors.
- Environment variables are the standard configuration mechanism for this project's Docker-based deployment model.
- Backup retention (automatic deletion of old backups beyond a configured count) is handled by PocketBase natively once configured.
