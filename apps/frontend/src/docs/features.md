# Leaf Node — Features

The core product features of Leaf Node, taken from the specification and numbered as it numbers them. v1 is a portfolio and demo release that uses simulated sensors. The build order below decides when each part is built.

## Build order

The order follows four rules:
1. Finish the steps that are ready.
2. Build the signature feature early, because it's the riskiest.
3. Build each piece before the features that depend on it.
4. Reach the six success criteria in the specification before anything else.

Each feature's spec (`feature-<name>.md`) is written just before the feature starts.

| # | Work | Why it goes here |
|---|---|---|
| 1 | Personal Collection Step 3: Care log (LEA-11) | It's ready to start, and success criterion 3 needs "log a watering". |
| 2 | Personal Collection Step 4: Collection overview (LEA-12) | It's ready to start, and it finishes the collection page. |
| 3 | Sensor Setup & Care Ranges and Live Plant Telemetry, as one spec | They're the signature feature and the riskiest part: the simulator worker, LISTEN/NOTIFY and server-sent events. They cover success criteria 2 and 3, and build the live channel that chat reuses. |
| 4 | Accounts Step 4: Public profile, public plants and privacy rules (LEA-5) | It builds the server-side rules for what visitors can see, which listings need. |
| 5 | Virtual Greenhouse Step 5: Public greenhouse and sharing (LEA-21) | It needs public plants. Building it after telemetry means "visitors never see readings" is tested against real readings. |
| 6 | Marketplace & Listings | It needs the visitor rules and seller profiles, and covers success criterion 4. It adds "Mark available for sale" to the plant record, and closes a plant's listing when the plant is deleted. |
| 7 | Listing Chat & Sales | It reuses the live channel and covers success criteria 4 and 5. It builds the sale transfer, and blocks deleting a plant while its sale is waiting for the buyer. |
| 8 | Demo Content | It needs profiles, public greenhouses and listings to fill. It replaces `data/placeholder.ts` and the placeholder pages, and picks Discover's featured row until Administration exists. |
| 9 | v1 demo journey and polish (LEA-24, below) | One Playwright test of the six success criteria, then a final polish pass over every page. |

**After the demo journey works**

| # | Work | Why it goes here |
|---|---|---|
| 10 | Accounts Step 5: Account deletion (LEA-7) | It comes after sales, so the check for pending sales is real. |
| 11 | Care History & Insights | It adds charts and rollups on top of the readings that telemetry already stores. |
| 12 | Community & Public Greenhouses | It adds follows, and the Follow button on profiles. |
| 13 | Administration | It adds reports (on profiles, photos, listings and chats) and suspension (LEA-6), custom species names and their review (LEA-14), the species list, and featured content. |

### v1 demo journey and polish (LEA-24)

**Goal:** the six success criteria in the specification work end to end, and every page built so far is polished.

**Checklist**
- [ ] A Playwright test of the six success criteria, run locally in Chromium, in both the 3D view and a forced card view.
- [ ] A short Playwright check that the app and the greenhouse open in WebKit (Safari's engine) and Firefox.
- [ ] Layouts that work well on phones and tablets, including:
  - [ ] the greenhouse's bottom sheet and touch editing;
  - [ ] the phone camera, which crops the left end of the shelf.
- [ ] An accessibility pass on every page: keyboard use (including in 3D), labels, focus, contrast and reduced motion.
- [ ] Error states, such as:
  - [ ] a failed save or upload;
  - [ ] a taken username;
  - [ ] a greenhouse version conflict;
  - [ ] a model that fails to load, or 3D failing to start;
  - [ ] an empty collection.
- [ ] A performance check: the separate 3D bundle, the model size budget, and smooth movement on a phone.

**Done when:** the journey test passes locally, every page works by keyboard and passes the contrast checks, and the greenhouse moves smoothly on a phone.

---

## 1. Accounts & Collector Profiles

**Description**
Collectors create an account, choose a unique username, and keep a simple public profile. They control what is public, which units temperatures show in, and can delete their account.

**User flow**
1. The collector signs up and chooses a unique username, which can't be changed later.
2. They add a name and short bio to their profile and pick an avatar from a set of preset botanical avatars.
3. They choose which plants and whether their greenhouse are public; everything starts private.
4. They pick Fahrenheit or Celsius for temperatures.
5. They can delete their account, which removes their profile, plants, greenhouse, listings, history, and chat messages. Deletion is unavailable, with a message explaining why, while a sale they are part of is waiting for the buyer to confirm or decline. Their username can never be used again.

**UI overview**
- Sign-up screen with links to the terms of service and privacy policy pages.
- Profile page showing the name, avatar, bio, public plants, public greenhouse, and current listings, at a link based on the username, with a Report option for anyone viewing it.
- Settings for privacy, temperature units, and account deletion.

---

## 2. Personal Collection

**Description**
Collectors keep a record of every individual plant they own, with its identity, traits, photos, and a care log. Basic statistics summarize the collection.

**User flow**
1. The collector adds a plant and picks its species from the shared list.
2. If the plant isn't on the list, they submit a custom name and keep using the plant while the name is marked as pending review. If an administrator rejects the name, they're asked to choose a listed species or submit a corrected one.
3. They fill in the cultivar, nickname, growth stage, traits such as node count and variegation, where and when it was acquired, and optionally what they paid and what it's worth.
4. They upload up to 10 photos.
5. Over time, they record watering, repotting, feeding, and similar events in the plant's care log, and can edit or delete entries.
6. When ready, they mark the plant as available for sale from its record. They can keep editing it while it's listed.
7. They can delete a plant, which empties its greenhouse slot, disconnects its sensor, and closes any active listing. Deleting is unavailable while a sale of the plant is waiting for the buyer to confirm or decline.

**UI overview**
- Collection view listing the collector's plants, with the total number of plants and the number of different genera.
- Plant record showing identity, traits, photos, acquisition details, prices, notes, and the care log.
- Species picker with the option to submit a custom name, shown as pending until reviewed.
- A Report option on photos of public plants.

---

## 3. Virtual Greenhouse

**Description**
Each collector has a personal 3D greenhouse with 12 fixed shelf slots where they display plants from their collection. The layout is saved and can be shared as a read-only view.

**User flow**
1. The collector opens their greenhouse.
2. They choose a plant from their collection and place it in an empty shelf slot.
3. They rotate placed plants or remove them, without affecting the collection record.
4. They select a plant to see its photos, details, and live readings if a sensor is attached.
5. They return later and find the layout as they left it.
6. They share a read-only view of their greenhouse with others through a permanent link.

**UI overview**
- A 3D glass-walled greenhouse with wooden shelves and 12 slots.
- Plants shown as generic potted-plant models chosen by genus or growth habit.
- A panel for the selected plant with its photos, details, and live readings.
- A simple card view of the same plants and readings on devices that can't show 3D.

---

## 4. Sensor Setup & Care Ranges

**Description**
Collectors connect a sensor (simulated in v1) to a featured plant through a short guided setup and set a healthy range for each reading. The ranges decide whether each reading counts as healthy, at risk, or needing attention.

**User flow**
1. The collector starts the guided setup for a featured plant and adds a sensor.
2. They check that the first readings are arriving.
3. They review the suggested healthy ranges for the plant's genus and adjust them.
4. Later, they can move the sensor to another plant or disconnect it.
5. They can trigger test scenarios on the simulated sensor, such as drying out, a cold snap, or going offline, and log a watering to raise soil moisture again.

**UI overview**
- A short guided setup that confirms readings are arriving.
- Care range settings for soil moisture, temperature, humidity, and light, prefilled with suggestions by genus. Light is set as a daily total.
- Controls to move or disconnect a sensor and to trigger test scenarios.

---

## 5. Live Plant Telemetry (Featured Plants)

**Description**
This is Leaf Node's signature feature: up to 6 featured plants show live soil moisture, temperature, humidity, and light readings directly in the 3D greenhouse. Each shows one health badge, so the collector can see at a glance which plants need attention.

**User flow**
1. The collector marks a plant in their greenhouse as featured and connects a sensor.
2. They look around the greenhouse and see each featured plant's health badge update live.
3. They select a featured plant to see its exact current values and how fresh each reading is.
4. If a sensor stops reporting, the plant is marked offline and its last values appear greyed with how long ago they were seen.
5. They can unfeature a plant or remove it from the greenhouse, which disconnects the sensor and keeps its history.

**UI overview**
- Health badges on featured plants in the 3D greenhouse: healthy, at risk, needs attention, or offline. The badge shows the worst state among the four readings, and offline overrides the others.
- Exact current values with how recently each was read.
- Greyed last values with a "last seen" time for offline sensors.
- Plants without sensors appear as normal, without live data.

---

## 6. Care History & Insights

**Description**
Leaf Node keeps a history of each featured plant's readings and shows it as simple charts over days, weeks, and months. Care-log events are marked on the charts so collectors can see their effect.

**User flow**
1. The collector opens a featured plant's history.
2. They switch between days, weeks, and months.
3. They read trends, such as how quickly the pot dries out or how much temperature varies overnight.
4. They see watering, repotting, and feeding events marked on the charts and how conditions changed afterwards.

**UI overview**
- Simple charts of each reading over days, weeks, and months.
- Care-log events marked on the charts.

---

## 7. Marketplace & Listings

**Description**
The marketplace is where collectors discover and list rare plants for sale. Each listing is one specimen from the seller's collection, priced in US dollars.

**User flow**
1. The collector browses the Discover page, starting with the featured listings and public greenhouses.
2. They search by common name, botanical name, genus, species, or cultivar.
3. They filter by genus, growth stage, price, and where a plant can ship.
4. They open a listing and save it to their wishlist.
5. As a seller, they create a listing from a plant in their collection, set the price and shipping regions, and publish it; they can later edit, pause, or close it.

**UI overview**
- Discover page with a row of featured listings and public greenhouses at the top.
- Search with filters for genus, growth stage, price, and shipping.
- Listing page with photos, description, traits, price, the seller, where it ships from, and where it ships to, and a Report option on its photos.
- Listing form with a reminder about protected or restricted plants.
- Wishlist, where sold listings stay marked as sold until removed.

---

## 8. Listing Chat & Sales

**Description**
Buyers express interest in a listing and chat with the seller inside the app, without sharing email addresses. The seller marks the plant sold and the buyer confirms receipt before ownership moves.

**User flow**
1. The buyer taps "I'm interested" on a listing and can add a short note.
2. The seller sees the request in their inbox and opens a chat with the buyer.
3. They agree on payment and shipping in the chat and complete them outside the app.
4. The seller marks the listing as sold to that buyer after a confirmation step.
5. The buyer sees an incoming plant and confirms they received it; the plant moves to their collection and the sale is final.
6. If the deal fell through, the buyer declines, the plant stays with the seller, and the listing becomes active again.

**UI overview**
- "I'm interested" button with an optional note.
- Inbox of interest requests for sellers.
- One chat per listing between the seller and one buyer, with a short safety note and a report option.
- Confirmation step for marking a listing sold.
- Incoming plant view where the buyer confirms receipt or declines.
- Unread badges for new interest requests, chat messages, and incoming plants.
- Chats become read-only once a listing is sold or closed.

---

## 9. Community & Public Greenhouses

**Description**
Collectors browse each other's public profiles and public greenhouses and follow collectors they like. Public greenhouses show plants only, never live sensor information.

**User flow**
1. The collector visits another collector's public profile.
2. They open that collector's public greenhouse in read-only mode.
3. They follow the collector to add them to their followed list.
4. They return to followed collectors' profiles from the list.

**UI overview**
- Public profile pages.
- Read-only public greenhouse view showing plants without any live sensor information.
- A list of followed collectors for quick access.

---

## 10. Administration

**Description**
Administrators use one admin screen to moderate reported content, suspend accounts, manage the species list, and choose featured content.

**User flow**
1. The administrator opens the admin screen.
2. They work through reported listings, profiles, photos, and chats, including profiles reported with the Report option on public profiles, and remove content that breaks the community rules.
3. They suspend accounts where needed. A suspended collector can still sign in and view their own content, but cannot change anything, list plants, or chat, and their profile and listings are hidden from others.
4. They manage the species list and approve, merge, or reject custom plant names.
5. They choose the featured listings and greenhouses shown on the Discover page.

**UI overview**
- One admin screen with a reports queue, account suspension, species list management, custom-name review, and featured content selection.

---

## 11. Demo Content

**Description**
Leaf Node is set up with sample collectors, listings, plants, and public greenhouses. The marketplace and community pages look realistic from the first visit.

**User flow**
1. A visitor or new collector opens Leaf Node.
2. They browse the Discover page and community pages and find sample listings, collectors, and public greenhouses already there.

**UI overview**
- Sample listings, collector profiles, plants, and public greenhouses throughout the marketplace and community pages.
- Real plant photos on demo plants, from free-to-use libraries.
- An "About this demo" note crediting the photographers.
