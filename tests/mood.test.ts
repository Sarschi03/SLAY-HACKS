import assert from "node:assert/strict";
import test from "node:test";
import {
  MOODS,
  calendarDate,
  daysInMonth,
  monthCells,
  readableDay,
  shiftMonth,
} from "../src/lib/mood";

test("month squares follow actual dates and Monday-first weekdays", () => {
  const cells = monthCells(2026, 12);
  assert.equal(cells[0], null);
  assert.equal(cells[1], "2026-12-01");
  assert.equal(cells[17], "2026-12-17");
  assert.equal(cells.filter(Boolean).length, 31);
  assert.equal(cells.length % 7, 0);
});
test("calendar handles leap years and year boundaries without timezone offsets", () => {
  assert.equal(daysInMonth(2028, 2), 29);
  assert.equal(daysInMonth(2026, 2), 28);
  assert.equal(daysInMonth(2026, 4), 30);
  assert.equal(shiftMonth("2026-12", 1), "2027-01");
  assert.equal(shiftMonth("2026-01", -1), "2025-12");
  assert.equal(calendarDate(2026, 12, 17), "2026-12-17");
  assert.equal(readableDay("2026-12-17"), "17 December 2026");
});
test("all five feelings have distinct colours and a numeric text label", () => {
  assert.deepEqual(
    MOODS.map((m) => m.score),
    [1, 2, 3, 4, 5],
  );
  assert.equal(new Set(MOODS.map((m) => m.colour)).size, 5);
});
