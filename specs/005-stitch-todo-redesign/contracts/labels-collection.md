# Contract: `labels` PocketBase Collection

**Feature**: `005-stitch-todo-redesign`
**Migration file**: `pocketbase/pb_migrations/5_add_labels_and_todo_fields.js`

---

## Collection Definition

```javascript
{
  name: 'labels',
  type: 'base',
  fields: [
    {
      name: 'name',
      type: 'text',
      required: true,
      max: 50,
    },
    {
      name: 'colour',
      type: 'text',
      required: true,
      // CSS hex colour, e.g. "#3b82f6". Validated client-side.
    },
    {
      name: 'owner',
      type: 'relation',
      required: true,
      collectionId: '<users_collection_id>',
      maxSelect: 1,
      cascadeDelete: true,
    },
  ],
  listRule:   'owner = @request.auth.id',
  viewRule:   'owner = @request.auth.id',
  createRule: '@request.auth.id != ""',
  updateRule: 'owner = @request.auth.id',
  deleteRule: 'owner = @request.auth.id',
}
```

---

## LabelService API

```typescript
// src/app/label/label.service.ts

class LabelService {
  // Signals
  readonly labels: Signal<Label[]>;        // all labels for current user

  // Methods
  load(): Promise<void>;                   // fetch all labels; called at app init
  create(name: string, colour: string): Promise<Label>;  // create + append to signal
}
```

**Colour assignment for new labels**: A small predefined palette is cycled through for auto-assigned colours when a user types a new label name in the task modal. The user cannot pick a custom colour in this iteration.

**Predefined colour palette** (hex values, cycling by creation order):
```
#3b82f6  (blue-500)
#10b981  (emerald-500)
#f59e0b  (amber-500)
#ef4444  (red-500)
#8b5cf6  (violet-500)
#ec4899  (pink-500)
```

---

## PocketBase JS Migration Snippet

```javascript
// In migration 5 up() function:
app.save(new Collection({
  name: 'labels',
  type: 'base',
  fields: [
    { name: 'name',   type: 'text',     required: true,  max: 50 },
    { name: 'colour', type: 'text',     required: true  },
    {
      name: 'owner',
      type: 'relation',
      required: true,
      collectionId: app.findCollectionByNameOrId('users').id,
      maxSelect: 1,
      cascadeDelete: true,
    },
  ],
  listRule:   'owner = @request.auth.id',
  viewRule:   'owner = @request.auth.id',
  createRule: '@request.auth.id != ""',
  updateRule: 'owner = @request.auth.id',
  deleteRule: 'owner = @request.auth.id',
}));
```
