# Data Model: Todo App Redesign (Stitch Design)

**Feature**: `005-stitch-todo-redesign`
**Phase**: 1 — Design
**Date**: 2026-02-24

---

## TypeScript Interfaces

### `Label`

```typescript
// src/app/label/label.ts
export interface Label {
  id: string;       // PocketBase auto-generated
  name: string;     // e.g., "Work" — max 50 chars
  colour: string;   // CSS hex colour, e.g., "#3b82f6"
  created: string;  // ISO 8601
  updated: string;  // ISO 8601
}
```

### `Todo` (extended)

```typescript
// src/app/todo/todo.ts
export interface Todo {
  id: string;
  title: string;       // required, max 200 chars
  completed: boolean;
  description: string; // optional; empty string when not set
  due_date: string;    // optional; YYYY-MM-DD or empty string
  priority: '' | 'low' | 'medium' | 'high'; // empty = no priority
  label: string;       // label id or empty string
  created: string;     // ISO 8601
  updated: string;     // ISO 8601
}

export type ActiveView = 'today' | 'upcoming' | 'all' | 'completed';
```

---

## PocketBase Schema

### `labels` collection (new)

| Field    | Type       | Required | Constraints          |
|----------|------------|----------|----------------------|
| `name`   | text       | yes      | max 50 chars         |
| `colour` | text       | yes      | CSS hex, e.g. `#3b82f6` |
| `owner`  | relation   | yes      | → `users`, maxSelect 1 |

**Access rules**:
- `listRule`: `owner = @request.auth.id`
- `viewRule`: `owner = @request.auth.id`
- `createRule`: `@request.auth.id != ""`
- `updateRule`: `owner = @request.auth.id`
- `deleteRule`: `owner = @request.auth.id`

### `todos` collection (extended via migration 5)

New fields added to the existing `todos` collection:

| Field         | Type   | Required | Constraints                          |
|---------------|--------|----------|--------------------------------------|
| `description` | text   | no       | max 2000 chars                       |
| `due_date`    | text   | no       | YYYY-MM-DD format; validated client-side |
| `priority`    | select | no       | values: `["low", "medium", "high"]`; empty = unset |
| `label`       | relation | no     | → `labels`, maxSelect 1              |

Existing fields unchanged: `id`, `title`, `completed`, `owner`, `created`, `updated`.

**Access rules**: unchanged (existing owner-scoped rules).

---

## State Design (Angular Signals)

### `LabelService` state

```
_labels: WritableSignal<Label[]>   (private)
labels:  Signal<Label[]>           (public readonly)
```

### `TodoService` state (additions)

No new signal state — filtering is handled in `TodoListComponent`.

The `create()` method signature expands:
```typescript
create(fields: {
  title: string;
  description?: string;
  due_date?: string;        // YYYY-MM-DD
  priority?: '' | 'low' | 'medium' | 'high';
  label?: string;           // label id
}): Promise<void>
```

### `TodoListComponent` state (new signals)

```
activeView:      WritableSignal<ActiveView>        = signal('today')
searchQuery:     WritableSignal<string>            = signal('')
modalOpen:       WritableSignal<boolean>           = signal(false)
inlineAddActive: WritableSignal<boolean>           = signal(false)
inlineAddTitle:  WritableSignal<string>            = signal('')

filteredTasks:   Signal<Todo[]>  (computed from activeView + searchQuery + todos)
groupedUpcoming: Signal<{ date: string; label: string; tasks: Todo[] }[]>
                 (computed — only used when activeView === 'upcoming')
```

### `SidebarComponent` signals

```
activeView: InputSignal<ActiveView>
labels:     InputSignal<Label[]>
viewChange: OutputEmitterRef<ActiveView>
```

---

## View Filter Logic

### Today
```
tasks where due_date === today's date (YYYY-MM-DD) AND completed === false
```

### Upcoming
```
tasks where due_date > today's date AND completed === false
grouped by due_date ascending, with relative label for tomorrow
```

### All Tasks
```
all tasks (any due_date, any completed state), sorted by created DESC
```

### Completed
```
tasks where completed === true, sorted by updated DESC
```

### Search overlay
```
applied on top of the current view's result set
case-insensitive substring match on title
```

---

## State Transitions

```
Task created (no due_date)  → appears in "All Tasks"
Task created (due_date = today) → appears in "Today" + "All Tasks"
Task created (due_date = future) → appears in "Upcoming" + "All Tasks"
Task completed → disappears from Today/Upcoming/All Tasks; appears in "Completed"
Task uncompleted → returns to appropriate view based on due_date
Task deleted → disappears from all views
due_date passes (yesterday) → disappears from "Today"/"Upcoming"; remains in "All Tasks" with overdue indicator
```
