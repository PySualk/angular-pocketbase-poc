# Contract: PocketBase Users API (consumed by test helper)

Used exclusively by `tests/helpers/create-user.ts` to create isolated test users.

## Create User

```
POST /api/collections/users/records
Content-Type: application/json

{
  "email": "test-{timestamp}-{random}@example.com",
  "password": "Test1234!",
  "passwordConfirm": "Test1234!"
}
```

**Success (200)**:
```json
{
  "id": "...",
  "email": "test-...@example.com",
  "created": "...",
  "updated": "..."
}
```

**Error (400)** — duplicate email:
```json
{
  "code": 400,
  "message": "Failed to create record.",
  "data": {
    "email": { "code": "validation_not_unique", "message": "..." }
  }
}
```

## Authenticate User (used by auth tests via UI, not directly)

The `createTestUser` helper does NOT authenticate. Tests perform login through the Angular UI. The PocketBase auth endpoint is exercised indirectly:

```
POST /api/collections/users/auth-with-password
{ "identity": "email", "password": "password" }
```

## PocketBase Health Check (used by global-setup.ts)

```
GET /api/health
```

**Success (200)**:
```json
{ "code": 200, "message": "API is healthy." }
```
