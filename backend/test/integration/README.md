# Standup database regression checks

Create a **disposable** PostgreSQL database (never point this at production).
Run the complete migration history and execute the integration checks:

```sh
pnpm build
DATABASE_URL="$TEST_DATABASE_URL" pnpm exec drizzle-kit migrate
pnpm test:integration
```

The test uses randomly generated synthetic users and removes only its own records.
It verifies concurrent revision compare-and-swap, history consistency, duplicate
report prevention, and employee data isolation using the real PostgreSQL driver.
