# NEXUS RP Official Bot Deployment

## 1. Configure the Worker

Create a random service token of at least 32 characters and set it as a Cloudflare Worker secret:

```sh
openssl rand -hex 32
npx wrangler secret put BOT_SERVICE_TOKEN
npx wrangler deploy
```

Keep the exact same value for the bot's `NEXUS_BOT_SERVICE_TOKEN` environment variable.

## 2. Configure Discord

Create the Discord application and bot, invite it with `bot` and `applications.commands`, and configure the support, chat and announcement channels. The support channel should be private to staff. Enable Message Content Intent for the channel relay and ticket-thread replies.

Copy `.env.example` to a local `.env` and set all required values. Never commit the real file.

## 3. Local or VPS deployment

```sh
cd official-bot
npm install
npm run check
npm start
```

For Docker, run from the repository root:

```sh
docker build --platform linux/amd64 -t nexus-rp-official-bot:1.0.0 ./official-bot
docker run -d --name nexus-rp-official-bot --restart unless-stopped \
  --env-file official-bot/.env -p 8080:8080 nexus-rp-official-bot:1.0.0
```

Check `http://YOUR_HOST:8080/health`. Put it behind HTTPS if exposing the health endpoint publicly.

## 4. Blitz Cloud

The image is built for Linux AMD64 and exposes port 8080.

1. Push the repository branch to GitHub.
2. In Blitz Cloud, connect the repository and select `official-bot` as its root/project directory if using the repository builder.
3. Choose Docker deployment and build the image from the `official-bot` directory.
4. Set the application port to `8080`.
5. Add the required variables from `.env.example` in the Environment settings.
6. Deploy and inspect the logs.
7. Check the generated HTTPS `/health` endpoint.

The free web-app plan sleeps after 30 minutes without a human visit. Automated API requests and uptime checks do not wake it. That means a Discord Gateway bot deployed as a free web app can disconnect while asleep. Use the free tier only for short tests. For a bot that must stay connected, choose an always-on plan or a VPS. Recheck current prices and limits in the provider dashboard.

## 5. BeenHost

Do not select the CRMP game-hosting option for this bot. NEXUS RP is not a CRMP server, and the public BeenHost order flow does not document arbitrary Node.js services or custom Docker images.

If BeenHost offers a separate general-purpose Linux VPS, Node.js application host or custom Docker plan, ask support to confirm all of the following before using it:

- Node.js 22 or custom Docker image support.
- Persistent outbound WebSocket connections to Discord.
- Ability to expose the bot's health port (8080) over HTTPS, or a supported internal health-check mechanism.
- Persistent environment variables/secrets.
- Process restart policy after crashes.
- No forced short idle timeout.

If they cannot confirm those requirements, use a general-purpose VPS or an always-on container host instead.

## 6. Verification

- `GET /health` returns HTTP 200 after Discord connects.
- `/status` returns the Worker health state.
- `/players` returns the live player count.
- A message in the configured Discord chat channel appears in the game chat.
- A game chat message appears in the configured Discord chat channel.
- A game support ticket creates a staff-only Discord thread.
- A staff reply in that thread appears in the player's ticket conversation after refresh.
- `/announce` and `/maintenance` are denied to members without staff permission and are delivered to connected game clients when permitted.

The 200 configured connection cap is not a tested capacity guarantee. Run controlled load tests before announcing player capacity.
