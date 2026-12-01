import type { PetAction } from "./pet";
export type ReactionEvent = {
  id: string;
  type:
    | "GOAL_CREATED"
    | "TASK_COMPLETED"
    | "MILESTONE_COMPLETED"
    | "GOAL_COMPLETED"
    | "LOW_MOTIVATION"
    | "BREAK_COMPLETED";
  xp: number;
  message: string;
};
export const REACTIONS: Record<
  ReactionEvent["type"],
  { action: PetAction; duration: number; priority: number }
> = {
  GOAL_CREATED: { action: "play", duration: 4000, priority: 2 },
  TASK_COMPLETED: { action: "celebrate", duration: 4000, priority: 1 },
  MILESTONE_COMPLETED: { action: "milestone", duration: 5500, priority: 3 },
  GOAL_COMPLETED: { action: "goal", duration: 7000, priority: 4 },
  LOW_MOTIVATION: { action: "comfort", duration: 6000, priority: 2 },
  BREAK_COMPLETED: { action: "sleep", duration: 5000, priority: 2 },
};
