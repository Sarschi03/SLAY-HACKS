import assert from "node:assert/strict";
import test from "node:test";
import { hasWaitingTasks } from "../src/lib/pet-mood";
import { SCREEN_CHARACTERS } from "../src/lib/screen-characters";

const now = new Date(2026, 11, 12, 12).getTime();
const DAY = 86_400_000;
test("sadness only follows waiting incomplete tasks and completing a task gives a day of encouragement", () => {
  const task = { completed: false, suggestedDate: "2026-12-10" };
  assert.equal(hasWaitingTasks([task], now), true);
  assert.equal(hasWaitingTasks([{ ...task, completed: true }], now), false);
  assert.equal(
    hasWaitingTasks([{ ...task, suggestedDate: "2026-12-11" }], now),
    false,
  );
  assert.equal(
    hasWaitingTasks([{ ...task, suggestedDate: "2026-12-15" }], now),
    false,
  );
  assert.equal(hasWaitingTasks([task], now, now - DAY + 1), false);
  assert.equal(hasWaitingTasks([task], now, now - DAY), true);
  assert.equal(
    hasWaitingTasks([{ completed: false, _creationTime: now - 3 * DAY }], now),
    true,
  );
  assert.equal(
    hasWaitingTasks(
      [{ completed: false, _creationTime: now - 3 * DAY + 1 }],
      now,
    ),
    false,
  );
  assert.equal(hasWaitingTasks([{ completed: false }], now), false);
});

test("all screen characters fit the same pixel display", () => {
  assert.deepEqual(
    SCREEN_CHARACTERS.map((c) => c.id),
    ["cat", "bunny", "face"],
  );
  for (const character of SCREEN_CHARACTERS) {
    assert.equal(character.sprite.length, 16);
    for (const row of character.sprite) {
      assert.equal(row.length, 16);
      assert.match(row, /^[.#]+$/);
    }
  }
});
