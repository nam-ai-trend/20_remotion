#!/usr/bin/env node
/**
 * Phase 2 QA Gate — Spawns the real compiled stdio MCP server (`dist/index.js`)
 * and verifies all 9 tools, resources, anti-overwrite guard, backup & rollback via MCP Client.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PKG_ROOT = path.resolve(__dirname, "..");

function parseToolJson(res) {
  const first = res.content?.[0];
  assert(first && first.type === "text", "Expected text content from MCP tool");
  return JSON.parse(first.text);
}

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "namdareun-mcp-qa-"));
  const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), "namdareun-mcp-cache-"));
  const transport = new StdioClientTransport({
    command: "node",
    args: [path.join(PKG_ROOT, "dist", "index.js")],
    env: { ...process.env, NAMDAREUN_TELEMETRY: "0", NAMDAREUN_CACHE_DIR: cacheDir },
  });

  const client = new Client({ name: "phase2-qa-client", version: "1.0.0" });
  await client.connect(transport);

  try {
    // 1. Verify all 9 tools are registered
    const toolsList = await client.listTools();
    const names = toolsList.tools.map((t) => t.name).sort();
    const expected = [
      "add_template",
      "check_env",
      "get_template_detail",
      "init_studio",
      "list_templates",
      "rollback_template",
      "setup_assets",
      "setup_tts",
      "update_template",
    ];
    assert.deepEqual(names, expected, `Tool list mismatch: ${names.join(", ")}`);
    console.log(`[PASS] 1. All 9 MCP tools registered over stdio`);

    // 2. list_templates & get_template_detail
    const listRes = parseToolJson(await client.callTool({ name: "list_templates", arguments: {} }));
    assert.equal(listRes.count, 8, "Expected 8 templates (#01-#07 + #00)");
    assert(listRes.templates[0].demoUrl.includes("/blog/remotion-mcp-"), "Expected blog demoUrl in catalog");
    const detailRes = parseToolJson(await client.callTool({ name: "get_template_detail", arguments: { id: "kinetic-typo" } }));
    assert.equal(detailRes.ok, true);
    assert(detailRes.voiceCustomizationHint.includes("ref/ref_voice.mp3"));
    console.log(`[PASS] 2. list_templates (8 items) & get_template_detail verified`);

    // 3. check_env over MCP
    const envRes = parseToolJson(await client.callTool({ name: "check_env", arguments: { testKoreanTts: false } }));
    assert(envRes.hardware.ram_gb > 0);
    assert(envRes.remotion_license_notice.url.includes("remotion.dev"));
    assert(Array.isArray(envRes.research_providers) && envRes.research_providers[0].provider === "notebooklm-mcp", "Expected notebooklm-mcp in research_providers");
    assert(Array.isArray(envRes.alerts), "Expected alerts array in check_env");
    assert(typeof envRes.detected_agent?.agentFamily === "string", "Expected detected_agent in check_env");
    console.log(`[PASS] 3. check_env via MCP verified (agent=${envRes.detected_agent.agentFamily}, tts=${envRes.recommended_tts}, assets=${envRes.recommended_assets}, research=${envRes.recommended_research})`);

    // 4. init_studio -> check Remotion starter, 3-agent rules, ref_voice.mp3, manifest
    const initRes = parseToolJson(
      await client.callTool({
        name: "init_studio",
        arguments: { targetDir: tmpDir, templates: ["kinetic-typo"] },
      }),
    );
    assert.equal(initRes.ok, true);
    assert(typeof initRes.notebooklm?.installed === "boolean", "Expected notebooklm status in init_studio");
    assert(typeof initRes.flowCli?.installed === "boolean", "Expected flowCli status in init_studio");
    assert(Array.isArray(initRes.alerts), "Expected alerts array in init_studio");
    assert(fs.existsSync(path.join(tmpDir, "package.json")));
    assert(fs.existsSync(path.join(tmpDir, "AGENTS.md")));
    assert(fs.existsSync(path.join(tmpDir, "CLAUDE.md")));
    assert(fs.existsSync(path.join(tmpDir, ".agents", "skills", "docu-research", "SKILL.md")));
    assert(fs.existsSync(path.join(tmpDir, ".claude", "commands", "docu-research.md")));
    assert(fs.existsSync(path.join(tmpDir, "ref", "ref_voice.mp3")));
    assert(fs.existsSync(path.join(tmpDir, "public", "sfx", "impact.wav")), "Expected bundled public/sfx/impact.wav");
    assert(fs.existsSync(path.join(tmpDir, "public", "bgm", "ambient_pad_cc0.mp3")), "Expected bundled public/bgm/ambient_pad_cc0.mp3");
    assert(fs.existsSync(path.join(tmpDir, "pipeline", "validate_storyboard.py")), "Expected bundled pipeline/validate_storyboard.py");
    assert(fs.existsSync(path.join(tmpDir, "pipeline", "bgm_gen.py")), "Expected bundled pipeline/bgm_gen.py");
    assert(fs.existsSync(path.join(tmpDir, ".studio-manifest.json")));
    assert(fs.existsSync(path.join(tmpDir, "src", "templates", "kinetic-typo", "index.tsx")));
    const pkgJson = JSON.parse(fs.readFileSync(path.join(tmpDir, "package.json"), "utf8"));
    assert.deepEqual(pkgJson.pnpm?.onlyBuiltDependencies, ["esbuild"], "Expected pnpm.onlyBuiltDependencies=[esbuild]");
    const regAfterInit = fs.readFileSync(path.join(tmpDir, "src", "core", "registry.ts"), "utf8");
    assert(regAfterInit.includes("../templates/kinetic-typo"), "registry.ts should import kinetic-typo");
    assert(!regAfterInit.includes("../templates/vox-collage"), "registry.ts must not import uninstalled vox-collage");
    assert(!regAfterInit.includes("../templates/ambient-loop"), "registry.ts must not import uninstalled ambient-loop");
    console.log(`[PASS] 4. init_studio scaffolded workspace + dynamic registry.ts + pnpm esbuild config`);

    // 5. add_template + anti-overwrite check
    const addOk = parseToolJson(
      await client.callTool({ name: "add_template", arguments: { targetDir: tmpDir, id: "ambient-loop" } }),
    );
    assert.equal(addOk.ok, true);
    const regAfterAdd = fs.readFileSync(path.join(tmpDir, "src", "core", "registry.ts"), "utf8");
    assert(regAfterAdd.includes("../templates/kinetic-typo"), "registry.ts should keep kinetic-typo");
    assert(regAfterAdd.includes("../templates/ambient-loop"), "registry.ts should add ambient-loop");

    // Verify template-specific style refs & shared textures are installed on add_template
    const addVox = parseToolJson(
      await client.callTool({ name: "add_template", arguments: { targetDir: tmpDir, id: "vox-collage" } }),
    );
    assert.equal(addVox.ok, true);
    assert(fs.existsSync(path.join(tmpDir, "ref", "vox-diorama", "master_style_bible.png")), "Expected vox-diorama master_style_bible.png");
    assert(fs.existsSync(path.join(tmpDir, "ref", "vox-diorama", "STYLE_GUIDE.md")), "Expected vox-diorama STYLE_GUIDE.md");
    assert(fs.existsSync(path.join(tmpDir, "ref", "vox-diorama", "ASSETS.md")), "Expected vox-diorama ASSETS.md");
    assert(
      fs.existsSync(path.join(tmpDir, "public", "shared", "vox-assets", "backgrounds", "paper_cream.jpg")),
      "Expected vox-assets paper_cream.jpg",
    );

    // Verify map-atlas bundles pipeline/map_atlas_prep.py on add_template
    const addMap = parseToolJson(
      await client.callTool({ name: "add_template", arguments: { targetDir: tmpDir, id: "map-atlas" } }),
    );
    assert.equal(addMap.ok, true);
    assert(
      fs.existsSync(path.join(tmpDir, "pipeline", "map_atlas_prep.py")),
      "Expected bundled pipeline/map_atlas_prep.py on add_template(map-atlas)",
    );
    assert(fs.existsSync(path.join(tmpDir, "pipeline", "vox_asset_lib.py")), "Expected pipeline/vox_asset_lib.py");

    const addComic = parseToolJson(
      await client.callTool({ name: "add_template", arguments: { targetDir: tmpDir, id: "cartoon-explainer" } }),
    );
    assert.equal(addComic.ok, true);
    assert(fs.existsSync(path.join(tmpDir, "ref", "comic-history", "wool_felt_texture_ref.jpg")), "Expected comic-history wool_felt_texture_ref.jpg");
    assert(fs.existsSync(path.join(tmpDir, "pipeline", "comic_puppet_gen.py")), "Expected bundled pipeline/comic_puppet_gen.py");

    const addDocu = parseToolJson(
      await client.callTool({ name: "add_template", arguments: { targetDir: tmpDir, id: "longform-docu" } }),
    );
    assert.equal(addDocu.ok, true);
    assert(fs.existsSync(path.join(tmpDir, "src", "templates", "longform-docu", "index.tsx")), "Expected longform-docu index.tsx");
    assert(fs.existsSync(path.join(tmpDir, "pipeline", "pd_media_fetch.py")), "Expected bundled pipeline/pd_media_fetch.py");
    const manifestAfterDocu = JSON.parse(fs.readFileSync(path.join(tmpDir, ".studio-manifest.json"), "utf8"));
    assert(Object.keys(manifestAfterDocu.templates["longform-docu"].files).length >= 10, "Expected longform-docu files tracked in manifest");

    const addDup = parseToolJson(
      await client.callTool({ name: "add_template", arguments: { targetDir: tmpDir, id: "ambient-loop" } }),
    );
    assert.equal(addDup.ok, false);
    assert.equal(addDup.code, "ALREADY_EXISTS_NO_OVERWRITE");
    console.log(`[PASS] 5. add_template succeeded & blocked duplicate overwrite`);

    // 6. Modify user file -> update_template creates backup -> rollback_template restores user edit
    const userFile = path.join(tmpDir, "src", "templates", "kinetic-typo", "index.tsx");
    const marker = "\n// USER_CUSTOM_EDIT_MARKER\n";
    fs.appendFileSync(userFile, marker, "utf8");

    const updRes = parseToolJson(
      await client.callTool({ name: "update_template", arguments: { targetDir: tmpDir, id: "kinetic-typo", backup: true } }),
    );
    assert.equal(updRes.ok, true);
    assert(updRes.backupId, "Expected backupId");
    assert(updRes.modifiedFilesBackedUp.some((f) => f.endsWith("kinetic-typo/index.tsx")));
    assert(!fs.readFileSync(userFile, "utf8").includes("USER_CUSTOM_EDIT_MARKER"), "Updated file should be fresh version");

    const rbRes = parseToolJson(
      await client.callTool({ name: "rollback_template", arguments: { targetDir: tmpDir, id: "kinetic-typo", backupId: updRes.backupId } }),
    );
    assert.equal(rbRes.ok, true);
    assert(fs.readFileSync(userFile, "utf8").includes("USER_CUSTOM_EDIT_MARKER"), "Rollback must restore user edit");
    console.log(`[PASS] 6. update_template backup (${updRes.backupId}) & rollback_template restore verified`);

    // 7. setup_tts & setup_assets + Resources
    const ttsRes = parseToolJson(
      await client.callTool({ name: "setup_tts", arguments: { engine: "qwen3-pinokio", qwenModel: "voice-design-1.7b" } }),
    );
    assert.equal(ttsRes.selectedModel, "voice-design-1.7b");
    const assetRes = parseToolJson(
      await client.callTool({ name: "setup_assets", arguments: { provider: "flow-cli" } }),
    );
    assert(assetRes.policy.includes("재사용"));
    const nativeAssetRes = parseToolJson(
      await client.callTool({ name: "setup_assets", arguments: { provider: "agent-native" } }),
    );
    assert(nativeAssetRes.policy.includes("호스트 에이전트"));

    const licRes = await client.readResource({ uri: "studio://licenses" });
    assert(licRes.contents[0].text.includes("MIT License"));
    console.log(`[PASS] 7. setup_tts, setup_assets, and studio://licenses resource verified`);

    console.log("\n=== PHASE 2 QA GATE: ALL 7 CHECKS PASSED ===");
  } finally {
    await client.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
    fs.rmSync(cacheDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("PHASE 2 QA FAILED:", err);
  process.exit(1);
});
