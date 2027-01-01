# NEXUS RP Official Bot

A Node.js 22 + discord.js service that connects the official Discord community to the existing NEXUS RP Cloudflare Worker and Durable Object city room.

This is not a replacement game server. It integrates with the existing Three.js/WebView game and managed backend.

## Features

- Slash commands: `/nexus`, `/status`, `/support`, `/report`, `/bug`, `/rules`, `/updates`, `/players`, `/announce`, `/maintenance`, and `/help`.
- Discord channel ↔ in-game city chat relay.
- Persistent game and Discord support tickets.
- Player reports and bug reports.
- Official announcements delivered to the game WebSocket room and Discord.
- Live player count from the existing `/api/health` endpoint.
- Staff permission checks for announcement and maintenance commands.
- Automatic Discord Gateway reconnection through discord.js.
- JSON health endpoint at `/health`, structured console logs and container health check.

## Architecture

```text
NEXUS RP Android/Web client
        |
        | existing player JWT + existing WebSocket
        v
Cloudflare Worker + D1 + CityRoom Durable Object
        |
        | BOT_SERVICE_TOKEN (server-to-server only)
        v
NEXUS RP Official Bot (Node.js 22 / discord.js)
        |
        v
Official Discord server
```

The bot does not receive player passwords or player JWTs. The Worker keeps the service credential in a Cloudflare secret. Player tickets are scoped to the authenticated character.

## Requirements

- Node.js 22 or Docker.
- A Discord application and bot token.
- A Discord support channel that is only visible to the staff who should handle tickets.
- Access to the NEXUS RP Cloudflare Worker deployment.
- A random integration secret of at least 32 characters.

## Discord setup

1. Create a Discord application in the Discord Developer Portal and add a bot.
2. Invite it with the `bot` and `applications.commands` scopes.
3. Grant only the channel permissions it needs: View Channel, Send Messages, Embed Links, Create Public Threads, Send Messages in Threads and Manage Threads for the support channel.
4. Enable the **Message Content Intent** in the bot's Developer Portal settings. It is needed for the configured chat relay channel and staff replies in ticket threads.
5. Create a staff-only support channel. Configure its permissions so ordinary community members cannot read or reply to staff ticket threads.
6. Copy the application ID, bot token, server ID and relevant channel IDs.

For quick command updates during testing, set `DISCORD_GUILD_ID`. Without it, commands are registered globally and Discord may take longer to show them.

## Configure the Cloudflare Worker

Generate a unique random secret (do not use a password or a Discord token):

```sh
openssl rand -hex 32
```

Set it as a Worker secret:

```sh
npx wrangler secret put BOT_SERVICE_TOKEN
npx wrangler deploy
```

Paste the generated value when Wrangler asks. Do not add it to `wrangler.jsonc`, source code, GitHub commits or screenshots.

The same value is used as `NEXUS_BOT_SERVICE_TOKEN` in the bot runtime.

## Run locally

```sh
cd official-bot
cp .env.example .env
# Fill in .env locally; never commit it.
npm install
npm run check
npm start
```

The bot listens on `PORT` (default `8080`) and serves `GET /health`.

## Docker

From the repository root:

```sh
docker build --platform linux/amd64 -t nexus-rp-official-bot:1.0.0 ./official-bot
docker run -d --name nexus-rp-official-bot --restart unless-stopped \
  --env-file official-bot/.env -p 8080:8080 nexus-rp-official-bot:1.0.0
```

The image runs as the unprivileged `node` user. The Docker health check tests the bot health endpoint. Docker restart policies restart a process that exits; they do not by themselves repair an application that is still running but unhealthy.

## Environment variables

See [`.env.example`](.env.example).

| Variable | Required | Purpose |
|---|---|---|
| `DISCORD_BOT_TOKEN` | Yes | Discord bot credential |
| `DISCORD_CLIENT_ID` | Yes | Discord application ID |
| `DISCORD_SUPPORT_CHANNEL_ID` | Yes | Staff-only support channel |
| `NEXUS_BOT_SERVICE_TOKEN` | Yes | Must match Cloudflare `BOT_SERVICE_TOKEN` |
| `DISCORD_GUILD_ID` | No | Guild-scoped command registration |
| `DISCORD_CHAT_CHANNEL_ID` | No | Channel bridged to in-game chat |
| `DISCORD_ANNOUNCEMENTS_CHANNEL_ID` | No | Official announcement channel |
| `DISCORD_STAFF_ROLE_IDS` | No | Comma-separated staff role IDs |
| `NEXUS_API_URL` | No | Defaults to the production NEXUS Worker |
| `PORT` | No | Health server port; default 8080 |
| `POLL_INTERVAL_MS` | No | Event poll interval; default 3000 ms |

## Staff permissions

`/announce` and `/maintenance` require either Discord's Manage Server permission or a role listed in `DISCORD_STAFF_ROLE_IDS`. Do not give these permissions to ordinary players.

The support channel should be staff-only. The bot stores ticket replies, but it does not independently decide which Discord users are staff; Discord channel permissions are part of the security boundary.

## Hosting

- **BeenHost CRMP:** Not a supported deployment target for this bot. The public BeenHost order flow is for selecting a game, game-hosting plan, slots and game version. It does not document arbitrary Node.js processes or custom Docker images. Ask BeenHost whether they offer a separate general-purpose Node.js/VPS/container plan before attempting deployment.
- **Blitz Cloud:** The Docker image is AMD64-compatible and exposes port 8080. Select the Docker deployment, use `official-bot` as the project/root directory if connecting the GitHub repository, and configure the variables from `.env.example` in the platform's Environment settings. Set the app port to 8080. The free web-app tier sleeps after inactivity, so it is suitable for testing, not dependable always-on Discord Gateway operation. Use an always-on plan or a suitable VPS for a continuously connected bot.
- **Generic Linux VPS:** Install Docker, configure the environment variables, run the Docker command above and use a process/container restart policy. Keep the Worker service token private.

Blitz Cloud's documented free tier has shared resource limits and sleeps web apps when there are no human visits. API calls and uptime monitors do not wake a sleeping app. Its always-on options are paid; check current plan limits before deployment.

## Operations and limitations

- Discord Gateway reconnect is handled by discord.js.
- The bot process exits on an uncaught exception or unhandled rejection so a container manager can restart it.
- `GET /health` reports Discord connection state and whether the bot has recently reached its API.
- A health check is not a promise of uptime. Hosting, Discord, Cloudflare and network availability remain external dependencies.
- Player count is a live connection count from the game room, not a verified concurrent-player capacity guarantee.
- Do not publish player account IDs, email addresses, IP addresses, passwords or bearer tokens.
- The current integration stores support tickets and announcement history in D1. Back up the D1 database according to the project's Cloudflare deployment policy.

## Related documents

- [API documentation](API.md)
- [Deployment guide](DEPLOYMENT.md)
- [Main NEXUS RP deployment](../DEPLOYMENT.md)
