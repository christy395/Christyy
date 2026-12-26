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

The Android wrapper opens `https://nexus-rp.pages.dev` by default. A build can override this with the Gradle property or environment variable `NEXUS_GAME_URL`. GitHub Actions builds the debug APK and updates the `android-latest` prerelease.

The APK is a client wrapper: it downloads 3D city files on first launch and needs an internet connection for accounts and multiplayer. This beta is not a production-signed Play Store build.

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
