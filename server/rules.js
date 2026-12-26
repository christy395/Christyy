export const JOBS = Object.freeze([
  { key: "taxi", label: "City Taxi", description: "Take residents between marked city stops.", reward: 280, xp: 35, minSeconds: 45 },
  { key: "delivery", label: "Parcel Courier", description: "Deliver parcels around the city.", reward: 220, xp: 28, minSeconds: 35 },
  { key: "bus", label: "Bus Driver", description: "Operate a scheduled city route.", reward: 420, xp: 52, minSeconds: 60 },
  { key: "mechanic", label: "Roadside Mechanic", description: "Help residents with vehicle maintenance.", reward: 350, xp: 44, minSeconds: 50 },
  { key: "shop", label: "Shop Assistant", description: "Work a shift at a neighborhood store.", reward: 190, xp: 24, minSeconds: 35 },
  { key: "courier", label: "Cycle Courier", description: "Carry small orders across nearby districts.", reward: 200, xp: 26, minSeconds: 35 }
]);

export const FACTIONS = Object.freeze([
  Object.freeze({ slug: "city-hall", name: "City Hall", category: "government", description: "Shape city services, public projects and community decisions.", requirements: "A clear character background and a short interview." }),
  Object.freeze({ slug: "metro-police", name: "Metro Police Department", category: "law-enforcement", description: "Public-safety, traffic and incident roleplay across the city.", requirements: "A clean roleplay record and department interview." }),
  Object.freeze({ slug: "federal-bureau", name: "Federal Investigation Bureau", category: "law-enforcement", description: "High-level civic casework, interviews and inter-agency roleplay.", requirements: "Police or civic experience is helpful; an interview is required." }),
  Object.freeze({ slug: "national-guard", name: "National Guard", category: "defense", description: "Ceremonial, logistics, disaster-response and public-service roleplay.", requirements: "A character history and unit interview." }),
  Object.freeze({ slug: "fire-rescue", name: "Fire & Rescue Service", category: "emergency", description: "Emergency response, rescue scenes and public education roleplay.", requirements: "Teamwork and a short service interview." }),
  Object.freeze({ slug: "medical-service", name: "Emergency Medical Service", category: "emergency", description: "Medical response, patient transport and hospital roleplay.", requirements: "A service interview and calm communication." }),
  Object.freeze({ slug: "city-transit", name: "City Transit Authority", category: "public-service", description: "Keep buses, routes and everyday city transport moving.", requirements: "A character background and route-service interview." }),
  Object.freeze({ slug: "nexus-news", name: "Nexus News Network", category: "media", description: "Cover city events, interview residents and publish community stories.", requirements: "A short sample story or an interview." }),
  Object.freeze({ slug: "independent-crews", name: "Independent Crews", category: "underworld", description: "Fictional underground character groups focused on social stories, rivalries and reputation roleplay.", requirements: "A character backstory and crew interview; keep all play fictional and within server rules." })
]);

export const JOB_BY_KEY = new Map(JOBS.map((job) => [job.key, job]));

export function validUsername(value) {
  return typeof value === "string" && /^[a-zA-Z0-9_]{3,20}$/.test(value.trim());
}

export function validCharacterName(value) {
  return typeof value === "string" && /^[\p{L}][\p{L} '-]{1,23}$/u.test(value.trim());
}

export function normalizePosition(value) {
  if (!value || typeof value !== "object") return null;
  const x = Number(value.x);
  const z = Number(value.z);
  const heading = Number(value.heading);
  const speed = Number(value.speed);
  const modes = new Set(["car", "walk", "bike", "scooter"]);
  if (![x, z, heading, speed].every(Number.isFinite)) return null;
  if (Math.abs(x) > 5000 || Math.abs(z) > 5000 || Math.abs(speed) > 80) return null;
  if (!modes.has(value.mode)) return null;
  return {
    x,
    z,
    heading: ((heading % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2),
    speed: Math.max(-80, Math.min(80, speed)),
    mode: value.mode,
    running: Boolean(value.running)
  };
}

export function movementLimit(mode) {
  return ({ car: 75, walk: 8, bike: 32, scooter: 18 })[mode] ?? 0;
}

export function rewardFor(jobKey, elapsedSeconds) {
  const job = JOB_BY_KEY.get(jobKey);
  if (!job || !Number.isFinite(elapsedSeconds) || elapsedSeconds < job.minSeconds) return null;
  return { cash: job.reward, xp: job.xp };
}
