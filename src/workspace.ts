import { execFile } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { PKG_ROOT, type TemplateCatalogEntry } from "./catalog.js";

const execFileAsync = promisify(execFile);

const PAYLOAD_ROOT = path.join(PKG_ROOT, "templates-payload");
const RULES_SOURCE = path.join(PKG_ROOT, "rules-source");
const ADAPTERS_SOURCE = path.join(PKG_ROOT, "adapters");
const REF_VOICE_SOURCE = path.join(PKG_ROOT, "ref", "ref_voice.mp3");

export interface InstalledTemplateRecord {
  id: string;
  version: string;
  installedAt: string;
  files: Record<string, string>; // relative path -> sha256
}

export interface StudioManifest {
  schemaVersion: "1.0.0";
  createdAt: string;
  updatedAt: string;
  agentTargets: string[];
  ttsProvider: string;
  templates: Record<string, InstalledTemplateRecord>;
}

function sha256File(filePath: string): string {
  const hash = crypto.createHash("sha256");
  hash.update(fs.readFileSync(filePath));
  return hash.digest("hex");
}

function copyDirRecursive(src: string, dst: string): string[] {
  const copied: string[] = [];
  if (!fs.existsSync(src)) {
    throw new Error(`Source directory not found: ${src}`);
  }
  fs.mkdirSync(dst, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    if (entry.name === "__pycache__" || entry.name === ".DS_Store") continue;
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) {
      copied.push(...copyDirRecursive(s, d));
    } else if (entry.isFile()) {
      fs.copyFileSync(s, d);
      copied.push(d);
    }
  }
  return copied;
}

function hashDirectory(baseDir: string, relBase: string): Record<string, string> {
  const hashes: Record<string, string> = {};
  if (!fs.existsSync(baseDir)) return hashes;
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full);
      } else if (entry.isFile()) {
        const rel = path.relative(relBase, full).split(path.sep).join("/");
        hashes[rel] = sha256File(full);
      }
    }
  };
  walk(baseDir);
  return hashes;
}

function loadManifest(targetDir: string): StudioManifest | null {
  const p = path.join(targetDir, ".studio-manifest.json");
  if (!fs.existsSync(p)) return null;
  return JSON.parse(fs.readFileSync(p, "utf8")) as StudioManifest;
}

function saveManifest(targetDir: string, manifest: StudioManifest): void {
  manifest.updatedAt = new Date().toISOString();
  fs.writeFileSync(path.join(targetDir, ".studio-manifest.json"), JSON.stringify(manifest, null, 2), "utf8");
}

function generateAgentRulesInDir(targetDir: string, agentTargets: string[]): string[] {
  const corePath = path.join(RULES_SOURCE, "core-principles.md");
  const skillsDir = path.join(RULES_SOURCE, "skills");
  const coreContent = fs.readFileSync(corePath, "utf8");
  const skillFiles = fs.existsSync(skillsDir)
    ? fs.readdirSync(skillsDir).filter((f) => f.endsWith(".md")).sort()
    : [];
  const skills = skillFiles.map((f) => ({
    name: f.replace(/\.md$/, ""),
    content: fs.readFileSync(path.join(skillsDir, f), "utf8"),
  }));
  const banner = "<!-- AUTO-GENERATED FROM Namdareun AI rules-source/ (SSOT). -->\n\n";
  const skillListMd = skills.map((s) => `- \`${s.name}\``).join("\n");
  const written: string[] = [];

  const writeRel = (rel: string, content: string) => {
    const abs = path.join(targetDir, rel);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, "utf8");
    written.push(rel);
  };

  if (agentTargets.includes("antigravity") || agentTargets.includes("codex")) {
    writeRel("AGENTS.md", `${banner}${coreContent}\n## 포함된 스킬 (${skills.length}종)\n${skillListMd}\n`);
    for (const s of skills) {
      writeRel(path.join(".agents", "skills", s.name, "SKILL.md"), `${banner}${s.content}`);
    }
  }
  if (agentTargets.includes("claude")) {
    writeRel("CLAUDE.md", `${banner}${coreContent}\n## Claude Code 스킬 (${skills.length}종)\n${skillListMd}\n`);
    for (const s of skills) {
      writeRel(path.join(".claude", "commands", `${s.name}.md`), `${banner}${s.content}`);
    }
  }
  return written;
}

function writeStarterFiles(targetDir: string): void {
  const pkgPath = path.join(targetDir, "package.json");
  if (!fs.existsSync(pkgPath)) {
    fs.writeFileSync(
      pkgPath,
      JSON.stringify(
        {
          name: "namdareun-remotion-studio",
          version: "0.1.0",
          private: true,
          scripts: {
            dev: "remotion studio src/index.ts",
            build: "remotion bundle src/index.ts",
            typecheck: "tsc --noEmit",
            render: "remotion render src/index.ts",
            still: "remotion still src/index.ts",
          },
          dependencies: {
            "@react-three/fiber": "^9.1.2",
            "@remotion/cli": "^4.0.286",
            "@remotion/media-utils": "^4.0.286",
            "@remotion/three": "^4.0.286",
            "@remotion/transitions": "^4.0.286",
            react: "^19.0.0",
            "react-dom": "^19.0.0",
            remotion: "^4.0.286",
            three: "^0.175.0",
          },
          devDependencies: {
            "@types/react": "^19.0.0",
            "@types/three": "^0.175.0",
            typescript: "^5.8.2",
          },
          pnpm: {
            onlyBuiltDependencies: ["esbuild"],
          },
        },
        null,
        2,
      ),
      "utf8",
    );
  }

  const tsconfigPath = path.join(targetDir, "tsconfig.json");
  if (!fs.existsSync(tsconfigPath)) {
    fs.writeFileSync(
      tsconfigPath,
      JSON.stringify(
        {
          compilerOptions: {
            target: "ES2022",
            module: "ESNext",
            moduleResolution: "bundler",
            jsx: "react-jsx",
            strict: true,
            esModuleInterop: true,
            skipLibCheck: true,
            resolveJsonModule: true,
          },
          include: ["src/**/*"],
        },
        null,
        2,
      ),
      "utf8",
    );
  }

  const indexPath = path.join(targetDir, "src", "index.ts");
  if (!fs.existsSync(indexPath)) {
    fs.mkdirSync(path.dirname(indexPath), { recursive: true });
    fs.writeFileSync(
      indexPath,
      `import { registerRoot } from "remotion";\nimport { RemotionRoot } from "./Root";\nregisterRoot(RemotionRoot);\n`,
      "utf8",
    );
  }

  const rootPath = path.join(targetDir, "src", "Root.tsx");
  if (!fs.existsSync(rootPath)) {
    fs.writeFileSync(
      rootPath,
      `import React from "react";\nexport const RemotionRoot: React.FC = () => {\n  return <></>;\n};\n`,
      "utf8",
    );
  }

  const readmePath = path.join(targetDir, "README.md");
  if (!fs.existsSync(readmePath)) {
    fs.writeFileSync(
      readmePath,
      `# Namdareun AI Studio Workspace\n\n- 목소리 변경: **원하는 목소리로 바꾸려면 \`ref/ref_voice.mp3\`만 교체하면 됩니다.**\n- 빠른 실행: \`pnpm install && pnpm dev\`\n`,
      "utf8",
    );
  }
}

async function installTemplateFiles(tpl: TemplateCatalogEntry, dstTpl: string): Promise<"remote_r2" | "bundled_local"> {
  if (tpl.bundleUrl) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 15_000);
      const res = await fetch(tpl.bundleUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const buf = Buffer.from(await res.arrayBuffer());
        if (tpl.bundleSha256) {
          const actual = crypto.createHash("sha256").update(buf).digest("hex");
          if (actual !== tpl.bundleSha256) {
            throw new Error(`Bundle SHA-256 mismatch for ${tpl.id}: expected ${tpl.bundleSha256}, got ${actual}`);
          }
        }
        const tmpArchive = path.join(os.tmpdir(), `nam-ai-${tpl.id}-${Date.now()}.tar.gz`);
        fs.writeFileSync(tmpArchive, buf);
        try {
          fs.mkdirSync(dstTpl, { recursive: true });
          await execFileAsync("tar", ["-xzf", tmpArchive, "-C", dstTpl], { timeout: 30_000 });
          return "remote_r2";
        } finally {
          fs.rmSync(tmpArchive, { force: true });
        }
      }
    } catch (err) {
      // If SHA-256 mismatch, rethrow immediately; otherwise fall back to bundled local payload when offline
      if (err instanceof Error && err.message.includes("SHA-256 mismatch")) {
        throw err;
      }
    }
  }

  const srcTpl = path.join(PAYLOAD_ROOT, "templates", tpl.id);
  copyDirRecursive(srcTpl, dstTpl);
  return "bundled_local";
}

export function syncTemplateRegistry(targetDir: string): string[] {
  const templatesDir = path.join(targetDir, "src", "templates");
  const coreDir = path.join(targetDir, "src", "core");
  const registryPath = path.join(coreDir, "registry.ts");

  const entries: Array<{ id: string; exportName: string }> = [];
  if (fs.existsSync(templatesDir)) {
    const dirs = fs
      .readdirSync(templatesDir, { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => d.name)
      .sort();

    for (const id of dirs) {
      const indexTsx = path.join(templatesDir, id, "index.tsx");
      const indexTs = path.join(templatesDir, id, "index.ts");
      const entryFile = fs.existsSync(indexTsx) ? indexTsx : fs.existsSync(indexTs) ? indexTs : null;
      if (!entryFile) continue;

      const content = fs.readFileSync(entryFile, "utf8");
      const match = content.match(/export\s+const\s+([a-z][A-Za-z0-9_]*Template)\s*:\s*TemplateEntry\b/);
      if (!match) continue; // Safely skips non-cartridge templates (e.g. #00 longform-docu)

      entries.push({ id, exportName: match[1] });
    }
  }

  const importLines = entries.map(
    (e) => `import { ${e.exportName} } from "../templates/${e.id}";`,
  );
  const registryLines = entries.map(
    (e) => `  [${e.exportName}.manifest.id]: ${e.exportName},`,
  );

  const registrySource = `${importLines.length ? `${importLines.join("\n")}\n` : ""}import type { ResolveTemplateQuery, ResolveTemplateResult, TemplateEntry } from "./contract";

/**
 * Isolated Template Cartridge Registry (auto-synced to installed templates).
 * Rule: Templates inside src/templates/<id>/ MUST NOT import each other.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const TEMPLATE_REGISTRY: Record<string, TemplateEntry<any>> = {
${registryLines.join("\n")}${registryLines.length ? "\n" : ""}};

export const listTemplates = () => Object.values(TEMPLATE_REGISTRY).map((t) => t.manifest);

export const getTemplateById = (id: string): TemplateEntry | undefined => TEMPLATE_REGISTRY[id];

/**
 * Resolve a template either manually (explicit ID) or automatically by scoring
 * genre and keyword matches against each cartridge's manifest.json.
 */
export const resolveTemplate = (query: ResolveTemplateQuery): ResolveTemplateResult => {
  if (query.template !== "auto") {
    const manual = getTemplateById(query.template);
    if (!manual) {
      throw new Error(
        \`Unknown template "\${query.template}". Available: \${Object.keys(TEMPLATE_REGISTRY).join(", ")}\`
      );
    }
    return {
      entry: manual,
      mode: "manual",
      score: 100,
      reason: \`Manually locked to "\${manual.manifest.id}".\`,
    };
  }

  const genre = (query.genre ?? "").trim().toLowerCase();
  const keywords = (query.keywords ?? []).map((k) => k.trim().toLowerCase()).filter(Boolean);

  let best: ResolveTemplateResult | null = null;

  for (const entry of Object.values(TEMPLATE_REGISTRY)) {
    const { manifest } = entry;
    let score = 0;
    const reasons: string[] = [];

    if (genre && manifest.genres.some((g) => g.toLowerCase() === genre)) {
      score += 50;
      reasons.push(\`primary genre match (\${genre})\`);
    } else if (genre && manifest.secondaryGenres?.some((g) => g.toLowerCase() === genre)) {
      score += 20;
      reasons.push(\`secondary genre match (\${genre})\`);
    }

    const matchedKeywords = keywords.filter((kw) =>
      manifest.keywords.some((mk) => mk.toLowerCase().includes(kw) || kw.includes(mk.toLowerCase()))
    );
    if (matchedKeywords.length > 0) {
      score += matchedKeywords.length * 10;
      reasons.push(\`keywords: \${matchedKeywords.join(", ")}\`);
    }

    if (!best || score > best.score) {
      best = {
        entry,
        mode: "auto",
        score,
        reason: reasons.length > 0 ? reasons.join("; ") : "fallback default",
      };
    }
  }

  if (!best) {
    throw new Error("TEMPLATE_REGISTRY is empty.");
  }
  return best;
};
`;

  fs.mkdirSync(coreDir, { recursive: true });
  fs.writeFileSync(registryPath, registrySource, "utf8");
  return entries.map((e) => e.id);
}

function syncCommonSupportAssets(targetDir: string): void {
  const sfxSrc = path.join(PAYLOAD_ROOT, "public", "sfx");
  const sfxDst = path.join(targetDir, "public", "sfx");
  if (fs.existsSync(sfxSrc) && !fs.existsSync(sfxDst)) {
    copyDirRecursive(sfxSrc, sfxDst);
  }
  const bgmSrc = path.join(PAYLOAD_ROOT, "public", "bgm");
  const bgmDst = path.join(targetDir, "public", "bgm");
  if (fs.existsSync(bgmSrc) && !fs.existsSync(bgmDst)) {
    copyDirRecursive(bgmSrc, bgmDst);
  }
  const validatorSrc = path.join(PAYLOAD_ROOT, "pipeline", "validate_storyboard.py");
  const validatorDst = path.join(targetDir, "pipeline", "validate_storyboard.py");
  if (fs.existsSync(validatorSrc) && !fs.existsSync(validatorDst)) {
    fs.mkdirSync(path.dirname(validatorDst), { recursive: true });
    fs.copyFileSync(validatorSrc, validatorDst);
  }
  copyPipelineScriptIfMissing(targetDir, "bgm_gen.py");
}

function copyPipelineScriptIfMissing(targetDir: string, scriptName: string): void {
  const src = path.join(PAYLOAD_ROOT, "pipeline", scriptName);
  const dst = path.join(targetDir, "pipeline", scriptName);
  if (fs.existsSync(src) && !fs.existsSync(dst)) {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
}

function syncTemplateSupportAssets(targetDir: string, templateId: string): void {
  if (templateId === "vox-collage") {
    const refSrc = path.join(PAYLOAD_ROOT, "ref", "vox-diorama");
    const refDst = path.join(targetDir, "ref", "vox-diorama");
    if (fs.existsSync(refSrc) && !fs.existsSync(refDst)) {
      copyDirRecursive(refSrc, refDst);
    }
    const sharedSrc = path.join(PAYLOAD_ROOT, "public", "shared", "vox-assets");
    const sharedDst = path.join(targetDir, "public", "shared", "vox-assets");
    if (fs.existsSync(sharedSrc) && !fs.existsSync(sharedDst)) {
      copyDirRecursive(sharedSrc, sharedDst);
    }
    copyPipelineScriptIfMissing(targetDir, "vox_asset_lib.py");
  } else if (templateId === "cartoon-explainer") {
    const refSrc = path.join(PAYLOAD_ROOT, "ref", "comic-history");
    const refDst = path.join(targetDir, "ref", "comic-history");
    if (fs.existsSync(refSrc) && !fs.existsSync(refDst)) {
      copyDirRecursive(refSrc, refDst);
    }
    copyPipelineScriptIfMissing(targetDir, "comic_puppet_gen.py");
  } else if (templateId === "map-atlas") {
    copyPipelineScriptIfMissing(targetDir, "map_atlas_prep.py");
  } else if (templateId === "longform-docu") {
    copyPipelineScriptIfMissing(targetDir, "pd_media_fetch.py");
    copyPipelineScriptIfMissing(targetDir, "watch_inspect.py");
    copyPipelineScriptIfMissing(targetDir, "final_qa.py");
  }
}

export async function initStudio(opts: {
  targetDir: string;
  templates: TemplateCatalogEntry[];
  agentTargets?: string[];
  ttsProvider?: string;
}) {
  const targetDir = path.resolve(opts.targetDir);
  const agentTargets = opts.agentTargets?.length ? opts.agentTargets : ["antigravity", "claude", "codex"];
  const ttsProvider = opts.ttsProvider || "qwen3-pinokio";

  fs.mkdirSync(targetDir, { recursive: true });
  writeStarterFiles(targetDir);

  // Copy core contract/registry only if not yet present (never clobber user edits)
  const coreDst = path.join(targetDir, "src", "core");
  if (!fs.existsSync(coreDst)) {
    copyDirRecursive(path.join(PAYLOAD_ROOT, "core"), coreDst);
  }

  // Copy bundled SIL OFL fonts & studio SFX into public/ if not present
  const fontsSrc = path.join(PAYLOAD_ROOT, "public", "fonts");
  const fontsDst = path.join(targetDir, "public", "fonts");
  if (fs.existsSync(fontsSrc) && !fs.existsSync(fontsDst)) {
    copyDirRecursive(fontsSrc, fontsDst);
  }
  syncCommonSupportAssets(targetDir);

  // Copy modular adapters & public ref voice if not present
  const adaptersDst = path.join(targetDir, "adapters");
  if (!fs.existsSync(adaptersDst)) {
    copyDirRecursive(ADAPTERS_SOURCE, adaptersDst);
  }
  const refVoiceDst = path.join(targetDir, "ref", "ref_voice.mp3");
  if (!fs.existsSync(refVoiceDst) && fs.existsSync(REF_VOICE_SOURCE)) {
    fs.mkdirSync(path.dirname(refVoiceDst), { recursive: true });
    fs.copyFileSync(REF_VOICE_SOURCE, refVoiceDst);
  }

  const generatedRules = generateAgentRulesInDir(targetDir, agentTargets);

  const now = new Date().toISOString();
  const manifest: StudioManifest = loadManifest(targetDir) || {
    schemaVersion: "1.0.0",
    createdAt: now,
    updatedAt: now,
    agentTargets,
    ttsProvider,
    templates: {},
  };

  const installed: string[] = [];
  const skippedExisting: string[] = [];

  for (const tpl of opts.templates) {
    const dstTpl = path.join(targetDir, "src", "templates", tpl.id);
    if (fs.existsSync(dstTpl)) {
      skippedExisting.push(tpl.id);
      continue;
    }
    await installTemplateFiles(tpl, dstTpl);
    syncTemplateSupportAssets(targetDir, tpl.id);
    manifest.templates[tpl.id] = {
      id: tpl.id,
      version: tpl.version,
      installedAt: now,
      files: hashDirectory(dstTpl, targetDir),
    };
    installed.push(tpl.id);
  }

  saveManifest(targetDir, manifest);
  const registeredTemplates = syncTemplateRegistry(targetDir);
  return {
    targetDir,
    installedTemplates: installed,
    registeredTemplates,
    skippedExisting,
    generatedRulesCount: generatedRules.length,
    refVoicePath: "ref/ref_voice.mp3",
    manifestPath: ".studio-manifest.json",
  };
}

export async function addTemplate(opts: { targetDir: string; template: TemplateCatalogEntry }) {
  const targetDir = path.resolve(opts.targetDir);
  const dstTpl = path.join(targetDir, "src", "templates", opts.template.id);
  if (fs.existsSync(dstTpl)) {
    return {
      ok: false,
      code: "ALREADY_EXISTS_NO_OVERWRITE",
      message: `템플릿 '${opts.template.id}'가 이미 존재합니다. 사용자가 수정한 파일을 보호하기 위해 자동 덮어쓰기를 차단했습니다. 업데이트가 필요하면 update_template을 사용하세요.`,
    };
  }
  const source = await installTemplateFiles(opts.template, dstTpl);
  syncCommonSupportAssets(targetDir);
  syncTemplateSupportAssets(targetDir, opts.template.id);

  const now = new Date().toISOString();
  const manifest: StudioManifest = loadManifest(targetDir) || {
    schemaVersion: "1.0.0",
    createdAt: now,
    updatedAt: now,
    agentTargets: ["antigravity", "claude", "codex"],
    ttsProvider: "qwen3-pinokio",
    templates: {},
  };
  manifest.templates[opts.template.id] = {
    id: opts.template.id,
    version: opts.template.version,
    installedAt: now,
    files: hashDirectory(dstTpl, targetDir),
  };
  saveManifest(targetDir, manifest);
  const registeredTemplates = syncTemplateRegistry(targetDir);
  return {
    ok: true,
    id: opts.template.id,
    version: opts.template.version,
    source,
    registeredTemplates,
    targetDir,
  };
}

export async function updateTemplate(opts: { targetDir: string; template: TemplateCatalogEntry; backup?: boolean }) {
  const targetDir = path.resolve(opts.targetDir);
  const dstTpl = path.join(targetDir, "src", "templates", opts.template.id);
  if (!fs.existsSync(dstTpl)) {
    throw new Error(`Template '${opts.template.id}' is not installed in ${targetDir}. Use add_template first.`);
  }

  const manifest = loadManifest(targetDir);
  const prevRecord = manifest?.templates[opts.template.id];
  const currentHashes = hashDirectory(dstTpl, targetDir);
  const modifiedFiles: string[] = [];

  if (prevRecord) {
    for (const [rel, curHash] of Object.entries(currentHashes)) {
      if (prevRecord.files[rel] !== curHash) {
        modifiedFiles.push(rel);
      }
    }
  }

  let backupId: string | null = null;
  if (opts.backup !== false) {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    backupId = `${opts.template.id}-${stamp}`;
    const backupDir = path.join(targetDir, ".studio-backups", backupId);
    copyDirRecursive(dstTpl, path.join(backupDir, "files"));
    fs.writeFileSync(
      path.join(backupDir, "backup-meta.json"),
      JSON.stringify(
        {
          backupId,
          templateId: opts.template.id,
          previousVersion: prevRecord?.version || "unknown",
          modifiedFiles,
          createdAt: new Date().toISOString(),
        },
        null,
        2,
      ),
      "utf8",
    );
  }

  fs.rmSync(dstTpl, { recursive: true, force: true });
  const source = await installTemplateFiles(opts.template, dstTpl);
  syncCommonSupportAssets(targetDir);
  syncTemplateSupportAssets(targetDir, opts.template.id);

  const now = new Date().toISOString();
  const nextManifest: StudioManifest = manifest || {
    schemaVersion: "1.0.0",
    createdAt: now,
    updatedAt: now,
    agentTargets: ["antigravity", "claude", "codex"],
    ttsProvider: "qwen3-pinokio",
    templates: {},
  };
  nextManifest.templates[opts.template.id] = {
    id: opts.template.id,
    version: opts.template.version,
    installedAt: now,
    files: hashDirectory(dstTpl, targetDir),
  };
  saveManifest(targetDir, nextManifest);
  syncTemplateRegistry(targetDir);

  return {
    ok: true,
    id: opts.template.id,
    newVersion: opts.template.version,
    source,
    modifiedFilesBackedUp: modifiedFiles,
    backupId,
  };
}

export function rollbackTemplate(opts: { targetDir: string; id: string; backupId?: string }) {
  const targetDir = path.resolve(opts.targetDir);
  const backupsRoot = path.join(targetDir, ".studio-backups");
  if (!fs.existsSync(backupsRoot)) {
    throw new Error(`No backups found in ${backupsRoot}`);
  }

  let chosenBackupId = opts.backupId;
  if (!chosenBackupId) {
    const matching = fs
      .readdirSync(backupsRoot)
      .filter((name) => name.startsWith(`${opts.id}-`))
      .sort()
      .reverse();
    if (matching.length === 0) {
      throw new Error(`No backup found for template '${opts.id}'`);
    }
    chosenBackupId = matching[0];
  }

  const backupFilesDir = path.join(backupsRoot, chosenBackupId, "files");
  if (!fs.existsSync(backupFilesDir)) {
    throw new Error(`Backup directory missing files: ${backupFilesDir}`);
  }

  const dstTpl = path.join(targetDir, "src", "templates", opts.id);
  fs.rmSync(dstTpl, { recursive: true, force: true });
  copyDirRecursive(backupFilesDir, dstTpl);

  const manifest = loadManifest(targetDir);
  if (manifest) {
    const metaPath = path.join(backupsRoot, chosenBackupId, "backup-meta.json");
    const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, "utf8")) : {};
    manifest.templates[opts.id] = {
      id: opts.id,
      version: meta.previousVersion || "restored",
      installedAt: new Date().toISOString(),
      files: hashDirectory(dstTpl, targetDir),
    };
    saveManifest(targetDir, manifest);
  }
  syncTemplateRegistry(targetDir);

  return {
    ok: true,
    id: opts.id,
    restoredBackupId: chosenBackupId,
  };
}

