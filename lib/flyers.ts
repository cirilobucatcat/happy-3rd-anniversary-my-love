import {
  Box3,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Material,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Quaternion,
  SphereGeometry,
  Texture,
  Vector3,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/**
 * The Flyers: the couple holding hands in their own colours, facing +x with +y up, about one unit tall.
 * The scene scales that unit to the viewport. A `public/models/couple.glb` replaces the built-in couple and keeps its
 * own colours; every standard material gets the same soft pink rim.
 *
 * Both people are built standing, and one 30 degree tilt on the whole pair (the `flying_pose` node) leans them forward
 * to fly. The Celebration undoes it so they stand upright (`standUpright`).
 */

export const MODEL_URL = "/models/couple.glb";
export const MODEL_LIMITS = { bytes: 2 * 1024 * 1024, triangles: 30_000 } as const;

export const RIM_COLOR = 0xff5fa2;
/** How strongly the pink rim glows at the edges (it was 0.9 when the Flyers were all black). */
export const RIM_STRENGTH = 0.45;
export const RIM_KEY = "flyers-rim";
/**
 * The node that holds the whole pair's flying pose, with both people built standing and facing +x under it (in
 * couple.glb too): the forward lean, and in the built-in couple also its small turn towards the camera. Standing upright
 * undoes all of it, so they face her.
 */
export const POSE_NODE = "flying_pose";
const GLB_MAGIC = 0x46546c67; // "glTF", little endian

/* ---------- Look: their own colours with a soft pink rim ---------- */

/** The placeholder couple's colours, matched to `couple.glb`. */
export const PALETTE = {
  herSkin: 0xf0c4a4,
  hisSkin: 0xb98563,
  dress: 0xe8457e,
  hair: 0x1a1416,
  suit: 0x111111,
} as const;

/** Adds the pink Fresnel rim to a standard (or physical) material, in place. */
export function addRim(material: MeshStandardMaterial): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.rimColor = { value: new Color(RIM_COLOR) };
    shader.fragmentShader = shader.fragmentShader
      .replace("void main() {", "uniform vec3 rimColor;\nvoid main() {")
      .replace(
        "#include <emissivemap_fragment>",
        `#include <emissivemap_fragment>
        float rim = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), 3.4);
        totalEmissiveRadiance += rimColor * rim * ${RIM_STRENGTH.toFixed(3)};`,
      );
  };
  material.customProgramCacheKey = () => RIM_KEY;
  return material;
}

/** A flat-coloured matte material with the rim, for the placeholder couple. */
function flat(color: number): MeshStandardMaterial {
  return addRim(new MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, side: DoubleSide }));
}

/* ---------- Placeholder couple ---------- */

const UP = new Vector3(0, 1, 0);

/** A thin cylinder from `a` to `b`, for limbs. */
function limb(a: Vector3, b: Vector3, radius: number, material: Material): Mesh {
  const dir = b.clone().sub(a);
  const mesh = new Mesh(new CylinderGeometry(radius, radius * 0.85, dir.length(), 6, 1), material);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.copy(new Quaternion().setFromUnitVectors(UP, dir.clone().normalize()));
  return mesh;
}

/** A cone from the centre of its base to its apex (the base may be open, for a skirt). */
function cone(base: Vector3, apex: Vector3, radius: number, material: Material, open = false): Mesh {
  const dir = apex.clone().sub(base);
  const mesh = new Mesh(new ConeGeometry(radius, dir.length(), 10, 1, open), material);
  mesh.position.copy(base).add(apex).multiplyScalar(0.5);
  mesh.quaternion.copy(new Quaternion().setFromUnitVectors(UP, dir.clone().normalize()));
  return mesh;
}

/** How far the pair leans forward to fly (radians, about 30 degrees). */
const LEAN = (30 * Math.PI) / 180;
const point = (x: number, y: number, z = 0) => new Vector3(x, y, z);
const Y_AXIS = new Vector3(0, 1, 0);
const Z_AXIS = new Vector3(0, 0, 1);

type Look = { skin: Material; hair: Material; top: Material; legs: Material };

/** One person, built standing (feet at the origin, facing +x); the pair is leaned forward together (`POSE_NODE`). */
function person(name: string, long: boolean, look: Look): Group {
  const body = new Group();
  body.name = `${name}-body`;

  // Torso, neck and head.
  body.add(limb(point(0, 0.46), point(0, 0.8), long ? 0.065 : 0.08, look.top));
  const head = new Mesh(new SphereGeometry(0.078, 10, 8), look.skin);
  head.name = `${name}_head`;
  head.position.set(0.012, 0.9, 0);
  body.add(head);

  // Legs in mid-stride, joined to the hips.
  body.add(limb(point(0, 0.47, 0.04), point(0.13, 0.02, 0.045), 0.036, look.legs));
  body.add(limb(point(0, 0.47, -0.04), point(-0.15, 0.04, -0.045), 0.036, look.legs));

  if (long) {
    // Long hair streaming back behind her, and a dress blown out behind.
    body.add(cone(point(-0.045, 0.91), point(-0.42, 0.74), 0.085, look.hair));
    const cap = new Mesh(new SphereGeometry(0.083, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.62), look.hair);
    cap.position.set(-0.002, 0.915, 0);
    body.add(cap);
    body.add(cone(point(-0.16, 0.2), point(0.0, 0.6), 0.19, look.top, true));
  } else {
    // His hair is short: just a cap.
    const cap = new Mesh(new SphereGeometry(0.086, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.55), look.hair);
    cap.position.set(0.0, 0.917, 0);
    body.add(cap);
  }
  return body;
}

export function buildPlaceholderCouple(): Group {
  const hair = flat(PALETTE.hair);
  const suit = flat(PALETTE.suit);
  const dress = flat(PALETTE.dress);
  const herSkin = flat(PALETTE.herSkin);
  const hisSkin = flat(PALETTE.hisSkin);
  const couple = new Group();
  couple.name = "couple";

  const her = new Group();
  her.name = "her";
  her.position.set(-0.02, 0, 0.19);
  her.add(person("her", true, { skin: herSkin, hair, top: dress, legs: herSkin }));

  const him = new Group();
  him.name = "him";
  him.position.set(0.1, 0.03, -0.19);
  him.scale.setScalar(1.06);
  him.add(person("him", false, { skin: hisSkin, hair, top: suit, legs: suit }));

  // Both stand under the one node that leans the pair forward to fly, so the Celebration can stand them upright.
  const pose = new Group();
  pose.name = POSE_NODE;
  pose.rotation.z = -LEAN; // leaning forward = towards +x
  // (The arms below are built in this frame, before the pose also takes the pair's turn towards the camera.)
  pose.add(her, him);
  couple.add(pose);
  couple.updateMatrixWorld(true);

  // Arms: the inner ones meet in the middle (holding hands); the outer ones sweep back. Hers are bare, his are sleeved.
  // They are built in the standing frame; the reach of each arm is given as it looks in flight, so turn it back by the lean.
  const inFlight = (x: number, y: number, z = 0) => point(x, y, z).applyAxisAngle(Z_AXIS, LEAN);
  const shoulderOf = (g: Group, dz: number) => pose.worldToLocal(g.children[0].localToWorld(new Vector3(0, 0.78, dz)));
  const herInner = shoulderOf(her, -0.07);
  const himInner = shoulderOf(him, 0.07);
  const hands = herInner.clone().add(himInner).multiplyScalar(0.5).add(inFlight(0.03, -0.2));
  pose.add(limb(herInner, hands, 0.026, herSkin));
  pose.add(limb(himInner, hands, 0.026, suit));
  const herOuter = shoulderOf(her, 0.07);
  pose.add(limb(herOuter, herOuter.clone().add(inFlight(-0.2, -0.22, 0.06)), 0.026, herSkin));
  const himOuter = shoulderOf(him, -0.07);
  pose.add(limb(himOuter, himOuter.clone().add(inFlight(-0.2, -0.22, -0.06)), 0.026, suit));

  // Turn the pair a little towards the camera so two people read in flight, instead of one silhouette hiding the other.
  // It is part of the flying pose (turn, then lean), so standing upright faces them straight at her again.
  pose.quaternion.premultiply(new Quaternion().setFromAxisAngle(Y_AXIS, -0.45));
  return normalize(couple);
}

/* ---------- Standing upright, for the Celebration ---------- */

const UPRIGHT = new Quaternion();
/** Each model's pose node and the turn it flies with, found once (a model without the node is remembered as null). */
const poses = new WeakMap<Object3D, { node: Object3D; flying: Quaternion } | null>();

function poseOf(model: Object3D) {
  let entry = poses.get(model);
  if (entry === undefined) {
    const node = model.getObjectByName(POSE_NODE);
    entry = node ? { node, flying: node.quaternion.clone() } : null;
    poses.set(model, entry);
  }
  return entry;
}

/**
 * Undoes the Flyers' lean by `amount`: 0 is the flying pose, 1 stands both people upright. Their hair and skirt still
 * stream back and their legs stay swept back a little, so standing they read as hovering in a breeze. A model with no
 * `flying_pose` node (a future couple.glb, say) is left exactly as it was loaded.
 */
export function standUpright(model: Object3D, amount: number): void {
  const pose = poseOf(model);
  if (!pose) return;
  pose.node.quaternion.copy(pose.flying).slerp(UPRIGHT, Math.min(1, Math.max(0, amount)));
}

/**
 * The couple standing upright, measured in the units of the model's parent (the Flyers' rig): how tall they are, head to
 * shoes; the height of the floor under their shoes; the upright line through their middle (half way between her and
 * him), which they spin about; and how far any part of them (her streaming hair, say) reaches out from that line.
 */
export type Stance = { height: number; floor: number; axis: { x: number; z: number }; reach: number };

/** Measures the couple standing (see `Stance`), then leaves them in whatever pose they were in. Measures every vertex, so call it once, at load. */
export function measureStance(model: Object3D): Stance {
  const pose = poseOf(model);
  const was = pose?.node.quaternion.clone();
  standUpright(model, 1);
  model.updateMatrixWorld(true);
  const toParent = model.parent ? model.parent.matrixWorld.clone().invert() : new Matrix4();
  const matrix = new Matrix4();
  const v = new Vector3();
  const eachVertex = (fn: (p: Vector3) => void) =>
    model.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      const positions = (o.geometry as BufferGeometry).getAttribute("position");
      if (!positions) return;
      matrix.multiplyMatrices(toParent, o.matrixWorld);
      for (let i = 0; i < positions.count; i++) fn(v.fromBufferAttribute(positions, i).applyMatrix4(matrix));
    });

  const box = new Box3();
  eachVertex((p) => box.expandByPoint(p));
  const at = (name: string) => {
    const o = model.getObjectByName(name);
    return o ? o.getWorldPosition(new Vector3()).applyMatrix4(toParent) : null;
  };
  const her = at("her");
  const him = at("him");
  const centre = box.isEmpty() ? new Vector3() : box.getCenter(new Vector3());
  const axis = her && him ? { x: (her.x + him.x) / 2, z: (her.z + him.z) / 2 } : { x: centre.x, z: centre.z };
  let reach = 0;
  eachVertex((p) => {
    reach = Math.max(reach, Math.hypot(p.x - axis.x, p.z - axis.z));
  });

  if (pose && was) pose.node.quaternion.copy(was);
  model.updateMatrixWorld(true);
  return box.isEmpty() ? { height: 0, floor: 0, axis, reach: 0 } : { height: box.max.y - box.min.y, floor: box.min.y, axis, reach };
}

/* ---------- Loading couple.glb ---------- */

export function countTriangles(root: Object3D): number {
  let total = 0;
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    const g = o.geometry as BufferGeometry;
    total += (g.index ? g.index.count : (g.getAttribute("position")?.count ?? 0)) / 3;
  });
  return total;
}

/** Wraps `model` so it is centred on the origin and one unit tall (or one unit across if it has no height). */
function normalize(model: Object3D): Group {
  const box = new Box3().setFromObject(model);
  const size = box.getSize(new Vector3());
  const centre = box.getCenter(new Vector3());
  const extent = size.y > 1e-6 ? size.y : Math.max(size.x, size.z, 1e-6);
  const wrapper = new Group();
  wrapper.name = model.name;
  model.position.sub(centre);
  wrapper.add(model);
  wrapper.scale.setScalar(1 / extent);
  wrapper.updateMatrixWorld(true);
  return wrapper;
}

/** Frees the GPU memory of everything under `root` (geometries, materials). */
export function disposeObject(root: Object3D): void {
  const materials = new Set<Material>();
  root.traverse((o) => {
    if (!(o instanceof Mesh)) return;
    (o.geometry as BufferGeometry).dispose();
    for (const m of materialsOf(o)) materials.add(m);
  });
  for (const m of materials) disposeMaterial(m);
}

const materialsOf = (mesh: Mesh): Material[] => (Array.isArray(mesh.material) ? mesh.material : [mesh.material]);

/** Frees a material and any textures it holds (a loaded model's colour map, say). */
function disposeMaterial(material: Material): void {
  for (const value of Object.values(material)) if (value instanceof Texture) value.dispose();
  material.dispose();
}

type FetchLike = (url: string) => Promise<{ ok: boolean; arrayBuffer(): Promise<ArrayBuffer> }>;

export type LoadedCouple = { model: Object3D; source: "glb" | "placeholder" };

/**
 * Tries `couple.glb`; any problem (missing, wrong type, too big, corrupt, over budget) quietly gives the placeholder.
 * A loaded model keeps its own materials and colours; each standard one gets the pink rim.
 */
export async function loadCouple(options: { fetchFn?: FetchLike; url?: string } = {}): Promise<LoadedCouple> {
  const { fetchFn = (u: string) => fetch(u), url = MODEL_URL } = options;
  const fallback = (): LoadedCouple => ({ model: buildPlaceholderCouple(), source: "placeholder" });

  try {
    const res = await fetchFn(url);
    if (!res.ok) return fallback();
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength > MODEL_LIMITS.bytes || bytes.byteLength < 12) return fallback();
    if (new DataView(bytes).getUint32(0, true) !== GLB_MAGIC) return fallback();

    const gltf = await new GLTFLoader().parseAsync(bytes, "");
    const scene = gltf.scene;
    const triangles = countTriangles(scene);
    if (triangles > MODEL_LIMITS.triangles || triangles === 0) {
      disposeObject(scene);
      return fallback();
    }

    const rimmed = new Set<Material>();
    scene.traverse((o) => {
      if (!(o instanceof Mesh)) return;
      for (const m of materialsOf(o)) {
        // Only standard materials have the emissive slot the rim is added to (an unlit one is left as it is).
        if (m instanceof MeshStandardMaterial && !rimmed.has(m)) addRim(m);
        rimmed.add(m);
      }
    });
    return { model: normalize(scene), source: "glb" };
  } catch {
    return fallback();
  }
}
