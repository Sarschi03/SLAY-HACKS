"use client";
import { Canvas, useFrame } from "@react-three/fiber";
import { Component, ReactNode, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { PetAction } from "@/lib/pet";
import {
  SCREEN_CHARACTERS,
  type ScreenCharacter,
} from "@/lib/screen-characters";
import { PetVariant } from "@/lib/appearance";
import { PetModel, Studio } from "./pet-model";
type Props = {
  action: PetAction;
  actionId: number;
  onAction: (action: PetAction) => void;
  reducedMotion: boolean;
  variant: PetVariant;
  shellColour: string;
  petName: string;
  character: ScreenCharacter;
  sad: boolean;
};
function LCD({
  action,
  actionId,
  reducedMotion,
  petName,
  character,
  sad,
}: Pick<
  Props,
  "action" | "actionId" | "reducedMotion" | "petName" | "character" | "sad"
>) {
  const state = useRef({ actionId: -1, start: 0, last: -1 });
  useEffect(() => {
    state.current.last = -1;
  }, [petName, character, sad]);
  const { canvas, texture } = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 128;
    canvas.height = 144;
    const texture = new THREE.CanvasTexture(canvas);
    texture.magFilter = THREE.NearestFilter;
    texture.minFilter = THREE.NearestFilter;
    texture.colorSpace = THREE.SRGBColorSpace;
    return { canvas, texture };
  }, []);
  useEffect(() => () => texture.dispose(), [texture]);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (state.current.actionId !== actionId)
      state.current = { actionId, start: t, last: -1 };
    const frame = reducedMotion
      ? t - state.current.start < 3.2
        ? 0
        : 1
      : Math.floor(t * 5);
    if (state.current.last === frame) return;
    state.current.last = frame;
    const ctx = canvas.getContext("2d")!;
    const active = t - state.current.start < 3.2 ? action : "idle";
    const sleep = active === "sleep";
    const happy = ["celebrate", "play", "milestone", "goal"].includes(active);
    const feelingSad = sad && active === "idle";
    const sprite = SCREEN_CHARACTERS.find((c) => c.id === character)!;
    ctx.fillStyle = "#dbe6aa";
    ctx.fillRect(0, 0, 128, 144);
    ctx.fillStyle = "#344c36";
    ctx.font = "bold 8px monospace";
    ctx.textAlign = "center";
    const letters = [...petName.toUpperCase()];
    ctx.fillText(
      letters.length <= 8 ? letters.join(" ") : letters.join(""),
      64,
      15,
      104,
    );
    ctx.fillRect(12, 21, 104, 1);
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(13 + i * 22, 28, 15, 5);
    }
    const bob =
      reducedMotion || sleep || feelingSad || active === "comfort"
        ? 0
        : (frame % 2) * (happy ? 5 : 2);
    const blink = sleep || frame % 23 === 0;
    sprite.sprite.forEach((row, y) =>
      [...row].forEach((pixel, x) => {
        if (pixel !== "#") return;
        if (
          blink &&
          (y === sprite.eyesY || y === sprite.eyesY + 1) &&
          (x === 3 || x === 4 || x === 9 || x === 10)
        ) {
          if (y === sprite.eyesY)
            ctx.fillRect(27 + x * 4, 43 + y * 4 - bob, 4, 4);
          return;
        }
        ctx.fillRect(27 + x * 4, 43 + y * 4 - bob, 4, 4);
      }),
    );
    if (feelingSad) {
      const eyeY = 43 + sprite.eyesY * 4;
      // Downturned eyes and a small frown, without changing any pet statistics.
      ctx.fillStyle = "#dbe6aa";
      ctx.fillRect(35, eyeY - 4, 44, 20);
      ctx.fillStyle = "#344c36";
      ctx.fillRect(39, eyeY, 8, 4);
      ctx.fillRect(35, eyeY + 4, 4, 4);
      ctx.fillRect(63, eyeY, 8, 4);
      ctx.fillRect(71, eyeY + 4, 4, 4);
      ctx.fillRect(51, eyeY + 12, 12, 4);
      ctx.fillRect(47, eyeY + 16, 4, 4);
      ctx.fillRect(63, eyeY + 16, 4, 4);
    }
    ctx.fillRect(22, 110, 84, 1);
    ctx.font = "8px monospace";
    ctx.fillText(
      sleep
        ? "Z z z ..."
        : active === "comfort"
          ? "HERE WITH YOU <3"
          : active === "goal"
            ? "GOAL DONE!"
            : active === "milestone"
              ? "BIG LITTLE WIN!"
              : active === "feed"
                ? "NOM NOM <3"
                : happy
                  ? "YOU DID IT!"
                  : feelingSad
                    ? "ONE SMALL STEP?"
                    : "one little thing",
      64,
      125,
    );
    if (happy || active === "feed") {
      ctx.font = "bold 12px monospace";
      ctx.fillText("+", 16, 55 + (frame % 3) * 3);
      ctx.fillText("+", 110, 79 - (frame % 3) * 3);
      if (active === "goal" || active === "milestone") {
        for (let i = 0; i < (active === "goal" ? 6 : 3); i++)
          ctx.fillText(
            "+",
            12 + ((i * 19) % 110),
            42 + ((i * 17 + frame * 3) % 58),
          );
      }
    }
    // Fine LCD pixel grid, kept subtle so the original sprite stays crisp.
    ctx.fillStyle = "#344c3610";
    for (let x = 0; x < 128; x += 4) ctx.fillRect(x, 0, 1, 144);
    for (let y = 0; y < 144; y += 4) ctx.fillRect(0, y, 128, 1);
    texture.needsUpdate = true;
  });
  return (
    <mesh position={[0, 0.04, 0.419]}>
      <planeGeometry args={[1.18, 1.33]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

class SceneBoundary extends Component<
  { children: ReactNode; petName: string },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? (
      <div className="scene-fallback">
        <span>ฅ^•ﻌ•^ฅ</span>
        <p>
          {this.props.petName} is taking a screen break.
          <br />
          Your tasks are still ready below.
        </p>
      </div>
    ) : (
      this.props.children
    );
  }
}

export default function PetScene(props: Props) {
  return (
    <SceneBoundary petName={props.petName}>
      <Canvas
        shadows={{ type: THREE.VSMShadowMap }}
        camera={{ position: [0, 0.1, 9.2], fov: 40 }}
        dpr={[1, 1.7]}
        gl={{
          antialias: true,
          alpha: true,
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 0.92,
        }}
        style={{ touchAction: "pan-y" }}
        aria-label={`${props.petName}, ${props.character} screen character${props.sad ? ", feeling a little sad about waiting tasks" : ""}. Interactive 3D Tamagotchi hanging from a pink bead chain. Drag to swing it, or use the pet controls.`}
      >
        <Studio />
        <PetModel {...props}>
          <LCD
            action={props.action}
            actionId={props.actionId}
            reducedMotion={props.reducedMotion}
            petName={props.petName}
            character={props.character}
            sad={props.sad}
          />
        </PetModel>
      </Canvas>
    </SceneBoundary>
  );
}
