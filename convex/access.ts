import { ConvexError } from "convex/values";
import { z } from "zod";
import { dateSchema } from "../src/lib/planning";
import type { Doc } from "./_generated/dataModel";
export function validateBusiness<T>(work: () => T): T {
  try {
    return work();
  } catch (error) {
    throw new ConvexError(
      error instanceof z.ZodError
        ? (error.issues[0]?.message ?? "Check the plan details.")
        : error instanceof Error
          ? error.message
          : "Check the plan details.",
    );
  }
}
// Preserve existing browser-capability identity; this repository has no login provider.
export function validateOwner(owner: string) {
  if (!/^[a-f0-9-]{36}$/.test(owner))
    throw new ConvexError("Invalid workspace.");
}
export function owned<T extends { owner: string }>(
  record: T | null,
  owner: string,
): T {
  validateOwner(owner);
  if (!record || record.owner !== owner)
    throw new ConvexError("Record not found.");
  return record;
}
export function validateToday(day: string) {
  dateSchema.parse(day);
  if (
    Math.abs(Date.parse(day + "T12:00:00Z") - Date.now()) >
    36 * 60 * 60 * 1000
  )
    throw new ConvexError("Refresh the page to use today's date.");
}
export function liveTask(task: Doc<"tasks">) {
  if (task.deleted || task.superseded)
    throw new ConvexError("This task has changed. Refresh your list.");
  return task;
}
