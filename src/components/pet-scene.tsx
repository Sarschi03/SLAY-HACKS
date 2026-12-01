"use client";

import { Canvas, ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { Component, ReactNode, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { CAT, PetAction, springStep } from "@/lib/pet";

type Props = {
  action: PetAction;
  actionId: number;
  onAction: (action: PetAction) => void;
  reducedMotion: boolean;
};

function roundedRect(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2);
  s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r);
  s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2);
  s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r);
  s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  return s;
}

function makeApple() {
  const s = new THREE.Shape();
  s.moveTo(0, 1.27);
  s.bezierCurveTo(-0.45, 1.5, -1.35, 1.35, -1.43, 0.5);
  s.bezierCurveTo(-1.6, -0.35, -1.16, -1.3, -0.48, -1.34);
  s.bezierCurveTo(-0.23, -1.36, -0.18, -1.24, 0, -1.25);
  s.bezierCurveTo(0.26, -1.23, 0.3, -1.36, 0.58, -1.32);
  s.bezierCurveTo(1.05, -1.24, 1.4, -0.65, 1.43, -0.15);
  s.bezierCurveTo(0.91, -0.03, 0.76, 0.55, 1.18, 0.86);
  s.bezierCurveTo(1.37, 1.39, 0.44, 1.48, 0, 1.27);
  return new THREE.ExtrudeGeometry(s, {
    depth: 0.42,
    bevelEnabled: true,
    bevelSize: 0.18,
    bevelThickness: 0.18,
    bevelSegments: 5,
    curveSegments: 40,
  });
}

function starShape() {
  const s = new THREE.Shape();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const r = i % 2 ? 0.045 : 0.13;
    const x = Math.sin(a) * r;
    const y = Math.cos(a) * r;
    if (!i) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

function Studio() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04);
    scene.environment = env.texture;
    scene.environmentIntensity = 0.6;
    room.dispose();
    pmrem.dispose();
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene]);
  return (
    <>
      <ambientLight intensity={0.6} />
      <directionalLight position={[-3, 5, 6]} intensity={1.8} />
      <pointLight position={[4, 1, 3]} color="#ffb5a7" intensity={9} />
    </>
  );
}

function LCD({
  action,
  actionId,
  reducedMotion,
}: Pick<Props, "action" | "actionId" | "reducedMotion">) {
  const state = useRef({ actionId: -1, start: 0, last: -1 });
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
    const frame = reducedMotion ? 0 : Math.floor(t * 5);
    if (state.current.last === frame) return;
    state.current.last = frame;
    const ctx = canvas.getContext("2d")!;
    const active = t - state.current.start < 3.2 ? action : "idle";
    const sleep = active === "sleep";
    const happy = active === "celebrate" || active === "play";
    ctx.fillStyle = "#dbe6aa";
    ctx.fillRect(0, 0, 128, 144);
    ctx.fillStyle = "#344c36";
    ctx.font = "bold 8px monospace";
    ctx.textAlign = "center";
    ctx.fillText("M I S O", 64, 15);
    ctx.fillRect(12, 21, 104, 1);
    for (let i = 0; i < 5; i++) {
      ctx.fillRect(13 + i * 22, 28, 15, 5);
    }
    const bob = reducedMotion || sleep ? 0 : (frame % 2) * (happy ? 5 : 2);
    const blink = sleep || frame % 23 === 0;
    CAT.forEach((row, y) =>
      [...row].forEach((pixel, x) => {
        if (pixel !== "#") return;
        if (
          blink &&
          (y === 5 || y === 6) &&
          (x === 3 || x === 4 || x === 9 || x === 10)
        ) {
          if (y === 5) ctx.fillRect(27 + x * 4, 43 + y * 4 - bob, 4, 4);
          return;
        }
        ctx.fillRect(27 + x * 4, 43 + y * 4 - bob, 4, 4);
      }),
    );
    ctx.fillRect(22, 110, 84, 1);
    ctx.font = "8px monospace";
    ctx.fillText(
      sleep
        ? "Z z z ..."
        : active === "feed"
          ? "NOM NOM <3"
          : happy
            ? "YOU DID IT!"
            : "one little thing",
      64,
      125,
    );
    if (happy || active === "feed") {
      ctx.font = "bold 12px monospace";
      ctx.fillText("+", 16, 55 + (frame % 3) * 3);
      ctx.fillText("+", 110, 79 - (frame % 3) * 3);
    }
    // Fine LCD pixel grid, kept subtle so the original sprite stays crisp.
    ctx.fillStyle = "#344c3610";
    for (let x = 0; x < 128; x += 4) ctx.fillRect(x, 0, 1, 144);
    for (let y = 0; y < 144; y += 4) ctx.fillRect(0, y, 128, 1);
    texture.needsUpdate = true;
  });
  return (
    <mesh position={[0, 0.04, 0.746]}>
      <planeGeometry args={[1.18, 1.33]} />
      <meshBasicMaterial map={texture} toneMapped={false} />
    </mesh>
  );
}

function PetModel(props: Props) {
  const rig = useRef<THREE.Group>(null);
  const movement = useRef({
    angle: -0.07,
    velocity: 0,
    target: 0,
    dragging: false,
    lastX: 0,
  });
  const apple = useMemo(makeApple, []);
  const bezel = useMemo(
    () =>
      new THREE.ExtrudeGeometry(roundedRect(1.61, 1.84, 0.18), {
        depth: 0.22,
        bevelEnabled: true,
        bevelSize: 0.06,
        bevelThickness: 0.035,
        bevelSegments: 3,
      }),
    [],
  );
  const inset = useMemo(
    () => new THREE.ShapeGeometry(roundedRect(1.29, 1.45, 0.05)),
    [],
  );
  const star = useMemo(
    () =>
      new THREE.ExtrudeGeometry(starShape(), {
        depth: 0.025,
        bevelEnabled: true,
        bevelSize: 0.02,
        bevelThickness: 0.025,
        bevelSegments: 2,
      }),
    [],
  );
  const curve = useMemo(
    () =>
      new THREE.CatmullRomCurve3(
        [
          new THREE.Vector3(-0.05, 0.6, 0),
          new THREE.Vector3(0.26, -0.12, 0.02),
          new THREE.Vector3(-0.23, -1.53, 0.05),
          new THREE.Vector3(-0.86, -2.95, 0.04),
          new THREE.Vector3(-1.1, -2.83, 0.02),
          new THREE.Vector3(-0.8, -1.46, 0),
          new THREE.Vector3(-0.36, -0.08, 0),
        ],
        true,
      ),
    [],
  );
  const cord = useMemo(
    () => new THREE.TubeGeometry(curve, 100, 0.018, 6, true),
    [curve],
  );
  const beads = useMemo(
    () => Array.from({ length: 44 }, (_, i) => curve.getPointAt(i / 44)),
    [curve],
  );
  useEffect(
    () => () => {
      apple.dispose();
      bezel.dispose();
      inset.dispose();
      star.dispose();
      cord.dispose();
    },
    [apple, bezel, inset, star, cord],
  );
  useEffect(() => {
    if (props.actionId && !props.reducedMotion)
      movement.current.velocity += props.action === "celebrate" ? 1.3 : 0.6;
  }, [props.actionId, props.action, props.reducedMotion]);
  useFrame(({ clock }, dt) => {
    const m = movement.current;
    const idle = props.reducedMotion
      ? 0
      : Math.sin(clock.elapsedTime * 0.85) * 0.035;
    const next = springStep(
      m.angle,
      m.velocity,
      m.dragging ? m.target : idle,
      dt,
    );
    m.angle = next.angle;
    m.velocity = next.velocity;
    if (rig.current) {
      rig.current.rotation.z = m.angle;
      rig.current.rotation.y = Math.sin(m.angle * 1.8) * 0.4;
    }
  });
  function down(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation();
    movement.current.dragging = true;
    movement.current.lastX = e.clientX;
    movement.current.target = movement.current.angle;
    (e.target as unknown as Element).setPointerCapture(e.pointerId);
  }
  function move(e: ThreeEvent<PointerEvent>) {
    if (!movement.current.dragging) return;
    movement.current.target = THREE.MathUtils.clamp(
      movement.current.target + (e.clientX - movement.current.lastX) * 0.004,
      -0.48,
      0.48,
    );
    movement.current.lastX = e.clientX;
  }
  function up(e: ThreeEvent<PointerEvent>) {
    movement.current.dragging = false;
    (e.target as unknown as Element).releasePointerCapture(e.pointerId);
  }
  return (
    <group ref={rig} position={[0, 3.45, 0]}>
      <mesh geometry={cord}>
        <meshStandardMaterial color="#cf7a8a" metalness={0.5} roughness={0.3} />
      </mesh>
      {beads.map((p, i) => (
        <mesh key={i} position={p}>
          <sphereGeometry args={[0.067, 14, 10]} />
          <meshPhysicalMaterial
            color="#efa6b8"
            metalness={0.24}
            roughness={0.22}
            clearcoat={1}
          />
        </mesh>
      ))}
      <group position={[0.05, -4.08, 0]} rotation={[0.015, -0.13, -0.025]}>
        <mesh position={[-0.94, 1.21, 0.02]} rotation={[0, 0.1, -0.4]}>
          <torusGeometry args={[0.14, 0.046, 12, 32]} />
          <meshPhysicalMaterial
            color="#e95769"
            roughness={0.2}
            metalness={0.2}
            clearcoat={1}
          />
        </mesh>
        <mesh
          geometry={apple}
          position={[0, 0, -0.2]}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onLostPointerCapture={() => {
            movement.current.dragging = false;
          }}
        >
          <meshPhysicalMaterial
            color="#e82430"
            roughness={0.22}
            metalness={0.04}
            clearcoat={1}
            clearcoatRoughness={0.12}
          />
        </mesh>
        <mesh position={[0.16, 1.54, -0.01]} rotation={[0, 0, -0.43]}>
          <capsuleGeometry args={[0.11, 0.38, 6, 16]} />
          <meshPhysicalMaterial
            color="#b45435"
            roughness={0.4}
            clearcoat={0.6}
          />
        </mesh>
        <mesh
          position={[-0.21, 1.54, 0.02]}
          rotation={[0, -0.18, -0.67]}
          scale={[0.29, 0.13, 0.095]}
        >
          <sphereGeometry args={[1, 24, 16]} />
          <meshPhysicalMaterial
            color="#83b94a"
            roughness={0.3}
            clearcoat={0.8}
          />
        </mesh>
        <mesh geometry={bezel} position={[0, 0.05, 0.48]}>
          <meshPhysicalMaterial
            color="#fff0ad"
            roughness={0.37}
            clearcoat={0.5}
          />
        </mesh>
        <mesh geometry={inset} position={[0, 0.04, 0.74]}>
          <meshStandardMaterial color="#665f3b" roughness={0.4} />
        </mesh>
        <LCD
          action={props.action}
          actionId={props.actionId}
          reducedMotion={props.reducedMotion}
        />
        {[-1, 1].flatMap((side) =>
          [-0.52, 0.03, 0.57].map((y, i) => (
            <group key={`${side}-${i}`} position={[side * 0.744, y, 0.76]}>
              {Array.from({ length: 5 }, (_, j) => (
                <mesh
                  key={j}
                  position={[
                    Math.cos((j / 5) * Math.PI * 2) * 0.05,
                    Math.sin((j / 5) * Math.PI * 2) * 0.05,
                    0,
                  ]}
                  scale={[0.045, 0.045, 0.023]}
                >
                  <sphereGeometry args={[1, 10, 8]} />
                  <meshStandardMaterial color={i % 2 ? "#e98b77" : "#fffbed"} />
                </mesh>
              ))}
              <mesh position={[0, 0, 0.02]}>
                <sphereGeometry args={[0.025, 10, 8]} />
                <meshStandardMaterial color="#b87937" />
              </mesh>
            </group>
          )),
        )}
        {[
          [-1.07, 0.76, 0.43],
          [1.01, -0.68, 0.43],
          [-1.08, -0.38, 0.43],
        ].map((p, i) => (
          <mesh
            key={i}
            geometry={star}
            position={p as [number, number, number]}
            rotation={[0, 0, i * 0.3]}
          >
            <meshPhysicalMaterial
              color="#d42530"
              roughness={0.3}
              clearcoat={1}
            />
          </mesh>
        ))}
        {(["feed", "play", "sleep"] as const).map((action, i) => (
          <mesh
            key={action}
            position={[(i - 1) * 0.47, -1.11 - (i === 1 ? 0.045 : 0), 0.47]}
            rotation={[Math.PI / 2, 0, 0]}
            onPointerDown={(e) => {
              e.stopPropagation();
              props.onAction(action);
            }}
          >
            <cylinderGeometry args={[0.125, 0.14, 0.14, 32]} />
            <meshPhysicalMaterial
              color={i === 1 ? "#fb7975" : "#dd3038"}
              roughness={0.24}
              clearcoat={1}
            />
          </mesh>
        ))}
        <mesh
          position={[1.19, 0.62, -0.01]}
          rotation={[0, 0, -0.4]}
          scale={[0.22, 0.28, 0.23]}
        >
          <sphereGeometry args={[1, 24, 16]} />
          <meshPhysicalMaterial
            color="#fff6e3"
            roughness={0.24}
            clearcoat={1}
          />
        </mesh>
      </group>
    </group>
  );
}

class SceneBoundary extends Component<
  { children: ReactNode },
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
          Miso is taking a screen break.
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
    <SceneBoundary>
      <Canvas
        camera={{ position: [0, 0.1, 9.2], fov: 40 }}
        dpr={[1, 1.7]}
        gl={{ antialias: true, alpha: true }}
        style={{ touchAction: "pan-y" }}
        aria-label="Interactive red apple virtual pet hanging from a pink bead chain. Drag the shell to swing it, or use the controls below."
      >
        <Studio />
        <PetModel {...props} />
      </Canvas>
    </SceneBoundary>
  );
}
