# Leaf Node

A web app for rare-plant collectors: a marketplace, a personal plant collection, and a 3D virtual greenhouse with live sensor readings.

This repo is an npm workspaces monorepo:

```
apps/
  frontend/     Vue 3 + TypeScript + Vite + Tailwind v4 + shadcn-vue
  backend/      Node + TypeScript + Express + Drizzle ORM on PostgreSQL
packages/
  shared/       Zod schemas and types shared by both apps
tools/
  models/       Prepares the greenhouse's 3D plant models
```

The product plan (the specification, the feature list and each feature's build steps) is in `apps/frontend/src/docs/`.

## Getting started

You need Node 24 (`.nvmrc` pins it: run `nvm install` the first time, then `nvm use`; `engines` still accepts `^22.18.0 || >=24.12.0`), Docker Desktop (it runs the database) and access to the project's Clerk application. Run commands from the repo root unless a step says otherwise.

### 1. Install

```sh
npm install
```

### 2. Environment files

Each app reads its own gitignored env file, and the committed `.env.example` next to it lists every variable. Never commit the real files.

| File | Variables |
|---|---|
| `apps/frontend/.env.local` | `VITE_CLERK_PUBLISHABLE_KEY` |
| `apps/backend/.env` | `DATABASE_URL`, `CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`, `CLERK_WEBHOOK_SIGNING_SECRET`, `PORT`, `FRONTEND_ORIGIN` |

The Clerk CLI writes the development keys for you. Sign in and link the project once, then pull the keys into each app:

```sh
cd apps/frontend
npx clerk@latest auth login
npx clerk@latest link
npx clerk@latest env pull                # writes .env.local

cd ../backend
cp .env.example .env
npx clerk@latest env pull --file .env    # fills in CLERK_PUBLISHABLE_KEY and CLERK_SECRET_KEY
```

The webhook signing secret comes in step 4. The backend checks its variables at startup and names any that are missing or malformed.

### 3. Database

PostgreSQL runs in Docker. `compose.yaml` starts PostgreSQL 19 on localhost:5432 with the user, password and database that the default `DATABASE_URL` in `apps/backend/.env.example` expects.

Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) once, for example with `brew install --cask docker-desktop` (it asks for your Mac password), then open it and accept its terms. Docker Desktop has to be running whenever you work on the backend.

Start the database, create the tables from the versioned migrations in `apps/backend/drizzle/`, then load the species list that collectors pick from when they add a plant:

```sh
docker compose up -d --wait   # starts PostgreSQL and waits until it's ready
npm run db:migrate
npm run db:seed               # safe to run again: it adds and updates, never duplicates
```

The data lives in a Docker volume, so it survives restarts. `docker compose stop` stops the database, and `docker compose down -v` also deletes its data. To use another PostgreSQL instead, point `DATABASE_URL` at it.

### 4. Clerk webhooks

Profiles are created when Clerk sends the `user.created` webhook, so Clerk needs a public URL that reaches your backend. The Clerk CLI relays webhooks to your machine:

```sh
# Once: create a relay token. Reusing it keeps the relay URL the same, so keep it (privately).
npx clerk@latest webhooks token

# Each time you develop, in its own terminal:
npx clerk@latest webhooks listen --token <your c_ token> --forward-to http://localhost:3000/api/webhooks/clerk
```

`listen` prints the relay URL (`https://webhooks.clerk.com/in/c_…/`). Point Clerk at it once:

1. In the Clerk Dashboard, open the development instance's **Webhooks** page and select **Add Endpoint**.
2. Enter the relay URL as the endpoint URL and subscribe to the `user.created` event.
3. Create the endpoint, then copy its **Signing Secret** (`whsec_…`) into `apps/backend/.env` as `CLERK_WEBHOOK_SIGNING_SECRET`.

To use your own tunnel instead, expose port 3000 (for example with `ngrok http 3000`) and use the HTTPS URL it gives you, followed by `/api/webhooks/clerk`, as the endpoint URL.

### 5. Run

In two more terminals:

```sh
npm run dev:backend   # API on http://localhost:3000
npm run dev           # app on http://localhost:5173
```

The Vite dev server forwards `/api` requests to the backend, so the browser only talks to `localhost:5173`. The backend only accepts sessions from `FRONTEND_ORIGIN`: if you open the app on another origin (another port, `127.0.0.1`, or `npm run preview`), change `FRONTEND_ORIGIN` to match.

### 6. Try the sign-up flow

1. Open http://localhost:5173/sign-up and create an account.
2. A "Setting up your account" screen shows until the webhook has created your profile, usually a few seconds, then the app moves on by itself. The `webhooks listen` terminal shows the `user.created` delivery, and the backend logs `Created profile for Clerk user user_…`.
3. Look at the new row: `docker compose exec postgres psql -U leaf_node -c 'select * from profiles'`.
4. Sign out from the account menu. You land on Discover.
5. Open http://localhost:5173/collection. You're sent to sign in, then brought back to the collection. Signing in from another browser works the same way.

Accounts created while no webhook endpoint was set up never get a profile, so they wait on the setting-up screen. In development, delete them in the Clerk Dashboard and sign up again.

## Commands

Run from the repo root. "All workspaces" means each workspace that has the script.

```sh
docker compose up -d --wait  # start the database (Docker Desktop must be running)
npm run dev                  # frontend dev server; extra args go to Vite: npm run dev -- --port 5174
npm run dev:backend          # backend, restarting when files change
npm run build                # frontend type-check + production build
npm run type-check           # all workspaces
npm run lint                 # all workspaces, applying fixes
npm run format               # Prettier over the whole repo; format:check only reports
npm run test:unit            # all workspaces; filter by file name: npm run test:unit -- webhooks
npm run db:generate -- --name <change>   # write a migration for changes to apps/backend/src/db/schema.ts
npm run db:migrate           # apply pending migrations to DATABASE_URL
npm run db:seed              # load or update the species list
npm run jobs:run -- <job name>           # run a background job once, e.g. clean-up-photo-uploads
npm run api:document         # rewrite apps/backend/openapi.json, the API's OpenAPI document
npm run models:prepare       # rebuild the 3D plant models from assets/models-source/
npm run test:e2e -w @leaf-node/frontend  # Playwright in Chromium (run `npx playwright install` first)
npm run test:e2e:all-browsers -w @leaf-node/frontend  # adds Firefox and WebKit, before a release
```

## How accounts work

- **Clerk** handles sign-up, sign-in, sign-out and sessions: `@clerk/vue` in the frontend, and `@clerk/express` in the backend, whose middleware tells every request whether a collector is signed in and who they are.
- **Profiles** live in our PostgreSQL `profiles` table, linked to the Clerk user ID. Only the `user.created` webhook (`POST /api/webhooks/clerk`) creates them: it verifies the signature first, and repeat deliveries change nothing. Nothing is stored in Clerk metadata.
- **Who am I:** `GET /api/me` answers `{ "status": "signed-out" }` (with a 401), `{ "status": "profile-pending" }`, or `{ "status": "ready", "profile": { … } }`. The response schema lives in `packages/shared`, and every route is described in the API's OpenAPI document, `apps/backend/openapi.json`.
- **Route guards:** routes are private unless their `meta.public` is set. Signed-out visitors go to `/sign-in` and come back afterwards. Collectors whose profile doesn't exist yet wait on `/setting-up`. The Pinia `profile` store keeps the who-am-I answer.

## Frontend structure (`apps/frontend/src`)

| Folder | Contents |
|---|---|
| `assets/main.css` | Tailwind entry and the theme tokens (brand palette mapped onto shadcn CSS variables) |
| `layouts/` | `AppLayout`, `GreenhouseLayout`, `AuthLayout` |
| `router/` | Routes, and the guard's access decisions (`access.ts`) |
| `stores/` | Pinia stores: `profile` (from `GET /api/me`), `collection` and `greenhouse` |
| `api/` | Backend calls, sent with the Clerk session token |
| `composables/` | Reusable logic, such as signing out |
| `components/ui/` | shadcn-vue primitives, generated by the CLI (`npx shadcn-vue@latest add <name>`) |
| `components/layout/` | App chrome: header, mobile nav, user menu, footer, wordmark |
| `components/common/` | Props-only building blocks: page header, health badge, empty state, avatar, placeholders |
| `components/listings/`, `plants/`, `greenhouse/` | Domain presentational components |
| `views/` | One file per route |
| `data/placeholder.ts` | Sample content for pages whose feature isn't built yet |
| `types/` | View-model types for that sample content |
| `docs/` | The product plan: the specification, the feature list and each feature's build steps |

Accounts, plants, photos and the greenhouse use the API. Discover, Following, Wishlist and collector profiles still show the sample content from `data/placeholder.ts` until their features are built.

## Backend structure (`apps/backend`)

| Path | Contents |
|---|---|
| `src/server.ts` | Entry point: checks the env, connects to PostgreSQL, starts the server |
| `src/app.ts` | The Express app: Clerk middleware, routes, JSON errors |
| `src/routes/` | One router per area: Clerk webhooks, who am I, profile and username, species, plants, photos, and the greenhouse |
| `src/db/schema.ts` | Drizzle table definitions |
| `src/seed/` | The starter species list and the script that loads it |
| `src/photoStorage/`, `src/jobs/` | Where photo files are stored, and background jobs (pg-boss) |
| `drizzle/` | Generated, versioned SQL migrations: commit them, don't edit them |
| `src/testing/` | Test helpers: an in-memory PostgreSQL (PGlite) with the real migrations, fake Clerk auth, webhook signing |

The backend runs its TypeScript directly on Node (type stripping), so there's no build step. The tests run the app with Supertest, with Clerk's auth mocked, so they never call Clerk.
