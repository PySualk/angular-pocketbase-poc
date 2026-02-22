# Research: End-to-End Test Coverage with CI Pipeline

**Branch**: `003-add-e2e-tests` | **Date**: 2026-02-22

## Existing Infrastructure Audit

### What already exists

| Artifact | State | Action Required |
|----------|-------|-----------------|
| `@playwright/test` v1.58.2 | Installed | None |
| `playwright.config.ts` | Exists — 3 browsers, workers=1 in CI | Update |
| `.github/workflows/playwright.yml` | Exists — no PocketBase startup | Update |
| `tests/global-setup.ts` | Shared user approach (conflicts with unique-user strategy) | Replace |
| `tests/auth.spec.ts` | Partial: login, logout, invalid credentials | Refactor + extend |
| `tests/example.spec.ts` | Placeholder: tests external playwright.dev site | Delete |
| `tests/todo.spec.ts` | Does not exist | Create |
| `tests/error.spec.ts` | Does not exist | Create |

### Gap analysis vs. spec requirements

| Requirement | Current State | Action |
|-------------|--------------|--------|
| FR-002: Registration flow | Missing | Add to `auth.spec.ts` |
| FR-002: Password reset UI flow | Missing | Add to `auth.spec.ts` |
| FR-002: Login / logout | Exists (`auth.spec.ts`) | Refactor to unique users |
| FR-003: Todo CRUD | Missing | Create `todo.spec.ts` |
| FR-004: Real-time sync | Missing | Add to `todo.spec.ts` |
| FR-005: User isolation | Missing | Add to `todo.spec.ts` |
| FR-006: Backend unreachable | Missing | Create `error.spec.ts` |
| FR-007: Invalid credentials | Exists | Keep (refactor user setup) |
| FR-007: Duplicate registration | Missing | Add to `auth.spec.ts` |
| FR-008/009: CI on PRs/pushes | Exists (workflow triggers) | Update workflow body |
| FR-010: Block merge on failure | Implicit (no branch protection config needed in workflow) | Document |
| FR-011: Screenshot on failure | Missing in config | Update `playwright.config.ts` |
| FR-012: Full stack in CI | PocketBase missing from workflow | Add docker compose |
| FR-013: Unique user isolation | Shared user in global-setup.ts | Replace with helper |

---

## Decision: Browser Configuration

- **Decision**: Chromium only
- **Rationale**: Clarified by user. Keeps CI runtime under 10 minutes. This app uses no browser-engine-specific APIs (no CSS hacks, no platform-specific Web APIs).
- **Alternatives considered**: Cross-browser matrix (Firefox + WebKit) — rejected for cost vs. benefit.

**Implementation**: Remove `firefox` and `webkit` projects from `playwright.config.ts`. Update CI workflow install command to `--with-deps chromium`.

---

## Decision: Test Isolation Strategy

- **Decision**: Each test creates a fresh user with a unique email via PocketBase REST API.
- **Rationale**: Clarified by user. No shared state between tests — safe for parallel execution. No teardown required. Unique emails use timestamp + random suffix (e.g., `test-1706000000000-abc@example.com`).
- **Alternatives considered**: DB wipe before run — rejected (serial, slow, requires admin credentials in tests); fixed seeded user — rejected (shared state, tests interfere).

**Implementation**: Create `tests/helpers/create-user.ts` exporting a `createTestUser(request)` function. The existing `global-setup.ts` is simplified to a PocketBase health check only (or removed entirely since Playwright's `webServer` handles Angular startup and PocketBase is started in CI before the test run).

---

## Decision: Backend Unreachable Simulation

- **Decision**: Use `page.route()` to intercept and abort all requests to the PocketBase API URL during a specific test.
- **Rationale**: Does not require stopping Docker Compose (which would affect parallel tests). Targets only the failing scenario. Playwright's built-in request interception is reliable.
- **Alternatives considered**: Stop PocketBase container mid-test — rejected (affects parallel tests, complex cleanup); configure Angular with wrong URL — rejected (requires separate app build).

**Implementation**: In `error.spec.ts`, before navigating to the app, call `page.route('**/api/**', route => route.abort())` to simulate network failure for all PocketBase API calls.

---

## Decision: Real-Time Testing Approach

- **Decision**: Use two Playwright `BrowserContext` instances for the same user within a single test.
- **Rationale**: Each context maintains independent auth state and can be navigated to the todo page simultaneously. Creating a todo in context A triggers SSE to context B.
- **Alternatives considered**: Two separate tests with polling — rejected (not a true real-time test, flaky); page.evaluate to mock SSE — rejected (doesn't test real integration).

**Implementation**: In `todo.spec.ts`, a `realtime` test creates two contexts via `browser.newContext()`, logs both into the same account, and asserts the todo from context A appears in context B without navigation.

---

## Decision: CI Workflow — PocketBase Startup

- **Decision**: Add `docker compose up -d` step before Playwright tests, followed by a `curl --retry` health check against `http://localhost:8080/api/health`.
- **Rationale**: The existing workflow runs `npx playwright test` with no backend running. The `webServer` config handles the Angular dev server; PocketBase must be started separately.
- **Alternatives considered**: Playwright `webServer` for PocketBase — rejected (webServer is designed for HTTP servers, not Docker containers with migration scripts); GitHub Actions service containers — rejected (cannot use the project's Dockerfile directly with service containers).

**Implementation**: Add two steps to `playwright.yml`:
1. `docker compose up -d --build` (starts PocketBase + Mailpit)
2. `curl --retry 10 --retry-delay 2 --retry-connrefused http://localhost:8080/api/health` (waits for readiness)

---

## Decision: Parallel Execution in CI

- **Decision**: Allow parallel workers in CI (remove the `workers: process.env.CI ? 1 : undefined` restriction).
- **Rationale**: Clarified by user. Test isolation via unique users per test makes parallel execution safe with no shared state.
- **Alternatives considered**: Keep sequential — rejected per user clarification; split across matrix jobs — rejected (over-engineered, unnecessary).

**Implementation**: Change `workers` in `playwright.config.ts` to `undefined` (Playwright default: number of CPU cores / 2) or set a fixed value like `4`.

---

## Decision: Screenshot on Failure

- **Decision**: Add `screenshot: 'only-on-failure'` to the `use` config in `playwright.config.ts`.
- **Rationale**: Clarified by user. Zero overhead on passing tests; provides visual context for diagnosing failures.
- **Alternatives considered**: Always record video — rejected (large storage overhead, slow); trace files on failure — rejected (user chose screenshots only).

**Implementation**: Add `screenshot: 'only-on-failure'` to the `use` block in `playwright.config.ts`. The existing artifact upload of `playwright-report/` in the workflow already captures these.

---

## TDD Applicability

The project constitution mandates TDD (Red-Green-Refactor). This feature is a test-coverage enhancement on an **already-working application**. TDD is applied as follows:

- For test infrastructure code (`helpers/create-user.ts`, config changes): write, run locally, verify the test passes or the helper works as expected.
- For test files: write each test → run against the running local stack → verify it passes → commit. This IS TDD applied to test authoring: the test is the spec, and the app must satisfy it on first run (since the app is already built).
- The "failing test first" rule applies to the CI workflow itself: the workflow will initially lack PocketBase startup and tests will fail; once PocketBase startup is added, tests pass.

**Documented in Complexity Tracking**: No violations. TDD deviation is a justified adaptation, not a violation.
