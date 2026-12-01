/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../../convex/_generated/api";
import schema from "../../convex/schema";
import type { GoalInput, GoalPlan } from "../../src/lib/planning";

const modules = import.meta.glob("../../convex/**/*.{ts,js}");
const owner = "11111111-1111-4111-8111-111111111111",
  other = "22222222-2222-4222-8222-222222222222";
const today = () => new Date().toISOString().slice(0, 10);
const input: GoalInput = {
  title: "A small research project",
  description: "Prepare a focused outline",
  deadline: null,
  startingPoint: "Beginner",
  availableMinutes: 30,
  motivation: 3,
  energy: 3,
  priority: "medium",
};
function plan(): GoalPlan {
  return {
    encouragement: "You can begin with one small step.",
    notes: "",
    suggestedDeadline: null,
    milestones: [
      {
        key: "outline",
        title: "An outline to build on",
        description: "Make a practical start",
        suggestedDate: today(),
        tasks: [
          {
            key: "open",
            title: "Open a document and write a working title",
            estimatedMinutes: 5,
            difficulty: "easy",
            suggestedDate: today(),
            dependencies: [],
          },
          {
            key: "ideas",
            title: "Write three ideas under the title",
            estimatedMinutes: 10,
            difficulty: "medium",
            suggestedDate: today(),
            dependencies: ["open"],
          },
        ],
      },
    ],
  };
}
const setup = () => convexTest(schema, modules);
type T = ReturnType<typeof setup>;
async function seed(
  t: T,
  kind: "goal" | "tiny" = "goal",
  taskId?: import("../../convex/_generated/dataModel").Id<"tasks">,
) {
  return await t.run(
    async (ctx) =>
      await ctx.db.insert("planDrafts", {
        owner,
        requestId: crypto.randomUUID(),
        kind,
        input,
        today: today(),
        status: "ready",
        plan: plan(),
        attempts: 1,
        leaseExpiresAt: Date.now() + 120000,
        ...(taskId
          ? { taskId, taskRevision: (await ctx.db.get(taskId))?.revision ?? 0 }
          : {}),
      }),
  );
}
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("transactional goal plans and rewards", () => {
  it("keeps existing standalone tasks and approves one plan exactly once", async () => {
    const t = convexTest(schema, modules);
    await t.mutation(api.tasks.add, { owner, title: "Existing task" });
    const id = await seed(t);
    const result = await t.mutation(api.planning.approveGoal, {
      owner,
      id,
      plan: plan(),
    });
    const again = await t.mutation(api.planning.approveGoal, {
      owner,
      id,
      plan: plan(),
    });
    expect(again.goalId).toBe(result.goalId);
    expect(again.events).toEqual([]);
    const tasks = await t.query(api.tasks.list, { owner });
    expect(tasks).toHaveLength(3);
    expect(
      tasks.find((t) => t.title === "Existing task")?.goalId,
    ).toBeUndefined();
    expect(await t.query(api.goals.list, { owner })).toHaveLength(1);
  });
  it("updates task, milestone, goal and pet atomically, and never repeats XP", async () => {
    const t = convexTest(schema, modules);
    const id = await seed(t);
    const { goalId } = await t.mutation(api.planning.approveGoal, {
      owner,
      id,
      plan: plan(),
    });
    let tasks = await t.query(api.tasks.list, { owner });
    const first = tasks.find((t) => t.title.startsWith("Open"))!,
      second = tasks.find((t) => t.title.startsWith("Write"))!;
    await expect(
      t.mutation(api.tasks.setCompleted, {
        owner,
        id: second._id,
        completed: true,
      }),
    ).rejects.toThrow("First finish");
    await t.mutation(api.tasks.setCompleted, {
      owner,
      id: first._id,
      completed: true,
    });
    const events = await t.mutation(api.tasks.setCompleted, {
      owner,
      id: second._id,
      completed: true,
    });
    expect(events.map((e) => e.type)).toEqual([
      "TASK_COMPLETED",
      "MILESTONE_COMPLETED",
      "GOAL_COMPLETED",
    ]);
    let stats = await t.query(api.pets.stats, { owner, day: today() });
    expect(stats.pet.xp).toBe(180);
    expect(stats.pet.accessories).toContain("little-star");
    const g = (await t.query(api.goals.list, { owner })).find(
      (g) => g._id === goalId,
    )!;
    expect([
      g.completedTasks,
      g.totalTasks,
      g.milestones[0].completedTasks,
    ]).toEqual([2, 2, 2]);
    expect(
      await t.mutation(api.tasks.setCompleted, {
        owner,
        id: second._id,
        completed: true,
      }),
    ).toEqual([]);
    await t.mutation(api.tasks.setCompleted, {
      owner,
      id: second._id,
      completed: false,
    });
    expect(
      await t.mutation(api.tasks.setCompleted, {
        owner,
        id: second._id,
        completed: true,
      }),
    ).toEqual([]);
    stats = await t.query(api.pets.stats, { owner, day: today() });
    expect(stats.pet.xp).toBe(180);
  });
  it("rejects foreign record reads and writes across public operations", async () => {
    const t = convexTest(schema, modules);
    const id = await seed(t);
    await expect(
      t.query(api.planning.draft, { owner: other, id }),
    ).rejects.toThrow("Record not found");
    await expect(
      t.mutation(api.planning.approveGoal, { owner: other, id, plan: plan() }),
    ).rejects.toThrow();
    const { goalId } = await t.mutation(api.planning.approveGoal, {
      owner,
      id,
      plan: plan(),
    });
    const task = (await t.query(api.tasks.list, { owner }))[0];
    for (const fn of [api.tasks.toggle, api.tasks.remove])
      await expect(
        t.mutation(fn, { owner: other, id: task._id }),
      ).rejects.toThrow();
    await expect(
      t.mutation(api.goals.edit, { owner: other, id: goalId, input }),
    ).rejects.toThrow();
    await expect(
      t.mutation(api.goals.archive, {
        owner: other,
        id: goalId,
        archived: true,
      }),
    ).rejects.toThrow();
    expect(await t.query(api.tasks.list, { owner: other })).toEqual([]);
    expect(await t.query(api.goals.list, { owner: other })).toEqual([]);
  });
  it("rolls back invalid dependencies and an overloaded approved plan", async () => {
    const t = convexTest(schema, modules);
    const id = await seed(t);
    const bad = plan();
    bad.milestones[0].tasks[0].dependencies = ["ideas"];
    await expect(
      t.mutation(api.planning.approveGoal, { owner, id, plan: bad }),
    ).rejects.toThrow("cycle");
    await t.run(async (ctx) => {
      await ctx.db.patch(id, { input: { ...input, availableMinutes: 10 } });
    });
    await expect(
      t.mutation(api.planning.approveGoal, { owner, id, plan: plan() }),
    ).rejects.toThrow("daily time");
    expect(await t.query(api.goals.list, { owner })).toEqual([]);
    expect(await t.query(api.tasks.list, { owner })).toEqual([]);
  });
  it("archives and restores without deleting tasks or earned progress", async () => {
    const t = convexTest(schema, modules);
    const { goalId } = await t.mutation(api.planning.approveGoal, {
      owner,
      id: await seed(t),
      plan: plan(),
    });
    const task = (await t.query(api.tasks.list, { owner })).find((t) =>
      t.title.startsWith("Open"),
    )!;
    await t.mutation(api.tasks.setCompleted, {
      owner,
      id: task._id,
      completed: true,
    });
    await t.mutation(api.goals.archive, { owner, id: goalId, archived: true });
    expect(await t.query(api.tasks.list, { owner })).toEqual([]);
    expect(
      (await t.query(api.pets.stats, { owner, day: today() })).pet.xp,
    ).toBe(10);
    await t.mutation(api.goals.archive, { owner, id: goalId, archived: false });
    expect(
      (await t.query(api.tasks.list, { owner })).find((t) => t._id === task._id)
        ?.completed,
    ).toBe(true);
  });
  it("does not grant retroactive XP by undoing an already-completed legacy task", async () => {
    const t = convexTest(schema, modules);
    const id = await t.run((ctx) =>
      ctx.db.insert("tasks", {
        owner,
        title: "Completed before rewards",
        completed: true,
      }),
    );
    await t.mutation(api.tasks.setCompleted, { owner, id, completed: false });
    await t.mutation(api.tasks.setCompleted, { owner, id, completed: true });
    expect(
      (await t.query(api.pets.stats, { owner, day: today() })).pet.xp,
    ).toBe(0);
  });
});

describe("Tiny Steps and compassionate check-ins", () => {
  it("preserves original and completed tasks, shares XP, and preserves dependencies", async () => {
    const t = convexTest(schema, modules);
    const original = await t.run((ctx) =>
      ctx.db.insert("tasks", {
        owner,
        title: "Write a chapter",
        completed: false,
        difficulty: "hard",
        rewardBudget: 30,
      }),
    );
    const completed = await t.run((ctx) =>
      ctx.db.insert("tasks", {
        owner,
        title: "Keep this finished",
        completed: true,
      }),
    );
    const id = await seed(t, "tiny", original);
    const { taskIds } = await t.mutation(api.planning.approveTinySteps, {
      owner,
      id,
      plan: plan(),
    });
    expect(taskIds).toHaveLength(2);
    expect(
      (await t.query(api.tasks.list, { owner })).find(
        (t) => t._id === completed,
      )?.completed,
    ).toBe(true);
    await t.mutation(api.tasks.setCompleted, {
      owner,
      id: taskIds[0],
      completed: true,
    });
    await t.mutation(api.tasks.setCompleted, {
      owner,
      id: taskIds[1],
      completed: true,
    });
    expect(
      (await t.query(api.pets.stats, { owner, day: today() })).pet.xp,
    ).toBe(30);
    expect(
      await t.run(async (ctx) => (await ctx.db.get(original))?.completed),
    ).toBe(true);
    expect(
      (
        await t.mutation(api.planning.approveTinySteps, {
          owner,
          id,
          plan: plan(),
        })
      ).taskIds,
    ).toEqual(taskIds);
    await t.mutation(api.tasks.setCompleted, {
      owner,
      id: taskIds[0],
      completed: false,
    });
    const next = await seed(t, "tiny", taskIds[0]);
    const smaller = await t.mutation(api.planning.approveTinySteps, {
      owner,
      id: next,
      plan: plan(),
    });
    for (const id of smaller.taskIds)
      await t.mutation(api.tasks.setCompleted, { owner, id, completed: true });
    expect(
      (await t.query(api.pets.stats, { owner, day: today() })).pet.xp,
    ).toBe(30);
  });
  it("rejects stale Tiny Steps after the task is completed", async () => {
    const t = convexTest(schema, modules);
    const taskId = await t.mutation(api.tasks.add, {
      owner,
      title: "Keep my progress",
    });
    const id = await seed(t, "tiny", taskId);
    await t.mutation(api.tasks.setCompleted, {
      owner,
      id: taskId,
      completed: true,
    });
    await expect(
      t.mutation(api.planning.approveTinySteps, { owner, id, plan: plan() }),
    ).rejects.toThrow("changed");
    expect(await t.query(api.tasks.list, { owner })).toHaveLength(1);
  });
  it("comforts only once per day and rewards an elapsed break only once", async () => {
    const t = convexTest(schema, modules);
    const args = { owner, day: today(), energy: 1, motivation: 1 };
    expect((await t.mutation(api.pets.checkIn, args))[0].type).toBe(
      "LOW_MOTIVATION",
    );
    expect(await t.mutation(api.pets.checkIn, args)).toEqual([]);
    await t.mutation(api.pets.startBreak, { owner, day: today() });
    await expect(
      t.mutation(api.pets.completeBreak, { owner, day: today() }),
    ).rejects.toThrow("two minutes");
    await t.run(async (ctx) => {
      const row = await ctx.db.query("checkIns").first();
      await ctx.db.patch(row!._id, { breakEndsAt: Date.now() - 1 });
    });
    expect(
      (await t.mutation(api.pets.completeBreak, { owner, day: today() }))[0]
        .type,
    ).toBe("BREAK_COMPLETED");
    expect(
      await t.mutation(api.pets.completeBreak, { owner, day: today() }),
    ).toEqual([]);
    expect(
      (await t.query(api.pets.stats, { owner, day: today() })).pet.xp,
    ).toBe(0);
  });
});

describe("external AI remains behind Convex actions", () => {
  it("deduplicates equivalent requests even when object keys arrive in a different order", async () => {
    const t = convexTest(schema, modules),
      requestId = crypto.randomUUID();
    const args = {
      owner,
      requestId,
      kind: "goal" as const,
      input,
      today: today(),
    };
    const first = await t.mutation(internal.planning.reserve, args);
    await t.mutation(internal.planning.finish, {
      id: first.id,
      attempt: first.attempt,
      plan: plan(),
    });
    const reversed = Object.fromEntries(
      Object.entries(input).reverse(),
    ) as GoalInput;
    const second = await t.mutation(internal.planning.reserve, {
      ...args,
      input: reversed,
    });
    expect(second.id).toBe(first.id);
    expect(second.cached).toBe(true);
    expect(await t.query(api.planning.drafts, { owner: other })).toEqual([]);
    expect(await t.query(api.planning.drafts, { owner })).toHaveLength(1);
  });
  it("generates a structured draft with the configured model and caches retries", async () => {
    vi.stubEnv("OPENAI_API_KEY", "test-only-key");
    vi.stubEnv("OPENAI_MODEL", "configured-model");
    const fetch = vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "completed",
          output: [
            {
              content: [{ type: "output_text", text: JSON.stringify(plan()) }],
            },
          ],
        }),
        { status: 200 },
      ),
    );
    const t = convexTest(schema, modules),
      args = { owner, requestId: crypto.randomUUID(), today: today(), input };
    const id = await t.action(api.ai.generateGoalPlan, args);
    expect((await t.query(api.planning.draft, { owner, id })).status).toBe(
      "ready",
    );
    expect(await t.query(api.goals.list, { owner })).toEqual([]);
    expect(await t.action(api.ai.generateGoalPlan, args)).toBe(id);
    expect(fetch).toHaveBeenCalledTimes(1);
    const body = JSON.parse(String(fetch.mock.calls[0][1]?.body));
    expect(body.model).toBe("configured-model");
    expect(body.text.format.strict).toBe(true);
    expect(body.store).toBe(false);
    expect(JSON.stringify(body)).not.toContain(owner);
  });
  it("handles missing credentials and malformed model output without saving tasks", async () => {
    const t = convexTest(schema, modules),
      args = { owner, requestId: crypto.randomUUID(), today: today(), input };
    vi.stubEnv("OPENAI_API_KEY", "");
    await expect(t.action(api.ai.generateGoalPlan, args)).rejects.toThrow(
      "isn't configured",
    );
    vi.stubEnv("OPENAI_API_KEY", "test-only-key");
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "completed",
          output: [
            { content: [{ type: "output_text", text: '{"milestones":[]}' }] },
          ],
        }),
        { status: 200 },
      ),
    );
    await expect(t.action(api.ai.generateGoalPlan, args)).rejects.toThrow(
      "invalid plan",
    );
    expect(await t.query(api.tasks.list, { owner })).toEqual([]);
    const draft = await t.run((ctx) => ctx.db.query("planDrafts").first());
    expect(draft?.status).toBe("failed");
  });
});

describe("goal creation and removed Tiny Steps", () => {
  it("saves an unplanned goal idempotently and validates its fields", async () => {
    const t = convexTest(schema, modules),
      args = { owner, requestId: crypto.randomUUID(), input };
    const first = await t.mutation(api.goals.create, args),
      second = await t.mutation(api.goals.create, args);
    expect(first.goalId).toBe(second.goalId);
    expect(second.events).toEqual([]);
    expect(await t.query(api.tasks.list, { owner })).toEqual([]);
    await expect(
      t.mutation(api.goals.create, {
        ...args,
        requestId: crypto.randomUUID(),
        input: { ...input, availableMinutes: 0 },
      }),
    ).rejects.toThrow();
    expect(await t.query(api.goals.list, { owner })).toHaveLength(1);
  });
  it("removing all child steps releases dependencies without rewards or lost records", async () => {
    const t = convexTest(schema, modules),
      parent = await t.mutation(api.tasks.add, {
        owner,
        title: "A large first task",
      });
    const next = await t.run((ctx) =>
      ctx.db.insert("tasks", {
        owner,
        title: "Continue afterwards",
        completed: false,
        dependencies: [parent],
      }),
    );
    const { taskIds } = await t.mutation(api.planning.approveTinySteps, {
      owner,
      id: await seed(t, "tiny", parent),
      plan: plan(),
    });
    for (const id of taskIds) await t.mutation(api.tasks.remove, { owner, id });
    expect(
      await t.run(async (ctx) => (await ctx.db.get(parent))?.deleted),
    ).toBe(true);
    expect(
      (await t.query(api.tasks.list, { owner })).find((t) => t._id === next)
        ?.blocked,
    ).toBe(false);
    expect(
      (await t.query(api.pets.stats, { owner, day: today() })).pet.xp,
    ).toBe(0);
  });
});
