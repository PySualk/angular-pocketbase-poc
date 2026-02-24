# Quickstart: Todo App Redesign (005)

**Branch**: `005-stitch-todo-redesign`

---

## Prerequisites

- Docker (for PocketBase)
- Node.js 20+
- Angular CLI (`npm i -g @angular/cli`)

---

## Start the stack

```bash
# Terminal 1 — backend (runs migration 5 automatically)
docker compose up --build

# Terminal 2 — frontend
npm start
# → http://localhost:4200
```

Or with Tilt (unified):
```bash
tilt up
# → Tilt UI: http://localhost:10350
# → App: http://localhost:4200
# → PocketBase admin: http://localhost:8080/_/
```

---

## Run tests

```bash
npm test                                                    # all unit tests (exits after one run)
ng test --include src/app/label/label.service.spec.ts       # single spec file
npx playwright test                                         # E2E (requires full stack running)
```

---

## Stitch design reference

The Google Stitch design files are checked into the feature spec directory:

```
specs/005-stitch-todo-redesign/stitch-html/
├── dashboard.html          # Main two-panel dashboard (open in browser)
└── task-creation-modal.html  # Task creation modal
```

Open them directly in a browser for pixel-level reference during implementation.

**Stitch project ID**: `15733041817526879386`
Live project: Google Stitch → projects/15733041817526879386

---

## Key design tokens (Tailwind v4 `@theme`)

These tokens are defined in `src/styles.css` and used across all new components:

| Token | Value | Usage |
|-------|-------|-------|
| `--color-primary` | `#137fec` | Buttons, active states, links |
| `--color-background-light` | `#f6f7f8` | Main content area background |
| `--color-background-dark` | `#101922` | Dark mode bg |
| `--font-display` | Inter | Body text |

Class usage: `bg-primary`, `text-primary`, `bg-background-light`, `font-display`.

---

## New files introduced by this feature

```
src/
├── styles.css                              # Extended: theme tokens, Material Symbols, Inter font
└── app/
    ├── label/
    │   ├── label.ts                        # Label interface
    │   ├── label.service.ts                # CRUD for labels collection
    │   └── label.service.spec.ts           # Unit tests
    └── todo/
        ├── todo.ts                         # Extended: description, due_date, priority, label, ActiveView
        ├── todo.service.ts                 # Extended: create() with new fields; load() up to 500
        ├── todo.service.spec.ts            # Updated
        ├── sidebar.ts                      # New: SidebarComponent
        ├── sidebar.spec.ts                 # New
        ├── task-modal.ts                   # New: TaskModalComponent
        ├── task-modal.spec.ts              # New
        ├── todo-list.ts                    # Refactored: two-panel layout
        ├── todo-list.spec.ts               # Updated
        ├── todo-item.ts                    # Extended: priority badge, due date, label tag
        └── todo-item.spec.ts               # Updated

pocketbase/
└── pb_migrations/
    └── 5_add_labels_and_todo_fields.js     # New: labels collection + todo new fields
```

---

## PocketBase admin tip

After `docker compose up --build`, the migration runs automatically. You can verify the new schema at:

```
http://localhost:8080/_/ → Collections → labels (new)
http://localhost:8080/_/ → Collections → todos → Fields (4 new fields)
```

To wipe and re-run all migrations from scratch:
```bash
docker compose down -v && docker compose up --build
```
