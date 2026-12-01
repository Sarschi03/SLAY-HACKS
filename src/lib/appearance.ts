export const COLOURS = [
  { id: "peach", name: "Peach pink", value: "#f3c6bd", edge: "#fff3ec" },
  { id: "lilac", name: "Lilac", value: "#d8cbed", edge: "#f6f0ff" },
  { id: "blue", name: "Powder blue", value: "#c4deed", edge: "#eff8ff" },
  { id: "green", name: "Pistachio", value: "#d5dfbf", edge: "#f5f8ec" },
  { id: "cream", name: "Butter yellow", value: "#f1dfaa", edge: "#fff9e9" },
] as const;

export const BACKGROUNDS = [
  { id: "pixels", name: "Pixel edge" },
  { id: "background-2", name: "Background 2", pending: true },
  { id: "background-3", name: "Background 3", pending: true },
  { id: "background-4", name: "Background 4", pending: true },
  { id: "background-5", name: "Background 5", pending: true },
] as const;

export const PETS = [
  { id: "apple", name: "Cherry apple", colour: "#d9323e", icon: "apple" },
  { id: "classic", name: "Pearl egg", colour: "#f1ddd2", icon: "egg" },
  { id: "heart", name: "Rose heart", colour: "#d981a4", icon: "heart" },
  { id: "star", name: "Butter star", colour: "#e4bb68", icon: "star" },
  { id: "cat", name: "Lilac kitty", colour: "#b3a5cf", icon: "cat" },
] as const;

export type PetVariant = (typeof PETS)[number]["id"];
export type Appearance = {
  colour: (typeof COLOURS)[number]["id"];
  background: string;
  pet: PetVariant;
};
export const DEFAULT_APPEARANCE: Appearance = {
  colour: "peach",
  background: "pixels",
  pet: "apple",
};

export function readAppearance(raw: string | null): Appearance {
  try {
    const saved = JSON.parse(raw || "null");
    return {
      colour: COLOURS.some((c) => c.id === saved?.colour)
        ? saved.colour
        : "peach",
      background: "pixels",
      pet: PETS.some((p) => p.id === saved?.pet) ? saved.pet : "apple",
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}
