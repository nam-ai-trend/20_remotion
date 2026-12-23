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

function copyDir(src, dst) {
  if (!fs.existsSync(src)) {
    throw new Error(`Source directory not found: ${src}`);
  }
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copyDir(s, d);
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

// Auto-register synced OFL fonts in ASSET_LICENSE_MANIFEST.json for prepublish_audit.py
const manifestPath = path.join(PKG_ROOT, "ASSET_LICENSE_MANIFEST.json");
const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
const nonFontAssets = manifest.assets.filter((a) => !a.path.startsWith("templates-payload/public/fonts/"));

function sha256(filePath) {
  const h = crypto.createHash("sha256");
  h.update(fs.readFileSync(filePath));
  return h.digest("hex");
}

function collectFiles(dir) {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...collectFiles(full));
    else if (e.isFile()) out.push(full);
  }
  return out;
}

const fontFiles = collectFiles(path.join(PAYLOAD_ROOT, "public", "fonts")).sort();
for (const f of fontFiles) {
  const rel = path.relative(PKG_ROOT, f).split(path.sep).join("/");
  nonFontAssets.push({
    path: rel,
    sha256: sha256(f),
    source: "Google Fonts / Pretendard / IBM Plex (Open Source Typography)",
    license: "SIL OFL 1.1",
    commercialUseAllowed: true,
    redistributable: true,
  });
}
manifest.assets = nonFontAssets;
fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + "\n", "utf8");
console.log(`Synced core + ${TEMPLATE_IDS.length} cartridges + ${fontFiles.length} OFL fonts into ${PAYLOAD_ROOT}`);

