#!/usr/bin/env node
/**
 * Phase 3 QA Gate:
 * 1. Runs `publish_to_r2.py` (dry-run) and validates 7 `.tar.gz` bundles + SHA-256 + catalog.json
 * 2. Tests Cloudflare Worker (`/api/mcp/catalog`, `/api/mcp/telemetry`, `/templates`, `/templates/:id`) with Mock R2 & D1
 * 3. Spins up a local HTTP catalog server with a new `#08` cartridge and proves the compiled MCP server
 *    discovers `#08` immediately via `list_templates(refresh=true)` without republishing npm.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import worker from "../cloudflare/src/worker.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PKG_ROOT = path.resolve(__dirname, "..");
const STAGE_DIR = path.join(PKG_ROOT, "dist-r2");

function createMockEnv(stagedDir) {
  const stats = new Map();
  const daily = new Map();

  const mockR2 = {
    async get(key) {
      const full = path.join(stagedDir, key);
      if (!fs.existsSync(full)) return null;
      return {
        async text() {
          return fs.readFileSync(full, "utf8");
        },
      };
    },
  };

  const mockD1 = {
    prepare(sql) {
      let params = [];
      const stmt = {
        bind(...args) {
          params = args;
          return stmt;
        },
        async run() {
          if (sql.includes("INTO telemetry_daily")) {
            const [day, templateId, action, osName] = params;
            const k = `${day}|${templateId}|${action}|${osName}`;
            daily.set(k, (daily.get(k) || 0) + 1);
          } else if (sql.includes("INTO template_stats") && sql.includes("views = views + 1")) {
            const [templateId] = params;
            const prev = stats.get(templateId) || { template_id: templateId, views: 0, installs: 0 };
            prev.views += 1;
            stats.set(templateId, prev);
          } else if (sql.includes("INTO template_stats") && sql.includes("installs = installs + 1")) {
            const [templateId] = params;
            const prev = stats.get(templateId) || { template_id: templateId, views: 0, installs: 0 };
            prev.installs += 1;
            stats.set(templateId, prev);
          }
          return { success: true };
        },
        async all() {
          return { results: Array.from(stats.values()) };
        },
      };
      return stmt;
    },
  };

  return {
    env: {
      STUDIO_R2: mockR2,
      STUDIO_D1: mockD1,
      SITE_BASE_URL: "https://namdareun.ai",
      R2_PUBLIC_URL: "https://assets.namdareun.ai",
      YOUTUBE_CHANNEL_URL: "https://www.youtube.com/@namdareun-ai",
      BLOG_BASE_URL: "https://namdareun.ai/blog",
    },
    stats,
    daily,
  };
}

async function main() {
  // 1. Run publish_to_r2.py --dry-run
  const pyBin = process.platform === "win32" ? "python" : "python3";
  const out = execFileSync(pyBin, [path.join(PKG_ROOT, "scripts", "publish_to_r2.py"), "--out-dir", STAGE_DIR], {
    encoding: "utf8",
  });
  const summary = JSON.parse(out);
  assert.equal(summary.ok, true);
  assert.equal(summary.auditPassed, true);
  assert.equal(summary.bundleCount, 8, "Expected 8 .tar.gz cartridge bundles (#00-#07)");
  assert(fs.existsSync(path.join(STAGE_DIR, "catalog.json")));
  assert(fs.existsSync(path.join(STAGE_DIR, "refs", "default-ref-voice.mp3")));
  console.log(`[PASS] 1. R2 dry-run staged 8 cartridge bundles + SHA-256 + catalog.json`);

  // 2. Test Cloudflare Worker routes with Mock R2 & D1
  const { env, stats, daily } = createMockEnv(STAGE_DIR);

  const catRes = await worker.fetch(new Request("https://namdareun.ai/api/mcp/catalog"), env);
  assert.equal(catRes.status, 200);
  const catJson = await catRes.json();
  assert.equal(catJson.templates.length, 8);
  assert(catJson.templates.find((t) => t.id === "kinetic-typo").bundleSha256);

  const telRes = await worker.fetch(
    new Request("https://namdareun.ai/api/mcp/telemetry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ template_id: "kinetic-typo", action: "init", os: "darwin" }),
    }),
    env,
  );
  assert.equal(telRes.status, 200);
  assert.equal(stats.get("kinetic-typo").installs, 1);
  assert.equal(daily.size, 1);
  console.log(`[PASS] 2. Worker /api/mcp/catalog & /api/mcp/telemetry (D1 anonymous count) verified`);

  // 3. Test Gallery & Detail HTML pages
  const galRes = await worker.fetch(new Request("https://namdareun.ai/templates"), env);
  assert.equal(galRes.status, 200);
  const galHtml = await galRes.text();
  assert(galHtml.includes("남다른AI Remotion Studio MCP"));
  assert(galHtml.includes("/templates/kinetic-typo"));

  const detRes = await worker.fetch(new Request("https://namdareun.ai/templates/kinetic-typo"), env);
  assert.equal(detRes.status, 200);
  const detHtml = await detRes.text();
  assert(detHtml.includes("<video"));
  assert(detHtml.includes("Antigravity") && detHtml.includes("Claude Code") && detHtml.includes("Codex"));
  assert(detHtml.includes("ref/ref_voice.mp3"));
  assert(detHtml.includes("Remotion") && detHtml.includes("Qwen3-TTS") && detHtml.includes("MeloTTS"));
  assert.equal(stats.get("kinetic-typo").views, 1);
  console.log(`[PASS] 3. Website /templates & /templates/:id (R2 video, 3-agent setup, licenses) verified`);

  // 4. Prove dynamic R2 catalog expansion (#08) + real R2 .tar.gz download & SHA-256 extraction
  const r2Tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nam-ai-r2-bundle-"));
  const retroSrc = path.join(r2Tmp, "retro-src");
  fs.mkdirSync(retroSrc, { recursive: true });
  fs.writeFileSync(path.join(retroSrc, "index.tsx"), "export const retroTerminal = true;\n", "utf8");
  const retroArchive = path.join(r2Tmp, "retro-terminal-1.0.0.tar.gz");
  execFileSync("tar", ["-czf", retroArchive, "-C", retroSrc, "."]);
  const retroSha = crypto.createHash("sha256").update(fs.readFileSync(retroArchive)).digest("hex");

  const expandedCatalog = structuredClone(catJson);
  let httpPort = 0;

  const httpServer = http.createServer((req, res) => {
    if (req.url === "/api/mcp/catalog") {
      const dynamic = structuredClone(expandedCatalog);
      dynamic.templates.push({
        code: "#08",
        id: "retro-terminal",
        version: "1.0.0",
        name: "레트로 CRT 터미널 다큐 브리핑",
        summary: "동적 R2 카탈로그 테스트용 신규 카트리지 #08",
        fps: 30,
        genres: ["tech", "security"],
        keywords: ["터미널", "해킹", "보안"],
        scenes: ["crt_boot"],
        requiresAssets: "none",
        recommendedTts: "qwen3-pinokio",
        samplePrompt: "#08 retro-terminal 템플릿으로 영상 만들어 줘.",
        bundleUrl: `http://127.0.0.1:${httpPort}/bundles/retro-terminal/1.0.0.tar.gz`,
        bundleSha256: retroSha,
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(dynamic));
      return;
    }
    if (req.url === "/bundles/retro-terminal/1.0.0.tar.gz") {
      res.writeHead(200, { "Content-Type": "application/gzip" });
      res.end(fs.readFileSync(retroArchive));
      return;
    }
    res.writeHead(404);
    res.end();
  });

  await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  httpPort = httpServer.address().port;

  const cacheDir = fs.mkdtempSync(path.join(os.tmpdir(), "namdareun-p3-cache-"));
  const wsDir = fs.mkdtempSync(path.join(os.tmpdir(), "namdareun-p3-ws-"));
  const transport = new StdioClientTransport({
    command: "node",
    args: [path.join(PKG_ROOT, "dist", "index.js")],
    env: {
      ...process.env,
      NAMDAREUN_CATALOG_URL: `http://127.0.0.1:${httpPort}/api/mcp/catalog`,
      NAMDAREUN_CACHE_DIR: cacheDir,
      NAMDAREUN_TELEMETRY: "0",
    },
  });
  const client = new Client({ name: "phase3-qa-client", version: "1.0.0" });
  await client.connect(transport);

  try {
    const res = await client.callTool({ name: "list_templates", arguments: { refresh: true } });
    const parsed = JSON.parse(res.content[0].text);
    assert.equal(parsed.source, "remote");
    assert.equal(parsed.count, 9, "Expected 9 templates including dynamically added #08");
    assert(parsed.templates.some((t) => t.id === "retro-terminal" && t.code === "#08"));

    const addRes = await client.callTool({
      name: "add_template",
      arguments: { targetDir: wsDir, id: "retro-terminal" },
    });
    const addJson = JSON.parse(addRes.content[0].text);
    assert.equal(addJson.ok, true);
    assert.equal(addJson.source, "remote_r2");
    assert(fs.existsSync(path.join(wsDir, "src", "templates", "retro-terminal", "index.tsx")));
    console.log(`[PASS] 4. Dynamic R2 #08 catalog + .tar.gz download + SHA-256 verification + extraction verified`);
  } finally {
    await client.close();
    httpServer.close();
    fs.rmSync(cacheDir, { recursive: true, force: true });
    fs.rmSync(wsDir, { recursive: true, force: true });
    fs.rmSync(r2Tmp, { recursive: true, force: true });
  }

  console.log("\n=== PHASE 3 QA GATE: ALL 4 CHECKS PASSED ===");
}

main().catch((err) => {
  console.error("PHASE 3 QA FAILED:", err);
  process.exit(1);
});

