# Feature Specification: Todo App Redesign (Stitch Design)

**Feature Branch**: `005-stitch-todo-redesign`
**Created**: 2026-02-24
**Status**: Draft
**Input**: User description: "redesign the todo app using google stitch mcp"

## Overview

Replace the current minimal todo UI with the polished two-panel dashboard design produced by Google Stitch. The new interface introduces a sidebar navigation, view filtering (Today / Upcoming / All Tasks / Completed), priority levels, due dates, and project labels — while retaining the existing PocketBase backend and real-time sync.

The Stitch project lives at: `projects/15733041817526879386` (screens: *Todo App Main Dashboard* and *Task Creation Modal*).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Dashboard Navigation (Priority: P1)

An authenticated user lands on the redesigned two-panel dashboard. The left sidebar lists four smart views (Today, Upcoming, All Tasks, Completed) and a Projects section. Clicking any view filters the task list in the main panel instantly.

**Why this priority**: The sidebar layout is the structural foundation of the redesign — every other story depends on being able to navigate between views.

**Independent Test**: Navigate between views and confirm that only tasks matching the filter appear in the main panel. Delivers the visual skeleton of the redesign without any new data fields.

**Acceptance Scenarios**:

1. **Given** the user is on the dashboard, **When** they click "Today", **Then** only tasks with today's due date are shown in the main panel, headed "Today – [Day, Date]".
2. **Given** the user is on the dashboard, **When** they click "Upcoming", **Then** tasks due after today are shown grouped by date, with a "View Calendar" link.
3. **Given** the user is on the dashboard, **When** they click "All Tasks", **Then** every task owned by the user is listed regardless of due date.
4. **Given** the user is on the dashboard, **When** they click "Completed", **Then** only tasks marked complete are shown.
5. **Given** the current view is active, **Then** its sidebar entry is visually highlighted.

---

### User Story 2 - Rich Task Creation (Priority: P2)

A user clicks "+ New Task" (top-right button) or the inline "+ Add a new task" row to open the task creation modal. They fill in a title, optional description, optional due date (with an inline calendar picker), optional priority level (Low / Medium / High), and an optional project label. Submitting creates the task and it appears immediately in the list.

**Why this priority**: Priority and due date are the new data fields that unlock the Today and Upcoming views. Without them the new navigation views carry no meaning.

**Independent Test**: Create a task with each combination of priority and due date and verify it appears in the correct views with the correct badge.

**Acceptance Scenarios**:

1. **Given** the modal is open, **When** the user types a title and submits, **Then** the task is created with no due date, no priority, and no project label.
2. **Given** the modal is open with a due date set to today, **When** submitted, **Then** the task appears in the "Today" view.
3. **Given** the modal is open with a future due date, **When** submitted, **Then** the task appears in the "Upcoming" view.
4. **Given** the modal is open with priority set to "High", **When** submitted, **Then** the task row shows a "HIGH" priority badge in the list.
5. **Given** the user clicks Cancel or presses Escape, **Then** the modal closes and no task is created.

---

### User Story 3 - Task List Interaction (Priority: P3)

Within any view, the user can toggle a task's completed state by clicking its checkbox, and can delete a task. These actions must preserve real-time sync across browser tabs (existing behaviour).

**Why this priority**: Core CRUD actions remain essential but are already implemented; this story covers adapting them to the new layout.

**Independent Test**: Toggle and delete tasks in the new UI and confirm real-time updates in a second browser tab.

**Acceptance Scenarios**:

1. **Given** a task is shown, **When** the user clicks its checkbox, **Then** the task moves to the Completed view and the checkbox shows a checked state.
2. **Given** a completed task is shown in the Completed view, **When** the user unchecks it, **Then** it returns to the All Tasks view with an unchecked state.
3. **Given** a task is in the list, **When** the user deletes it, **Then** it disappears from all views immediately.
4. **Given** two browser tabs are open on the same account, **When** one tab adds or completes a task, **Then** the other tab reflects the change within 2 seconds.

---

### User Story 4 - Search (Priority: P4)

A user types in the top search bar and the task list filters in real time to show only tasks whose title contains the search term.

**Why this priority**: Search improves productivity but is not required for the core redesign to be usable.

**Independent Test**: Search for a known task title substring and confirm only matching tasks appear.

**Acceptance Scenarios**:

1. **Given** the user types in the search bar, **When** at least one character is entered, **Then** the task list immediately filters to tasks whose title matches (case-insensitive).
2. **Given** the search bar has text, **When** the user clears it, **Then** the full list for the current view is restored.
3. **Given** no tasks match the search term, **Then** an empty-state message is shown within the main panel.

---

### Edge Cases

- What happens when a task has no due date and the user is on the "Today" view? → It is not shown.
- What happens when a task's due date was yesterday? → It does not appear in "Today" or "Upcoming"; it appears in "All Tasks" with a visual overdue indicator.
- What happens when the backend is unreachable? → The existing full-page backend-error screen is preserved.
- What happens when a task title exceeds the 200-character limit? → Input is capped at 200 characters; the form does not allow submission beyond the limit.
- What happens when there are no tasks in the current view? → An empty-state illustration and message are displayed.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST display a persistent left sidebar with four smart views: Today, Upcoming, All Tasks, and Completed.
- **FR-002**: The sidebar MUST include a Projects section listing the user's project labels, each shown with a coloured dot.
- **FR-003**: The "Today" view MUST show only tasks due on the current calendar day, headed with the current day name and date.
- **FR-004**: The "Upcoming" view MUST show tasks due after today, grouped by date, with a "View Calendar" affordance.
- **FR-005**: The "All Tasks" view MUST show every task owned by the logged-in user regardless of due date or completion state.
- **FR-006**: The "Completed" view MUST show only tasks whose completed flag is true.
- **FR-007**: The task creation form MUST include: title (required, max 200 chars), description (optional), due date with inline calendar picker — date only, no time component (optional), priority selector — Low / Medium / High (optional), and project label (optional). If the user types a label name that does not yet exist, the system creates it as a new label record on form submission.
- **FR-008**: Each task row in the list MUST display: a checkbox, the task title, a priority badge (when set), the due date (when set), and the project label tag (when set).
- **FR-009**: Toggling a task's checkbox MUST immediately move it into or out of the Completed view and persist the change to the backend.
- **FR-010**: The top bar MUST include a text search field that filters the current view's task list in real time (case-insensitive, title match).
- **FR-011**: An inline "+ Add a new task" affordance MUST appear at the bottom of the current view's task list. Clicking it expands an inline text field; submitting creates the task with the entered title only (no metadata). The task can be enriched with metadata afterwards.
- **FR-012**: Real-time sync via server-sent events MUST be preserved — task changes made in one browser session MUST appear in other active sessions within 2 seconds.
- **FR-013**: When a view contains no tasks, the app MUST display an empty-state message (and optionally an illustration).
- **FR-014**: The sidebar MUST visually highlight the currently active view.
- **FR-015**: The user's avatar and display name MUST appear at the bottom of the sidebar.
- **FR-016**: Overdue tasks (due date in the past, not completed) MUST show a visual overdue indicator.

### Key Entities

- **Task**: title, description (new), due date (new, calendar date only — no time component), priority (new: none / Low / Medium / High), project label (new, optional reference), completed, created, updated, owner (user id).
- **Project Label**: a user-owned record with a name and a display colour, stored as a separate collection. Tasks reference a label by id. Scoped per user; labels are not shared across users.
- **View**: a client-side filter applied to the task list — Today, Upcoming, All Tasks, or Completed.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: A user can create a task with a due date and priority in under 30 seconds from clicking "+ New Task".
- **SC-002**: Switching between sidebar views updates the displayed task list within 200 ms for lists of up to 500 tasks (no loading spinner required for cached data).
- **SC-003**: Real-time updates appear in a second browser session within 2 seconds of the originating action.
- **SC-004**: Search results update with each keystroke with no perceptible delay for lists of up to 500 tasks.
- **SC-005**: All existing unit and E2E tests continue to pass after the redesign.
- **SC-006**: The implemented UI matches the Stitch-generated designs for the two key screens — *Todo App Main Dashboard* and *Task Creation Modal* — when assessed by side-by-side visual comparison.

## Clarifications

### Session 2026-02-24

- Q: Should tasks store a due date only or a full due date + time? → A: Date only — no time component; the Today view matches tasks whose due date equals the current calendar date.
- Q: Should project labels be a separate PocketBase collection or a string field on the task? → A: Separate collection — each label has an id, name, and colour; tasks reference a label by id.
- Q: Does the inline "+ Add a new task" entry open the full modal or an inline title-only field? → A: Inline title-only field; task is created with title alone and can be enriched afterwards.
- Q: Where does a user create a new project label? → A: Inline in the task creation modal — typing a new label name creates it on submission.
- Q: Should the Stitch HTML/CSS be used as the direct template base or as visual reference only? → A: Direct template base — markup and styles extracted into Angular component templates, wired with Angular bindings and signals.

## Assumptions

- The Stitch design (project `15733041817526879386`) is the authoritative visual reference. Pixel-perfect fidelity is not required, but layout, colour scheme (white background, blue accents), typography scale, and component structure must match closely.
- The "Assignee" field visible in the Stitch Task Creation Modal is out of scope for this iteration — task ownership remains single-user.
- Project labels are stored in a separate PocketBase collection (name + colour + owner). No nesting or cross-user sharing in this iteration.
- Overdue tasks (past due date, not completed) appear in "All Tasks" only, not in "Today" or "Upcoming".
- The existing PocketBase `todos` collection will be extended with new fields (description, due date, priority, project label) via a new migration; existing records remain valid with nullable new fields.
- The Stitch-generated HTML/CSS is used as the **direct template base** — markup and styles are extracted into Angular component templates and wired with Angular bindings and signals. The Stitch download URL for each screen's HTML is available via the project id `15733041817526879386`.
