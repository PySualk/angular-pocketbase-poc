# Data Model: End-to-End Test Coverage

No new entities are introduced by this feature. This document summarises the existing entities consumed by the test suite.

## Existing Entities

### TestUser (runtime concept, not persisted beyond test run)

Created per-test by `tests/helpers/create-user.ts`. Not a new collection — maps to the existing `users` PocketBase collection.

| Attribute | Value |
|-----------|-------|
| `email` | `test-{Date.now()}-{random}@example.com` |
| `password` | `Test1234!` (constant, meets PocketBase minimum) |
| Lifecycle | Created at test start; orphaned after test (no teardown required) |
| Uniqueness | Guaranteed by timestamp + random suffix |

### Todo (existing `todos` collection — read/write via UI in tests)

| Field | Type | Notes |
|-------|------|-------|
| `id` | string | Auto-generated |
| `title` | text | Set via the UI form |
| `completed` | bool | Toggled via UI checkbox |
| `user` | relation | Owned by the authenticated test user |
| `created` | autodate | Auto-set |
| `updated` | autodate | Auto-set |

## State Transitions Verified by Tests

```
Todo lifecycle tested:
  [not created] → create (via form) → [visible in list]
  [incomplete] → toggle → [completed, checkbox checked]
  [exists] → delete → [removed from list]

Auth lifecycle tested:
  [unauthenticated] → register → [authenticated, on todo page]
  [unauthenticated] → login → [authenticated, on todo page]
  [authenticated] → logout → [unauthenticated, on login page]
  [unauthenticated] → navigate to / → [redirected to /auth/login]
  [authenticated] → navigate to /auth/login → [redirected to /]
```
