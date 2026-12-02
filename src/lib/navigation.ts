export const WORKSPACE_PAGES = [
  { id: "tasks", href: "/", label: "To-dos" },
  { id: "goals", href: "/goals", label: "Goals" },
  { id: "mood", href: "/mood", label: "Mood" },
  { id: "check-in", href: "/check-in", label: "Check-in" },
  { id: "pet", href: "/pet", label: "Pet" },
] as const;
export type WorkspacePage = (typeof WORKSPACE_PAGES)[number]["id"];
