# Research: Todo App Redesign (Stitch Design)

**Feature**: `005-stitch-todo-redesign`
**Phase**: 0 — Research
**Date**: 2026-02-24

---

## 1. Client-Side Filtering vs Server-Side Filtering

**Decision**: Filter tasks client-side using Angular computed signals.

**Rationale**: The existing `TodoService` already loads all of the user's todos at startup (up to 200) and stores them in a signal. View switching (Today / Upcoming / All / Completed) is instant in-memory filtering — no round-trip to PocketBase, no loading states, no extra endpoints. This matches SC-002 ("200 ms for up to 500 tasks"). The spec's 500-task limit is well within what can be filtered synchronously.

**Alternatives considered**: PocketBase filter API (`filter: 'due_date = "2026-02-24"'`) — rejected because it requires an API call per view switch, introduces loading states, and makes real-time SSE updates harder to reconcile.

---

## 2. Date Storage Format

**Decision**: Store due dates as a plain `text` field in `YYYY-MM-DD` format.

**Rationale**: PocketBase's native `date` field type stores datetimes with timezone as RFC3339 strings (`2024-10-25 12:00:00.000Z`). Since the spec specifies date-only (no time component), using a text field avoids timezone conversion bugs when comparing "is this task due today?" across different browser locales. The `YYYY-MM-DD` string sorts lexicographically, making range comparisons straightforward.

**Alternatives considered**: PocketBase `date` field type — rejected because it forces a time component and timezone normalization that add complexity with no benefit for date-only comparison.

---

## 3. Priority Storage

**Decision**: Store priority as a PocketBase `select` field with values `["low", "medium", "high"]`, optional (empty string = no priority).

**Rationale**: A select field enforces valid values at the database level (PocketBase rejects invalid values). An empty string / unset field represents "no priority". Maps cleanly to the TypeScript union `'' | 'low' | 'medium' | 'high'`.

**Alternatives considered**: Number (1/2/3) — rejected because string enums are self-documenting; text field — rejected because no server-side validation.

---

## 4. Label Storage: Separate Collection

**Decision**: Labels are stored as a separate `labels` PocketBase collection. Todos reference a label by ID via an optional `relation` field.

**Rationale**: A separate collection gives each label a stable ID, a name, and a colour. The sidebar can query `labels` once to render the Projects section. When a user creates a label inline (during task creation), it is written to the `labels` collection and the new ID is stored on the todo. LabelService loads labels at startup alongside TodoService.

**Alternatives considered**: String tag on task — rejected because it makes the sidebar's Projects list non-trivial (requires deduplication + colour assignment per distinct name). Predefined fixed list — rejected per spec/clarification Q3 (labels are user-created).

---

## 5. Label Loading vs PocketBase Expand

**Decision**: Load labels separately via `LabelService` at startup; store label ID on todo; look up label name+colour from the labels signal in components.

**Rationale**: PocketBase `expand` on `getList` works for initial load but expand data is absent from SSE real-time events. If labels were loaded via expand, every SSE-triggered todo update would lose the label name/colour. Loading labels separately (once, with their own SSE subscription) keeps both data sets fresh independently.

**Alternatives considered**: `expand: 'label'` on todos query — rejected because SSE events don't carry expand data, causing label display to break after real-time updates.

---

## 6. Calendar Date Picker

**Decision**: Use the native `<input type="date">` element styled to approximate the Stitch design.

**Rationale**: The Stitch modal shows a custom mini-calendar widget. Reproducing it in full (7-column grid, month navigation, day selection) would be a significant standalone component — disproportionate effort for a POC. The native date input provides identical functionality (date-only selection) with zero dependencies, browser accessibility built in, and can be styled to match the Stitch aesthetic closely.

**Alternatives considered**: Custom calendar component — deferred (would require its own TDD cycle); third-party picker (e.g., `flatpickr`) — rejected to avoid new dependencies per KISS.

---

## 7. Material Symbols Icons

**Decision**: Import Material Symbols Outlined via a CSS `@import` in `src/styles.css` (Google Fonts CDN).

**Rationale**: The Stitch HTML loads Material Symbols via `<link>` tags in `<head>`. In an Angular app, the equivalent is a CSS import in the global stylesheet. No npm package is needed — the same Google Fonts CDN approach works identically.

**Implementation note**: Add to `src/styles.css`:
```css
@import url('https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap');
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap');
```

---

## 8. Tailwind v4 Custom Theme Tokens

**Decision**: Port the Stitch Tailwind config custom colours and font to Tailwind v4's `@theme` directive in `src/styles.css`.

**Rationale**: The project uses Tailwind v4 (zero-config, `@import "tailwindcss"` in styles.css). Tailwind v4 replaces the `tailwind.config.js` `theme.extend` section with CSS `@theme {}` blocks. The Stitch custom tokens (`primary: #137fec`, `background-light: #f6f7f8`, etc.) must be ported to this format.

**Implementation note**:
```css
@theme {
  --color-primary: #137fec;
  --color-background-light: #f6f7f8;
  --color-background-dark: #101922;
  --font-display: 'Inter', sans-serif;
}
```

---

## 9. SidebarComponent Extraction

**Decision**: Extract sidebar into a standalone `SidebarComponent` in `src/app/todo/sidebar.ts`.

**Rationale**: The sidebar has its own data source (LabelService) and distinct visual responsibility (navigation + project list). Inlining ~60 lines of sidebar HTML into TodoListComponent's template would make it unreadable. A separate component with a clearly bounded template is consistent with the constitution's "single responsibility" principle and is independently testable.

**Inputs**: `activeView: InputSignal<ActiveView>`, `labels: InputSignal<Label[]>`
**Outputs**: `viewChange: OutputEmitterRef<ActiveView>`

---

## 10. Inline Quick-Add Behaviour

**Decision**: The inline "+ Add a new task" button toggles a text input within the task list (not opening the modal). Pressing Enter or clicking a confirm button creates a title-only task. Pressing Escape cancels.

**Rationale**: Confirmed in clarification Q3 — inline entry captures title only. The Stitch design shows a dashed-border button row at the bottom of the task list. The implementation replaces that button with a text input when active.

---

## 11. TodoService — Pagination Limit

**Decision**: Increase the initial load from 200 to 500 records to match the SC-002/SC-004 performance targets.

**Rationale**: The spec's success criteria reference lists of up to 500 tasks. The existing service loads 200. Since filtering is client-side, we need all records in memory. 500 is the practical upper bound for a single-user POC.

---

## 12. View Type

**Decision**: Define `type ActiveView = 'today' | 'upcoming' | 'all' | 'completed'` in `todo.ts` (alongside the Todo interface).

**Rationale**: A union string type is self-documenting, exhaustively checkable with `switch`, and requires no external library. Lives in `todo.ts` because it is the Todo domain's concern.
