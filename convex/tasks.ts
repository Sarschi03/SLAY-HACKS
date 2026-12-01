import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { taskTitle } from "../src/lib/pet";

// A random browser capability isolates this prototype's data. Add account auth
// before introducing collaboration, private profile data, or cross-device sync.
function validateOwner(owner: string) {
  if (!/^[a-f0-9-]{36}$/.test(owner)) throw new Error("Invalid workspace.");
}

export const list = query({
  args: { owner: v.string() },
  handler: async (ctx, { owner }) => {
    validateOwner(owner);
    return await ctx.db
      .query("tasks")
      .withIndex("by_owner", (q) => q.eq("owner", owner))
      .order("desc")
      .collect();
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

export const toggle = mutation({
  args: { owner: v.string(), id: v.id("tasks") },
  handler: async (ctx, { owner, id }) => {
    validateOwner(owner);
    const task = await ctx.db.get(id);
    if (!task || task.owner !== owner) throw new Error("Task not found.");
    await ctx.db.patch(id, { completed: !task.completed });
  },
});

export const remove = mutation({
  args: { owner: v.string(), id: v.id("tasks") },
  handler: async (ctx, { owner, id }) => {
    validateOwner(owner);
    const task = await ctx.db.get(id);
    if (!task || task.owner !== owner) throw new Error("Task not found.");
    await ctx.db.delete(id);
  },
});
