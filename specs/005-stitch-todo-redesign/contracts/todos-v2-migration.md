# Contract: `todos` Collection — Migration 5 (Extended Fields)

**Feature**: `005-stitch-todo-redesign`
**Migration file**: `pocketbase/pb_migrations/5_add_labels_and_todo_fields.js`

---

## New Fields Added to `todos`

| Field         | Type     | Required | Constraints                              |
|---------------|----------|----------|------------------------------------------|
| `description` | text     | no       | max 2000 chars; empty string = not set   |
| `due_date`    | text     | no       | YYYY-MM-DD string; empty = no due date   |
| `priority`    | select   | no       | values: `low`, `medium`, `high`; unset = no priority |
| `label`       | relation | no       | → `labels` collection, maxSelect 1       |

**Backward compatibility**: All new fields are optional. Existing todo records remain valid with empty/null values for the new fields.

---

## Migration Snippet (up function)

```javascript
// In migration 5 up() function:
const todos = app.findCollectionByNameOrId('todos');

todos.fields.add(new TextField({
  name: 'description',
  required: false,
  max: 2000,
}));

todos.fields.add(new TextField({
  name: 'due_date',
  required: false,
  // Format: YYYY-MM-DD. Not using PocketBase date type to avoid
  // timezone complications for date-only comparison.
}));

todos.fields.add(new SelectField({
  name: 'priority',
  required: false,
  maxSelect: 1,
  values: ['low', 'medium', 'high'],
}));

todos.fields.add(new RelationField({
  name: 'label',
  required: false,
  collectionId: app.findCollectionByNameOrId('labels').id,
  maxSelect: 1,
  cascadeDelete: false, // Deleting a label does NOT delete its tasks
}));

app.save(todos);
```

## Migration Snippet (down function)

```javascript
// In migration 5 down() function:
const todos = app.findCollectionByNameOrId('todos');
todos.fields.removeByName('description');
todos.fields.removeByName('due_date');
todos.fields.removeByName('priority');
todos.fields.removeByName('label');
app.save(todos);
// Note: delete the labels collection separately
```

---

## TodoService `create()` Contract

```typescript
// New signature (backward-compatible — all new fields optional):
async create(fields: {
  title: string;
  description?: string;
  due_date?: string;    // YYYY-MM-DD or undefined
  priority?: '' | 'low' | 'medium' | 'high';
  label?: string;       // label id or undefined
}): Promise<void>

// PocketBase call:
pb.collection('todos').create({
  title: fields.title.trim(),
  completed: false,
  owner: pb.authStore.record!.id,
  description: fields.description ?? '',
  due_date: fields.due_date ?? '',
  priority: fields.priority ?? '',
  label: fields.label ?? '',
});
```

---

## TodoService `load()` Contract

```typescript
// Increase page size to cover SC-002/SC-004 (500 tasks):
pb.collection('todos').getList(1, 500, { sort: '-created' });
// No expand needed — labels loaded separately by LabelService.
```
