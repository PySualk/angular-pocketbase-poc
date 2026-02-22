# Quickstart: Running E2E Tests Locally

## Prerequisites

- Docker Desktop running
- Node.js installed (`node -v` should show v18+)
- Dependencies installed: `npm ci`

## Start the full stack

```bash
# Terminal 1: Start PocketBase + Mailpit
docker compose up --build

# Terminal 2: Start Angular dev server
npm start
```

Wait for:
- PocketBase: `http://localhost:8080/api/health` returns `{"code":200}`
- Angular: `http://localhost:4200` loads the app

## Run all E2E tests

```bash
npx playwright test
```

Playwright will reuse the already-running Angular dev server (configured via `reuseExistingServer: !process.env.CI`).

## Run a specific test file

```bash
npx playwright test tests/auth.spec.ts
npx playwright test tests/todo.spec.ts
npx playwright test tests/error.spec.ts
```

## View the HTML report after a run

```bash
npx playwright show-report
```

## Run in headed mode (watch the browser)

```bash
npx playwright test --headed
```

## CI behaviour

In CI (GitHub Actions), the workflow:
1. Starts PocketBase + Mailpit via `docker compose up -d --build`
2. Waits for PocketBase health endpoint
3. Runs `npx playwright test` — Angular is started fresh by the `webServer` config
4. Uploads `playwright-report/` as a CI artifact (includes screenshots on failure)

To simulate CI locally:

```bash
CI=true npx playwright test
```

## Environment variables

| Variable | Default | Purpose |
|----------|---------|---------|
| `PB_URL` | `http://localhost:8080` | PocketBase base URL for global-setup health check |
| `CI` | unset | When set, disables `reuseExistingServer` and enables `forbidOnly` |
