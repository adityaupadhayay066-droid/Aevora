# Aeora — Complete Frontend Functionality, State, Data Accuracy & UI/UX Issues Report

> **Phase 1 Audit Deliverable (Read-Only Analysis)**
> Inspected `Ai travel assistant/frontend` (`index.html`, `src/styles/*`, `src/app/*`, `src/pages/*`, `src/components/*`, `src/hooks/*`, `src/data/*`, `src/services/*`) cross-verified against `Ai travel assistant/backend` (`controllers/*`, `services/*`, `models/*`, `routes/*`) and live MySQL / CSV registries.

---

## Summary by Severity

| Priority | Count | Primary Categories |
| :--- | :---: | :--- |
| **Critical** | 7 | Destination gateway state corruption (Netarhat / Valley of Flowers / Udaipur / unresolved gateways), runtime crash (`getTripCarbon`), account deactivation missing password, SOS split-brain, CSS unlayered Tailwind v4 overrides, `AdminConsolePage` double layout shell, missing dialog CSS & Stay card mobile/tablet overflow |
| **High** | 18 | API field mismatches (`FoodExplorer`, `AdminUsers`, `Profile`, `MyTrips`, `Activity`, `AdminCorridors`), stale URL/closure state in `useMultiModalSearch`, live transport normalization bugs (`480 km`, hardcoded BBS coords, over-filtering, masked 400 errors), broken `/destinations/:id` links, `Navbar` containing-block/overflow traps, Windows light-mode `<select>` dropdowns, `DashboardLayout` underline/stacking bugs, `AdminLayout`/`AIStudioLayout` drawer accessibility, `EmergencySOSPopover` clipping, `Footer` mobile overflow, `Admin*`/`AIStudio` grid/table overflows, `RouteExplorer` HUD overlap, `InteractiveRouteCard` desync, `AIForecastPanel` cramped cards, `DestinationCard` uneven heights, `BookingModal` accessibility & button wrap, `BookingTrackerPanel` close button overlap |
| **Medium** | 8 | Stale state on destination switching (`DestinationBookingStudio`, `DestinationAIRouteAdvisor`), unwrapped Admin mutations, RBAC check drift & `/profile` guard, incomplete `RouteFilterBar`/`DestinationsPage` keyboard list & promo estimate sync, `Button`/`GlassCard` API conflicts, 4-palette/4-radius design-token drift, missing `no-scrollbar` / `LiveTrainTrackerModal` a11y, missing global `:focus-visible` & `<16px` mobile inputs |
| **Low** | 6 | Dead/unused CSS classes & `BackgroundImage` pause selector mismatch, unused font loads & orphaned legacy components (`ExplorePage`, `DestinationSection`, `useRouteExplorer`, Checkpoint scaffolds, `PlaceholderPage` copy), `EditorialDestinationsSection` index mismatch, `findDestinationGuide` array mutation & UTC date drift |

---

## Critical Priority Issues

### C1 — Destination Gateway Hardcoded to Bhubaneswar (`BBS`) Instead of Destination Gateway (`Ranchi RNC` / Actual Record)
- **Page name**: Destination Detail & AI Booking Studio (`/destinations/netarhat` and other `/destinations/:id` pages)
- **Component name**: `DestinationBookingStudio`, `DestinationAIRouteAdvisor`, `DESTINATION_BOOKING_META` / `getDestinationBookingMeta`
- **File path**:
  - `Ai travel assistant/frontend/src/data/destinationBookingMeta.js` (lines `38, 64, 77, 90-92, 128-153, 168-222`)
  - `Ai travel assistant/frontend/src/data/destinationsData.js` (lines `138, 223, 265, 308, 414, 518, 560, 602, 643-644, 685-686`)
  - `Ai travel assistant/frontend/src/components/destination/DestinationBookingStudio.jsx` (lines `40-108`)
  - `Ai travel assistant/backend/services/stationResolver.js` (lines `347-447`)
- **Issue description**: Selecting **Netarhat** displays: Heading `"Best Transport to Netarhat"`, Destination Gateway `"Bhubaneswar (BBS)"`, Route cards showing journeys to Bhubaneswar (e.g. `Tatanagar Jn -> Bhubaneswar`), while the prose description says to travel via Ranchi (`RNC`). Similarly, `'valley-of-flowers'` (Uttarakhand) hardcodes `stationQuery: 'Shimla (SML)'` (Himachal Pradesh), `'udaipur'` hardcodes `'Jaipur (JP)'` despite `UDZ` existing in MySQL, `'darjeeling'` hardcodes `'Kolkata (HWH)'` & `stayHub: 'Sikkim'`, `'coorg'` & `'hampi'` bypass `MYS`/`HPT`, and `'pangong-lake'`/`'srinagar'`/`'spiti-valley'`/`'munnar'`/`'alleppey'`/`'andaman-islands'` fail `stationResolver.resolveStation()` with HTTP `400 STATION_NOT_FOUND`.
- **Root cause**:
  1. `destinationBookingMeta.js` duplicates gateway strings separately from `destinationsData.js`'s `startingStation` / `region` / `transitGateway`, with incorrect hardcoded overrides (`netarhat -> 'Bhubaneswar (BBS)'`, `valley-of-flowers -> 'Shimla (SML)'`, `udaipur -> 'Jaipur (JP)'`).
  2. `backend/services/stationResolver.js` checks raw input `"Station Name (CODE)"` against `station_code` and `station_name` without extracting the parenthetical code `(CODE)`, causing valid stations in MySQL (`MYS`, `ERS`, `HPT`, `NJP`, `DDN`, `HW`, `ALLP`, `SML`, `KLK`, `CDG`, `GHY`, `JAT`) or airport/ferry hubs (`IXL`, `SINA`, `IXZ`, `HVL`) to return `null` (`400`).
  3. On `netarhat`, whenever a user searches from nearby Tatanagar or receives Bhubaneswar routes, `DestinationBookingStudio` pairs `Best Transport to Netarhat` + Ranchi prose with Bhubaneswar routes because `stationQuery` was `'Bhubaneswar (BBS)'`.
- **Recommended correction**: Make the selected destination record (`destinationsData.js` / `/api/destinations` `startingStation`, `transitGateway`, `name`, `region`) the authoritative source for gateway lookup; fix all drifted entries in `destinationBookingMeta.js` (`netarhat -> 'Ranchi (RNC)'`, `'valley-of-flowers' -> 'Dehradun (DDN)'` / Haridwar, `udaipur -> 'Udaipur (UDZ)'`, etc.); enhance `stationResolver.js` to extract parenthetical codes `(XXX)` cleanly and recognize gateway hubs; handle 0-route results honestly with an explicit feeder-transfer + empty state instead of displaying mismatched corridors.
- **Priority**: Critical

### C2 — Runtime `TypeError` Crash on Trip Carbon Calculation (`/dashboard/carbon`)
- **Page name**: Carbon Footprint & Rail Sustainability (`/dashboard/carbon`)
- **Component name**: `DashboardCarbonPage`
- **File path**: `Ai travel assistant/frontend/src/pages/dashboard/FoodCarbonAiHistoryPages.jsx` (lines `177-184`) vs `Ai travel assistant/frontend/src/services/api/dashboardApi.js` (lines `167-169`)
- **Issue description**: Clicking `"Calculate CO2"` on any saved trip fails immediately with `dashboardApi.getTripCarbon is not a function`.
- **Root cause**: `DashboardCarbonPage` calls `dashboardApi.getTripCarbon(tripId)` (line `179`), whereas `dashboardApi.js` exports `getTripCarbonEmission(tripId)`.
- **Recommended correction**: Call `dashboardApi.getTripCarbonEmission(tripId)` in `FoodCarbonAiHistoryPages.jsx` (and expose `getTripCarbon` alias in `dashboardApi.js` for compatibility), plus replace `JSON.stringify(tripDetail.emissions)` with readable formatted fields.
- **Priority**: Critical

### C3 — Account Deactivation Always Fails With 401 (`password` Omitted)
- **Page name**: Member Profile (`/dashboard/profile`)
- **Component name**: `DashboardProfilePage`
- **File path**: `Ai travel assistant/frontend/src/pages/dashboard/NotificationsPaymentsCouponsProfilePages.jsx` (lines `458-468`) vs `Ai travel assistant/backend/controllers/profileController.js` (lines `231-247`)
- **Issue description**: Clicking `"Deactivate Account"` confirms via `window.confirm` and calls `dashboardApi.deactivateAccount()` with no password, returning an authentication error from `/api/profile/deactivate`.
- **Root cause**: `profileController.deactivateAccount` verifies `user.matchPassword(req.body.password)`, which fails when `password` is `undefined`.
- **Recommended correction**: Add a password input confirmation modal/inline prompt before invoking `dashboardApi.deactivateAccount(password)`.
- **Priority**: Critical

### C4 — Emergency SOS Split-Brain (`SecurityAlert` vs `SosAlert`) & Wrong Field Mapping in Admin
- **Page name**: Admin Overview (`/admin`), Admin SOS Command Center (`/admin/sos`), Admin Console (`/admin/console`)
- **Component name**: `EmergencySOSPopover`, `AdminSosPage`, `AdminOverviewPage`, `AdminConsolePage`
- **File path**:
  - `Ai travel assistant/frontend/src/components/sos/EmergencySOSPopover.jsx` (line `287`)
  - `Ai travel assistant/frontend/src/pages/admin/AdminIntelligenceSafetyPages.jsx` (lines `175-180, 221-232`)
  - `Ai travel assistant/frontend/src/pages/admin/AdminOverviewPage.jsx` (lines `401-415`)
  - `Ai travel assistant/frontend/src/pages/admin/AdminConsolePage.jsx` (lines `503-520`)
  - `Ai travel assistant/backend/controllers/sosController.js` (lines `50-64`)
  - `Ai travel assistant/backend/controllers/securityController.js` (`triggerSOS`)
- **Issue description**: SOS alerts dispatched via the navbar `EmergencySOSPopover` never appear in Admin `Live SOS Signals`, and any `SosAlert` records render `"SOS Signal"` / `"Location unavailable"` without GPS coordinates.
- **Root cause**: `EmergencySOSPopover` posts to `POST /api/security/sos` (writing to `SecurityAlert` with `alert_type: 'SOS_DISPATCHED'` and metadata nested inside `details`), whereas `GET /api/sos/alerts` queries only the `SosAlert` table (`user_name`, `email`, `location`, `device`, `status`, `timestamp`). Additionally, `AdminSosPage` reads non-existent top-level properties `s.emergency_type`, `s.location_name`, `s.latitude`, `s.longitude`.
- **Recommended correction**: Merge `SOS_DISPATCHED` records from `SecurityAlert` + `SosAlert` cleanly in `sosController.getAlerts` (or in `AdminSosPage` from `secRes` + `sosRes`), normalizing `emergency_type`, `location_name`, `latitude`, `longitude`, `user_name`, and `created_at/timestamp`.
- **Priority**: Critical

### C5 — Unlayered CSS in `theme.css` Overrides Tailwind v4 `@layer utilities`
- **Page name**: Global / AI Studio / Dashboard / Admin / Home (Globe)
- **Component name**: `StudioPrimitives`, `AIStudioOverviewPage`, `AssistantPage`, `PredictionsPage`, `TripPlannerPage`, `AgentsPage`, `KnowledgeExplorerPage`, `KnowledgeGraphPage`, `VoiceStudioPage`, `HistoryPage`, `SavedResultsPage`, `BookingsModulePages`, `LiveTrainTrackerModal`, `Globe3DSection`, `GlassCard`
- **File path**: `Ai travel assistant/frontend/src/styles/theme.css` (lines `88-571`), `Ai travel assistant/frontend/src/styles/index.css` (lines `1-2`)
- **Issue description**: Tailwind utility classes like `text-[#C7AD85]`, `font-mono`, `text-xs`, `bg-[#080C0A]`, and `rounded-lg` are silently ignored on elements also carrying `.atelier-kicker`, `.atelier-input`, `.atelier-btn-*`, or `.glass-card`. Non-interactive containers (including the 3D WebGL Globe wrapper) also lift `-4px` on hover.
- **Root cause**: In Tailwind v4 (`@import "tailwindcss"`), unlayered CSS rules have higher cascade priority than `@layer utilities`. Everything after line `87` of `theme.css` sits outside `@layer components`.
- **Recommended correction**: Wrap all class definitions in `theme.css` (lines `89-418` and custom helpers) inside `@layer components { ... }`, and isolate hover lift (`translateY(-4px)`) to `.glass-card-interactive:hover`.
- **Priority**: Critical

### C6 — Double Layout Shell & Stack of Top Padding on `AdminConsolePage`
- **Page name**: Admin Legacy Operations Console (`/admin/console`)
- **Component name**: `AdminConsolePage`, `AdminLayout`
- **File path**: `Ai travel assistant/frontend/src/app/router.jsx` (lines `316-324`), `Ai travel assistant/frontend/src/pages/admin/AdminConsolePage.jsx` (lines `160-163`), `Ai travel assistant/frontend/src/app/layouts/AdminLayout.jsx` (lines `331, 400, 489`)
- **Issue description**: Rendering `/admin/console` inside `<AdminLayout>` stacks two full-page shells (`pt-16` + `h-12` + `py-7` + `min-h-screen pt-24 sm:pt-28`), producing ~236–252px of empty space at the top and a conflicting `#0B100D` inner block inside `#080B09`.
- **Root cause**: `AdminConsolePage` retained its standalone pre-layout outer `<div>` and `<Container>` wrapper when mounted inside `AdminLayout`.
- **Recommended correction**: Remove the outer `min-h-screen pt-24` and `<Container>` wrappers in `AdminConsolePage.jsx`, keep `<div className="space-y-6">`, and switch `DashboardSectionHeader` to `AdminSectionHeader`.
- **Priority**: Critical

### C7 — Missing `.aveora-sos-dialog` Styling & Card Button Overflow in `StayBookingPanel`
- **Page name**: Hotels (`/dashboard/hotels`), Destination Stays (`/destinations/:id`), Emergency SOS Dialog
- **Component name**: `StayBookingPanel`, `EmergencySOSModal`
- **File path**:
  - `Ai travel assistant/frontend/src/components/booking/StayBookingPanel.jsx` (lines `552, 603-649`)
  - `Ai travel assistant/frontend/src/components/sos/EmergencySOSModal.jsx` (lines `318-326`)
  - `Ai travel assistant/frontend/src/styles/theme.css` (lines `527-545`)
- **Issue description**: (1) In `StayBookingPanel`, the 3-column desktop grid (`lg:grid-cols-3`) inside `DashboardLayout` at `1024px` (~168px inner card width) and single-column `375px–430px` mobile cards overflow horizontally because the footer row has non-wrapping price + two `shrink-0` pill buttons (`~321px` required). (2) Its `<dialog>` lacks `aveora-dialog`, and `EmergencySOSModal` references undefined `.aveora-sos-dialog`.
- **Root cause**: Grid column count does not account for sidebar width at `lg` (`1024px`), footer flex lacks `flex-wrap`, and `.aveora-sos-dialog` is missing from `theme.css`.
- **Recommended correction**: Use `grid-cols-1 md:grid-cols-2 xl:grid-cols-3` in `StayBookingPanel`, allow `flex-wrap` on the card footer (`gap-2.5`), apply `aveora-dialog` to `StayBookingPanel`'s dialog, and add `.aveora-sos-dialog` styling to `theme.css`.
- **Priority**: Critical

---

## High Priority Issues

### H1 — Food Explorer (`/dashboard/food`) Filter No-Op, Field Mismatches & Wrong Restaurant Lookup ID
- **Page name**: Culinary & Food Explorer (`/dashboard/food`)
- **Component name**: `DashboardFoodPage`
- **File path**: `Ai travel assistant/frontend/src/pages/dashboard/FoodCarbonAiHistoryPages.jsx` (lines `26-30, 42-50, 97, 123-139`) vs `Ai travel assistant/backend/controllers/foodController.js` (lines `5-85, 92-116`)
- **Issue description**: `"Vegetarian Only"` checkbox does not filter backend results; restaurant name and prices always fall back to `"Verified Hub Eatery"` / `₹180`; city label falls back to `"Regional"`; clicking `"Inspect Hub Details"` sends dish ID `f.id` instead of `restaurant_id`, causing wrong restaurant details or 404s.
- **Root cause**: UI sends `vegetarian: true` instead of `veg: 'true'`; reads `f.restaurant_name` and `f.avg_cost || f.price` instead of backend `f.restaurant`, `f.min_price ?? f.prices?.[0]?.price`; `discoverFood` SQL omits `f.restaurant_id` while `getRestaurantDetails` queries `restaurants WHERE id = :id`.
- **Recommended correction**: Pass `veg: veg ? 'true' : undefined`, map `f.restaurant`, `f.min_price`, and requested `city`, and only call `inspectRestaurant(f.restaurant_id)` when `restaurant_id` is returned (adding `f.restaurant_id` to `foodController.js` SELECT).
- **Priority**: High

### H2 — Admin Users Bulk Actions Return `400` & Dossier Shows `Bookings: 0`
- **Page name**: Admin Members & RBAC Directory (`/admin/users`)
- **Component name**: `AdminUsersPage`
- **File path**: `Ai travel assistant/frontend/src/pages/admin/AdminOperationsPages.jsx` (lines `73, 168-171, 248`) vs `Ai travel assistant/backend/controllers/adminController.js` (`getUserById`, `bulkUpdateUsers`)
- **Issue description**: Clicking `"Activate"` / `"Suspend"` bulk buttons returns `400`; inspecting any user always displays `Bookings: 0`.
- **Root cause**: `AdminUsersPage` sends `'activate'`/`'suspend'` to `bulkUpdateUsers` which validates `'enable' | 'disable' | 'delete'`. `inspectUser` stores `detailRes.user`, discarding `detailRes.stats.totalBookings`, then reads `inspected.stats?.bookings`.
- **Recommended correction**: Send `'enable'`/`'disable'` in `AdminUsersPage`, store `{ ...detailRes.user, stats: detailRes.stats }`, and render `inspected.stats?.totalBookings ?? 0`.
- **Priority**: High

### H3 — Profile Phone Number Dropped & Theme Selector Non-Functional
- **Page name**: Member Profile (`/dashboard/profile`)
- **Component name**: `DashboardProfilePage`
- **File path**: `Ai travel assistant/frontend/src/pages/dashboard/NotificationsPaymentsCouponsProfilePages.jsx` (lines `425-431, 546-550`), `dashboardApi.js` (line `84`), vs `backend/controllers/profileController.js` (lines `47-52, 216-227`)
- **Issue description**: Saving Phone Number in `/dashboard/profile` silently discards changes; changing Theme Preference (`dark` / `system` / `light`) always saves `'dark'`.
- **Root cause**: `DashboardProfilePage` submits `phone_number` while backend `updateProfile` reads `req.body.phone`; `dashboardApi.updateTheme` ignores its argument and `profileController.updateTheme` hardcodes `'dark'`.
- **Recommended correction**: Submit `phone: phone.trim()` in `DashboardProfilePage` and align the theme UI notice / control honestly with Aveora's exclusive Obsidian Dark theme.
- **Priority**: High

### H4 — My Trips Sort Dropdown Is a No-Op
- **Page name**: Trips & Itineraries (`/dashboard/trips`)
- **Component name**: `DashboardTripsPage`
- **File path**: `Ai travel assistant/frontend/src/pages/dashboard/TrackingTripsSavedPages.jsx` (line `207`) vs `profileController.js` (line `295`)
- **Issue description**: Selecting `"Budget"` or `"Predicted Fare"` sort in `/dashboard/trips` does not change server ordering.
- **Root cause**: Frontend passes `sortBy` query parameter while `profileController.getTrips` reads `req.query.sort`.
- **Recommended correction**: Send `sort: sortField` in `dashboardApi.getTrips`.
- **Priority**: High

### H5 — Account Activity Feed Always Empty (`Account Events (0)`)
- **Page name**: Activity & Login History (`/dashboard/activity`)
- **Component name**: `DashboardActivityPage`
- **File path**: `Ai travel assistant/frontend/src/pages/dashboard/SecuritySessionsActivitySupportPages.jsx` (line `441`) vs `backend/controllers/activityController.js`
- **Issue description**: Account activity list always renders empty despite records existing in MySQL.
- **Root cause**: `GET /api/activity` returns a direct array `[...]`, while `DashboardActivityPage` reads `aRes.value?.logs || aRes.value?.activity || []` without checking `Array.isArray(aRes.value)`.
- **Recommended correction**: Parse `Array.isArray(aRes.value) ? aRes.value : aRes.value?.logs || aRes.value?.activity || []`.
- **Priority**: High

### H6 — Stale URL Params & Stale Closure Search in `useMultiModalSearch`, `JourneyPlannerPage` & `RouteExplorerPage`
- **Page name**: AI Journey Planner (`/plan`) & 3D Route Explorer (`/explore`)
- **Component name**: `useMultiModalSearch`, `JourneyPlannerPage`, `RouteExplorerPage`
- **File path**: `Ai travel assistant/frontend/src/hooks/useMultiModalSearch.js` (lines `206-227`), `JourneyPlannerPage.jsx` (lines `52-123`), `RouteExplorerPage.jsx` (lines `24-95`)
- **Issue description**: Navigating to `/plan?from=X&to=Y` or `/explore?from=X&to=Y` client-side leaves old search results/inputs on screen or fires API calls with stale closure state; `returnDate` and `passengers` query params also go out of sync.
- **Root cause**: `useMultiModalSearch` initializes state only on first mount and `JourneyPlannerPage` / `RouteExplorerPage` call `searchMultiModalRoutes()` without explicit `{ origin, destination, date, passengers }` overrides inside `useEffect`.
- **Recommended correction**: Sync `originQuery`, `destinationQuery`, `departureDate`, `passengers`, and `selectedRouteId` when route/search props update, and pass explicit override parameters to `searchMultiModalRoutes(...)`.
- **Priority**: High

### H7 — Live Transport Normalization Bugs (`480 km`, Hardcoded BBS Coords, Over-Filtering, Swallowed 400s)
- **Page name**: Route Explorer (`/explore`), Journey Planner (`/plan`), Destination Studio (`/destinations/:id`), Route Intelligence (`/ai-studio/routes`)
- **Component name**: `useMultiModalSearch`, `RouteIntelligencePage`
- **File path**: `Ai travel assistant/frontend/src/hooks/useMultiModalSearch.js` (lines `28-31, 76, 107, 245-256, 498-515`), `Ai travel assistant/frontend/src/pages/ai-studio/RouteIntelligencePage.jsx` (lines `30-33`), vs `backend/controllers/travelController.js` (lines `403-442, 630`)
- **Issue description**: Direct live rail/air/bus results always display `480 km`; missing destination station coords fall back to Bhubaneswar (`20.2666, 85.8436`); valid live backend routes are hidden on the client when station display names differ from user text (e.g. `"Bengaluru"` -> `"BANGALORE CITY JN"`); `400` station-validation errors are swallowed and replaced with unrelated curated Bhubaneswar/Shimla routes.
- **Root cause**: `normalizeBackendTransport` reads missing `item.distanceKm` instead of `data.distanceKm`, hardcodes BBS lat/lng fallback, runs string `matchesLocationEndpoint` on `dataSource === 'live'`, and `catch` blocks drop `err.response.data.message`.
- **Recommended correction**: Pass `data.distanceKm` into `normalizeBackendTransport`, skip string origin/destination text filtering when `dataSource === 'live'`, replace BBS fallback coordinates cleanly with source/neutral map focus, and display 4xx validation messages cleanly with an empty route list instead of substituting unrelated corridors.
- **Priority**: High

### H8 — Broken `/destinations/:id` Links for Supplemental Guides & Missing `'andaman'` Alias
- **Page name**: Destination Detail (`/destinations/:id`), Destinations Directory (`/destinations`)
- **Component name**: `DestinationDetailPage`, `DestinationsPage`, `destinationsData`
- **File path**: `Ai travel assistant/frontend/src/pages/DestinationDetailPage.jsx` (lines `31-36`), `Ai travel assistant/src/data/destinationsData.js` (`414`), `Ai travel assistant/src/data/destinationGuidesCatalog.js`, `DestinationsPage.jsx` (`33`)
- **Issue description**: Visiting `/destinations/goa`, `/destinations/manali`, `/destinations/shimla`, `/destinations/delhi`, `/destinations/mumbai`, `/destinations/bhubaneswar`, or `/destinations/andaman` renders `"Destination Not Found"`.
- **Root cause**: `DestinationDetailPage` only searches `destinationsCollection` (which lacks `'andaman'` alias on `andaman-islands` and excludes the 6 `SUPPLEMENTAL_DESTINATION_GUIDES`).
- **Recommended correction**: Add `aliases: ['andaman']` on `andaman-islands` and resolve missing curated IDs via `ALL_DESTINATION_GUIDES` / MySQL `/api/destinations` fallback inside `DestinationDetailPage`, plus align `DestinationsPage` keyword map (`'goa'` -> `/destinations/goa`).
- **Priority**: High

### H9 — Admin Corridors Displays Hardcoded Health Status Strings
- **Page name**: Admin Corridors & Registry (`/admin/corridors`)
- **Component name**: `AdminCorridorsPage`
- **File path**: `Ai travel assistant/frontend/src/pages/admin/AdminOperationsPages.jsx` (lines `590-595`) vs `backend/controllers/travelController.js` (lines `695-711`)
- **Issue description**: Telemetry bar always falls back to `'Verified DB + Fallback'` and `'Operational'`.
- **Root cause**: `GET /api/travel/sources/health` returns `{ status, timestamp, counts, providers }` without `mode` or `rail_status`.
- **Recommended correction**: Bind UI directly to `sourcesHealth.status`, `sourcesHealth.providers`, and `sourcesHealth.counts`.
- **Priority**: High

### H10 — `Navbar` Containing-Block Trap, `/ai-studio` Guest Mobile Overflow, `768px` Collision & Scrolled Focus Leak
- **Page name**: All Pages
- **Component name**: `Navbar`
- **File path**: `Ai travel assistant/frontend/src/components/layout/Navbar.jsx` (lines `64-68, 225-257, 300-302, 439-442, 474, 703, 731, 739`)
- **Issue description**: (1) `translate-y-0` on `<header>` traps the mobile backdrop/drawer inside `<header>` height; `backdrop-blur-xl` on workspace `<header>` traps `fixed` wallet popovers. (2) Guest `/ai-studio` header overflows `375px–430px` viewports (~453px non-wrapping right bar). (3) Desktop 6-link center bar collides at `768px`. (4) Scrolled-away public header sets `aria-hidden="true"` without `inert`, leaving focusable elements unreachable offscreen.
- **Root cause**: CSS Transforms / Backdrop Filter containing block semantics + `md:flex` breakpoint + non-wrapping workspace action pills on mobile.
- **Recommended correction**: Avoid transforms/backdrop filters on the `<header>` ancestor of `fixed` drawers/popovers (apply them on inner bar wrappers or render portals/sibling overlays), switch desktop nav links to `lg:flex` (using mobile drawer at `md`), make guest mobile header responsive on `isWorkspaceHeader`, and add `inert` when `isScrolled`.
- **Priority**: High

### H11 — Windows Light-Mode `<select>` Dropdowns (White Text on White Canvas)
- **Page name**: Booking Modal, Stay Panel, Stay Modal, Destination Studio, AI Guide, Admin, Dashboard, AI Studio
- **Component name**: All native `<select>` controls missing `color-scheme: dark`
- **File path**: `Ai travel assistant/frontend/src/styles/theme.css` (lines `1-22`), plus `<select>` elements in `BookingModal.jsx`, `StayBookingPanel.jsx`, `StayReservationModal.jsx`, `DestinationBookingStudio.jsx`, `DestinationGuidePanel.jsx`, `AdminOperationsPages.jsx`, `AdminIntelligenceSafetyPages.jsx`, `TrackingTripsSavedPages.jsx`, `NotificationsPaymentsCouponsProfilePages.jsx`, `SecuritySessionsActivitySupportPages.jsx`, `AutomationPage.jsx`, `PredictionsPage.jsx`, `PreferencesPage.jsx`
- **Issue description**: Opening `<select>` dropdowns on Windows shows unreadable white text over light native OS option popups.
- **Root cause**: `:root` lacks `color-scheme: dark`.
- **Recommended correction**: Declare `color-scheme: dark;` on `:root` and style base `select, option` inside `@layer base` in `theme.css`.
- **Priority**: High

### H12 — `DashboardLayout` Active Underline Broken, Header Z-Index Cap & Quick-Jump Dismiss Bugs
- **Page name**: Traveler Dashboard (`/dashboard/*`)
- **Component name**: `DashboardLayout`
- **File path**: `Ai travel assistant/frontend/src/app/layouts/DashboardLayout.jsx` (lines `350-365, 466, 520-575, 556`) & `theme.css` (lines `297-300`)
- **Issue description**: Sidebar active underline never renders; Quick Jump (`z-40`) is capped behind the header's `z-20` stacking context; clicking outside Quick Jump does not close it; SOS trigger inside Quick Jump lacks anchor element.
- **Root cause**: `data-active="true"` sits on child `<span>` instead of `.atelier-underline` `<NavLink>`, `<header>` creates a `z-20` stacking context via `sticky backdrop-blur-md`, and `pointerdown` outside-click handling is missing.
- **Recommended correction**: Put `data-active` on `<NavLink>` (or target `[aria-current="page"]`), raise header z-index to `z-30`, add outside-click dismissal on Quick Jump, and pass a button ref or close Quick Jump cleanly on SOS click.
- **Priority**: High

### H13 — `AdminLayout` & `AIStudioLayout` Drawer Backdrop / Focus Trap / Banner Wrapping
- **Page name**: Admin (`/admin/*`) & AI Studio (`/ai-studio/*`)
- **Component name**: `AdminLayout`, `AIStudioLayout`
- **File path**: `Ai travel assistant/frontend/src/app/layouts/AdminLayout.jsx` (lines `192-226, 360, 468-557`), `Ai travel assistant/frontend/src/app/layouts/AIStudioLayout.jsx` (lines `206, 235-273`)
- **Issue description**: `AdminLayout` mobile drawer lacks the JS `--drawer-backdrop` fallback for Safari/Firefox; SOS banner lacks `flex-wrap` at `375px`; Command Palette lacks backdrop click-close & focus trap; `AIStudioLayout` mobile drawer lacks Escape/focus trap/scroll lock and uses `100vh`.
- **Root cause**: Divergent drawer patterns between the three layouts.
- **Recommended correction**: Sync `AdminLayout` with `DashboardLayout`'s backdrop scroll fallback + `flex-wrap` SOS bar + focus-trapped Command Palette, migrate `AIStudioLayout` mobile drawer to `<dialog showModal()>` (`aveora-drawer`) with `100dvh`, and add `focus-visible` rings across all rail links.
- **Priority**: High

### H14 — `EmergencySOSPopover` Body Clipping & Incident Label Truncation
- **Page name**: Global SOS Popover & `/sos`
- **Component name**: `EmergencySOSPopover`
- **File path**: `Ai travel assistant/frontend/src/components/sos/EmergencySOSPopover.jsx` (lines `76, 381, 439, 487`)
- **Issue description**: Triggering SOS from mid-page (like `/sos`) clips the Hold-to-Dispatch button and Helplines inside `overflow-hidden`; 2x2 incident labels truncate (`Medical Emer...`); panel breaks `sm`/`md` responsive alignment and lacks focus trap.
- **Root cause**: Non-flex container with `overflow-hidden` and mismatched `maxHeight` vs `max-h-[calc(100vh-120px)]`; `290px` width too narrow for truncated 2-col buttons.
- **Recommended correction**: Use `flex flex-col` outer shell + `flex-1 min-h-0 overflow-y-auto` body (`dvh`), allow 2-line wrapping on incident buttons / slightly wider `320px` max width, align mobile breakpoint at `768px`, and trap focus/return focus on Escape.
- **Priority**: High

### H15 — `Footer` Mobile Column Overflow (`375px–390px`) & Missing Focus Rings
- **Page name**: All Public Pages
- **Component name**: `Footer`
- **File path**: `Ai travel assistant/frontend/src/components/layout/Footer.jsx` (lines `11, 118-143`)
- **Issue description**: On narrow mobile (`375px–390px`), `Sanctuaries · Atlas · Concierge` in the 2-column `Contact` block exceeds `151px` width and overflows.
- **Root cause**: `flex items-center gap-4` without `flex-wrap` inside `col-span-1` of `grid-cols-2`.
- **Recommended correction**: Add `flex-wrap gap-x-4 gap-y-2`, `break-words`, and `focus-visible` states on footer links.
- **Priority**: High

### H16 — Dense Grids, Tables & Flex Rows Overflowing on Mobile & `1024px` Workspaces
- **Page name**: Admin (`/admin/corridors`, `/admin/security`, `/admin/support`, `/admin/console`), AI Studio (`/ai-studio/routes`, `/agents`, `/planner`), Route Explorer (`/explore`)
- **Component name**: `AdminCorridorsPage`, `AdminSecurityPage`, `AdminSupportPage`, `AdminConsolePage`, `RouteIntelligencePage`, `AgentsPage`, `TripPlannerPage`, `RouteExplorerPage`
- **File path**:
  - `AdminOperationsPages.jsx` (lines `149, 255-266, 600-690`)
  - `AdminIntelligenceSafetyPages.jsx` (lines `123-144, 392-411, 575-604`)
  - `AdminConsolePage.jsx` (lines `320-397`)
  - `RouteIntelligencePage.jsx:191`, `AgentsPage.jsx:118`, `TripPlannerPage.jsx:153`
  - `RouteExplorerPage.jsx` (lines `111, 129-150`)
- **Issue description**: (1) `lg:grid-cols-3` / `lg:grid-cols-5` / `lg:grid-cols-6` inside sidebar layouts (`692px–704px` width at `1024px`) compress date inputs and inline forms below intrinsic minimums. (2) Flex inputs/rows miss `min-w-0` / `flex-wrap`. (3) `AdminConsolePage` 5-col tables lack `min-w-[640px]`. (4) `RouteExplorerPage` `z-10` side panels overlap the center `z-0` telemetry buttons at `1024px` and `lg:h-screen lg:overflow-hidden` clips HUD controls on shorter laptop screens (`<720px` height).
- **Root cause**: Breakpoints target viewport instead of container width after sidebar, and missing `min-w-0` / `flex-wrap` / table min-widths.
- **Recommended correction**: Use `xl:grid-cols-*` on dense multi-column workspace forms (`lg:grid-cols-2/3`), add `min-w-0` on flex children, add `min-w-[640px]` inside `overflow-x-auto` tables, narrow/re-stack `RouteExplorerPage` HUD strips at `lg`, and use `min-h-screen` / responsive height caps.
- **Priority**: High

### H17 — Visual Component Desync (`InteractiveRouteCard`, `AIForecastPanel`, `DestinationCard` Heights)
- **Page name**: Home (`/`), Explore (`/explore`), Destinations (`/destinations`)
- **Component name**: `InteractiveRouteCard`, `AIForecastPanel`, `DestinationCard`, `DestinationGrid`, `EditorialDestinationsSection`, `SignatureExperiencesSection`, `RouteExplorerPage`, `BookingTrackerPanel`, `BookingModal`
- **File path**:
  - `InteractiveRouteCard.jsx` (`110, 148-268, 279`)
  - `AIForecastPanel.jsx` (`79`), `RouteDetailsDrawer.jsx` (`93, 332`)
  - `DestinationGrid.jsx` (`57-70`), `DestinationCard.jsx` (`27-34`)
  - `EditorialDestinationsSection.jsx` (`12-53, 140`), `SignatureExperiencesSection.jsx` (`102`)
  - `BookingModal.jsx` (`218-272, 497, 561`), `RouteExplorerPage.jsx` (`249-258`), `BookingTrackerPanel.jsx` (`33-57`)
- **Issue description**:
  1. `InteractiveRouteCard`: SVG curve doesn't align with dynamic `stops` coordinates; labels clip on edges and collide with mode filter chips; `scrollbar-none` is undefined.
  2. `AIForecastPanel`: 2x2 grid inside 348px drawer at desktop (`sm:` matches viewport) cramps KPI tiles.
  3. `DestinationCard` & Home grid links: uneven card heights inside rows (`min-h` without `h-full`).
  4. `BookingModal`: non-native `<div>` dialog lacks Escape/focus trap; 4-column stepper truncates at `375px`; Back/Continue buttons lack `flex-wrap`.
  5. `RouteExplorerPage` overlays absolute `X` directly over `BookingTrackerPanel`'s `Sync` button.
- **Root cause**: Hardcoded SVG path, viewport media queries instead of container-aware column counts, missing `h-full` flex fill, non-native dialog overlay, and conflicting absolute button placement.
- **Recommended correction**: Compute dynamic SVG Bezier from stop coordinates and clamp label positions; make `compact` `AIForecastPanel` 1-column; add `h-full` / `flex flex-col` on grid cards; convert `BookingModal` to `<dialog showModal()>` (`aveora-dialog`) with wrapped footers; pass `onClose` prop to `BookingTrackerPanel`.
- **Priority**: High

### H18 — Hardcoded `DEFAULT_ORIGIN` / Fallback Cities Triggering Cross-Destination Contamination
- **Page name**: Journey Planner (`/plan`), Stays (`/dashboard/hotels`), Destinations (`/destinations/:id`)
- **Component name**: `JourneyPlannerPage`, `StayBookingPanel`, `HotelsPage`
- **File path**: `JourneyPlannerPage.jsx` (lines `400, 601-602`), `StayBookingPanel.jsx` (lines `63-64`), `HotelsPage.jsx` (lines `32-33`)
- **Issue description**: Passing only `?from=...` or opening `/plan` without `to` falls back to `'Manali'` for the guide and `'Jaipur'` for `StayBookingPanel`, showing Jaipur hotels alongside non-Jaipur plans.
- **Root cause**: Unlinked fallback strings across sibling panels on `JourneyPlannerPage`.
- **Recommended correction**: Sync `StayBookingPanel`'s city cleanly to `destinationQuery` (or `activeRoute?.destination?.city`) whenever set, and show an explicit empty prompt ("Enter a destination above to view hotels & hostels") instead of substituting `'Jaipur'` or `'Manali'` silently when `destinationQuery` is empty.
- **Priority**: High

---

## Medium Priority Issues

### M1 — Stale Child State When Switching Destinations Without Page Refresh
- **Page name**: Destination Detail (`/destinations/:id`), Home (`/`), Explore (`/explore`)
- **Component name**: `DestinationDetailPage`, `DestinationBookingStudio`, `DestinationAIRouteAdvisor`, `InteractiveRouteCard`
- **File path**: `DestinationDetailPage.jsx:385`, `DestinationBookingStudio.jsx:88-108`, `DestinationAIRouteAdvisor.jsx:33-35`, `InteractiveRouteCard.jsx:74-75`
- **Issue description**: Switching between destinations via bottom cards leaves old AI advisor messages, ledger drawer state, errors, `travelClass`, and `returnDate` from the previous destination mounted; `InteractiveRouteCard` ignores updated `activeId` prop.
- **Recommended correction**: Pass `key={destination.id}` to `<DestinationBookingStudio>` and `<DestinationAIRouteAdvisor>` (or reset their state in `useEffect`), pass explicit `{ origin, destination, date, passengers }` into `searchMultiModalRoutes`, and sync `selectedCorridorId` with `activeId` prop.
- **Priority**: Medium

### M2 — Missing Error Handling (`try/catch`) in Admin Mutation Handlers
- **Page name**: Admin Operations & Safety (`/admin/corridors`, `/admin/ai`, `/admin/security`, `/admin/support`, `/admin/coupons`)
- **Component name**: `AdminCouponsPage`, `AdminCorridorsPage`, `AdminAiOpsPage`, `AdminSecurityPage`, `AdminSupportPage`
- **File path**: `AdminOperationsPages.jsx` (lines `491-494, 608-686`), `AdminIntelligenceSafetyPages.jsx` (lines `147-150, 366-410, 528-556, 592-626`)
- **Issue description**: Unwrapped async calls leave failed deletions/creations/updates silent (unhandled promise rejections).
- **Recommended correction**: Wrap all mutation calls in `try/catch` and surface server errors via `setError(...)`.
- **Priority**: Medium

### M3 — RBAC Check Inconsistency, Unprotected `/profile` & `AuthSubRoutes` Redirect Sanitization
- **Page name**: Profile (`/profile`), AI Studio (`/ai-studio/*`), OTP / Passkey Auth (`/verify-otp`, `/passkey`)
- **Component name**: `ProfilePage`, `AIStudioLayout`, `AIStudioOverviewPage`, `KnowledgeExplorerPage`, `AutomationPage`, `VerifyOtpPage`, `PasskeySignInPage`, `router.jsx`
- **File path**: `router.jsx:311-314`, `ProfilePage.jsx:72-74,198`, `AIStudioLayout.jsx:75-77`, `AIStudioOverviewPage.jsx:106-108`, `KnowledgeExplorerPage.jsx:27`, `AutomationPage.jsx:23-25`, `AuthSubRoutes.jsx:37-40,437`
- **Issue description**: Secondary admin roles (`data_manager`, `support_admin`) miss Admin UI checks in AI Studio; `/profile` lacks `profile_image` avatar rendering and links to legacy `/ai-assistant`; `VerifyOtpPage` reads unsanitized `?redirect` and `AuthSubRoutes` drops `location.state.from.search`.
- **Recommended correction**: Standardize on `useAuth().isAdmin`, sanitize `?redirect` using same-origin helper (`resolveSafeRedirect`), preserve `from.search`, and render user avatar on `ProfilePage`.
- **Priority**: Medium

### M4 — Incomplete Interactive Controls (`RouteFilterBar`, `DestinationsPage` Search Dropdown, `StayReservationModal` Promo Math)
- **Page name**: Route Explorer (`/explore`), Destinations (`/destinations`), Stays Modal
- **Component name**: `RouteFilterBar`, `RouteExplorerPage`, `DestinationsPage`, `StayReservationModal`
- **File path**: `RouteFilterBar.jsx:42,101-142`, `RouteExplorerPage.jsx:157-176,229-239`, `DestinationsPage.jsx:91-145,237-284`, `StayReservationModal.jsx:163-169`
- **Issue description**: `RouteFilterBar` omits departure date/traveller count controls and leaves `activePreset` highlighted after selecting custom routes; `RouteExplorerPage` `<BookingModal>` omits `onBookingCompleted`; `DestinationsPage` keyboard navigation (`dropdownItems`) does not match the unfiltered JSX quick list and lacks active row highlight; `StayReservationModal` estimates only two promo codes client-side even when other DB coupons are fetched.
- **Recommended correction**: Add date/passenger inputs to `RouteFilterBar`, clear `activePreset` on manual route selection, wire `onBookingCompleted` on `RouteExplorerPage`, sync rendered list & active index highlight in `DestinationsPage`, and compute client preview discount dynamically from matched `availableCoupons`.
- **Priority**: Medium

### M5 — `Button` & `GlassCard` Props/Focus/Submit Bugs
- **Page name**: Shared UI Primitives (`GlassCard`, `Button`)
- **Component name**: `Button`, `GlassCard`
- **File path**: `Ai travel assistant/frontend/src/components/ui/Button.jsx` (lines `17-62`), `GlassCard.jsx` (lines `10-23`)
- **Issue description**: `Button` defaults to browser `submit`, forces `target="_blank"` on internal `href`, omits `:focus-visible`, and mixes weights; `GlassCard` hardcodes `p-6` and lifts on hover even when static.
- **Recommended correction**: Default `type="button"`, guard external target links, add focus-visible ring, and limit lift to interactive state.
- **Priority**: Medium

### M6 — Design Token Drift (4 Gold Tokens, 5 Dark Canvases, 4 Radius Systems) & Dashboard Subpage Wrap Gaps
- **Page name**: Global Theme, Dashboard Subpages, AI Studio Error Banner
- **Component name**: `StudioErrorBanner`, `DashboardNotificationsPage`, `DashboardSecurityPage`, `DashboardSupportPage`, `DashboardCarbonPage`, `DashboardBookingDetailsPage`, `DashboardSavedDestinationsPage`, `theme.css`
- **File path**: `theme.css`, `StudioPrimitives.jsx:217`, `NotificationsPaymentsCouponsProfilePages.jsx:99,130`, `SecuritySessionsActivitySupportPages.jsx:349,399-413,744`, `FoodCarbonAiHistoryPages.jsx:237,251-262`, `BookingsModulePages.jsx:501`, `TrackingTripsSavedPages.jsx:355`
- **Issue description**: Minor hex/radius drift (`#C4A77D`/`#C7AD85`/`#C8AD80`/`#CDB58F`, `rounded-full` buttons inside `rounded-[2px]` admin/dashboard panels); `StudioErrorBanner` truncates error text; dashboard list rows lack `flex-wrap`/`min-w-0`; `DashboardSavedDestinationsPage` (`lg:grid-cols-5`) squeezes `Save Corridor` at `1024px`.
- **Recommended correction**: Define `@theme` design tokens in `theme.css`, add square `.atelier-btn-square` modifier or keep consistent corner tokens per shell, remove `truncate` on `StudioErrorBanner`, add `flex-wrap` + `min-w-0`, and switch `SavedDestinations` form grid to `lg:grid-cols-3 xl:grid-cols-5`.
- **Priority**: Medium

### M7 — Missing `no-scrollbar` Utility & `LiveTrainTrackerModal` Native Dialog Upgrade
- **Page name**: Destinations (`/destinations`), Live Train Status Modal
- **Component name**: `DestinationCategories`, `StayReservationModal`, `LiveTrainTrackerModal`
- **File path**: `DestinationCategories.jsx:39`, `StayReservationModal.jsx:661-695`, `LiveTrainTrackerModal.jsx:58-126`
- **Issue description**: `no-scrollbar` is undefined in CSS; `StayReservationModal` total footer lacks `flex-wrap`; `LiveTrainTrackerModal` lacks Escape dismissal / focus trap and uses `88vh`.
- **Recommended correction**: Define `.no-scrollbar` / `.scrollbar-none` utilities in `theme.css`, wrap `StayReservationModal` footer cleanly, and migrate `LiveTrainTrackerModal` to `<dialog showModal()>`.
- **Priority**: Medium

### M8 — Global `:focus-visible` Outlines & `< 16px` Mobile Inputs
- **Page name**: All Modals, Forms & Footers
- **Component name**: Global focus states & form inputs
- **File path**: `theme.css` (lines `148-153, 257-261, 324-380`), plus form inputs in booking/admin/dashboard components
- **Issue description**: `outline: none` without `:focus-visible` leaves keyboard users without focus indicators across interactive buttons/inputs; `text-xs` inputs trigger auto-zoom on mobile iOS Safari (`<16px`).
- **Recommended correction**: Restore `:focus-visible` rings globally on buttons, links, and inputs, and apply `text-base sm:text-xs` (or `sm:text-sm`) on `<input>` / `<select>` elements across mobile viewports.
- **Priority**: Medium

---

## Low Priority Issues

### L1 — Dead CSS Rules & `BackgroundImage` Animation Pause Mismatch
- **Page name**: Stylesheets / Home Hero Backdrop
- **Component name**: `BackgroundImage`, `theme.css`, `index.css`
- **File path**: `theme.css` (`54-116, 218-227`), `BackgroundImage.jsx` (`147`), `index.css` (`4-21`)
- **Issue description**: `.bg-ambient-drift[data-paused="true"]` is unhandled in CSS; 7 legacy glass/surface CSS classes in `theme.css` are unused; root scrollbar lacks Firefox `scrollbar-width` rules.
- **Recommended correction**: Handle `[data-paused="true"]` animation pause in `theme.css`, prune dead CSS classes, and add standard `scrollbar-width: thin` on `:root`.
- **Priority**: Low

### L2 — Index Font Loading FOUT & Unused Legacy Components
- **Page name**: HTML Head & Legacy Scaffolds
- **Component name**: `index.html`, `ExplorePage`, `DestinationSection`, `EmergencySOSModal`, `AuthCheckpointPreview`, `AdminPhasePreview`, `useRouteExplorer`
- **File path**: `index.html:20-29`, `src/pages/ExplorePage.jsx`, `src/hooks/useRouteExplorer.js`, `src/components/sos/EmergencySOSModal.jsx`
- **Issue description**: Print-media font swap causes initial FOUT; several unmounted checkpoint scaffolds remain on disk (`PlaceholderPage` references Phase 1).
- **Recommended correction**: Streamline Google Fonts stylesheet loading with `display=swap`, clean up outdated `PlaceholderPage` 404 copy, and mark or deprecate unused scaffolds without removing working routes.
- **Priority**: Low

### L3 — Editorial Grid Copy / Case Mismatch & Guide Catalog Quirks
- **Page name**: Home (`/`), Journey Planner (`/plan`), AI Studio (`/ai-studio/*`)
- **Component name**: `EditorialDestinationsSection`, `destinationGuidesCatalog`, `DestinationGuidePanel`, `TripPlannerPage`, `RouteIntelligencePage`, `AgentsPage`
- **File path**: `EditorialDestinationsSection.jsx:19-54,88`, `destinationGuidesCatalog.js:647-648,681`, `DestinationGuidePanel.jsx:304`, `TripPlannerPage.jsx:33`, `RouteIntelligencePage.jsx:78`, `AgentsPage.jsx:37`
- **Issue description**: Home copy says `"fifteen extraordinary destinations"` while rendering 16; `buildSuggestedItinerary` sets a `theme` property on an Array; `toISOString().slice(0,10)` can produce UTC yesterday/tomorrow drift vs local midnight.
- **Recommended correction**: Sync destination count text & bento cases to `destinationsCollection.length`, remove array property mutation, and switch date defaults to `getTodayLocalISO()`.
- **Priority**: Low
