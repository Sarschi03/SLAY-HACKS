export const COLOURS = [
  { id: "peach", name: "Peach pink", value: "#f3c6bd", edge: "#fff3ec" },
  { id: "lilac", name: "Lilac", value: "#d8cbed", edge: "#f6f0ff" },
  { id: "blue", name: "Powder blue", value: "#c4deed", edge: "#eff8ff" },
  { id: "green", name: "Pistachio", value: "#d5dfbf", edge: "#f5f8ec" },
  { id: "cream", name: "Butter yellow", value: "#f1dfaa", edge: "#fff9e9" },
] as const;

export const BACKGROUNDS = [
  { id: "pixels", name: "Pixel edge" },
  { id: "clouds", name: "Clouds" },
  { id: "meadow", name: "Meadow" },
  { id: "ocean", name: "Ocean" },
  { id: "stars", name: "Starlight" },
] as const;

export const SHELL_COLOURS = [
  { id: "original", name: "Original", value: null },
  { id: "red", name: "Cherry red", value: "#c73845" },
  { id: "rose", name: "Dusty rose", value: "#d18b9d" },
  { id: "butter", name: "Butter", value: "#d8b775" },
  { id: "sage", name: "Sage", value: "#8b9b74" },
  { id: "sky", name: "Sky", value: "#86a5bd" },
  { id: "lavender", name: "Lavender", value: "#aa99c3" },
  { id: "pearl", name: "Pearl", value: "#e7d5c9" },
] as const;

export const PETS = [
  { id: "apple", name: "Cherry apple", colour: "#d9323e", icon: "apple" },
  { id: "classic", name: "Pearl egg", colour: "#f1ddd2", icon: "egg" },
  { id: "heart", name: "Rose heart", colour: "#d981a4", icon: "heart" },
  { id: "star", name: "Butter star", colour: "#e4bb68", icon: "star" },
  { id: "cat", name: "Lilac kitty", colour: "#b3a5cf", icon: "cat" },
] as const;

export type PetVariant = (typeof PETS)[number]["id"];
export type BackgroundKind = (typeof BACKGROUNDS)[number]["id"];
export type ShellColour = (typeof SHELL_COLOURS)[number]["id"];
export type Appearance = {
  character: "cat" | "bunny" | "face";
  colour: (typeof COLOURS)[number]["id"];
  background: BackgroundKind;
  pet: PetVariant;
  shellColours: Record<PetVariant, ShellColour>;
};
export const DEFAULT_APPEARANCE: Appearance = {
  character: "cat",
  colour: "peach",
  background: "pixels",
  pet: "apple",
  shellColours: {
    apple: "original",
    classic: "original",
    heart: "original",
    star: "original",
    cat: "original",
  },
};

export function readAppearance(raw: string | null): Appearance {
  try {
    const saved = JSON.parse(raw || "null");
    return {
      character: ["cat", "bunny", "face"].includes(saved?.character)
        ? saved.character
        : "cat",
      colour: COLOURS.some((c) => c.id === saved?.colour)
        ? saved.colour
        : "peach",
      background: BACKGROUNDS.some((b) => b.id === saved?.background)
        ? saved.background
        : "pixels",
      pet: PETS.some((p) => p.id === saved?.pet) ? saved.pet : "apple",
      shellColours: Object.fromEntries(
        PETS.map((p) => [
          p.id,
          SHELL_COLOURS.some((c) => c.id === saved?.shellColours?.[p.id])
            ? saved.shellColours[p.id]
            : "original",
        ]),
      ) as Record<PetVariant, ShellColour>,
    };
  } catch {
    return DEFAULT_APPEARANCE;
  }
}

export function getShellColour(appearance: Appearance) {
  const original = PETS.find((p) => p.id === appearance.pet)!.colour;
  return (
    SHELL_COLOURS.find((c) => c.id === appearance.shellColours[appearance.pet])
      ?.value ?? original
  );
}
