# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Development philosophy
- Prefer simple solutions over clever ones.
- Write code that is clear and self-explanatory.
- Build with the long term in mind.
- Build only what the current step needs. Don't add hooks, statuses, tables or flags for features that aren't built yet: the feature that needs them adds them.

# Stack
- npm workspaces monorepo: `apps/frontend`, `apps/backend`, `packages/shared`, `tools/models`
- Frontend: Vue 3 + TypeScript + Vite, Vue Router, Pinia
- Tailwind CSS v4 + shadcn-vue (reka-ui primitives), icons from `@lucide/vue`
- Clerk for auth (`@clerk/vue`, themed with `@clerk/ui`; `@clerk/express` in the backend)
- Backend: Node + TypeScript + Express 5, Zod, Drizzle ORM on PostgreSQL (`pg` driver) with versioned migrations
- Vitest for unit tests: `@vue/test-utils` (jsdom) in the frontend, Supertest + PGlite (in-memory Postgres) in the backend. Playwright for e2e
- ESLint for linting, Prettier for formatting

# Commands
Run these from the repo root, on Node 24: `.nvmrc` pins it for nvm (`nvm install` the first time, then `nvm use`) and for CI. `engines` still accepts `^22.18.0 || >=24.12.0`. `dev`, `build` and `preview` forward to the frontend; `type-check`, `lint` and `test:unit` run in every workspace that has the script.

- `npm run dev`: Vite dev server on http://localhost:5173. Extra args go to Vite, e.g. `npm run dev -- --port 5174`. It proxies `/api` to the backend on port 3000.
- `npm run dev:backend`: the API on http://localhost:3000 (`node --watch`), reading `apps/backend/.env`. It needs the database running: `docker compose up -d --wait` (Docker Desktop must be running), then `npm run db:migrate` and `npm run db:seed` (the species list; safe to run again) the first time.
- `npm run build`: frontend type-check and production build, run in parallel.
- `npm run test:unit -- HealthBadge`: run test files whose path matches, in every workspace (workspaces without a match still pass). `npm run test:unit -- -t "renders healthy"` filters by test name.
- `npm run test:e2e -w @leaf-node/frontend`: Playwright in Chromium, with the browser showing. `test:e2e:all-browsers` adds Firefox and WebKit, for a check before a release. Extra args go to Playwright, e.g. `npm run test:e2e -w @leaf-node/frontend -- e2e/photos.spec.ts`. It reuses the dev servers on 5173 and 3000 or starts them. Run `npx playwright install` first. It needs the database running and migrated, and the Clerk keys in both env files: `e2e/global.setup.ts` creates a test user (`leaf-node-e2e+clerk_test@example.com`) in the Clerk dev instance if missing, and gives it a profile by sending a signed `user.created` event to the local webhook route. Tests sign in with `@clerk/testing` through `e2e/support/collector.ts`; after a `page.goto`, wait for Clerk's session before calling the API from the page.
- `npm run jobs:run -- <job name>` (e.g. `clean-up-photo-uploads`): run a background job once, now, against `DATABASE_URL`, without the API running.
- `npm run api:document`: rewrite `apps/backend/openapi.json`, the API's OpenAPI document, after changing a route or a schema in `packages/shared`. Commit it: a unit test fails while it's out of date.
- `npm run models:prepare`: rebuild the greenhouse's 3D plant models from `assets/models-source/` into `apps/frontend/src/assets/models/` (the `tools/models` workspace). Run it only when the source models or the palette change, and commit the output.
- `npm run format`: Prettier over the whole repo (no semicolons, single quotes, 100 columns). `.prettierignore` skips Markdown, whose tables Prettier would re-pad on every edit, and generated files, kept exactly as written (the Drizzle migrations, the prepared 3D models, the shadcn-vue primitives in `components/ui/` and `openapi.json`). `npm run format:check` only reports files that aren't formatted.
- `npm run db:generate -- --name <change>`: write a migration for changes to `apps/backend/src/db/schema.ts`. `npm run db:migrate` applies pending migrations to `DATABASE_URL`. Migrations in `apps/backend/drizzle/` are generated: commit them, never edit them.
- `npm install <pkg> -w @leaf-node/frontend` (or `@leaf-node/backend`, `@leaf-node/shared`): add a dependency to one workspace.
- `npx shadcn-vue@latest add <name>` (from `apps/frontend`): add a shadcn-vue component.

# Architecture
Four workspaces: `apps/frontend` (the Vue app), `apps/backend` (the Express API), `packages/shared` (the API contract: the Zod schemas and types of its requests and answers, such as the `GET /api/me` response) and `tools/models` (the script that prepares the 3D plant models). Only the contract goes in `shared`: shapes, allowed values and input limits. Business rules and permissions stay in the backend, and the frontend gets their results through the API, as it gets the photo limit with a plant's photos. The frontend writes its own form checks (`lib/formText.ts`) and small helpers against those limits, with the same messages as the API. Forms show the API's field errors through `useServerErrors` and `FormField`'s `serverError`, never VeeValidate's `setErrors`, which drops them the next time it checks the form. Workspace packages are used as TypeScript source (`exports` points at `src/index.ts`), so nothing needs building. Each app has its own gitignored env file, with a committed `.env.example`: `apps/frontend/.env.local` and `apps/backend/.env`.

**Routing and layouts** (`src/router/index.ts`): pages are grouped under sibling parent routes that all sit at `/`, and the parent decides the layout: `AppLayout` (header, centered content, footer), `GreenhouseLayout` (header plus full-bleed stage, no footer) or `AuthLayout` (centered card, no nav). Put a new page in the group whose layout it needs. Views are lazy-loaded, `meta.title` becomes `document.title`, and the 404 catch-all renders inside `AppLayout`. The main nav is `mainNav` in `components/layout/navigation.ts`; each item's `matches` path prefixes decide when it shows as active.

**Auth (Clerk)**: Clerk handles sign-up, sign-in, sign-out and sessions only. `main.ts` registers `clerkPlugin` and throws at startup if `VITE_CLERK_PUBLISHABLE_KEY` is missing. The key is in `apps/frontend/.env.local` (gitignored).
- `/sign-in` and `/sign-up` are catch-all routes (`sign-in/:pathMatch(.*)*`) because Clerk's `<SignIn path="/sign-in">` and `<SignUp path="/sign-up">` route their own sub-steps. The router paths, those `path` props and the plugin's `signInUrl`/`signUpUrl` must match.
- Clerk navigates through Vue Router (`routerPush`/`routerReplace`). Those callbacks must not return the navigation promise (`(to) => void router.push(to)`): Clerk's `setActive` awaits them before it publishes the new session, and the route guard waits for that session, so returning the promise deadlocks sign-in. `scrollBehavior` skips `#/…` hashes because Clerk keeps state in them.
- The sign-in and sign-up headings come from `localization` in `main.ts`, not from the view files. Other Clerk styling goes in `appearance.elements` there, as Tailwind classes.
- `@clerk/vue` v2 uses `<Show when="signed-in">` / `<Show when="signed-out">`, not `<SignedIn>`/`<SignedOut>`. `AppHeader` swaps the Sign in/Sign up buttons for `UserMenu`. Sign out through `useSignOut()`, which lands on Discover.
- Run the Clerk CLI as `npx -y clerk@latest <command>` from `apps/frontend` or `apps/backend` (e.g. `doctor`, `env pull`). Don't install it globally or run `clerk init` again: the project is already linked to its Clerk app, through the git remote.

**Profiles and route guards**: profiles live in our PostgreSQL, linked by Clerk user ID, and nothing goes in Clerk metadata. Only the `user.created` webhook creates them (`apps/backend/src/routes/webhooks.ts`): never add another way. Routes are private unless their `meta.public` is `true`, so mark new public pages. `router.beforeEach` loads the Pinia `profile` store (`stores/profile.ts`, which caches `GET /api/me` per Clerk user), and `decideAccess()` in `router/access.ts` decides: signed out goes to `sign-in` with a `redirect_url`, and signed in without a profile goes to `setting-up`, which polls until the webhook has run. Sign-up goes through `setting-up` too (`useAfterSignUpUrl`). Only follow a `redirect_url` through `continueTo()`, which drops other origins.

**Backend** (`apps/backend`): `src/server.ts` validates the env with Zod (`src/env.ts`), connects Drizzle and starts `createApp()` (`src/app.ts`), which mounts `clerkMiddleware` (`authorizedParties: [FRONTEND_ORIGIN]`), the webhook router and `GET /api/me`. Read the session with `getAuth(req)`. The webhook route parses its body with `express.raw()`, because `verifyWebhook` checks the signature over the raw bytes: never put `express.json()` in front of it. Every answer goes through a sender from `responder()` (`routes/responder.ts`), which parses it with its schema from `@leaf-node/shared` and takes the HTTP code from the route's table, such as `{ saved: 201, invalid: 400 }`; the guards (`requireProfile`, `requireCollector`, `requireOwnedPlant`) send theirs the same way. Node runs the TypeScript directly (type stripping, no build step), so relative imports need `.ts` extensions and only erasable syntax works: no enums, namespaces or parameter properties.

**OpenAPI document**: the contract for the API's clients, written code-first by zod-openapi (`src/openapi/document.ts`) as OpenAPI 3.1. Each router file exports its operations beside its handlers (`plantsPaths` in `routes/plants.ts`): the schemas it parses, and `documentAnswers(sender, guard)` for its answers, so each HTTP code lists exactly what's sent with it. Shapes get component names with Zod's `.meta({ id })` on the schema in `packages/shared`; every answer sent with an error code needs one, so generated clients get a check for it. Rules JSON Schema can't express (refinements, trimming) are described in words with `.meta({ description })`. Answers stay open to new fields and requests stay closed. Add a new route to its router's paths: a test fails while the document and the routes disagree.

**Photos and background jobs**: photo files go only through the `PhotoStorage` interface (`apps/backend/src/photoStorage/`). v1's `PostgresPhotoStorage` keeps the bytes in `photo_files`; an S3 version replaces it after v1, chosen in `server.ts`. Nothing outside that folder and `routes/photoFiles.ts` may rely on the bytes being in PostgreSQL: rows store a storage key, never a URL. Uploads take three steps (request an address, send the file, confirm), and `src/photos.ts` locks the plant's row for every change to its photos. The browser converts HEIC and re-saves every image to strip location data (`apps/frontend/src/lib/preparePhoto.ts`); the server doesn't strip metadata in v1. Background jobs use pg-boss in the API process (`src/jobs/queue.ts`): add a job to `JOBS` in `src/jobs/index.ts`.

**Styling**: Tailwind v4 is configured in CSS (`src/assets/main.css`; there is no `tailwind.config`). Raw brand tokens (`--forest-*`, `--ivory`, `--ink`, `--amber`, and the `--healthy`/`--at-risk`/`--attention`/`--offline` health colors) map onto shadcn's semantic variables (`--primary`, `--card`, …). `@theme inline` exposes both as utilities (`bg-forest-900`, `text-ink`, `bg-primary`). Clerk's UI uses the `@clerk/ui` shadcn theme, which reads the same variables, so palette changes restyle it too. The app is light-only: `dark:` applies only under a `.dark` ancestor.

**Components**: `components/ui/` holds shadcn-vue primitives generated by the CLI (config in `apps/frontend/components.json`); regenerate or wrap them instead of rewriting them. `components/common/` holds props-only building blocks, `components/layout/` the app chrome, and `listings/`, `plants/`, `greenhouse/` the domain components. `cn()` from `@/lib/utils` re-exports the `cn` package, a clsx + tailwind-merge drop-in, so a class passed later overrides a conflicting one.

**Data**: accounts, plants, photos and the greenhouse use the API. Pages for features not built yet (Discover, Following, Wishlist and collector profiles) still show sample data from `src/data/placeholder.ts`, typed by the view models in `src/types/`; each feature replaces its sample data when it's built. Backend calls go through `src/api/`: `apiFetch()` adds the Clerk session token and calls the relative `/api/...` path, which the Vite dev server proxies to the backend.

**TypeScript and tests**: `noUncheckedIndexedAccess` is on in every workspace, so indexed lookups are `T | undefined`. Unit tests are `*.spec.ts` files in a `__tests__/` folder next to the code they test. Frontend tests are type-checked through `tsconfig.vitest.json`, separately from app code, and e2e specs are in `apps/frontend/e2e/`. Backend tests run the Express app with Supertest against PGlite with the real migrations (`src/testing/database.ts`). `vi.mock('@clerk/express', () => import('../../testing/fakeClerk.ts'))` replaces Clerk's auth with an `x-test-clerk-user-id` header, and `src/testing/webhooks.ts` signs webhook payloads. Tests never call Clerk. `src/testing/fixtures.ts` has the shared setup: the test app, `as()` to sign a request in, a test species and the test collectors. Input rules are tested in full in `packages/shared`; a route test keeps one invalid case to show the route uses the schema.

# Product docs
The plan lives in `apps/frontend/src/docs/`, and it's the only full copy: the product specification (`Leaf_Node_Specification.md`), the feature list (`features.md`), and each feature's spec with its build steps and checklists (`feature-<name>.md`, for example `feature-Virtual_Greenhouse.md`). Before working on a step, read the specification and the feature's spec. Change requirements and steps in the docs, in the same PR as the code they describe.

# Tracking (Linear)
Linear (team **Leaf Node**, key `LEA`, through the `mcp__linear__*` tools) tracks status only. Each feature is a project, and each step is an issue titled `<Feature> Step N — <step name>`, whose description is the step's goal and a link to its feature's spec. The step's heading in the spec ends with its issue ID: `### Step 4 — Arranging plants in 3D (LEA-20)`.

- **Starting a step**: move its issue to In Progress, and start the branch name with the issue ID: `lea-20-greenhouse-step-4-arranging-plants`.
- **In the step's commit**: tick its checklist items in the spec, and add the step to the feature's "Where things stand".
- **Opening the PR**: put `Closes LEA-<n>` in the description. Linear's GitHub automation moves the issue to In Review when the PR opens and to Done when it merges.
- **Writing a feature spec**: write it just before the feature starts, in about a page: a summary, the requirements the product specification doesn't already cover, and steps with a goal, a checklist and "Done when". Decide each step's design when planning that step, against the code. Create one issue per step (check `list_issues` first so none is duplicated), and set the project's description to the feature's one-paragraph description and a link to the spec.

# Conventions
- Always use the Composition API with `<script setup>`. Never use the Options API.
- Use `defineProps` with full type definitions — either the object form (type, required, validator) or the type-based generic syntax (`defineProps<T>()`). Never use string-only prop arrays.
- Use `defineEmits` to declare all emitted events. Never emit undeclared events.
- Use composables (`use*` functions) to extract reusable stateful logic. Never duplicate reactive logic across components.
- Use Pinia for state management. Vuex is in maintenance mode and should not be used for new projects.
- Fetch data through a dedicated API layer or composable. Never call `fetch` directly inside components.
- Never store derived data in `ref` or `reactive`. Use `computed()` instead. Use `watch` only for side effects, never for deriving values.
- Use `provide/inject` sparingly — only for deeply nested, rarely-changing data. Never use it as a general state manager.
- Use Vue Router's named routes for navigation. Never hardcode paths in `router.push()` or `<RouterLink>`. Exception: Clerk's `path` prop and `signInUrl`/`signUpUrl` options take path strings.
- Always use multi-word PascalCase component names (e.g. `TodoItem`, not `Item`) to avoid conflicts with HTML elements. Exception: the shadcn-vue primitives in `src/components/ui/` (`Button`, `Card`, …), which ESLint allows.
- Never use `v-if` on the same element as `v-for`. Filter the list in a `computed()` property instead.

# Verification
After making all changes, always run the following checks and fix any issues before considering work complete:

1. **Format**: `npm run format` (Prettier, which rewrites files)
2. **Lint**: `npm run lint` (ESLint with `--fix`, so it rewrites files)
3. **Type check**: `npm run type-check` (`vue-tsc --build`. Plain `vue-tsc --noEmit` checks nothing here, because `tsconfig.json` only holds project references)
4. **Tests**: `npm run test:unit` (Vitest)

GitHub Actions (`.github/workflows/ci.yml`) runs lint, type-check, unit tests and the production build (which also runs the greenhouse models check) as parallel jobs, on every pull request and push to `main`. It fails if lint's `--fix` changes any file. The `main` ruleset requires all four jobs by their exact names (`lint`, `type-check`, `unit-tests`, `build`): rename a job only together with the ruleset. CI doesn't check formatting, so run `npm run format` before every commit. E2E tests don't run in CI.
