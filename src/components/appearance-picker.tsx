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
import { Appearance, BACKGROUNDS, COLOURS, PETS } from "@/lib/appearance";

const icons = { apple: Apple, egg: Egg, heart: Heart, star: Star, cat: Cat };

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
                    style={{ background: p.colour }}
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
              BACKGROUNDS.map((b, i) => (
                <button
                  key={b.id}
                  className={`background-option ${i === 0 ? "pixel-thumb" : "pending-thumb"}`}
                  aria-label={`${b.name}${i ? ": coming soon" : ""}`}
                  aria-pressed={appearance.background === b.id}
                  disabled={i > 0}
                  title={i ? "Your future background" : b.name}
                >
                  <span>{i === 0 ? <Check size={16} /> : "+"}</span>
                </button>
              ))}
          </div>
          {open === "background" && <p>Four more backgrounds coming soon.</p>}
        </section>
      )}
    </div>
  );
}
