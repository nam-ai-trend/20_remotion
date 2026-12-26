#!/usr/bin/env node
/**
 * Safe best-effort postinstall hook for nam-ai-remotion-mcp:
 * Auto-installs companion CLIs (`notebooklm-mcp-cli` and `gflow-cli`) if not already present.
 * Never fails npm install / npx even in offline or restricted environments.
 */
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

if (process.env.NAMDAREUN_SKIP_POSTINSTALL === "1" || process.env.CI === "true") {
  process.exit(0);
}

function commandExists(cmd) {
  const probe = process.platform === "win32" ? "where" : "which";
  const res = spawnSync(probe, [cmd], { stdio: "ignore", timeout: 5000 });
  return res.status === 0;
}

function hasBinary(names) {
  if (names.some((n) => commandExists(n))) return true;
  const home = os.homedir();
  const ext = process.platform === "win32" ? ".exe" : "";
  for (const n of names) {
    const candidates = [
      path.join(home, ".local", "bin", `${n}${ext}`),
      path.join(home, ".cargo", "bin", `${n}${ext}`),
    ];
    if (process.platform === "win32") {
      const localApp = process.env.LOCALAPPDATA || path.join(home, "AppData", "Local");
      candidates.push(path.join(localApp, "Programs", "Python", "Scripts", `${n}.exe`));
      candidates.push(path.join(localApp, "Programs", "uv", "bin", `${n}.exe`));
    }
    if (candidates.some((p) => fs.existsSync(p))) return true;
  }
  return false;
}

function getInstallers(pkgName) {
  const list = [];
  if (commandExists("uv")) {
    list.push({ cmd: "uv", args: ["tool", "install", pkgName], label: `uv tool install ${pkgName}` });
  }
  if (commandExists("pipx")) {
    list.push({ cmd: "pipx", args: ["install", pkgName], label: `pipx install ${pkgName}` });
  }
  const pyCmd = process.platform === "win32" ? "python" : "python3";
  if (commandExists(pyCmd)) {
    list.push({ cmd: pyCmd, args: ["-m", "pip", "install", "--user", pkgName], label: `${pyCmd} -m pip install --user ${pkgName}` });
  }
  return list;
}

function ensureTool(pkgName, binaryNames, loginHint) {
  if (hasBinary(binaryNames)) return;
  for (const inst of getInstallers(pkgName)) {
    const res = spawnSync(inst.cmd, inst.args, { stdio: "ignore", timeout: 120_000 });
    if (res.status === 0) {
      console.error(`[nam-ai-remotion-mcp] Installed ${pkgName} via "${inst.label}". ${loginHint}`);
      return;
    }
  }
  console.error(
    `[nam-ai-remotion-mcp] Optional: could not auto-install ${pkgName}. Install later with \`uv tool install ${pkgName}\`.`,
  );
}

try {
  ensureTool("notebooklm-mcp-cli", ["nlm", "notebooklm-mcp"], 'Run "nlm login" to sign in with your Google account.');
  ensureTool("gflow-cli", ["flow", "gflow"], 'Run "flow auth login" to sign in with your Google account.');
} catch {
  // Never fail npm install / npx
}
process.exit(0);
