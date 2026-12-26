import express from "express";
import helmet from "helmet";
import bcrypt from "bcryptjs";
import pg from "pg";
import { createServer } from "node:http";
import { createHmac, timingSafeEqual } from "node:crypto";
import { WebSocketServer, WebSocket } from "ws";
import { JOBS, FACTIONS, JOB_BY_KEY, validUsername, validCharacterName, normalizePosition, movementLimit, rewardFor } from "./rules.js";

const { Pool } = pg;
const PORT = Number(process.env.PORT || 3001);
const DATABASE_URL = process.env.DATABASE_URL;
const JWT_SECRET = process.env.JWT_SECRET || "";
const MAX_ONLINE_PLAYERS = Math.max(1, Math.min(1000, Number(process.env.MAX_ONLINE_PLAYERS || 200)));
const GAME_ADMIN_USERNAMES = new Set(String(process.env.ADMIN_USERNAMES || "").split(",").map((name) => name.trim().toLowerCase()).filter(Boolean));

if (!DATABASE_URL) throw new Error("DATABASE_URL is required");
if (JWT_SECRET.length < 32) throw new Error("JWT_SECRET must be at least 32 characters");

const pool = new Pool({
  connectionString: DATABASE_URL,
  ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : undefined,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 5000
});

const app = express();
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(express.json({ limit: "24kb" }));

function b64url(value) {
  return Buffer.from(value).toString("base64url");
}

function signToken(userId) {
  const header = b64url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const payload = b64url(JSON.stringify({ sub: userId, exp: Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 7 }));
  const input = header + "." + payload;
  const signature = createHmac("sha256", JWT_SECRET).update(input).digest("base64url");
  return input + "." + signature;
}

function verifyToken(token) {
  try {
    const parts = String(token || "").split(".");
    if (parts.length !== 3) return null;
    const input = parts[0] + "." + parts[1];
    const expected = createHmac("sha256", JWT_SECRET).update(input).digest();
    const supplied = Buffer.from(parts[2], "base64url");
    if (expected.length !== supplied.length || !timingSafeEqual(expected, supplied)) return null;
    const payload = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    if (!payload.sub || !Number.isFinite(payload.exp) || payload.exp <= Math.floor(Date.now() / 1000)) return null;
    return { userId: payload.sub };
  } catch {
    return null;
  }
}

function rateLimit(maxHits, windowMs) {
  const buckets = new Map();
  const cleanup = setInterval(() => {
    const now = Date.now();
    for (const [key, value] of buckets) if (value.until < now) buckets.delete(key);
  }, windowMs).unref();
  return (req, res, next) => {
    const key = req.ip || req.socket.remoteAddress || "unknown";
    const now = Date.now();
    let bucket = buckets.get(key);
    if (!bucket || bucket.until <= now) {
      bucket = { count: 0, until: now + windowMs };
      buckets.set(key, bucket);
    }
    bucket.count += 1;
    if (bucket.count > maxHits) return res.status(429).json({ error: "Too many attempts. Try again later." });
    next();
  };
}

const authLimiter = rateLimit(12, 10 * 60 * 1000);

async function requireAuth(req, res, next) {
  const match = /^Bearer\s+(.+)$/i.exec(req.headers.authorization || "");
  const token = match?.[1];
  const decoded = verifyToken(token);
  if (!decoded) return res.status(401).json({ error: "Please sign in again." });
  req.userId = decoded.userId;
  next();
}

async function requireGameAdmin(req, res, next) {
  const result = await pool.query("SELECT username FROM nexus_users WHERE id = $1", [req.userId]);
  if (!result.rows[0] || !isGameAdmin(result.rows[0].username)) {
    return res.status(403).json({ error: "Staff access is required for this action." });
  }
  next();
}


function isGameAdmin(username) {
  return GAME_ADMIN_USERNAMES.has(String(username || "").trim().toLowerCase());
}

async function createSchema() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS nexus_users (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      username TEXT NOT NULL,
      username_key TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS nexus_characters (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id UUID NOT NULL UNIQUE REFERENCES nexus_users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      name_key TEXT NOT NULL UNIQUE,
      cash BIGINT NOT NULL DEFAULT 5000 CHECK (cash >= 0),
      bank BIGINT NOT NULL DEFAULT 15000 CHECK (bank >= 0),
      level INTEGER NOT NULL DEFAULT 1 CHECK (level >= 1),
      xp INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE TABLE IF NOT EXISTS nexus_job_runs (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      character_id UUID NOT NULL REFERENCES nexus_characters(id) ON DELETE CASCADE,
      job_key TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('active','completed','cancelled')),
      started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      completed_at TIMESTAMPTZ,
      payout BIGINT NOT NULL DEFAULT 0
    );
    CREATE UNIQUE INDEX IF NOT EXISTS nexus_one_active_job_per_character
      ON nexus_job_runs(character_id) WHERE status = 'active';
    CREATE TABLE IF NOT EXISTS nexus_ledger (
      id BIGSERIAL PRIMARY KEY,
      character_id UUID NOT NULL REFERENCES nexus_characters(id) ON DELETE CASCADE,
      amount BIGINT NOT NULL,
      reason TEXT NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
  await pool.query(
    "CREATE TABLE IF NOT EXISTS nexus_factions (" +
    "slug TEXT PRIMARY KEY, name TEXT NOT NULL, category TEXT NOT NULL, description TEXT NOT NULL, requirements TEXT NOT NULL, recruiting BOOLEAN NOT NULL DEFAULT TRUE, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()" +
    ");" +
    "CREATE TABLE IF NOT EXISTS nexus_faction_applications (" +
    "id UUID PRIMARY KEY DEFAULT gen_random_uuid(), character_id UUID NOT NULL REFERENCES nexus_characters(id) ON DELETE CASCADE, " +
    "faction_slug TEXT NOT NULL REFERENCES nexus_factions(slug), note TEXT NOT NULL DEFAULT '', " +
    "status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')), submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(), " +
    "reviewed_at TIMESTAMPTZ, reviewed_by UUID REFERENCES nexus_users(id), UNIQUE(character_id, faction_slug)" +
    ");" +
    "CREATE INDEX IF NOT EXISTS nexus_faction_applications_pending ON nexus_faction_applications(status, submitted_at);" +
    "CREATE TABLE IF NOT EXISTS nexus_faction_memberships (" +
    "character_id UUID PRIMARY KEY REFERENCES nexus_characters(id) ON DELETE CASCADE, faction_slug TEXT NOT NULL REFERENCES nexus_factions(slug), " +
    "rank_name TEXT NOT NULL DEFAULT 'Member', joined_at TIMESTAMPTZ NOT NULL DEFAULT NOW()" +
    ");"
  );
  for (const faction of FACTIONS) {
    await pool.query(
      "INSERT INTO nexus_factions(slug, name, category, description, requirements) VALUES($1,$2,$3,$4,$5) " +
      "ON CONFLICT(slug) DO UPDATE SET name=EXCLUDED.name, category=EXCLUDED.category, description=EXCLUDED.description, requirements=EXCLUDED.requirements",
      [faction.slug, faction.name, faction.category, faction.description, faction.requirements]
    );
  }
}

async function getProfile(userId) {
  const result = await pool.query(
    "SELECT u.id AS user_id, u.username, c.id AS character_id, c.name AS character_name, c.cash, c.bank, c.level, c.xp " +
    "FROM nexus_users u LEFT JOIN nexus_characters c ON c.user_id = u.id WHERE u.id = $1",
    [userId]
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    user: { id: row.user_id, username: row.username, isAdmin: isGameAdmin(row.username) },
    character: row.character_id ? {
      id: row.character_id,
      name: row.character_name,
      cash: Number(row.cash),
      bank: Number(row.bank),
      level: Number(row.level),
      xp: Number(row.xp)
    } : null
  };
}

app.get("/api/health", async (req, res) => {
  await pool.query("SELECT 1");
  res.json({ ok: true, service: "nexus-rp-api", onlinePlayers: online.size, configuredPlayerLimit: MAX_ONLINE_PLAYERS });
});

app.post("/api/auth/register", authLimiter, async (req, res) => {
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  if (!validUsername(username)) return res.status(400).json({ error: "Username must be 3–20 letters, numbers, or underscores." });
  if (password.length < 10 || password.length > 72) return res.status(400).json({ error: "Password must be 10–72 characters." });
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    const result = await pool.query(
      "INSERT INTO nexus_users(username, username_key, password_hash) VALUES($1,$2,$3) RETURNING id",
      [username, username.toLowerCase(), passwordHash]
    );
    res.status(201).json({ token: signToken(result.rows[0].id) });
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "That username is already taken." });
    throw error;
  }
});

app.post("/api/auth/login", authLimiter, async (req, res) => {
  const username = String(req.body?.username || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  const result = await pool.query("SELECT id, password_hash FROM nexus_users WHERE username_key = $1", [username]);
  const user = result.rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: "Username or password is incorrect." });
  }
  res.json({ token: signToken(user.id) });
});

app.get("/api/me", requireAuth, async (req, res) => {
  const profile = await getProfile(req.userId);
  if (!profile) return res.status(404).json({ error: "Account not found." });
  res.json(profile);
});

app.post("/api/characters", requireAuth, async (req, res) => {
  const name = String(req.body?.name || "").trim().replace(/\s+/g, " ");
  if (!validCharacterName(name)) return res.status(400).json({ error: "Character name must be 2–24 letters and spaces." });
  try {
    await pool.query(
      "INSERT INTO nexus_characters(user_id, name, name_key) VALUES($1,$2,$3)",
      [req.userId, name, name.toLowerCase()]
    );
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "A character already exists for this account, or that name is taken." });
    throw error;
  }
  res.status(201).json(await getProfile(req.userId));
});

app.get("/api/jobs", requireAuth, async (req, res) => {
  const profile = await getProfile(req.userId);
  if (!profile?.character) return res.status(409).json({ error: "Create a character first." });
  const active = await pool.query(
    "SELECT id, job_key, started_at FROM nexus_job_runs WHERE character_id = $1 AND status = 'active' LIMIT 1",
    [profile.character.id]
  );
  const row = active.rows[0];
  const job = row ? JOB_BY_KEY.get(row.job_key) : null;
  res.json({
    jobs: JOBS,
    activeJob: row && job ? {
      id: row.id, key: job.key, label: job.label,
      startedAt: row.started_at,
      elapsedSeconds: Math.max(0, Math.floor((Date.now() - new Date(row.started_at).getTime()) / 1000)),
      minSeconds: job.minSeconds
    } : null
  });
});

app.post("/api/jobs/start", requireAuth, async (req, res) => {
  const profile = await getProfile(req.userId);
  if (!profile?.character) return res.status(409).json({ error: "Create a character first." });
  const job = JOB_BY_KEY.get(String(req.body?.jobKey || ""));
  if (!job) return res.status(400).json({ error: "Choose a valid civilian job." });
  try {
    const result = await pool.query(
      "INSERT INTO nexus_job_runs(character_id, job_key, status) VALUES($1,$2,'active') RETURNING id, started_at",
      [profile.character.id, job.key]
    );
    res.status(201).json({ activeJob: { id: result.rows[0].id, key: job.key, label: job.label, startedAt: result.rows[0].started_at, minSeconds: job.minSeconds } });
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Finish or cancel your current job first." });
    throw error;
  }
});

app.post("/api/jobs/complete", requireAuth, async (req, res) => {
  const profile = await getProfile(req.userId);
  if (!profile?.character) return res.status(409).json({ error: "Create a character first." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const active = await client.query(
      "SELECT id, job_key, started_at FROM nexus_job_runs WHERE character_id = $1 AND status = 'active' FOR UPDATE",
      [profile.character.id]
    );
    const run = active.rows[0];
    if (!run) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "You do not have an active job." });
    }
    const elapsed = Math.max(0, (Date.now() - new Date(run.started_at).getTime()) / 1000);
    const reward = rewardFor(run.job_key, elapsed);
    if (!reward) {
      await client.query("ROLLBACK");
      const job = JOB_BY_KEY.get(run.job_key);
      return res.status(409).json({ error: "This shift needs at least " + (job?.minSeconds || 0) + " seconds before payout." });
    }
    await client.query(
      "UPDATE nexus_characters SET cash = cash + $1, xp = xp + $2, level = GREATEST(1, FLOOR((xp + $2) / 500.0)::int + 1) WHERE id = $3",
      [reward.cash, reward.xp, profile.character.id]
    );
    await client.query(
      "UPDATE nexus_job_runs SET status = 'completed', completed_at = NOW(), payout = $1 WHERE id = $2",
      [reward.cash, run.id]
    );
    await client.query(
      "INSERT INTO nexus_ledger(character_id, amount, reason) VALUES($1,$2,$3)",
      [profile.character.id, reward.cash, "Job: " + run.job_key]
    );
    await client.query("COMMIT");
    res.json({ payout: reward.cash, xp: reward.xp, profile: await getProfile(req.userId) });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
});

app.post("/api/jobs/cancel", requireAuth, async (req, res) => {
  const profile = await getProfile(req.userId);
  if (!profile?.character) return res.status(409).json({ error: "Create a character first." });
  await pool.query(
    "UPDATE nexus_job_runs SET status = 'cancelled', completed_at = NOW() WHERE character_id = $1 AND status = 'active'",
    [profile.character.id]
  );
  res.json({ ok: true });
});

app.get("/api/factions", requireAuth, async (req, res) => {
  const profile = await getProfile(req.userId);
  if (!profile?.character) return res.status(409).json({ error: "Create a character first." });
  const [catalog, membership] = await Promise.all([
    pool.query(
      "SELECT f.slug, f.name, f.category, f.description, f.requirements, f.recruiting, a.status AS application_status " +
      "FROM nexus_factions f LEFT JOIN nexus_faction_applications a ON a.faction_slug = f.slug AND a.character_id = $1 " +
      "ORDER BY CASE f.category WHEN 'government' THEN 1 WHEN 'law-enforcement' THEN 2 WHEN 'defense' THEN 3 " +
      "WHEN 'emergency' THEN 4 WHEN 'public-service' THEN 5 WHEN 'media' THEN 6 ELSE 7 END, f.name",
      [profile.character.id]
    ),
    pool.query(
      "SELECT m.faction_slug AS slug, f.name, m.rank_name, m.joined_at FROM nexus_faction_memberships m " +
      "JOIN nexus_factions f ON f.slug = m.faction_slug WHERE m.character_id = $1",
      [profile.character.id]
    )
  ]);
  res.json({ factions: catalog.rows, membership: membership.rows[0] || null });
});

app.post("/api/factions/:slug/apply", requireAuth, async (req, res) => {
  const slug = String(req.params.slug || "").toLowerCase();
  const note = String(req.body?.note || "").trim().slice(0, 280);
  if (!/^[a-z0-9-]{2,40}$/.test(slug)) return res.status(400).json({ error: "Choose a valid organization." });
  if (note.length < 8) return res.status(400).json({ error: "Add a short introduction before applying." });
  const profile = await getProfile(req.userId);
  if (!profile?.character) return res.status(409).json({ error: "Create a character first." });
  const member = await pool.query("SELECT faction_slug FROM nexus_faction_memberships WHERE character_id = $1", [profile.character.id]);
  if (member.rows[0]) return res.status(409).json({ error: "Your character already belongs to an organization." });
  const faction = await pool.query("SELECT slug FROM nexus_factions WHERE slug = $1 AND recruiting = TRUE", [slug]);
  if (!faction.rows[0]) return res.status(404).json({ error: "That organization is not currently accepting applications." });
  const saved = await pool.query(
    "INSERT INTO nexus_faction_applications(character_id, faction_slug, note) VALUES($1,$2,$3) " +
    "ON CONFLICT(character_id, faction_slug) DO UPDATE SET status='pending', note=EXCLUDED.note, submitted_at=NOW(), reviewed_at=NULL, reviewed_by=NULL " +
    "WHERE nexus_faction_applications.status='rejected' RETURNING id",
    [profile.character.id, slug, note]
  );
  if (!saved.rows[0]) return res.status(409).json({ error: "An application for this organization is already waiting or has already been approved." });
  res.status(201).json({ ok: true, applicationId: saved.rows[0].id });
});

app.get("/api/admin/faction-applications", requireAuth, requireGameAdmin, async (req, res) => {
  const result = await pool.query(
    "SELECT a.id, a.note, a.submitted_at, c.name AS character_name, u.username, f.name AS faction_name, f.slug AS faction_slug " +
    "FROM nexus_faction_applications a JOIN nexus_characters c ON c.id = a.character_id " +
    "JOIN nexus_users u ON u.id = c.user_id JOIN nexus_factions f ON f.slug = a.faction_slug " +
    "WHERE a.status = 'pending' ORDER BY a.submitted_at ASC LIMIT 100"
  );
  res.json({ applications: result.rows });
});

app.post("/api/admin/faction-applications/:applicationId/review", requireAuth, requireGameAdmin, async (req, res) => {
  const applicationId = String(req.params.applicationId || "");
  const decision = String(req.body?.decision || "");
  if (!/^[0-9a-f-]{36}$/i.test(applicationId)) return res.status(400).json({ error: "Invalid application reference." });
  if (!["approve", "reject"].includes(decision)) return res.status(400).json({ error: "Choose approve or reject." });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query("SELECT id, character_id, faction_slug, status FROM nexus_faction_applications WHERE id = $1 FOR UPDATE", [applicationId]);
    const application = result.rows[0];
    if (!application) { await client.query("ROLLBACK"); return res.status(404).json({ error: "Application not found." }); }
    if (application.status !== "pending") { await client.query("ROLLBACK"); return res.status(409).json({ error: "This application has already been reviewed." }); }
    if (decision === "approve") {
      const membership = await client.query("INSERT INTO nexus_faction_memberships(character_id, faction_slug, rank_name) VALUES($1,$2,'Member') ON CONFLICT(character_id) DO NOTHING RETURNING character_id", [application.character_id, application.faction_slug]);
      if (!membership.rows[0]) { await client.query("ROLLBACK"); return res.status(409).json({ error: "This character already belongs to another organization." }); }
    }
    const status = decision === "approve" ? "approved" : "rejected";
    await client.query("UPDATE nexus_faction_applications SET status=$1, reviewed_at=NOW(), reviewed_by=$2 WHERE id=$3", [status, req.userId, applicationId]);
    await client.query("COMMIT");
    res.json({ ok: true, status });
  } catch (error) { await client.query("ROLLBACK").catch(() => {}); throw error; }
  finally { client.release(); }
});

app.get("/api/leaderboard", async (req, res) => {
  const result = await pool.query(
    "SELECT name, level, xp FROM nexus_characters ORDER BY level DESC, xp DESC LIMIT 20"
  );
  res.json({ players: result.rows });
});

const httpServer = createServer(app);
const wss = new WebSocketServer({ noServer: true, maxPayload: 12000 });
const online = new Map();
const lastChat = new WeakMap();

function send(socket, value) {
  if (socket.readyState === WebSocket.OPEN) socket.send(JSON.stringify(value));
}

function broadcastSnapshot() {
  const players = Array.from(online.values()).map((entry) => entry.player);
  for (const socket of wss.clients) {
    if (!socket.user || !socket.player) continue;
    const own = socket.player;
    const nearby = players.filter((player) =>
      player.id !== own.id && Math.hypot(player.x - own.x, player.z - own.z) <= 600
    );
    send(socket, { type: "snapshot", online: players.length, players: nearby });
  }
}
const snapshotTimer = setInterval(broadcastSnapshot, 100);
snapshotTimer.unref();

async function authenticateSocket(socket, token) {
  const decoded = verifyToken(token);
  if (!decoded) return false;
  const profile = await getProfile(decoded.userId);
  if (!profile?.character) return false;
  const previous = online.get(profile.character.id);
  if (!previous && online.size >= MAX_ONLINE_PLAYERS) {
    send(socket, { type: "error", message: "The city is full right now. Please try again later." });
    return "full";
  }
  if (previous && previous.socket !== socket) previous.socket.close(4001, "Signed in elsewhere");
  socket.user = { id: profile.user.id, characterId: profile.character.id, name: profile.character.name };
  socket.player = {
    id: profile.character.id, name: profile.character.name, x: 0, z: 0,
    heading: 0, speed: 0, mode: "car", running: false
  };
  online.set(profile.character.id, { socket, player: socket.player });
  send(socket, { type: "welcome", character: profile.character });
  broadcastSnapshot();
  return true;
}

wss.on("connection", (socket) => {
  let authenticated = false;
  const authTimer = setTimeout(() => { if (!authenticated) socket.close(4401, "Authentication required"); }, 5000);
  socket.on("message", async (raw) => {
    let message;
    try { message = JSON.parse(raw.toString()); } catch { return; }
    if (!authenticated) {
      if (message.type !== "auth" || typeof message.token !== "string") return socket.close(4401, "Authentication required");
      try {
        const result = await authenticateSocket(socket, message.token);
        if (result === "full") {
          clearTimeout(authTimer);
          const closeTimer = setTimeout(() => socket.close(4003, "City is full"), 120);
          closeTimer.unref();
          return;
        }
        authenticated = Boolean(result);
      } catch (error) {
        console.error("WebSocket auth error:", error.message);
        socket.close(1011, "Authentication failed");
      }
      if (!authenticated) socket.close(4401, "Invalid account or character");
      else clearTimeout(authTimer);
      return;
    }

    if (message.type === "position") {
      const now = Date.now();
      if (socket.lastPositionAt && now - socket.lastPositionAt < 70) return;
      const next = normalizePosition(message.state);
      if (!next || Math.abs(next.speed) > movementLimit(next.mode)) return;
      const previous = socket.player;
      if (socket.lastPositionAt) {
        const elapsed = Math.min(1.5, Math.max(0.05, (now - socket.lastPositionAt) / 1000));
        const maximum = movementLimit(next.mode) * elapsed + 1.5;
        if (Math.hypot(next.x - previous.x, next.z - previous.z) > maximum) return;
      }
      Object.assign(socket.player, next);
      socket.lastPositionAt = now;
      return;
    }

    if (message.type === "chat") {
      const now = Date.now();
      if (lastChat.has(socket) && now - lastChat.get(socket) < 1100) return;
      const text = String(message.text || "").replace(/[\u0000-\u001f\u007f]/g, "").trim().slice(0, 160);
      if (!text) return;
      lastChat.set(socket, now);
      const packet = { type: "chat", from: socket.user.name, text, at: now };
      for (const client of wss.clients) if (client.user) send(client, packet);
    }
  });
  socket.on("close", () => {
    clearTimeout(authTimer);
    if (socket.user && online.get(socket.user.characterId)?.socket === socket) {
      online.delete(socket.user.characterId);
      broadcastSnapshot();
    }
  });
  socket.on("error", (error) => console.warn("WebSocket error:", error.message));
});

httpServer.on("upgrade", (request, socket, head) => {
  const url = new URL(request.url, "http://localhost");
  if (url.pathname !== "/realtime") {
    socket.destroy();
    return;
  }
  wss.handleUpgrade(request, socket, head, (ws) => wss.emit("connection", ws, request));
});

app.use((req, res) => res.status(404).json({ error: "Not found." }));
app.use((error, req, res, next) => {
  console.error("API error:", error);
  if (res.headersSent) return next(error);
  res.status(500).json({ error: "The server could not complete that request." });
});

await createSchema();
httpServer.listen(PORT, "0.0.0.0", () => {
  console.log("NEXUS RP API listening on " + PORT + "; configured online limit " + MAX_ONLINE_PLAYERS);
});

async function shutdown() {
  httpServer.close();
  wss.close();
  await pool.end();
  process.exit(0);
}
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
