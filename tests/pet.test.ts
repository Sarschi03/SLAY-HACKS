import assert from "node:assert/strict";
import test from "node:test";
import { CAT, springStep, taskTitle } from "../src/lib/pet";

test("task input trims whitespace and enforces the shared database limit", () => {
  assert.equal(taskTitle("  feed the cat  "), "feed the cat");
  assert.throws(() => taskTitle(" \n "));
  assert.throws(() => taskTitle("x".repeat(201)));
  assert.equal(taskTitle("x".repeat(200)).length, 200);
});

test("released pendulum settles and remains stable after a long inactive frame", () => {
  let state = { angle: 0.48, velocity: 0 };
  state = springStep(state.angle, state.velocity, 0, 60);
  assert.ok(Math.abs(state.angle) < 0.5);
  for (let i = 0; i < 600; i++)
    state = springStep(state.angle, state.velocity, 0, 1 / 60);
  assert.ok(Math.abs(state.angle) < 0.00001);
  assert.ok(Math.abs(state.velocity) < 0.00001);
});

test("LCD sprite fits the sixteen by sixteen pixel display", () => {
  assert.equal(CAT.length, 16);
  CAT.forEach((row) => {
    assert.equal(row.length, 16);
    assert.match(row, /^[.#]+$/);
  });
});
