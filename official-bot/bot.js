import { createServer } from "node:http";
import {
  Client, EmbedBuilder, GatewayIntentBits, PermissionFlagsBits, REST, Routes,
  SlashCommandBuilder
} from "discord.js";

const required = ["DISCORD_BOT_TOKEN", "DISCORD_CLIENT_ID", "DISCORD_SUPPORT_CHANNEL_ID", "NEXUS_BOT_SERVICE_TOKEN"];
for (const key of required) if (!process.env[key]) throw new Error("Missing required environment variable: " + key);

const API = (process.env.NEXUS_API_URL || "https://nexus-rp-api.christygijo82.workers.dev").replace(/\/$/, "");
const PORT = Number(process.env.PORT || 8080);
const POLL_MS = Math.max(1500, Math.min(15000, Number(process.env.POLL_INTERVAL_MS || 3000)));
const CHAT_CHANNEL = process.env.DISCORD_CHAT_CHANNEL_ID || "";
const SUPPORT_CHANNEL = process.env.DISCORD_SUPPORT_CHANNEL_ID || "";
const ANNOUNCEMENT_CHANNEL = process.env.DISCORD_ANNOUNCEMENTS_CHANNEL_ID || "";
const STAFF_ROLES = new Set((process.env.DISCORD_STAFF_ROLE_IDS || "").split(",").map(x => x.trim()).filter(Boolean));
let lastEventId = 0;
let polling = false;
const chatCooldowns = new Map();
let readyAt = null;
let lastApiCheck = null;
let lastApiError = null;

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMessages, GatewayIntentBits.MessageContent]
});

const commands = [
  new SlashCommandBuilder().setName("nexus").setDescription("About the official NEXUS RP community"),
  new SlashCommandBuilder().setName("status").setDescription("Check NEXUS RP service status"),
  new SlashCommandBuilder().setName("support").setDescription("Open an official player support ticket")
    .addStringOption(o => o.setName("subject").setDescription("Short ticket subject").setRequired(true).setMaxLength(100))
    .addStringOption(o => o.setName("details").setDescription("Explain how staff can help").setRequired(true).setMaxLength(1500)),
  new SlashCommandBuilder().setName("report").setDescription("Submit a player report")
    .addStringOption(o => o.setName("player").setDescription("In-game character name").setRequired(true).setMaxLength(24))
    .addStringOption(o => o.setName("details").setDescription("What happened?").setRequired(true).setMaxLength(1500)),
  new SlashCommandBuilder().setName("bug").setDescription("Submit a game bug report")
    .addStringOption(o => o.setName("title").setDescription("Short bug title").setRequired(true).setMaxLength(100))
    .addStringOption(o => o.setName("details").setDescription("Steps and expected result; do not include passwords").setRequired(true).setMaxLength(1500)),
  new SlashCommandBuilder().setName("rules").setDescription("Show the NEXUS RP community rules"),
  new SlashCommandBuilder().setName("updates").setDescription("Show recent official announcements"),
  new SlashCommandBuilder().setName("players").setDescription("Show the current online player count"),
  new SlashCommandBuilder().setName("announce").setDescription("Publish an official game announcement")
    .addStringOption(o => o.setName("title").setDescription("Announcement title").setRequired(true).setMaxLength(100))
    .addStringOption(o => o.setName("message").setDescription("Announcement text").setRequired(true).setMaxLength(1500)),
  new SlashCommandBuilder().setName("maintenance").setDescription("Publish a maintenance announcement")
    .addStringOption(o => o.setName("message").setDescription("Maintenance details").setRequired(true).setMaxLength(1500)),
  new SlashCommandBuilder().setName("ticket-close").setDescription("Close a NEXUS RP support ticket (staff only)")
    .addStringOption(o => o.setName("ticket_id").setDescription("Ticket UUID").setRequired(true).setMaxLength(36)),
  new SlashCommandBuilder().setName("help").setDescription("List official NEXUS RP bot commands")
].map(x => x.toJSON());

async function api(path, { method = "GET", body } = {}) {
  const response = await fetch(API + path, {
    method,
    headers: {
      "content-type": "application/json",
      authorization: "Bearer " + process.env.NEXUS_BOT_SERVICE_TOKEN
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    signal: AbortSignal.timeout(12000)
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || ("NEXUS API returned HTTP " + response.status));
  lastApiCheck = new Date().toISOString();
  lastApiError = null;
  return data;
}

function baseEmbed(title, description, color = 0x8066ef) {
  return new EmbedBuilder().setColor(color).setTitle(title).setDescription(description)
    .setFooter({ text: "NEXUS RP • Official Community" }).setTimestamp();
}

async function getStatus() {
  const response = await fetch(API + "/api/health", { signal: AbortSignal.timeout(8000) });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.ok !== true) throw new Error("Game API is not healthy");
  lastApiCheck = new Date().toISOString();
  lastApiError = null;
  return data;
}

function isStaff(interaction) {
  if (interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) return true;
  const roles = interaction.member?.roles?.cache;
  return Boolean(roles && [...STAFF_ROLES].some(id => roles.has(id)));
}

async function createTicket(type, subject, details, reporter, targetName = "") {
  return api("/api/integration/tickets", {
    method: "POST",
    body: { type, subject, body: details, reporterName: reporter, targetName, source: "discord" }
  });
}

async function publishAnnouncement(type, title, body) {
  return api("/api/integration/announcements", { method: "POST", body: { type, title, body } });
}

async function registerCommands() {
  const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_BOT_TOKEN);
  const route = process.env.DISCORD_GUILD_ID
    ? Routes.applicationGuildCommands(process.env.DISCORD_CLIENT_ID, process.env.DISCORD_GUILD_ID)
    : Routes.applicationCommands(process.env.DISCORD_CLIENT_ID);
  await rest.put(route, { body: commands });
}

async function channelById(id) {
  if (!id) return null;
  try { return await client.channels.fetch(id); } catch { return null; }
}

async function createTicketThread(ticket, sourceLabel = "New NEXUS RP ticket") {
  const saved = await api("/api/integration/tickets/" + encodeURIComponent(ticket.id));
  if (saved.discordThreadId) return;
  const channel = await channelById(SUPPORT_CHANNEL);
  if (!channel || !channel.isTextBased() || !channel.threads) throw new Error("The configured support channel is unavailable.");
  const thread = await channel.threads.create({
    name: ("ticket-" + ticket.id).slice(0, 100),
    autoArchiveDuration: 1440,
    reason: "NEXUS RP support ticket"
  });
  await thread.send({ embeds: [baseEmbed(sourceLabel, [
    "**Ticket:** `" + ticket.id + "`",
    "**Type:** " + ticket.type,
    "**Subject:** " + ticket.subject,
    "**Reporter:** " + ticket.reporterName,
    ticket.targetName ? "**Reported player:** " + ticket.targetName : "",
    "",
    ticket.body
  ].filter(Boolean).join("\n"), 0x8b78ee)] });
  await api("/api/integration/tickets/" + encodeURIComponent(ticket.id) + "/thread", {
    method: "POST", body: { threadId: thread.id }
  });
}

async function handleEvent(event) {
  const payload = event.payload || {};
  if (event.type === "game.chat" && CHAT_CHANNEL) {
    const channel = await channelById(CHAT_CHANNEL);
    if (channel?.isTextBased()) {
      await channel.send({ embeds: [baseEmbed("NEXUS City Chat", "**" + safeText(payload.from) + "**: " + safeText(payload.text), 0x5967d8)] });
    }
  } else if (event.type === "ticket.created") {
    await createTicketThread(payload.ticket || payload, "New NEXUS RP support ticket");
  } else if (event.type === "ticket.message") {
    const ticket = await api("/api/integration/tickets/" + encodeURIComponent(payload.ticketId));
    if (ticket.discordThreadId) {
      const thread = await channelById(ticket.discordThreadId);
      if (thread?.isTextBased()) await thread.send({ embeds: [baseEmbed("Player reply", "**" + safeText(payload.senderName) + "**\n" + safeText(payload.body), 0x5967d8)] });
    }
  } else if (event.type === "announcement.created" && ANNOUNCEMENT_CHANNEL) {
    const channel = await channelById(ANNOUNCEMENT_CHANNEL);
    if (channel?.isTextBased()) await channel.send({ embeds: [baseEmbed(payload.title || "NEXUS RP Announcement", payload.body || "", 0x8066ef)] });
  }
}

function safeText(value) {
  return String(value ?? "").replace(/@(everyone|here)/g, "@\u200b$1").slice(0, 1800);
}

async function pollEvents() {
  if (polling || !client.isReady()) return;
  polling = true;
  try {
    const result = await api("/api/integration/events?after=" + lastEventId + "&limit=50");
    for (const event of result.events || []) {
      try {
        await handleEvent(event);
        await api("/api/integration/events/ack", { method: "POST", body: { id: event.id } });
        lastEventId = Math.max(lastEventId, Number(event.id) || 0);
      } catch (error) {
        console.error("Event processing failed:", event.id, error.message);
        break;
      }
    }
  } catch (error) {
    lastApiError = error.message;
    console.error("NEXUS API event poll failed:", error.message);
  } finally {
    polling = false;
  }
}

client.on("error", error => console.error("Discord client error:", error));
client.on("shardError", error => console.error("Discord Gateway shard error:", error));
client.on("shardReconnecting", id => console.warn("Discord shard reconnecting:", id));

client.once("ready", async () => {
  readyAt = new Date().toISOString();
  console.log("NEXUS RP Official Bot connected as " + client.user.tag);
  try {
    await registerCommands();
    console.log("Registered " + commands.length + " slash commands.");
  } catch (error) {
    console.error("Slash-command registration failed:", error);
  }
  setInterval(() => { pollEvents().catch(error => console.error(error)); }, POLL_MS);
  pollEvents().catch(error => console.error(error));
});

client.on("interactionCreate", async interaction => {
  if (!interaction.isChatInputCommand()) return;
  try {
    const name = interaction.commandName;
    if (name === "nexus") {
      await interaction.reply({ embeds: [baseEmbed("Welcome to NEXUS RP", "The official community assistant for NEXUS RP. Connect with the city, get help, report issues and follow official updates.")] });
    } else if (name === "help") {
      await interaction.reply({ embeds: [baseEmbed("NEXUS RP Commands", [
        "`/nexus` — About the community",
        "`/status` and `/players` — Service status",
        "`/support`, `/report`, `/bug` — Contact the team",
        "`/rules`, `/updates` — Community information",
        "FAQ: create one character per account, use city chat to talk to nearby players, and use /support for account or gameplay help.",
        "Report bugs instead of exploiting them; never share passwords or login tokens.",
        "`/announce`, `/maintenance` — Staff only"
      ].join("\n"))], ephemeral: true });
    } else if (name === "status" || name === "players") {
      const s = await getStatus();
      const embed = baseEmbed(name === "players" ? "NEXUS RP Players" : "NEXUS RP Service Status",
        "**Game API:** Operational\n**Online players:** " + s.onlinePlayers + "\n**Configured connection cap:** " + s.configuredPlayerLimit,
        0x27ae80);
      await interaction.reply({ embeds: [embed], ephemeral: name === "players" });
    } else if (name === "support" || name === "report" || name === "bug") {
      await interaction.deferReply({ ephemeral: true });
      const subject = interaction.options.getString(name === "bug" ? "title" : name === "support" ? "subject" : "player", true);
      const details = interaction.options.getString("details", true);
      const type = name === "support" ? "support" : name === "report" ? "player-report" : "bug";
      const ticket = await createTicket(type, subject, details, interaction.user.username, name === "report" ? subject : "");
      await interaction.editReply("Your NEXUS RP ticket has been created: `" + ticket.id + "`. Staff will review it in the support channel.");
    } else if (name === "rules") {
      await interaction.reply({ embeds: [baseEmbed("NEXUS RP Community Rules", [
        "1. Treat other players and staff respectfully.",
        "2. Keep roleplay fair and avoid harassment.",
        "3. Do not exploit bugs; report them to staff.",
        "4. Do not share passwords, login tokens or private account details.",
        "5. Follow staff instructions and official announcements."
      ].join("\n"))] });
    } else if (name === "updates") {
      const response = await fetch(API + "/api/announcements");
      const data = await response.json();
      const items = (data.announcements || []).slice(0, 8);
      await interaction.reply({ embeds: [baseEmbed("NEXUS RP Updates", items.length
        ? items.map(x => "**" + safeText(x.title) + "**\n" + safeText(x.body)).join("\n\n")
        : "There are no recent announcements.")] });
    } else if (name === "ticket-close") {
      if (!isStaff(interaction)) {
        await interaction.reply({ content: "You do not have permission to close support tickets.", ephemeral: true });
        return;
      }
      const ticketId = interaction.options.getString("ticket_id", true);
      if (!/^[0-9a-f-]{36}$/i.test(ticketId)) {
        await interaction.reply({ content: "That ticket ID is not valid.", ephemeral: true });
        return;
      }
      await api("/api/integration/tickets/" + ticketId + "/close", { method: "POST", body: {} });
      await interaction.reply({ content: "Ticket " + ticketId + " has been closed.", ephemeral: true });
    } else if (name === "announce" || name === "maintenance") {
      if (!isStaff(interaction)) {
        await interaction.reply({ content: "You do not have permission to use this staff command.", ephemeral: true });
        return;
      }
      const title = name === "maintenance" ? "Scheduled Maintenance" : interaction.options.getString("title", true);
      const body = name === "maintenance" ? interaction.options.getString("message", true) : interaction.options.getString("message", true);
      await publishAnnouncement(name === "maintenance" ? "maintenance" : "announcement", title, body);
      await interaction.reply({ content: "The announcement has been published to NEXUS RP.", ephemeral: true });
    }
  } catch (error) {
    console.error("Command failed:", interaction.commandName, error);
    const message = "The NEXUS RP service could not complete that command. Please try again later.";
    if (interaction.deferred || interaction.replied) await interaction.followUp({ content: message, ephemeral: true }).catch(() => {});
    else await interaction.reply({ content: message, ephemeral: true }).catch(() => {});
  }
});

client.on("messageCreate", async message => {
  if (message.author.bot) return;
  const text = String(message.content || "").trim();
  const senderName = message.member?.displayName || message.author.username;
  const ticketMatch = message.channel?.isThread?.() ? /^ticket-([0-9a-f-]{36})$/i.exec(message.channel.name) : null;
  if (ticketMatch) {
    if (!text || text.length > 1500) return;
    try {
      await api("/api/integration/tickets/" + ticketMatch[1] + "/messages", {
        method: "POST", body: { senderName, body: text }
      });
    } catch (error) { console.error("Ticket reply failed:", error.message); }
    return;
  }
  if (!CHAT_CHANNEL || message.channelId !== CHAT_CHANNEL || !text || text.length > 160) return;
  const now = Date.now();
  const last = chatCooldowns.get(message.author.id) || 0;
  if (now - last < 1000) return;
  chatCooldowns.set(message.author.id, now);
  if (chatCooldowns.size > 5000) for (const [id, at] of chatCooldowns) if (now - at > 60000) chatCooldowns.delete(id);
  try {
    await api("/api/integration/chat", { method: "POST", body: { from: senderName, text } });
  } catch (error) {
    console.error("Discord-to-game chat failed:", error.message);
  }
});

const healthServer = createServer((req, res) => {
  if (req.url !== "/health" && req.url !== "/") {
    res.writeHead(404); res.end("not found"); return;
  }
  const healthy = client.isReady() && Boolean(lastApiCheck) && !lastApiError;
  const body = JSON.stringify({
    ok: healthy,
    service: "nexus-rp-official-bot",
    discordConnected: client.isReady(),
    readyAt,
    lastApiCheck,
    apiHealthy: Boolean(lastApiCheck) && !lastApiError
  });
  res.writeHead(healthy ? 200 : 503, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(body);
});
healthServer.listen(PORT, "0.0.0.0", () => console.log("NEXUS RP bot health endpoint listening on " + PORT));

process.on("unhandledRejection", error => { console.error("Unhandled promise rejection:", error); process.exit(1); });
process.on("uncaughtException", error => {
  console.error("Uncaught exception:", error);
  process.exit(1);
});
process.on("SIGTERM", () => { healthServer.close(); client.destroy(); process.exit(0); });
process.on("SIGINT", () => { healthServer.close(); client.destroy(); process.exit(0); });

client.login(process.env.DISCORD_BOT_TOKEN);
