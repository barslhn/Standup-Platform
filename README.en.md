# Standup Platform

[Türkçe](README.md) | **English**

A platform for asynchronous team communication, built as my Neon Apps Academy capstone project and designed as an alternative to daily stand-up meetings. Employees can share a short status report during the day; managers can track team progress, missing reports, and blockers in one place.

## Live demo

**[Explore the application](https://standup-platform-seven.vercel.app/)** · **[My portfolio](https://barisilhan.vercel.app/)**

Choose **Employee** or **Manager** on the login screen to try the application without creating an account. Report creation, editing, version history, and manager filters work with sample data. Switching roles preserves the same sample data within the session, letting you explore how the two interfaces work together.

Demo data is stored only in the browser session and resets on sign-out or after the one-hour session expires. It is never written to the live PostgreSQL database. Standard sign-in uses the real NestJS API and Socket.IO connection.

## Features

- **Employee:** Reports yesterday's work, today's plans, and any blockers. Employees can submit one report per date and edit their own reports.
- **Manager:** Views team reports, critical blockers, missing submissions, and statistics. Managers can filter by date, team, and status, and configure working days and the reporting window.
- **Real-time notifications:** When a report is created or changed, relevant users are notified through Socket.IO. New critical blockers are sent to managers without requiring a manual page refresh.
- **Data integrity:** Previous versions are preserved when reports are updated. Concurrent edits from different devices cannot silently overwrite newer data.
- **Authorization:** JWT authentication and server-side access control based on employee and manager roles.

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | Next.js 16, React 19, TypeScript, Tailwind CSS, shadcn/ui |
| Forms and state management | React Hook Form, Zod, Zustand, TanStack Query, Axios, next-themes |
| Backend | NestJS 11 (Express), REST API, JWT, Zod, nestjs-zod, Swagger |
| Data layer | PostgreSQL, Drizzle ORM, Redis |
| Real-time communication | Socket.IO, Redis adapter |
| Infrastructure and deployment | Docker, Docker Compose, Nginx, Google Cloud, Vercel, Neon, Upstash |
| Development and automation | pnpm, ESLint, GitHub Actions, Jest |

## Architecture

The repository contains two applications:

- `frontend/`: Next.js application with authentication, employee report forms, the manager dashboard, and report history views.
- `backend/`: NestJS API with user, authentication, daily report, data access, caching, and WebSocket modules.

I used a layered architecture and the repository pattern on the backend:

- **Controller:** Handles HTTP requests and forwards validated data to the service layer.
- **Service:** Manages business rules and workflows.
- **Repository:** Handles PostgreSQL data access through Drizzle ORM.

Configuration variables are validated with Zod on startup. Redis supports caching, rate limiting, and message delivery across multiple server instances.

### Real-time communication

The second challenge I focused on during the academy project was delivering critical blocker notifications in real time.

Socket.IO connections are authenticated using JWT. Each user joins rooms associated with their identity and role. The `update_changed` event communicates report changes, while `new_blocker` delivers critical blockers. Redis publish/subscribe enables delivery across server instances. Clients refetch data after reconnecting.

The manager interface groups events arriving within a short interval into one notification, counting new submissions, edits, and critical blockers separately. Events for the same report revision are merged. The notification menu displays an unread count, and the notifications screen lists the most recent 50 events in the current session. The demo manager's sample alerts button illustrates this flow without accessing the live database.

### Data integrity and version history

The third challenge I focused on during the academy project was data integrity.

- The `daily_updates` table stores daily reports; the `update_versions` table preserves previous versions as JSON.
- A report change and its version record are written in the same Drizzle database transaction; both are rolled back if the transaction fails.
- The uniqueness constraint on the `user_id` and date pair prevents duplicate reports for a single day.
- Edit requests send the current `revision` value as `expectedRevision`. If another device has already saved the report, the API returns HTTP 409 instead of overwriting the newer version.

## Deployment history

### Original deployment: Academy project on Google Cloud

During the academy capstone project, I deployed the application to a Debian-based virtual machine on Google Cloud:

1. Created a VM with a static external IP address and connected using SSH key authentication.
2. Configured UFW to allow only ports `22`, `80`, and `443`.
3. Installed Docker and Docker Compose, cloned the repository, and configured the environment variables.
4. Started the frontend, backend, PostgreSQL, and Redis as containers.
5. Configured Nginx as a reverse proxy: `/` to the frontend (3000), and `/api/` and `/socket.io/` to the backend (3001).
6. Pointed a DuckDNS domain to the static IP and obtained an HTTPS certificate using Certbot.

The academy deployment used `https://standup-platform.duckdns.org` (historical deployment). The current public address is the Vercel site below.

### Current deployment: Vercel, Neon, and Upstash

To make the project easy to explore from my portfolio, I deployed the frontend and backend as separate Vercel projects. PostgreSQL and Redis use managed cloud services.

| Service | Purpose |
| --- | --- |
| Vercel – frontend | [Next.js application](https://standup-platform-seven.vercel.app/) |
| Vercel – backend | [NestJS API health endpoint](https://standup-platform-backend.vercel.app/api/health) |
| Neon | Managed PostgreSQL database |
| Upstash | Redis caching, rate limiting, and publish/subscribe |

Create separate Vercel projects with `frontend/` and `backend/` as their respective root directories. Configure database and Redis connections, the JWT secret, and other backend secrets in the Vercel project's environment settings. Set the frontend connection addresses:

```dotenv
NEXT_PUBLIC_API_URL=https://standup-platform-backend.vercel.app/api
NEXT_PUBLIC_WS_URL=https://standup-platform-backend.vercel.app
```

Set the backend's `FRONTEND_URL` to the current frontend address. Use TLS for the Neon connection and apply database migrations before deploying new code. When the Vercel Redis Marketplace connection is named `STANDUP`, `STANDUP_REDIS_URL` takes precedence over `REDIS_URL`.

The current deployment was set up using free service tiers. Usage limits and service terms depend on the providers. Connection secrets are not stored in the repository.

## Local development

Requirements: Node.js 20+, pnpm 10, PostgreSQL, and Redis (local or via Docker).

```bash
git clone https://github.com/barslhn/Standup-Platform.git
cd Standup-Platform

cd backend
pnpm install --frozen-lockfile
cd ../frontend
pnpm install --frozen-lockfile
```

Use `backend/.env` and `frontend/.env.local` for local development. When running all services with Docker Compose, use the root `.env` file.

### Environment variables

| Variable | Description |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection URL (also explicitly required for migrations and manager provisioning) |
| `REDIS_URL` / `STANDUP_REDIS_URL` | Redis connection URL; must support publish/subscribe |
| `JWT_SECRET` / `JWT_EXPIRES_IN` | JWT secret (at least 32 characters) and expiration |
| `FRONTEND_URL` | Frontend origin allowed for browser requests |
| `PORT`, `NODE_ENV` | Backend port and runtime environment |
| `SWAGGER_USER`, `SWAGGER_PASSWORD` | Credentials for protected API documentation |
| `RESEND_API_KEY`, `MAIL_FROM` | Resend configuration for password reset emails |
| `NEXT_PUBLIC_API_URL` | Frontend API URL (locally `http://localhost:3001/api`) |
| `NEXT_PUBLIC_WS_URL` | WebSocket URL (locally `http://localhost:3001`) |

When PostgreSQL and Redis are available, export `DATABASE_URL` in the shell. From the repository root, apply database migrations and start the backend:

```bash
cd backend
pnpm exec drizzle-kit migrate
pnpm start:dev
```

In a separate terminal, from the repository root:

```bash
cd frontend
pnpm dev
```

- Frontend: `http://localhost:3000`
- API: `http://localhost:3001/api`
- Swagger: `http://localhost:3001/api/docs`
- Health endpoint: `http://localhost:3001/api/health`

### Run with Docker Compose

The root `Dockerfile` and `Dockerfile.frontend` use multi-stage Node.js 20 Alpine images. The frontend runs using the Next.js standalone build output. PostgreSQL 16 and Redis 7 store their data in persistent volumes.

Prepare the root `.env` file using the local connections defined in `docker-compose.yml`. Inside containers, PostgreSQL and Redis use `postgres:5432` and `redis:6379`. The local host connects to PostgreSQL on `127.0.0.1:5433`. Frontend connection URLs are set at build time.

```bash
docker compose up -d --build postgres redis
# Apply the required migrations to the intended database.
docker compose up -d --build
docker compose logs -f backend
docker compose logs -f frontend
```

Use `docker compose down` to stop services; reports remain available as long as the persistent volumes are not removed.

## Security and deployment notes

- Public signup creates employee accounts only. Real manager accounts are provisioned privately after applying migrations using `pnpm create:manager` from `backend/`. Supply `DATABASE_URL`, `MANAGER_EMAIL`, `MANAGER_NAME`, and a strong `MANAGER_PASSWORD` through the shell environment; never commit credentials.
- Employees can only access their own reports and history. Managers can view team reports.
- Report dates and working hours consistently use the `Europe/Istanbul` time zone.
- Hosted Redis connections must remain private and use TLS. Test WebSocket connectivity in the chosen hosting environment.
- `GET /api/health` confirms the backend is running; it does not independently verify database readiness.
- Swagger documentation in production is protected by HTTP Basic authentication. Never connect a public demo or test environment to real user data.

## Tests and automation

The GitHub Actions workflow at `.github/workflows/ci.yml` installs dependencies, runs linting, TypeScript type checks, unit tests, builds both applications, and scans for secrets on pushes.

Unit tests:

```bash
cd backend
pnpm test --runInBand
cd ../frontend
pnpm test
```

For concurrent editing, version history, duplicate report prevention, and employee data isolation checks against real PostgreSQL, see the [integration test instructions](backend/test/integration/README.md). A separate disposable test database is required.

The current frontend and API deployments run through Vercel. The original Google Cloud deployment workflow is retained as a manual workflow on `main` and runs only when `VM_HOST`, `VM_USER`, and `VM_SSH_KEY` are configured in GitHub secrets.
