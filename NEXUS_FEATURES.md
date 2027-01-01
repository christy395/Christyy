# NEXUS RP — feature scope and migration status

This document separates systems already present in the original NEXUS RP project from candidate additions in the staged OpenRP client. The two implementations are not yet connected; do not advertise the candidate additions as live NEXUS features until they pass integration and device testing.

## Existing NEXUS RP systems (original mainline)

The original NEXUS project source includes:

- **Player accounts and characters:** registration/sign-in, saved character identity and authenticated sessions.
- **Character progression:** cash, bank balance, XP, levels and a transaction ledger.
- **Civilian work:** City Taxi, Parcel Courier, Bus Driver, Roadside Mechanic, Shop Assistant and Cycle Courier jobs, with timed work runs and server-issued rewards.
- **Community groups:** faction applications and memberships, family creation, family applications and member roles.
- **Online world presence:** realtime player updates and shared character/vehicle state.
- **Travel modes:** walking and vehicle state for car, bike and scooter movement.
- **Staff tools:** account/faction/family review flows and server-side administrative audit records.
- **Android shell:** an existing WebView app wrapper, local asset loader and integrity-checked game asset updater.

These are source-level capabilities. Some require a live server, suitable client assets and in-game testing to confirm the complete player experience.

## Candidate social-roleplay additions in the staged OpenRP build

The OpenRP source provides a separate playable browser-city foundation. The safe NEXUS beta scope proposes:

- **Shared 3D city:** connected players, walkable streets, neighborhoods, apartment buildings and business interiors.
- **Movement:** walking, sprinting, crouching, jumping and collision.
- **Homes and property:** buy a home or business door, rename it, lock/unlock it and share/revoke access keys.
- **Jobs and shops:** citizen, medic, cook and other service roles; shop inventory, prices and owner earnings.
- **Economy:** saved wallet, periodic salaries, purchases and nearby player-to-player transfers.
- **Building:** place and manage decorative physics props in approved areas.
- **Social play:** nearby text chat, global out-of-character chat, roleplay actions, group channels and optional proximity voice with mute controls.
- **City governance:** elections, public voting and configurable community rules.
- **Player interface:** minimap, scoreboard, roleplay menus, shop menus, guide and settings.

The NEXUS candidate beta intentionally focuses on non-combat social roleplay.

## What the latest staging build proves

At commit `1a6e0a85ddb99f3b3a0dfe96520db05ace0a82a8`, the OpenRP staging workflow passed its source checks and produced the `nexus-openrp-web-staging` CI artifact. The staging script applies NEXUS RP display branding to the generated output.

This is a build-validation milestone, not a public deployment or a completed NEXUS release. The artifact is temporary and is available through the linked GitHub Actions run.

## Remaining integration gates

1. **Feature-scope cleanup:** confirm the NEXUS build contains only the approved social-roleplay feature set.
2. **Backend bridge:** OpenRP's `World` Durable Object, account endpoints and WebSocket protocol are separate from the original NEXUS `CityRoom`/D1 API. A deliberate adapter or separately deployed staging service is still required.
3. **Mobile controls:** the original Android wrapper is not automatically compatible with the OpenRP browser controls. Implement touch movement/look/action controls and test on real Android devices.
4. **Android packaging:** replace the Worldhood-specific Android asset packager for the candidate build only after its backend origin and client lifecycle are configured.
5. **Performance:** profile low/mid-range phones, test network recovery and load-test concurrent sessions. Do not claim a 500-player limit without measured results.
6. **Community readiness:** create and moderate the actual community server; publish rules, privacy/terms, support/report flow and maintenance notices.
7. **Release:** run web checks, Android Gradle build, install on physical devices, test registration/sign-in/reconnect/chat/jobs/properties, then cut a release candidate. Keep the original mainline APK available for rollback.

## Current safety and release boundary

No production files, mainline branch or existing APK were replaced by this staging work. Do not switch production until the integration gates above pass.
