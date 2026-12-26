import test from "node:test";
import assert from "node:assert/strict";
import { JOBS, validUsername, validCharacterName, normalizePosition, movementLimit, rewardFor } from "./rules.js";

test("username and character name validation", () => {
  assert.equal(validUsername("nexus_player"), true);
  assert.equal(validUsername("x"), false);
  assert.equal(validUsername("bad name"), false);
  assert.equal(validCharacterName("Alex Morgan"), true);
  assert.equal(validCharacterName("!broken"), false);
});

test("position payloads are normalized and bounded", () => {
  const p = normalizePosition({ x: 12, z: -30, heading: -1, speed: 4, mode: "walk", running: true });
  assert.ok(p);
  assert.equal(p.mode, "walk");
  assert.equal(p.running, true);
  assert.ok(p.heading >= 0 && p.heading < Math.PI * 2);
  assert.equal(normalizePosition({ x: 9000, z: 0, heading: 0, speed: 1, mode: "car" }), null);
  assert.equal(normalizePosition({ x: 0, z: 0, heading: 0, speed: 1, mode: "flying" }), null);
});

test("civilian job rewards require the server-side minimum duration", () => {
  assert.ok(JOBS.length >= 5);
  assert.equal(rewardFor("taxi", 2), null);
  assert.deepEqual(rewardFor("taxi", 45), { cash: 280, xp: 35 });
  assert.equal(rewardFor("unknown", 500), null);
  assert.ok(movementLimit("car") > movementLimit("walk"));
});

test("faction register has unique slugs and supported roleplay categories", async () => {
  const { FACTIONS } = await import("./rules.js");
  const slugs = FACTIONS.map((faction) => faction.slug);
  assert.equal(new Set(slugs).size, FACTIONS.length);
  assert.ok(FACTIONS.some((faction) => faction.category === "law-enforcement" && faction.name.includes("Federal")));
  assert.ok(FACTIONS.some((faction) => faction.category === "defense"));
  assert.ok(FACTIONS.some((faction) => faction.category === "government"));
  assert.ok(FACTIONS.some((faction) => faction.category === "underworld"));
});
