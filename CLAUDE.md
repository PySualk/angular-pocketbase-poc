# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Angular dev server
npm start                          # Dev server at http://localhost:4200 (hot reload)
npm run build                      # Production build to dist/
npm run watch                      # Dev build with watch mode
npm test                           # Run all unit tests with Vitest (no extra flags — wraps ng test)
ng test --include src/path/to/file.spec.ts  # Run a single spec file

# E2E tests (requires full stack running: docker compose up + npm start)
npx playwright test                          # Run all E2E tests
npx playwright test tests/foo.spec.ts        # Run a single E2E spec
npx playwright show-report                   # Open last HTML test report

# Code generation
ng generate component <name>       # Scaffold a new standalone component

# PocketBase backend
docker compose up --build          # Start PocketBase at http://localhost:8080
docker compose down                # Stop PocketBase (preserves data)
docker compose down -v             # Stop PocketBase and wipe all data (clean slate)

# Unified local dev (Tilt)
tilt up                            # Start everything: PocketBase + Mailpit + Angular (Tilt UI at http://localhost:10350)
tilt down                          # Stop all Tilt-managed resources
```

There is no lint command configured.

## Project Structure

```
angular-pocketbase-poc/
├── src/
│   ├── main.ts                        # Entry point — bootstraps App with appConfig
│   ├── styles.css                     # Global styles (@import "tailwindcss")
│   ├── index.html                     # HTML shell
│   ├── environments/
│   │   ├── environment.ts             # Dev: pocketbaseUrl = http://localhost:8080
│   │   └── environment.prod.ts        # Prod: update pocketbaseUrl before deploying
│   └── app/
│       ├── app.ts                     # Root component — loads todos, shows error on failure
│       ├── app.config.ts              # ApplicationConfig: provideRouter, provideBrowserGlobalErrorListeners
│       ├── app.routes.ts              # Route definitions: / (authGuard), /auth/login, /auth/register, /auth/confirm-reset
│       ├── app.css                    # Root component styles
│       ├── app.html                   # Root component template
│       ├── pocketbase.service.ts      # Singleton PocketBase client (reads from environment)
│       ├── auth/
│       │   ├── auth.service.ts        # currentUser signal, login/register/logout/password-reset
│       │   ├── auth.guard.ts          # authGuard (requires login) + guestGuard (redirects if authed)
│       │   ├── login/                 # LoginComponent
│       │   ├── register/              # RegisterComponent
│       │   └── confirm-reset/         # ConfirmResetComponent (handles email reset token)
│       ├── error/
│       │   └── backend-error.ts       # Full-page error screen when backend is unreachable
│       ├── label/
│       │   ├── label.ts               # Label interface: { id, name, colour, created, updated }
│       │   ├── label.service.ts       # LabelService — CRUD for labels collection
│       │   └── label.service.spec.ts  # Vitest spec for LabelService
│       └── todo/
│           ├── todo.ts                # Todo interface (extended) + ActiveView type
│           ├── todo.service.ts        # CRUD + realtime SSE subscription via PocketBase
│           ├── todo-list.ts           # TodoListComponent — two-panel dashboard layout
│           ├── todo-item.ts           # TodoItemComponent — task row with priority/date/label display
│           ├── sidebar.ts             # SidebarComponent — nav links + project labels
│           ├── task-modal.ts          # TaskModalComponent — rich task creation form
│           └── *.spec.ts              # Vitest specs colocated with implementation files
├── pocketbase/
│   ├── Dockerfile                     # Alpine + PocketBase 0.36.4 binary
│   ├── pb_migrations/
│   │   ├── 1_create_todos.js          # Creates 'todos' collection
│   │   ├── 2_add_user_auth_to_todos.js # Adds user ownership rules to 'todos'
│   │   ├── 3_configure_smtp.js        # Configures PocketBase SMTP settings
│   │   └── 4_seed_test_user.js        # Seeds a test user for development
│   └── pb_data/                       # SQLite data dir (gitignored), mounted as Docker volume
├── tests/
│   ├── global-setup.ts                # Playwright global setup — PocketBase health check
│   ├── helpers/
│   │   └── create-user.ts             # Unique test user factory (one user per test via PocketBase REST API)
│   ├── auth.spec.ts                   # E2E: login, logout, registration, guards, password reset
│   ├── todo.spec.ts                   # E2E: CRUD, real-time sync, user isolation
│   └── error.spec.ts                  # E2E: backend-unreachable (page.route interception)
├── specs/
│   ├── 001-pocketbase-todo/           # Feature specification artifacts
│   ├── 002-user-auth/                 # Feature specification artifacts
│   └── 003-add-e2e-tests/             # Feature specification artifacts
├── .specify/
│   ├── memory/constitution.md         # Project constitution (principles, ratified v1.0.0)
│   └── templates/                     # speckit templates for spec/plan/tasks generation
├── .claude/commands/                  # Custom Claude slash commands (speckit.*)
├── angular.json                       # Angular CLI configuration
├── tsconfig.json                      # Root TypeScript config (strict mode settings)
├── tsconfig.app.json                  # App TypeScript config
├── tsconfig.spec.json                 # Test TypeScript config (includes vitest/globals types)
├── .postcssrc.json                    # PostCSS config for Tailwind v4
├── docker-compose.yml                 # PocketBase service definition
└── package.json                       # Dependencies + Prettier config
```

## Architecture

This is an Angular 21 + PocketBase proof-of-concept todo application. PocketBase is fully integrated: the Angular frontend communicates with a PocketBase backend (running via Docker Compose) for all data persistence and real-time updates.

### Key Architectural Patterns

- **Standalone components only** — no NgModules. Every component uses `imports: [...]` directly in its `@Component` decorator.
- **Signals for state** — use Angular `signal()`, `computed()`, and `effect()` for reactive state. RxJS subjects are prohibited for new state; use RxJS only where Angular APIs require it (e.g., routing).
- **App bootstrap**: `src/main.ts` → `bootstrapApplication(App, appConfig)` where `appConfig` (`src/app/app.config.ts`) holds all root-level providers.
- **Routes**: defined in `src/app/app.routes.ts`. `/` → `TodoListComponent` (guarded by `authGuard`); `/auth/login`, `/auth/register`, `/auth/confirm-reset` guarded by `guestGuard`. All lazy-loaded via `loadComponent`.
- **Styling**: Tailwind CSS v4 imported globally in `src/styles.css` via `@import "tailwindcss"`. PostCSS handles the build via `.postcssrc.json`. No separate Tailwind config file — v4 is zero-config.
- **Testing**: Vitest (not Karma/Jest). Tests use Angular's `TestBed`. Spec files colocated with their implementation files.

### PocketBase Integration

- **Client**: `PocketBaseService` (`src/app/pocketbase.service.ts`) is an `@Injectable({ providedIn: 'root' })` service exposing a single `readonly client: PocketBase` instance configured from `environment.pocketbaseUrl`.
- **Data layer**: `TodoService` injects `PocketBaseService` and owns all CRUD operations (`load`, `create`, `toggleTodo`, `deleteTodo`) plus a real-time SSE subscription.
- **Realtime**: After `load()`, `TodoService.startRealtime()` subscribes to `pb.collection('todos').subscribe('*', callback)`. The SSE callback fires outside the Angular zone, but Angular Signals are zone-agnostic — mutations to signals in the callback update the UI correctly.
- **Error handling**: The root `App` component catches failures from `todoService.load()` and shows `BackendErrorComponent` (full-page error) if PocketBase is unreachable.
- **Environment files**: `src/environments/environment.ts` (dev, `localhost:8080`) is swapped for `environment.prod.ts` automatically by the Angular build during `npm run build`.

### PocketBase Data Model

`todos` collection (defined in `pocketbase/pb_migrations/1_create_todos.js`, applied automatically on container startup):

| Field       | Type     | Constraints              |
|-------------|----------|--------------------------|
| `id`        | string   | Auto-generated by PocketBase |
| `title`     | text     | Required, max 200 chars  |
| `completed` | bool     | Defaults to false        |
| `created`   | autodate | Set on create only       |
| `updated`   | autodate | Set on create and update |

`todos` collection rules require the requesting user to own the record (`@request.auth.id = user`). Only authenticated users can access their own todos.

`users` collection is the standard PocketBase auth collection — handles registration, login, and password reset.

### Todo Interface

```typescript
interface Todo {
  id: string;
  title: string;
  completed: boolean;
  description: string;
  due_date: string;                    // YYYY-MM-DD (date-only, stored as text)
  priority: '' | 'low' | 'medium' | 'high';
  label: string;                       // Label record id (or '' if none)
  created: string;   // ISO 8601
  updated: string;   // ISO 8601
}

type ActiveView = 'today' | 'upcoming' | 'all' | 'completed';

interface Label {
  id: string;
  name: string;
  colour: string;    // CSS hex colour e.g. '#3b82f6'
  created: string;
  updated: string;
}
```

## TypeScript Configuration

Strict mode is fully enabled. Never suppress or work around these settings:

- `strict: true` (includes `strictNullChecks`, `strictFunctionTypes`, etc.)
- `strictTemplates: true` — Angular template type checking
- `noImplicitOverride: true`
- `noImplicitReturns: true`
- `noPropertyAccessFromIndexSignature: true`
- `noFallthroughCasesInSwitch: true`

Type assertions (`as SomeType`) must be avoided unless demonstrably unavoidable.

## Prettier Configuration

Defined in `package.json`:

- `printWidth: 100`
- `singleQuote: true`
- HTML files use the Angular parser

## Testing Conventions

- **Framework**: Vitest with Angular's `TestBed`. Vitest globals (`describe`, `it`, `expect`, `vi`, `beforeEach`) are available without imports (configured in `tsconfig.spec.json` via `"types": ["vitest/globals"]`).
- **Colocation**: Spec files live alongside implementation files (e.g., `todo.service.spec.ts` next to `todo.service.ts`).
- **Service testing pattern**: Provide a mock `PocketBaseService` with a spy on `.client.collection()`:
  ```typescript
  TestBed.configureTestingModule({
    providers: [
      TodoService,
      { provide: PocketBaseService, useValue: { client: { collection: vi.fn().mockReturnValue(collectionApi) } } },
    ],
  });
  ```
- **Component testing pattern**: Import the standalone component in `TestBed.configureTestingModule({ imports: [MyComponent] })` and override services via `providers`.
- **Auth service testing pattern**: Mock `authStore.onChange` with a spy:
  ```typescript
  const onChangeSpy = vi.fn().mockReturnValue(() => {});
  { provide: PocketBaseService, useValue: { client: { authStore: { onChange: onChangeSpy, model: null } } } }
  ```
- **TDD is mandatory** (see Constitution below) — write the failing test first, then the minimum implementation.

## Project Constitution (v1.0.0)

The constitution in `.specify/memory/constitution.md` governs all development. Key rules:

1. **KISS** — Choose the simplest design. Prefer flat structures, built-in Angular primitives, inline logic.
2. **Clean Code** — Intention-revealing names, single-responsibility functions/classes, no `as` type assertions unless unavoidable.
3. **TDD (NON-NEGOTIABLE)** — Red-Green-Refactor. Write a failing test before any production code. `npm test` must pass before marking any task complete.
4. **Minimum Code (YAGNI)** — Only write code for current, explicit requirements. No speculative abstractions, dead branches, or unused code.
5. **Minimal Comments** — Code must be self-documenting. Comments only where the reasoning is non-obvious (algorithm quirks, framework workarounds). No docstrings, section headers, or code-restatement comments.

## Development Workflow

### Starting the full stack

```bash
# Terminal 1: Start PocketBase
docker compose up --build

# Terminal 2: Start Angular dev server
npm start
```

- PocketBase admin UI: `http://localhost:8080/_/` (create an admin account on first run)
- Angular app: `http://localhost:4200`

### Running tests

```bash
npm test                                              # All tests
ng test --include src/app/todo/todo.service.spec.ts   # Single file
```

### Feature development workflow (speckit)

Feature specs live in `specs/<feature-id>/`. The `.claude/commands/` directory contains `speckit.*` slash commands for managing the spec lifecycle:

- `/speckit.specify` — create or update a feature spec from natural language
- `/speckit.clarify` — ask targeted clarification questions and encode answers into the spec
- `/speckit.plan` — generate a design/implementation plan
- `/speckit.tasks` — generate an ordered task list from the plan
- `/speckit.implement` — execute tasks from `tasks.md`
- `/speckit.checklist` — generate a requirements checklist
- `/speckit.analyze` — cross-artifact consistency check

### PocketBase migrations

Database schema changes belong in `pocketbase/pb_migrations/`. Migrations are JS files using PocketBase's migration API and run automatically when the container starts. Always provide a down function (rollback) alongside the up function.

## Gotchas

- **Docker Compose v2 image names** use `<project>_<service>` (underscore), not `<project>-<service>`. E.g., `angular-pocketbase-poc_pocketbase`. Relevant when referencing compose-built images in Tilt, scripts, etc.
- **Docker Compose + `.env` in CI** — `docker-compose.yml` uses `env_file: - .env`; CI must run `touch .env` before `docker compose up` since `.env` is gitignored.
- **Angular templates are inline** — No `.html` files under `src/app/` subdirs; all component templates live inside `@Component({ template: \`...\` })` in their `.ts` file.
- **`npm test` wraps `ng test`** — Does not accept Vitest flags like `--run`. Use `npm test` only; it exits automatically after one run.
- **PocketBase health endpoint** — `GET http://localhost:8080/api/health` → `{"code":200,"message":"API is healthy."}`. Used in `tests/global-setup.ts` and CI health check.

## Active Technologies
- TypeScript 5.9 (Angular); JavaScript (PocketBase JSVM, ES2020 subset) + PocketBase 0.36.4, `rustfs/rustfs:latest`, `minio/mc` (init container), Docker Compose v2, Til (004-pocketbase-backups)
- N/A (infrastructure config — no new application data models) (004-pocketbase-backups)
- TypeScript 5.9 (Angular 21) + Angular 21, PocketBase JS SDK ^0.26.8, Tailwind CSS v4, Vitest ^4.0.8, Playwright ^1.58.2 (005-stitch-todo-redesign)
- PocketBase 0.36.4 (SQLite) — extended with migration 5 (new `labels` collection + 4 new fields on `todos`) (005-stitch-todo-redesign)

| Technology | Version | Role |
|---|---|---|
| Angular | 21.1 | Frontend framework |
| TypeScript | 5.9 | Language |
| PocketBase (JS SDK) | ^0.26.8 | Backend client library |
| PocketBase (server) | 0.36.4 | Backend: SQLite DB + REST + SSE |
| Tailwind CSS | v4 | Utility-first styling |
| Vitest | ^4.0.8 | Unit test runner |
| Playwright | ^1.58.2 | E2E test runner (Chromium) |
| Docker Compose | — | PocketBase + Mailpit container orchestration |
| GitHub Actions | — | CI pipeline (E2E + unit tests) |

## Recent Changes

- **005-stitch-todo-redesign**: Redesigned the todo app using Google Stitch MCP-generated UI. Replaced single-column todo list with a two-panel dashboard (sidebar + main panel). New features: sidebar view navigation (Today/Upcoming/All Tasks/Completed), task creation modal with title/description/due date/priority/label fields, inline "Add a new task" row, real-time search, priority badges, due date display, overdue indicators, and project label tags. New data model: `labels` PocketBase collection (migration 5) + 4 new `todos` fields (`description`, `due_date`, `priority`, `label`). New components: `SidebarComponent`, `TaskModalComponent`. Extended: `TodoService.create()` now takes `CreateFields` object, `TodoItemComponent` accepts optional `label` input, `LabelService` handles labels CRUD. Global styles updated with Material Symbols Outlined, Inter font, and Tailwind v4 `@theme` tokens.
- **004-pocketbase-backups**: Added S3-compatible backup support for PocketBase driven entirely by environment variables. A `pb_hooks/configure-backups.pb.js` hook overwrites backup settings on every startup (env vars always win). Added RustFS as a local S3-compatible backup target (`rustfs/rustfs:latest`) with a `minio/mc` init container for bucket creation. Both Docker Compose and Tiltfile updated with the new services. Backup E2E tests in `tests/backup.spec.ts`. See `specs/004-pocketbase-backups/contracts/env-vars.md` for the full env var contract.
- **003-add-e2e-tests**: Added Playwright E2E test suite covering auth flows, todo CRUD, real-time sync, user isolation, and backend-unreachable error state. Updated GitHub Actions pipeline to start PocketBase + Mailpit via Docker Compose before running tests. Config: Chromium-only, parallel workers, screenshot-on-failure.
- **002-user-auth**: Added full authentication flow — `AuthService` (signals-based session), `authGuard`/`guestGuard`, `LoginComponent`, `RegisterComponent`, `ConfirmResetComponent`, user-scoped todos, and 3 new PocketBase migrations.
- **001-pocketbase-todo**: Implemented full todo CRUD + real-time updates via PocketBase SSE. Added `PocketBaseService`, `TodoService`, `TodoListComponent`, `TodoItemComponent`, `BackendErrorComponent`, environment files, Docker Compose setup, and PocketBase migration.
