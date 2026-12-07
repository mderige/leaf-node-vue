# Leaf Node — Specification

---

## Overview

Leaf Node is a web app for rare-plant collectors. It combines a marketplace with a personal collection manager and a customizable 3D virtual greenhouse. Collectors can attach live sensors to their featured plants and watch real-time conditions, such as soil moisture, temperature, humidity, and light, directly on those plants inside the 3D greenhouse. It is built for rare-plant enthusiasts who want one place to find, track, buy and sell, show off, and keep their plants healthy.

The first release (v1) is a portfolio and demo release, not a public launch. It should be polished and realistic end to end, uses simulated sensors, and keeps legal, safety, and launch work light.

## Background & Problem Statement

Rare-plant collectors currently rely on a patchwork of marketplaces, social platforms, spreadsheets, photo libraries, and direct messages. Finding trustworthy specimens, keeping consistent records for each plant, arranging purchases, and presenting a collection as a whole are all difficult.

Caring for high-value plants adds a second problem. A single rare specimen can be worth hundreds or thousands of dollars, yet most collectors check on their plants by eye and by memory. A missed watering, a cold night, or a sudden humidity drop can damage a plant before anyone notices. Plant sensors exist, but their data lives in separate apps that have no connection to the collector's records, listings, or showcase.

Leaf Node brings these pieces together. The collection is the source of truth for each specimen, the marketplace moves plants between collectors, and the virtual greenhouse is both a showcase and a live monitoring view. A plant is tracked from the day it is acquired, through its care history, to the day it is sold.

------

## Goals

- Make discovering rare plants clear, searchable, and trustworthy.
- Give collectors one reliable place to keep records, photos, and care logs for every individual specimen.
- Let collectors buy and sell specimens with each other, with the conversation kept inside the app.
- Give collectors a personal, immersive 3D greenhouse that shows off their collection.
- Show live sensor readings on featured plants so collectors can see how their plants are doing at a glance.
- Help collectors understand their plants' care patterns over time.
- Keep the experience usable for collectors without sensors or without a 3D-capable device.
- Demonstrate the full journey, from discovering a plant to watching it live in a greenhouse, as a convincing portfolio piece.

------

## User Roles

### Collector

- Can create an account, manage their profile, and sign in from any device.
- Can browse and search the marketplace, view other collectors' profiles, follow collectors, and report a profile or a public photo.
- Can tell a seller they are interested in a listing and chat with the seller about it.
- Can confirm or decline a plant a seller has marked as sold to them.
- Can add, edit, and remove plants in their own collection, including photos, notes, and care logs.
- Can build and customize their own greenhouse and place plants from their collection in it.
- Can connect sensors to plants in their greenhouse, set care ranges, and view live readings and history.
- Can choose what is public and what stays private, and can delete their account.
- Can only view and edit their own collection, greenhouse, sensors, listings, and chats.

### Seller

- Is a collector who has created one or more marketplace listings.
- Can create, edit, pause, and close their own listings.
- Can see interest in their listings, chat with interested buyers, and mark a listing as sold to one of them.

### Visitor

- Is someone who is not signed in or who is viewing another collector's public content.
- Can browse public listings and public collector profiles, and report a profile or a public photo.
- Can view a collector's public greenhouse in a read-only mode.
- Cannot see any private collection records, chats, or live sensor information.

### Administrator

- Is an internal team member.
- Can review and moderate listings, profiles, photos, chats, and reported content.
- Can suspend accounts that break the community rules.
- Can manage the supported plant list, review custom plant names submitted by collectors, and manage featured content.
- Cannot change a collector's private records except to resolve a reported issue or a support request.

------

## Core Features

### 1. Accounts & Collector Profiles

Collectors register and sign in. Each collector chooses a unique username, which forms their public profile link and cannot be changed once chosen. A profile has a name, an avatar chosen from a set of preset botanical avatars, and a short bio, and shows the collector's public plants, public greenhouse, and current listings. Every public profile has a Report option, which anyone viewing it can use to send the profile, with a short reason, to the administrators' reports queue. Collections and greenhouses are private by default, and each collector chooses what to make public. Collectors can choose whether temperatures show in Fahrenheit or Celsius. A collector can delete their account, except while a sale they are part of is waiting for the buyer to confirm or decline; they see a message explaining why until it is resolved. Deleting an account removes their profile, plants, greenhouse, listings, history, and chat messages; the other person in each chat sees a note that the user has left. A deleted account's username can never be used again. Simple placeholder terms of service and privacy policy pages are linked from sign-up.


### 2. Personal Collection

Each collector keeps an inventory of the individual plants they own. A specimen record holds its botanical identity and cultivar, nickname, photos, growth stage, notes, where and when it was acquired, and distinguishing traits such as node count and variegation. Species are chosen from a shared list managed by administrators, and a collector whose plant is not on the list can submit a custom name for review. The plant can be used straight away, and its name is marked as pending until an administrator approves it, merges it with an existing species, or rejects it. After a rejection, the collector is asked to choose a listed species or submit a corrected name, and the plant stays usable meanwhile. Each plant can have up to 10 photos of up to 10 MB each. Wherever a plant photo is publicly visible, on a public plant or a listing, anyone viewing it can report it with a short reason, and the report goes to the administrators' reports queue. Collectors can also record what they paid and what they think a plant is worth. Every plant has a care log where collectors record watering, repotting, feeding, and similar events, and can edit or delete entries. A plant can be marked as available for sale directly from its record, and can still be edited while it has an active listing; the changes show on the listing. Deleting a plant removes its record, photos, care log, and readings history, empties its greenhouse slot, and disconnects its sensor; deleting a plant with an active listing closes the listing. A plant cannot be deleted while a sale of it is waiting for the buyer to confirm or decline. Basic collection statistics show the total number of plants and the number of different genera.


### 3. Virtual Greenhouse

Every collector has a personal 3D greenhouse. It starts as a glass-walled space with wooden shelves, and collectors fill it with plants from their own collection. They choose which plants to display, place them on the greenhouse's 12 fixed shelf slots, rotate them, and remove them again without affecting the collection record. Selecting a plant in the greenhouse opens a panel with its photos, details, and, if a sensor is attached, its live readings. Plants appear as a small set of generic potted-plant models chosen by genus or growth habit, not a unique model for every cultivar. Layouts are saved, so the greenhouse looks the same on the next visit. Collectors can share a read-only view of their greenhouse with others through a permanent link. On devices that cannot show 3D, the same plants and live readings appear as a simple card view. Later releases add more furniture, themes, and lighting options.


### 4. Sensor Setup & Care Ranges

Collectors add a sensor to a featured plant (in v1, a simulated one) through a short guided setup, then check that readings are arriving. Each featured plant has one sensor that reports all four readings. A collector can move a sensor to a different plant and disconnect it at any time. The simulated readings follow realistic patterns, such as warmer, brighter days and soil that slowly dries out, and logging a watering raises the soil moisture again. Collectors can also trigger test scenarios on a simulated sensor, such as drying out, a cold snap, or going offline, to see how the greenhouse responds.

For each featured plant, the collector sets the healthy range for each reading, starting from suggested ranges based on the plant's genus, which they can adjust. A reading inside the range is healthy, a reading up to 10% outside it is at risk, and anything further out needs attention. Light is judged by the plant's total light over the day, so darkness at night never counts against it. Temperature uses one range for day and night.


### 5. Live Plant Telemetry (Featured Plants)

This is Leaf Node's signature feature. A collector can mark any plant in their greenhouse as a featured plant (up to 6 at a time) and connect a sensor to it. Once connected, the plant reports its conditions live, and the readings appear on the plant inside the 3D greenhouse, so a collector can look around their greenhouse and see at once which plants are thriving and which need attention. Supported readings are soil moisture, air temperature, humidity, and light.

Each featured plant shows one health badge at a glance, and selecting it shows exact current values. The badge shows the worst state among its four readings: if any reading needs attention, the plant needs attention. Every reading shows how fresh it is. A sensor with no reading for three expected intervals counts as offline, which overrides every other state; its last values are shown greyed, with how long ago they were seen, instead of as if they were current. Plants without sensors work as normal and simply do not show live data. If a plant is unfeatured or removed from the greenhouse, its sensor is disconnected and its history stays on the plant's record; featuring it again starts new readings.

In v1 the sensors are simulated: readings come from a built-in simulator rather than real hardware. **Known limitation:** the app does not label readings as simulated, so v1's readings do not describe the collector's real plant. Anyone presenting v1 should describe the telemetry as simulated.


### 6. Care History & Insights

Leaf Node keeps a history of each featured plant's readings and shows it as simple charts over days, weeks, and months. Collectors can see trends, such as how quickly a pot dries out or how much temperature varies overnight, and care-log events like watering, repotting, or feeding are marked on the charts to show how they affected conditions. Detailed readings are kept for 30 days, and older history is kept as hourly and daily averages. A plant's care history and care log stay with its record for as long as the collector owns it. When a sale is confirmed, the plant's care history and care log are deleted, and the new owner starts fresh.


### 7. Marketplace & Listings

The marketplace is where collectors discover rare plants offered for sale. Collectors can search by common name, botanical name, genus, species, or cultivar, and narrow results by genus, growth stage, price, and where a plant can ship. A row of featured listings and public greenhouses, chosen by administrators, appears at the top of the Discover page. Each listing is one specimen from the seller's collection and shows its photos, description, traits, price in US dollars, the seller, the region it ships from, and where the seller will ship it. A plant can have only one active listing at a time. A listing is an offer, separate from the plant itself, so closing a listing never removes the plant from its owner's collection. The listing form reminds sellers to follow the laws that apply to protected or restricted plants; Leaf Node does not check species against these rules, and administrators remove listings that are reported. Collectors can save listings to a wishlist; a listing that sells stays in the wishlist, marked as sold, until the collector removes it.


### 8. Listing Chat & Sales

A buyer taps "I'm interested" on a listing and can add a short note. To prevent spam, a collector can send one interest request per listing and a limited number of requests each day. The seller sees requests in a simple inbox and can open a chat with any interested buyer. Each chat belongs to one listing and is between the seller and that buyer only; no email addresses are shared. A short safety note appears on listings and in chats, and either person can report a chat. The buyer and seller agree on payment and shipping in the chat and complete them outside the app.

When the deal is done, the seller marks the listing as sold to one of the buyers they have chatted with, after a clear confirmation step. The plant then waits as an incoming plant for that buyer. When the buyer confirms they have received it, the plant moves to the buyer's collection, leaves the seller's greenhouse, has its sensor disconnected, and the sale is final. If the deal fell through, the buyer can decline, and the plant stays with the seller and the listing automatically becomes active again. Only the plant's species, cultivar, growth stage, and traits (node count and variegation) carry over to the buyer; the seller's photos, nickname, notes, and prices stay private. The buyer's record shows the sale date and the seller as where the plant was acquired.

When a listing is sold or closed, or its plant is deleted, the remaining interest requests close and its chats become read-only. Collectors see new interest requests, new chat messages, and incoming plants through unread badges inside the app.


### 9. Community & Public Greenhouses

Collectors can browse other collectors' public profiles and public greenhouses, and follow collectors they like. Following adds a collector to a list for quick access to their profile; there is no activity feed in v1. Public greenhouses show plants only: live sensor information is never shown to visitors.


### 10. Administration

Administrators use one admin screen to work through reported listings, profiles, photos, and chats; remove content that breaks the community rules; suspend accounts; manage the species list and review custom plant names, approving them, merging them with an existing species, or rejecting them; and choose the featured listings and greenhouses shown on the Discover page. A suspended collector can still sign in and view their own content, but cannot change anything, list plants, or chat, and their profile and listings are hidden from everyone else while the suspension lasts.


### 11. Demo Content

Leaf Node is set up with sample collectors, listings, plants, and public greenhouses, so the marketplace and community pages look realistic from the first visit. Demo plants use real plant photos from free-to-use libraries, each checked to show the right plant, and an "About this demo" note credits the photographers.

------

## Non-functional Requirements

- **Accessibility** — Controls work with a keyboard, have meaningful labels, and use sufficient color contrast. Motion respects collectors' reduced-motion preferences.
- **Performance** — The greenhouse loads progressively, and loading 3D content never slows down the marketplace or collection pages.
- **Devices and browsers** — Works in current versions of Chrome, Safari, Firefox, and Edge. The marketplace and collection work well on phones and tablets; greenhouse editing is designed for desktop first.
- **3D fallback** — Collectors whose device cannot show 3D can still use every other feature and see live readings in the card view.
- **Security and privacy** — Private collections, greenhouses, chats, and sensor data are visible only to their owner, and this is enforced by the server, not just hidden in the interface. Everything is private by default.
- **Reliability** — Greenhouse layouts and live readings survive a page refresh or signing in again, and live updates resume on their own after a dropped connection.

------

## Success Criteria (v1)

v1 succeeds when the full demo journey works end to end without errors:

1. A collector signs up, adds plants, and places them in their greenhouse.
2. They feature a plant, connect a simulated sensor, and watch its readings and health badge update live.
3. A test scenario (such as drying out) visibly changes the plant's health badge, and logging a watering brings it back.
4. The collector lists a plant; another collector finds it, expresses interest, and chats with the seller.
5. The seller marks it sold, the buyer confirms receipt, and the plant appears in the buyer's collection and can be placed in their greenhouse.
6. Refreshing the browser or signing in again restores everything as it was.

------

## Out of Scope (v1)

The following are not part of the first release. They may be considered for later versions.

**Platform and launch**
- Native iOS and Android apps. Leaf Node is web-only for v1.
- A public launch. v1 is a portfolio and demo release.
- Full legal terms of service and privacy policy (v1 uses placeholder pages).
- Exporting a collector's data.
- Uploading a custom profile avatar. v1 offers a set of preset avatars.

**Live telemetry**
- Real sensor hardware and vendor integrations. v1 uses simulated sensors only, and readings come from a built-in simulator.
- Showing a plant's live sensor status to visitors in public greenhouses.
- Alerts about plant conditions. v1 provides real-time monitoring only: collectors see live readings and health status in the greenhouse, but are not notified when readings leave their healthy range or a sensor goes offline.
- Separate day and night care ranges.

**Marketplace, payments, and shipping**
- Listings with a quantity, and selling cuttings while keeping the mother plant. Each listing is one specimen.
- Prices in currencies other than US dollars.
- Checking listings against protected or restricted plant rules (such as CITES).
- Real payment processing and escrow.
- Shipping label generation.
- Weather-aware shipping warnings.

**Photos**
- Storing photos in AWS S3 and serving them through Cloudflare (v1 stores them in the database).
- Server-side photo processing, such as resized versions and thumbnails.

**Trading**
- Trading plants between collectors, including "Have" and "Want" lists, suggested matches, trade proposals, and trade status tracking. v1 supports buying and selling through the marketplace only.
- Cash adjustments in trades.
- Local matching of collectors by distance (such as within 10, 25, or 50 miles).
- Trader reviews and ratings.

**Messaging and community**
- Direct messaging outside of a listing. v1 chat is limited to a seller and an interested buyer, about one listing.
- Blocking other collectors.
- Email and push notifications. v1 uses unread badges inside the app only.
- Posts, photo highlights, and an activity feed of followed collectors.
- Likes and comments.

**Trust and verification**
- Sharing a plant's care history with buyers, including passing it on to a new owner. In v1, a sold plant does not keep its care history.
- Digital plant passports.
- Proof-of-life photo and video capture with timestamped verification.

**Plant intelligence**
- Automatic plant identification from photos.
- Prediction of variegation or other genetic traits.

**Greenhouse**
- Multiplayer or real-time collaborative greenhouse editing.
- A full greenhouse construction or design simulator.
- Free-form placement of plants and décor anywhere in the space (v1 uses fixed shelf positions).
- Additional furniture, themes, and lighting options beyond the initial greenhouse.

**Plant care guidance**
- Guided unboxing and acclimatization checklists. These are explicitly not part of the application.

------

## Technical Stack

- **Frontend** — Vue 3 with TypeScript, built with Vite
- **3D Graphics** — Three.js with TresJS
- **State Management** — Pinia
- **Routing** — Vue Router
- **Styling** — Tailwind CSS
- **Backend** — Node.js with TypeScript and Express, with Zod for request validation
- **Database** — PostgreSQL, with Drizzle as the ORM
- **Code Organization** — One repository with the frontend, the backend, and a shared package of Zod schemas and types used by both
- **Live Telemetry** — A built-in sensor simulator running as a separate worker for v1, PostgreSQL LISTEN/NOTIFY to tell the API about new readings, server-sent events to carry live readings to the browser with automatic reconnection, and time-partitioned PostgreSQL tables with a rollup job for sensor history (TimescaleDB only if volume demands it)
- **Listing Chat** — Messages sent through the API, stored in PostgreSQL, and delivered over the same server-sent events channel as live readings
- **File Storage** — For v1, plant photos are stored in PostgreSQL behind a swappable photo storage layer; the browser converts iPhone (HEIC) photos and removes location data before upload. After v1, photos move to AWS S3, uploaded directly from the browser. 3D assets are stored in AWS S3
- **CDN** — Cloudflare
- **Authentication** — Clerk for sign-in only; collector profiles are stored in our own database
- **Error Monitoring** — Sentry for the frontend and backend
- **CI/CD** — GitHub Actions to run tests and deploy
- **Testing** — Vitest, Vue Test Utils, Supertest, Playwright
- **Deployment** — AWS Amplify for the frontend; a container host (such as Render, Fly.io, or ECS) for the backend and simulator worker, since live updates need long-lived connections
