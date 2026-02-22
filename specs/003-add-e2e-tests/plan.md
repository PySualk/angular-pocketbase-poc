# Implementation Plan: End-to-End Test Coverage with CI Pipeline

**Branch**: `003-add-e2e-tests` | **Date**: 2026-02-22 | **Spec**: [spec.md](./spec.md)
**Input**: Feature specification from `/specs/003-add-e2e-tests/spec.md`

## Summary

Add comprehensive Playwright end-to-end tests covering all user-facing flows (auth, todos, real-time updates, error states) and update the GitHub Actions CI pipeline to start the full application stack (Angular + PocketBase) before running tests. The infrastructure scaffolding (Playwright, partial workflow, partial auth tests) already exists; this plan closes all coverage gaps, adopts the unique-user-per-test isolation strategy, and fixes the CI workflow to reliably start PocketBase before the test run.

## Technical Context

**Language/Version**: TypeScript 5.9 (test files), Angular 21.1 (app under test)
**Primary Dependencies**: `@playwright/test` v1.58.2 (already installed), Docker Compose (PocketBase + Mailpit), GitHub Actions
**Storage**: PocketBase 0.36.4 (SQLite, via Docker Compose) — test users created/owned per test via REST API
**Testing**: Playwright (E2E), Vitest (unit — out of scope)
**Target Platform**: Ubuntu-latest (CI), macOS/Linux (local dev)
**Project Type**: Web application — Angular frontend + PocketBase backend
**Performance Goals**: Full suite completes in under 10 minutes on CI (parallel Chromium workers)
**Constraints**: Chromium only; screenshots on failure; parallel workers; unique user per test (no shared state)
**Scale/Scope**: ~20–30 E2E tests across 3 spec files; 1 helper module; 2 config file updates

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principle | Status | Notes |
|-----------|--------|-------|
| I. KISS | ✅ PASS | Flat `tests/` directory, one helper, no custom fixtures or test framework abstraction layers |
| II. Clean Code | ✅ PASS | Intention-revealing `describe`/`test` names; `createTestUser()` helper with single responsibility |
| III. TDD | ⚠️ ADAPTED | Production code pre-exists. TDD applied as: write test → run against live local stack → verify pass → commit. CI workflow starts with a missing PocketBase step (red) then is fixed (green). Documented in Complexity Tracking. |
| IV. Minimum Code | ✅ PASS | Only the flows specified in FR-001 to FR-007; no speculative test utilities |
| V. Minimal Comments | ✅ PASS | Tests self-document via names; one comment on `page.route()` interception for backend-unreachable test |

*Post-design re-check*: Design introduces no new violations. TDD adaptation is justified (test-coverage feature on existing app).

## Project Structure

### Documentation (this feature)

```text
specs/003-add-e2e-tests/
├── plan.md              # This file
├── research.md          # Phase 0 output
├── quickstart.md        # Phase 1 output
└── tasks.md             # Phase 2 output (/speckit.tasks — NOT created by /speckit.plan)
```

### Source Code (repository root)

```text
tests/
├── global-setup.ts           # Simplified: PocketBase health check only
├── helpers/
│   └── create-user.ts        # Unique user factory (calls PocketBase REST API)
├── auth.spec.ts              # Refactored + extended: login, register, logout, guards, password reset UI
├── todo.spec.ts              # New: create, toggle, delete, real-time sync, user isolation
└── error.spec.ts             # New: backend unreachable (route interception), error message display

playwright.config.ts          # Update: Chromium only, screenshot on failure, parallel workers in CI
.github/workflows/
└── playwright.yml            # Update: Docker Compose PocketBase startup + health check
```

**Structure Decision**: Single web project. Test code lives in `tests/` alongside the existing structure. No new `src/` code is added — this feature is purely test infrastructure.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|--------------------------------------|
| TDD principle adaptation | Production code pre-exists; can't write failing test before implementation | Feature is adding test coverage to a working app; "failing test first" is applied to CI workflow (no PocketBase step = failing) and inverted: tests written, verified green immediately, committed |

---

## Phase 0: Research

Research is complete. See [research.md](./research.md) for full findings.

**Key decisions resolved:**

| Unknown | Decision |
|---------|----------|
| Browser scope | Chromium only (user clarification) |
| Test isolation | Unique user per test via `createTestUser()` helper |
| Backend unreachable sim | `page.route('**/api/**', route => route.abort())` |
| Real-time testing | Two `BrowserContext` instances, same account |
| PocketBase in CI | `docker compose up -d` + `curl --retry` health check |
| Parallel workers | Enabled (unique-user isolation makes it safe) |
| Screenshot capture | `screenshot: 'only-on-failure'` in Playwright config |

---

## Phase 1: Design & Contracts

### Data Model

No new entities are introduced by this feature. Tests consume existing PocketBase collections:

- **`users`** (existing): Tests create records via `POST /api/collections/users/records`. Unique emails follow the pattern `test-{timestamp}-{random}@example.com`.
- **`todos`** (existing): Tests create/read/update/delete records via the Angular UI (not directly via API). No migration changes required.

See [data-model.md](./data-model.md) for full entity reference.

### Test Module Design

#### `tests/helpers/create-user.ts`

```text
Exports: createTestUser(request: APIRequestContext) → { email, password }

Behaviour:
  - Generates email: `test-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`
  - Generates password: fixed constant `Test1234!` (meets PocketBase minimum requirements)
  - POSTs to /api/collections/users/records with email, password, passwordConfirm
  - Throws if response is not ok
  - Returns { email, password } for use in page.goto + fill
```

No authentication token is returned — tests authenticate through the UI.

#### `tests/global-setup.ts` (simplified)

```text
Behaviour:
  - Polls GET /api/health on PB_URL (default: http://localhost:8080)
  - Retries up to 10 times with 1-second delay
  - Throws if PocketBase does not respond healthy within timeout
  - Does NOT create any shared user accounts
```

This replaces the existing shared-user creation logic. The health check ensures PocketBase is ready before any test begins.

#### `tests/auth.spec.ts` (refactored)

| Test | User setup |
|------|-----------|
| Redirects unauthenticated user to login | No user needed |
| Redirects logged-in user away from /auth/login | `createTestUser` + login via UI |
| Shows error on invalid credentials | No user needed |
| Successful login → redirects to todo list | `createTestUser` |
| Logout → redirects to login | `createTestUser` |
| After logout, / redirects to login | `createTestUser` |
| Registration with valid data → logged in on todo page | No pre-existing user |
| Registration with duplicate email → error displayed | `createTestUser` (reuse email) |
| Password reset request → confirmation message shown | `createTestUser` |

#### `tests/todo.spec.ts` (new)

| Test | Description |
|------|-------------|
| Create todo | Submit form → item appears in list |
| Toggle completion | Click checkbox → item marked completed |
| Delete todo | Click delete → item removed from list |
| Real-time: new todo appears in second session | Context A creates todo → Context B sees it without reload |
| User isolation | User A creates todo → User B cannot see it |

#### `tests/error.spec.ts` (new)

| Test | Description |
|------|-------------|
| Backend unreachable on load | `page.route` aborts `/api/**` → BackendError component shown |
| Invalid credentials error message | Covered in auth.spec.ts; reference only |

#### `playwright.config.ts` changes

```text
projects: [chromium only — remove firefox and webkit]
use.screenshot: 'only-on-failure'
workers: 4  (remove CI=1 restriction; isolation via unique users makes parallelism safe)
retries: process.env.CI ? 2 : 0  (keep)
forbidOnly: !!process.env.CI  (keep)
globalSetup: './tests/global-setup.ts'  (keep — now health-check only)
```

#### `.github/workflows/playwright.yml` changes

```text
Add before "Install dependencies":
  1. Start services: docker compose up -d --build
  2. Wait for PocketBase: curl with retry against http://localhost:8080/api/health

Update "Install Playwright Browsers":
  npx playwright install --with-deps chromium  (was: npx playwright install --with-deps)

Reduce timeout-minutes: 15  (was: 60 — 15 is sufficient for Chromium-only parallel suite)
```

### Contracts

No new API endpoints are introduced. The `createTestUser` helper calls the existing PocketBase users collection API:

```text
POST http://localhost:8080/api/collections/users/records
Body: { email, password, passwordConfirm }
Success: 200 OK with user record JSON
Error: 400 with field validation errors
```

Full contract reference in [contracts/pocketbase-users.md](./contracts/pocketbase-users.md).

---

## Quickstart

See [quickstart.md](./quickstart.md) for step-by-step instructions on running E2E tests locally.
