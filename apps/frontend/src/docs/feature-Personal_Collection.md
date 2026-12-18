# Personal Collection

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
- **Shared contract:** One repository with a shared package of Zod schemas and types for the API's requests and answers: their shapes, allowed values and input limits. Rules such as at most 10 photos per plant or a note for Other are the API's; the frontend gets their results from it, such as the photo limit sent with a plant's photos.

**Privacy and permissions**
- The server checks ownership and visibility on every request, using the single set of permission rules introduced in Accounts & Collector Profiles. Private plants and private details are never returned to anyone but the owner.
- One shared "must own this plant" check is used by every plant, photo and care-log route, rather than each route checking for itself. It moves into the shared permission rules once Accounts Step 4 builds them.
- Requests for another collector's plant get **not found**, the same as a plant that doesn't exist, so the app never reveals that it exists.
- Public and private versions of plant data are kept separate in API responses. The public version never includes nickname, notes, prices or the care log, so private fields can't leak through a public page.
- Administration adds the suspension rule: a suspended collector can view their plants but can't add, change or delete anything.

**Plant details**
- Species is required. Cultivar, nickname, growth stage, node count, variegation and note, acquisition date and source, prices and notes are optional.
- Limits, with all text trimmed and plain text only:
  - nickname: up to 50 characters;
  - variegation note: up to 200 characters;
  - acquisition source: up to 100 characters;
  - notes: up to 2,000 characters;
  - care-log notes: up to 500 characters;
  - node count: 0–999;
  - prices: $0–$100,000.
- Display name: the nickname, or else the species' common name plus the cultivar in single quotes. The API works it out and sends it with every plant.
- Growth stage is one of a fixed set: Cutting, Rooted cutting, Juvenile, Mature.
- Node count is a whole number. Variegation is one of None, Light, Medium, Heavy, Unstable, with an optional note.
- Care-log types are a fixed set: Watering, Feeding, Repotting, Pruning, Pest treatment, and Other. A note is required for Other.
- Prices are entered and shown in US dollars, and are visible only to the plant's owner. They are stored as whole cents (for example, $129.50 as 12950) to avoid rounding errors.
- Acquisition dates and care-log dates are stored as plain dates, with no time of day, so they never shift for collectors in different time zones.
- A care-log date is required and may be in the future: the server can't know what day it is where the collector lives. A new entry starts on today's date in the collector's own time zone.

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
- The API accepts only JPEG, PNG and WebP files. It checks the limits of 10 photos per plant and 10 MB per photo when the upload address is requested, checks the file when it arrives, and checks the photo limit again when the photo is attached.
- Photos are served through the API, which checks permission on every request: private photos only to their owner.
- There's no resizing in v1; photos are shown as uploaded.
- A daily cleanup job on the PostgreSQL job queue deletes uploads that were never attached to a plant and are more than 24 hours old.
- Upload addresses are valid for 15 minutes, can be used once, and are tied to one collector and one plant.
- The 10-photo limit counts attached photos plus upload addresses issued but not yet confirmed or expired, so several tabs can't together go over 10.
- The API sends the limit with a plant's photos (`GET /api/plants/:plantId/photos` answers `{ photos, limit }`), and the photo panel counts against it, so the number lives only in the API.
- Browser re-save:
  - JPEG and HEIC become JPEG at about 90% quality;
  - PNG stays PNG, and WebP stays WebP;
  - the original dimensions are kept, with the photo's rotation applied.
- The 10 MB limit applies to the file after re-saving. Files over 30 MB are refused before processing, so the browser doesn't freeze.
- The server checks each file's real contents (its signature bytes) as well as its declared type, and refuses mismatches.
- Photos are served with private caching headers: the collector's own browser may cache them, shared caches never do.
- The PostgreSQL-backed job queue is set up in a shared place in Step 2, so account deletion (Accounts Step 5) can reuse it. The library is chosen during the build.
- **Known v1 limitation:** the server trusts the browser to have removed location data. Server-side cleaning comes with the move to S3.
- Photos keep an order set by the collector. The first is the cover. Reordering sends the new order in one request.
- Reordering works by drag-and-drop, using a small library, and by "move earlier" and "move later" buttons, so it also works by keyboard and screen reader.
- Photo reports are saved with their reason and grouped by photo in the admin reports queue, like profile reports.

**Collection view**
- Plants load 24 at a time with a "Load more" button, with sorting (newest, name, genus) and filters (genus, growth stage, public/private) handled by the server.
- "Load more" continues from the last plant shown rather than from a page number, so the list stays correct if plants are added in the meantime.
- Search covers nickname, species, cultivar and common name, using the same fuzzy matching as the species picker, and works together with the sorting and filters.
- Sorting by name uses the name the app shows for each plant (its nickname, or else its species and cultivar), ignoring letter case. Sorting by genus sorts by name within each genus.
- If the last plant shown has been deleted, for example in another tab, "Load more" starts the list again from the top.
- The search, sort and filters are kept in the page address, so they can be bookmarked and Back from a plant returns to them. Back shows the first 24 plants again; pages added with "Load more" aren't kept.
- The greenhouse's plant picker uses the same search, a page at a time with its own "Load more".
- There is no cap on plants per collection; paging keeps large collections fast.
- Collection statistics are worked out when the page loads, not stored separately. They describe the whole collection, whatever is searched or filtered.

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
- Deleting a plant empties its greenhouse slot, because the slot row is deleted with the plant. Later features add their own rules to plant deletion when they're built: Live Plant Telemetry disconnects the sensor, the Marketplace closes the listing, and Listing Chat & Sales blocks deletion while a sale is waiting for the buyer.
- Moving a plant to a buyer after a confirmed sale is a single all-or-nothing operation that creates the buyer's plant record, carrying species, cultivar, growth stage, node count and variegation, and removes the seller's. The Listing Chat & Sales feature triggers it.

**Frontend**
- Forms use shadcn-vue's form components with their own Zod schemas, which check each field against the API's limits with the same messages the API sends. Rules only the API checks, such as a note for Other, show the API's answer on the field after saving, until the collector changes something.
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

Each step ends with something a collector can use and test, and each is small enough to review as one piece of work. The remaining steps are built in the order set by the build order in `features.md`.

**Where things stand:** Steps 1–4 (species list and plant records, plant photos, care log, collection overview) are complete, so the feature is complete for v1. Deleting a plant already removes its record, photos and care log and empties its greenhouse slot, in one operation. The greenhouse's plant picker uses the collection's search, a page at a time.

The collection pages are private routes, so they're already protected by the sign-in and username guards from Accounts Steps 1–2.

**Built elsewhere:**
- The public/private setting on plants, and public plants on the profile, are part of Accounts Step 4.
- Custom species names and their review, and reports on public photos, are built with Administration.
- Later features add their own rules to deleting a plant when they're built:
  - Live Plant Telemetry disconnects its sensor.
  - The Marketplace closes its listing.
  - Listing Chat & Sales blocks deletion while a sale is waiting for the buyer.
- Listing Chat & Sales also builds the transfer of a sold plant to the buyer, and the Marketplace adds "Mark available for sale" to the plant record.
- Sample plants and the photo credits are part of Demo Content.
- The end-to-end test and final polish are part of the v1 demo journey step in `features.md`.

### Step 1 — Species list and plant records (LEA-9)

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

### Step 2 — Plant photos (LEA-10)

**Goal:** collectors can add, view and remove photos of each plant.

**Checklist**
- [x] The photo storage connection point, with a PostgreSQL version for v1: photo details in one table, file data in another.
- [x] The upload steps S3 will use later: request an upload address from the API, send the file, confirm it belongs to the plant.
- [x] In the browser before upload: HEIC converted to JPEG, and every image re-saved to remove location data and camera details.
- [x] Limits of 10 photos per plant and 10 MB per photo, and JPEG, PNG and WebP only on the server, with clear messages when a limit is reached.
- [x] Photos served through the API, with permission checked on every request.
- [x] The PostgreSQL-backed job queue, set up where account deletion (Accounts Step 5) can reuse it, and a daily cleanup job for uploads never attached to a plant.
- [x] A photo gallery on the plant record, reordered by drag-and-drop or "move earlier/later" buttons. The first photo is the cover, used in the collection.
- [x] Removing a photo, which also deletes its file from photo storage.
- [x] Deleting a plant also deletes its photos and their file data, in one operation.
- [x] Upload addresses valid for 15 minutes and single-use; unconfirmed uploads count toward the 10-photo limit; file contents checked against the declared type; photos served with private caching.
- [x] Tests for this step written and passing.

**Done when:** a collector can upload up to 10 photos to a plant, reorder them to choose the cover, and remove any of them. An 11th photo, or one over 10 MB, is refused with a clear message. A test photo with GPS data is stored without its location, and an iPhone HEIC photo uploads and displays.

### Step 3 — Care log (LEA-11)

**Goal:** collectors can keep a care log for each plant.

**Checklist**
- [x] A care log on the plant record, newest entries first.
- [x] Adding an entry with its type (Watering, Feeding, Repotting, Pruning, Pest treatment, or Other), a plain date and an optional note. A note is required for Other.
- [x] Editing an entry's date, type or note, and deleting entries.
- [x] The care log is private to the plant's owner.
- [x] Deleting a plant deletes its care log in the same operation.
- [x] Tests for this step written and passing.

**Done when:** a collector can add, edit and delete care-log entries on any of their plants, and no one else can see them.

### Step 4 — Collection overview (LEA-12)

**Depends on:** Step 2, for cover photos.

**Goal:** collectors can see their whole collection at a glance.

**Checklist**
- [x] A collection page listing plants with their cover photo, name and species, 24 at a time with a "Load more" button that continues from the last plant shown.
- [x] A search box covering nickname, species, cultivar and common name.
- [x] Sorting by newest, name or genus, and filters for genus and growth stage.
- [x] Statistics showing the total number of plants and the number of different genera.
- [x] Tests for this step written and passing.

**Done when:** a collector sees their plants with the two statistics, and can search, sort and filter them.
