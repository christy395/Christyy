# NEXUS RP

**NEXUS RP is an experimental online 3D roleplay game for Android and the web.**

The visual city is based on the open-source [Worldhood](https://github.com/worldhood/worldhood) Three.js city project. NEXUS RP adds account onboarding, saved characters, live player positions, city chat, starter civilian jobs and organization applications.

## Current game foundation

- Browser-based 3D city built with Three.js.
- Driving, walking, bicycle and scooter travel.
- Traffic, pedestrians, transit, shops and conversations from the Worldhood foundation.
- Android-friendly touch controls.
- Installable NEXUS RP PWA. The default Helsinki map, interface, models, textures and fonts are downloaded on first launch and cached on the device.
- Android APK bundles the game page, Three.js engine and Helsinki city assets locally; the in-app game runs without opening Chrome or depending on the game website.

## Managed online services

The deployment target uses Cloudflare-managed infrastructure instead of a dedicated VPS:

- **Cloudflare Pages** serves static game and PWA files.
- **Cloudflare Workers** handles account and game APIs.
- **Cloudflare D1** stores accounts, characters, jobs, wallet ledger and organization data.
- **Cloudflare Durable Objects** coordinate the shared city WebSocket room and live player positions/chat.

The 3D client renders on each player's device; the managed backend handles identity, persistent records and realtime coordination. No PostgreSQL container or always-running Node.js game API is required for this target deployment.

## Online roleplay systems

- Account registration and sign-in.
- One saved character per account.
- Password hashing (100,000 PBKDF2-SHA-256 iterations, the current hosted Workers ceiling) and signed seven-day login tokens.
- Beta-only authentication: before a broad public launch, move passwords to a managed identity provider or a runtime supporting a stronger password-hashing work factor.
- Persistent character wallet, bank balance, level and XP.
- Shared online player positions with remote character and vehicle rendering.
- Shared city text chat.
- Starter civilian shifts: taxi, parcel courier, bus driver, roadside mechanic, shop assistant and cycle courier.
- Organization register with City Hall, Metro Police, Federal Investigation Bureau, National Guard, Fire & Rescue, Emergency Medical Service, City Transit, Nexus News and fictional Independent Crews.
- Staff-reviewed faction applications. Staff access is controlled by the Worker `ADMIN_USERNAMES` setting.
- WebSocket realtime connection with a configurable online connection cap.

Civilian shifts are time-gated but do not yet verify completion of a physical route or task. Route objectives, job vehicles, faction-specific uniforms, duty tools, rank progression, missions, full moderation, housing, owned vehicle persistence, inventory, businesses and voice chat are future work.

## Android app

The Android APK is a lightweight launcher with an embedded WebView on a secure local app origin. It does not open Chrome or depend on Google sign-in, Google Play Services or Play Store distribution.

On first launch, a native NEXUS RP installer downloads the current map, city data, character models, vehicles, materials, textures and other required game files from the static asset origin. Every downloaded file is checked against its SHA-256 digest before it is activated. World data is stored in private app storage and is reused between APK updates; later updates download only changed files.

Accounts, saved characters, realtime multiplayer, chat and other online services still require an internet connection. The game package size is read from the published game-assets.json manifest and is shown in the installer and website download page. The 2–3 GiB full-content goal requires real map and character assets; the build does not add dummy files to inflate the size.

The GitHub Actions workflow `Build NEXUS RP Android APK` produces a debug-signed testing APK and publishes it to the `android-latest` prerelease. It is not a Play Store release.

## Official community bot

The official Discord bot and its authenticated game integration live in [official-bot/](official-bot/README.md). The bot uses the existing Worker, D1 database and CityRoom Durable Object; it does not replace the multiplayer backend. See the [bot deployment guide](official-bot/DEPLOYMENT.md), [API reference](official-bot/API.md) and [player FAQ](official-bot/FAQ.md).

## Deployment and capacity

See [DEPLOYMENT.md](DEPLOYMENT.md) for Cloudflare setup and verification.

The initial online limit is 200 connections, but this is a **connection cap, not a verified capacity guarantee**. Durable Objects coordinate each city room through a single logical authority. Load test actual concurrent clients before announcing any supported player capacity or public launch.

This is an experimental roleplay prototype, not a finished production MMO. It does not use FiveM or Unreal Engine 5, and no GTA V installation is required.
