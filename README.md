# SparkConnect

SparkConnect is a communication-first dating platform. The long-term roadmap covers profile discovery, mutual matching, real-time messaging, audio and video calls, and interactive virtual dates.

**This repository currently contains the application foundation only:** a NestJS REST API and a React web client with a complete local authentication system. No dating, matching, messaging or calling features are implemented yet.

Everything runs locally and offline. There is no Docker, no cloud service, no external API and no paid dependency.

---

## Contents

- [Repository structure](#repository-structure)
- [Prerequisites](#prerequisites)
- [Getting started](#getting-started)
- [Environment configuration](#environment-configuration)
- [Database and migrations](#database-and-migrations)
- [Development commands](#development-commands)
- [Testing](#testing)
- [Authentication architecture](#authentication-architecture)
- [API overview](#api-overview)
- [Design notes](#design-notes)
- [Known limitations](#known-limitations)

---

## Repository structure

The repository is an npm-workspaces monorepo with two applications:

```
SparkConnect/
├── package.json              # Workspace root: dev/build/lint/test/db scripts
├── scripts/setup.mjs         # First-run helper (creates .env files, random JWT secret)
├── .nvmrc                    # Node.js 22
│
├── backend/                  # NestJS 11 REST API (TypeScript, CommonJS)
│   ├── .env.example
│   ├── data/                 # SQLite database file (git-ignored)
│   ├── src/
│   │   ├── main.ts                     # Bootstrap: listen, Swagger
│   │   ├── app.module.ts               # Root module: config, throttling, feature modules
│   │   ├── bootstrap/                  # configureApp() (shared by main.ts and e2e tests), Swagger
│   │   ├── config/                     # Env schema validation + typed config namespaces
│   │   ├── common/                     # Error codes, AppException, global exception filter,
│   │   │                               # validation exception factory, shared DTOs
│   │   ├── database/                   # TypeORM options, CLI data source, migrations, seeds
│   │   ├── health/                     # GET /health
│   │   ├── users/                      # User entity, UsersService, GET /users/me
│   │   └── auth/                       # Register/login/refresh/logout, JWT guard,
│   │                                   # refresh-token rotation, cookie handling
│   └── test/                           # e2e tests (supertest against the real app)
│
└── frontend/                 # React 19 + Vite 7 + Tailwind CSS 4
    ├── .env.example
    └── src/
        ├── app/                        # App root, route table, routing tests
        ├── config/                     # Build-time env
        ├── lib/                        # http.ts (fetch + ApiError), api-client.ts
        ├── features/auth/              # SessionManager, AuthProvider, route guards,
        │                               # Zod schemas, Login/Register pages
        ├── components/                 # ui/ (Button, TextField, PasswordField, Alert…),
        │                               # layout/ (AuthLayout, AppLayout), illustrations/ (SVG)
        ├── pages/                      # Welcome, Dashboard, Settings, NotFound
        └── test/                       # Test setup, fake backend, renderApp helper
```

New product areas (profiles, matching, messaging, calls) are meant to become sibling Nest modules under `backend/src/` and sibling folders under `frontend/src/features/`. Two parts of the existing design support this without changes:

- The global auth guard protects every new endpoint by default.
- The shared `ApiClient` already handles tokens for any new frontend feature.

## Prerequisites

| Tool    | Version                 | Notes                                                         |
| ------- | ----------------------- | ------------------------------------------------------------- |
| Node.js | **22.x** (see `.nvmrc`) | `nvm use` picks it up. Node 20 may work but is not supported. |
| npm     | 10+                     | Ships with Node 22.                                           |
| SQLite  | optional                | Only needed to inspect the database with the `sqlite3` CLI.   |

The project needs no native build toolchain (python, make, a C++ compiler):

- Passwords are hashed with **bcryptjs** (pure JavaScript).
- SQLite is accessed through **sql.js** (SQLite compiled to WebAssembly).

## Getting started

```bash
nvm use                 # Node 22
npm install             # installs both workspaces
npm run setup           # creates backend/.env and frontend/.env with a random JWT secret
npm run db:migrate      # creates backend/data/sparkconnect.sqlite
npm run db:seed         # optional: fictional demo accounts
npm run dev             # API on :3000, web app on :5173
```

Open <http://localhost:5173>. Swagger UI is served at <http://localhost:3000/api/docs>.

**Demo accounts** (created by `npm run db:seed`, development only, all fictional):

| Email                         | Password         |
| ----------------------------- | ---------------- |
| `ava.demo@sparkconnect.test`  | `SparkDemo-2026` |
| `noah.demo@sparkconnect.test` | `SparkDemo-2026` |

The `.test` top-level domain is reserved by RFC 2606 and can never receive email. The seed script refuses to run when `NODE_ENV=production`.

### Offline installation

Every runtime dependency is a plain npm package, and none downloads binaries during install. To install on a machine with no network access, use one of these:

- Copy a populated npm cache (`npm config get cache`) and run `npm ci --offline`.
- Copy `node_modules` from a machine with the same OS and CPU architecture.

Some build tools (Vite's Rollup, Tailwind's Oxide engine, LightningCSS) include platform-specific prebuilt binaries. These are published as ordinary npm packages and are cached like any other package.

## Environment configuration

Each application has its own `.env` file, created from its `.env.example` by `npm run setup`. `.env` files are git-ignored. The `.env.example` files contain placeholders only.

### Backend (`backend/.env`)

The backend validates every variable at startup, and an invalid value stops the API with a clear error. See `backend/src/config/env.validation.ts`.

| Variable                                 | Default                     | Description                                                                              |
| ---------------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------- |
| `NODE_ENV`                               | `development`               | `development` \| `production` \| `test`                                                  |
| `PORT` / `HOST`                          | `3000` / `0.0.0.0`          | HTTP listener                                                                            |
| `TRUST_PROXY`                            | `false`                     | `true`, a hop count, or an Express trust-proxy value (affects client IP for rate limits) |
| `SWAGGER_ENABLED`                        | on outside production       | Serves `/api/docs`                                                                       |
| `CORS_ORIGINS`                           | `http://localhost:5173,…`   | Comma-separated allow-list; credentials allowed                                          |
| `DB_PATH`                                | `data/sparkconnect.sqlite`  | Relative to `backend/`; `:memory:` for an ephemeral database                             |
| `DB_MIGRATIONS_RUN`                      | `true`                      | Apply pending migrations on API start                                                    |
| `DB_LOGGING`                             | `false`                     | Log SQL                                                                                  |
| `JWT_ACCESS_SECRET`                      | **required**                | ≥ 32 characters. Production refuses the placeholder value.                               |
| `JWT_ACCESS_TTL_SECONDS`                 | `900`                       | Access-token lifetime (15 min)                                                           |
| `JWT_ISSUER` / `JWT_AUDIENCE`            | `sparkconnect-api` / `-web` | Checked when tokens are verified                                                         |
| `REFRESH_TOKEN_TTL_SECONDS`              | `604800`                    | Refresh-token lifetime (7 days; extended on each rotation)                               |
| `REFRESH_TOKEN_REUSE_GRACE_SECONDS`      | `10`                        | Window in which a just-rotated token is treated as a benign race (see below)             |
| `BCRYPT_SALT_ROUNDS`                     | `12`                        | bcrypt cost factor                                                                       |
| `REFRESH_COOKIE_NAME`                    | `sc_refresh`                | Cookie name                                                                              |
| `COOKIE_SECURE`                          | `false` dev / `true` prod   | `Secure` attribute                                                                       |
| `COOKIE_SAME_SITE`                       | `strict`                    | `strict` \| `lax` \| `none` (`none` requires `COOKIE_SECURE=true`)                       |
| `COOKIE_DOMAIN`                          | _(empty)_                   | Leave empty for a host-only cookie                                                       |
| `RATE_LIMIT_TTL_SECONDS` / `_LIMIT`      | `60` / `120`                | General per-IP limit on every route                                                      |
| `AUTH_RATE_LIMIT_TTL_SECONDS` / `_LIMIT` | `60` / `10`                 | Stricter per-IP, per-endpoint limit on `register` and `login`                            |

### Frontend (`frontend/.env`)

| Variable                    | Default                 | Description                                               |
| --------------------------- | ----------------------- | --------------------------------------------------------- |
| `VITE_API_BASE_URL`         | `/api/v1`               | API base URL as seen by the browser                       |
| `VITE_DEV_API_PROXY_TARGET` | `http://localhost:3000` | Where the Vite dev/preview server proxies `/api` requests |

In development the browser only ever talks to `localhost:5173`, and Vite forwards `/api` to the API. The refresh cookie is therefore first-party and works with `SameSite=Strict`.

## Database and migrations

- **Engine:** SQLite, via TypeORM's `sqljs` driver.
  - The database is loaded into memory at startup and written back to `DB_PATH` after every write (`autoSave`).
  - The file is a standard SQLite 3 database, so you can inspect it with `sqlite3 backend/data/sparkconnect.sqlite`.
- **Schema changes:** made only through migrations (`synchronize` is always off).
  - Migrations live in `backend/src/database/migrations/` and are listed explicitly in `migrations/index.ts`, so they load the same way under ts-node, Jest and the compiled build.
- **Tables:** `users`, `refresh_tokens`, `migrations`.

```bash
npm run db:migrate               # apply pending migrations
npm run db:revert                # revert the most recent migration
npm run db:show -w backend       # list applied/pending migrations
npm run db:generate -- AddProfiles   # diff entities → new migration file
                                     # then add the class to migrations/index.ts
npm run db:seed                  # fictional demo accounts (dev only)
```

By default the API also applies pending migrations on startup (`DB_MIGRATIONS_RUN=true`).

To reset the local database, stop the API, delete `backend/data/sparkconnect.sqlite` and run `npm run db:migrate` again.

> ⚠️ Because sql.js holds the database in memory, **only one process should write to the file at a time**. Stop `npm run dev` before running `db:migrate`, `db:revert` or `db:seed` against the same file. Otherwise the API's next save will overwrite the other process's changes.

## Development commands

All commands run from the repository root.

| Command                | What it does                                               |
| ---------------------- | ---------------------------------------------------------- |
| `npm install`          | Install dependencies for both workspaces                   |
| `npm run setup`        | Create `.env` files (never overwrites existing ones)       |
| `npm run dev`          | API (watch mode) + Vite dev server, concurrently           |
| `npm run dev:backend`  | API only                                                   |
| `npm run dev:frontend` | Web app only                                               |
| `npm run build`        | Production builds (`backend/dist`, `frontend/dist`)        |
| `npm start`            | Run the built API (`node backend/dist/main`)               |
| `npm run lint`         | ESLint (type-aware for the backend), zero warnings allowed |
| `npm run typecheck`    | `tsc` for both apps                                        |
| `npm test`             | Backend unit + e2e tests, then frontend tests              |
| `npm run verify`       | lint → typecheck → test → build (use before committing)    |
| `npm run format`       | Prettier                                                   |

## Testing

```bash
npm test                 # everything
npm run test:backend     # Jest: unit (src/**/*.spec.ts) + e2e (backend/test/*.e2e-spec.ts)
npm run test:frontend    # Vitest + Testing Library (jsdom)
```

**Backend e2e tests** start the real `AppModule` through the same `configureApp()` used in production. Each suite gets a fresh in-memory SQLite database with the real migrations applied, so no files are created. They cover:

- Registration: success, response shape, cookie attributes, bcrypt storage, refresh-token hashing, duplicate email (case and whitespace insensitive), field-level validation, unknown properties, malformed JSON.
- Login: success, wrong password, unknown email (same generic error), suspended account.
- Protected endpoints: missing, malformed, forged, expired and wrong-type tokens; suspension takes effect immediately.
- Refresh: rotation, restoring access after an access token expires, missing or unknown cookie, the benign concurrent race, exactly one winner among simultaneous refreshes, reuse detection revoking the whole session, expired refresh tokens, inactive accounts.
- Logout: revocation, idempotency, per-device scope, `logout-all`.
- Platform: health check, 404 error shape, CORS allow-list, security headers, auth rate limiting (429) and its scope.

**Frontend tests** use a fake `fetch` backend and the real route table. They cover:

- Zod schemas.
- `SessionManager`: tokens kept in memory only, single-flight refresh, retry after a superseded token, expiry vs. network errors, proactive refresh, cross-tab logout.
- `ApiClient`: refresh and retry on 401, one refresh shared across concurrent requests, failure handling.
- Login and registration forms: inline validation, focus management, password toggles, server error mapping, submit/loading states.
- Route behaviour: protected and guest-only redirects, return to the originally requested page, session restoration with its loading state, session-expired notice, logout and logout-all, 404.

## Authentication architecture

```
Browser (React)                                   API (NestJS)
───────────────                                   ────────────
SessionManager (memory only)                      AuthController
  accessToken, user                                 POST /auth/register   ─┐ strict per-IP
  refresh(): single-flight + Web Lock               POST /auth/login      ─┘ rate limit
  proactive refresh 60 s before expiry              POST /auth/refresh    (cookie)
ApiClient                                           POST /auth/logout     (cookie, idempotent)
  Authorization: Bearer <access JWT>                POST /auth/logout-all (bearer)
  on 401 ACCESS_TOKEN_* → refresh once → retry    JwtAuthGuard (global, opt-out via @Public)
HTTP-only cookie sc_refresh (Path=/api/v1/auth)   RefreshTokenService (rotation, reuse detection)
```

**Access tokens**

- HS256 JWTs carrying `sub` (user id), `typ: "access"`, `iss`, `aud` and `exp`. They expire after 15 minutes by default.
- The frontend keeps them **only in memory**, never in `localStorage`, `sessionStorage` or a readable cookie.
- The global guard verifies the signature, expiry, issuer, audience and token type. It then reloads the user, so a suspended or deleted account loses access immediately.

**Refresh tokens**

- **Format:** opaque 256-bit random strings. Only their SHA-256 hash is stored, so a database leak does not reveal usable tokens.
- **Families:** every sign-in starts a token _family_, which represents the session on that device.
- **Cookie:** delivered as an `HttpOnly` cookie with `SameSite=Strict` (configurable) and `Secure` in production. The cookie is scoped to `Path=/api/v1/auth`, so the browser never sends it to other endpoints.
- **Rotation:** each `POST /auth/refresh` revokes the presented token through an atomic conditional `UPDATE` and issues a successor in the same family. Only one of several simultaneous requests can win.
- **Reuse detection:** a token that was already rotated may be presented again.
  - Within `REFRESH_TOKEN_REUSE_GRACE_SECONDS`, this is treated as a benign race, for example two tabs refreshing at once. The response is `401 REFRESH_TOKEN_SUPERSEDED`, the session is **not** revoked, and the cookie is **not** cleared, because the browser already holds the newer token.
  - After the window, it is treated as theft. The **whole family is revoked** (`REFRESH_TOKEN_REUSED`), signing out both the attacker and the legitimate device.
- **Revocation:**
  - `logout` revokes the current family and clears the cookie.
  - `logout-all` revokes every family belonging to the user.
  - Expired tokens are revoked when they are presented.
  - A refresh for a suspended or deactivated account revokes the family.

**Session restoration and concurrent refreshes (frontend)**

- On page load `AuthProvider` calls `session.restore()`, which sends one `POST /auth/refresh`.
  - While it runs, route guards show a loading screen instead of redirecting.
  - If it succeeds, the user and access token are stored in memory.
  - If it returns 401, the user is treated as signed out.
- `refresh()` is single-flight, so concurrent callers share one request. React StrictMode's double effects also produce only one request.
- The refresh runs inside a Web Lock (`navigator.locks`), so two tabs never rotate at the same moment.
- A `SUPERSEDED` response is retried once, because the browser already has the newer cookie.
- If the API returns 401 with an `ACCESS_TOKEN_*` code, the API client refreshes once and retries the original request.
- A failed refresh clears the session, and the user is sent to `/login` with a "session ended" notice.
- Network and server errors never sign the user out on their own.
- Signing out is propagated to other open tabs through a `BroadcastChannel`.

**Other protections**

- **Passwords:** hashed with bcryptjs (cost 12). The policy is 8+ characters, at most 72 UTF-8 bytes (bcrypt's input limit), and at least one letter and one digit. Login with an unknown email still runs a dummy bcrypt comparison, so response timing doesn't reveal which emails are registered.
- **Normalisation:** emails are trimmed and lower-cased before validation, storage and lookup. Names are trimmed and their internal whitespace collapsed.
- **Validation:** DTOs use a whitelist, and unknown properties are rejected.
- **Error responses:** every error has the same shape:
  ```json
  { "statusCode": 401, "error": "Unauthorized", "code": "ACCESS_TOKEN_EXPIRED",
    "message": "Access token has expired", "details": [...], "path": "/api/v1/users/me",
    "timestamp": "…" }
  ```
  Clients should branch on `code`. Unexpected errors return a generic 500 and are logged on the server.
- **Response safety:** password and refresh-token hashes can't leak in responses. Users are serialised through an explicit allow-list (`UserResponseDto.fromEntity`), and the password column is excluded from default selects. Tests assert that no response contains them.
- **Rate limits:**
  - General: 120 requests per minute per IP.
  - Register and login: 10 per minute per IP per endpoint.
  - Refresh uses only the general limit, because it runs on every page load and its token can't be guessed.
- **HTTP hardening:** Helmet security headers, a CORS allow-list with credentials, the `x-powered-by` header disabled, and a 100 kB JSON body limit.

## API overview

All routes are prefixed with `/api/v1`. Full schemas are in Swagger at `/api/docs` (OpenAPI JSON at `/api/docs/openapi.json`).

| Method | Path               | Auth   | Description                                    |
| ------ | ------------------ | ------ | ---------------------------------------------- |
| GET    | `/health`          | public | API and database status                        |
| POST   | `/auth/register`   | public | Create account → access token + refresh cookie |
| POST   | `/auth/login`      | public | Sign in → access token + refresh cookie        |
| POST   | `/auth/refresh`    | cookie | Rotate cookie → new access token               |
| POST   | `/auth/logout`     | cookie | End current session (204, idempotent)          |
| POST   | `/auth/logout-all` | bearer | End all sessions for the user (204)            |
| GET    | `/users/me`        | bearer | Current user                                   |

## Design notes

- **Style:** a soft pink (`blush`) and violet (`iris`) palette, defined as Tailwind 4 theme tokens in `frontend/src/index.css`. Surfaces use subtle radial "aurora" gradients and rounded glass-like cards.
- **Assets:** no web fonts, stock photos or third-party art. The UI uses system font stacks, and every illustration (logo, chat-bubble hero, 404 plane) is an original inline SVG.
- **Responsive layout:** the auth pages are a split screen on large displays and a single column on phones. Signed-in pages have a top navigation bar on desktop and a floating tab bar on mobile.
- **Accessibility:**
  - Form fields have labels and use `aria-invalid` and `aria-describedby` for errors and hints.
  - On a failed submit, focus moves to the first invalid field.
  - Password toggles use `aria-pressed` and `aria-controls`.
  - Errors are announced with `role="alert"` and loading states with `role="status"`.
  - There is a skip-to-content link, and `prefers-reduced-motion` is respected.

## Known limitations

- **Single-process SQLite (sql.js).** The whole database is kept in memory and rewritten to disk after each write.
  - This is fine for development and small deployments, but it does not support several API processes or concurrent writers.
  - For heavier use, switch `type: 'sqljs'` to `better-sqlite3` in `backend/src/database/typeorm-options.ts`. That requires a native build or prebuilt binaries. Alternatively, move to PostgreSQL; the entities and migrations are written to be portable.
- **Access tokens are stateless.** After logout, an access token that was already issued stays valid until it expires (15 minutes or less), although the session can no longer be refreshed. A suspended account loses access at once, because the guard reloads the user on every request.
- **In-memory rate limiting.** Counters reset when the API restarts and are not shared between instances. Behind a reverse proxy, set `TRUST_PROXY` so the real client IP is used.
- **Registration reveals whether an email exists.** `EMAIL_ALREADY_REGISTERED` makes that visible, which is a deliberate usability trade-off; login does not reveal it. Rate limiting reduces bulk probing.
- **Account management is minimal.** Email verification, password reset, changing passwords, editing the profile and age verification are not implemented. Password reset and email verification need an email channel, which is out of scope while the app must work offline. Adult status is confirmed only by a statement at sign-up.
- **No CSRF token.** Cookie-authenticated endpoints (`refresh`, `logout`) rely on `SameSite=Strict`, the cookie's path scope, CORS and JSON-only bodies. If you deploy with `COOKIE_SAME_SITE=none`, for example with the API and web app on different sites, add an explicit CSRF defence.
- **Cross-tab coordination.** It relies on the Web Locks API and BroadcastChannel, which all current browsers support. Older browsers fall back to the server-side grace window.
- **Dependency advisories.** `npm audit` reports moderate advisories in `glob` and `minimatch`, pulled in by the build and test tooling (Jest, Nest CLI, TypeORM CLI). They don't ship in the runtime API or the web bundle, and fixing them requires major-version upgrades of those tools.
- **Pinned major versions.** The project uses the latest releases of proven major versions (NestJS 11, TypeORM 0.3, TypeScript 5.9, Vite 7, ESLint 9), not the newest majors. ESLint 9 has reached end of support. Upgrading is planned as separate, isolated work.
- **No browser end-to-end suite in the repository yet.** Playwright is expected in the target environment and is the natural next step.
