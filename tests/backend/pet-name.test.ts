/// <reference types="vite/client" />
import { convexTest } from "convex-test";
import { expect, it } from "vitest";
import { api } from "../../convex/_generated/api";
import schema from "../../convex/schema";

const modules = import.meta.glob("../../convex/**/*.{ts,js}");
const owner = "11111111-1111-4111-8111-111111111111";
const other = "22222222-2222-4222-8222-222222222222";

it("defaults new and legacy pets to Miso and preserves progress when renamed", async () => {
  const t = convexTest(schema, modules);
  expect(await t.query(api.pets.profile, { owner })).toMatchObject({
    name: "Miso",
    onboarded: false,
  });
  const id = await t.run((ctx) =>
    ctx.db.insert("pets", {
      owner,
      xp: 120,
      happiness: 70,
      food: 65,
      accessories: ["little-star"],
    }),
  );
  expect(await t.query(api.pets.profile, { owner })).toMatchObject({
    name: "Miso",
  });
  await t.mutation(api.pets.rename, { owner, name: "  Luna   Moon " });
  expect(await t.query(api.pets.profile, { owner })).toMatchObject({
    name: "Luna Moon",
  });
  const pet = await t.run((ctx) => ctx.db.get(id));
  expect(pet).toMatchObject({
    xp: 120,
    happiness: 70,
    food: 65,
    accessories: ["little-star"],
  });
  await t.mutation(api.pets.completeOnboarding, { owner, name: "Luna Moon" });
  expect(await t.query(api.pets.profile, { owner })).toMatchObject({
    name: "Luna Moon",
    onboarded: true,
  });
  expect(await t.run((ctx) => ctx.db.get(id))).toMatchObject({
    xp: 120,
    food: 65,
  });
  expect(
    await t.run((ctx) => ctx.db.query("rewardEvents").collect()),
  ).toHaveLength(0);
  await expect(
    t.mutation(api.pets.rename, { owner, name: "x".repeat(25) }),
  ).rejects.toThrow();
  expect(await t.query(api.pets.profile, { owner })).toMatchObject({
    name: "Luna Moon",
  });
  await t.mutation(api.pets.rename, { owner, name: " " });
  expect(await t.query(api.pets.profile, { owner })).toMatchObject({
    name: "Miso",
  });
});

it("isolates names by workspace and uses the name in deduplicated rewards", async () => {
  const t = convexTest(schema, modules);
  await t.mutation(api.pets.rename, { owner, name: "Luna" });
  expect(await t.query(api.pets.profile, { owner: other })).toMatchObject({
    name: "Miso",
  });
  await expect(
    t.mutation(api.pets.rename, { owner: "invalid", name: "Luna" }),
  ).rejects.toThrow();
  const id = await t.mutation(api.tasks.add, { owner, title: "Miso research" });
  const events = await t.mutation(api.tasks.setCompleted, {
    owner,
    id,
    completed: true,
  });
  expect(events[0].message).toContain("Miso research");
  expect(events[0].message).toContain("Luna is cheering");
  expect(
    (await t.query(api.pets.profile, { owner })).lastTaskCompletedAt,
  ).toBeTypeOf("number");
  await t.mutation(api.tasks.setCompleted, { owner, id, completed: false });
  expect(
    await t.mutation(api.tasks.setCompleted, { owner, id, completed: true }),
  ).toEqual([]);
  expect(await t.run((ctx) => ctx.db.query("pets").first())).toMatchObject({
    name: "Luna",
    xp: 10,
  });
});
