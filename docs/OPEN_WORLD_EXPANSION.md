# NEXUS RP Open-World Roleplay Expansion

## Product direction

Upgrade the existing NEXUS RP Android/web game into an original, persistent multiplayer open-world roleplay experience. The target is a high visual quality Android game with scalable settings. This is an independent work inspired by the broad roleplay sandbox genre; all maps, characters, vehicles, UI, audio, missions and branding must be original or properly licensed.

## Existing repository baseline (audited 2026-12-28)

Repository: `christy395/Christyy`

- The game client is browser-based 3D using Three.js and the Worldhood city project as a Git submodule.
- Android is a native Kotlin WebView shell. `GameAssetUpdater.kt` downloads changed game assets and verifies SHA-256 manifests.
- The current city foundation includes walking/driving and vehicle types, traffic, pedestrians, transit, shops and conversations.
- Online services already include account registration/login, one saved character per account, wallet/bank/level/XP, city chat, realtime player positions, starter civilian jobs, organization/faction applications and family-related systems in the managed Worker backend.
- Cloudflare Pages serves game assets; a Cloudflare Worker and D1 handle APIs/data; Durable Objects coordinate the shared realtime city room.
- The README explicitly describes the project as an experimental prototype, not a finished MMO. The configured connection cap is not a verified capacity guarantee.
- The Android updater is for game-content assets. Native APK changes still require a user-approved APK update/install.

## Product principles

1. Preserve the current Android app, account system, updater and working game foundation.
2. Extend the existing Three.js/Worldhood client incrementally; do not assume a new engine or rewrite is needed.
3. Make the server authoritative for money, inventory, ownership, jobs, faction membership and important player actions.
4. Treat client position as untrusted. Add server-side movement validation, rate limits, interest management and abuse monitoring before expanding capacity.
5. Build a small, polished, testable district before expanding the whole map.
6. High visual quality is the target, but use scalable quality tiers, level-of-detail, asset streaming and performance budgets for Android.
7. Do not claim player capacity until measured with repeatable load tests.

## Delivery roadmap

### Milestone 0 — Baseline and stability

- Record a known-good commit and deployment.
- Run existing server tests and Android APK workflow.
- Verify first install, asset download, delta update, offline startup and route handling on physical Android devices.
- Capture client FPS, memory, download size, startup time and network behavior on low-, mid- and high-tier devices.
- Inventory the existing Worldhood scene, controls, models, traffic, pedestrians and client API calls before changing them.

Exit criteria: reproducible build, successful test suite, verified update path and a written performance baseline.

### Milestone 1 — Roleplay foundation

- Define a versioned game protocol and persistent player identity.
- Add server-authoritative character state and safe reconnect/session handling.
- Add inventory items, item definitions, stack limits, storage and audit events.
- Add a transaction-safe wallet/bank ledger and server-validated purchases.
- Add character appearance data and persistence.
- Add moderation tools, reports, logs and rate limits.

Exit criteria: a player can sign in, create a character, reconnect, retain state and complete validated transactions without duplication.

### Milestone 2 — Vehicles and ownership

- Add vehicle catalog IDs using original/licensed assets.
- Persist owned vehicles, garage slots, fuel/condition and ownership transfers.
- Add server-validated spawn/store/enter/exit flows.
- Improve handling, camera, touch controls, collision and vehicle LOD.
- Add mechanic repair/customisation as server-validated services.

Exit criteria: vehicle ownership survives reconnects and concurrent actions cannot duplicate or steal vehicles.

### Milestone 3 — City and interiors

- Expand one district at a time with original architecture and signage.
- Add roads, landmarks, interiors, collision and navigation.
- Add streaming boundaries and LOD so distant areas do not load full detail.
- Add shops, dealerships, garages, government buildings and residential interiors.

Exit criteria: one compact district has stable frame pacing and no critical navigation/collision blockers on target devices.

### Milestone 4 — Jobs, factions and law roleplay

- Turn timer-only jobs into server-validated objectives and routes.
- Add job progression, ranks, duty state and rewards.
- Add police/EMS/fire/transport role workflows and dispatch.
- Expand family/faction membership, ranks, permissions, shared storage and organisation logs.
- Add a wanted/incident system with clear rules and staff oversight.

Exit criteria: jobs and organisation actions are objective-based, persistent and resistant to simple client-side reward spoofing.

### Milestone 5 — Housing, businesses and economy

- Add purchasable/rentable properties, keys, access permissions and storage.
- Add player businesses, stock, pricing, employee roles and transaction history.
- Add economy sinks/sources, anti-duplication checks and admin audit trails.
- Add map markers and interaction UI.

Exit criteria: ownership, access and money changes are atomic, logged and recoverable.

### Milestone 6 — Multiplayer quality

- Add proximity-based interest management and efficient snapshots.
- Add interpolation, prediction/reconciliation where appropriate and reconnect recovery.
- Add proximity voice only after consent, moderation, privacy and bandwidth design.
- Add regional deployment strategy, monitoring, backups and incident response.
- Load-test progressively; publish only measured concurrency figures.

Exit criteria: documented latency, error rate, server resource use and supported player count under repeatable tests.

### Milestone 7 — Story, polish and release

- Add original missions, activities, tutorials and progression.
- Add weather/time-of-day only after rendering and performance budgets are stable.
- Add accessibility, localisation, crash reporting and device compatibility testing.
- Complete security review, privacy/terms, moderation policy and staged rollout.

Exit criteria: release candidate passes functional, performance, security and recovery tests.

## Initial implementation order

The first code changes should not be a large map expansion. Start by auditing and testing the existing client/server contract, then implement the missing persistent inventory/ownership primitives with migrations and tests. Those systems underpin vehicles, housing, businesses and roleplay progression.

## Performance targets to validate

These are engineering targets, not claims about current performance:

- Smooth 30 FPS baseline on supported mid-tier Android devices; higher refresh targets on capable devices.
- Avoid large frame-time spikes during city traversal.
- Keep memory and thermal behavior within device limits during a 20-minute session.
- Stream assets by district and use LOD/texture budgets.
- Measure APK size separately from downloaded world-content size.
- Test on physical low-, mid- and high-tier Android devices before widening compatibility claims.

## Risks and constraints

- The current 1-vCPU/2-GB development VPS is not a production multiplayer host.
- Durable Object room architecture and the configured online cap require profiling and load testing before public scale claims.
- The existing Worldhood city is a foundation, not a finished custom city; confirm upstream asset licenses and attribution requirements before distribution.
- High-end visual ambition cannot override Android thermal, memory, GPU and network constraints.
- Native APK updates require the Android user's approval; the content updater does not silently replace the APK.
