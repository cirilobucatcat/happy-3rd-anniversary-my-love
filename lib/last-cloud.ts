import { Mesh, MeshBasicMaterial, OrthographicCamera, PlaneGeometry, Scene, Sprite, SpriteMaterial } from "three";
import { createPuffTexture } from "@/lib/cloud-layer";
import { LAST_CLOUD, type CelebrationView } from "@/lib/celebration";

/**
 * The last Cloud: the one the Flyers rise into between the Letter and the Celebration. Like every Cloud pass it veils
 * them while the world changes, but this time the whole world changes (the Sky, the camera, their pose), so it must
 * cover the whole screen. It is drawn over everything else, in a flat view of its own (screen height is 2 units, width
 * twice the screen's width-to-height ratio), from the same soft puffs as the Sky's Clouds.
 *
 * Its puffs gather from the top of the screen down while the Flyers rise into it, a solid cover of the same colour
 * fills the gaps around its heart, and then the puffs drift apart from the middle outwards, so the couple standing in
 * the Celebration comes clear first and the edges last. Its colour turns from the Sky's rose to a pale blush while it
 * is solid, so it thins away into the light-blush backdrop.
 */

/** Puffs across and down the screen, and how big each is next to the spacing between them. */
const COLUMNS = 5;
const ROWS = 6;
const OVERLAP = 1.9;
/** The colour it ends: a pale blush, close to the Celebration's backdrop (0 to 1 RGB, as the Clouds' tints are). */
export const BLUSH: readonly [number, number, number] = [1, 0.92, 0.94];

function hash(i: number, k: number): number {
  const s = Math.sin(i * 37.719 + k * 11.131 + 0.5) * 24634.6345;
  return s - Math.floor(s);
}

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const smooth = (t: number) => {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
};

export type LastCloud = {
  /** Its own little world, drawn with its own flat camera after everything else. */
  readonly scene: Scene;
  readonly camera: OrthographicCamera;
  resize(aspect: number): void;
  /** Shapes the Cloud for this moment and tints it (`sky` is the Sky's Cloud tint here). Returns whether any of it is showing. */
  update(view: Pick<CelebrationView, "cloud" | "veil">, sky: readonly [number, number, number]): boolean;
  dispose(): void;
};

export function createLastCloud(): LastCloud {
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, -10, 10);
  const texture = createPuffTexture();

  // The solid cover, filling every gap between puffs around the Cloud's heart.
  const cover = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false }));
  cover.renderOrder = -1;
  scene.add(cover);

  const puffs = Array.from({ length: COLUMNS * ROWS }, (_, i) => {
    const sprite = new Sprite(new SpriteMaterial({ map: texture, transparent: true, depthTest: false, depthWrite: false, fog: false, toneMapped: false }));
    scene.add(sprite);
    const column = i % COLUMNS;
    const row = Math.floor(i / COLUMNS);
    // Where it sits, as a share of the screen (-1 to 1 each way), a little jittered, reaching past the edges.
    const u = ((column + 0.5) / COLUMNS) * 2 - 1 + (hash(i, 0) - 0.5) * 0.25;
    const v = ((row + 0.5) / ROWS) * 2 - 1 + (hash(i, 1) - 0.5) * 0.2;
    return {
      sprite,
      u: u * 1.15,
      v: v * 1.15,
      /** When it forms (0 first, 1 last): the top of the screen first. */
      forms: 0.75 * (1 - (v + 1) / 2) + 0.25 * hash(i, 2),
      /** When it clears (0 first, 1 last): the middle of the screen first. */
      clears: 0.75 * Math.min(1, Math.hypot(u, v) / Math.SQRT2) + 0.25 * hash(i, 3),
      size: 0.85 + 0.3 * hash(i, 4),
    };
  });

  let aspect = 1;

  return {
    scene,
    camera,

    resize(next) {
      aspect = next;
      camera.left = -aspect;
      camera.right = aspect;
      camera.updateProjectionMatrix();
    },

    update(view, sky) {
      const u = view.cloud;
      if (u <= 0 || u >= 1) return false;
      const C = LAST_CLOUD;
      const form = clamp01(u / C.coverFrom);
      const clear = clamp01((u - C.coverTo) / (1 - C.coverTo));
      // Rose while it gathers, blush by the time it thins: the change happens while it is solid.
      const turn = smooth((u - (C.coverFrom - C.rampIn)) / (C.coverTo + C.rampOut - (C.coverFrom - C.rampIn)));
      const r = sky[0] + (BLUSH[0] - sky[0]) * turn;
      const g = sky[1] + (BLUSH[1] - sky[1]) * turn;
      const b = sky[2] + (BLUSH[2] - sky[2]) * turn;

      cover.scale.set(2 * aspect, 2, 1);
      const coverMaterial = cover.material as MeshBasicMaterial;
      coverMaterial.color.setRGB(r, g, b);
      coverMaterial.opacity = view.veil;
      cover.visible = view.veil > 0.002;

      const cellWidth = (2 * aspect) / COLUMNS;
      const cellHeight = 2 / ROWS;
      const spacing = Math.max(cellWidth, cellHeight);
      let showing = cover.visible;
      for (const puff of puffs) {
        const formed = smooth((form - 0.55 * puff.forms) / 0.45);
        const gone = smooth((clear - 0.55 * puff.clears) / 0.45);
        const alpha = 0.95 * formed * (1 - gone);
        const material = puff.sprite.material as SpriteMaterial;
        material.opacity = alpha;
        material.color.setRGB(r, g, b);
        puff.sprite.visible = alpha > 0.002;
        if (!puff.sprite.visible) continue;
        showing = true;
        // It settles down into place as it forms, and drifts outwards and swells as it clears.
        const out = 0.45 * gone;
        const size = OVERLAP * spacing * puff.size * (0.7 + 0.3 * formed + 0.3 * gone);
        puff.sprite.position.set(puff.u * aspect * (1 + out), puff.v * (1 + out) + 0.35 * (1 - formed), 0);
        puff.sprite.scale.set(size, size, 1);
      }
      return showing;
    },

    dispose() {
      for (const puff of puffs) (puff.sprite.material as SpriteMaterial).dispose();
      cover.geometry.dispose();
      (cover.material as MeshBasicMaterial).dispose();
      texture?.dispose();
    },
  };
}
