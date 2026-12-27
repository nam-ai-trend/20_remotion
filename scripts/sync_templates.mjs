#!/usr/bin/env node
/**
 * Sync clean Remotion core & 7 Template Cartridges from the parent workspace
 * into `templates-payload/` for local/offline studio scaffolding.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PKG_ROOT = path.resolve(__dirname, "..");
const REPO_ROOT = path.resolve(PKG_ROOT, "..", "..");
const PAYLOAD_ROOT = path.join(PKG_ROOT, "templates-payload");

const TEMPLATE_IDS = [
  "cartoon-explainer",
  "vox-collage",
  "map-atlas",
  "kinetic-typo",
  "tablet-sketch",
  "pen-and-wash",
  "ambient-loop",
];

function copyDir(src, dst, excludeDirs = new Set()) {
  if (!fs.existsSync(src)) {
    throw new Error(`Source directory not found: ${src}`);
  }
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === ".DS_Store" || excludeDirs.has(entry.name)) continue;
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDir(s, d, excludeDirs);
    } else if (entry.isFile()) {
      fs.copyFileSync(s, d);
    }
  }
}

// Sync only managed paths so standalone cartridges (e.g. #00 longform-docu) are preserved.
fs.mkdirSync(PAYLOAD_ROOT, { recursive: true });
fs.rmSync(path.join(PAYLOAD_ROOT, "core"), { recursive: true, force: true });
copyDir(path.join(REPO_ROOT, "src", "core"), path.join(PAYLOAD_ROOT, "core"));
for (const id of TEMPLATE_IDS) {
  const dst = path.join(PAYLOAD_ROOT, "templates", id);
  fs.rmSync(dst, { recursive: true, force: true });
  copyDir(path.join(REPO_ROOT, "src", "templates", id), dst);
}
fs.rmSync(path.join(PAYLOAD_ROOT, "public", "fonts"), { recursive: true, force: true });
copyDir(path.join(REPO_ROOT, "public", "fonts"), path.join(PAYLOAD_ROOT, "public", "fonts"));

// Sync shared SFX, bundled CC0 BGM, shared textures/cutouts, and template style reference packs
const EXTRA_ASSET_DIRS = [
  { src: path.join(REPO_ROOT, "public", "sfx"), dst: path.join(PAYLOAD_ROOT, "public", "sfx") },
  { src: path.join(REPO_ROOT, "public", "bgm"), dst: path.join(PAYLOAD_ROOT, "public", "bgm") },
  { src: path.join(REPO_ROOT, "public", "shared", "vox-assets"), dst: path.join(PAYLOAD_ROOT, "public", "shared", "vox-assets") },
  { src: path.join(REPO_ROOT, "ref", "vox-diorama"), dst: path.join(PAYLOAD_ROOT, "ref", "vox-diorama"), exclude: new Set(["rea_analysis"]) },
  { src: path.join(REPO_ROOT, "ref", "comic-history"), dst: path.join(PAYLOAD_ROOT, "ref", "comic-history"), exclude: new Set(["rea_analysis", "comic-history.mp4"]) },
];
for (const { src, dst, exclude } of EXTRA_ASSET_DIRS) {
  if (fs.existsSync(src)) {
    fs.rmSync(dst, { recursive: true, force: true });
    copyDir(src, dst, exclude || new Set());
  }
}

// Sync pre-render validators & template-specific pipeline scripts into templates-payload/pipeline/
const PIPELINE_SCRIPTS = [
  "validate_storyboard.py",
  "bgm_gen.py",
  "vox_asset_lib.py",
  "map_atlas_prep.py",
  "comic_puppet_gen.py",
  "pd_media_fetch.py",
  "watch_inspect.py",
  "final_qa.py",
];
for (const scriptName of PIPELINE_SCRIPTS) {
  const scriptSrc = path.join(REPO_ROOT, "pipeline", scriptName);
  const scriptDst = path.join(PAYLOAD_ROOT, "pipeline", scriptName);
  if (fs.existsSync(scriptSrc)) {
    fs.mkdirSync(path.dirname(scriptDst), { recursive: true });
    fs.copyFileSync(scriptSrc, scriptDst);
  }
}

// Auto-register synced OFL fonts, CC0/procedural SFX, and style reference assets in ASSET_LICENSE_MANIFEST.json
const manifestPath = path.join(PKG_ROOT, "ASSET_LICENSE_MANIFEST.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const preservedAssets = manifest.assets.filter(
  (a) =>
    !a.path.startsWith("templates-payload/public/") &&
    !a.path.startsWith("templates-payload/ref/"),
);

function sha256(filePath) {
  const h = crypto.createHash("sha256");
  h.update(fs.readFileSync(filePath));
  return h.digest("hex");
}

function collectFiles(dir) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === ".DS_Store") continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...collectFiles(full));
    else if (e.isFile()) out.push(full);
  }
  return out;
}

const MEDIA_EXTS = new Set([".mp3", ".wav", ".ogg", ".flac", ".mp4", ".webm", ".mov", ".png", ".jpg", ".jpeg", ".webp", ".ttf", ".otf", ".woff", ".woff2"]);

const registerDir = (dir, meta) => {
  const files = collectFiles(dir).filter((f) => MEDIA_EXTS.has(path.extname(f).toLowerCase())).sort();
  for (const f of files) {
    const rel = path.relative(PKG_ROOT, f).split(path.sep).join("/");
    preservedAssets.push({
      path: rel,
      sha256: sha256(f),
      ...meta,
    });
  }
  return files.length;
};

const fontCount = registerDir(path.join(PAYLOAD_ROOT, "public", "fonts"), {
  source: "Google Fonts / Pretendard / IBM Plex (Open Source Typography)",
  license: "SIL OFL 1.1",
  commercialUseAllowed: true,
  redistributable: true,
});
const sfxCount = registerDir(path.join(PAYLOAD_ROOT, "public", "sfx"), {
  source: "Namdareun AI procedural / CC0 studio SFX library",
  license: "CC0 1.0 Universal",
  commercialUseAllowed: true,
  redistributable: true,
});
const bgmCount = registerDir(path.join(PAYLOAD_ROOT, "public", "bgm"), {
  source: "Namdareun AI procedural / CC0 studio ambient BGM library",
  license: "CC0 1.0 Universal",
  commercialUseAllowed: true,
  redistributable: true,
});
const sharedCount = registerDir(path.join(PAYLOAD_ROOT, "public", "shared"), {
  source: "Namdareun AI original paper textures (vox-diorama)",
  license: "CC0 1.0 Universal",
  commercialUseAllowed: true,
  redistributable: true,
});
const refCount = registerDir(path.join(PAYLOAD_ROOT, "ref"), {
  source: "Namdareun AI original style reference sheets (vox-diorama, comic-history)",
  license: "MIT (Namdareun AI Original)",
  commercialUseAllowed: true,
  redistributable: true,
});

manifest.assets = preservedAssets;
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log(
  `Synced core + ${TEMPLATE_IDS.length} cartridges + ${fontCount} OFL fonts + ${sfxCount} SFX + ${bgmCount} CC0 BGM + ${sharedCount} shared textures + ${refCount} style refs into ${PAYLOAD_ROOT}`,
);

