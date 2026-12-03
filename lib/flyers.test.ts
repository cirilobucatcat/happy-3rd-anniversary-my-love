import { readFileSync } from "node:fs";
import path from "node:path";
import { Box3, Color, Matrix4, Mesh, MeshStandardMaterial, Vector3, type BufferGeometry, type Object3D } from "three";
import { describe, expect, it } from "vitest";
import {
  MODEL_LIMITS,
  PALETTE,
  RIM_KEY,
  buildPlaceholderCouple,
  countTriangles,
  loadCouple,
  measureStance,
  standUpright,
} from "@/lib/flyers";

/**
 * A minimal binary glTF holding `triangles` loose triangles, optionally in one material of `colour` (linear RGB).
 * Built by hand so the test needs no asset file.
 */
function makeGlb(triangles: number, colour?: [number, number, number]): ArrayBuffer {
  const vertices = triangles * 3;
  const bin = new Float32Array(vertices * 3);
  for (let i = 0; i < vertices; i++) bin[i * 3] = i % 3; // a flat sliver; the shape does not matter
  const json = {
    asset: { version: "2.0" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, ...(colour ? { material: 0 } : {}) }] }],
    ...(colour ? { materials: [{ pbrMetallicRoughness: { baseColorFactor: [...colour, 1] } }] } : {}),
    accessors: [{ bufferView: 0, componentType: 5126, count: vertices, type: "VEC3", min: [0, 0, 0], max: [2, 0, 0] }],
    bufferViews: [{ buffer: 0, byteLength: bin.byteLength }],
    buffers: [{ byteLength: bin.byteLength }],
  };
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jsonPadded = new Uint8Array(Math.ceil(jsonBytes.length / 4) * 4).fill(0x20);
  jsonPadded.set(jsonBytes);
  const total = 12 + 8 + jsonPadded.length + 8 + bin.byteLength;
  const out = new ArrayBuffer(total);
  const view = new DataView(out);
  view.setUint32(0, 0x46546c67, true); // "glTF"
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonPadded.length, true);
  view.setUint32(16, 0x4e4f534a, true); // "JSON"
  new Uint8Array(out, 20, jsonPadded.length).set(jsonPadded);
  const binAt = 20 + jsonPadded.length;
  view.setUint32(binAt, bin.byteLength, true);
  view.setUint32(binAt + 4, 0x004e4942, true); // "BIN\0"
  new Uint8Array(out, binAt + 8, bin.byteLength).set(new Uint8Array(bin.buffer));
  return out;
}

const respond = (body: ArrayBuffer, ok = true) => async () => ({ ok, arrayBuffer: async () => body });

describe("buildPlaceholderCouple", () => {
  const couple = buildPlaceholderCouple();

  it("is two people, her and him", () => {
    expect(couple.getObjectByName("her")).toBeDefined();
    expect(couple.getObjectByName("him")).toBeDefined();
  });

  it("stays well inside the triangle budget", () => {
    expect(countTriangles(couple)).toBeGreaterThan(100);
    expect(countTriangles(couple)).toBeLessThan(MODEL_LIMITS.triangles / 5);
  });

  it("is about one unit tall and centred, so the scene can scale it to any viewport", () => {
    const box = new Box3().setFromObject(couple);
    const size = box.getSize(box.min.clone());
    const centre = box.getCenter(box.min.clone());
    expect(size.y).toBeGreaterThan(0.85);
    expect(size.y).toBeLessThan(1.35); // the lean and her trailing hair add a little
    expect(Math.abs(centre.x)).toBeLessThan(0.15);
    expect(Math.abs(centre.y)).toBeLessThan(0.15);
  });

  it("trails her hair and dress behind her, further back than his short hair", () => {
    const her = new Box3().setFromObject(couple.getObjectByName("her") as Object3D);
    const him = new Box3().setFromObject(couple.getObjectByName("him") as Object3D);
    expect(her.min.x).toBeLessThan(him.min.x);
  });

  /** The colours (as hex) worn under one of the two people. */
  const coloursOf = (name: string) => {
    const found = new Set<number>();
    couple.getObjectByName(name)!.traverse((o) => {
      if (o instanceof Mesh) found.add((o.material as MeshStandardMaterial).color.getHex());
    });
    return found;
  };

  it("wears their own colours, not all black: her rose-pink dress, his black suit, and skin on both", () => {
    const her = coloursOf("her");
    const him = coloursOf("him");
    expect(her).toContain(new Color(PALETTE.dress).getHex());
    expect(her).toContain(new Color(PALETTE.herSkin).getHex());
    expect(him).toContain(new Color(PALETTE.suit).getHex());
    expect(him).toContain(new Color(PALETTE.hisSkin).getHex());
  });

  it("is matte, with the pink rim on every part", () => {
    let meshes = 0;
    couple.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      meshes++;
      const m = o.material as MeshStandardMaterial;
      expect(m.roughness).toBeGreaterThan(0.8);
      expect(m.metalness).toBe(0);
      expect(m.customProgramCacheKey()).toBe(RIM_KEY);
    });
    expect(meshes).toBeGreaterThan(5);
  });
});

describe("loadCouple (optional couple.glb)", () => {
  it("uses the placeholder when there is no file (404)", async () => {
    const result = await loadCouple({ fetchFn: respond(new ArrayBuffer(0), false) });
    expect(result.source).toBe("placeholder");
  });

  it("uses the placeholder when the request fails", async () => {
    const result = await loadCouple({
      fetchFn: async () => {
        throw new Error("offline");
      },
    });
    expect(result.source).toBe("placeholder");
  });

  it("uses the placeholder when the file is not a glb (a 200 HTML fallback page, say)", async () => {
    const html = new TextEncoder().encode("<!doctype html><title>Not found</title>").buffer;
    const result = await loadCouple({ fetchFn: respond(html as ArrayBuffer) });
    expect(result.source).toBe("placeholder");
  });

  it("uses the placeholder when the glb header is fine but the contents are corrupt", async () => {
    const good = new Uint8Array(makeGlb(1));
    const corrupt = good.slice(0, 40); // cut off mid-JSON
    const result = await loadCouple({ fetchFn: respond(corrupt.buffer as ArrayBuffer) });
    expect(result.source).toBe("placeholder");
  });

  it("uses the placeholder when the file is over the 2 MB budget", async () => {
    const big = new ArrayBuffer(MODEL_LIMITS.bytes + 1);
    new DataView(big).setUint32(0, 0x46546c67, true);
    const result = await loadCouple({ fetchFn: respond(big) });
    expect(result.source).toBe("placeholder");
  });

  it("uses the placeholder when the model is over the 30,000 triangle budget", async () => {
    const result = await loadCouple({ fetchFn: respond(makeGlb(MODEL_LIMITS.triangles + 1)) });
    expect(result.source).toBe("placeholder");
  });

  it("uses a valid glb instead of the placeholder, normalised to about one unit tall and centred", async () => {
    const result = await loadCouple({ fetchFn: respond(makeGlb(12)) });
    expect(result.source).toBe("glb");
    expect(countTriangles(result.model)).toBe(12);
    expect(result.model.getObjectByName("her")).toBeUndefined();
    const box = new Box3().setFromObject(result.model);
    const centre = box.getCenter(box.min.clone());
    expect(Math.abs(centre.x)).toBeLessThan(1e-6);
  });

  it("keeps a loaded glb's own colours and adds the pink rim", async () => {
    const rose: [number, number, number] = [0.807, 0.0595, 0.2086]; // linear, as glTF stores it
    const result = await loadCouple({ fetchFn: respond(makeGlb(12, rose)) });
    let meshes = 0;
    result.model.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      meshes++;
      const m = o.material as MeshStandardMaterial;
      expect(m.color.r).toBeCloseTo(rose[0], 3);
      expect(m.color.g).toBeCloseTo(rose[1], 3);
      expect(m.color.b).toBeCloseTo(rose[2], 3);
      expect(m.customProgramCacheKey()).toBe(RIM_KEY);
    });
    expect(meshes).toBe(1);
  });
});

/** The real couple.glb in public/models, read from disk as the browser would fetch it. */
async function loadRealCouple() {
  const file = readFileSync(path.resolve(import.meta.dirname, "..", "public", "models", "couple.glb"));
  const bytes = new ArrayBuffer(file.byteLength);
  new Uint8Array(bytes).set(file);
  return loadCouple({ fetchFn: respond(bytes) });
}

const MODELS: [string, () => Promise<Object3D>][] = [
  ["the built-in couple", async () => buildPlaceholderCouple()],
  ["couple.glb", async () => (await loadRealCouple()).model],
];

/** How far (degrees) one person leans from upright: the tilt of the line from their feet up to their head. */
function leanOf(model: Object3D, who: "her" | "him"): number {
  model.updateMatrixWorld(true);
  const feet = model.getObjectByName(who)!.getWorldPosition(new Vector3());
  const head = model.getObjectByName(`${who}_head`)!.getWorldPosition(new Vector3());
  return (Math.atan2(Math.hypot(head.x - feet.x, head.z - feet.z), head.y - feet.y) * 180) / Math.PI;
}

/** The box round everything under `node`, in its own frame (where she faces +x, feet at the origin). */
function ownBox(node: Object3D): Box3 {
  node.updateWorldMatrix(true, true);
  const toOwn = node.matrixWorld.clone().invert();
  const box = new Box3();
  const m = new Matrix4();
  const v = new Vector3();
  node.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const positions = (o.geometry as BufferGeometry).getAttribute("position");
    m.multiplyMatrices(toOwn, o.matrixWorld);
    for (let i = 0; i < positions.count; i++) box.expandByPoint(v.fromBufferAttribute(positions, i).applyMatrix4(m));
  });
  return box;
}

describe("standing upright for the Celebration", () => {
  it("loads the real couple.glb, not the built-in couple", async () => {
    expect((await loadRealCouple()).source).toBe("glb");
  });

  it.each(MODELS)("%s flies leaning both people forward about 30 degrees", async (_name, load) => {
    const model = await load();
    for (const who of ["her", "him"] as const) expect(leanOf(model, who)).toBeCloseTo(30, -0.5);
  });

  it.each(MODELS)("%s stands both people upright when the lean is undone, and leans half as far half way", async (_name, load) => {
    const model = await load();
    standUpright(model, 1);
    for (const who of ["her", "him"] as const) expect(Math.abs(leanOf(model, who))).toBeLessThan(2);
    standUpright(model, 0.5);
    for (const who of ["her", "him"] as const) expect(leanOf(model, who)).toBeCloseTo(15, -0.5);
    standUpright(model, 0);
    for (const who of ["her", "him"] as const) expect(leanOf(model, who)).toBeCloseTo(30, -0.5);
  });

  it.each(MODELS)("%s stands with both people facing straight along +x, so the Celebration shows them from the front", async (_name, load) => {
    const model = await load();
    standUpright(model, 1);
    model.updateMatrixWorld(true);
    for (const who of ["her", "him"] as const) {
      const node = model.getObjectByName(who)!;
      const facing = node.localToWorld(new Vector3(1, 0, 0)).sub(node.getWorldPosition(new Vector3())).normalize();
      // Within about 2 degrees of +x, the way the rig turns to face the camera.
      expect(Math.abs(facing.z)).toBeLessThan(0.035);
      expect(facing.x).toBeGreaterThan(0.99);
    }
  });

  it.each(MODELS)("%s keeps her hair and skirt streaming back when standing, a breeze behind them", async (_name, load) => {
    const model = await load();
    standUpright(model, 1);
    const her = ownBox(model.getObjectByName("her")!);
    // Behind her (towards -x, away from where she faces) reaches much further than in front of her.
    expect(-her.min.x).toBeGreaterThan(2 * her.max.x);
  });

  it.each(MODELS)("%s is measured standing, head to shoes, without being left standing", async (_name, load) => {
    const model = await load();
    const stance = measureStance(model);
    // Still flying afterwards.
    expect(leanOf(model, "her")).toBeCloseTo(30, -0.5);
    // Standing, the pair is a little under one unit tall (they were scaled to one unit tall leaning, hair and all).
    expect(stance.height).toBeGreaterThan(0.8);
    expect(stance.height).toBeLessThan(1.2);
    // The upright line through their middle runs between the two of them...
    model.updateMatrixWorld(true);
    const her = model.getObjectByName("her")!.getWorldPosition(new Vector3());
    const him = model.getObjectByName("him")!.getWorldPosition(new Vector3());
    expect(stance.axis.z).toBeLessThan(Math.max(her.z, him.z));
    expect(stance.axis.z).toBeGreaterThan(Math.min(her.z, him.z));
    // ...and nothing reaches further from it than her streaming hair: well over their half-width, well under their height.
    expect(stance.reach).toBeGreaterThan(Math.abs(her.z - him.z) / 2);
    expect(stance.reach).toBeLessThan(stance.height);
    // The floor is where their shoes are, at the bottom.
    standUpright(model, 1);
    const box = new Box3().setFromObject(model, true);
    expect(stance.floor).toBeCloseTo(box.min.y, 6);
    expect(stance.height).toBeCloseTo(box.max.y - box.min.y, 6);
  });

  it("shows a couple.glb with no flying_pose node exactly as it was loaded", async () => {
    const result = await loadCouple({ fetchFn: respond(makeGlb(12)) });
    const before = new Box3().setFromObject(result.model);
    standUpright(result.model, 1);
    const after = new Box3().setFromObject(result.model);
    expect(after.min.toArray()).toEqual(before.min.toArray());
    expect(after.max.toArray()).toEqual(before.max.toArray());
    expect(measureStance(result.model).height).toBeGreaterThanOrEqual(0);
  });
});
