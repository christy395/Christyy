# NEXUS RP Bot and Game API

Base URL: `https://nexus-rp-api.christygijo82.workers.dev`

All responses are JSON. The game uses its existing player JWT as a Bearer token. The Discord bot uses a separate service credential:

`Authorization: Bearer <BOT_SERVICE_TOKEN>`

The service credential must only exist in Cloudflare Worker secrets and the bot runtime environment. Never embed it in the Android app or browser client.

## Public endpoints

### `GET /api/health`

Returns service health and current online count.

Example response:

```json
{
  "ok": true,
  "service": "nexus-rp-managed-api",
  "onlinePlayers": 0,
  "configuredPlayerLimit": 200
}
```

The configured limit is a connection cap, not a performance guarantee.

### `GET /api/announcements`

Returns the latest 15 official announcements:

```json
{
  "announcements": [
    { "id": "uuid", "type": "maintenance", "title": "Maintenance", "body": "Details", "created_at": "..." }
  ]
}
```

## Player-authenticated endpoints

Use the player's existing NEXUS RP Bearer JWT.

### `GET /api/support`

Returns the authenticated character's recent tickets. It never lists another player's tickets.

### `POST /api/support`

Creates a ticket for the signed-in character.

```json
{
  "type": "support",
  "subject": "Cannot enter the city",
  "body": "The loading screen stays on the connection step."
}
```

Allowed `type` values: `support`, `player-report`, `bug`. Player reports also require `targetName`.

### `GET /api/support/{ticketId}/messages`

Returns the ticket and its conversation, after verifying that the ticket belongs to the authenticated character.

### `POST /api/support/{ticketId}/messages`

Adds a player reply:

```json
{ "body": "I can reproduce this after reconnecting." }
```

Player ticket creation and replies are rate-limited. Request bodies are size-limited and text is sanitized.

## Bot-service endpoints

Every endpoint below requires the bot service credential.

### `GET /api/integration/events?after=0&limit=25`

Returns queued events that have not been acknowledged. Event types include:

- `game.chat`
- `ticket.created`
- `ticket.message`
- `announcement.created`

The bot processes events and then acknowledges them.

### `POST /api/integration/events/ack`

```json
{ "id": 123 }
```

Marks an event as delivered.

### `POST /api/integration/chat`

Relays a Discord message into the existing Durable Object city room.

```json
{ "from": "Discord display name", "text": "Hello NEXUS City" }
```

### `POST /api/integration/announcements`

Creates a persistent announcement and broadcasts it to connected game clients.

```json
{
  "type": "announcement",
  "title": "City update",
  "body": "The city has received a new update."
}
```

Allowed types: `announcement`, `maintenance`, `update`.

### `POST /api/integration/tickets`

Creates a Discord-origin ticket. Fields: `type`, `subject`, `body`, `reporterName`, optional `targetName`, optional `source`. The bot uses `source: "discord"`.

### `GET /api/integration/tickets/{ticketId}`

Returns ticket metadata, including the saved Discord thread ID.

### `POST /api/integration/tickets/{ticketId}/thread`

Saves the Discord thread ID:

```json
{ "threadId": "discord-thread-id" }
```

### `POST /api/integration/tickets/{ticketId}/messages`

Stores a staff reply from a Discord ticket thread:

```json
{ "senderName": "Staff", "body": "Please try signing in again." }
```

## WebSocket integration

The game continues using the existing `wss://nexus-rp-api.christygijo82.workers.dev/realtime` endpoint and existing player JWT authentication.

The existing city room broadcasts chat packets. It now also queues game chat for the bot and accepts authenticated internal chat and announcement broadcasts from the Worker integration route. Discord-origin messages are sent to connected game clients as chat packets; announcements are sent as announcement packets.

No new game account or password system is introduced.


### `POST /api/integration/tickets/{ticketId}/close`

Closes a ticket after a staff permission check in the Discord bot. Closed tickets remain readable, but players cannot add further replies.
