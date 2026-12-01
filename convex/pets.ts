import { mutation, query } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { validateOwner, validateToday } from "./access";
import { reward } from "./rewards";
export const stats = query({
  args: { owner: v.string(), day: v.string() },
  handler: async (ctx, { owner, day }) => {
    validateOwner(owner);
    validateToday(day);
    const pet = await ctx.db
      .query("pets")
      .withIndex("by_owner", (q) => q.eq("owner", owner))
      .unique();
    const checkIn = await ctx.db
      .query("checkIns")
      .withIndex("by_day", (q) => q.eq("owner", owner).eq("day", day))
      .unique();
    const history = await ctx.db
      .query("rewardEvents")
      .withIndex("by_owner", (q) => q.eq("owner", owner))
      .order("desc")
      .take(12);
    const rested = !!(await ctx.db
      .query("rewardEvents")
      .withIndex("by_event", (q) =>
        q.eq("owner", owner).eq("eventKey", `break:${day}`),
      )
      .unique());
    return {
      pet: pet ?? {
        xp: 0,
        happiness: 50,
        food: 50,
        accessories: [] as string[],
      },
      checkIn,
      history,
      rested,
    };
  },
});
export const checkIn = mutation({
  args: {
    owner: v.string(),
    day: v.string(),
    energy: v.number(),
    motivation: v.number(),
  },
  handler: async (ctx, args) => {
    validateOwner(args.owner);
    validateToday(args.day);
    if (
      ![args.energy, args.motivation].every(
        (n) => Number.isInteger(n) && n >= 1 && n <= 5,
      )
    )
      throw new ConvexError("Choose a level between 1 and 5.");
    const existing = await ctx.db
      .query("checkIns")
      .withIndex("by_day", (q) => q.eq("owner", args.owner).eq("day", args.day))
      .unique();
    if (existing)
      await ctx.db.patch(existing._id, {
        energy: args.energy,
        motivation: args.motivation,
      });
    else await ctx.db.insert("checkIns", args);
    return Math.min(args.energy, args.motivation) <= 2
      ? await reward(
          ctx,
          args.owner,
          `comfort:${args.day}`,
          "LOW_MOTIVATION",
          args.day,
          0,
          "It's okay to have a small day. Miso's here. We can make one task smaller together.",
        )
      : [];
  },
});
export const startBreak = mutation({
  args: { owner: v.string(), day: v.string() },
  handler: async (ctx, { owner, day }) => {
    validateOwner(owner);
    validateToday(day);
    let row = await ctx.db
      .query("checkIns")
      .withIndex("by_day", (q) => q.eq("owner", owner).eq("day", day))
      .unique();
    if (!row) {
      const id = await ctx.db.insert("checkIns", {
        owner,
        day,
        energy: 3,
        motivation: 3,
      });
      row = (await ctx.db.get(id))!;
    }
    if (row.breakEndsAt) return row.breakEndsAt;
    const end = Date.now() + 2 * 60 * 1000;
    await ctx.db.patch(row._id, { breakEndsAt: end });
    return end;
  },
});
export const completeBreak = mutation({
  args: { owner: v.string(), day: v.string() },
  handler: async (ctx, { owner, day }) => {
    validateOwner(owner);
    validateToday(day);
    const row = await ctx.db
      .query("checkIns")
      .withIndex("by_day", (q) => q.eq("owner", owner).eq("day", day))
      .unique();
    if (!row?.breakEndsAt || Date.now() < row.breakEndsAt)
      throw new ConvexError("Take your two minutes. Miso will wait with you.");
    return await reward(
      ctx,
      owner,
      `break:${day}`,
      "BREAK_COMPLETED",
      day,
      0,
      "A little rest counts. Thank you for taking care of yourself.",
    );
  },
});
