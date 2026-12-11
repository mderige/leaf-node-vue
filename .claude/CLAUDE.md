# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Development philosophy
- Prefer simple solutions over clever ones.
- Write code that is clear and self-explanatory.
- Build with the long term in mind.

# Stack
- npm workspaces monorepo: `apps/frontend`, `apps/backend`, `packages/shared`
- Frontend: Vue 3 + TypeScript + Vite, Vue Router, Pinia
- Tailwind CSS v4 + shadcn-vue (reka-ui primitives), icons from `@lucide/vue`
- Clerk for auth (`@clerk/vue`, themed with `@clerk/ui`; `@clerk/express` in the backend)
- Backend: Node + TypeScript + Express 5, Zod, Drizzle ORM on PostgreSQL (`pg` driver) with versioned migrations
- Vitest for unit tests: `@vue/test-utils` (jsdom) in the frontend, Supertest + PGlite (in-memory Postgres) in the backend. Playwright for e2e
- oxlint + ESLint for linting, Prettier for formatting

# Commands
Run these from the repo root (Node `^22.18.0 || >=24.12.0`). `dev`, `build` and `preview` forward to the frontend; `type-check`, `lint`, `format` and `test:unit` run in every workspace that has the script.

- `npm run dev`: Vite dev server on http://localhost:5173. Extra args go to Vite, e.g. `npm run dev -- --port 5174`. It proxies `/api` to the backend on port 3000.
- `npm run dev:backend`: the API on http://localhost:3000 (`node --watch`), reading `apps/backend/.env`. It needs the database running: `docker compose up -d --wait` (Docker Desktop must be running), then `npm run db:migrate` the first time.
- `npm run build`: frontend type-check and production build, run in parallel.
- `npm run test:unit -- HealthBadge`: run test files whose path matches, in every workspace (workspaces without a match still pass). `npm run test:unit -- -t "renders healthy"` filters by test name.
- `npm run test:e2e -w @leaf-node/frontend`: Playwright across Chromium, Firefox and WebKit. It reuses the dev servers on 5173 and 3000 or starts them, and runs headed unless `CI` is set. Don't set `CI` locally to run headless: it also serves the app with `vite preview` on port 4173, and the API only accepts sessions from `FRONTEND_ORIGIN` (5173 in `apps/backend/.env`), so every signed-in test fails with "The e2e collector has no profile". Run `npx playwright install` first. It needs the database running and migrated, and the Clerk keys in both env files: `e2e/global.setup.ts` creates a test user (`leaf-node-e2e+clerk_test@example.com`) in the Clerk dev instance if missing, and gives it a profile by sending a signed `user.created` event to the local webhook route. Tests sign in with `@clerk/testing` through `e2e/support/collector.ts`.
- `npm run jobs:run -- <job name>` (e.g. `clean-up-photo-uploads`): run a background job once, now, against `DATABASE_URL`, without the API running.
- `npm run format`: Prettier over each workspace's `src/` (no semicolons, single quotes, 100 columns). Some frontend files, like `router/index.ts`, aren't Prettier-clean, so to avoid unrelated diffs run `npx prettier --write <files>` on just the files you changed.
- `npm run db:generate -- --name <change>`: write a migration for changes to `apps/backend/src/db/schema.ts`. `npm run db:migrate` applies pending migrations to `DATABASE_URL`. Migrations in `apps/backend/drizzle/` are generated: commit them, never edit them.
- `npm install <pkg> -w @leaf-node/frontend` (or `@leaf-node/backend`, `@leaf-node/shared`): add a dependency to one workspace.
- `npx shadcn-vue@latest add <name>` (from `apps/frontend`): add a shadcn-vue component.

# Architecture
Three workspaces: `apps/frontend` (the Vue app), `apps/backend` (the Express API) and `packages/shared` (Zod schemas and types used by both, such as the `GET /api/me` response). Workspace packages are used as TypeScript source (`exports` points at `src/index.ts`), so nothing needs building. Each app has its own gitignored env file, with a committed `.env.example`: `apps/frontend/.env.local` and `apps/backend/.env`.

**Routing and layouts** (`src/router/index.ts`): pages are grouped under sibling parent routes that all sit at `/`, and the parent decides the layout: `AppLayout` (header, centered content, footer), `GreenhouseLayout` (header plus full-bleed stage, no footer), `AuthLayout` (centered card, no nav) or `AdminLayout` (own sidebar, under `/admin`). Put a new page in the group whose layout it needs. Views are lazy-loaded, `meta.title` becomes `document.title`, and the 404 catch-all renders inside `AppLayout`. The main nav is `mainNav` in `components/layout/navigation.ts`; each item's `matches` path prefixes decide when it shows as active.

**Auth (Clerk)**: Clerk handles sign-up, sign-in, sign-out and sessions only. `main.ts` registers `clerkPlugin` and throws at startup if `VITE_CLERK_PUBLISHABLE_KEY` is missing. The key is in `apps/frontend/.env.local` (gitignored).
- `/sign-in` and `/sign-up` are catch-all routes (`sign-in/:pathMatch(.*)*`) because Clerk's `<SignIn path="/sign-in">` and `<SignUp path="/sign-up">` route their own sub-steps. The router paths, those `path` props and the plugin's `signInUrl`/`signUpUrl` must match.
- Clerk navigates through Vue Router (`routerPush`/`routerReplace`). Those callbacks must not return the navigation promise (`(to) => void router.push(to)`): Clerk's `setActive` awaits them before it publishes the new session, and the route guard waits for that session, so returning the promise deadlocks sign-in. `scrollBehavior` skips `#/…` hashes because Clerk keeps state in them.
- The sign-in and sign-up headings come from `localization` in `main.ts`, not from the view files. Other Clerk styling goes in `appearance.elements` there, as Tailwind classes.
- `@clerk/vue` v2 uses `<Show when="signed-in">` / `<Show when="signed-out">`, not `<SignedIn>`/`<SignedOut>`. `AppHeader` swaps the Sign in/Sign up buttons for `UserMenu`. Sign out through `useSignOut()`, which lands on Discover.
- Run the Clerk CLI as `npx -y clerk@latest <command>` from `apps/frontend` or `apps/backend` (e.g. `doctor`, `env pull`). Don't install it globally or run `clerk init` again: the project is already linked to its Clerk app, through the git remote.

**Profiles and route guards**: profiles live in our PostgreSQL, linked by Clerk user ID, and nothing goes in Clerk metadata. Only the `user.created` webhook creates them (`apps/backend/src/routes/webhooks.ts`): never add another way. Routes are private unless their `meta.public` is `true`, so mark new public pages. `router.beforeEach` loads the Pinia `profile` store (`stores/profile.ts`, which caches `GET /api/me` per Clerk user), and `decideAccess()` in `router/access.ts` decides: signed out goes to `sign-in` with a `redirect_url`, and signed in without a profile goes to `setting-up`, which polls until the webhook has run. Sign-up goes through `setting-up` too (`useAfterSignUpUrl`). Only follow a `redirect_url` through `continueTo()`, which drops other origins.

**Backend** (`apps/backend`): `src/server.ts` validates the env with Zod (`src/env.ts`), connects Drizzle and starts `createApp()` (`src/app.ts`), which mounts `clerkMiddleware` (`authorizedParties: [FRONTEND_ORIGIN]`), the webhook router and `GET /api/me`. Read the session with `getAuth(req)`. The webhook route parses its body with `express.raw()`, because `verifyWebhook` checks the signature over the raw bytes: never put `express.json()` in front of it. Responses the frontend reads are parsed with the schemas from `@leaf-node/shared`. Node runs the TypeScript directly (type stripping, no build step), so relative imports need `.ts` extensions and only erasable syntax works: no enums, namespaces or parameter properties.

**Photos and background jobs**: photo files go only through the `PhotoStorage` interface (`apps/backend/src/photoStorage/`). v1's `PostgresPhotoStorage` keeps the bytes in `photo_files`; an S3 version replaces it after v1, chosen in `server.ts`. Nothing outside that folder and `routes/photoFiles.ts` may rely on the bytes being in PostgreSQL: rows store a storage key, never a URL. Uploads take three steps (request an address, send the file, confirm), and `src/photos.ts` locks the plant's row for every change to its photos. The browser converts HEIC and re-saves every image to strip location data (`apps/frontend/src/lib/preparePhoto.ts`); the server doesn't strip metadata in v1. Background jobs use pg-boss in the API process (`src/jobs/queue.ts`): add a job to `JOBS` in `src/jobs/index.ts`.

**Styling**: Tailwind v4 is configured in CSS (`src/assets/main.css`; there is no `tailwind.config`). Raw brand tokens (`--forest-*`, `--ivory`, `--ink`, `--amber`, and the `--healthy`/`--at-risk`/`--attention`/`--offline` health colors) map onto shadcn's semantic variables (`--primary`, `--card`, …). `@theme inline` exposes both as utilities (`bg-forest-900`, `text-ink`, `bg-primary`). Clerk's UI uses the `@clerk/ui` shadcn theme, which reads the same variables, so palette changes restyle it too. The app is light-only: `dark:` applies only under a `.dark` ancestor.

**Components**: `components/ui/` holds shadcn-vue primitives generated by the CLI (config in `apps/frontend/components.json`); regenerate or wrap them instead of rewriting them. `components/common/` holds props-only building blocks, `components/layout/` the app chrome, and `listings/`, `plants/`, `greenhouse/` the domain components. `cn()` from `@/lib/utils` re-exports the `cn` package, a clsx + tailwind-merge drop-in, so a class passed later overrides a conflicting one.

**Data**: apart from accounts, the UI is a static scaffold. Views import sample data from `src/data/placeholder.ts`, typed by the view models in `src/types/`, which will move to `packages/shared`. Backend calls go through `src/api/`: `apiFetch()` adds the Clerk session token and calls the relative `/api/...` path, which the Vite dev server proxies to the backend.

**TypeScript and tests**: `noUncheckedIndexedAccess` is on in every workspace, so indexed lookups are `T | undefined`. Unit tests are `*.spec.ts` files in a `__tests__/` folder next to the code they test. Frontend tests are type-checked through `tsconfig.vitest.json`, separately from app code, and e2e specs are in `apps/frontend/e2e/`. Backend tests run the Express app with Supertest against PGlite with the real migrations (`src/testing/database.ts`). `vi.mock('@clerk/express', () => import('../../testing/fakeClerk.ts'))` replaces Clerk's auth with an `x-test-clerk-user-id` header, and `src/testing/webhooks.ts` signs webhook payloads. Tests never call Clerk.

# Product docs
Linear is the source of truth for the product plan (see Tracking below). The docs in `apps/frontend/src/docs/` mirror it, so the plan can be read offline and in code review: the product specification and the feature list (imported below), and each feature's detailed spec with its build steps in `feature-<name>.md` (for example `feature-Virtual_Greenhouse.md`). Before working on a step, read its Linear issue and its feature's project overview (`get_issue`, `get_project`), and check the work against them.

@../apps/frontend/src/docs/Leaf_Node_Specification.md
@../apps/frontend/src/docs/features.md

# Tracking (Linear)
Work is tracked in the Linear team **Leaf Node** (key `LEA`), through the Linear MCP server (`mcp__linear__*` tools, user-scoped). **Linear is the source of truth; the docs mirror it and must always say the same thing.**

- **Projects**: each feature in `features.md` is a Linear project with the same name. Its overview holds the whole feature spec except the steps: User flow and UI overview from `features.md`, then everything in `feature-<name>.md` (Summary, Goals, Requirements, Technical and Not included as collapsible sections, and the Implementation Steps intro without the `### Progress` list). A feature with no spec yet holds its `features.md` entry and its section from `Leaf_Node_Specification.md`.
- **Issues**: each implementation step is one issue in its feature's project, titled `<Feature> Step N — <step name>` (e.g. `Virtual Greenhouse Step 4 — Arranging plants in 3D`). It holds the whole step except its heading and **Status** line: Goal, the full checklist, Depends on and Done when. Linear's status field replaces the Status line.
- **Links**: every Linear page starts with a note linking to its doc. Each doc has a `**Linear:**` link under its title, `features.md` has one under each feature, and each step has one under its **Status** line. These link lines exist only in the docs.
- **Keeping them in sync**: before starting a step, compare its issue and project overview with the doc. If they differ, Linear wins: update the doc on the same branch. Make any change to requirements, checklists or the plan (a step added, split, renamed or dropped) in Linear first, then in the doc, in the same session. Linear writes lists with `*` and `[X]`, so compare content, not formatting.
- **Starting a step**: move its issue to In Progress. Put the issue ID at the start of the branch name, keeping the usual naming after it: `lea-20-greenhouse-step-4-arranging-plants`.
- **While working**: tick each checklist item in the issue and in the doc together.
- **Opening the PR**: in the spec, set the step's **Status** to `In review` in the step's own commit, with no PR number, so the PR needs no separate status commit. Put `Closes LEA-<n>` in the description and move the issue to In Review.
- **Before merging**: when the project owner says the PR is ready to merge, close out the step in the PR itself, so `main` never needs a follow-up docs PR. Add one last commit to the step's branch that ticks the step in `### Progress`, sets its **Status** to `Completed (merged)`, sets the next step's **Status** to ready to start if nothing else blocks it, and updates "Where things stand". Make the same "Where things stand" update in the project overview at the same time. Every checklist item must already be ticked in the issue and the doc. If the PR changes again or isn't merged, revert that commit.
- **When the PR is merged**: Linear moves the issue to Done on its own, through `Closes LEA-<n>`. Check that it did. Pushing to a PR's branch can move the issue back to In Progress, and the merge fixes that.
- **Writing a new feature spec**: put its content into the project overview, create one full issue per step, add the `**Linear:**` links to the doc, and move the project from Backlog to In Progress when its first step starts.
- Before creating an issue, check with `list_issues` that it doesn't already exist.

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

1. **Lint**: `npm run lint` (oxlint, then ESLint; both run with `--fix`, so they rewrite files)
2. **Type check**: `npm run type-check` (`vue-tsc --build`. Plain `vue-tsc --noEmit` checks nothing here, because `tsconfig.json` only holds project references)
3. **Tests**: `npm run test:unit` (Vitest)

GitHub Actions (`.github/workflows/ci.yml`) runs the same three checks, then the production build (which also runs the greenhouse models check), on every pull request and push to `main`. It fails if lint's `--fix` changes any file. E2E tests don't run in CI.
