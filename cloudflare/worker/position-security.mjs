export const VALID_START_POINTS = Object.freeze([
  Object.freeze({ id: "olympia-terminal", x: 195.46224, z: 1083.93836, radius: 35 })
]);

export const DEFAULT_PLAYER_START = VALID_START_POINTS[0];

export function isValidInitialPosition(position) {
  const x = position?.x;
  const z = position?.z;
  return Number.isFinite(x) && Number.isFinite(z) &&
    VALID_START_POINTS.some((start) => Math.hypot(x - start.x, z - start.z) <= start.radius);
}
