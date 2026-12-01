/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import schema from "../../convex/schema";
import { api } from "../../convex/_generated/api";
const modules = import.meta.glob("../../convex/**/*.{ts,js}");
const owner = "33333333-3333-4333-8333-333333333333",
  other = "44444444-4444-4444-8444-444444444444",
  today = "2026-12-17";
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-17T12:00:00Z"));
});
afterEach(() => vi.useRealTimers());

it("a new workspace starts at the actual day 17 rather than the first day", async () => {
  const t = convexTest(schema, modules);
  await t.mutation(api.moods.save, { owner, day: today, today, mood: 4 });
  expect(await t.query(api.moods.year, { owner, year: 2026 })).toEqual([
    { day: today, mood: 4 },
  ]);
  expect(await t.run((ctx) => ctx.db.query("checkIns").collect())).toHaveLength(
    1,
  );
});
it("editing a rating updates a single dated row and persists for a new query", async () => {
  const t = convexTest(schema, modules);
  await t.mutation(api.moods.save, { owner, day: today, today, mood: 2 });
  await t.mutation(api.moods.save, { owner, day: today, today, mood: 5 });
  expect(await t.query(api.moods.year, { owner, year: 2026 })).toEqual([
    { day: today, mood: 5 },
  ]);
  expect(await t.run((ctx) => ctx.db.query("checkIns").collect())).toHaveLength(
    1,
  );
});
it("does not infer moods from old energy check-ins or change their values, breaks, or rewards", async () => {
  const t = convexTest(schema, modules);
  await t.mutation(api.pets.checkIn, {
    owner,
    day: today,
    energy: 1,
    motivation: 2,
  });
  const breakEndsAt = await t.mutation(api.pets.startBreak, {
    owner,
    day: today,
  });
  expect(await t.query(api.moods.year, { owner, year: 2026 })).toEqual([]);
  const before = await t.query(api.pets.stats, { owner, day: today });
  await t.mutation(api.moods.save, { owner, day: today, today, mood: 5 });
  const after = await t.query(api.pets.stats, { owner, day: today });
  expect(after.checkIn).toMatchObject({
    mood: 5,
    energy: 1,
    motivation: 2,
    breakEndsAt,
  });
  expect(after.pet).toEqual(before.pet);
  expect(after.history).toEqual(before.history);
  await t.mutation(api.pets.checkIn, {
    owner,
    day: today,
    energy: 4,
    motivation: 3,
  });
  expect(
    (await t.query(api.pets.stats, { owner, day: today })).checkIn?.mood,
  ).toBe(5);
});
it("isolates workspaces and returns only the requested calendar year", async () => {
  const t = convexTest(schema, modules);
  await t.mutation(api.moods.save, {
    owner,
    day: "2025-12-31",
    today,
    mood: 1,
  });
  await t.mutation(api.moods.save, {
    owner,
    day: "2026-01-01",
    today,
    mood: 3,
  });
  await t.mutation(api.moods.save, {
    owner: other,
    day: today,
    today,
    mood: 5,
  });
  expect(await t.query(api.moods.year, { owner, year: 2026 })).toEqual([
    { day: "2026-01-01", mood: 3 },
  ]);
  expect(await t.query(api.moods.year, { owner, year: 2025 })).toEqual([
    { day: "2025-12-31", mood: 1 },
  ]);
  expect(await t.query(api.moods.year, { owner: other, year: 2026 })).toEqual([
    { day: today, mood: 5 },
  ]);
});
it("rejects future dates, invented calendar dates, invalid scores and spoofed today", async () => {
  const t = convexTest(schema, modules),
    args = { owner, day: today, today, mood: 3 };
  for (const mood of [0, 6, 2.5])
    await expect(
      t.mutation(api.moods.save, { ...args, mood }),
    ).rejects.toThrow();
  for (const day of ["2026-12-18", "2026-02-31", "17-12-2026"])
    await expect(
      t.mutation(api.moods.save, { ...args, day }),
    ).rejects.toThrow();
  await expect(
    t.mutation(api.moods.save, {
      ...args,
      day: "2027-01-01",
      today: "2027-01-02",
    }),
  ).rejects.toThrow();
  for (const year of [1800, 2026.5, 2100])
    await expect(t.query(api.moods.year, { owner, year })).rejects.toThrow();
  expect(await t.query(api.moods.year, { owner, year: 2026 })).toEqual([]);
});
