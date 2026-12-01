import {
  internalMutation,
  internalQuery,
  mutation,
  query,
} from "./_generated/server";
import { v, ConvexError } from "convex/values";
import type { QueryCtx, MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel";
import { goalInput, plan } from "./validators";
import {
  owned,
  validateOwner,
  validateToday,
  liveTask,
  validateBusiness,
} from "./access";
import {
  goalInputSchema,
  validatePlan,
  assertSchedule,
  dailyBudget,
  splitBudget,
  XP,
} from "../src/lib/planning";
import { reward, recalculate } from "./rewards";

export async function workload(
  ctx: QueryCtx | MutationCtx,
  owner: string,
  today: string,
  exclude?: Id<"tasks">,
) {
  const rows = await ctx.db
    .query("tasks")
    .withIndex("by_owner", (q) => q.eq("owner", owner))
    .collect();
  const goals = await ctx.db
    .query("goals")
    .withIndex("by_owner", (q) => q.eq("owner", owner))
    .collect();
  const archived = new Set(goals.filter((g) => g.archived).map((g) => g._id));
  const load: Record<string, number> = {};
  for (const t of rows)
    if (
      t._id !== exclude &&
      !t.completed &&
      !t.deleted &&
      !t.superseded &&
      (!t.goalId || !archived.has(t.goalId))
    ) {
      const day =
        t.suggestedDate && t.suggestedDate >= today ? t.suggestedDate : today;
      load[day] = (load[day] || 0) + (t.estimatedMinutes ?? 10);
    }
  return load;
}
export const context = internalQuery({
  args: {
    owner: v.string(),
    today: v.string(),
    taskId: v.optional(v.id("tasks")),
  },
  handler: async (ctx, { owner, today, taskId }) => {
    validateOwner(owner);
    validateToday(today);
    const checkIn = await ctx.db
      .query("checkIns")
      .withIndex("by_day", (q) => q.eq("owner", owner).eq("day", today))
      .unique();
    const task = taskId
      ? liveTask(owned(await ctx.db.get(taskId), owner))
      : null;
    if (task?.completed)
      throw new ConvexError(
        "Completed tasks stay as they are. Choose an incomplete task.",
      );
    const goal = task?.goalId
      ? owned(await ctx.db.get(task.goalId), owner)
      : null;
    if (goal?.archived) throw new ConvexError("Restore this goal first.");
    return {
      checkIn,
      task,
      goal,
      load: await workload(ctx, owner, today, taskId),
    };
  },
});
export const reserve = internalMutation({
  args: {
    owner: v.string(),
    requestId: v.string(),
    kind: v.union(v.literal("goal"), v.literal("tiny")),
    input: goalInput,
    today: v.string(),
    taskId: v.optional(v.id("tasks")),
    taskRevision: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    validateOwner(args.owner);
    validateOwner(args.requestId);
    validateToday(args.today);
    goalInputSchema.parse(args.input);
    const old = await ctx.db
      .query("planDrafts")
      .withIndex("by_request", (q) =>
        q.eq("owner", args.owner).eq("requestId", args.requestId),
      )
      .unique();
    if (old) {
      if (
        old.kind !== args.kind ||
        old.taskId !== args.taskId ||
        JSON.stringify(goalInputSchema.parse(old.input)) !==
          JSON.stringify(goalInputSchema.parse(args.input))
      )
        throw new ConvexError("Use a new request for changed goal details.");
      if (old.status === "ready" || old.status === "approved")
        return { id: old._id, cached: true, attempt: old.attempts };
      if (old.status === "generating" && old.leaseExpiresAt > Date.now())
        throw new ConvexError(
          "Your plan is still being prepared. Please wait.",
        );
      if (old.attempts >= 4)
        throw new ConvexError("Please start a fresh planning request.");
      await ctx.db.patch(old._id, {
        status: "generating",
        error: undefined,
        leaseExpiresAt: Date.now() + 120000,
        attempts: old.attempts + 1,
      });
      return { id: old._id, cached: false, attempt: old.attempts + 1 };
    }
    const recent = await ctx.db
      .query("planDrafts")
      .withIndex("by_owner", (q) =>
        q.eq("owner", args.owner).gte("_creationTime", Date.now() - 3600000),
      )
      .take(12);
    if (recent.length >= 10)
      throw new ConvexError(
        "You've made several plans this hour. Take a little break and try again later.",
      );
    const id = await ctx.db.insert("planDrafts", {
      ...args,
      status: "generating",
      leaseExpiresAt: Date.now() + 120000,
      attempts: 1,
    });
    return { id, cached: false, attempt: 1 };
  },
});
export const finish = internalMutation({
  args: {
    id: v.id("planDrafts"),
    attempt: v.number(),
    plan: v.optional(plan),
    error: v.optional(v.string()),
  },
  handler: async (ctx, { id, attempt, plan, error }) => {
    const row = await ctx.db.get(id);
    if (!row || row.status !== "generating" || row.attempts !== attempt) return;
    await ctx.db.patch(
      id,
      plan
        ? { plan, status: "ready" }
        : {
            status: "failed",
            error: error ?? "Couldn't prepare that plan. Try again.",
          },
    );
  },
});
export const draft = query({
  args: { owner: v.string(), id: v.id("planDrafts") },
  handler: async (ctx, { owner, id }) => owned(await ctx.db.get(id), owner),
});

export const drafts = query({
  args: { owner: v.string() },
  handler: async (ctx, { owner }) => {
    validateOwner(owner);
    return (
      await ctx.db
        .query("planDrafts")
        .withIndex("by_owner", (q) => q.eq("owner", owner))
        .order("desc")
        .take(20)
    ).filter((d) => d.status === "ready");
  },
});

export const approveGoal = mutation({
  args: { owner: v.string(), id: v.id("planDrafts"), plan },
  handler: async (ctx, { owner, id, plan: value }) => {
    const draft = owned(await ctx.db.get(id), owner);
    if (draft.kind !== "goal") throw new ConvexError("Choose a goal plan.");
    if (draft.status === "approved")
      return { goalId: draft.resultGoalId!, events: [] };
    if (draft.status !== "ready")
      throw new ConvexError("This plan isn't ready yet.");
    validateToday(draft.today);
    const input = validateBusiness(() => goalInputSchema.parse(draft.input)),
      approved = validateBusiness(() =>
        validatePlan(value, dailyBudget(input)),
      );
    const existingLoad = await workload(ctx, owner, draft.today);
    validateBusiness(() =>
      assertSchedule(approved, input, draft.today, existingLoad),
    );
    const goalId = await ctx.db.insert("goals", {
      owner,
      ...input,
      archived: false,
      completedTasks: 0,
      totalTasks: approved.milestones.flatMap((m) => m.tasks).length,
      encouragement: approved.encouragement,
      notes: approved.notes,
      suggestedDeadline: approved.suggestedDeadline,
    });
    const ids = new Map<string, Id<"tasks">>();
    for (const [order, m] of approved.milestones.entries()) {
      const milestoneId = await ctx.db.insert("milestones", {
        owner,
        goalId,
        title: m.title,
        description: m.description,
        suggestedDate: m.tasks
          .map((t) => t.suggestedDate)
          .sort()
          .at(-1)!,
        order,
        completedTasks: 0,
        totalTasks: m.tasks.length,
      });
      for (const t of m.tasks) {
        const id = await ctx.db.insert("tasks", {
          owner,
          goalId,
          milestoneId,
          title: t.title,
          completed: false,
          estimatedMinutes: t.estimatedMinutes,
          difficulty: t.difficulty,
          suggestedDate: t.suggestedDate,
          rewardBudget: XP[t.difficulty],
          revision: 0,
        });
        ids.set(t.key, id);
      }
    }
    for (const t of approved.milestones.flatMap((m) => m.tasks))
      await ctx.db.patch(ids.get(t.key)!, {
        dependencies: t.dependencies.map((d) => ids.get(d)!),
      });
    await ctx.db.patch(id, { status: "approved", resultGoalId: goalId });
    return {
      goalId,
      events: await reward(
        ctx,
        owner,
        `created:${goalId}`,
        "GOAL_CREATED",
        goalId,
        0,
        approved.encouragement,
      ),
    };
  },
});

export const approveTinySteps = mutation({
  args: { owner: v.string(), id: v.id("planDrafts"), plan },
  handler: async (ctx, { owner, id, plan: value }) => {
    const draft = owned(await ctx.db.get(id), owner);
    if (draft.kind !== "tiny" || !draft.taskId)
      throw new ConvexError("Choose a Tiny Steps plan.");
    if (draft.status === "approved")
      return { taskIds: draft.resultTaskIds!, events: [] };
    if (draft.status !== "ready")
      throw new ConvexError("This plan isn't ready yet.");
    validateToday(draft.today);
    const task = liveTask(owned(await ctx.db.get(draft.taskId), owner));
    if (task.completed || (task.revision ?? 0) !== (draft.taskRevision ?? 0))
      throw new ConvexError(
        "The original task changed. Generate fresh steps to keep your work safe.",
      );
    if (task.goalId && owned(await ctx.db.get(task.goalId), owner).archived)
      throw new ConvexError("Restore this goal first.");
    const input = validateBusiness(() => goalInputSchema.parse(draft.input)),
      approved = validateBusiness(() =>
        validatePlan(value, dailyBudget(input), true),
      );
    const existingLoad = await workload(ctx, owner, draft.today, task._id);
    validateBusiness(() =>
      assertSchedule(approved, input, draft.today, existingLoad),
    );
    const steps = approved.milestones[0].tasks;
    const prior = await ctx.db
      .query("rewardEvents")
      .withIndex("by_event", (q) =>
        q.eq("owner", owner).eq("eventKey", `task:${task._id}`),
      )
      .unique();
    const budgets = splitBudget(
        prior ? 0 : (task.rewardBudget ?? XP[task.difficulty ?? "easy"]),
        steps.length,
      ),
      ids = new Map<string, Id<"tasks">>();
    for (const [i, t] of steps.entries()) {
      const id = await ctx.db.insert("tasks", {
        owner,
        title: t.title,
        completed: false,
        ...(task.goalId ? { goalId: task.goalId } : {}),
        ...(task.milestoneId ? { milestoneId: task.milestoneId } : {}),
        parentTaskId: task._id,
        estimatedMinutes: t.estimatedMinutes,
        difficulty: t.difficulty,
        suggestedDate: t.suggestedDate,
        rewardBudget: budgets[i],
        revision: 0,
      });
      ids.set(t.key, id);
    }
    for (const t of steps)
      await ctx.db.patch(ids.get(t.key)!, {
        dependencies: [
          ...(task.dependencies ?? []),
          ...t.dependencies.map((d) => ids.get(d)!),
        ],
      });
    await ctx.db.patch(task._id, {
      superseded: true,
      revision: (task.revision ?? 0) + 1,
    });
    await ctx.db.patch(id, {
      status: "approved",
      resultTaskIds: [...ids.values()],
    });
    await recalculate(ctx, owner, task.goalId);
    return { taskIds: [...ids.values()], events: [] };
  },
});
