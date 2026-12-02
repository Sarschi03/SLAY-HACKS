const DAY = 86_400_000;

/** A gentle expression only: never changes earned stats or rewards. */
export function hasWaitingTasks(
  tasks: {
    completed: boolean;
    suggestedDate?: string;
    _creationTime?: number;
  }[],
  now: number,
  lastTaskCompletedAt?: number,
) {
  if (lastTaskCompletedAt !== undefined && now - lastTaskCompletedAt < DAY)
    return false;
  const date = new Date(now);
  const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return tasks.some((task) => {
    if (task.completed) return false;
    if (task.suggestedDate)
      return today - Date.parse(`${task.suggestedDate}T00:00:00Z`) >= 2 * DAY;
    return (
      task._creationTime !== undefined && now - task._creationTime >= 3 * DAY
    );
  });
}
