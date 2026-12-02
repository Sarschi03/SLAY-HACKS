"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Heart, Sparkles } from "lucide-react";
import { DEFAULT_PET_NAME } from "@/lib/pet";
import { CAT } from "@/lib/pet";
import { PixelBackground } from "./pixel-background";
import { errorMessage } from "./planner";

export function Onboarding({
  petName,
  onFinish,
}: {
  petName: string;
  onFinish: (name: string) => Promise<void>;
}) {
  const [step, setStep] = useState<"intro" | "name">("intro");
  const [name, setName] = useState(petName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function finish() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await onFinish(name);
    } catch (error) {
      setError(errorMessage(error));
      setBusy(false);
    }
  }
  return (
    <div className="onboarding-shell">
      <PixelBackground kind="pixels" />
      <main className="onboarding-page" aria-labelledby="onboarding-title">
        <div
          className="onboarding-step"
          aria-label={`Step ${step === "intro" ? 1 : 2} of 2`}
        >
          <span className="selected" />
          <span className={step === "name" ? "selected" : ""} />
        </div>
        <div className="onboarding-pet" aria-hidden="true">
          <svg viewBox="0 0 16 16" shapeRendering="crispEdges">
            {CAT.flatMap((row, y) =>
              [...row].map((p, x) =>
                p === "#" ? (
                  <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />
                ) : null,
              ),
            )}
          </svg>
        </div>
        {step === "intro" ? (
          <>
            <p className="onboarding-eyebrow">
              A little company for your everyday
            </p>
            <h1 id="onboarding-title">
              Small steps.
              <br />A friend beside you.
            </h1>
            <p className="onboarding-copy">
              Meet your pocket-sized productivity companion. Make a little
              progress, take a breath, and grow together.
            </p>
            <ul className="onboarding-features">
              <li>
                <Check size={19} />
                <span>
                  <strong>Find your next small step</strong>Keep tasks together
                  and turn goals into manageable plans.
                </span>
              </li>
              <li>
                <Heart size={19} />
                <span>
                  <strong>Get to know your days</strong>Check in with yourself
                  and see your moods in colour.
                </span>
              </li>
              <li>
                <Sparkles size={19} />
                <span>
                  <strong>Celebrate with your pet</strong>Earn XP for little
                  wins. Rest and missed days never erase progress.
                </span>
              </li>
            </ul>
            <button
              className="onboarding-primary"
              onClick={() => setStep("name")}
            >
              Meet your companion <ArrowRight size={18} />
            </button>
          </>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void finish();
            }}
          >
            <p className="onboarding-eyebrow">Your companion, your way</p>
            <h1 id="onboarding-title">
              What shall we
              <br />
              call your friend?
            </h1>
            <p className="onboarding-copy">
              Miso is a lovely place to start. Choose a name you love — you can
              change it anytime.
            </p>
            <label className="onboarding-name" htmlFor="onboarding-name">
              Your Tamagotchi's name
              <input
                autoFocus
                id="onboarding-name"
                maxLength={24}
                placeholder={DEFAULT_PET_NAME}
                value={name}
                disabled={busy}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <p className="onboarding-name-hint">
              Leave it blank to keep Miso. Up to 24 characters.
            </p>
            {error && (
              <p role="alert" className="error">
                {error}
              </p>
            )}
            <button
              className="onboarding-primary"
              disabled={busy}
              type="submit"
            >
              {busy ? "Getting everything ready…" : "Let's begin"}
              <ArrowRight size={18} />
            </button>
            <button
              className="onboarding-back"
              type="button"
              disabled={busy}
              onClick={() => setStep("intro")}
            >
              <ArrowLeft size={15} />
              Back
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
