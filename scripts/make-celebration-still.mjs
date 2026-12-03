// Makes the still picture of the Flyers standing upright that the plain list shows under the Closing line (no WebGL,
// or reduced motion): public/celebration/flyers.png, a transparent PNG.
//
// Run it once, and again whenever public/models/couple.glb changes:
//   npm run make-celebration-still
//
// It renders the couple in a headless browser (Microsoft Edge, Google Chrome or Chromium, whichever it finds; set
// BROWSER_PATH to choose one) with the site's own Flyers code (lib/flyers.ts: the same loading, the same pink rim, the
// same way of standing them upright), lit as the 3D scene lights them, facing her, above a soft round shadow.
// Needs Node 22.18+ (it strips the TypeScript types itself). Nothing leaves this computer: the page is served on 127.0.0.1.
import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import { stripTypeScriptTypes } from "node:module";
import { tmpdir } from "node:os";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, "public", "celebration", "flyers.png");
/** The picture's size in pixels; keep in step with STILL in components/Celebration.tsx. */
const WIDTH = 900;
const HEIGHT = 1200;
const TIMEOUT_MS = 60_000;

const CANDIDATES = [
  process.env.BROWSER_PATH,
  "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
  "/Applications/Chromium.app/Contents/MacOS/Chromium",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "/usr/bin/microsoft-edge",
  "/usr/bin/google-chrome",
  "/usr/bin/chromium",
  "/usr/bin/chromium-browser",
].filter(Boolean);
const browser = CANDIDATES.find((p) => existsSync(p));
if (!browser) {
  console.error("No Edge, Chrome or Chromium found. Set BROWSER_PATH to one and run again.");
  process.exit(1);
}

/** The page: the site's Flyers, standing, facing the camera, over a soft shadow, rendered once and sent back as a PNG. */
const page = `<!doctype html>
<meta charset="utf-8">
<style>html, body { margin: 0; background: transparent; }</style>
<script type="importmap">
{ "imports": {
  "three": "/node_modules/three/build/three.module.js",
  "three/examples/jsm/": "/node_modules/three/examples/jsm/"
} }
</script>
<script type="module">
import * as THREE from "three";
import { RIM_COLOR, loadCouple, measureStance, standUpright } from "/lib/flyers.js";

const report = (kind, body) => fetch("/" + kind, { method: "POST", body });
addEventListener("error", (e) => report("error", String(e.message)));
addEventListener("unhandledrejection", (e) => report("error", String(e.reason && (e.reason.stack || e.reason))));

const W = ${WIDTH}, H = ${HEIGHT};
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(1);
renderer.setSize(W, H);
renderer.setClearColor(0x000000, 0);
document.body.appendChild(renderer.domElement);

// Lit as lib/scene.ts lights the Sky.
const scene = new THREE.Scene();
scene.add(new THREE.AmbientLight(0xffffff, 2.0));
const back = new THREE.DirectionalLight(RIM_COLOR, 2.2);
back.position.set(-3, 3, -5);
scene.add(back);
const key = new THREE.DirectionalLight(0xffffff, 1.8);
key.position.set(-3, 4, 7);
scene.add(key);

// Standing, one unit tall, the upright line through their middle at the origin, facing the camera, hovering a little.
const { model, source } = await loadCouple();
const stance = measureStance(model);
standUpright(model, 1);
model.position.set(-stance.axis.x, -stance.floor, -stance.axis.z);
const rig = new THREE.Group();
rig.add(model);
rig.scale.setScalar(1 / stance.height);
rig.rotation.y = -Math.PI / 2;
rig.position.y = 0.05;
scene.add(rig);

// The soft round shadow on the floor under them, as in the Celebration.
const canvas = document.createElement("canvas");
canvas.width = canvas.height = 256;
const g = canvas.getContext("2d");
const fade = g.createRadialGradient(128, 128, 0, 128, 128, 128);
fade.addColorStop(0, "rgba(115, 33, 69, 0.34)");
fade.addColorStop(0.55, "rgba(115, 33, 69, 0.14)");
fade.addColorStop(1, "rgba(115, 33, 69, 0)");
g.fillStyle = fade;
g.fillRect(0, 0, 256, 256);
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(canvas), transparent: true, depthWrite: false }));
shadow.rotation.x = -Math.PI / 2;
scene.add(shadow);

// Framed head to shoes with room round them, from in front and a little above, so the shadow under them shows (the
// Celebration's own camera is level).
const camera = new THREE.PerspectiveCamera(35, W / H, 0.05, 50);
camera.position.set(0, 0.68, 3.4);
camera.lookAt(0, 0.5, 0);
renderer.render(scene, camera);
await report("done", JSON.stringify({ source, png: renderer.domElement.toDataURL("image/png") }));
</script>`;

const types = { ".js": "text/javascript", ".glb": "model/gltf-binary" };

let settle;
const finished = new Promise((resolve, reject) => (settle = { resolve, reject }));

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://127.0.0.1");
    if (req.method === "POST") {
      const chunks = [];
      for await (const chunk of req) chunks.push(chunk);
      res.end();
      const body = Buffer.concat(chunks).toString();
      if (url.pathname === "/done") settle.resolve(JSON.parse(body));
      else settle.reject(new Error(`The page failed: ${body}`));
      return;
    }
    if (url.pathname === "/") {
      res.writeHead(200, { "content-type": "text/html" }).end(page);
      return;
    }
    if (url.pathname === "/lib/flyers.js") {
      const source = await readFile(path.join(root, "lib", "flyers.ts"), "utf8");
      res.writeHead(200, { "content-type": types[".js"] }).end(stripTypeScriptTypes(source));
      return;
    }
    // Only three.js and the model are served, nothing else from the project.
    const file = url.pathname.startsWith("/node_modules/three/")
      ? path.join(root, url.pathname)
      : url.pathname === "/models/couple.glb"
        ? path.join(root, "public", "models", "couple.glb")
        : null;
    if (!file || !file.startsWith(root) || !existsSync(file)) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "content-type": types[path.extname(file)] ?? "application/octet-stream" }).end(await readFile(file));
  } catch (error) {
    res.writeHead(500).end();
    settle.reject(error);
  }
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();

const profile = await mkdtemp(path.join(tmpdir(), "celebration-still-"));
const child = spawn(
  browser,
  [
    "--headless=new",
    `--user-data-dir=${profile}`,
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-background-networking",
    "--disable-component-update",
    "--disable-sync",
    // WebGL with no graphics card: the software renderer.
    "--use-angle=swiftshader",
    "--enable-unsafe-swiftshader",
    `--window-size=${WIDTH},${HEIGHT}`,
    `http://127.0.0.1:${port}/`,
  ],
  { stdio: "ignore" },
);

const timer = setTimeout(() => settle.reject(new Error(`No picture after ${TIMEOUT_MS / 1000} seconds.`)), TIMEOUT_MS);
try {
  const { source, png } = await finished;
  await mkdir(path.dirname(out), { recursive: true });
  await writeFile(out, Buffer.from(png.replace(/^data:image\/png;base64,/, ""), "base64"));
  console.log(`Wrote ${path.relative(root, out)} (${WIDTH} x ${HEIGHT}) from ${source === "glb" ? "public/models/couple.glb" : "the built-in couple (no usable couple.glb)"} with ${path.basename(browser)}.`);
} catch (error) {
  console.error(error.message ?? error);
  process.exitCode = 1;
} finally {
  clearTimeout(timer);
  child.kill();
  server.close();
  await new Promise((resolve) => setTimeout(resolve, 300)); // let the browser let go of its profile
  await rm(profile, { recursive: true, force: true });
}
