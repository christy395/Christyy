# NEXUS RP deployment

## Correct hosting model

The selected NEXUS RP client is built from the pinned OpenRP source in `vendor/openrp`. Its live game server is **not** a FiveM, Minecraft, SA-MP, or generic UDP game-server binary.

OpenRP's hosting model is one Cloudflare Worker with Workers Static Assets and one SQLite-backed `World` Durable Object. The Worker serves the game website, API, and WebSocket endpoints; the Durable Object owns the authoritative shared world and simulation. It does not require a separate Node VPS, Docker container, D1 database, or external game-server panel.

Therefore the first NEXUS RP staging host is Cloudflare itself. Do not rent an unrelated game-server plan for this build. The existing `nexus-rp-api` Worker and its `CityRoom` Durable Object remain untouched; the new worker is named `nexus-rp-staging` and gets a separate `World` Durable Object.

## Deploy staging

The GitHub Actions workflow `.github/workflows/deploy-openrp-staging.yml` manually builds and deploys the pinned OpenRP source and NEXUS-branded assets to the separate staging Worker. It does not deploy on every code push.

Before running it, add these GitHub repository Actions secrets:

- `CLOUDFLARE_API_TOKEN`: an account-scoped Cloudflare API token.
- `CLOUDFLARE_ACCOUNT_ID`: the Cloudflare account ID.

The first deployment creates a new Worker, so Cloudflare currently requires Workers **Admin** access at the account's Workers product scope. After the Worker exists, reduce the CI token to Workers **Editor** access scoped to `nexus-rp-staging` where supported. Never put the token in source code, commit history, a workflow file, or a chat message.

Then open the repository's **Actions** tab, select **Deploy NEXUS RP staging to Cloudflare**, and choose **Run workflow** on this branch. The workflow runs the existing build/type checks/tests, deploys the Worker, and checks its `/health` endpoint.

Expected staging address for the connected Cloudflare workers.dev account:

`https://nexus-rp-staging.christygijo82.workers.dev`

The workflow only deploys the Worker if the two GitHub secrets are present. The website and game APIs use the same origin, so the staging configuration keeps the allowed-origin list empty and relies on the Worker's same-origin check. A custom domain or a separate website origin must be explicitly added to `ALLOWED_ORIGINS` before use.

## Private operator secrets

The game can be tested without operator secrets, but owner moderation and analytics access should be configured before a public launch. Generate high-entropy values privately, then add them to the Worker as Cloudflare secrets named `ADMIN_TOKEN` and `ANALYTICS_READ_TOKEN`. Do not commit them or send them in chat. Keep `SERVER_PASSWORD` unset only when the staging world is intentionally open to testers.

## Android status

The current Android wrapper still loads local files from `appassets.androidplatform.net`. Its API and WebSocket requests need a secure remote service-origin bridge. The staging workflow deploys the web client and Worker; it does not create a working Android APK. Android online play must be fixed and tested separately after the web staging deployment passes.

## Capacity and release gate

OpenRP routes the entire shared city to one authoritative Durable Object. There is no configured player-slot cap, but that does **not** prove that 500 players can play simultaneously. The server runs a 30 Hz simulation and 15 Hz snapshots; CPU, persistence, WebSocket fan-out, voice, and Cloudflare usage limits determine real capacity. Start with a small private test, measure real Worker/DO metrics and latency, and increase access gradually. Do not advertise 500 concurrent slots until a realistic load test demonstrates it.

A successful CI build or `/health` response confirms deployment health, not multiplayer correctness or 500-player capacity. Test multiple browsers/devices in the same world, reconnects, mobile performance, and moderation before announcing a reopening.

## Legacy configuration

The old `cloudflare/worker` and D1/CityRoom code remains for reference and prior data. It is not the new OpenRP multiplayer backend. Do not point the OpenRP client at it or migrate its Durable Object namespace into the new Worker without a separately reviewed data-migration plan.
