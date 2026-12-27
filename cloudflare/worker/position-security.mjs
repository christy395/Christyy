export const VALID_START_POINTS = Object.freeze([
  Object.freeze({ id: "senate-square", name: "Senate Square", x: -3.55, z: 117.7, radius: 35 }),
  Object.freeze({ id: "market-square", name: "Market Square", x: 189.6428234986961, z: 245.34, radius: 35 }),
  Object.freeze({ id: "central-station", name: "Central Station", x: -489.79, z: -66.61, radius: 35 }),
  Object.freeze({ id: "esplanadi", name: "Esplanadi", x: -278.79359501600266, z: 258.01, radius: 35 }),
  Object.freeze({ id: "uspenski-cathedral", name: "Uspenski Cathedral", x: 462.49, z: 166.17, radius: 35 }),
  Object.freeze({ id: "hakaniemi", name: "Hakaniemi", x: -0.27, z: -1012.6600000000001, radius: 35 }),
  Object.freeze({ id: "kamppi", name: "Kamppi", x: -1154.67, z: 198.5297148609534, radius: 35 }),
  Object.freeze({ id: "olympia-terminal", name: "Olympia Terminal", x: 195.46224, z: 1083.93836, radius: 35 })
]);

export const DEFAULT_PLAYER_START = VALID_START_POINTS.find((start) => start.id === "olympia-terminal");

export function isValidInitialPosition(position) {
  const x = position?.x;
  const z = position?.z;
  return Number.isFinite(x) && Number.isFinite(z) &&
    VALID_START_POINTS.some((start) => Math.hypot(x - start.x, z - start.z) <= start.radius);
}
