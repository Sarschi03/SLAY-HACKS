import { mutation, query } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { taskTitle } from "../src/lib/pet";
import { XP } from "../src/lib/planning";
import { liveTask, owned, validateOwner } from "./access";
import { recalculate, refreshParents, taskReward } from "./rewards";
export const list = query({
  args: { owner: v.string() },
  handler: async (ctx, { owner }) => {
    validateOwner(owner);
    const rows = await ctx.db
      .query("tasks")
      .withIndex("by_owner", (q) => q.eq("owner", owner))
      .order("desc")
      .collect();
    const goals = await ctx.db
      .query("goals")
      .withIndex("by_owner", (q) => q.eq("owner", owner))
      .collect();
    const map = new Map(goals.map((g) => [g._id, g]));
    const earned = new Set(
      (
        await ctx.db
          .query("rewardEvents")
          .withIndex("by_owner", (q) => q.eq("owner", owner))
          .collect()
      )
        .filter((e) => e.type === "TASK_COMPLETED")
        .map((e) => e.source),
    );
    return rows
      .filter(
        (t) =>
          !t.deleted &&
          !t.superseded &&
          (!t.goalId || !map.get(t.goalId)?.archived),
      )
      .map((t) => ({
        ...t,
        goalTitle: t.goalId ? map.get(t.goalId)?.title : undefined,
        potentialXP:
          t.completed || earned.has(t._id)
            ? 0
            : (t.rewardBudget ?? XP[t.difficulty ?? "easy"]),
        blocked: (t.dependencies ?? []).some(
          (id) => !rows.find((r) => r._id === id)?.completed,
        ),
      }));
  },
});
export const add = mutation({
  args: { owner: v.string(), title: v.string() },
  handler: async (ctx, { owner, title }) => {
    validateOwner(owner);
    return await ctx.db.insert("tasks", {
      owner,
      title: taskTitle(title),
      completed: false,
    });
  },
});
async function setTask(
  ctx: MutationCtx,
  owner: string,
  id: Id<"tasks">,
  completed?: boolean,
) {
  const task = liveTask(owned(await ctx.db.get(id), owner));
  const next = completed ?? !task.completed;
  if (next === task.completed) return [];
  if (task.goalId) {
    const goal = owned(await ctx.db.get(task.goalId), owner);
    if (goal.archived)
      throw new ConvexError("Restore the goal before changing its tasks.");
  }
  if (next)
    for (const id of task.dependencies ?? []) {
      const dependency = owned(await ctx.db.get(id), owner);
      if (!dependency.completed && !dependency.deleted)
        throw new ConvexError(`First finish “${dependency.title}”.`);
    }
  await ctx.db.patch(id, {
    completed: next,
    revision: (task.revision ?? 0) + 1,
    ...(!next && task.revision === undefined ? { rewardBudget: 0 } : {}),
  });
  await refreshParents(ctx, task);
  const events = next ? await taskReward(ctx, task) : [];
  events.push(...(await recalculate(ctx, owner, task.goalId, next)));
  return events;
}
// Keep the original API working; new clients use explicit desired state for retries.
export const toggle = mutation({
  args: { owner: v.string(), id: v.id("tasks") },
  handler: async (ctx, { owner, id }) => await setTask(ctx, owner, id),
});
export const setCompleted = mutation({
  args: { owner: v.string(), id: v.id("tasks"), completed: v.boolean() },
  handler: async (ctx, { owner, id, completed }) =>
    await setTask(ctx, owner, id, completed),
});
export const remove = mutation({
  args: { owner: v.string(), id: v.id("tasks") },
  handler: async (ctx, { owner, id }) => {
    const task = liveTask(owned(await ctx.db.get(id), owner));
    await ctx.db.patch(id, {
      deleted: true,
      revision: (task.revision ?? 0) + 1,
    });
    const rows = await ctx.db
      .query("tasks")
      .withIndex("by_owner", (q) => q.eq("owner", owner))
      .collect();
    for (const t of rows)
      if (t.dependencies?.includes(id))
        await ctx.db.patch(t._id, {
          dependencies: t.dependencies.filter((d) => d !== id),
          revision: (t.revision ?? 0) + 1,
        });
    await refreshParents(ctx, task);
    await recalculate(ctx, owner, task.goalId);
    return [];
  },
});
