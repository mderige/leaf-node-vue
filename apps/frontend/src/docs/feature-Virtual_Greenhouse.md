# Virtual Greenhouse

**Linear:** [Virtual Greenhouse](https://linear.app/leaf-node/project/virtual-greenhouse-5714379d8564) — the source of truth; this file mirrors it.

## Summary

Every collector has a personal 3D greenhouse where they display plants from their collection. It's set inside a cozy house sunroom, with one wooden shelf of two tiers holding 12 fixed slots. Collectors place, rotate and remove plants without changing their collection records, and the layout is saved, so it looks the same on every visit.

The greenhouse is both a showcase and a monitoring view. Selecting a plant shows its photos and details, plus its live readings if it is a featured plant with a sensor. Collectors can make their greenhouse public and share a read-only view of it through a permanent link. Visitors see the plants only, never live sensor information. On devices that can't show 3D, the same plants and readings appear as a simple card view.

## Goals

- Give collectors a personal, immersive 3D space that shows off their collection.
- Let collectors arrange plants from their collection quickly and simply, without affecting the plant records themselves.
- Keep each collector's arrangement exactly as they left it, across visits, refreshes and devices.
- Provide the place where featured plants show their live readings, so a collector can look around and see at once how their plants are doing.
- Let collectors share their greenhouse with others, read-only, while keeping private information and live readings private.
- Keep the greenhouse's plants and readings available to collectors whose device can't show 3D.
- Serve as a convincing centrepiece of the v1 demo journey, from adding a plant to watching it live in the greenhouse.

## Requirements

### The greenhouse space

- Every collector has exactly one personal greenhouse.
- The greenhouse is shown as a cozy 3D house sunroom: a wooden floor, warm walls, big windows letting in sunlight, a rug, and an armchair with a side table. The name "Greenhouse" stays the same throughout the app.
- It has 12 fixed shelf slots on one wooden shelf with two tiers of 6, standing against a side wall, with the windows on the adjoining wall lighting the plants from the side. Plants can be placed only in these slots, not anywhere in the space.
- The room's furnishings are fixed scenery. Collectors can't move, add or remove them.
- A new collector's greenhouse starts empty.
- Collectors look around the greenhouse from inside the sunroom, facing the shelf.
- When a collector's greenhouse has no plants, they see a prompt to add their first plant.

### Placing and arranging plants

- A collector fills their greenhouse only with plants from their own collection.
- Arranging happens in an **Edit layout** mode. By default, the collector's greenhouse is for looking around and selecting plants. Turning on Edit layout lets them place, rotate and remove plants, so nothing moves by accident while browsing.
- To place a plant, the collector selects an empty shelf slot, then chooses a plant from a searchable list of their whole collection. Plants already on a shelf are labelled with their current shelf, and choosing one moves it.
- Each plant can be in only one slot at a time. Placing a plant that's already on a shelf moves it to the new slot.
- A collector can rotate a placed plant left or right in 45° steps, giving 8 directions.
- A collector can remove a plant from its slot, which leaves the slot empty.
- Placing, rotating or removing a plant never changes or removes its collection record.
- When all 12 slots are full, the collector must remove a plant before placing another.
- A plant with an active listing, or one waiting for a buyer to confirm a sale, can be placed, moved and removed like any other plant.

### How plants appear

- Plants appear as one of a small set of generic potted-plant models, chosen by the plant's growth habit. There is no unique model for every species or cultivar.
- Every plant sits in a terracotta pot: each model keeps its own pot shape from the model pack, recoloured terracotta. The pot grows with the plant's growth stage.
- A plant's size reflects its growth stage: the same model is shown smallest as a Cutting, then larger as a Rooted cutting, Juvenile and Mature plant. A plant with no growth stage set is shown at Juvenile size.
- A plant whose custom species name is still pending review appears as a neutral default model. Once the name is approved or merged, it switches to the matching model.

### Selecting a plant

- Selecting a plant in the greenhouse opens a panel beside the greenhouse with its photos and details. The greenhouse stays visible, with the selected plant highlighted, and selecting another plant switches the panel to it.
- If the plant is a featured plant with a sensor attached, the panel also shows its live readings (see Live Plant Telemetry).
- Plants without a sensor work as normal and simply show no live data.

### Saving the layout

- The layout (which plant is in which slot, and how it is rotated) is saved.
- Changes made in Edit layout mode are saved together when the collector presses **Done**. **Cancel** discards them and returns the layout to how it was.
- If the collector tries to leave the page with unsaved changes, they're warned first.
- The greenhouse looks the same on the collector's next visit, after a page refresh, and after signing in again, including on another device.

### Privacy and sharing

- A new collector's greenhouse is private by default.
- The collector chooses whether their greenhouse is public, from the greenhouse page (next to the share link) or from the privacy section of Settings. Both show the same setting.
- A private greenhouse is visible only to its owner. This stays true even if someone tries to reach it directly, not only because it is hidden in the interface.
- A public greenhouse appears on the collector's public profile.
- Collectors can share a read-only view of their greenhouse with others through a permanent link based on their username, for example /fernqueen/greenhouse. Usernames never change, so the link never changes.
- The share link works only while the greenhouse is public. If the collector makes it private, the link stops working, and it works again if they make the greenhouse public again.
- Anyone viewing someone else's greenhouse, signed in or not, sees it read-only: they can look around and select plants, but cannot change anything.
- Visitors see only the collector's public plants. A private plant's slot appears empty to visitors.
- When a visitor selects a plant, the panel shows the same public details as the plant's card on the collector's profile: photos, species, cultivar, growth stage and traits. It never shows the nickname, notes, prices, care log or readings.
- Live sensor information (readings, health badges and offline status) is never shown to anyone but the owner.
- Visitors to a public greenhouse with no public plants see the empty space with a short note that no plants are on display yet.

### Phones and tablets

- On phones and tablets, collectors can look around their greenhouse, select plants, and place, rotate and remove them by touch.
- Greenhouse editing is designed for desktop first, but works on phones and tablets.

### Card view for devices without 3D

- On devices that can't show 3D, the greenhouse appears as a simple card view of its 12 slots, showing the placed plants and their live readings.
- From the card view, collectors can place a plant in an empty slot and remove a plant from its slot. Rotating plants is available only in 3D.
- Visitors on devices without 3D see a public greenhouse as the same card view, read-only, with no live readings.
- Collectors using the card view can still use every other feature of Leaf Node.

### Featured plants and live telemetry

- The greenhouse is where a collector marks plants as featured, up to 6 at a time, and connects sensors to them (see Sensor Setup & Care Ranges and Live Plant Telemetry).
- Featured plants show their health badge on the plant inside the 3D greenhouse.
- Removing a featured plant from the greenhouse unfeatures it and disconnects its sensor. Its readings history stays on the plant's record.

### Connections to other features

- **Deleting a plant** from the collection removes it from its greenhouse slot, which becomes empty, and disconnects its sensor.
- **Selling a plant:** a plant marked as sold stays in the seller's greenhouse while the sale waits for the buyer. When the buyer confirms receipt, the plant leaves the seller's greenhouse and its sensor is disconnected. If the buyer declines, it stays where it was.
- **Receiving a plant:** once a bought plant arrives in the buyer's collection, the buyer can place it in their own greenhouse like any other plant.
- **Discover page:** administrators can choose public greenhouses to feature on the Discover page.
- **Community:** collectors can open another collector's public greenhouse from their public profile.
- **Suspension:** a suspended collector can still view their own greenhouse but cannot change it. While they're suspended, their public greenhouse and its share link are hidden from everyone else, like their profile and listings, and return when the suspension is lifted.
- **Deleting an account** removes the collector's greenhouse.
- **Demo content:** sample collectors have public greenhouses already set up, so the community pages look realistic from the first visit.

### Not included in v1

- Additional furniture, themes and lighting options beyond the initial sunroom, and moving or adding decor. These may come in later releases.
- Free-form placement of plants and décor anywhere in the space.
- A full greenhouse construction or design simulator.
- Multiplayer or real-time collaborative greenhouse editing.
- Showing a plant's live sensor status to visitors in public greenhouses.
- Alerts when a plant's readings leave its healthy range.
- A unique 3D model for every species or cultivar.

## Technical

Technical details gathered for this feature, from the specification, earlier features and the decisions made while planning it.

### Decided

**Stack**
- **3D:** **Three.js** with **TresJS** (Vue components for Three.js) and its helper library **Cientos**.
- **Frontend:** **Vue 3** with TypeScript, **Vite**, **Vue Router**, **Pinia**, **Tailwind CSS** and **shadcn-vue**, plus **VueUse** for small helpers such as the reduced-motion setting.
- **Backend:** Node.js with TypeScript and **Express**. **Zod** validates every request, and **Clerk's** middleware identifies the signed-in collector.
- **Data:** **PostgreSQL** with **Drizzle** and versioned migrations.
- **Shared rules:** the layout schema (up to 12 slots, no repeated slot or plant, rotation steps 0–7) and the separate owner and public response shapes live once in the shared package of Zod schemas and types.
- **Design:** the existing greenhouse design canvas ("My Greenhouse" and "Connect a sensor" screens: botanical feel, warm deep forest greens) is the visual reference.

**Spec constraints this feature must meet**
- The greenhouse loads progressively, and loading 3D content never slows down the marketplace or collection pages.
- Works in current Chrome, Safari, Firefox and Edge. Editing is designed for desktop first, but works by touch on phones and tablets.
- Controls work by keyboard, have meaningful labels and enough colour contrast. Motion respects the collector's reduced-motion setting.
- Collectors whose device can't show 3D get the card view and can use every other feature.
- Layouts survive a page refresh and signing in again.

**Data**
- Two tables:
  - **greenhouses:** one per collector, with its public/private setting and a layout version number.
  - **greenhouse slots:** greenhouse, slot number (1–12), plant, rotation step (0–7).
- Database checks enforce slot numbers 1–12 and rotation steps 0–7. Unique indexes stop two plants sharing a slot and one plant being in two slots.
- A slot row is deleted automatically when its plant is deleted, and removed in the same operation when the plant moves to a buyer.
- A collector's greenhouse record is created the first time it's needed, when they open or change their greenhouse, so the Accounts sign-up webhook doesn't change.

**API**
- Owner and public data never share a route, so private fields can't leak:
  - `GET /api/greenhouse` — the signed-in collector's own greenhouse, created on first use.
  - `PUT /api/greenhouse/layout` — saves the whole layout when the collector presses Done.
  - `PATCH /api/greenhouse` — changes the public/private setting.
  - `GET /api/collectors/:username/greenhouse` — the public view.
- The server works out each plant's **model key** (for example "trailing", or "default" for a pending custom name) from its growth habit and name status, and sends it with the plant along with its growth stage. The browser just loads that model and scales it.
- The plant picker uses the existing collection search endpoint from Personal Collection.
- A pluggable **"when a plant leaves the greenhouse"** list of steps runs when a saved layout removes a plant. It's empty in this feature and tested with simulated steps. Live Plant Telemetry adds unfeaturing and disconnecting the sensor later, without changing greenhouse code.

**Privacy and permissions**
- The server checks ownership and visibility on every request, using the shared permission rules from Accounts & Collector Profiles.
- The public view returns **not found** when the greenhouse is private, the collector is suspended, or the username doesn't exist, so it never reveals which.
- The public view contains only public plants, each with only its public card details (photos, species, cultivar, growth stage, traits) and its model key. A slot holding a private plant is left out, so nothing reveals that a private plant is there.
- Live readings, health badges, sensor status, nicknames, notes, prices and care logs are never in the public view.
- Photos shown in the panel come through the existing photo API, which checks permission on every request.
- A suspended collector can view their greenhouse, but saving a layout or changing the public setting is refused, using the shared account-status check.

**Layout rules**
- Each collector has one greenhouse with 12 fixed slots.
- Each plant can be in only one slot. Placing a plant already on a shelf moves it.
- Only the collector's own plants can be placed in their greenhouse.
- Listing status and pending sales don't restrict placing, moving or removing.

**Saving**
- Changes made in Edit layout mode are held as a **draft copy in Pinia**, separate from the saved layout. The 3D view and the card view edit the same draft.
- **Done** sends the whole draft layout in one request. **Cancel** throws the draft away.
- The server checks the layout's shape against the rules (12 slots, no repeated slot or plant, valid rotation) and refuses anything invalid, saving nothing.
- Plants in the draft that no longer belong to the collector, because they were deleted or sold while editing, are quietly left out when saving. The rest of the layout saves normally.
- The version number goes up with every save. If another tab saved a layout since Edit layout started, the save is refused with a message and the current layout reloads.
- Leaving the page, or closing the tab, with unsaved changes shows a warning first, using Vue Router's leave guard and the browser's own "leave page?" prompt.
- Removing a featured plant only takes effect, through the "when a plant leaves the greenhouse" steps, when the layout is saved.

**Routes**
- `/greenhouse` is the owner's own greenhouse, a private route in the app's navigation.
- `/:username/greenhouse` is the public view and the permanent share link. It works only while the greenhouse is public.
- Both routes load lazily, so Three.js and TresJS are a separate bundle that other pages never download.
- **"greenhouse" is added to the reserved usernames list**, so no profile link can clash with the owner's page.

**The greenhouse scene**
- One scene component with a read-only mode, used for both the owner's and visitors' views.
- The room is **built in code** from simple shapes and materials: a **cozy house sunroom** with a wooden floor, warm-toned walls and ceiling, and a wall of big windows (frames with light glass panes and a soft, bright outdoor backdrop beyond them).
- **One wooden shelf with two tiers of 6 slots** stands against a solid side wall, with the windows on the adjoining wall lighting the plants from the side, so they're never silhouetted.
- **Light-touch decor**, as fixed scenery: a rug, and one armchair with a small side table. Nothing else, to keep phones smooth.
- **Slot map:** upper tier slots 1–6, lower tier slots 7–12, each numbered left to right as seen from the room. Slots are labelled for people as "Top shelf, spot 1–6" and "Bottom shelf, spot 1–6". The 12 slot positions are a fixed list in code, and the shared slot map matches.
- **Simple look:** light, slightly tinted window glass, and a soft shadow patch under each pot, the shelf and the furniture instead of real-time shadows. Lighting is a soft ambient light plus one warm sunlight from the windows' direction. This keeps phones smooth.
- The scene **redraws only when something changes** (camera movement, a layout change, a badge update), and screen resolution is capped at 2×, to save battery.

**3D models**
- Plants use a small set of generic potted-plant models chosen by **growth habit only**: Upright, Trailing, Climbing, Rosette, Clumping, plus a default model. There are no special models for particular genera.
- Models come mainly from the free CC0 **"House Plants set" by Isa Lousberg** on Poly Pizza (https://poly.pizza/bundle/House-Plants-set-Kpj32c7VmF):
  - Upright: Sansevieria or Yucca
  - Trailing: Pothos
  - Rosette: Succulent
  - Clumping: ZZ plant
  - Climbing: the pack's pothos vines wound up a simple moss pole made in code, so it matches the style of the other models
  - Default (pending custom names): a plain pot with a small sprout
- **Pots:** each model keeps **its own pot from the pack, recoloured terracotta**, so pot shapes vary a little from plant to plant. The default sprout and the Climbing model use pots from the same pack.
- **Size by growth stage:** each model is scaled by growth stage, smallest for a Cutting, then Rooted cutting, Juvenile and Mature. Plants with no growth stage use Juvenile size. The whole model scales, pot included, so a Cutting sits in a small pot. **There's one Mature size for both tiers**, set so the tallest model, pot included, fits the tighter tier's space, so a plant never changes size when moved. The other stages scale down from there. Each model's Mature size is also capped so its spread stays within 0.5 m and its pot within 0.28 m wide. Smaller plant types, such as the succulent and the sprout, therefore stay below the full Mature height instead of getting oversized pots. If the shelf has a board above the top tier that would get in the way, it's removed or raised so plants have room.
- A plant whose custom species name is pending review uses the default model, then switches once the name is approved or merged.
- A one-off, re-runnable script prepares the models: recolouring all leaves to a **shared palette of 3–4 greens** from the app's palette, so the shelf looks like one cohesive set; recolouring each model's own pot terracotta; building the Climbing model (pothos vines wound up a moss pole); stripping unused data; and compressing them as `.glb` files with **Meshopt** (small files, fast to decode, tiny decoder). Geometry is otherwise **left as the artist made it**: no merging, quantizing or simplifying. The budget is under **1.5 MB** for all six files together, enforced by a CI check.
- **Sourcing:** Claude Code tries to download the chosen models from Poly Pizza into a source folder. Any it can't fetch, it lists, and the project owner downloads those by hand. The source files are kept in the repo so the script can be re-run.
- **Subtle variation:** plants that share a model each get a small, fixed tweak worked out from the plant's ID: a slightly different shade from the palette and a few percent of size. The same plant always looks the same, but a shelf of plants with one habit doesn't look like clones.
- **In v1, model files ship with the frontend**, served by AWS Amplify's built-in CDN. They're imported through Vite so their file names carry a **content hash** (for example `trailing.3f9a1c.glb`), letting browsers and the CDN cache them indefinitely while still picking up re-prepared models straight away. They can move to S3 behind Cloudflare after v1.
- Each model file loads once and is reused for every plant that shares it. Plants sharing a model reuse **one copy of its geometry and the shared palette materials, each as its own object**. There's no GPU instancing, since 12 plants don't need it and separate objects keep selection, rotation and variation simple.
- Plants use the **same material type as the room** (MeshStandardMaterial), so everything lights consistently.
- **Custom models later:** the app only needs the six model files (Upright, Trailing, Climbing, Rosette, Clumping, default). Custom models, made in Blender or generated in code, can replace them after v1 by swapping those files and re-running the preparation script.
- CC0 needs no credit, but the model creators are credited on the "About this demo" page alongside the photographers. That page doesn't exist yet, so the credits are kept in a credits file next to the models, and the "About this demo" page reads them when it's built (see the Demo Content feature).

**Loading**
- The room appears first, then a simple placeholder pot shows in each occupied slot until its plant model has loaded.
- Only the models used in the layout are downloaded. When the collector hovers over or focuses the Greenhouse link, the app quietly **prefetches** the 3D bundle, and the models their layout uses, so the greenhouse opens faster.

**Camera and selection**
- The camera stands **inside the sunroom, facing the shelf**. Collectors can turn a little left and right, tilt, and step closer or back, within limits, but never leave the room or go behind the shelf. It works with mouse and touch.
- Clicking or tapping a plant opens a **side panel** (shadcn-vue Sheet) on desktop and tablet, keeping the greenhouse visible with the selected plant highlighted. On narrow phone screens it becomes a **bottom sheet**. Selecting another plant switches the panel without closing it. Because the panel is outside the 3D scene, it's fully keyboard and screen-reader accessible.
- With reduced motion on, there are no camera glides, damping or idle movement. The camera jumps instead of gliding.

**Arranging**
- Place, rotate and remove are available only in **Edit layout** mode, using a toolbar with Edit layout, Done and Cancel. Outside it, the owner looks around and selects plants, like a visitor but with private details and live readings.
- In Edit layout, empty slots show a "+" marker. Selecting one opens the **plant picker**: a searchable dialog of the whole collection, with cover photos. Plants already on a shelf are labelled, for example "On top shelf, spot 4 – will move here".
- The plant panel gains rotate-left, rotate-right and Remove buttons in Edit layout. Rotation is stored as one of 8 steps of 45°.
- There is no drag-and-drop. The same flow works with mouse, touch, keyboard and in the card view.

**Keyboard**
- The **List view** (card view) is the full accessible way to use the greenhouse by keyboard or screen reader.
- In the 3D view, arrow keys turn the camera and + and − zoom. Tab moves between placed plants, and Enter opens a plant's panel.
- While a plant's panel is open in Edit layout, the arrow keys rotate that plant instead of the camera.

**Card view and fallback**
- The card view shows the 12 slots as HTML cards in the same arrangement as the shelf (two rows of 6), using the same store.
- It's offered as a **"List view" toggle** on every device, and doubles as the accessible way to use the greenhouse.
- The app switches to the card view automatically if the browser can't show 3D (WebGL), if the 3D view fails to start, or if graphics are lost mid-session. Each of these is reported to Sentry.
- Adding `?view=list` to a greenhouse link forces the card view, which also helps testing.

**Public/private setting**
- The same setting is available in two places: a toggle on the greenhouse page next to the share link, and in Settings › Privacy alongside plant visibility.

**Connections**
- Deleting a plant empties its slot automatically, as the slot row is deleted with the plant.
- A confirmed sale removes the plant from the seller's greenhouse, as part of the all-or-nothing sale transfer.
- Account deletion removes the greenhouse in the same all-or-nothing operation.
- Removing a featured plant from the greenhouse unfeatures it and disconnects its sensor, through the "when a plant leaves the greenhouse" steps. Its readings history stays on the plant.
- Live readings reach the browser over the app's server-sent events channel (see Live Plant Telemetry). Until that feature exists, the plant panel shows a "no live data" state.
- The public profile's greenhouse section (Accounts Step 4) links to `/:username/greenhouse`.
- Settings › Privacy (from Accounts Step 3) gains the greenhouse public/private setting.
- Accounts' reserved usernames list gains "greenhouse".

**Monitoring and testing**
- **Sentry** records 3D start-up failures and lost graphics, so fallback problems are visible.
- **Vitest** and **Vue Test Utils** for layout validation, the edit-mode draft logic, and components.
- **Supertest** for the API: privacy for the owner, another collector, a visitor who isn't signed in, an admin and a suspended owner; version conflicts; invalid layouts; and deleted or sold plants being left out on save.
- **Playwright** runs the full journey in Chromium, in both the 3D view (using Chromium's software graphics mode) and a forced card view, plus a short check that the greenhouse opens in WebKit (Safari's engine) and Firefox.

## Implementation Steps

The feature is built in six steps, in this order. Each step ends with something a collector can use and test, and each is small enough to review as one piece of work. Every step includes its own tests.

The greenhouse is built List view first: Step 1 delivers a working greenhouse as cards, so the layout rules, saving and privacy are settled before any 3D work starts. Steps 2–4 then add the 3D view on top of the same data and store.

**What it depends on:**
- **Personal Collection Steps 1–2** (plant records and photos), needed from Step 1 for the plant picker and cover photos, are complete.
- **Personal Collection Step 4** (the public/private setting on plants) and **Step 7** (public plant details) are needed for Step 5.
- **Personal Collection Step 5** (the plant deletion hook and the sale transfer) and **Step 6** (custom species names) connect in Steps 3 and 6, as noted on each step.
- **Accounts Step 4** (public profile and the shared permission rules) and **Step 5** (suspension) are needed for Step 5.
- **Accounts Step 6** (account deletion) connects in Step 6.

The greenhouse pages are private routes, so they're already protected by the sign-in and username guards from Accounts Steps 1–2. Featuring plants, sensors and live readings come with later features. Until then, the steps below build the connection points and show a "no live data" state.

**Where things stand:** Step 1 (greenhouse layout and List view) is complete and merged. Step 2 (3D greenhouse scene) is complete, including the follow-up update that switched it from the original glass greenhouse to the cozy sunroom with one two-tier shelf. Step 3 (plant models) is complete and merged: each plant shows a model for its growth habit, sized by growth stage, loaded progressively and prefetched from the Greenhouse link. Step 4 (arranging plants in 3D) is complete and merged: Edit layout works directly in 3D, with a "+" marker on each empty spot and buttons in the plant panel to turn or remove a plant. Step 5 waits for Accounts Steps 4–5 and Personal Collection Steps 4 and 7.
- Saving a layout goes through `requireActiveCollector`, which refuses suspended collectors with a 403. The check it uses, `isSuspended` in `apps/backend/src/accountStatus.ts`, is a placeholder that always returns false until Accounts Step 5 adds account status.
- The greenhouse page has been checked in a browser while signed in: placing, moving, turning and removing plants in 3D and in the List view, Done, refresh and Cancel all work, by mouse and keyboard on desktop and by touch at phone size.
- On phones, the default camera crops the left end of the shelf, though collectors can drag to see it. Step 6's phone and tablet layouts should look at this.
- A plant whose custom species name is pending review doesn't get the default model yet: custom names come with Personal Collection Step 6, which adds that check to `modelKeyForSpecies`. Until then, only a species with no growth habit uses the default model.
- The cache headers for the model files and other assets, in `customHttp.yml`, are checked on the first Amplify deploy ([LEA-23](https://linear.app/leaf-node/issue/LEA-23)).

### Progress

- [x] Step 1 — Greenhouse layout and List view
- [x] Step 2 — 3D greenhouse scene
- [x] Step 3 — Plant models
- [x] Step 4 — Arranging plants in 3D
- [ ] Step 5 — Public greenhouse and sharing
- [ ] Step 6 — Connections, end-to-end journey and polish

### Step 1 — Greenhouse layout and List view

**Status:** Completed (merged)

**Linear:** [LEA-17](https://linear.app/leaf-node/issue/LEA-17)

**Goal:** a collector can arrange plants from their collection on 12 shelf slots, shown as cards, and the layout is saved.

**Checklist**
- [x] The greenhouses and greenhouse slots tables and their migration, with database checks for slot numbers 1–12 and rotation steps 0–7, unique indexes for one plant per slot and one slot per plant, and slot rows deleted automatically with their plant.
- [x] The layout schema and the owner response shape in the shared package.
- [x] `GET /api/greenhouse`, creating the collector's greenhouse on first use.
- [x] `PUT /api/greenhouse/layout`, which:
  - [x] checks the layout against the rules and refuses anything invalid, saving nothing;
  - [x] quietly leaves out plants that no longer belong to the collector;
  - [x] saves the whole layout in one all-or-nothing operation and raises the version number;
  - [x] refuses a save made from an out-of-date version, with a clear message.
- [x] The pluggable "when a plant leaves the greenhouse" step list, empty for now and tested with simulated steps.
- [x] The `/greenhouse` page, a private route in the app's navigation, showing the 12 slots as cards in the same arrangement as the shelves (built as two units of 2 tiers × 3; Step 2 changes this to the sunroom's two rows of 6).
- [x] The Pinia store with the saved layout, a draft copy, a "has unsaved changes" flag and the version number.
- [x] **Edit layout** mode with Done and Cancel:
  - [x] selecting an empty slot opens the plant picker, a searchable dialog of the whole collection with cover photos, where plants already on a shelf are labelled with their shelf and choosing one moves it;
  - [x] removing a plant from its slot;
  - [x] Done saves the draft, Cancel discards it;
  - [x] a warning when leaving the page with unsaved changes.
- [x] Selecting a placed plant shows its photos and details, with a "no live data" state for readings.
- [x] An empty-greenhouse prompt to add a first plant.
- [x] Saving refused for suspended collectors, through `requireActiveCollector`. Its `isSuspended` check is a placeholder until Accounts Step 5.
- [x] Tests for this step written and passing.

**Done when:** a collector can place plants in slots, move one to another slot, remove one, and press Done, and the layout is the same after a refresh and on another device. Cancel puts everything back. Saving from a second tab with an older version shows the "layout changed" message. Deleting a placed plant leaves its slot empty.

### Step 2 — 3D greenhouse scene

**Status:** Completed

**Linear:** [LEA-18](https://linear.app/leaf-node/issue/LEA-18)

**Goal:** the collector's greenhouse appears as a 3D space they can look around, with the List view as a toggle and fallback.

**Checklist**
- [x] TresJS and Three.js loaded only on greenhouse pages, as a separate bundle, confirmed in the production build.
- [x] The cozy sunroom built in code: wooden floor, warm walls and ceiling, a wall of big windows, a rug, and an armchair with a side table.
- [x] One wooden shelf with two tiers of 6 slots against a side wall, lit from the side by the windows, with the 12 slot positions as a fixed list.
- [x] The shared slot map and the Step 1 List view updated to the new arrangement: upper tier 1–6 and lower tier 7–12, left to right, shown as two rows of 6 cards.
- [x] The simple look: light window glass, soft shadow patches under pots, the shelf and the furniture, soft ambient light plus one warm sunlight.
- [x] Rendering only when something changes, with screen resolution capped at 2×.
- [x] The camera inside the sunroom facing the shelf, able to turn a little, tilt and step closer or back, but never leave the room or go behind the shelf, working with mouse and touch.
- [x] A simple placeholder pot in each occupied slot, until Step 3 adds the real models.
- [x] Clicking or tapping a plant highlights it and opens the side panel with its photos and details. On phones the panel is a bottom sheet. Selecting another plant switches the panel.
- [x] A "List view" toggle between the 3D view and the Step 1 card view.
- [x] Automatic switch to the card view if the browser can't show 3D, the 3D view fails to start, or graphics are lost mid-session, each reported to Sentry. `?view=list` forces the card view.
- [x] With reduced motion on, no camera glides, damping or idle movement.
- [x] Keyboard in 3D: arrow keys turn the camera, + and − zoom, Tab moves between placed plants, and Enter opens a plant's panel.
- [x] Tests for this step written and passing.

**Done when:** a collector opens `/greenhouse`, finds themselves in a cozy sunroom facing a two-tier shelf with their placed plants as pots, can look around and step closer or back by mouse, touch or keyboard, and can open any plant's panel. The List view shows the same two rows of 6. The marketplace and collection pages don't download any 3D code. A browser with 3D turned off shows the card view.

### Step 3 — Plant models

**Status:** Completed (merged)

**Linear:** [LEA-19](https://linear.app/leaf-node/issue/LEA-19)

**Goal:** each plant appears as a recognisable potted-plant model that matches its growth habit and growth stage.

**Checklist**
- [x] The source models downloaded from Poly Pizza into a source folder, with any that couldn't be fetched listed for the project owner to download by hand.
- [x] The model preparation script, re-runnable, that takes the Isa Lousberg models, recolours all leaves to a shared palette of 3–4 greens and each model's own pot terracotta, strips unused data and compresses them as `.glb` files with Meshopt, leaving geometry otherwise unchanged.
- [x] The Climbing model, built by the script: the pack's pothos vines wound up a simple moss pole, in a pot from the pack.
- [x] The six models, imported through Vite with content-hashed file names: Upright, Trailing, Climbing, Rosette, Clumping and the default sprout, together under 1.5 MB, enforced by a CI check.
- [x] The server sending each plant's model key, worked out from its growth habit, and the default key for a plant whose custom species name is pending review. If custom names (Personal Collection Step 6) don't exist yet, this falls back to the default only when a species has no growth habit.
- [x] Each model scaled by growth stage: Cutting smallest, then Rooted cutting, Juvenile and Mature, with Juvenile size when no stage is set. The whole model scales, pot included. One Mature size fits both tiers, with any board above the top tier removed or raised if it gets in the way.
- [x] Subtle variation for plants sharing a model: a slightly different palette green and a few percent of size, fixed by plant ID.
- [x] Progressive loading: the room first, placeholder pots in occupied slots, then models replacing them as they load. Only the layout's models are downloaded, each once, with shared geometry and palette materials reused across plants.
- [x] Prefetching the 3D bundle and the layout's models when the Greenhouse link is hovered or focused.
- [x] A credits file next to the models, naming each model's creator, source link and licence, for the "About this demo" page to read when it's built.
- [x] Tests for this step written and passing.

**Done when:** a greenhouse with a trailing pothos, an upright sansevieria and a plant with a pending custom name shows the matching models, all in terracotta pots, with a Cutting (and its pot) visibly smaller than a Mature plant of the same habit, and two plants of the same habit looking slightly different. Mature plants fit their tier. All the model files together are under about 1.5 MB.

### Step 4 — Arranging plants in 3D

**Status:** Completed (merged)

**Linear:** [LEA-20](https://linear.app/leaf-node/issue/LEA-20)

**Goal:** collectors can arrange their greenhouse directly in the 3D view, including rotating plants.

**Checklist**
- [x] The Edit layout toolbar in the 3D view, with Done and Cancel, sharing the Step 1 draft and saving.
- [x] A "+" marker on empty slots in Edit layout, opening the plant picker.
- [x] Rotate-left and rotate-right buttons in the plant panel during Edit layout, in 45° steps, and the arrow keys rotating the selected plant while its panel is open.
- [x] A Remove button in the plant panel during Edit layout.
- [x] Placing, moving and removing in 3D update the card view too, since both edit the same draft.
- [x] Editing by touch on phones and tablets.
- [x] Tests for this step written and passing.

**Done when:** in 3D, a collector can turn on Edit layout, place a plant in an empty slot, move another, rotate one through all 8 directions, remove one, and press Done, and the result is the same in the card view and after a refresh. All of this also works by keyboard and on a phone.

### Step 5 — Public greenhouse and sharing

**Status:** Not started · **Waits for Accounts Steps 4–5 and Personal Collection Steps 4 and 7**

**Linear:** [LEA-21](https://linear.app/leaf-node/issue/LEA-21)

**Goal:** collectors can make their greenhouse public and share it, and visitors see it read-only without anything private.

**Checklist**
- [ ] The public/private setting, private by default:
  - [ ] `PATCH /api/greenhouse`;
  - [ ] a toggle on the greenhouse page next to the share link;
  - [ ] the same setting in Settings › Privacy, alongside plant visibility.
- [ ] `GET /api/collectors/:username/greenhouse`, using the shared permission rules, returning not found when the greenhouse is private, the collector is suspended, or the username doesn't exist.
- [ ] The public response shape: only public plants, each with only its public card details (photos, species, cultivar, growth stage, traits) and its model key. Slots with private plants are left out.
- [ ] The `/:username/greenhouse` page, read-only, in 3D and the card view: visitors can look around and open a plant's panel, with no edit controls, readings or badges.
- [ ] A "No plants on display yet" note for public greenhouses with no public plants.
- [ ] The share link shown on the greenhouse page, with a copy button, while the greenhouse is public.
- [ ] The public profile's greenhouse section linking to `/:username/greenhouse`.
- [ ] "greenhouse" on the reserved usernames list, if the existing page-name rule doesn't already cover it.
- [ ] Privacy tests covering the owner, another collector, a visitor who isn't signed in, an admin, and a suspended owner.
- [ ] Tests for this step written and passing.

**Done when:** a collector makes their greenhouse public, and a visitor who isn't signed in can open the share link and see only the public plants, with no nicknames, notes, prices or readings. Making it private, or suspending the collector, makes the link show not found. Making it public again brings the same link back.

### Step 6 — Connections, end-to-end journey and polish

**Status:** Not started · **Waits for Steps 1–5** (connections also wait for Personal Collection Step 5 and Accounts Step 6)

**Linear:** [LEA-22](https://linear.app/leaf-node/issue/LEA-22)

**Goal:** the greenhouse stays correct as plants are deleted, sold and accounts removed, and the whole feature works smoothly as one journey.

**Checklist**
- [ ] The confirmed-sale transfer (Personal Collection Step 5) removes the plant from the seller's greenhouse in the same all-or-nothing operation.
- [ ] Account deletion (Accounts Step 6) removes the greenhouse in the same all-or-nothing operation.
- [ ] A Playwright test of the full journey in Chromium, in both the 3D view and a forced card view: add plants, arrange them, save, refresh, make the greenhouse public, view it as a visitor, make it private, and delete a placed plant.
- [ ] A short Playwright check that the greenhouse opens in WebKit (Safari's engine) and Firefox.
- [ ] Layouts that work well on phones and tablets, including the bottom sheet and touch editing.
- [ ] An accessibility pass: keyboard use in 3D and the List view, labels, focus, contrast, and reduced motion.
- [ ] A performance check: the separate 3D bundle, the model size budget, and smooth movement on a phone.
- [ ] Error states, such as a failed save, a version conflict, a model that fails to load, and 3D failing to start.

**Done when:** the end-to-end tests pass in CI, a sold or deleted plant disappears from the greenhouse, every greenhouse page works by keyboard and passes the contrast checks, and the greenhouse moves smoothly on a phone.
