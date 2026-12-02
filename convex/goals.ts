import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { owned, validateOwner, validateBusiness } from "./access";
import { goalInput } from "./validators";
import { goalInputSchema } from "../src/lib/planning";
import { reward } from "./rewards";
export const create = mutation({
  args: { owner: v.string(), requestId: v.string(), input: goalInput },
  handler: async (ctx, { owner, requestId, input }) => {
    validateOwner(owner);
    validateOwner(requestId);
    const old = await ctx.db
      .query("goals")
      .withIndex("by_request", (q) =>
        q.eq("owner", owner).eq("creationRequestId", requestId),
      )
      .unique();
    if (old) return { goalId: old._id, events: [] };
    const parsed = validateBusiness(() => goalInputSchema.parse(input));
    const id = await ctx.db.insert("goals", {
      owner,
      ...parsed,
      creationRequestId: requestId,
      archived: false,
      completedTasks: 0,
      totalTasks: 0,
      encouragement: "One little step is enough to begin.",
      notes: "",
      suggestedDeadline: null,
    });
    return {
      goalId: id,
      events: await reward(
        ctx,
        owner,
        `created:${id}`,
        "GOAL_CREATED",
        id,
        0,
        (name) =>
          `A new goal: ${parsed.title}. ${name}'s ready to take the first step with you.`,
      ),
    };
  },
});
export const list = query({
  args: { owner: v.string() },
  handler: async (ctx, { owner }) => {
    validateOwner(owner);
    const goals = await ctx.db
      .query("goals")
      .withIndex("by_owner", (q) => q.eq("owner", owner))
      .order("desc")
      .collect();
    return await Promise.all(
      goals.map(async (goal) => ({
        ...goal,
        milestones: (
          await ctx.db
            .query("milestones")
            .withIndex("by_goal", (q) => q.eq("goalId", goal._id))
            .collect()
        ).sort((a, b) => a.order - b.order),
      })),
    );
  },
});
export const edit = mutation({
  args: { owner: v.string(), id: v.id("goals"), input: goalInput },
  handler: async (ctx, { owner, id, input }) => {
    owned(await ctx.db.get(id), owner);
    await ctx.db.patch(
      id,
      validateBusiness(() => goalInputSchema.parse(input)),
    );
  },
});
export const archive = mutation({
  args: { owner: v.string(), id: v.id("goals"), archived: v.boolean() },
  handler: async (ctx, { owner, id, archived }) => {
    owned(await ctx.db.get(id), owner);
    await ctx.db.patch(id, { archived });
  },
});
