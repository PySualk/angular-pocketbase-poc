# Tasks: Todo App Redesign (Stitch Design)

**Input**: Design documents from `specs/005-stitch-todo-redesign/`
**Prerequisites**: plan.md ✅ spec.md ✅ research.md ✅ data-model.md ✅ contracts/ ✅

**Tests**: Included — TDD is non-negotiable per the project constitution. Write each failing test (`spec.ts`) before the corresponding implementation.

**Organization**: Tasks grouped by user story. Each phase is an independently deployable and testable increment.

## Format: `[ID] [P?] [Story?] Description — file path`

- **[P]**: Can run in parallel (different files, no shared dependencies)
- **[Story]**: User story this task belongs to (US1–US4)
- Exact file paths in every description

---

## Phase 1: Setup (Global Infrastructure)

**Purpose**: Add new global assets required by the Stitch design system. No user-facing behaviour yet.

- [x] T001 Extend `src/styles.css` — add `@import` for Material Symbols Outlined and Inter fonts via Google Fonts CDN; add Tailwind v4 `@theme` block with `--color-primary: #137fec`, `--color-background-light: #f6f7f8`, `--color-background-dark: #101922`, and `--font-display: 'Inter', sans-serif`

**Checkpoint**: Run `npm start` and confirm no build errors; Material Symbols icon names (`wb_sunny`, `check_circle`) render as icons in the browser devtools when inspected.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Database schema, TypeScript contracts, and the two services that all user stories depend on. No user story can start until this phase is complete.

**⚠️ CRITICAL**: Complete before any user story work.

- [x] T002 Create PocketBase migration `pocketbase/pb_migrations/5_add_labels_and_todo_fields.js` — `up()` creates the `labels` collection (fields: `name` text max 50 required, `colour` text required, `owner` relation→users required, owner-scoped access rules) and adds four fields to `todos` (`description` text optional max 2000, `due_date` text optional, `priority` select optional values `['low','medium','high']`, `label` relation→labels optional). `down()` removes all four todo fields and deletes the labels collection. Reference `contracts/labels-collection.md` and `contracts/todos-v2-migration.md` for exact schema.
- [x] T003 [P] Create `src/app/label/label.ts` — export `interface Label { id: string; name: string; colour: string; created: string; updated: string; }`
- [x] T004 [P] Extend `src/app/todo/todo.ts` — add fields `description: string`, `due_date: string`, `priority: '' | 'low' | 'medium' | 'high'`, `label: string` to the `Todo` interface; export `type ActiveView = 'today' | 'upcoming' | 'all' | 'completed'`
- [x] T005 [P] Write failing unit tests in `src/app/label/label.service.spec.ts` — cover: (a) `labels` signal starts as `[]`, (b) `load()` calls `pb.collection('labels').getList` and populates the signal, (c) `load()` throws `BackendError` if unreachable, (d) `create(name, colour)` calls `pb.collection('labels').create` with `{ name, colour, owner: currentUserId }` and appends the new label to the signal, (e) `labelById(id)` returns the matching `Label` or `undefined`. Mock `PocketBaseService` using `vi.fn()` per existing service test patterns.
- [x] T006 [P] Write failing unit tests in `src/app/todo/todo.service.spec.ts` — add/update tests to cover: (a) `load()` fetches up to 500 records (assert `getList(1, 500, ...)` call), (b) `create({ title, description, due_date, priority, label })` passes all fields to `pb.collection('todos').create` with correct defaults (`''` for unset optional fields), (c) existing toggle/delete/realtime tests still pass unchanged.
- [x] T007 Implement `src/app/label/label.service.ts` — `@Injectable({ providedIn: 'root' })` service; `_labels: WritableSignal<Label[]> = signal([])`, `readonly labels = this._labels.asReadonly()`; `async load()` fetches all user labels via `pb.collection('labels').getList(1, 200, {})` and sets the signal; `async create(name: string, colour: string)` creates via PocketBase and appends to signal; `labelById(id: string)` returns `this.labels().find(l => l.id === id)`. Make T005 pass.
- [x] T008 Extend `src/app/todo/todo.service.ts` — change `getList(1, 200, ...)` to `getList(1, 500, ...)`; update `create()` to accept and pass `description`, `due_date`, `priority`, `label` (all defaulting to `''`); ensure SSE create/update events map the new fields onto the signal. Make T006 pass.

**Checkpoint**: Run `docker compose down -v && docker compose up --build` and verify migration 5 creates the `labels` collection and four new `todos` fields in the PocketBase admin at `http://localhost:8080/_/`. Run `npm test` — all tests must pass.

---

## Phase 3: User Story 1 — Dashboard Navigation (Priority: P1) 🎯 MVP

**Goal**: Replace the existing single-column todo UI with the Stitch two-panel dashboard. Left sidebar shows Today/Upcoming/All Tasks/Completed views plus the user's project labels. Clicking a view filters the main task list instantly.

**Independent Test**: With the app running and some tasks seeded (at least one due today, one due in 3 days, one completed), click each of the four sidebar links and confirm only the correct tasks appear. No modal, no inline add, no search required.

### Tests for User Story 1 ⚠️ Write first — must FAIL before implementation

- [x] T009 [US1] Write failing unit tests in `src/app/todo/sidebar.spec.ts` — cover: (a) the four nav links render with correct text (Today, Upcoming, All Tasks, Completed), (b) clicking a link emits `viewChange` with the correct `ActiveView` value, (c) the active view's link element has the `active-nav` CSS class, (d) a label array input of `[{name:'Work', colour:'#3b82f6',...}]` renders a coloured dot and "Work" text in the Projects section.
- [x] T010 [US1] Write failing unit tests in `src/app/todo/todo-list.spec.ts` — add tests covering: (a) `ngOnInit` calls both `todoService.load()` and `labelService.load()` in parallel, (b) sidebar `viewChange` output updates the `activeView` signal, (c) `filteredTasks` computed returns only today's tasks when `activeView` is `'today'` (due_date equals today's YYYY-MM-DD string), (d) `filteredTasks` returns upcoming (future due_date, not completed) when `activeView` is `'upcoming'`, (e) `filteredTasks` returns all when `activeView` is `'all'`, (f) `filteredTasks` returns only completed when `activeView` is `'completed'`, (g) `groupedUpcoming` groups tasks by due_date ascending.

### Implementation for User Story 1

- [x] T011 [US1] Create `src/app/todo/sidebar.ts` — standalone `SidebarComponent`; inputs: `activeView = input.required<ActiveView>()`, `labels = input<Label[]>([])`, output: `viewChange = output<ActiveView>()`; use the Stitch sidebar markup from `specs/005-stitch-todo-redesign/stitch-html/dashboard.html` (the `<aside>` element) as the component template; bind `[class.active-nav]` using `activeView()` comparison; render labels with `@for (label of labels(); track label.id)`; emit `viewChange` on each nav link click. Make T009 pass.
- [x] T012 [US1] Refactor `src/app/todo/todo-list.ts` — replace the existing single-column template with the Stitch two-panel layout (`<div class="flex h-screen overflow-hidden">`); add `SidebarComponent` to `imports`; add `LabelService` injection; add signals: `activeView = signal<ActiveView>('today')`, `filteredTasks = computed(...)` (filter `todoService.todos()` by active view using today's date for `'today'` and `'upcoming'`), `groupedUpcoming = computed(...)` (group upcoming tasks by `due_date` ascending with "Tomorrow" label for tomorrow's date); wire sidebar `[activeView]` and `(viewChange)` inputs/outputs; call `labelService.load()` alongside `todoService.load()` in `ngOnInit`; preserve existing `BackendErrorComponent` error handling. Make T010 pass.
- [x] T013 [US1] Write E2E tests in `tests/todo.spec.ts` — add a `describe('dashboard navigation')` block: (a) seed one task with `due_date = today`, one with `due_date = tomorrow`, one completed; (b) assert "Today" view shows only today's task; (c) assert "Upcoming" view shows only tomorrow's task; (d) assert "All Tasks" shows all three; (e) assert "Completed" shows only the completed task; (f) assert active sidebar link has `active-nav` class.

**Checkpoint**: Run `npm test` (all pass) then `npm start` and manually verify two-panel layout with working view switching. E2E: `npx playwright test tests/todo.spec.ts`.

---

## Phase 4: User Story 2 — Rich Task Creation (Priority: P2)

**Goal**: Task creation modal with title, description, due date (native date input), priority (segmented control), and project label (creates new label inline if typed name doesn't exist). The "+ New Task" button opens the modal; submitting creates the task.

**Independent Test**: Click "+ New Task", fill in a title + priority "High" + due date of tomorrow + type new label name "Work", click "Create Task". Verify the task appears in the "Upcoming" view with a HIGH priority badge and "Work" label tag.

### Tests for User Story 2 ⚠️ Write first — must FAIL before implementation

- [x] T014 [P] [US2] Write failing unit tests in `src/app/todo/task-modal.spec.ts` — cover: (a) modal renders "Create New Task" heading, a title input, description textarea, date input (`type="date"`), priority segmented control with Low/Medium/High buttons, and a project label combobox; (b) submitting with empty title shows a validation error and does not emit `created`; (c) submitting with a valid title emits `created` with `{ title, description, due_date, priority, labelId }` where `labelId` is the id of the matched label or the id of a newly created label; (d) clicking Cancel emits `cancelled`; (e) pressing Escape emits `cancelled`; (f) selecting "Medium" priority button applies active styling; (g) when the label input matches an existing label name the existing label's id is used (not a new one created).
- [x] T015 [P] [US2] Write failing tests in `src/app/todo/todo-list.spec.ts` for modal integration — cover: (a) `modalOpen` signal starts as `false`; (b) clicking the "+ New Task" button sets `modalOpen` to `true`; (c) `TaskModalComponent.cancelled` output sets `modalOpen` to `false`; (d) `TaskModalComponent.created` output calls `todoService.create()` with the emitted fields and sets `modalOpen` to `false`; (e) if `created` fields include a new label name, `labelService.create()` is called first and the returned id is passed to `todoService.create()`.

### Implementation for User Story 2

- [x] T016 [US2] Create `src/app/todo/task-modal.ts` — standalone `TaskModalComponent`; input: `labels = input<Label[]>([])`, outputs: `created = output<TaskCreateFields>()`, `cancelled = output<void>()`; define `interface TaskCreateFields { title: string; description: string; due_date: string; priority: '' | 'low' | 'medium' | 'high'; labelId: string; isNewLabel: boolean; newLabelName: string; }`; internal signals: `title = signal('')`, `description = signal('')`, `dueDate = signal('')`, `priority = signal<'' | 'low' | 'medium' | 'high'>('')`, `labelQuery = signal('')`, `validationError = signal('')`; use Stitch modal HTML from `specs/005-stitch-todo-redesign/stitch-html/task-creation-modal.html` as template base; replace the Stitch custom calendar grid with `<input type="date">`; remove the Assignee field; emit `created` on submit (after validation); emit `cancelled` on Cancel click and `(keydown.escape)` on host. Make T014 pass.
- [x] T017 [US2] Update `src/app/todo/todo-list.ts` — add `TaskModalComponent` to `imports`; add signal `modalOpen = signal(false)`; add `openModal()` method; handle `TaskModalComponent`'s `created` output: if `isNewLabel` call `labelService.create(newLabelName, nextPaletteColour())` first to get the `labelId`, then call `todoService.create({ title, description, due_date, priority, label: labelId })`; add `nextPaletteColour()` helper that cycles through the 6-colour palette from `contracts/labels-collection.md`; add `@if (modalOpen())` block wrapping `<app-task-modal>` in the template. Make T015 pass.
- [x] T018 [US2] Write E2E tests in `tests/todo.spec.ts` — add `describe('task creation modal')` block: (a) open modal via "+ New Task" button; (b) submit with empty title → validation error visible; (c) fill title + select "High" priority + set due date to tomorrow → submit → task appears in Upcoming view with HIGH badge; (d) type new label name "Work" → submit → "Work" label tag appears on task and in sidebar Projects section; (e) pressing Escape closes modal without creating a task.

**Checkpoint**: Run `npm test` (all pass). Manually open modal, create a task with all fields, verify it appears in the correct view with priority badge and label tag.

---

## Phase 5: User Story 3 — Task List Interaction (Priority: P3)

**Goal**: Task rows display priority badge, due date, and label tag. Checkbox toggles completion (moving task between views). Inline "+ Add a new task" creates a title-only task. Real-time sync across browser tabs preserved.

**Independent Test**: With two browser tabs open: (a) in tab 1, use the inline add row to create "Buy coffee" — appears in All Tasks in both tabs within 2 seconds; (b) check "Buy coffee"'s checkbox — moves to Completed in both tabs; (c) delete a task — gone from both tabs.

### Tests for User Story 3 ⚠️ Write first — must FAIL before implementation

- [x] T019 [P] [US3] Write failing unit tests in `src/app/todo/todo-item.spec.ts` — add cases covering: (a) a todo with `priority: 'high'` renders a badge with text "HIGH" and class `bg-red-100 text-red-600`; (b) `priority: 'medium'` renders badge class `bg-orange-100 text-orange-600`; (c) `priority: 'low'` renders badge class `bg-blue-100 text-blue-600`; (d) `priority: ''` renders no badge element; (e) a todo with `due_date: '2026-03-01'` and today being `2026-02-24` renders the formatted date (e.g., "Mar 1"); (f) a todo where `due_date < today` and `!completed` renders an overdue indicator element; (g) `TodoItemComponent` accepts an optional `label = input<Label | null>(null)` and renders a coloured dot + label name when non-null.
- [x] T020 [P] [US3] Write failing unit tests in `src/app/todo/todo-list.spec.ts` for inline add — cover: (a) `inlineAddActive` signal starts as `false`; (b) clicking the "+ Add a new task" button sets `inlineAddActive` to `true` and the inline text input is visible; (c) typing a title and pressing Enter calls `todoService.create({ title })` and resets `inlineAddActive` to `false`; (d) pressing Escape resets `inlineAddActive` to `false` without calling create; (e) submitting with an empty/whitespace title does nothing.

### Implementation for User Story 3

- [x] T021 [US3] Extend `src/app/todo/todo-item.ts` — add `label = input<Label | null>(null)` input signal; update template to render: priority badge (`@if (todo().priority)` with colour class map `{ high: 'bg-red-100 text-red-600', medium: 'bg-orange-100 text-orange-600', low: 'bg-blue-100 text-blue-600' }`); due date display (`@if (todo().due_date)` formatted as "MMM D" using `Intl.DateTimeFormat`); overdue indicator (`@if (isOverdue())` where `isOverdue = computed(() => !!todo().due_date && todo().due_date < todayString && !todo().completed)`); label tag (`@if (label())` with `[style.color]="label()!.colour"`). Use Stitch task item markup from `dashboard.html` as the template base. Make T019 pass.
- [x] T022 [US3] Update `src/app/todo/todo-list.ts` — add `inlineAddActive = signal(false)` and `inlineAddTitle = signal('')`; replace the Stitch dashed-border inline-add button with `@if/else`: when `inlineAddActive()` is false show the dashed button (clicking sets `inlineAddActive` to true); when true show a text input bound to `inlineAddTitle`; wire `(keydown.enter)` to call `todoService.create({ title: inlineAddTitle().trim() })` then reset both signals; wire `(keydown.escape)` to reset both signals without creating; pass `labelService.labelById(todo.label)` to each `<app-todo-item [label]="...">`. Make T020 pass.
- [x] T023 [US3] Write E2E tests in `tests/todo.spec.ts` — add `describe('task list interaction')` block: (a) use inline add to create "Quick task" → appears in All Tasks; (b) check "Quick task" checkbox → moves to Completed view; (c) uncheck in Completed → returns to All Tasks; (d) delete a task → disappears from all views; (e) open two pages (tabs) pointing to the same app URL; create a task in page 1; assert it appears in page 2 within 2 seconds; (f) priority badge colour correct for high/medium/low.

**Checkpoint**: Run `npm test` (all pass). Test inline add, checkbox toggle, and delete in the browser. Verify real-time sync with two tabs open.

---

## Phase 6: User Story 4 — Search (Priority: P4)

**Goal**: Typing in the header search bar filters the current view's task list in real time (case-insensitive title match). Clearing the input restores the full view. Empty state message shown when no results.

**Independent Test**: With 3 tasks in "All Tasks", type "buy" in the search bar — only tasks whose titles contain "buy" (case-insensitive) appear. Clear the input — all 3 tasks return.

### Tests for User Story 4 ⚠️ Write first — must FAIL before implementation

- [x] T024 [US4] Write failing unit tests in `src/app/todo/todo-list.spec.ts` for search — cover: (a) `searchQuery` signal starts as `''`; (b) when `searchQuery` is `'buy'` and `activeView` is `'all'`, `filteredTasks` contains only todos whose `title.toLowerCase()` includes `'buy'`; (c) search is case-insensitive ("BUY" matches "buy coffee"); (d) when `searchQuery` is `''`, `filteredTasks` is the full view result; (e) when `searchQuery` produces 0 matches, `filteredTasks` is empty; (f) search applies on top of the active view filter (searching in "Today" only matches today's tasks, not all tasks).

### Implementation for User Story 4

- [x] T025 [US4] Update `src/app/todo/todo-list.ts` — add `searchQuery = signal('')`; update `filteredTasks = computed(...)` to add a second filter stage: after view filtering, apply `title.toLowerCase().includes(searchQuery().toLowerCase())` when `searchQuery()` is non-empty; bind the Stitch header search input with `[value]="searchQuery()"` and `(input)="searchQuery.set($event.target.value)"`. Make T024 pass.
- [x] T026 [US4] Write E2E tests in `tests/todo.spec.ts` — add `describe('search')` block: (a) seed tasks "Buy coffee", "Write report", "Buy groceries"; (b) type "buy" → only the two "Buy..." tasks visible; (c) search is case-insensitive ("BUY" → same result); (d) clear input → all 3 tasks visible; (e) search in "Today" view → only today's matching tasks shown, not all tasks; (f) no-match search → empty-state message visible.

**Checkpoint**: Run `npm test` (all pass). Manually test search across each view.

---

## Phase 7: Polish & Cross-Cutting Concerns

**Purpose**: Visual fidelity check, regression confirmation, and any cleanup.

- [x] T027 Visual QA — open `specs/005-stitch-todo-redesign/stitch-html/dashboard.html` and `task-creation-modal.html` in a browser window alongside `http://localhost:4200`; compare layout, spacing, typography, colour, and icon usage side-by-side; adjust Tailwind utility classes in `todo-list.ts`, `sidebar.ts`, `task-modal.ts`, and `todo-item.ts` as needed to match the Stitch design per SC-006. No new logic — CSS/class adjustments only.
- [x] T028 [P] Run `npm test` — confirm 0 failures across all spec files including newly added ones.
- [x] T029 [P] Run `npx playwright test` — confirm 0 failures across all E2E specs including auth.spec.ts, todo.spec.ts, error.spec.ts.

---

## Dependencies & Execution Order

### Phase Dependencies

- **Phase 1 (Setup)**: No dependencies — start immediately.
- **Phase 2 (Foundational)**: Depends on Phase 1 — **BLOCKS all user stories**.
- **Phase 3 (US1)**: Depends on Phase 2 completion.
- **Phase 4 (US2)**: Depends on Phase 2; integrates with Phase 3 output (`todo-list.ts`).
- **Phase 5 (US3)**: Depends on Phase 2; integrates with Phase 4 (`todo-list.ts`, `todo-item.ts`).
- **Phase 6 (US4)**: Depends on Phase 3 (`filteredTasks` computed in todo-list.ts).
- **Phase 7 (Polish)**: Depends on all phases complete.

### User Story Dependencies

- **US1 (P1)**: Can start after Phase 2 — no dependency on other user stories.
- **US2 (P2)**: Can start after Phase 2 — integrates into `todo-list.ts` alongside US1 output.
- **US3 (P3)**: Can start after Phase 2 — extends `todo-item.ts` (independent from US2).
- **US4 (P4)**: Depends on US1 `filteredTasks` computed signal existing in `todo-list.ts`.

### Within Each Phase (TDD Order)

1. Write failing spec tests (`.spec.ts`) — confirm they fail with `npm test`
2. Implement (`*.ts`) to make tests pass
3. Run `npm test` — must be green before moving to next task
4. E2E tests — written after unit tests pass, before checkpoint

### Parallel Opportunities

- **Phase 2**: T003 ∥ T004 (interfaces); T005 ∥ T006 (spec files); T007 ∥ T008 (services after specs)
- **Phase 4 + Phase 5**: T014 ∥ T019 (different spec files); T015 ∥ T020 (if implemented by separate developers)
- **Phase 7**: T028 ∥ T029 (independent test suites)

---

## Parallel Example: Phase 2 (Foundational)

```bash
# Step 1 — in parallel (different files):
Task: "T003 — Create src/app/label/label.ts"
Task: "T004 — Extend src/app/todo/todo.ts"

# Step 2 — in parallel (once interfaces exist):
Task: "T005 — Write src/app/label/label.service.spec.ts"
Task: "T006 — Write src/app/todo/todo.service.spec.ts updates"

# Step 3 — in parallel (once specs are red):
Task: "T007 — Implement src/app/label/label.service.ts"
Task: "T008 — Extend src/app/todo/todo.service.ts"
```

---

## Implementation Strategy

### MVP (User Story 1 only — Phases 1–3)

1. Complete Phase 1: Global styles
2. Complete Phase 2: Migration + Label/Todo interfaces + LabelService + TodoService extensions
3. Complete Phase 3: SidebarComponent + TodoListComponent two-panel refactor + view filtering
4. **STOP and VALIDATE**: run `npm test` + `npx playwright test` + manual view switching
5. Demo the new two-panel layout with working navigation

### Incremental Delivery

| After Phase | What Works |
|-------------|-----------|
| Phase 3 | Two-panel layout, sidebar navigation, view filtering |
| Phase 4 | + Task creation modal with rich metadata |
| Phase 5 | + Priority/label/date display, inline add, real-time sync |
| Phase 6 | + Search filtering |
| Phase 7 | + Visual fidelity matched to Stitch design |

---

## Notes

- `[P]` tasks operate on different files — safe to run concurrently.
- `[USn]` label maps each task to its user story for traceability.
- The constitution mandates `npm test` pass before marking any task complete.
- The Stitch HTML files in `specs/005-stitch-todo-redesign/stitch-html/` are the authoritative visual template — open them in a browser during implementation.
- The `active-nav` CSS class (`.active-nav { background-color: rgba(19,127,236,0.1); color: #137fec; }`) must be defined in `src/styles.css` or the component's `:host` styles.
- All new PocketBase fields added in T002 are optional — existing test user's todos from migration 4 remain valid with empty strings for new fields.
- Total: **29 tasks** across 7 phases.
