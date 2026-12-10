# Personal Collection

**Linear:** [Personal Collection](https://linear.app/leaf-node/project/personal-collection-8932cf686fa6) — the source of truth; this file mirrors it.

## Summary

Personal Collection is each collector's private record of the individual plants they own. Every plant gets its own record: what it is, what makes it distinctive, where and when it came from, photos, notes, what it cost, and a care log of watering, repotting and feeding. The collection is the source of truth for each specimen. The greenhouse displays plants from it, listings are created from it, and a plant sold through the marketplace arrives in the buyer's collection.

Collections are private by default, and the collector chooses which plants to make public. Species come from a shared list that administrators maintain, so plants are named consistently across Leaf Node, while collectors can still add a plant whose species isn't listed yet.

## Goals

- Give collectors one reliable place to keep records, photos and care logs for every individual plant they own.
- Record each plant's identity and distinguishing traits consistently, so plants are easy to recognise, compare and list.
- Let collectors add rare plants straight away, even when the species isn't on the shared list yet.
- Keep each collector's plants private unless they choose to make them public.
- Give collectors a quick picture of what they own.
- Provide the plant records that the greenhouse, live telemetry, care history and marketplace build on.

## Requirements

### Plant records

- A collector can add a plant to their collection, edit it, and remove it, within the limits under "Selling a plant".
- There is no limit on how many plants a collection can hold.
- Each plant is an individual specimen. Two plants of the same species are separate records.
- A plant record holds:
  - botanical identity (species) and cultivar;
  - nickname;
  - growth stage: Cutting, Rooted cutting, Juvenile or Mature;
  - distinguishing traits: node count, as a number, and variegation: None, Light, Medium, Heavy or Unstable, with an optional note;
  - where and when it was acquired;
  - what the collector paid for it and what they think it is worth;
  - notes;
  - photos;
  - a care log.
- Species is required. Every other field is optional.
- Wherever a plant's name is shown, the app uses its nickname if it has one. Otherwise it shows the species' common name, plus the cultivar in single quotes if set, for example "Monstera 'Thai Constellation'".
- A collector can view and edit only the plants in their own collection.

### Species and custom names

- When adding a plant, the collector chooses its species, and its cultivar if it has one, from a shared list managed by administrators.
- If the plant's species or cultivar isn't on the list, the collector can submit a custom name for review.
- A plant with a custom name can be used straight away, everywhere a listed plant can.
- A custom name is marked as pending until an administrator reviews it. The administrator can:
  - **approve** it, adding it to the shared list;
  - **merge** it with an existing species, after which the plant shows that species;
  - **reject** it, after which the collector is asked to choose a listed species or submit a corrected name. The plant stays usable in the meantime.

### Photos

- Each plant can have up to 10 photos.
- Each photo can be up to 10 MB, in JPEG, PNG, WebP or HEIC format.
- Location data and other camera details are removed from every photo, so no photo can reveal where a collector lives.
- The collector can reorder a plant's photos. The first photo is the cover, shown wherever the plant appears in a list.
- Wherever a plant photo is publicly visible, on a public plant or a listing, anyone viewing it can report it with a short reason. Reports about the same photo are grouped in the administrators' reports queue.
- Administrators can remove photos that are reported and break the community rules.

### Care log

- Every plant has a care log.
- A collector records events in the care log, choosing a type (Watering, Feeding, Repotting, Pruning, Pest treatment, or Other), a date, and an optional note. A note is required when the type is Other.
- A collector can edit an entry's date, type or note, and delete entries. Charts that show care-log events update to match.
- The care log stays with the plant's record for as long as the collector owns it.
- For featured plants, care-log events also appear on the plant's care history charts (see Care History & Insights).

### Privacy and visibility

- A new collector's collection is private by default.
- The collector chooses which individual plants to make public.
- Public plants appear as cards on the collector's public profile, showing only their public details. They don't have pages or links of their own.
- Private plants, and the private details of any plant, are never shown to anyone else, including visitors and other collectors.
- Private plants stay private even if someone tries to reach them directly, not only because they are hidden in the interface.

### Collection overview and statistics

- The collector can see all the plants in their collection, 24 at a time, with a "Load more" button for the next 24.
- They can search their plants by nickname, species, cultivar or common name, sort by newest, name or genus, and filter by genus, growth stage, and public or private.
- Basic statistics give a quick picture of what they own: the total number of plants and the number of different genera.

### Selling a plant

- A collector can mark a plant as available for sale directly from its record, which leads into creating a listing (see Marketplace & Listings).
- A plant can have only one active listing at a time.
- Closing a listing never removes the plant from the collection.
- A collector can edit a plant while it has an active listing, and the changes show on the listing.
- A collector can delete a plant that has an active listing. This closes the listing: its remaining interest requests close and its chats become read-only.
- A collector cannot delete a plant while a sale of it is waiting for the buyer to confirm or decline. They see a clear message explaining why until the sale is resolved.
- When a plant has been marked as sold, it stays in the seller's collection until the buyer confirms receipt. If the buyer declines, it stays with the seller.

### Receiving a sold plant

- When the buyer confirms receipt, the plant leaves the seller's collection and is added to the buyer's.
- Only the plant's species, cultivar, growth stage and traits (node count and variegation) carry over to the buyer. The buyer can update the growth stage afterwards.
- The seller's photos, nickname, notes, purchase price and estimated value stay private and do not carry over.
- The buyer's record shows the sale date as when the plant was acquired, and the seller as where it came from.
- The plant's care log and care history are deleted when the sale is confirmed, and the buyer starts fresh.

### Deleting a plant

- Deleting a plant removes its record, photos, care log and readings history.
- If the plant is on a greenhouse shelf, it is removed and the slot becomes empty.
- If the plant has a sensor connected, the sensor is disconnected.

### Connections to other features

- The greenhouse displays plants from the collection. Placing a plant in the greenhouse, or removing it from a shelf, never changes or removes its collection record.
- Featuring a plant and connecting a sensor happen in the greenhouse; the readings history stays on the plant's record, including after it is unfeatured.
- Deleting an account removes all of the collector's plants.

### Not included in v1

- Automatic plant identification from photos.
- Prediction of variegation or other genetic traits.
- Digital plant passports, and proof-of-life photo or video verification.
- Selling cuttings while keeping the mother plant, or listing several identical plants at once. Each listing is one specimen.
- Sharing a plant's care log or care history with a buyer.

## Technical

Technical details gathered for this feature. Everything here is in the specification or was agreed while planning, including decisions made for Accounts & Collector Profiles that this feature relies on.

### Decided

**Stack**
- **Backend:** Node.js with TypeScript and **Express**. **Zod** validates every request, and **Clerk's** middleware identifies the signed-in collector.
- **Data:** **PostgreSQL** with **Drizzle** as the ORM and versioned migrations.
- **Frontend:** **Vue 3** with TypeScript, **Vite**, **Vue Router**, **Pinia**, **Tailwind CSS** and **shadcn-vue**.
- **Shared rules:** One repository with a shared package of Zod schemas and types, so plant rules (for example, at most 10 photos) are defined once for both the frontend and backend.

**Privacy and permissions**
- The server checks ownership and visibility on every request, using the single set of permission rules introduced in Accounts & Collector Profiles. Private plants and private details are never returned to anyone but the owner.
- One shared "must own this plant" check is used by every plant, photo and care-log route, rather than each route checking for itself. It moves into the shared permission rules once Accounts Step 4 builds them.
- Requests for another collector's plant get **not found**, the same as a plant that doesn't exist, so the app never reveals that it exists.
- Public and private versions of plant data are kept separate in API responses. The public version never includes nickname, notes, prices or the care log, so private fields can't leak through a public page.
- A suspended collector can view their plants but can't add, change or delete anything, using the shared account-status check from Accounts.

**Plant details**
- Species is required. Cultivar, nickname, growth stage, node count, variegation and note, acquisition date and source, prices and notes are optional.
- Limits, with all text trimmed and plain text only:
  - nickname: up to 50 characters;
  - variegation note: up to 200 characters;
  - acquisition source: up to 100 characters;
  - notes: up to 2,000 characters;
  - node count: 0–999;
  - prices: $0–$100,000.
- Display name: the nickname, or else the species' common name plus the cultivar in single quotes.
- Growth stage is one of a fixed set: Cutting, Rooted cutting, Juvenile, Mature.
- Node count is a whole number. Variegation is one of None, Light, Medium, Heavy, Unstable, with an optional note.
- Care-log types are a fixed set: Watering, Feeding, Repotting, Pruning, Pest treatment, and Other. A note is required for Other.
- Prices are entered and shown in US dollars, and are visible only to the plant's owner. They are stored as whole cents (for example, $129.50 as 12950) to avoid rounding errors.
- Acquisition dates and care-log dates are stored as plain dates, with no time of day, so they never shift for collectors in different time zones.

**Photos**
- **v1 stores photos in PostgreSQL**, behind a single swappable **photo storage** connection point. The rest of the app only asks it to save a file, give a link to view it, and delete it, so it can be replaced by AWS S3 later without changing anything else.
- Uploads use the same steps S3 will use later:
  1. The browser asks the API for an upload address.
  2. It sends the file there.
  3. It confirms the photo belongs to the plant.

  In v1 the address points at our own API; after the move it will point at S3.
- Plant photo records store a storage key, not a web address. The photo details (plant, order, size, type) live in one table, and the file data in a separate table that can be dropped after the move to S3.
- Before upload, the browser:
  - converts HEIC (iPhone) photos to JPEG, using a small browser library;
  - re-saves every image, which removes location data and other camera details.
- The API accepts only JPEG, PNG and WebP files. It checks the limits of 10 photos per plant and 10 MB per photo when the upload address is requested, and again when the photo is attached.
- Photos are served through the API, which checks permission on every request: private photos only to their owner.
- There's no resizing in v1; photos are shown as uploaded.
- A daily cleanup job on the PostgreSQL job queue deletes uploads that were never attached to a plant and are more than 24 hours old.
- Upload addresses are valid for 15 minutes, can be used once, and are tied to one collector and one plant.
- The 10-photo limit counts attached photos plus upload addresses issued but not yet confirmed or expired, so several tabs can't together go over 10.
- Browser re-save:
  - JPEG and HEIC become JPEG at about 90% quality;
  - PNG stays PNG, and WebP stays WebP;
  - the original dimensions are kept, with the photo's rotation applied.
- The 10 MB limit applies to the file after re-saving. Files over 30 MB are refused before processing, so the browser doesn't freeze.
- The server checks each file's real contents (its signature bytes) as well as its declared type, and refuses mismatches.
- Photos are served with private caching headers: the collector's own browser may cache them, shared caches never do.
- The PostgreSQL-backed job queue is set up in a shared place in Step 2, so Accounts Step 6 can reuse it. The library is chosen during the build.
- **Known v1 limitation:** the server trusts the browser to have removed location data. Server-side cleaning comes with the move to S3.
- Photos keep an order set by the collector. The first is the cover. Reordering sends the new order in one request.
- Reordering works by drag-and-drop, using a small library, and by "move earlier" and "move later" buttons, so it also works by keyboard and screen reader.
- Photo reports are saved with their reason and grouped by photo in the admin reports queue, like profile reports.

**Collection view**
- Plants load 24 at a time with a "Load more" button, with sorting (newest, name, genus) and filters (genus, growth stage, public/private) handled by the server.
- "Load more" continues from the last plant shown rather than from a page number, so the list stays correct if plants are added in the meantime.
- Search covers nickname, species, cultivar and common name, using the same fuzzy matching as the species picker, and works together with the sorting and filters.
- There is no cap on plants per collection; paging keeps large collections fast.
- Collection statistics are worked out when the page loads, not stored separately.

**Species list**
- Species and cultivars come from a shared list managed by administrators, stored in two tables: species, and cultivars that belong to a species.
- Each species stores its genus, species name, common name, growth habit and suggested care ranges.
- Growth habit is one of a fixed set, used later to pick greenhouse models: Upright, Trailing, Climbing, Rosette, Clumping.
- Suggested care ranges use these units: soil moisture and humidity in %, air temperature in °F, the app's standard storage unit (converted to the collector's chosen unit only for display), and daily light as a daily total in mol/m²/day.
- The list starts with a curated set of about 150–300 popular rare aroids and houseplants. Each species carries its genus, its growth habit (used to choose its greenhouse model) and suggested care ranges (used when a sensor is set up). The list grows through custom names.
- The starter list is a reviewed data file in the repository, loaded by a seed script, so updates go through code review.
- The first version of the file has about 150 species, growing toward 150–300. Its names must be real and correctly spelled. Its care ranges are suggestions that need reviewing before they're relied on.
- The seed script validates every entry against a Zod schema and is safe to run more than once, never creating duplicates.
- Search-as-you-type uses PostgreSQL's built-in fuzzy text matching on common and botanical names, so small typos still find the right plant.
- Custom species and cultivar names are saved straight away as rows in the same tables, with a status (pending, approved or rejected) and who submitted them. A plant points at a pending name exactly as it would at an approved one.
- Administrators approve, merge or reject pending names. Merging points the plant at the existing species, and rejecting asks the collector to choose again or submit a corrected name.

**Readings history**
- Featured plants' readings live in time-partitioned PostgreSQL tables with hourly and daily rollups (see Live Plant Telemetry). Deleting a plant deletes its readings history.

**Deletion**
- Account deletion removes all of a collector's plants in the same all-or-nothing operation. In v1 their photos are in the database, so they're removed in that same operation.
- A deleted plant's photos are removed from photo storage too, in the same operation. From Step 2 onward, the simple plant delete already does this.
- Deleting a plant is a single all-or-nothing operation.
- Deleting a plant runs a pluggable "before plant deleted" list of steps that later features add to: emptying the greenhouse slot, disconnecting the sensor, closing the listing, and blocking deletion during a pending sale. The list is empty in this feature and tested with simulated steps.
- Moving a plant to a buyer after a confirmed sale is a single all-or-nothing operation that creates the buyer's plant record, carrying species, cultivar, growth stage, node count and variegation, and removes the seller's. The Listing Chat & Sales feature triggers it.

**Frontend**
- Forms use shadcn-vue's form components with the shared Zod schemas, so browser and server validation messages always match.
- Pinia holds the collection list and the plant being viewed.

**Demo content**
- Demo collectors get sample plants from the starter species list, with **real plant photos from free-to-use libraries** such as Unsplash, shipped with the app.
- Every demo photo is checked to show the right plant, since rare cultivars are often mislabelled on stock sites. Claude suggests photo links for each species, and the project owner approves each one before it goes into the app. Demo plants are chosen from species with an approved photo.
- Photographers are credited on an "About this demo" note, even though the licence doesn't require it.
- Demo photos are stored like any other photo, through the photo storage layer.

**Planned after v1**
- Move photo storage to **AWS S3** behind **Cloudflare**, with the browser uploading directly to S3 using short-lived upload links.
- Server-side processing: thumbnails and full-size WebP versions, HEIC conversion, and removing location data on the server.
- The AWS setup this needs: buckets, CORS rules, lifecycle rules, access permissions and a budget alert.

**Testing**
- **Vitest** and **Vue Test Utils** for frontend logic and components.
- **Supertest** for API checks, especially ownership, privacy and suspension rules.
- **Playwright** for end-to-end flows.

## Not included

Extras that are easy to add while building this feature but are **not** wanted. Don't build them unless the requirements above change.

**Plant records**
- Extra fields such as pot size, soil mix, location at home, tags or labels, or a "favourite" star.
- Plant statuses such as alive, dead or archived, or memorials for lost plants.
- Lineage: mother plants, cuttings taken, or propagation history.
- Value history charts or insurance-style value reports.
- Duplicating plants, bulk import from spreadsheets, or printable QR labels.

**Species list**
- Species pages with care guides, toxicity information or links to plant databases.
- Suggesting a species from a photo.
- Collectors voting on or editing species details.

**Photos**
- Cropping, filters, captions or photo dates.
- Progress comparisons or growth timelines.
- Video, more than 10 photos per plant, or watermarks.
- Choosing a cover separately from the photo order.

**Care log**
- Care reminders or recurring schedules.
- Amounts or products, such as how much water or which fertiliser.
- Photos on care-log entries.
- Logging one event for several plants at once.
- Care streaks or care suggestions.

**Collection overview**
- A grid/list toggle, extra statistics, charts or saved views.
- A total collection value.
- Infinite scroll or page numbers.
- Arranging plants by hand.

**Deleting and selling**
- An archive, trash bin or undo instead of deleting.
- Shortcuts that skip the listing flow when marking a plant for sale.

**Public plants**
- Individual pages or share links for single plants.
- Likes or comments.
- Visibility settings for individual plant fields.

**General**
- Offline mode, installing as a phone app, or importing from other plant apps.

## Implementation Steps

The feature is built in eight steps, in this order. Each step ends with something a collector can use and test, and each is small enough to review as one piece of work.

**Where things stand:** Accounts & Collector Profiles Steps 1–3 (sign-up, usernames, and profile settings) are complete. Steps 1 and 2 below (species list and plant records, plant photos) are complete and merged, and Steps 3–5 depend only on those, so they can start now. Steps 6 and 7 wait for later Accounts steps, as noted on each step:
- **Accounts Step 4** (public profile and the shared permission rules) is needed for public plants on the profile.
- **Accounts Step 5** (admin role, reports queue and suspension) is needed for admin review, photo reports and blocking suspended collectors.

The collection pages are private routes, so they're already protected by the sign-in and username guards from Accounts Steps 1–2.

Some parts of this feature connect to later features: the greenhouse, sensors, listings and sales. Until those exist, the steps below build the connection points and test them with simulated data.

### Progress

- [x] Step 1 — Species list and plant records
- [x] Step 2 — Plant photos
- [ ] Step 3 — Care log
- [ ] Step 4 — Collection overview
- [ ] Step 5 — Deleting plants and connections to selling
- [ ] Step 6 — Custom species names, admin review and suspension
- [ ] Step 7 — Public plants, photo reports and privacy
- [ ] Step 8 — End-to-end journey and polish

### Step 1 — Species list and plant records

**Status:** Completed (merged)

**Linear:** [LEA-9](https://linear.app/leaf-node/issue/LEA-9)

**Goal:** a collector can add plants to their collection, view them, edit them and remove them.

**Checklist**
- [x] The species and cultivars tables, with the curated starter set (about 150 species to begin, each with genus, growth habit and suggested care ranges) loaded from a data file by a seed script that is safe to run more than once.
- [x] The plants table and its migration, owned by a collector.
- [x] An "Add plant" form with:
  - [x] species and cultivar pickers (search as you type, with fuzzy matching);
  - [x] nickname and notes;
  - [x] growth stage (Cutting, Rooted cutting, Juvenile, Mature);
  - [x] node count, and variegation (None, Light, Medium, Heavy, Unstable) with an optional note;
  - [x] acquisition date (a plain date) and source;
  - [x] price paid and estimated value, in US dollars, stored as whole cents.
- [x] Forms built with shadcn-vue and the shared Zod schemas, with species required, every other field optional, and the agreed limits.
- [x] The display name rule: nickname, or else common name plus cultivar.
- [x] A plant record page showing those details, with edit and remove.
- [x] One shared "must own this plant" check on the server, returning not found for other collectors' plants, written so it can move into the shared permission rules when Accounts Step 4 builds them.
- [x] Tests for this step written and passing.

**Done when:** a signed-in collector can add a plant from the species list, see it on its own page, edit any field, and remove it. Another collector can't open or change it.

### Step 2 — Plant photos

**Status:** Completed (merged)

**Linear:** [LEA-10](https://linear.app/leaf-node/issue/LEA-10)

**Goal:** collectors can add, view and remove photos of each plant.

**Checklist**
- [x] The photo storage connection point, with a PostgreSQL version for v1: photo details in one table, file data in another.
- [x] The upload steps S3 will use later: request an upload address from the API, send the file, confirm it belongs to the plant.
- [x] In the browser before upload: HEIC converted to JPEG, and every image re-saved to remove location data and camera details.
- [x] Limits of 10 photos per plant and 10 MB per photo, and JPEG, PNG and WebP only on the server, with clear messages when a limit is reached.
- [x] Photos served through the API, with permission checked on every request.
- [x] The PostgreSQL-backed job queue, set up where Accounts Step 6 can reuse it, and a daily cleanup job for uploads never attached to a plant.
- [x] A photo gallery on the plant record, reordered by drag-and-drop or "move earlier/later" buttons. The first photo is the cover, used in the collection.
- [x] Removing a photo, which also deletes its file from photo storage.
- [x] Deleting a plant also deletes its photos and their file data, in one operation.
- [x] Upload addresses valid for 15 minutes and single-use; unconfirmed uploads count toward the 10-photo limit; file contents checked against the declared type; photos served with private caching.
- [x] Tests for this step written and passing.

**Done when:** a collector can upload up to 10 photos to a plant, reorder them to choose the cover, and remove any of them. An 11th photo, or one over 10 MB, is refused with a clear message. A test photo with GPS data is stored without its location, and an iPhone HEIC photo uploads and displays.

### Step 3 — Care log

**Status:** Not started · **Ready to start**

**Linear:** [LEA-11](https://linear.app/leaf-node/issue/LEA-11)

**Goal:** collectors can keep a care log for each plant.

**Checklist**
- [ ] A care log on the plant record, newest entries first.
- [ ] Adding an entry with its type (Watering, Feeding, Repotting, Pruning, Pest treatment, or Other), a plain date and an optional note. A note is required for Other.
- [ ] Editing an entry's date, type or note, and deleting entries.
- [ ] The care log is private to the plant's owner.
- [ ] Tests for this step written and passing.

**Done when:** a collector can add, edit and delete care-log entries on any of their plants, and no one else can see them.

### Step 4 — Collection overview

**Status:** Not started · **Ready to start** (after Step 2, for cover photos)

**Linear:** [LEA-12](https://linear.app/leaf-node/issue/LEA-12)

**Goal:** collectors can see their whole collection at a glance and choose which plants are public.

**Checklist**
- [ ] A collection page listing plants with their cover photo, name and species, 24 at a time with a "Load more" button that continues from the last plant shown.
- [ ] A search box covering nickname, species, cultivar and common name.
- [ ] Sorting by newest, name or genus, and filters for genus, growth stage, and public or private.
- [ ] Statistics showing the total number of plants and the number of different genera.
- [ ] A public/private setting on each plant, private by default. It's saved now and used by the public profile in Step 7.
- [ ] Tests for this step written and passing.

**Done when:** a collector sees their plants with the two statistics, can search, sort and filter them, and can mark a plant public or private.

### Step 5 — Deleting plants and connections to selling

**Status:** Not started · **Ready to start** (after Steps 2 and 3)

**Linear:** [LEA-13](https://linear.app/leaf-node/issue/LEA-13)

**Goal:** deleting a plant follows the agreed rules, and the collection is ready for the greenhouse, listings and sales.

**Checklist**
- [ ] Deleting a plant removes its record, photos, care log and readings history, in one all-or-nothing operation.
- [ ] A pluggable "before plant deleted" list of steps, empty for now and tested with simulated steps, ready for:
  - [ ] emptying the plant's greenhouse slot and disconnecting its sensor;
  - [ ] closing an active listing, with its interest requests closing and chats becoming read-only;
  - [ ] blocking deletion while a sale of the plant is waiting for the buyer, with a clear message.
- [ ] A "Mark available for sale" entry point on the plant record, leading into creating a listing once the marketplace exists.
- [ ] Editing stays possible while a plant is listed.
- [ ] The operation that moves a sold plant to the buyer, carrying over only species, cultivar, growth stage, node count and variegation, setting the sale date and seller as where it was acquired, and deleting the care log and history. It is all-or-nothing and tested with a simulated sale.
- [ ] Tests for this step written and passing.

**Done when:** deleting a plant removes everything belonging to it, a simulated pending sale blocks deletion with the explanation, and a simulated confirmed sale moves the plant to the buyer with only species, cultivar, growth stage, node count and variegation.

### Step 6 — Custom species names, admin review and suspension

**Status:** Not started · **Waits for Accounts Step 5** (admin role and account status)

**Linear:** [LEA-14](https://linear.app/leaf-node/issue/LEA-14)

**Goal:** collectors can add plants whose species isn't listed, administrators can review those names, and suspended collectors can't change their collection.

**Checklist**
- [ ] A "Not on the list? Submit a custom name" option in the species and cultivar pickers.
- [ ] Plants with a custom name are saved straight away and show a "pending review" label.
- [ ] A pending names list in the admin screen, with approve, merge into an existing species, and reject.
- [ ] After a merge, the plant shows the existing species. After a rejection, the collector is asked to choose a listed species or submit a corrected name, and the plant stays usable.
- [ ] Every collection change (plants, photos, care log, deleting) refused for suspended collectors, using Accounts' shared account-status check, while they can still view their plants.
- [ ] Tests for this step written and passing.

**Done when:** a collector can add a plant with a custom name and use it straight away. An admin can approve, merge or reject it, and the collector's plant updates to match each outcome. A suspended collector can view their collection but can't change anything in it.

### Step 7 — Public plants, photo reports and privacy

**Status:** Not started · **Waits for Accounts Steps 4 and 5** (public profile, shared permission rules and reports queue)

**Linear:** [LEA-15](https://linear.app/leaf-node/issue/LEA-15)

**Goal:** public plants appear on the collector's profile, public photos can be reported, and private plants stay private.

**Checklist**
- [ ] Plant access moved into the shared permission rules from Accounts Step 4, with separate public and private versions of plant data.
- [ ] Public plants appear as cards on the collector's public profile, showing only their public details, with no individual plant pages.
- [ ] A Report option on publicly visible plant photos, with reports grouped by photo in the admin reports queue.
- [ ] Privacy tests covering the owner, another collector, a visitor who isn't signed in, and an admin.
- [ ] Tests for this step written and passing.

**Done when:** a plant a collector makes public appears on their public profile without its nickname, notes, prices or care log, and its photos can be reported. Private plants never appear to anyone else.

### Step 8 — End-to-end journey and polish

**Status:** Not started · **Waits for Steps 1–7**

**Linear:** [LEA-16](https://linear.app/leaf-node/issue/LEA-16)

**Goal:** the whole feature works smoothly as one journey, on desktop, tablet and phone.

**Checklist**
- [ ] A Playwright test of the full journey: add a plant with a custom name, upload photos, add care-log entries, make it public, check it on the public profile, approve the name as an admin, and delete the plant.
- [ ] Sample plants for the demo collectors, using approved real photos from free-to-use libraries.
- [ ] An "About this demo" note crediting the photographers.
- [ ] Layouts that work well on phones and tablets.
- [ ] An accessibility pass: keyboard use, labels, focus and contrast on every page in this feature.
- [ ] Error states, such as a failed upload, a failed save, and an empty collection.

**Done when:** the end-to-end test passes in CI, the collection pages work well at phone width, and every page in this feature works by keyboard and passes the contrast checks.
