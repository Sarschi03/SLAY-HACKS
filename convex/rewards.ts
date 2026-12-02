import type { MutationCtx } from "./_generated/server";
import type { Doc, Id } from "./_generated/dataModel";
import { XP } from "../src/lib/planning";
import { DEFAULT_PET_NAME } from "../src/lib/pet";

export type ReactionEvent = {
  id: string;
  type: Doc<"rewardEvents">["type"];
  xp: number;
  message: string;
};
export async function reward(
  ctx: MutationCtx,
  owner: string,
  eventKey: string,
  type: ReactionEvent["type"],
  source: string,
  xp: number,
  message: string | ((name: string) => string),
): Promise<ReactionEvent[]> {
  const exists = await ctx.db
    .query("rewardEvents")
    .withIndex("by_event", (q) => q.eq("owner", owner).eq("eventKey", eventKey))
    .unique();
  if (exists) return [];
  let pet = await ctx.db
    .query("pets")
    .withIndex("by_owner", (q) => q.eq("owner", owner))
    .unique();
  if (!pet) {
    const id = await ctx.db.insert("pets", {
      owner,
      xp: 0,
      happiness: 50,
      food: 50,
      accessories: [],
    });
    pet = (await ctx.db.get(id))!;
  }
  const resolvedMessage =
    typeof message === "function"
      ? message(pet.name ?? DEFAULT_PET_NAME)
      : message;
  const id = await ctx.db.insert("rewardEvents", {
    owner,
    eventKey,
    type,
    source,
    xp,
    message: resolvedMessage,
  });
  const beneficial = xp > 0 || type === "BREAK_COMPLETED";
  await ctx.db.patch(pet._id, {
    ...(type === "TASK_COMPLETED" ? { lastTaskCompletedAt: Date.now() } : {}),
    xp: pet.xp + xp,
    happiness: Math.min(100, pet.happiness + (beneficial ? 5 : 0)),
    food: Math.min(100, pet.food + (xp > 0 ? 3 : 0)),
    accessories:
      type === "GOAL_COMPLETED" && !pet.accessories.includes("little-star")
        ? [...pet.accessories, "little-star"]
        : pet.accessories,
  });
  return [{ id, type, xp, message: resolvedMessage }];
}
export async function taskReward(ctx: MutationCtx, task: Doc<"tasks">) {
  return reward(
    ctx,
    task.owner,
    `task:${task._id}`,
    "TASK_COMPLETED",
    task._id,
    task.rewardBudget ?? XP[task.difficulty ?? "easy"],
    (name) => `You finished “${task.title}”. ${name} is cheering for you!`,
  );
}

export async function refreshParents(ctx: MutationCtx, task: Doc<"tasks">) {
  let parentId = task.parentTaskId;
  let guard = 0;
  while (parentId && guard++ < 60) {
    const p = await ctx.db.get(parentId);
    if (!p) break;
    const children = (
      await ctx.db
        .query("tasks")
        .withIndex("by_parent", (q) => q.eq("parentTaskId", p._id))
        .collect()
    ).filter((t) => !t.deleted);
    await ctx.db.patch(p._id, {
      completed: children.length > 0 && children.every((t) => t.completed),
      ...(children.length === 0 ? { deleted: true } : {}),
      revision: (p.revision ?? 0) + 1,
    });
    if (!children.length) {
      const rows = await ctx.db
        .query("tasks")
        .withIndex("by_owner", (q) => q.eq("owner", p.owner))
        .collect();
      for (const t of rows)
        if (t.dependencies?.includes(p._id))
          await ctx.db.patch(t._id, {
            dependencies: t.dependencies.filter((id) => id !== p._id),
            revision: (t.revision ?? 0) + 1,
          });
    }
    parentId = p.parentTaskId;
  }
}
export async function recalculate(
  ctx: MutationCtx,
  owner: string,
  goalId: Id<"goals"> | undefined,
  award = false,
): Promise<ReactionEvent[]> {
  if (!goalId) return [];
  const goal = await ctx.db.get(goalId);
  if (!goal || goal.owner !== owner) return [];
  const tasks = (
    await ctx.db
      .query("tasks")
      .withIndex("by_goal", (q) => q.eq("goalId", goalId))
      .collect()
  ).filter((t) => !t.deleted && !t.superseded);
  const milestones = await ctx.db
    .query("milestones")
    .withIndex("by_goal", (q) => q.eq("goalId", goalId))
    .collect();
  let events: ReactionEvent[] = [];
  for (const m of milestones) {
    const children = tasks.filter((t) => t.milestoneId === m._id),
      done = children.filter((t) => t.completed).length;
    const achieved =
      award &&
      !goal.archived &&
      children.length > 0 &&
      done === children.length &&
      !m.achievedAt;
    await ctx.db.patch(m._id, {
      completedTasks: done,
      totalTasks: children.length,
      ...(achieved ? { achievedAt: Date.now() } : {}),
    });
    if (achieved)
      events.push(
        ...(await reward(
          ctx,
          owner,
          `milestone:${m._id}`,
          "MILESTONE_COMPLETED",
          m._id,
          50,
          `Milestone reached: ${m.title}. Look how far you've come!`,
        )),
      );
  }
  const completed = tasks.filter((t) => t.completed).length,
    achieved =
      award &&
      !goal.archived &&
      tasks.length > 0 &&
      completed === tasks.length &&
      !goal.achievedAt;
  await ctx.db.patch(goalId, {
    completedTasks: completed,
    totalTasks: tasks.length,
    ...(achieved ? { achievedAt: Date.now() } : {}),
  });
  if (achieved)
    events.push(
      ...(await reward(
        ctx,
        owner,
        `goal:${goalId}`,
        "GOAL_COMPLETED",
        goalId,
        100,
        (name) =>
          `You reached “${goal.title}”! ${name} earned a little star keepsake with you.`,
      )),
    );
  return events;
}
