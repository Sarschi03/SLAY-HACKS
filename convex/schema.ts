import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { difficulty, eventType, goalInput, plan } from "./validators";

export default defineSchema({
  tasks: defineTable({
    owner: v.string(),
    title: v.string(),
    completed: v.boolean(),
    goalId: v.optional(v.id("goals")),
    milestoneId: v.optional(v.id("milestones")),
    parentTaskId: v.optional(v.id("tasks")),
    estimatedMinutes: v.optional(v.number()),
    difficulty: v.optional(difficulty),
    suggestedDate: v.optional(v.string()),
    dependencies: v.optional(v.array(v.id("tasks"))),
    rewardBudget: v.optional(v.number()),
    superseded: v.optional(v.boolean()),
    deleted: v.optional(v.boolean()),
    revision: v.optional(v.number()),
  })
    .index("by_owner", ["owner"])
    .index("by_goal", ["goalId"])
    .index("by_milestone", ["milestoneId"])
    .index("by_parent", ["parentTaskId"]),
  goals: defineTable({
    owner: v.string(),
    ...goalInput.fields,
    creationRequestId: v.optional(v.string()),
    archived: v.boolean(),
    completedTasks: v.number(),
    totalTasks: v.number(),
    achievedAt: v.optional(v.number()),
    encouragement: v.string(),
    notes: v.string(),
    suggestedDeadline: v.union(v.string(), v.null()),
  })
    .index("by_owner", ["owner"])
    .index("by_request", ["owner", "creationRequestId"]),
  milestones: defineTable({
    owner: v.string(),
    goalId: v.id("goals"),
    title: v.string(),
    description: v.string(),
    suggestedDate: v.string(),
    order: v.number(),
    completedTasks: v.number(),
    totalTasks: v.number(),
    achievedAt: v.optional(v.number()),
  })
    .index("by_goal", ["goalId"])
    .index("by_owner", ["owner"]),
  pets: defineTable({
    owner: v.string(),
    name: v.optional(v.string()),
    onboarded: v.optional(v.boolean()),
    lastTaskCompletedAt: v.optional(v.number()),
    xp: v.number(),
    happiness: v.number(),
    food: v.number(),
    accessories: v.array(v.string()),
  }).index("by_owner", ["owner"]),
  rewardEvents: defineTable({
    owner: v.string(),
    eventKey: v.string(),
    type: eventType,
    source: v.string(),
    xp: v.number(),
    message: v.string(),
  })
    .index("by_owner", ["owner"])
    .index("by_event", ["owner", "eventKey"]),
  checkIns: defineTable({
    owner: v.string(),
    day: v.string(),
    mood: v.optional(v.number()),
    energy: v.number(),
    motivation: v.number(),
    breakEndsAt: v.optional(v.number()),
  }).index("by_day", ["owner", "day"]),
  planDrafts: defineTable({
    owner: v.string(),
    requestId: v.string(),
    kind: v.union(v.literal("goal"), v.literal("tiny")),
    input: goalInput,
    today: v.string(),
    taskId: v.optional(v.id("tasks")),
    taskRevision: v.optional(v.number()),
    status: v.union(
      v.literal("generating"),
      v.literal("ready"),
      v.literal("approved"),
      v.literal("failed"),
    ),
    plan: v.optional(plan),
    error: v.optional(v.string()),
    leaseExpiresAt: v.number(),
    attempts: v.number(),
    resultGoalId: v.optional(v.id("goals")),
    resultTaskIds: v.optional(v.array(v.id("tasks"))),
  })
    .index("by_request", ["owner", "requestId"])
    .index("by_owner", ["owner"]),
});
