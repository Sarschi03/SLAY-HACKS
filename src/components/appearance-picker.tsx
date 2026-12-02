"use client";

import { useEffect, useRef, useState } from "react";
import {
  Apple,
  Cat,
  Check,
  Egg,
  Heart,
  Image as ImageIcon,
  Star,
  X,
} from "lucide-react";
import {
  Appearance,
  BACKGROUNDS,
  COLOURS,
  PETS,
  SHELL_COLOURS,
  getShellColour,
} from "@/lib/appearance";
import { DEFAULT_PET_NAME } from "@/lib/pet";
import { usePetName } from "./pet-name-context";
import { errorMessage } from "./planner";
import { SCREEN_CHARACTERS } from "@/lib/screen-characters";

const icons = { apple: Apple, egg: Egg, heart: Heart, star: Star, cat: Cat };
const previews = {
  pixels: "M0 30h8v-6h8v8h8v-4h8v-8h8v12h8v16H0Z",
  clouds: "M4 20h4v-4h4v-4h12v4h4v4h4v8H4ZM28 8h4V4h8v4h4v8H28Z",
  meadow:
    "M0 36h8v-4h12v4h12v-8h8v4h8v16H0ZM14 8h4v4h4v4h4v4h-8v10h-4V20H6v-4h4v-4h4Z",
  ocean: "M0 24h8v-4h8v4h8v4h8v-4h8v-4h8v12H0ZM0 38h12v-4h12v4h12v-4h12v14H0Z",
  stars:
    "M10 8h4v4h4v4h-4v4h-4v-4H6v-4h4ZM34 26h4v4h4v4h-4v4h-4v-4h-4v-4h4ZM32 6h8v8h-8Z",
};

export function AppearancePicker({
  appearance,
  onChange,
  onRename,
}: {
  appearance: Appearance;
  onChange: (value: Appearance) => void;
  onRename: (name: string) => Promise<void>;
}) {
  const petName = usePetName();
  const [draftName, setDraftName] = useState(petName);
  const [savingName, setSavingName] = useState(false);
  const [nameError, setNameError] = useState("");
  const [nameSaved, setNameSaved] = useState(false);
  useEffect(() => {
    setDraftName(petName);
  }, [petName]);
  async function saveName(name: string) {
    if (savingName) return;
    setSavingName(true);
    setNameError("");
    setNameSaved(false);
    try {
      await onRename(name);
      setNameSaved(true);
    } catch (error) {
      setNameError(errorMessage(error));
    } finally {
      setSavingName(false);
    }
  }
  const [open, setOpen] = useState<"background" | "colour" | "pet" | null>(
    null,
  );
  const root = useRef<HTMLDivElement>(null);
  const selected = COLOURS.find((c) => c.id === appearance.colour)!;
  const pet = PETS.find((p) => p.id === appearance.pet)!;
  const PetIcon = icons[pet.icon];
  useEffect(() => {
    function outside(e: PointerEvent) {
      if (!root.current?.contains(e.target as Node)) setOpen(null);
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(null);
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, []);
  const toggle = (kind: typeof open) =>
    setOpen((current) => (current === kind ? null : kind));
  return (
    <div className="appearance-picker" ref={root}>
      <div className="appearance-buttons" aria-label="Customise your space">
        <button
          className="appearance-circle"
          aria-label="Choose background style"
          title="Background style"
          aria-expanded={open === "background"}
          aria-controls="appearance-options"
          onClick={() => toggle("background")}
        >
          <ImageIcon size={20} />
        </button>
        <button
          className="appearance-circle colour-trigger"
          aria-label="Choose background colour"
          title="Background colour"
          aria-expanded={open === "colour"}
          aria-controls="appearance-options"
          onClick={() => toggle("colour")}
        >
          <span style={{ background: selected.value }} />
        </button>
        <button
          className="appearance-circle"
          aria-label="Choose your Tamagotchi"
          title="Choose your Tamagotchi"
          aria-expanded={open === "pet"}
          aria-controls="appearance-options"
          onClick={() => toggle("pet")}
        >
          <PetIcon size={21} />
        </button>
      </div>
      {open && (
        <section
          id="appearance-options"
          className={`appearance-popover ${open}`}
          aria-label={
            open === "colour"
              ? "Background colours"
              : open === "pet"
                ? "Tamagotchi models"
                : "Background styles"
          }
        >
          <div className="appearance-heading">
            <h2>
              {open === "colour"
                ? "A little colour"
                : open === "pet"
                  ? "Your Tamagotchi"
                  : "Your background"}
            </h2>
            <button
              aria-label="Close appearance choices"
              onClick={() => setOpen(null)}
            >
              <X size={17} />
            </button>
          </div>
          <div className="appearance-options">
            {open === "colour" &&
              COLOURS.map((c) => (
                <button
                  key={c.id}
                  className="colour-option"
                  style={{ background: c.value }}
                  aria-label={c.name}
                  aria-pressed={appearance.colour === c.id}
                  onClick={() => onChange({ ...appearance, colour: c.id })}
                  title={c.name}
                >
                  {appearance.colour === c.id && <Check size={18} />}
                </button>
              ))}
            {open === "pet" &&
              PETS.map((p) => {
                const Icon = icons[p.icon];
                return (
                  <button
                    key={p.id}
                    className="pet-option"
                    style={{
                      background: getShellColour({ ...appearance, pet: p.id }),
                    }}
                    aria-label={p.name}
                    aria-pressed={appearance.pet === p.id}
                    onClick={() => onChange({ ...appearance, pet: p.id })}
                    title={p.name}
                  >
                    <Icon size={23} />
                    {appearance.pet === p.id && (
                      <span className="choice-check">
                        <Check size={10} />
                      </span>
                    )}
                  </button>
                );
              })}
            {open === "background" &&
              BACKGROUNDS.map((b) => (
                <button
                  key={b.id}
                  className="background-option"
                  aria-label={b.name}
                  aria-pressed={appearance.background === b.id}
                  onClick={() => onChange({ ...appearance, background: b.id })}
                  title={b.name}
                >
                  <span className="background-preview">
                    <svg
                      viewBox="0 0 48 48"
                      shapeRendering="crispEdges"
                      aria-hidden="true"
                    >
                      <path d={previews[b.id]} />
                    </svg>
                    {appearance.background === b.id && (
                      <span className="background-check">
                        <Check size={12} />
                      </span>
                    )}
                  </span>
                  <span className="background-label">{b.name}</span>
                </button>
              ))}
          </div>
          {open === "pet" && (
            <form
              className="pet-name-form"
              onSubmit={(e) => {
                e.preventDefault();
                void saveName(draftName);
              }}
            >
              <label htmlFor="pet-name">Your pet's name</label>
              <div className="pet-name-input">
                <input
                  id="pet-name"
                  value={draftName}
                  maxLength={24}
                  placeholder={DEFAULT_PET_NAME}
                  disabled={savingName}
                  onChange={(e) => {
                    setDraftName(e.target.value);
                    setNameSaved(false);
                    setNameError("");
                  }}
                />
                <button type="submit" disabled={savingName}>
                  {savingName ? "Saving…" : "Save name"}
                </button>
              </div>
              <div className="pet-name-help">
                <span role="status" aria-live="polite">
                  {nameSaved ? "Name saved." : "Miso is the default."}
                </span>
                <button
                  type="button"
                  aria-label="Reset name to Miso"
                  disabled={savingName}
                  onClick={() => {
                    setDraftName(DEFAULT_PET_NAME);
                    void saveName(DEFAULT_PET_NAME);
                  }}
                >
                  Reset
                </button>
              </div>
              {nameError && (
                <p className="error" role="alert">
                  {nameError}
                </p>
              )}
            </form>
          )}
          {open === "pet" && (
            <fieldset className="screen-character-picker">
              <legend>Screen character</legend>
              <div className="screen-character-options">
                {SCREEN_CHARACTERS.map((character) => (
                  <button
                    key={character.id}
                    type="button"
                    aria-label={`${character.name} screen character`}
                    aria-pressed={appearance.character === character.id}
                    onClick={() =>
                      onChange({ ...appearance, character: character.id })
                    }
                  >
                    <svg
                      viewBox="0 0 16 16"
                      shapeRendering="crispEdges"
                      aria-hidden="true"
                    >
                      {character.sprite.flatMap((row, y) =>
                        [...row].map((p, x) =>
                          p === "#" ? (
                            <rect
                              key={`${x}-${y}`}
                              x={x}
                              y={y}
                              width="1"
                              height="1"
                            />
                          ) : null,
                        ),
                      )}
                    </svg>
                    <span>{character.name}</span>
                  </button>
                ))}
              </div>
            </fieldset>
          )}
          {open === "pet" && (
            <div className="shell-colour-picker">
              <h3>
                Shell colour <span>{pet.name}</span>
              </h3>
              <div
                className="shell-options"
                aria-label={`${pet.name} shell colours`}
              >
                {SHELL_COLOURS.map((c) => (
                  <button
                    key={c.id}
                    className="shell-colour-option"
                    aria-label={`${c.name} shell`}
                    aria-pressed={
                      appearance.shellColours[appearance.pet] === c.id
                    }
                    onClick={() =>
                      onChange({
                        ...appearance,
                        shellColours: {
                          ...appearance.shellColours,
                          [appearance.pet]: c.id,
                        },
                      })
                    }
                  >
                    <span
                      className="shell-swatch"
                      style={{ background: c.value ?? pet.colour }}
                    >
                      {appearance.shellColours[appearance.pet] === c.id && (
                        <Check size={16} />
                      )}
                    </span>
                    <span>{c.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
