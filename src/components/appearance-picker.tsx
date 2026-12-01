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
}: {
  appearance: Appearance;
  onChange: (value: Appearance) => void;
}) {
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
