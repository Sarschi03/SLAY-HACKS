import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_APPEARANCE,
  PETS,
  readAppearance,
} from "../src/lib/appearance";
import { bodyOutline, smoothExtrusion } from "../src/lib/model-geometry";

test("appearance restores valid choices and recovers from corrupt storage", () => {
  assert.deepEqual(readAppearance("{"), DEFAULT_APPEARANCE);
  assert.deepEqual(
    readAppearance('{"colour":"invalid","pet":"unknown"}'),
    DEFAULT_APPEARANCE,
  );
  assert.deepEqual(readAppearance('{"colour":"lilac","pet":"heart"}'), {
    colour: "lilac",
    pet: "heart",
    background: "pixels",
  });
});

test("every selectable shell has finite surfaces, smooth normals, and bounded size", () => {
  for (const pet of PETS) {
    const geometry = smoothExtrusion(bodyOutline(pet.id), 0.24, 0.2, 0.15);
    for (const name of ["position", "normal", "uv"]) {
      assert.ok(
        [...geometry.getAttribute(name).array].every(Number.isFinite),
        `${pet.id}: ${name}`,
      );
    }
    geometry.computeBoundingBox();
    const bounds = geometry.boundingBox!;
    assert.ok(bounds.max.x - bounds.min.x < 4.5, pet.id);
    assert.ok(bounds.max.z - bounds.min.z < 1, pet.id);
    geometry.dispose();
  }
});
