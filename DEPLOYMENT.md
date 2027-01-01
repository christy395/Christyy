# NEXUS RP managed deployment

## Architecture

- Cloudflare Pages: static 3D game and PWA assets.
- Cloudflare Worker `nexus-rp-api`: HTTPS API and WebSocket entry point.
- Cloudflare D1 database `nexus-rp-db`: persistent player and roleplay records.
- Cloudflare Durable Object class `CityRoom`: realtime city session coordination.

The API and WebSocket service do not require a dedicated VPS. The frontend is static content; player devices render the 3D city locally.

## Cloudflare resources

Create separate resources in the Cloudflare account:

- Pages project: `nexus-rp`, from GitHub repository `christy395/Christyy`, production branch `main`.
- Worker: `nexus-rp-api`.
- D1 database: `nexus-rp-db`, with primary location hint APAC.
- Worker bindings:
  - `DB` → `nexus-rp-db` D1 database.
  - `CITY_ROOMS` → the Worker-owned `CityRoom` Durable Object namespace.
- Worker variables:
  - `MAX_ONLINE_PLAYERS=200` (configurable connection cap, not a capacity guarantee).
  - `ADMIN_USERNAMES=` (set this to the exact owner/staff account username before staff review tools are needed).

The Worker initializes the D1 schema on first request. It creates its JWT signing secret in D1 and never returns it to clients. The current beta hashes passwords using PBKDF2-SHA-256 at 100,000 iterations because the hosted Workers runtime enforces that ceiling. It also requires passwords of at least 12 characters and rate-limits login/registration attempts by IP and username. This is a beta compatibility compromise, not a production-strength password-authentication recommendation. Before a broad public launch, migrate password handling to a managed identity provider or a backend runtime that supports the stronger password-hashing work factor required by current security guidance. The browser receives a seven-day bearer token.

## Build the static game

The Pages build command is:

```sh
bash scripts/build-pages.sh
```

The command checks out the pinned Worldhood revision, applies NEXUS RP branding and the online client, builds the static city, and generates `game-assets.json` with byte sizes and SHA-256 checksums. Pages publishes the root `dist` directory.

The API address is configured in `src/nexus-online.js`. Update it only if the Worker URL changes.

## Android APK

The Android APK is a small native launcher. GitHub Actions builds the static game and writes only the verified `game-assets.json` manifest into `android-app/app/src/main/assets/game`:

```sh
bash scripts/prepare-android-game.sh
```

On first launch, the native installer downloads the complete published package from `https://nexus-rp.pages.dev`: the game interface, Three.js client, city map/data, buildings, character and vehicle models, materials, textures and fonts. It verifies every downloaded file against the manifest's SHA-256 checksum before activating the package in private app storage. The installer checks available storage before starting, keeps existing files during interrupted downloads, and later downloads only changed assets. The game runs from the local app origin through AndroidX WebViewAssetLoader; it does not open Chrome or load the hosted game webpage.

No Google sign-in, Google Play Services or Play Store account is required. Accounts, character records and realtime multiplayer still need an internet connection. The APK is a debug-signed testing build, not a Play Store release.

The requested full-content goal is 2–3 GiB of real game files. The published size is generated from the actual build and displayed on `/download.html`; the build warns if the package is below 2 GiB. Do not add dummy data to inflate the size. Keep at least 4 GiB free for a first install so the installer can stage and verify the package safely.

## Verification checklist

1. Open `https://nexus-rp-api.christygijo82.workers.dev/api/health`; confirm `ok: true`.
2. Open the Pages game URL over HTTPS and create a test account.
3. Create a character and confirm its profile is returned.
4. Join from a second test account/device; confirm both players appear in nearby snapshots.
5. Send city chat from both clients and verify delivery.
6. Start a civilian shift, confirm early completion is rejected, then verify payout after the minimum duration.
7. Submit a faction application and test staff review after `ADMIN_USERNAMES` is configured.
8. Reconnect after a brief disconnect.
9. Test on actual Android devices and run controlled concurrent-user/load tests before increasing the cap.

## Migration notes

- `server/server.js`, `docker-compose.server.yml` and the legacy Docker workflow are retained for rollback/reference; they are not part of this managed deployment.
- The D1 database is new and does not automatically copy records from a previous PostgreSQL deployment. If a previous live server contains accounts or progress, export and migrate the data before switching players. Existing bcrypt password hashes are not compatible with the new PBKDF2 hash format; a controlled password reset or re-enrolment would be required.
- Never commit API tokens, database credentials or private keys.
- Do not treat the connection cap as a performance result. Test with real client traffic and monitor Worker/Durable Object latency and usage.


## Official Discord bot integration

The official Discord bot runs as a separate Node.js 22 container under `official-bot/`. It integrates with the existing Worker and `CityRoom` Durable Object. It does not host or replace the game backend.

Set the server-to-server credential as a Cloudflare Worker secret:

```sh
openssl rand -hex 32
npx wrangler secret put BOT_SERVICE_TOKEN
npx wrangler deploy
```

Use the same generated value as `NEXUS_BOT_SERVICE_TOKEN` in the bot runtime. Configure Discord credentials and channel IDs using `official-bot/.env.example`. Never commit the real values.

See [official-bot/DEPLOYMENT.md](official-bot/DEPLOYMENT.md) for Discord setup, Docker and hosting instructions, and [official-bot/API.md](official-bot/API.md) for the integration endpoints. The BeenHost CRMP game plan is not a general Node/Docker host based on its published order flow. Blitz Cloud supports AMD64 Docker containers, but its free web-app tier sleeps after inactivity; use an always-on host for a persistent Discord Gateway connection.
