import {
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  InstancedBufferAttribute,
  InstancedMesh,
  LinearSRGBColorSpace,
  Matrix4,
  NormalBlending,
  PlaneGeometry,
  Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";

/**
 * Confetti: the paper pieces and little hearts in hot pink, coral, gold and black that burst out once the Closing line
 * has finished writing, then keep falling gently for as long as she stays in the Celebration (see GLOSSARY.md). Not
 * Stardust.
 *
 * It moves by time, like Stardust's twinkle: every piece is a pure function of the seconds since the burst, so it
 * needs no state of its own. The scroll only says when the burst happens and how strongly it all shows
 * (`CelebrationView.written` and `.confetti`): `stepConfetti` keeps the time since the burst, and forgets it once she
 * has scrolled back far enough for it to fade right out, so coming forward bursts it again.
 *
 * Pieces are placed in the view: `x` and `y` run from -1 to 1 across the screen at the Flyers' depth, and `depth` from
 * -1 (behind them) to 1 (in front), so the scene can hang them round the couple for any screen shape. They are not
 * part of the Flyers, so they do not turn when she spins them.
 */

/** Pieces in all: one instanced mesh, one draw. */
export const CONFETTI_COUNT = 150;
/** Hot pink, coral, gold and black (sRGB). No cream: it would vanish against the light-blush backdrop. */
export const CONFETTI_COLOURS = ["#ff2d8a", "#ff5a5f", "#ffc21a", "#141414"] as const;
/** Every this many pieces, one is a little heart. */
const HEART_EVERY = 12;

/** The burst and the fall, in screen half-widths and half-heights (the view's own units) and seconds. */
const BURST = {
  /** Pieces leave over this long, not all at once, and take this long to fade in. */
  stagger: 0.25,
  fadeIn: 0.08,
  /** They start just off either side, in the lower middle of the screen... */
  fromX: 1.08,
  fromY: -0.25,
  spreadY: 0.5,
  /** ...are thrown up this fast (and up to `upExtra` faster), and air slows them over these many seconds. */
  up: 1.4,
  upExtra: 1.0,
  dragX: 0.7,
  dragY: 0.5,
  /** Then they fall at between `fall` and `fall + fallExtra` a second, swaying `sway` each way. */
  fall: 0.1,
  fallExtra: 0.12,
  sway: 0.06,
  /** Below `bottom` a piece starts again at the top, so the fall never ends. */
  bottom: -1.15,
  top: 1.15,
} as const;

/** Sizes, in Flyer heights: a paper piece is a small oblong, a heart a little larger. */
const SIZE = { paperWidth: 0.055, paperHeight: 0.085, heart: 0.09, vary: 0.4 } as const;

export type ConfettiPiece = {
  /** Across and up the screen, -1 to 1, at the Flyers' depth. */
  x: number;
  y: number;
  /** -1 well behind the Flyers to 1 well in front of them. */
  depth: number;
  /** Turn about x, y and z (radians): the tumble. */
  rotation: [number, number, number];
  shape: "paper" | "heart";
  /** One of CONFETTI_COLOURS. */
  colour: (typeof CONFETTI_COLOURS)[number];
  /** Size in Flyer heights. */
  width: number;
  height: number;
  /** 0 before it has left, fading in to 1. */
  alpha: number;
};

/** A fixed pseudo-random number in [0, 1) for piece `i`, channel `k`, so every piece always looks the same. */
function hash(i: number, k: number): number {
  const s = Math.sin(i * 91.3458 + k * 47.0932 + 3.17) * 43758.5453;
  return s - Math.floor(s);
}

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
};

function colourOf(i: number, heart: boolean): ConfettiPiece["colour"] {
  const r = hash(i, 9);
  if (heart) return r < 0.6 ? CONFETTI_COLOURS[0] : CONFETTI_COLOURS[1];
  return CONFETTI_COLOURS[r < 0.35 ? 0 : r < 0.6 ? 1 : r < 0.85 ? 2 : 3];
}

/** Piece `i`'s tumble about one axis (channel `k`), `t` seconds after it left, between a slow and a fast turn rate. */
function spinOf(i: number, k: number, slow: number, fast: number, t: number): number {
  return hash(i, k) * 2 * Math.PI + (slow + (fast - slow) * hash(i, k + 10)) * t * (hash(i, k + 20) < 0.5 ? -1 : 1);
}

const blankPiece = (): ConfettiPiece => ({ x: 0, y: 0, depth: 0, rotation: [0, 0, 0], shape: "paper", colour: CONFETTI_COLOURS[0], width: 0, height: 0, alpha: 0 });

/** Piece `i`, `seconds` after the burst, written into `out` (so drawing every frame makes no garbage). */
function placePiece(i: number, seconds: number, out: ConfettiPiece): ConfettiPiece {
  const B = BURST;
  const heart = i % HEART_EVERY === HEART_EVERY / 2 - 1;
  const side = i % 2 === 0 ? -1 : 1;
  const tau = seconds - hash(i, 0) * B.stagger;
  const t = Math.max(0, tau);

  // Across: from just off its side towards where it will fall, slowed by the air, with a sway once it is falling.
  const x0 = side * B.fromX;
  const xTo = -1 + 2 * hash(i, 1);
  const sway = B.sway * Math.sin(t * (1.6 + 1.4 * hash(i, 2)) + hash(i, 3) * 2 * Math.PI) * smooth(t / 1.5);
  out.x = x0 + (xTo - x0) * (1 - Math.exp(-t / B.dragX)) + sway;

  // Up: thrown up, slowed by the air until it falls at its own gentle speed; below the bottom it starts again at the top.
  const up = B.up + B.upExtra * hash(i, 4);
  const fall = B.fall + B.fallExtra * hash(i, 5);
  let y = B.fromY + B.spreadY * hash(i, 6) + (up + fall) * B.dragY * (1 - Math.exp(-t / B.dragY)) - fall * t;
  if (y < B.bottom) {
    const span = B.top - B.bottom;
    y = B.bottom + ((((y - B.bottom) % span) + span) % span);
  }
  out.y = y;

  // The tumble: paper flips over and over; a heart turns more gently, so it still reads as a heart.
  if (heart) {
    out.rotation[0] = 0.35 * Math.sin(spinOf(i, 11, 1.2, 2, t));
    out.rotation[1] = spinOf(i, 12, 1.2, 2.2, t);
    out.rotation[2] = 0.3 * Math.sin(spinOf(i, 13, 1, 1.8, t));
  } else {
    out.rotation[0] = spinOf(i, 11, 2, 6, t);
    out.rotation[1] = spinOf(i, 12, 2, 5, t);
    out.rotation[2] = spinOf(i, 13, 1, 3, t);
  }

  const scale = 1 - SIZE.vary / 2 + SIZE.vary * hash(i, 7);
  out.depth = -1 + 2 * hash(i, 8);
  out.shape = heart ? "heart" : "paper";
  out.colour = colourOf(i, heart);
  out.width = (heart ? SIZE.heart : SIZE.paperWidth) * scale;
  out.height = (heart ? SIZE.heart : SIZE.paperHeight) * scale;
  out.alpha = tau <= 0 ? 0 : smooth(tau / B.fadeIn);
  return out;
}

/** Every piece, `seconds` after the burst. Pure: the same time always gives the same pieces. */
export function confettiPieces(seconds: number): ConfettiPiece[] {
  return Array.from({ length: CONFETTI_COUNT }, (_, i) => placePiece(i, seconds, blankPiece()));
}

/**
 * Seconds since the Confetti burst, one frame on: `null` until the Closing line is written, then 0, then counting.
 * Once she has scrolled back far enough for it to have faded right out (`confetti` 0), it is forgotten, so coming
 * forward past the Closing line bursts it again; scrolling back only a little lets it carry on where it was.
 */
export function stepConfetti(since: number | null, view: { written: boolean; confetti: number }, dt: number): number | null {
  if (view.confetti <= 0) return null;
  if (since === null) return view.written ? 0 : null;
  return since + dt;
}

/* ---------- Drawing: one instanced mesh of small planes, each paper or a heart, lit by how much it faces us ---------- */

const vertexShader = /* glsl */ `
attribute vec3 tint;
attribute float shape;
attribute float alpha;
varying vec2 vUv;
varying vec3 vTint;
varying float vShape;
varying float vAlpha;
varying float vFacing;
void main() {
  vUv = uv;
  vTint = tint;
  vShape = shape;
  vAlpha = alpha;
  mat4 placed = modelMatrix;
#ifdef USE_INSTANCING
  placed = placed * instanceMatrix;
#endif
  vec4 world = placed * vec4(position, 1.0);
  // A piece seen face on is bright; turned edge on it darkens, which is what makes paper flutter.
  vec3 n = normalize(mat3(placed) * vec3(0.0, 0.0, 1.0));
  vFacing = abs(dot(n, normalize(cameraPosition - world.xyz)));
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const fragmentShader = /* glsl */ `
uniform float uOpacity;
varying vec2 vUv;
varying vec3 vTint;
varying float vShape;
varying float vAlpha;
varying float vFacing;
void main() {
  if (vShape > 0.5) {
    // A heart: (x^2 + y^2 - 1)^3 - x^2 y^3 <= 0, fitted into the square.
    vec2 q = vec2((vUv.x * 2.0 - 1.0) * 1.2, (vUv.y * 2.0 - 1.0) * 1.25 + 0.15);
    float a = q.x * q.x + q.y * q.y - 1.0;
    if (a * a * a - q.x * q.x * q.y * q.y * q.y > 0.0) discard;
  }
  float a = vAlpha * uOpacity;
  if (a < 0.003) discard;
  gl_FragColor = vec4(vTint * (0.6 + 0.4 * vFacing), a);
}
`;

/** Where the scene hangs the Confetti: round the Flyers, in front of the Celebration camera. */
export type ConfettiFrame = {
  /** The middle of the view at the Flyers' depth (world units), and how far the camera is from it, straight ahead (along -z). */
  centre: readonly [number, number, number];
  distance: number;
  /** Tangent of half the camera's vertical field of view, and the screen's width-to-height ratio. */
  tanHalfFov: number;
  aspect: number;
  /** The Flyers' height in world units: the pieces are sized from it, and spread this many heights in front and behind. */
  unit: number;
};

/** How far in front of and behind the Flyers the pieces spread, in Flyer heights, but never nearer the camera than half the way. */
const DEPTH_REACH = 1.5;

export type Confetti = {
  readonly mesh: InstancedMesh;
  /** Whether anything is showing now; the scene draws the mesh only then. */
  readonly showing: boolean;
  /** Places every piece `since` seconds after the burst (null: not burst), at this overall strength (0 to 1). */
  update(since: number | null, opacity: number, frame: ConfettiFrame): void;
  dispose(): void;
};

export function createConfetti(): Confetti {
  const geometry = new PlaneGeometry(1, 1);
  const tint = new InstancedBufferAttribute(new Float32Array(CONFETTI_COUNT * 3), 3);
  const shape = new InstancedBufferAttribute(new Float32Array(CONFETTI_COUNT), 1);
  const alpha = new InstancedBufferAttribute(new Float32Array(CONFETTI_COUNT), 1);
  alpha.setUsage(DynamicDrawUsage);
  geometry.setAttribute("tint", tint);
  geometry.setAttribute("shape", shape);
  geometry.setAttribute("alpha", alpha);

  // Colour and shape never change, so they are written once.
  const colour = new Color();
  confettiPieces(0).forEach((piece, i) => {
    colour.setStyle(piece.colour, LinearSRGBColorSpace); // taken as written: the shader writes these values straight out, like Stardust's
    tint.setXYZ(i, colour.r, colour.g, colour.b);
    shape.setX(i, piece.shape === "heart" ? 1 : 0);
  });

  const material = new ShaderMaterial({
    uniforms: { uOpacity: { value: 1 } },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthTest: true,
    depthWrite: false,
    blending: NormalBlending,
    // Two-sided: paper shows both faces as it tumbles.
    side: DoubleSide,
  });

  const mesh = new InstancedMesh(geometry, material, CONFETTI_COUNT);
  mesh.name = "confetti";
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  // The pieces are placed by their matrices, far from the mesh's own origin: never cull the whole mesh.
  mesh.frustumCulled = false;
  mesh.visible = false;

  const matrix = new Matrix4();
  const at = new Vector3();
  const turn = new Quaternion();
  const euler = new Euler();
  const size = new Vector3();
  const piece = blankPiece();
  let showing = false;

  return {
    mesh,

    get showing() {
      return showing;
    },

    update(since, opacity, frame) {
      showing = since !== null && opacity > 0.004;
      if (!showing) return;
      material.uniforms.uOpacity.value = Math.min(1, opacity);
      const [cx, cy, cz] = frame.centre;
      const reach = Math.min(DEPTH_REACH * frame.unit, 0.5 * frame.distance);
      for (let i = 0; i < CONFETTI_COUNT; i++) {
        placePiece(i, since!, piece);
        // Nearer the camera the view is narrower, so a piece is placed by its share of the view at its own depth.
        const near = piece.depth * reach;
        const halfHeight = (frame.distance - near) * frame.tanHalfFov;
        at.set(cx + piece.x * halfHeight * frame.aspect, cy + piece.y * halfHeight, cz + near);
        turn.setFromEuler(euler.set(piece.rotation[0], piece.rotation[1], piece.rotation[2]));
        size.set(piece.width * frame.unit, piece.height * frame.unit, 1);
        mesh.setMatrixAt(i, matrix.compose(at, turn, size));
        alpha.setX(i, piece.alpha);
      }
      mesh.instanceMatrix.needsUpdate = true;
      alpha.needsUpdate = true;
    },

    dispose() {
      geometry.dispose();
      material.dispose();
      mesh.dispose();
    },
  };
}
