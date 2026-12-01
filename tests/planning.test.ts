import assert from "node:assert/strict";
import test from "node:test";
import {
  assertSchedule,
  dailyBudget,
  schedulePlan,
  splitBudget,
  validatePlan,
  type GoalInput,
  type GoalPlan,
} from "../src/lib/planning";
const input: GoalInput = {
  title: "A project",
  description: "",
  deadline: "2026-12-01",
  startingPoint: "Beginner",
  availableMinutes: 20,
  motivation: 3,
  energy: 3,
  priority: "medium",
};
const plan = (): GoalPlan => ({
  encouragement: "One step at a time.",
  notes: "",
  suggestedDeadline: null,
  milestones: [
    {
      key: "m",
      title: "A clear first step",
      description: "",
      suggestedDate: "2026-12-01",
      tasks: [
        {
          key: "a",
          title: "Open the project and create a notes file",
          estimatedMinutes: 10,
          difficulty: "easy",
          suggestedDate: "2026-12-01",
          dependencies: [],
        },
        {
          key: "b",
          title: "Write three concrete research questions",
          estimatedMinutes: 15,
          difficulty: "medium",
          suggestedDate: "2026-12-01",
          dependencies: ["a"],
        },
      ],
    },
  ],
});
test("schedule respects existing commitments, dependencies and realistic deadlines", () => {
  const p = schedulePlan(plan(), input, "2026-12-01", { "2026-12-01": 15 });
  assert.deepEqual(
    p.milestones[0].tasks.map((t) => t.suggestedDate),
    ["2026-12-02", "2026-12-03"],
  );
  assert.equal(p.suggestedDeadline, "2026-12-03");
  assert.match(p.notes, /more realistic/);
  assertSchedule(p, input, "2026-12-01", { "2026-12-01": 15 });
});
test("approval rejects cyclic, invalid-calendar, and oversized plans", () => {
  const p = plan();
  p.milestones[0].tasks[0].dependencies = ["b"];
  assert.throws(() => validatePlan(p, 20), /cycle/);
  p.milestones[0].tasks[0].dependencies = [];
  p.milestones[0].tasks[0].suggestedDate = "2026-02-31";
  assert.throws(() => validatePlan(p, 20));
  assert.throws(() => validatePlan(plan(), 10), /too long/);
});
test("low motivation reduces the daily budget and tiny rewards never multiply", () => {
  assert.equal(dailyBudget({ ...input, motivation: 1 }), 12);
  for (let n = 1; n < 9; n++) {
    const split = splitBudget(10, n);
    assert.equal(
      split.reduce((a, b) => a + b, 0),
      10,
    );
    assert.ok(split.every((x) => Number.isInteger(x) && x >= 0));
  }
  assert.deepEqual(splitBudget(0, 4), [0, 0, 0, 0]);
});
