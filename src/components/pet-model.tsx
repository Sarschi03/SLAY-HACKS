"use client";

import { ThreeEvent, useFrame, useThree } from "@react-three/fiber";
import { ReactNode, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { PetVariant } from "@/lib/appearance";
import { PetAction, springStep } from "@/lib/pet";
import {
  bodyOutline,
  roundedRect,
  smoothExtrusion,
} from "@/lib/model-geometry";

type Props = {
  variant: PetVariant;
  shellColour: string;
  action: PetAction;
  actionId: number;
  onAction: (action: PetAction) => void;
  reducedMotion: boolean;
  children: ReactNode;
};

const BODY_POSITION: [number, number, number] = [0.05, -4.08, 0];
const BODY_ROTATION: [number, number, number] = [0.065, -0.25, -0.025];

export function Studio() {
  const { gl, scene } = useThree();
  useEffect(() => {
    const generator = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const environment = generator.fromScene(room, 0.04);
    scene.environment = environment.texture;
    scene.environmentIntensity = 0.55;
    room.dispose();
    generator.dispose();
    return () => {
      scene.environment = null;
      environment.dispose();
    };
  }, [gl, scene]);
  return (
    <>
      <ambientLight intensity={0.14} />
      <directionalLight
        castShadow
        position={[-4, 5, 7]}
        intensity={1.25}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-5}
        shadow-camera-right={5}
        shadow-camera-top={7}
        shadow-camera-bottom={-5}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
        shadow-radius={5}
        shadow-blurSamples={12}
      />
      <directionalLight
        position={[3, -1, 5]}
        intensity={0.32}
        color="#fff5eb"
      />
      <directionalLight
        position={[4, 1, -3]}
        intensity={0.45}
        color="#fff1e9"
      />
      <mesh receiveShadow position={[0, 0, -0.9]}>
        <planeGeometry args={[100, 100]} />
        <shadowMaterial transparent opacity={0.075} depthWrite={false} />
      </mesh>
    </>
  );
}

function Button({
  index,
  action,
  onAction,
  colour,
}: {
  index: number;
  action: PetAction;
  onAction: Props["onAction"];
  colour: string;
}) {
  const button = useRef<THREE.Group>(null);
  const until = useRef(0);
  useFrame(({ clock }, dt) => {
    if (button.current)
      button.current.position.z = THREE.MathUtils.damp(
        button.current.position.z,
        clock.elapsedTime < until.current ? 0.29 : 0.34,
        24,
        dt,
      );
  });
  const { clock } = useThree();
  return (
    <group
      position={[(index - 1) * 0.47, -1.08 - (index === 1 ? 0.035 : 0), 0.29]}
    >
      <mesh>
        <torusGeometry args={[0.133, 0.024, 12, 48]} />
        <meshStandardMaterial color="#614d4a" roughness={0.5} />
      </mesh>
      <group
        ref={button}
        position={[0, 0, 0.34]}
        onPointerDown={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          until.current = clock.elapsedTime + 0.18;
          onAction(action);
        }}
      >
        <mesh castShadow position={[0, 0, -0.31]} scale={[1, 1, 0.46]}>
          <sphereGeometry args={[0.12, 32, 20]} />
          <meshPhysicalMaterial
            color={colour}
            roughness={0.68}
            clearcoat={0.12}
            clearcoatRoughness={0.6}
          />
        </mesh>
      </group>
    </group>
  );
}

export function PetModel(props: Props) {
  const rig = useRef<THREE.Group>(null);
  const beadMesh = useRef<THREE.InstancedMesh>(null);
  const movement = useRef({
    angle: 0,
    velocity: 0,
    target: 0,
    dragging: false,
    lastX: 0,
  });
  const buttonColour = useMemo(
    () =>
      new THREE.Color(props.shellColour)
        .lerp(new THREE.Color("#57463d"), 0.25)
        .getStyle(),
    [props.shellColour],
  );
  const outline = useMemo(() => bodyOutline(props.variant), [props.variant]);
  const shell = useMemo(
    () => smoothExtrusion(outline, 0.24, 0.2, 0.15),
    [outline],
  );
  const seam = useMemo(() => smoothExtrusion(outline, 0.012, 0.204), [outline]);
  const bezel = useMemo(() => {
    const shape = roundedRect(1.57, 1.79, 0.16);
    shape.holes.push(
      new THREE.Path(roundedRect(1.3, 1.45, 0.055).getPoints(32)),
    );
    return smoothExtrusion(shape, 0.075, 0.035);
  }, []);
  const seal = useMemo(() => {
    const shape = roundedRect(1.65, 1.87, 0.18);
    shape.holes.push(
      new THREE.Path(roundedRect(1.49, 1.71, 0.13).getPoints(32)),
    );
    return smoothExtrusion(shape, 0.008, 0.008);
  }, []);
  const inset = useMemo(
    () => new THREE.ShapeGeometry(roundedRect(1.3, 1.46, 0.06)),
    [],
  );
  const glass = useMemo(
    () => new THREE.ShapeGeometry(roundedRect(1.22, 1.37, 0.025)),
    [],
  );
  const texture = useMemo(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 128;
    const ctx = canvas.getContext("2d")!;
    const image = ctx.createImageData(128, 128);
    let seed = 47;
    for (let i = 0; i < image.data.length; i += 4) {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const shade = 220 + (seed % 20);
      image.data.set([shade, shade, shade, 255], i);
    }
    ctx.putImageData(image, 0, 0);
    const map = new THREE.CanvasTexture(canvas);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.repeat.set(6, 6);
    return map;
  }, []);
  const attachment = useMemo(() => {
    const top = {
      apple: 1.62,
      classic: 1.82,
      heart: 1.4,
      star: 2.1,
      cat: 1.54,
    };
    return new THREE.Vector3(0, top[props.variant], -0.07);
  }, [props.variant]);
  const chain = useMemo(() => {
    // The eyelet lives inside the tilted body. Apply that same transform so
    // the chain meets the eyelet exactly for every shell and swing angle.
    const anchor = attachment
      .clone()
      .applyEuler(new THREE.Euler(...BODY_ROTATION))
      .add(new THREE.Vector3(...BODY_POSITION));
    const { x, y, z } = anchor;
    const curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(-0.05, 1.8, -0.04),
        new THREE.Vector3(0.26, 0.65, -0.04),
        new THREE.Vector3(x + 0.16, y + 0.3, z),
        new THREE.Vector3(x, y - 0.045, z + 0.015),
        new THREE.Vector3(x - 0.16, y + 0.3, z),
        new THREE.Vector3(-0.33, 0.65, -0.05),
      ],
      true,
    );
    return {
      curve,
      geometry: new THREE.TubeGeometry(curve, 160, 0.014, 8, true),
      count: Math.ceil(curve.getLength() / 0.115),
    };
  }, [attachment]);
  useEffect(() => {
    if (!beadMesh.current) return;
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < chain.count; i++) {
      const p = chain.curve.getPointAt(i / chain.count);
      matrix.makeTranslation(p.x, p.y, p.z);
      beadMesh.current.setMatrixAt(i, matrix);
    }
    beadMesh.current.instanceMatrix.needsUpdate = true;
    beadMesh.current.computeBoundingSphere();
  }, [chain]);
  useEffect(
    () => () => {
      shell.dispose();
      seam.dispose();
    },
    [shell, seam],
  );
  useEffect(() => () => chain.geometry.dispose(), [chain]);
  useEffect(
    () => () => {
      bezel.dispose();
      seal.dispose();
      inset.dispose();
      glass.dispose();
      texture.dispose();
    },
    [bezel, seal, inset, glass, texture],
  );
  useEffect(() => {
    if (props.actionId && !props.reducedMotion)
      movement.current.velocity +=
        props.action === "goal"
          ? 1.1
          : props.action === "milestone"
            ? 0.85
            : props.action === "celebrate"
              ? 0.7
              : props.action === "comfort"
                ? 0.08
                : 0.25;
  }, [props.actionId, props.action, props.reducedMotion]);
  useEffect(() => {
    if (props.reducedMotion) {
      movement.current.angle = 0;
      movement.current.velocity = 0;
    }
  }, [props.reducedMotion]);
  useFrame(({ clock }, dt) => {
    const m = movement.current;
    const idle = props.reducedMotion
      ? 0
      : Math.sin(clock.elapsedTime * 0.7) * 0.018;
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
      rig.current.rotation.y = Math.sin(m.angle) * 0.65;
    }
  });
  function down(e: ThreeEvent<PointerEvent>) {
    e.stopPropagation();
    const m = movement.current;
    m.dragging = true;
    m.lastX = e.clientX;
    m.target = m.angle;
    (e.target as unknown as Element).setPointerCapture(e.pointerId);
  }
  function move(e: ThreeEvent<PointerEvent>) {
    const m = movement.current;
    if (!m.dragging) return;
    m.target = THREE.MathUtils.clamp(
      m.target + (e.clientX - m.lastX) * 0.004,
      -0.45,
      0.45,
    );
    m.lastX = e.clientX;
  }
  function up(e: ThreeEvent<PointerEvent>) {
    movement.current.dragging = false;
    (e.target as unknown as Element).releasePointerCapture(e.pointerId);
  }
  return (
    <group ref={rig} position={[0, 3.45, 0]}>
      <mesh geometry={chain.geometry}>
        <meshStandardMaterial
          color="#b88b92"
          metalness={0.95}
          roughness={0.42}
        />
      </mesh>
      <instancedMesh
        key={props.variant}
        ref={beadMesh}
        args={[undefined, undefined, chain.count]}
      >
        <sphereGeometry args={[0.052, 20, 14]} />
        <meshPhysicalMaterial
          color="#e7a9b5"
          metalness={0.65}
          roughness={0.42}
          clearcoat={0.2}
          clearcoatRoughness={0.5}
        />
      </instancedMesh>
      <group position={BODY_POSITION} rotation={BODY_ROTATION}>
        <mesh castShadow position={attachment}>
          <torusGeometry args={[0.125, 0.037, 20, 64]} />
          <meshStandardMaterial
            color="#d7b6ac"
            metalness={0.95}
            roughness={0.4}
          />
        </mesh>
        <mesh
          geometry={shell}
          position={[0, 0, -0.25]}
          castShadow
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onLostPointerCapture={() => {
            movement.current.dragging = false;
          }}
        >
          <meshPhysicalMaterial
            color={props.shellColour}
            roughness={0.7}
            roughnessMap={texture}
            bumpMap={texture}
            bumpScale={0.0015}
            metalness={0}
            clearcoat={0.1}
            clearcoatRoughness={0.55}
            ior={1.47}
            specularIntensity={0.4}
          />
        </mesh>
        <mesh geometry={seam} position={[0, 0, -0.13]}>
          <meshStandardMaterial color={props.shellColour} roughness={0.7} />
        </mesh>
        <mesh
          geometry={seam}
          position={[0, 0, -0.13]}
          scale={[1.001, 1.001, 0.06]}
        >
          <meshStandardMaterial color="#49302d" roughness={0.7} />
        </mesh>
        {props.variant === "apple" && (
          <>
            <mesh
              castShadow
              position={[0.27, 1.53, -0.11]}
              rotation={[0, 0.2, -0.38]}
            >
              <capsuleGeometry args={[0.095, 0.32, 10, 24]} />
              <meshStandardMaterial color="#7b4635" roughness={0.48} />
            </mesh>
            <mesh
              castShadow
              position={[-0.22, 1.53, -0.08]}
              rotation={[0.15, -0.15, -0.6]}
              scale={[0.29, 0.135, 0.045]}
            >
              <sphereGeometry args={[1, 36, 24]} />
              <meshPhysicalMaterial
                color="#6e8d4a"
                roughness={0.65}
                clearcoat={0.08}
              />
            </mesh>
          </>
        )}
        <mesh geometry={inset} position={[0, 0.04, 0.282]} receiveShadow>
          <meshStandardMaterial color="#514d43" roughness={0.65} />
        </mesh>
        <mesh geometry={seal} position={[0, 0.04, 0.292]}>
          <meshStandardMaterial color="#66564d" roughness={0.85} />
        </mesh>
        <mesh
          geometry={bezel}
          position={[0, 0.04, 0.31]}
          castShadow
          receiveShadow
        >
          <meshPhysicalMaterial
            color="#ece2cd"
            roughness={0.62}
            clearcoat={0.1}
            clearcoatRoughness={0.6}
          />
        </mesh>
        <mesh geometry={inset} position={[0, 0.04, 0.408]}>
          <meshStandardMaterial color="#5f634c" roughness={0.48} />
        </mesh>
        {props.children}
        <mesh geometry={glass} position={[0, 0.04, 0.43]}>
          <meshPhysicalMaterial
            color="#fffcef"
            transparent
            opacity={0.12}
            roughness={0.07}
            metalness={0.1}
            clearcoat={1}
            clearcoatRoughness={0.08}
            depthWrite={false}
          />
        </mesh>
        {(["feed", "play", "sleep"] as const).map((a, i) => (
          <Button
            key={`${props.variant}-${a}`}
            index={i}
            action={a}
            onAction={props.onAction}
            colour={buttonColour}
          />
        ))}
        {[-1, 1].map((side) => (
          <group
            key={side}
            position={[side * 0.83, -0.64, -0.455]}
            rotation={[0, Math.PI, 0]}
          >
            <mesh rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.044, 0.044, 0.014, 24]} />
              <meshStandardMaterial
                color="#7b7673"
                metalness={0.9}
                roughness={0.32}
              />
            </mesh>
            <mesh position={[0, 0, 0.009]}>
              <boxGeometry args={[0.048, 0.008, 0.003]} />
              <meshStandardMaterial color="#47413d" roughness={0.7} />
            </mesh>
          </group>
        ))}
        <group position={[1.55, -0.28, -0.12]} rotation={[0, Math.PI / 2, 0]}>
          {[-0.12, 0, 0.12].map((y) => (
            <mesh key={y} position={[0, y, 0]}>
              <capsuleGeometry args={[0.012, 0.12, 4, 8]} />
              <meshStandardMaterial color="#5f4b48" roughness={0.65} />
            </mesh>
          ))}
        </group>
      </group>
    </group>
  );
}
