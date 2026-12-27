import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_PLAYER_START, VALID_START_POINTS, isValidInitialPosition } from "./position-security.mjs";

test("every official Helsinki starting landmark is accepted", () => {
  assert.equal(VALID_START_POINTS.length, 8);
  for (const start of VALID_START_POINTS) {
    assert.equal(isValidInitialPosition(start), true, start.name);
  }
});

test("small position differences around an approved start are accepted", () => {
  for (const start of VALID_START_POINTS) {
    assert.equal(isValidInitialPosition({ x: start.x + 20, z: start.z }), true, start.name);
  }
});

test("the server's default Olympia Terminal spawn is accepted", () => {
  assert.equal(DEFAULT_PLAYER_START.id, "olympia-terminal");
  assert.equal(isValidInitialPosition(DEFAULT_PLAYER_START), true);
});

test("a first-position teleport to the Government House registrar is rejected", () => {
  assert.equal(isValidInitialPosition({ x: 78.5, z: 61.5 }), false);
});

test("non-finite and distant coordinates are rejected", () => {
  assert.equal(isValidInitialPosition({ x: Number.NaN, z: DEFAULT_PLAYER_START.z }), false);
  assert.equal(isValidInitialPosition({ x: 0, z: 0 }), false);
});
