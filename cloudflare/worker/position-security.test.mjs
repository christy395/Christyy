import assert from "node:assert/strict";
import test from "node:test";
import { DEFAULT_PLAYER_START, isValidInitialPosition } from "./position-security.mjs";

test("the server's default Olympia Terminal spawn is accepted", () => {
  assert.equal(isValidInitialPosition(DEFAULT_PLAYER_START), true);
});

test("small position differences around the approved spawn are accepted", () => {
  assert.equal(isValidInitialPosition({ x: DEFAULT_PLAYER_START.x + 20, z: DEFAULT_PLAYER_START.z }), true);
});

test("a first-position teleport to the Government House registrar is rejected", () => {
  assert.equal(isValidInitialPosition({ x: 78.5, z: 61.5 }), false);
});

test("non-finite and distant coordinates are rejected", () => {
  assert.equal(isValidInitialPosition({ x: Number.NaN, z: DEFAULT_PLAYER_START.z }), false);
  assert.equal(isValidInitialPosition({ x: 0, z: 0 }), false);
});
