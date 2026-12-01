import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PetVariant } from "./appearance";

export function roundedRect(w: number, h: number, r: number) {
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

export function bodyOutline(variant: PetVariant) {
  const s = new THREE.Shape();
  if (variant === "apple") {
    s.moveTo(0, 1.3);
    s.bezierCurveTo(-0.5, 1.48, -1.34, 1.32, -1.4, 0.46);
    s.bezierCurveTo(-1.54, -0.48, -1.02, -1.35, -0.43, -1.34);
    s.bezierCurveTo(-0.2, -1.34, -0.16, -1.23, 0, -1.26);
    s.bezierCurveTo(0.25, -1.24, 0.32, -1.35, 0.58, -1.31);
    s.bezierCurveTo(1.05, -1.21, 1.36, -0.65, 1.4, -0.17);
    s.bezierCurveTo(0.94, -0.01, 0.85, 0.53, 1.18, 0.83);
    s.bezierCurveTo(1.27, 1.35, 0.44, 1.45, 0, 1.3);
  } else if (variant === "heart") {
    s.moveTo(0, 1.12);
    s.bezierCurveTo(-0.55, 1.9, -1.65, 1.42, -1.56, 0.45);
    s.bezierCurveTo(-1.52, -0.4, -0.58, -1.19, 0, -1.48);
    s.bezierCurveTo(0.58, -1.19, 1.52, -0.4, 1.56, 0.45);
    s.bezierCurveTo(1.65, 1.42, 0.55, 1.9, 0, 1.12);
  } else if (variant === "star") {
    const points = Array.from({ length: 10 }, (_, i) => {
      const a = Math.PI / 2 + (i * Math.PI) / 5;
      const r = i % 2 ? 1.17 : 1.83;
      return new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r);
    });
    const smooth = new THREE.SplineCurve([...points, points[0]]).getPoints(120);
    s.moveTo(smooth[0].x, smooth[0].y);
    smooth.slice(1).forEach((p) => s.lineTo(p.x, p.y));
  } else if (variant === "cat") {
    s.moveTo(-1.18, 0.68);
    s.quadraticCurveTo(-1.4, 1.8, -1.05, 1.58);
    s.lineTo(-0.5, 1.18);
    s.quadraticCurveTo(0, 1.32, 0.5, 1.18);
    s.lineTo(1.05, 1.58);
    s.quadraticCurveTo(1.4, 1.8, 1.18, 0.68);
    s.bezierCurveTo(1.67, -0.18, 1.31, -1.42, 0, -1.42);
    s.bezierCurveTo(-1.31, -1.42, -1.67, -0.18, -1.18, 0.68);
  } else {
    s.moveTo(0, 1.55);
    s.bezierCurveTo(-0.85, 1.55, -1.38, 0.31, -1.38, -0.41);
    s.bezierCurveTo(-1.38, -1.83, 1.38, -1.83, 1.38, -0.41);
    s.bezierCurveTo(1.38, 0.31, 0.85, 1.55, 0, 1.55);
  }
  s.closePath();
  return s;
}

export function smoothExtrusion(
  shape: THREE.Shape,
  depth: number,
  bevel: number,
  bulge = 0,
) {
  const extruded = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 16,
    curveSegments: 80,
    steps: 1,
  });
  // Subdivide every front triangle uniformly. Shared edges stay watertight
  // as the cap is curved, unlike independent longest-edge tessellation.
  let raw: THREE.BufferGeometry = extruded;
  if (bulge) {
    const source = extruded.getAttribute("position");
    const output: number[] = [];
    type Point = [number, number, number];
    const midpoint = (a: Point, b: Point): Point => [
      (a[0] + b[0]) / 2,
      (a[1] + b[1]) / 2,
      (a[2] + b[2]) / 2,
    ];
    function subdivide(a: Point, b: Point, c: Point, levels: number) {
      if (!levels) {
        output.push(...a, ...b, ...c);
        return;
      }
      const ab = midpoint(a, b),
        bc = midpoint(b, c),
        ca = midpoint(c, a);
      subdivide(a, ab, ca, levels - 1);
      subdivide(ab, b, bc, levels - 1);
      subdivide(ca, bc, c, levels - 1);
      subdivide(ab, bc, ca, levels - 1);
    }
    for (let i = 0; i < source.count; i += 3) {
      const points = [0, 1, 2].map(
        (j) =>
          [source.getX(i + j), source.getY(i + j), source.getZ(i + j)] as Point,
      );
      const front = points.every(
        (p) => Math.abs(p[2] - (depth + bevel)) < 0.0001,
      );
      subdivide(points[0], points[1], points[2], front ? 3 : 0);
    }
    raw = new THREE.BufferGeometry();
    raw.setAttribute("position", new THREE.Float32BufferAttribute(output, 3));
    extruded.dispose();
  }
  const positions = raw.getAttribute("position");
  for (let i = 0; i < positions.count; i++) {
    const z = positions.getZ(i);
    if (z > depth - 0.001)
      positions.setZ(
        i,
        z +
          bulge *
            Math.max(
              0,
              1 - (positions.getX(i) ** 2 + positions.getY(i) ** 2) / 3.3,
            ),
      );
  }
  raw.deleteAttribute("normal");
  raw.deleteAttribute("uv");
  const geometry = mergeVertices(raw, 1e-4);
  geometry.computeVertexNormals();
  const merged = geometry.getAttribute("position");
  const uv = new Float32Array(merged.count * 2);
  for (let i = 0; i < merged.count; i++) {
    uv[i * 2] = merged.getX(i) / 3.6 + 0.5;
    uv[i * 2 + 1] = merged.getY(i) / 3.6 + 0.5;
  }
  geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  raw.dispose();
  return geometry;
}
