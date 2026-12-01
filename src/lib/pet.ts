export type PetAction =
  | "idle"
  | "feed"
  | "play"
  | "sleep"
  | "celebrate"
  | "comfort"
  | "milestone"
  | "goal";

// Original 16 × 16 sprite, drawn a pixel at a time onto the LCD texture.
export const CAT = [
  "................",
  "..##......##....",
  "..###....###....",
  "..##########....",
  ".############...",
  ".##..####..##...",
  ".##..####..##...",
  ".############...",
  "..###.##.###....",
  "...########.....",
  "...########..##.",
  "..##########.##.",
  "..##########.##.",
  "...###########..",
  "...###..###.....",
  "................",
];

export function springStep(
  angle: number,
  velocity: number,
  target: number,
  dt: number,
) {
  const step = Math.min(Math.max(dt, 0), 1 / 30);
  const nextVelocity =
    velocity + ((target - angle) * 28 - velocity * 5.5) * step;
  return { angle: angle + nextVelocity * step, velocity: nextVelocity };
}

export function taskTitle(value: string) {
  const title = value.trim();
  if (!title || title.length > 200)
    throw new Error("Use between 1 and 200 characters.");
  return title;
}
