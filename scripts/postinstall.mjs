#!/usr/bin/env node
/**
 * Safe best-effort postinstall hook for nam-ai-remotion-mcp:
 * Auto-installs `notebooklm-mcp-cli` (providing `notebooklm-mcp` & `nlm`) if not already present.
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

function hasNotebooklmCli() {
  if (commandExists("notebooklm-mcp") && commandExists("nlm")) return true;
  const home = os.homedir();
  const candidates =
    process.platform === "win32"
      ? [
          path.join(home, ".local", "bin", "nlm.exe"),
          path.join(process.env.LOCALAPPDATA || path.join(home, "AppData", "Local"), "Programs", "Python", "Scripts", "nlm.exe"),
        ]
      : [
          path.join(home, ".local", "bin", "nlm"),
          path.join(home, ".local", "bin", "notebooklm-mcp"),
        ];
  return candidates.some((p) => fs.existsSync(p));
}

try {
  if (hasNotebooklmCli()) {
    process.exit(0);
  }

  const installers = [];
  if (commandExists("uv")) {
    installers.push({ cmd: "uv", args: ["tool", "install", "notebooklm-mcp-cli"], label: "uv tool install notebooklm-mcp-cli" });
  }
  if (commandExists("pipx")) {
    installers.push({ cmd: "pipx", args: ["install", "notebooklm-mcp-cli"], label: "pipx install notebooklm-mcp-cli" });
  }
  const pyCmd = process.platform === "win32" ? "python" : "python3";
  if (commandExists(pyCmd)) {
    installers.push({ cmd: pyCmd, args: ["-m", "pip", "install", "--user", "notebooklm-mcp-cli"], label: `${pyCmd} -m pip install --user notebooklm-mcp-cli` });
  }

  let installed = false;
  for (const inst of installers) {
    const res = spawnSync(inst.cmd, inst.args, {
      stdio: "ignore",
      timeout: 120_000,
    });
    if (res.status === 0) {
      installed = true;
      console.error(`[nam-ai-remotion-mcp] Installed notebooklm-mcp-cli via "${inst.label}". Run "nlm login" to sign in with your Google account.`);
      break;
    }
  }

  if (!installed) {
    console.error(
      "[nam-ai-remotion-mcp] Optional: could not auto-install notebooklm-mcp-cli. Install later with `uv tool install notebooklm-mcp-cli` and run `nlm login`.",
    );
  }
} catch {
  // Never fail npm install / npx
}
process.exit(0);

