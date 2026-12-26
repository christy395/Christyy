# NEXUS RP

**NEXUS RP — an online 3D roleplay prototype.**

This repository packages the open-source [Worldhood](https://github.com/worldhood/worldhood) 3D city project as the visual foundation, with NEXUS RP branding and an experimental online roleplay layer.

## Current game foundation

- A detailed browser-based 3D city built with Three.js.
- Driving, walking, bicycle and scooter travel.
- Existing city traffic, pedestrians, transit, shops and conversations from the Worldhood foundation.
- Android-friendly touch controls.
- Installable NEXUS RP web app (PWA) with a first-run download of the default Helsinki map, interface, models, textures and fonts; completed files are cached on the device for later launches.
- NEXUS RP identity and Docker deployment.

## Online roleplay systems in this milestone

- Account registration and sign-in through a custom NEXUS RP onboarding screen.
- One saved character per account.
- Password hashing and signed login tokens.
- Persistent character wallet, bank balance, level and XP.
- Shared online player positions with remote character and vehicle rendering.
- Shared city text chat.
- Starter civilian shift framework: taxi, parcel courier, bus driver, roadside mechanic, shop assistant and cycle courier.
- PostgreSQL persistence for accounts, characters, completed shifts, wallet ledger, organization applications and memberships.
- Organization register with City Hall, Metro Police, Federal Investigation Bureau, National Guard, Fire & Rescue, Emergency Medical Service, City Transit, Nexus News and fictional Independent Crews.
- Staff-reviewed faction applications, with server-side staff access controlled by an environment allowlist.
- WebSocket real-time connection with a configurable online connection cap.

The Android project in `android-app/` builds an installable NEXUS RP APK using a native Android WebView shell. It remembers the HTTPS game-server address and loads the online game; the map and game files are downloaded by the existing first-run installer. The APK is built by GitHub Actions as a debug-signed testing build. A repository Actions variable named `NEXUS_GAME_URL` can preconfigure the server URL; otherwise the app asks for the HTTPS URL the first time it opens. The APK is a client wrapper, not a copy of the server or a fully offline game.

The civilian job starter framework currently uses server-timed shifts. It does not yet verify that a player completed a physical route or task. Route objectives and job-specific vehicles are not included yet. The organization feature is an application-and-membership starter system: faction-specific uniforms, duty tools, rank progression, missions and full moderation still need implementation. Housing, player-owned vehicles, inventory, businesses, voice chat, faction-specific gameplay and a signed store-release APK are still future work.

## Build and host

On Android, install the APK artifact from the `Build NEXUS RP Android APK` workflow; on other devices, use the browser/PWA flow. The first sign-in after account and character setup opens the game installer. It downloads the runtime bundle listed in the build-generated `game-assets.json` file and stores it in browser app storage. The exact download size is calculated from the built files; additional city packs outside the default Helsinki data root are fetched as needed. A supported HTTPS browser can install the PWA to its home screen. This is not a native Android APK.

The GitHub Actions workflow builds two containers:

- Web client: `ghcr.io/christy395/christyy:latest`
- Online API: `ghcr.io/christy395/christyy-api:latest`

See [DEPLOYMENT.md](DEPLOYMENT.md). The online stack uses PostgreSQL, a Node.js API, WebSockets and Nginx. The database is not exposed publicly.

## Important capacity note

`MAX_ONLINE_PLAYERS=200` is a server-side connection cap, not proof that the game can sustain 200 concurrent players. Real capacity depends on CPU, RAM, database performance, network quality, update rate and client rendering. Run controlled load tests and fix bottlenecks before announcing a 200-player launch.

This remains an experimental roleplay prototype, not a finished production MMO. The 3D city is still based on the upstream Worldhood city data and game systems; it is not a newly built GTA-sized city. No GTA V or FiveM installation is required.

## Development checks

```sh
node --test server/rules.test.js
```

The frontend Docker build runs `npm ci` and `npm run build` against the pinned upstream revision.
