# Accounts & Collector Profiles

**Linear:** [Accounts & Collector Profiles](https://linear.app/leaf-node/project/accounts-and-collector-profiles-58f3127e2e89) — the source of truth; this file mirrors it.

## Summary

Accounts & Collector Profiles is how a collector joins Leaf Node and presents themselves to other collectors. A collector creates an account, chooses a unique username, and keeps a simple profile with a name, avatar, and short bio. The profile is their public face: it shows the plants, greenhouse, and listings they have chosen to make public. Everything starts private, and the collector stays in control of what others can see, which units temperatures appear in, and whether their account exists at all.

This feature is the foundation for the rest of the app, since collections, greenhouses, listings, and chats all belong to an account. In v1, a portfolio and demo release, the legal pages are placeholders, and exporting a collector's data is not included.

## Goals

- Let a collector create an account and sign in from any device.
- Give every collector a recognisable public identity: a unique username, name, avatar, and short bio.
- Give each collector a public profile page where other collectors and visitors can see their public plants, public greenhouse, and current listings.
- Keep each collector's content private by default and give them clear control over what they make public.
- Let collectors see temperatures in the unit they prefer.
- Let collectors leave Leaf Node completely by deleting their account and its content.

## Requirements

### Registration and sign-in

- A new collector can register for an account.
- The sign-up screen links to the terms of service and privacy policy pages. In v1 these are simple placeholder pages.
- A registered collector can sign in from any device and sign out.

### Username and profile link

- Each collector chooses a username during setup.
- Usernames are unique, ignoring letter case: "FernQueen" and "fernqueen" count as the same username.
- A username is 3–30 characters long and uses only letters, numbers, underscores and hyphens.
- Some usernames are reserved and cannot be chosen, such as "admin" and names that match the app's own pages.
- The username forms the collector's public profile link.
- A username can't be changed once it has been chosen. The "Choose your username" screen makes this clear before the collector confirms.

### Profile content

- A profile has a name, an avatar, and a short bio, and the collector can edit all three.
- The avatar is chosen from a set of preset botanical avatars. Uploading a custom avatar is not part of v1.
- The profile page shows the collector's:
  - public plants;
  - public greenhouse, as a read-only view;
  - current marketplace listings.
- The profile page never shows private plants, chats, or any live sensor information.
- Other collectors can follow a collector from their profile.

### Privacy and visibility

- A new collector's collection and greenhouse are private by default.
- The collector chooses which individual plants to make public.
- The collector chooses whether to share a read-only view of their greenhouse, through a permanent link.
- Visitors, whether signed in or not, can see a collector's public profile and their public content only.
- A collector can view and edit only their own profile, collection, greenhouse, sensors, listings, and chats.
- Private content stays private even if someone tries to reach it directly, not only because it is hidden in the interface.

### Preferences

- A collector can choose whether temperatures appear in Fahrenheit or Celsius.
- A new collector starts with the unit that matches their browser's region: Fahrenheit for the United States, Celsius elsewhere.
- The chosen unit applies wherever temperatures appear for that collector, including live readings and care ranges.

### Account deletion

- A collector can delete their own account.
- A collector cannot delete their account while a sale they are part of is still in progress, as buyer or seller. A sale is in progress when a plant has been marked as sold and the buyer has not yet confirmed or declined it.
  - The check happens when the collector confirms the deletion. If a sale is in progress, they see a clear message explaining why deletion is unavailable until the sale is confirmed or declined.
  - Once deletion has started, no new sale can begin for that account.
- Deleting an account removes the collector's:
  - profile;
  - plants;
  - greenhouse;
  - listings;
  - history;
  - chat messages.
- In any chat the deleted collector took part in, the other person sees a note that the user has left.
- The deleted collector's username is retired permanently and can never be chosen again by anyone.
- The deleted collector disappears from every followed list.
- Open reports about the deleted collector are closed and marked "account deleted" in the administrators' queue.

### Reporting and moderation

- Every public profile has a Report option. Anyone viewing the profile can use it to report the profile with a short reason, and the report goes to the administrators' reports queue.
- Reports about the same profile are grouped into one item in the queue, showing how many reports it has and each reason given.
- Each person can report a given profile once, and can send up to 10 reports a day in total.
- Administrators can review reported profiles and remove profile content that breaks the community rules.
- Administrators can suspend accounts that break the community rules. A suspension lasts until an administrator lifts it.
- A suspended collector can still sign in and view their own content, but cannot change anything, create or edit listings, or chat.
- While an account is suspended, its profile and listings are hidden from everyone else.
- Administrators cannot change a collector's private records except to resolve a reported issue or a support request.

## Technical

Technical details gathered for this feature. Everything here is in the specification or was agreed while planning.

### Decided

**Authentication and identity**
- **Clerk** handles sign-up, sign-in, sign-out and sessions only.
- **Usernames are turned off in Clerk.** In the Clerk Dashboard, username is not enabled as a sign-up or sign-in option. Collectors sign in with their email, and the username exists only in our database, as their public name on Leaf Node.
  - Clerk can't enforce Leaf Node's username rules: the 3-character minimum, reserved names, and retired names of deleted accounts.
  - Keeping one copy means the username can't drift out of step between Clerk and our database.
- Collector profiles (username, name, avatar, bio, privacy settings, temperature unit) live in **our own PostgreSQL database**, linked to each collector's Clerk user ID. They are kept out of Clerk so that public profiles and seller details on listings can be read and searched quickly.
- Profiles are created only by Clerk's **sign-up webhook**. The backend verifies the webhook before trusting it.
  - If the webhook is delayed or fails, the profile isn't created until it arrives. A signed-in collector without a profile waits until then; the app does not create the profile any other way.

**Usernames**
- Allowed: 3–30 characters of letters, numbers, underscores and hyphens, defined once as a Zod rule in the shared package.
- Uniqueness ignores letter case. The database enforces it with a unique index on the lowercased username, while the collector's own capitalisation is kept for display.
- A reserved list in the shared package blocks names such as "admin" and every top-level route name.
- When an account is deleted, its username is kept on a retired list, lowercased, with nothing else about the collector. Retired usernames are blocked in the same way as reserved names.
- The "Choose your username" screen checks availability as the collector types. The server checks again on save.
- Once set, a username can't be changed. The server refuses any attempt to change it.

**Public greenhouse links**
- A shared greenhouse has a permanent link. The public profile links to it.

**Temperature unit**
- The default comes from the browser's locale when the profile is first set up: Fahrenheit for US locales, Celsius otherwise.
- Across the entire app, temperatures are stored in one standard unit, **°F**, and converted to the collector's chosen unit only for display. A collector's starting display unit still follows their browser's region.

**Reports**
- Each profile report is saved with its reason. The admin queue groups reports by profile and shows the count.
- A collector can report a given profile once and send up to 10 reports a day. Visitors who aren't signed in are limited by their connection (IP address) instead.
- Suspensions have no end date; an administrator lifts them.

**Account deletion**
- The pending-sale check runs when the collector confirms deletion.
- Once deletion starts, no new sale can begin for that account.
- The deletion removes follows of the account and closes open reports about it, marking them "account deleted", in the same all-or-nothing operation.

**Account setup and status**
- Clerk's sign-up webhook creates the profile without a username. Choosing a username is a required first step: the app sends the collector to a "Choose your username" screen until they have one.
- Until the profile exists, the app shows a short "Setting up your account" screen and checks again every few seconds.
- Each account has a status of **active**, **suspended** or **deleting**:
  - One shared check on the server refuses any change by a suspended collector, while still letting them read their own content.
  - The deleting status stops new sales from starting once deletion has begun.
  - Suspended accounts and accounts being deleted are left out of every public query.
- The admin role is stored on our own profile record, not in Clerk, so all permission checks live in one place.

**Profile fields**
- **Name:** optional, up to 50 characters, trimmed. When it's empty, the app shows the username wherever a display name would appear.
- **Bio:** optional, up to 160 characters, trimmed, plain text only, with no links or formatting.
- Profile updates use a shared Zod schema that doesn't accept a username, so the update can't be used to change it.

**Avatars**
- Avatars are a fixed set of preset botanical images shipped with the app. The profile stores which preset was chosen; there is no avatar upload.
- There are **12 original botanical avatars**, drawn as simple SVGs in the app's palette (forest greens, ivory, a touch of amber). Each has a stable id and an accessible label, such as "Monstera leaf", kept in a shared list.
- Until a collector picks one, a neutral default avatar is shown: a simple sprout on forest green, separate from the 12 presets.

**Account deletion and cleanup**
- Deletion is all-or-nothing: the profile and all its data are removed in one database transaction. If anything fails, nothing is removed and the collector can try again.
- Once the deletion has been saved in the database, a background job deletes the collector's Clerk user, so they can no longer sign in, retrying if it fails. In v1 plant photos are stored in the database, so they're removed in the deletion itself. After v1, when photos move to S3, the same background job will remove them from S3.
- Background jobs run from a job queue stored in PostgreSQL, so there's no extra service to host. They run on the same container host as the API.

**Clerk limits** (from Clerk's documentation, checked November 2026)
- The free Hobby plan covers up to 50,000 monthly retained users, according to Clerk's own pricing article. Older articles quote 10,000.
- Clerk user metadata is capped at 8 KB per user, and custom data in the session token at about 1.2 KB. These limits are another reason profile data stays in our database.
- It wasn't confirmed whether user metadata is available on the free plan. This matters little, since profile data doesn't depend on it.

**Backend**
- **Node.js with TypeScript and Express**, using Clerk's Express middleware to identify the signed-in collector on each request.
- **Zod** validates every incoming request, including the username rules.
- The server checks ownership and visibility on every request for private data, so private content is protected even when reached directly, not only hidden in the interface.

**Data**
- **PostgreSQL**, with **Drizzle** as the ORM and versioned migrations.
- One repository with the frontend, the backend, and a shared package of Zod schemas and types used by both, so profile validation rules are defined once.

**Frontend**
- **Vue 3 with TypeScript**, built with **Vite**, plus **Vue Router**, **Pinia**, **Tailwind CSS** and **shadcn-vue** components.
- Pages for this feature in the app layout scaffold: sign-in, sign-up (with links to the terms and privacy pages), settings, the public profile at a link based on the username, and the placeholder terms and privacy pages.

**Files**
- In v1, plant photos are stored in **PostgreSQL** behind a swappable photo storage connection point (see Personal Collection). They move to **AWS S3** behind **Cloudflare** after v1.

**Operations and testing**
- **Sentry** for error monitoring on the frontend and backend, and **GitHub Actions** to run tests and deploy.
- Tests use **Vitest** and **Vue Test Utils** for frontend logic and components, **Supertest** for API checks (ownership and privacy rules especially), and **Playwright** for end-to-end flows such as sign-up and account deletion.

**Deployment**
- The frontend is hosted on **AWS Amplify**, and the backend on a **container host** such as Render, Fly.io or ECS.

## Not included

Extras that are easy to add while building this feature but are **not** wanted. Don't build them unless the requirements above change.

**Sign-in and security**
- Social sign-in buttons, magic links or passkeys.
- Two-factor authentication setup, or a "signed-in devices" page.
- CAPTCHA on sign-up, or an age check.

**Usernames and settings**
- Any way to change a username, including for admins.
- Avatar uploads or cropping.
- Dark mode, language or time zone settings, notification preferences, or units other than °F/°C.

**Public profile**
- Follower or following counts, a "joined" date, or plant and listing counts.
- Profile view counts.
- Verified-seller badges, collector levels or reviews.
- Cover or banner images, social links, location or pronouns.
- Share buttons, QR codes or custom link previews for profiles.
- A searchable directory of collectors, or "collectors like this one".
- Followers-only profiles, approving followers, or hiding a profile from search.
- Visibility settings for individual profile fields.

**Reporting, admin and suspension**
- Report categories instead of a free-text reason.
- Telling the reporter the outcome, or an appeals process.
- Automatically hiding a profile after a number of reports.
- Admin notes, an audit log screen, bulk actions or an analytics dashboard.
- "View as this user" for admins.
- Timed suspensions that lift on their own.
- Emails to suspended collectors.
- Blocking other collectors.

**Account deletion**
- A grace period, an undo, or "deactivate" as an alternative to deleting.
- A data export before deleting.
- A confirmation email or a "why are you leaving?" survey.
- Typing the username to confirm, instead of the agreed confirmation step.

**General**
- A welcome tour or "getting started" checklist.
- Analytics tracking, feature flags or a translation setup.
- A cookie consent banner, or full legal pages instead of the placeholders.

## Implementation Steps

The feature is built in seven steps, in this order. Each step ends with something a person can use and test, and each is small enough to review as one piece of work. Every step includes its own tests.

Some parts of this feature show content owned by later features: public plants, greenhouses, listings, chats and sales. Until those features exist, the steps below build the hooks for them and show empty states.

### Progress

- [x] Step 1 — Sign up, sign in and profile creation
- [x] Step 2 — Choose a username
- [x] Step 3 — Edit profile and settings
- [ ] Step 4 — Public profile and privacy rules
- [ ] Step 5 — Reporting, admin review and suspension
- [ ] Step 6 — Account deletion
- [ ] Step 7 — End-to-end journey and polish

### Step 1 — Sign up, sign in and profile creation

**Status:** Completed

**Linear:** [LEA-2](https://linear.app/leaf-node/issue/LEA-2)

**Goal:** a new collector can create an account, sign in and sign out, and gets a profile record.

**Checklist**
- [x] Clerk's sign-up and sign-in screens inside the app's auth layout, with links to the placeholder terms and privacy pages.
- [x] Clerk's middleware on the backend to identify the signed-in collector.
- [x] The profiles table and its first migration.
- [x] The sign-up webhook: verified before it's trusted, creates the profile, and does nothing if it receives the same sign-up twice.
- [x] A short "Setting up your account" screen that waits until the profile exists.
- [x] Sign out, and a route guard that sends signed-out visitors to sign-in.
- [x] Tests for this step written and passing.

**Done when:** a new collector can sign up, their profile record appears, they can sign out and back in from another browser, and private pages redirect to sign-in when signed out.

### Step 2 — Choose a username

**Status:** Completed

**Linear:** [LEA-3](https://linear.app/leaf-node/issue/LEA-3)

**Goal:** every collector has a valid, unique username before using the app.

**Checklist**
- [x] The username rules in the shared package: 3–30 characters of letters, numbers, underscores and hyphens, and the reserved names list, including the app's own page names.
- [x] Case-insensitive uniqueness enforced by the database, with retired usernames blocked like reserved names.
- [x] A required "Choose your username" screen after sign-up, with an availability check as the collector types, a final check on save, and a clear note that the username can't be changed later.
- [x] The temperature unit defaulting from the browser's region on this screen.
- [x] Tests for this step written and passing.

**Done when:** a new collector can't reach the app until they've chosen a valid username, taken and reserved names are refused with a clear message, and "FernQueen" can't be registered if "fernqueen" exists.

### Step 3 — Edit profile and settings

**Status:** Completed

**Linear:** [LEA-4](https://linear.app/leaf-node/issue/LEA-4)

**Goal:** collectors can manage their own profile and preferences.

**Checklist**
- [x] A settings page with sections for:
  - [x] name and bio;
  - [x] avatar, chosen from the preset botanical avatars;
  - [x] temperature unit (°F or °C).
- [x] The username shown in settings, but not editable.
- [x] Tests for this step written and passing.

**Done when:** a collector can edit their name, bio, avatar and unit, and see the changes after a refresh. Their username is shown but can't be changed.

### Step 4 — Public profile and privacy rules

**Status:** Not started

**Linear:** [LEA-5](https://linear.app/leaf-node/issue/LEA-5)

**Goal:** anyone can view a collector's public profile, and private content is protected on the server.

**Checklist**
- [ ] The public profile page at a link based on the username, showing name, avatar and bio.
- [ ] Sections for public plants, the public greenhouse and current listings, with empty states until those features exist. The greenhouse section uses its permanent share link.
- [ ] A Follow button connected to the Community feature, or left inactive until that feature exists.
- [ ] One set of server-side permission rules used by every route, with separate public and private versions of profile data.
- [ ] A not-found page for unknown usernames.
- [ ] Tests covering every combination of profile owner, another collector, a visitor who isn't signed in, and an admin.

**Done when:** a visitor who isn't signed in can open a collector's profile by username, an unknown username shows not found, and the privacy tests show private fields are never returned to anyone but the owner.

### Step 5 — Reporting, admin review and suspension

**Status:** Not started

**Linear:** [LEA-6](https://linear.app/leaf-node/issue/LEA-6)

**Goal:** profiles can be reported, and administrators can act on reports.

**Checklist**
- [ ] The Report option on every public profile, with a short reason, open to anyone viewing it, limited to once per profile and 10 reports a day per person.
- [ ] The reports table, and the admin role stored on our profile record.
- [ ] The admin reports queue, grouping reports by profile with a count and each reason.
- [ ] Admin actions: remove profile content, suspend accounts until an admin lifts the suspension, and unsuspend them.
- [ ] The account status (active or suspended), with one shared check that blocks changes by suspended collectors and hides their profile and listings from everyone else.
- [ ] Tests for this step written and passing.

**Done when:** reporting a profile twice shows one grouped item with a count of 2, an admin can suspend that account, and the suspended collector can still sign in and browse their own content but can't save changes, while their profile shows not found to others.

### Step 6 — Account deletion

**Status:** Not started

**Linear:** [LEA-7](https://linear.app/leaf-node/issue/LEA-7)

**Goal:** a collector can delete their account and everything in it.

**Checklist**
- [ ] A "Delete account" option in settings with a clear confirmation step.
- [ ] The pending-sale check when the collector confirms, built as a hook that finds nothing until the Listing Chat & Sales feature exists.
- [ ] The "deleting" account status, which stops new sales from starting.
- [ ] The deleted collector's username added to the retired list in the same operation.
- [ ] Follows of the account removed, and open reports about it closed and marked "account deleted", in the same operation.
- [ ] Removing the profile, plants, greenhouse, listings, history and chat messages in one all-or-nothing operation, with the "user has left" note in chats once chats exist.
- [ ] A background job that then deletes the Clerk user, retrying if it fails. Photos are in the database in v1, so they're removed in the deletion itself.
- [ ] Tests for this step written and passing.

**Done when:** a collector with no pending sale can delete their account, can no longer sign in, their profile shows not found, and no one can choose their username again. A test with a simulated pending sale shows deletion is refused with the explanation.

### Step 7 — End-to-end journey and polish

**Status:** Not started

**Linear:** [LEA-8](https://linear.app/leaf-node/issue/LEA-8)

**Goal:** the whole feature works smoothly as one journey.

**Checklist**
- [ ] A Playwright test of the full journey: sign up, choose a username, edit the profile, view it as a visitor, report it, suspend it as an admin, and delete it.
- [ ] An accessibility pass: keyboard use, labels, focus and contrast on every page in this feature.
- [ ] Error states, such as a taken username on save, a failed save, and a profile that is still being set up.

**Done when:** the end-to-end test passes in CI, and every page in this feature works by keyboard and passes the contrast checks.
