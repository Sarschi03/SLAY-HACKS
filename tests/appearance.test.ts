import assert from "node:assert/strict";
import test from "node:test";
import {
  DEFAULT_APPEARANCE,
  PETS,
  readAppearance,
  getShellColour,
  BACKGROUNDS,
} from "../src/lib/appearance";
import { bodyOutline, smoothExtrusion } from "../src/lib/model-geometry";

test("appearance restores valid choices and recovers from corrupt storage", () => {
  assert.deepEqual(readAppearance("{"), DEFAULT_APPEARANCE);
  assert.deepEqual(
    readAppearance('{"colour":"invalid","pet":"unknown"}'),
    DEFAULT_APPEARANCE,
  );
  assert.deepEqual(readAppearance('{"colour":"lilac","pet":"heart"}'), {
    ...DEFAULT_APPEARANCE,
    colour: "lilac",
    pet: "heart",
    background: "pixels",
  });
});

test("scene and per-pet colours survive reload without changing the background palette", () => {
  const saved = readAppearance(
    JSON.stringify({
      colour: "blue",
      background: "clouds",
      pet: "apple",
      shellColours: { apple: "sage", cat: "sky", heart: "invalid" },
    }),
  );
  assert.equal(saved.background, "clouds");
  assert.equal(saved.character, "cat");
  assert.equal(readAppearance('{"character":"bunny"}').character, "bunny");
  assert.equal(readAppearance('{"character":"unknown"}').character, "cat");
  assert.equal(saved.colour, "blue");
  assert.equal(getShellColour(saved), "#8b9b74");
  assert.equal(getShellColour({ ...saved, pet: "cat" }), "#86a5bd");
  assert.equal(saved.shellColours.heart, "original");
  assert.deepEqual(readAppearance(JSON.stringify(saved)), saved);
  assert.equal(BACKGROUNDS.length, 5);
  assert.equal(
    readAppearance('{"background":"background-2"}').background,
    "pixels",
  );
});

test("the apple is whole, with matching full left and right shoulders", () => {
  const points = bodyOutline("apple").getPoints(120);
  const right = points.filter((p) => p.x > 0 && p.y > 0.1 && p.y < 0.75);
  assert.ok(right.length > 0);
  assert.ok(Math.min(...right.map((p) => p.x)) > 1.2);
  for (const p of points)
    assert.ok(
      points.some(
        (other) =>
          Math.abs(other.x + p.x) < 0.001 && Math.abs(other.y - p.y) < 0.001,
      ),
    );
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
