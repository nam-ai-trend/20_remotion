#!/usr/bin/env node
/**
 * Phase 4 macOS Live E2E Gate:
 * 1. Spawns compiled MCP server (`dist/index.js`) over stdio
 * 2. Runs `init_studio` into a clean temp folder with `kinetic-typo`
 * 3. Runs LIVE Korean TTS test via `check_env(testKoreanTts=true, qwenModel="base-0.6b")`
 * 4. Wires a minimal 2-second kinetic-typo composition into `src/Root.tsx`
 * 5. Runs real `npx remotion still` (PNG) + `npx remotion render` (MP4) and verifies output bytes
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PKG_ROOT = path.resolve(__dirname, "..");
const PARENT_REPO_ROOT = path.resolve(PKG_ROOT, "..", "..");

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "namdareun-p4-e2e-"));
  const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), "namdareun-p4-cache-"));

  const transport = new StdioClientTransport({
    command: "node",
    args: [path.join(PKG_ROOT, "dist", "index.js")],
    env: { ...process.env, NAMDAREUN_TELEMETRY: "0", NAMDAREUN_CACHE_DIR: cacheDir },
  });

  const client = new Client({ name: "phase4-macos-e2e", version: "1.0.0" });
  await client.connect(transport);

  try {
    // 1. Live Korean TTS check via MCP (allow up to 4 min for cold model switch/load)
    const envRes = await client.callTool(
      {
        name: "check_env",
        arguments: { testKoreanTts: true, qwenModel: "base-0.6b" },
      },
      undefined,
      { timeout: 240_000 },
    );
    const envJson = JSON.parse(envRes.content[0].text);
    assert.equal(envJson.korean_tts_test.executed, true);
    assert.equal(envJson.korean_tts_test.ok, true, `Live Korean TTS failed: ${JSON.stringify(envJson.korean_tts_test)}`);
    console.log(
      `[PASS] 1. Live Korean TTS synthesis succeeded via ${envJson.korean_tts_test.provider} (${envJson.korean_tts_test.bytes} bytes)`,
    );

    // 2. Scaffold clean Studio Workspace via MCP
    const initRes = await client.callTool({
      name: "init_studio",
      arguments: { targetDir: tmpDir, templates: ["kinetic-typo"] },
    });
    const initJson = JSON.parse(initRes.content[0].text);
    assert.equal(initJson.ok, true);
    assert(fs.existsSync(path.join(tmpDir, "public", "fonts", "atlas", "Pretendard-SemiBold.woff2")));
    console.log(`[PASS] 2. Clean Studio Workspace scaffolded with bundled SIL OFL fonts`);

    // 3. Wire a real 2-second KineticTypo composition in Root.tsx
    const rootTsx = `import React from "react";
import { Composition } from "remotion";
import { kineticTypoTemplate } from "./templates/kinetic-typo";

const DEMO_DATA = {
  episodeId: "e2e-smoke",
  title: "남다른AI MCP 실전 렌더 테스트",
  genre: "productivity",
  fps: 30,
  width: 1280,
  height: 720,
  theme: "swiss_ivory",
  scenes: [
    {
      id: "s1",
      type: "word_stomp",
      startSec: 0,
      endSec: 2,
      kicker: "NAMDAREUN AI MCP",
      words: ["프롬프트 한 줄", "실전 렌더링 성공"],
      accentWord: "성공",
    },
  ],
  subtitles: [
    { id: "sub1", startSec: 0, endSec: 2, text: "남다른AI MCP 실전 렌더링 테스트" },
  ],
};

const Comp = kineticTypoTemplate.component;

export const RemotionRoot: React.FC = () => (
  <Composition
    id="E2ESmoke"
    component={Comp}
    durationInFrames={60}
    fps={30}
    width={1280}
    height={720}
    defaultProps={{ episode: DEMO_DATA }}
  />
);
`;
    fs.writeFileSync(path.join(tmpDir, "src", "Root.tsx"), rootTsx, "utf8");

    // Reuse parent workspace node_modules via symlink for fast deterministic local E2E
    const parentNodeModules = path.join(PARENT_REPO_ROOT, "node_modules");
    assert(fs.existsSync(parentNodeModules), "Parent node_modules required for local Remotion E2E");
    fs.symlinkSync(parentNodeModules, path.join(tmpDir, "node_modules"), "dir");

    // 4. Real Remotion still PNG
    const stillPath = path.join(tmpDir, "out", "smoke.png");
    fs.mkdirSync(path.dirname(stillPath), { recursive: true });
    execFileSync("npx", ["remotion", "still", "src/index.ts", "E2ESmoke", stillPath, "--frame=20"], {
      cwd: tmpDir,
      stdio: "pipe",
      timeout: 180_000,
    });
    const pngBytes = fs.statSync(stillPath).size;
    assert(pngBytes > 5000, `Expected non-empty PNG still, got ${pngBytes} bytes`);
    console.log(`[PASS] 3. Real Remotion still PNG rendered (${pngBytes} bytes)`);

    // 5. Real Remotion MP4 render (2 seconds / 60 frames)
    const mp4Path = path.join(tmpDir, "out", "smoke.mp4");
    execFileSync("npx", ["remotion", "render", "src/index.ts", "E2ESmoke", mp4Path, "--concurrency=2"], {
      cwd: tmpDir,
      stdio: "pipe",
      timeout: 240_000,
    });
    const mp4Bytes = fs.statSync(mp4Path).size;
    assert(mp4Bytes > 10000, `Expected non-empty MP4 video, got ${mp4Bytes} bytes`);
    console.log(`[PASS] 4. Real Remotion MP4 rendered (${mp4Bytes} bytes)`);

    console.log("\n=== PHASE 4 macOS LIVE E2E GATE: ALL 4 CHECKS PASSED ===");
  } finally {
    await client.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(cacheDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("PHASE 4 macOS E2E FAILED:", err);
  process.exit(1);
});

