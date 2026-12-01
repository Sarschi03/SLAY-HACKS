import { mutation, query } from "./_generated/server";
import { ConvexError, v } from "convex/values";
import { validateOwner, validateToday, validateBusiness } from "./access";
import { dateSchema } from "../src/lib/planning";

export const year = query({
  args: { owner: v.string(), year: v.number() },
  handler: async (ctx, { owner, year }) => {
    validateOwner(owner);
    if (
      !Number.isInteger(year) ||
      year < 1900 ||
      year > new Date().getUTCFullYear() + 1
    )
      throw new ConvexError("Choose a valid calendar year.");
    const rows = await ctx.db
      .query("checkIns")
      .withIndex("by_day", (q) =>
        q
          .eq("owner", owner)
          .gte("day", `${year}-01-01`)
          .lt("day", `${year + 1}-01-01`),
      )
      .collect();
    return rows
      .filter((row) => row.mood !== undefined)
      .map((row) => ({ day: row.day, mood: row.mood! }));
  },
});

export const save = mutation({
  args: {
    owner: v.string(),
    day: v.string(),
    today: v.string(),
    mood: v.number(),
  },
  handler: async (ctx, { owner, day, today, mood }) => {
    validateOwner(owner);
    validateToday(today);
    validateBusiness(() => dateSchema.parse(day));
    if (day > today || day < "1900-01-01")
      throw new ConvexError(
        "Log today or a past day, rather than a future day.",
      );
    if (!Number.isInteger(mood) || mood < 1 || mood > 5)
      throw new ConvexError("Choose how you feel from 1 to 5.");
    const existing = await ctx.db
      .query("checkIns")
      .withIndex("by_day", (q) => q.eq("owner", owner).eq("day", day))
      .unique();
    // Mood is separate from energy and motivation. Never overwrite those values,
    // break timing, or earned pet rewards when a mood is recorded or changed.
    if (existing) await ctx.db.patch(existing._id, { mood });
    else
      await ctx.db.insert("checkIns", {
        owner,
        day,
        mood,
        energy: 3,
        motivation: 3,
      });
  },
});
