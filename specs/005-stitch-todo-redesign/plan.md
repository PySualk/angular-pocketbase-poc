# Implementation Plan: Todo App Redesign (Stitch Design)

**Branch**: `005-stitch-todo-redesign` | **Date**: 2026-02-24 | **Spec**: [spec.md](spec.md)
**Input**: Feature specification from `specs/005-stitch-todo-redesign/spec.md`

---

## Summary

Replace the current minimal todo UI with the Google Stitch-generated two-panel dashboard design. The new interface adds sidebar navigation (Today / Upcoming / All Tasks / Completed views), priority levels, due dates (date-only), project labels (separate PocketBase collection), a task creation modal, and inline quick-add. The Stitch HTML/CSS is used as the direct Angular template base. Real-time SSE sync, PocketBase authentication, and all existing tests are preserved.

---

## Technical Context

**Language/Version**: TypeScript 5.9 (Angular 21)
**Primary Dependencies**: Angular 21, PocketBase JS SDK ^0.26.8, Tailwind CSS v4, Vitest ^4.0.8, Playwright ^1.58.2
**Storage**: PocketBase 0.36.4 (SQLite) — extended with migration 5 (new `labels` collection + 4 new fields on `todos`)
**Testing**: Vitest with Angular TestBed (unit); Playwright (E2E)
**Target Platform**: Web (Chromium-primary, desktop layout)
**Performance Goals**: View switch < 200 ms for 500 tasks; search < 100 ms per keystroke
**Constraints**: Strict TypeScript; no NgModules; signals only (no RxJS subjects); TDD mandatory
**Scale/Scope**: Single user, up to 500 tasks, up to ~20 labels

---

## Constitution Check

*GATE: Must pass before implementation begins.*

| Principle | Status | Notes |
|-----------|--------|-------|
| **KISS** | PASS | Client-side filtering avoids new API calls; native date input avoids a custom calendar; labels loaded separately avoids expand complexity |
| **Clean Code** | PASS | New interfaces are intention-revealing (`ActiveView`, `Label`); each component/service has a single responsibility |
| **TDD** | PASS | Every file listed in the plan has a `.spec.ts` pair; tests written before implementation |
| **Minimum Code** | PASS | No speculative abstractions; `SidebarComponent` extracted for testability and readability (justified); no dead branches |
| **Minimal Comments** | PASS | `YYYY-MM-DD` format choice documented in migration (non-obvious framework workaround) — all other code self-documenting |
| **Signals only** | PASS | All new state uses `signal()`, `computed()`, `input()`, `output()` |
| **Standalone components** | PASS | All new components use `imports: [...]` in `@Component` |
| **No type assertions** | PASS | No `as` casts planned |

---

## Project Structure

### Documentation (this feature)

```text
specs/005-stitch-todo-redesign/
├── plan.md                         # This file
├── spec.md                         # Feature specification
├── research.md                     # Phase 0 findings
├── data-model.md                   # Interfaces + PocketBase schema
├── quickstart.md                   # Developer setup guide
├── stitch-html/
│   ├── dashboard.html              # Stitch design: main dashboard
│   └── task-creation-modal.html    # Stitch design: creation modal
├── contracts/
│   ├── labels-collection.md        # labels PocketBase collection schema
│   └── todos-v2-migration.md       # todos extended fields + migration snippet
└── checklists/
    └── requirements.md             # Spec quality checklist (all pass)
```

### Source Code (changes from this feature)

```text
src/
├── styles.css                          # Extended: @theme tokens, Material Symbols, Inter font
└── app/
    ├── label/
    │   ├── label.ts                    # NEW: Label interface
    │   ├── label.service.ts            # NEW: LabelService — load, create
    │   └── label.service.spec.ts       # NEW: unit tests (TDD)
    └── todo/
        ├── todo.ts                     # EXTEND: description, due_date, priority, label; add ActiveView type
        ├── todo.service.ts             # EXTEND: create() with new fields; load() up to 500
        ├── todo.service.spec.ts        # UPDATE: cover new fields in create(), load() page size
        ├── sidebar.ts                  # NEW: SidebarComponent (nav + project list)
        ├── sidebar.spec.ts             # NEW: unit tests (TDD)
        ├── task-modal.ts               # NEW: TaskModalComponent (creation form)
        ├── task-modal.spec.ts          # NEW: unit tests (TDD)
        ├── todo-list.ts                # REFACTOR: two-panel layout; owns activeView, searchQuery, modal, inline-add signals
        ├── todo-list.spec.ts           # UPDATE: cover views, search, modal open/close, inline add
        ├── todo-item.ts                # EXTEND: priority badge, due date display, label tag
        └── todo-item.spec.ts           # UPDATE: cover new rendered fields

pocketbase/
└── pb_migrations/
    └── 5_add_labels_and_todo_fields.js  # NEW: creates labels collection + extends todos
```

---

## Complexity Tracking

No constitution violations to justify.

---

## Component Design

### `SidebarComponent` (`sidebar.ts`)

```
Inputs:  activeView: InputSignal<ActiveView>
         labels:     InputSignal<Label[]>
Outputs: viewChange: OutputEmitterRef<ActiveView>
Template: Stitch sidebar HTML — aside element with nav links + Projects section
```

- Renders four nav links (Today, Upcoming, All Tasks, Completed)
- Applies `active-nav` CSS class to the active view's link using `[class.active-nav]`
- Renders each label in labels input as a coloured-dot row in the Projects section
- Emits `viewChange` when a nav link is clicked

### `TaskModalComponent` (`task-modal.ts`)

```
Inputs:  labels: InputSignal<Label[]>
Outputs: created: OutputEmitterRef<TaskCreateFields>
         cancelled: OutputEmitterRef<void>
Internal signals: title, description, dueDate, priority, labelId, validationError
Template: Stitch modal HTML
```

- Validates: title required
- On submit: emits `created` with field values; parent `TodoListComponent` calls `todoService.create()`
- Native `<input type="date">` replaces Stitch's custom calendar grid
- Assignee field omitted (out of scope)
- Priority segmented control matches Stitch design

### `TodoListComponent` (refactored)

Becomes the two-panel shell. Owns all view state.

```
Signals:
  activeView:      WritableSignal<ActiveView>   = signal('today')
  searchQuery:     WritableSignal<string>       = signal('')
  modalOpen:       WritableSignal<boolean>      = signal(false)
  inlineAddActive: WritableSignal<boolean>      = signal(false)
  inlineAddTitle:  WritableSignal<string>       = signal('')

Computed:
  filteredTasks:   Signal<Todo[]>  — filters todoService.todos by activeView + searchQuery
  groupedUpcoming: Signal<UpcomingGroup[]>  — used only when activeView === 'upcoming'

Template: Stitch dashboard HTML wired with Angular bindings
```

On init: calls `todoService.load()` and `labelService.load()` in parallel.

### `TodoItemComponent` (extended)

- New inputs: `label: InputSignal<Label | null>` (looked up from LabelService by the parent)
- Renders priority badge with correct colour class
- Renders due date (formatted as "MMM D" e.g., "Oct 25")
- Renders overdue indicator (due_date < today AND !completed)
- Renders label coloured dot + name

### `LabelService` (`label.service.ts`)

```
_labels: WritableSignal<Label[]>
labels:  Signal<Label[]>  (asReadonly)

load():            fetch from PocketBase; populate _labels signal
create(name, colour): create in PocketBase; append to _labels signal
labelById(id):     lookup helper  → Label | undefined
```

---

## Implementation Order (TDD sequence)

Each step: write failing test → implement → green → refactor.

### Step 1 — PocketBase migration
- `pocketbase/pb_migrations/5_add_labels_and_todo_fields.js`
- Creates `labels` collection + adds 4 fields to `todos`
- Verify with `docker compose down -v && docker compose up --build`

### Step 2 — Global styles
- `src/styles.css` — add `@theme` tokens, Material Symbols `@import`, Inter font `@import`

### Step 3 — Label interface + LabelService (TDD)
1. Write `label.service.spec.ts` (load, create, labelById)
2. Write `label.ts` (interface)
3. Write `label.service.ts` (make tests pass)

### Step 4 — Extend Todo interface + TodoService (TDD)
1. Update `todo.service.spec.ts` to cover new `create()` fields + 500-record load
2. Update `todo.ts` (add fields + `ActiveView` type)
3. Update `todo.service.ts` (make tests pass)

### Step 5 — SidebarComponent (TDD)
1. Write `sidebar.spec.ts` (active class, link clicks, label rendering)
2. Write `sidebar.ts` (make tests pass using Stitch sidebar HTML)

### Step 6 — TodoItemComponent (TDD)
1. Update `todo-item.spec.ts` (priority badge, due date, label tag, overdue)
2. Update `todo-item.ts` (make tests pass)

### Step 7 — TaskModalComponent (TDD)
1. Write `task-modal.spec.ts` (validation, submit emits fields, cancel emits)
2. Write `task-modal.ts` (make tests pass using Stitch modal HTML)

### Step 8 — TodoListComponent refactor (TDD)
1. Update `todo-list.spec.ts` (view switching, search, modal open/close, inline add, label load on init)
2. Refactor `todo-list.ts` (two-panel layout, make tests pass)

### Step 9 — E2E tests
- Update/add Playwright tests in `tests/todo.spec.ts`:
  - View switching (Today/Upcoming/All/Completed)
  - Task creation with priority + due date (modal)
  - Inline quick-add
  - Search filtering
  - Label creation + assignment

### Step 10 — Visual QA
- Open `specs/005-stitch-todo-redesign/stitch-html/dashboard.html` in browser
- Compare side-by-side with `http://localhost:4200`
- Adjust Tailwind classes as needed (not TDD — visual tuning)

---

## Key Decisions (from research.md)

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Filtering | Client-side computed signals | No round-trips; instant view switching |
| Date storage | Text (YYYY-MM-DD) | Avoids timezone bugs with PocketBase date type |
| Calendar picker | Native `<input type="date">` | KISS; no new dependency |
| Label storage | Separate PocketBase collection | Sidebar listing, consistent colour, SSE-safe |
| Label expand | Load separately (LabelService) | SSE events lack expand data |
| Icons | Material Symbols via CSS @import | No npm package needed |
| Tailwind tokens | `@theme` in styles.css | Tailwind v4 zero-config approach |
| Sidebar | Extracted as SidebarComponent | Own data source (LabelService) + testability |
| Inline add | Title-only text input (no modal) | Matches Stitch design; KISS |
