import { v } from "convex/values";
export const difficulty = v.union(
  v.literal("easy"),
  v.literal("medium"),
  v.literal("hard"),
);
export const goalInput = v.object({
  title: v.string(),
  description: v.string(),
  deadline: v.union(v.string(), v.null()),
  startingPoint: v.string(),
  availableMinutes: v.number(),
  motivation: v.number(),
  energy: v.number(),
  priority: v.union(v.literal("low"), v.literal("medium"), v.literal("high")),
});
export const planTask = v.object({
  key: v.string(),
  title: v.string(),
  estimatedMinutes: v.number(),
  difficulty,
  suggestedDate: v.string(),
  dependencies: v.array(v.string()),
});
export const plan = v.object({
  encouragement: v.string(),
  notes: v.string(),
  suggestedDeadline: v.union(v.string(), v.null()),
  milestones: v.array(
    v.object({
      key: v.string(),
      title: v.string(),
      description: v.string(),
      suggestedDate: v.string(),
      tasks: v.array(planTask),
    }),
  ),
});
export const eventType = v.union(
  v.literal("GOAL_CREATED"),
  v.literal("TASK_COMPLETED"),
  v.literal("MILESTONE_COMPLETED"),
  v.literal("GOAL_COMPLETED"),
  v.literal("LOW_MOTIVATION"),
  v.literal("BREAK_COMPLETED"),
);
