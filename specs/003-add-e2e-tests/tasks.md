# Tasks: End-to-End Test Coverage with CI Pipeline

**Input**: Design documents from `/specs/003-add-e2e-tests/`
**Prerequisites**: plan.md ✅, spec.md ✅, research.md ✅, data-model.md ✅, contracts/ ✅, quickstart.md ✅

**Note**: This feature adds test coverage to an already-working application. The test files ARE the deliverable — there is no separate production code to implement. TDD is applied as: write test → run against live local stack → verify pass → commit.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no shared-state dependencies)
- **[Story]**: Which user story this task belongs to (US1–US4)

---

## Phase 1: Setup (Remove Placeholder)

**Purpose**: Remove the scaffold placeholder test that points to an external site and would pollute CI results.

- [x] T001 Delete `tests/example.spec.ts` (scaffold placeholder that tests playwright.dev, not this app)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Core test infrastructure that ALL user story test files depend on. Must complete before any test file can be written.

**⚠️ CRITICAL**: T005 (auth refactor) and T009 (todo suite) both depend on T004. No test file work can begin until this phase is complete.

- [x] T002 [P] Update `playwright.config.ts`: (1) remove `firefox` and `webkit` projects leaving only `chromium`; (2) add `screenshot: 'only-on-failure'` to the `use` block; (3) remove the `workers: process.env.CI ? 1 : undefined` line so Playwright uses its default parallel worker count in all environments; keep `retries`, `forbidOnly`, `reporter`, `globalSetup`, and `webServer` unchanged
- [x] T003 [P] Rewrite `tests/global-setup.ts`: replace the shared-user creation logic with a PocketBase health check — poll `GET ${PB_URL}/api/health` (where `PB_URL = process.env['PB_URL'] ?? 'http://localhost:8080'`) retrying up to 10 times with 1-second delays; throw if PocketBase does not respond healthy within the retry budget; remove all user creation code
- [x] T004 [P] Create `tests/helpers/create-user.ts`: export a single async function `createTestUser(request: APIRequestContext): Promise<{ email: string; password: string }>` that (1) generates `email = \`test-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com\``; (2) uses `password = 'Test1234!'`; (3) POSTs to `/api/collections/users/records` with `{ email, password, passwordConfirm: password }`; (4) throws with the response text if the response is not ok; (5) returns `{ email, password }`; the function uses `const PB_URL = process.env['PB_URL'] ?? 'http://localhost:8080'` as the base URL

**Checkpoint**: Foundation ready — `createTestUser` helper exists and `playwright.config.ts` is configured for Chromium-only parallel runs with screenshot-on-failure.

---

## Phase 3: User Story 1 — Authentication Flows (Priority: P1) 🎯 MVP

**Goal**: All authentication user journeys (login, logout, registration, guards, password reset) are covered by tests in `tests/auth.spec.ts`.

**Independent Test**: Run `npx playwright test tests/auth.spec.ts` with Angular + PocketBase running locally; all tests must pass.

- [x] T005 [US1] Refactor `tests/auth.spec.ts`: replace the module-level `TEST_EMAIL`/`TEST_PASSWORD` constants and all usages with `createTestUser`; each `test` or `beforeEach` that needs an account should call `await createTestUser(request)` using Playwright's built-in `request` fixture (import `{ test, expect }` from `@playwright/test`; add `request` to the fixture parameter list); keep the existing three describe blocks (`Login`, `Logout`) and all their test names intact; only change how the test user is obtained
- [x] T006 [US1] Add `describe('Registration')` block to `tests/auth.spec.ts` with two tests: (1) `'registers successfully and redirects to todo list'` — navigate to `/auth/register`, fill in a unique email (from `createTestUser` email pattern, but generated inline since the user doesn't exist yet), fill in password and passwordConfirm, click the register button, assert redirect to `/` and presence of a `heading` with name `'Todo List'`; (2) `'shows error when email is already registered'` — call `createTestUser(request)` to create a user, then attempt to register with that same email via the UI, assert an error message appears on the page
- [x] T007 [US1] Add `describe('Route Guards')` block to `tests/auth.spec.ts` with two tests: (1) `'redirects unauthenticated user from / to /auth/login'` — navigate to `/`, expect URL `/auth/login` (this test already exists in the `Login` describe; move it here or keep it and add a distinct variant); (2) `'redirects authenticated user from /auth/login to /'` — create a user with `createTestUser`, log in via the UI, then navigate directly to `/auth/login`, assert redirect to `/`
- [x] T008 [US1] Add `describe('Password Reset')` block to `tests/auth.spec.ts` with one test: `'shows confirmation message after requesting password reset'` — create a user with `createTestUser(request)`, navigate to `/auth/login`, click the "Forgot password?" / reset link, fill in the user's email, submit the form, assert a confirmation message is visible on the page (verify the exact selector by inspecting `src/app/auth/login/login.html`)

**Checkpoint**: `npx playwright test tests/auth.spec.ts` passes with all auth scenarios covered.

---

## Phase 4: User Story 2 — Todo Operations (Priority: P1)

**Goal**: All todo CRUD operations, real-time sync, and user isolation are covered by tests in `tests/todo.spec.ts`.

**Independent Test**: Run `npx playwright test tests/todo.spec.ts` with Angular + PocketBase running locally; all tests must pass.

- [x] T009 [US2] Create `tests/todo.spec.ts` with a `describe('Todo CRUD')` block containing three tests that each call `createTestUser(request)` in a shared `beforeEach` and log in via the UI: (1) `'creates a todo and displays it in the list'` — fill in the todo input form, submit, assert the title appears in the list; (2) `'toggles a todo as completed'` — create a todo via the UI, click the completion checkbox, assert the checkbox is checked (and/or the item visually reflects completion); (3) `'deletes a todo'` — create a todo via the UI, click the delete button, assert the item is no longer in the list; inspect `src/app/todo/todo-list.html` and `src/app/todo/todo-item.html` to identify the correct selectors
- [x] T010 [US2] Add `describe('Real-time Sync')` block to `tests/todo.spec.ts` with one test: `'todo created in one session appears in another session without reload'` — create a user with `createTestUser(request)`; open two browser contexts via `browser.newContext()`, each with a new page; log both pages into the same account (login flow via UI on each page); navigate both to `/`; in page A, create a new todo via the form; without navigating page B, assert the same todo title becomes visible on page B within a 5-second timeout; close both contexts; import `browser` from the test fixture
- [x] T011 [US2] Add `describe('User Isolation')` block to `tests/todo.spec.ts` with one test: `'user cannot see another user\'s todos'` — create two users with separate `createTestUser(request)` calls; log in as user A, create a todo via the UI, log out; log in as user B, assert the todo created by user A is NOT visible on the page

**Checkpoint**: `npx playwright test tests/todo.spec.ts` passes with CRUD, real-time, and isolation scenarios covered.

---

## Phase 5: User Story 3 — Error States (Priority: P2)

**Goal**: The backend-unreachable error state is covered by a test in `tests/error.spec.ts`.

**Independent Test**: Run `npx playwright test tests/error.spec.ts` with Angular + PocketBase running locally; the test must pass (the route interception simulates the unreachable backend without stopping the real service).

- [x] T012 [US3] Create `tests/error.spec.ts` with a single test `'shows error screen when backend is unreachable'`: before navigating, call `await page.route('**/api/**', route => route.abort())` to intercept and abort all PocketBase API requests; navigate to `/`; assert the backend error component is visible — inspect `src/app/error/backend-error.ts` and its template to identify the correct heading or element selector; add a brief comment explaining why `page.route()` is used instead of stopping the real server

**Checkpoint**: `npx playwright test tests/error.spec.ts` passes with the backend-unreachable scenario covered.

---

## Phase 6: User Story 4 — CI Pipeline (Priority: P1)

**Goal**: The GitHub Actions workflow starts PocketBase and Mailpit before running tests, ensuring the full stack is available in CI.

**Independent Test**: Open a pull request — the `Playwright Tests` workflow triggers automatically and all tests pass within 15 minutes.

- [x] T013 [US4] Update `.github/workflows/playwright.yml`: (1) after `actions/checkout@v4` and before `actions/setup-node@v4`, add step `name: Start services` with `run: docker compose up -d --build`; (2) after the setup-node step, add step `name: Wait for PocketBase` with a shell loop: `for i in $(seq 1 15); do curl -sf http://localhost:8080/api/health && break || sleep 2; done`; (3) change the `Install Playwright Browsers` step from `npx playwright install --with-deps` to `npx playwright install --with-deps chromium`; (4) reduce `timeout-minutes` from `60` to `15`; leave all other steps (`npm ci`, `Run Playwright tests`, `upload-artifact`) unchanged

**Checkpoint**: Push the branch to GitHub — the CI workflow runs and all four test files execute against the full running stack.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Validate the full suite locally and confirm no unit test regressions.

- [x] T014 Run `npx playwright test` locally (with `docker compose up` and `npm start` running) and fix any failing tests due to selector mismatches, timing issues, or missing `data-testid` attributes in the Angular templates; reference `src/app/` templates to identify correct selectors before adding `data-testid` attributes if needed
- [x] T015 [P] Run `npm test` (Vitest unit tests) to confirm no regressions were introduced; all existing unit tests must pass

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)**: No dependencies — start immediately
- **Foundational (Phase 2)**: No dependencies — T002/T003/T004 run in parallel, but must ALL complete before Phase 3 begins (T005 needs the helper from T004)
- **US1 (Phase 3)**: Depends on Phase 2 complete (needs T004 helper); T005 must complete before T006/T007/T008
- **US2 (Phase 4)**: Depends on Phase 2 complete (needs T004 helper); T009 must complete before T010/T011
- **US3 (Phase 5)**: Depends only on Phase 2 complete (creates new file); can start in parallel with US1/US2
- **US4 (Phase 6)**: Depends only on Phase 1 (no shared files with test phases); can start in parallel with US1–US3 but logically verified after tests are written
- **Polish (Phase 7)**: Depends on all prior phases complete

### User Story Dependencies

- **US1 (Auth, P1)**: Can start after Foundational — no dependencies on US2/US3/US4
- **US2 (Todos, P1)**: Can start after Foundational — no dependencies on US1/US3/US4
- **US3 (Errors, P2)**: Can start after Foundational — no dependencies on US1/US2/US4
- **US4 (CI, P1)**: Can start after Setup — no dependencies on test file stories (modifies a separate file)

### Parallel Opportunities

- T002, T003, T004 (Phase 2) — all different files, no dependencies
- US1, US2, US3 test phases can be worked in parallel by different developers after Phase 2
- US4 (workflow update) can be worked in parallel with all test phases
- T015 (unit tests) can run in parallel with T014

---

## Parallel Example: Foundational Phase (Phase 2)

```bash
# All three can be launched simultaneously:
Task: "Update playwright.config.ts" (T002)
Task: "Simplify tests/global-setup.ts" (T003)
Task: "Create tests/helpers/create-user.ts" (T004)
```

## Parallel Example: After Phase 2 Completes

```bash
# These phases can proceed simultaneously:
Developer A: US1 auth tests (T005 → T006 → T007 → T008)
Developer B: US2 todo tests (T009 → T010 → T011)
Developer C: US3 error test (T012) + US4 CI update (T013)
```

---

## Implementation Strategy

### MVP (User Story 1 Only — Auth Coverage)

1. Complete Phase 1: Delete placeholder test
2. Complete Phase 2: Config + helper (T002–T004)
3. Complete Phase 3: Auth test suite (T005–T008)
4. **STOP and VALIDATE**: `npx playwright test tests/auth.spec.ts` — all auth scenarios pass
5. Merge if auth coverage alone satisfies the immediate need

### Full Delivery

1. Setup + Foundational (Phase 1–2) → foundation ready
2. Auth tests (Phase 3) → auth coverage complete
3. Todo tests (Phase 4) → core CRUD + real-time coverage complete
4. Error tests (Phase 5) → error state coverage complete
5. CI workflow (Phase 6) → pipeline enforces coverage on every PR
6. Polish (Phase 7) → clean run, no regressions

---

## Notes

- `[P]` tasks operate on different files — safe to run concurrently
- Inspect Angular templates (`src/app/**/*.html`) to find correct selectors before writing assertions
- If a selector is not accessible by role/label, prefer adding a `data-testid` attribute to the template over using CSS class selectors
- The `tests/helpers/create-user.ts` helper must never be used to create a pre-shared user across tests — one call per test setup, never reused
- `tests/example.spec.ts` must be deleted (T001) before any CI run — it calls playwright.dev and will fail in a network-restricted CI environment
- `npm test` (Vitest) and `npx playwright test` are independent — running one does not affect the other
