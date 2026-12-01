import { z } from "zod";
export const difficultySchema = z.enum(["easy", "medium", "hard"]);
export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => {
    const d = new Date(v + "T00:00:00Z");
    return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v;
  }, "Use a valid calendar date.");
export const goalInputSchema = z
  .object({
    title: z.string().trim().min(1).max(120),
    description: z.string().trim().max(2000),
    deadline: dateSchema.nullable(),
    startingPoint: z.string().trim().max(1000),
    availableMinutes: z.number().int().min(5).max(480),
    motivation: z.number().int().min(1).max(5),
    energy: z.number().int().min(1).max(5),
    priority: z.enum(["low", "medium", "high"]),
  })
  .strict();
const key = z.string().regex(/^[a-zA-Z0-9_-]{1,48}$/);
export const planTaskSchema = z
  .object({
    key,
    title: z.string().trim().min(1).max(200),
    estimatedMinutes: z.number().int().min(1).max(60),
    difficulty: difficultySchema,
    suggestedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    dependencies: z.array(key).max(12),
  })
  .strict();
export const planSchema = z
  .object({
    encouragement: z.string().trim().min(1).max(600),
    notes: z.string().max(1600),
    suggestedDeadline: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .nullable(),
    milestones: z
      .array(
        z
          .object({
            key,
            title: z.string().trim().min(1).max(120),
            description: z.string().max(600),
            suggestedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
            tasks: z.array(planTaskSchema).min(1).max(12),
          })
          .strict(),
      )
      .min(1)
      .max(8),
  })
  .strict();
export type GoalInput = z.infer<typeof goalInputSchema>;
export type GoalPlan = z.infer<typeof planSchema>;
export type Difficulty = z.infer<typeof difficultySchema>;
export const XP = { easy: 10, medium: 20, hard: 30 } as const;
export function localDay() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
export function addDay(day: string) {
  const d = new Date(day + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
export function dailyBudget(input: GoalInput) {
  return Math.max(
    5,
    Math.floor(
      input.availableMinutes *
        (Math.min(input.energy, input.motivation) <= 2 ? 0.6 : 1),
    ),
  );
}
export function validatePlan(
  value: unknown,
  budget: number,
  tiny = false,
): GoalPlan {
  const p = planSchema.parse(value),
    tasks = p.milestones.flatMap((m) => m.tasks);
  if (tasks.length > (tiny ? 8 : 60) || (tiny && p.milestones.length !== 1))
    throw new Error(
      tiny ? "Choose 1–8 tiny steps." : "Keep the plan to 60 tasks or fewer.",
    );
  const keys = new Map(tasks.map((t) => [t.key, t]));
  if (
    keys.size !== tasks.length ||
    new Set(p.milestones.map((m) => m.key)).size !== p.milestones.length
  )
    throw new Error("Plan identifiers must be unique.");
  const visited = new Set<string>(),
    active = new Set<string>();
  function visit(id: string) {
    if (active.has(id)) throw new Error("Task dependencies contain a cycle.");
    if (visited.has(id)) return;
    const t = keys.get(id);
    if (!t)
      throw new Error(
        "A dependency refers to a removed task. Update its dependencies first.",
      );
    active.add(id);
    t.dependencies.forEach(visit);
    active.delete(id);
    visited.add(id);
  }
  tasks.forEach((t) => {
    dateSchema.parse(t.suggestedDate);
    if (t.estimatedMinutes > Math.min(budget, tiny ? 15 : 60))
      throw new Error(
        `“${t.title}” is too long for the available session. Split it into smaller tasks.`,
      );
    visit(t.key);
  });
  p.milestones.forEach((m) => dateSchema.parse(m.suggestedDate));
  if (p.suggestedDeadline) dateSchema.parse(p.suggestedDeadline);
  return p;
}
// Scheduling happens before preview. Approval never silently moves edited tasks.
export function schedulePlan(
  value: unknown,
  input: GoalInput,
  today: string,
  existing: Record<string, number> = {},
  tiny = false,
) {
  const budget = dailyBudget(input),
    p = validatePlan(value, budget, tiny),
    load = { ...existing },
    tasks = new Map(
      p.milestones.flatMap((m) => m.tasks).map((t) => [t.key, t]),
    ),
    done = new Set<string>();
  function schedule(key: string) {
    if (done.has(key)) return;
    const t = tasks.get(key)!;
    t.dependencies.forEach(schedule);
    let day = [
      today,
      t.suggestedDate,
      ...t.dependencies.map((d) => tasks.get(d)!.suggestedDate),
    ]
      .sort()
      .at(-1)!;
    let guard = 0;
    while ((load[day] || 0) + t.estimatedMinutes > budget) {
      day = addDay(day);
      if (++guard > 1825)
        throw new Error("This plan needs a shorter scope or more time.");
    }
    t.suggestedDate = day;
    load[day] = (load[day] || 0) + t.estimatedMinutes;
    done.add(key);
  }
  tasks.forEach((t) => schedule(t.key));
  p.milestones.forEach((m) => {
    m.suggestedDate = m.tasks
      .map((t) => t.suggestedDate)
      .sort()
      .at(-1)!;
  });
  const end = p.milestones
    .map((m) => m.suggestedDate)
    .sort()
    .at(-1)!;
  if (input.deadline && end > input.deadline) {
    p.suggestedDeadline = end;
    p.notes =
      `At your current pace, ${end} is more realistic than ${input.deadline}. Extend the deadline or reduce the scope. ${p.notes}`.slice(
        0,
        1600,
      );
  }
  return p;
}
export function assertSchedule(
  p: GoalPlan,
  input: GoalInput,
  today: string,
  existing: Record<string, number> = {},
) {
  const load = { ...existing },
    tasks = new Map(
      p.milestones.flatMap((m) => m.tasks).map((t) => [t.key, t]),
    );
  const last = new Date(today + "T00:00:00Z");
  last.setUTCFullYear(last.getUTCFullYear() + 5);
  for (const t of tasks.values()) {
    if (
      t.suggestedDate < today ||
      t.suggestedDate > last.toISOString().slice(0, 10)
    )
      throw new Error(
        "Choose task dates from today through the next five years.",
      );
    for (const id of t.dependencies)
      if (tasks.get(id)!.suggestedDate > t.suggestedDate)
        throw new Error(
          "Schedule dependencies before the tasks that need them.",
        );
    load[t.suggestedDate] = (load[t.suggestedDate] || 0) + t.estimatedMinutes;
    if (load[t.suggestedDate] > dailyBudget(input))
      throw new Error(
        `The workload on ${t.suggestedDate} exceeds your daily time. Move a task to another day.`,
      );
  }
}
export function splitBudget(budget: number, count: number) {
  return Array.from(
    { length: count },
    (_, i) => Math.floor(budget / count) + (i < budget % count ? 1 : 0),
  );
}
