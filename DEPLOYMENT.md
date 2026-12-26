# NEXUS RP online deployment

## Services

The deployment has three containers:

- `web`: NEXUS RP browser game, served by Nginx on port 8080.
- `api`: account, character, wallet, civilian shift, leaderboard and WebSocket service.
- `db`: PostgreSQL database with a persistent Docker volume.

Only the web container publishes a host port. Nginx proxies `/api/` and `/realtime` to the internal API service. PostgreSQL is not published to the internet.

## 1. Build images with GitHub Actions

The workflow `Build and publish NEXUS RP` checks the server rule tests and builds both images:

- `ghcr.io/christy395/christyy:latest`
- `ghcr.io/christy395/christyy-api:latest`

Open the repository's Actions page and confirm the newest run is green. In GitHub Packages, set both container packages to Public if the VPS will pull them without registry credentials. Otherwise configure Docker login on the host.

## 2. Create the deployment folder

On the Linux host:

```sh
mkdir -p /opt/nexus-rp
cd /opt/nexus-rp
curl -L https://raw.githubusercontent.com/christy395/Christyy/main/docker-compose.server.yml -o docker-compose.yml
```

Create the environment file:

```sh
cat > .env <<'EOF'
POSTGRES_PASSWORD=REPLACE_WITH_A_LONG_RANDOM_PASSWORD
JWT_SECRET=REPLACE_WITH_A_RANDOM_SECRET_AT_LEAST_32_CHARACTERS_LONG
MAX_ONLINE_PLAYERS=200
ADMIN_USERNAMES=YOUR_OWNER_USERNAME
EOF
```

Generate secrets on the host with `openssl rand -hex 32`, then replace both placeholder values. Set `ADMIN_USERNAMES` to the exact username of the owner/staff account (comma-separated for multiple staff). Create that account in the game before enabling the allowlist, then restart the API container. Admin access is enforced by the server; hiding the staff panel in the browser is not the security boundary. Keep `.env` private and never commit it to GitHub.

## 3. Start the stack

```sh
docker compose pull
docker compose up -d
docker compose ps
docker compose logs --tail=100 api web db
```

The web client listens on:

```
http://YOUR_SERVER_IP:8080
```

Put HTTPS in front of port 8080 using your preferred reverse proxy or hosting platform. Do not publish the PostgreSQL port or API port directly.

## 4. Verify the API

After HTTPS is configured, open `https://YOUR_GAME_DOMAIN/api/health`. A healthy response contains `ok: true` and the current online count.

Open the HTTPS game URL on Android Chrome or a desktop browser. Create an account, create a character, then use the first-run installer to download the Helsinki game package. The download progress is calculated from the generated `game-assets.json` list; successful files are kept in Cache Storage so a retry only downloads missing or changed files. Use the browser's Install app / Add to Home screen command (or the in-game install prompt where available) to add the NEXUS RP PWA. The web app still needs an internet connection for sign-in and online multiplayer.

## 5. Update

After a successful new Actions run:

```sh
docker compose pull
docker compose up -d
```

## Capacity and current feature limits

The default connection cap is 200, but it is only a limit enforced by the server. It does not demonstrate that the deployment can handle 200 players smoothly. The API snapshots nearby players at 10 updates per second and limits remote visibility to 600 metres; this still needs real load testing on the chosen host.

The current civilian shift payout is time-gated and server-recorded, but route completion is not validated yet. The organization register supports applications, one active membership per character and staff approval/rejection. Faction-specific uniforms, duty tools, rank progression, missions and full moderation are still future work. Housing, owned vehicle persistence, inventory, voice and native Android app packaging are also not part of this milestone.


## First-run game download and PWA install

The web image generates `game-assets.json` after the Worldhood build. It contains each default Helsinki runtime file's URL, byte size and SHA-256 checksum. The onboarding installer downloads the built UI, map data, building tiles, models, materials and fonts into Cache Storage. It reports the actual bytes and retains successful files when a download is interrupted. New or changed files are fetched on the next setup check. The service worker serves cached game assets first and leaves `/api/` and `/realtime` online requests uncached. HTTPS is required for service workers and home-screen installation. This package is a Progressive Web App, not a signed native APK.


## Android APK

The Android wrapper lives in `android-app/`. The workflow `Build NEXUS RP Android APK` compiles a debug-signed APK and uploads it as the `nexus-rp-android-apk` artifact for 30 days. Open the repository's Actions page, select the successful Android build, and download that artifact.

The app is a native Android WebView shell. It requires the public NEXUS RP game website to be deployed over HTTPS; the APK does not contain the game server. On first launch it asks for the HTTPS game-server origin and saves it on the device. To preconfigure the URL in future APK builds, create the repository Actions variable `NEXUS_GAME_URL` with the game's HTTPS origin (for example, `https://game.your-domain.com`, not a path). Without that variable, the app will ask the player for the URL once.

After connecting, the existing NEXUS RP account screen and first-run game installer appear inside the app. The map and game assets are fetched over the internet and stored by the web client. An internet connection is still required for login, multiplayer, chat and other online services. The current workflow produces a debug-signed beta APK for testing, not a Play Store release; a production release needs a managed signing key and end-to-end testing on real Android devices.
