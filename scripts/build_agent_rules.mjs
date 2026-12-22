#!/usr/bin/env node
/**
 * Generate Antigravity, Claude Code, and Codex instruction & skill files
 * from the single source of truth in `rules-source/`.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PKG_ROOT = path.resolve(__dirname, "..");

function parseArgs(argv) {
  const args = {
    sourceDir: path.join(PKG_ROOT, "rules-source"),
    outDir: path.join(PKG_ROOT, "generated-rules"),
    targets: ["antigravity", "claude", "codex"],
  };
  for (let i = 2; i < argv.length; i += 1) {
    if (argv[i] === "--out" && argv[i + 1]) {
      args.outDir = path.resolve(argv[++i]);
    } else if (argv[i] === "--source" && argv[i + 1]) {
      args.sourceDir = path.resolve(argv[++i]);
    } else if (argv[i] === "--targets" && argv[i + 1]) {
      args.targets = argv[++i].split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
    }
  }
  return args;
}

export function buildAgentRules({ sourceDir, outDir, targets }) {
  const corePath = path.join(sourceDir, "core-principles.md");
  const skillsDir = path.join(sourceDir, "skills");
  if (!fs.existsSync(corePath)) {
    throw new Error(`Missing core principles source: ${corePath}`);
  }
  const coreContent = fs.readFileSync(corePath, "utf8");
  const skillFiles = fs.existsSync(skillsDir)
    ? fs.readdirSync(skillsDir).filter((f) => f.endsWith(".md")).sort()
    : [];

  const skills = skillFiles.map((file) => ({
    name: file.replace(/\.md$/, ""),
    content: fs.readFileSync(path.join(skillsDir, file), "utf8"),
  }));

  const written = [];
  const writeFile = (relPath, content) => {
    const abs = path.join(outDir, relPath);
    fs.mkdirSync(path.dirname(abs), { recursive: true });
    fs.writeFileSync(abs, content, "utf8");
    written.push(relPath);
  };

  const skillListMd = skills.map((s) => `- \`${s.name}\``).join("\n");
  const banner = "<!-- AUTO-GENERATED FROM rules-source/ (SSOT). Do not edit generated copies directly. -->\n\n";

  // Antigravity & Codex share AGENTS.md + .agents/skills/<name>/SKILL.md
  if (targets.includes("antigravity") || targets.includes("codex")) {
    const agentsDoc = `${banner}${coreContent}\n## 포함된 스킬 (${skills.length}종)\n${skillListMd}\n`;
    writeFile("AGENTS.md", agentsDoc);
    for (const s of skills) {
      writeFile(path.join(".agents", "skills", s.name, "SKILL.md"), `${banner}${s.content}`);
    }
  }

  // Claude Code uses CLAUDE.md + .claude/commands/<name>.md
  if (targets.includes("claude")) {
    const claudeDoc = `${banner}${coreContent}\n## Claude Code 슬래시 명령어 / 스킬 (${skills.length}종)\n${skillListMd}\n`;
    writeFile("CLAUDE.md", claudeDoc);
    for (const s of skills) {
      writeFile(path.join(".claude", "commands", `${s.name}.md`), `${banner}${s.content}`);
    }
  }

  return { outDir, targets, skillCount: skills.length, written };
}

if (process.argv[1] && path.resolve(process.argv[1]) === __filename) {
  const args = parseArgs(process.argv);
  const result = buildAgentRules(args);
  console.log(JSON.stringify(result, null, 2));
}

