#!/usr/bin/env node
import { execFile, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { McpServer, ResourceTemplate } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";
import { loadCatalog, PKG_ROOT, sendAnonymousTelemetry } from "./catalog.js";
import { addTemplate, initStudio, rollbackTemplate, updateTemplate } from "./workspace.js";

const execFileAsync = promisify(execFile);

function findPythonBin(): string {
  return process.platform === "win32" ? "python" : "python3";
}

function asJsonText(obj: unknown) {
  return {
    content: [{ type: "text" as const, text: JSON.stringify(obj, null, 2) }],
  };
}

const server = new McpServer({
  name: "nam-ai-remotion-mcp",
  version: "1.1.0",
});

// 1. list_templates
server.tool(
  "list_templates",
  "List Namdareun AI Remotion Template Cartridges (#01-#07 and #00 long-form pipeline) with demo URLs and metadata.",
  {
    genre: z.string().optional().describe("Optional genre filter (e.g. history, economy, geopolitics, productivity)"),
    keyword: z.string().optional().describe("Optional Korean or English keyword filter"),
    refresh: z.boolean().optional().describe("Force refresh remote catalog.json if configured"),
  },
  async ({ genre, keyword, refresh }) => {
    const { source, catalog } = await loadCatalog(Boolean(refresh));
    let items = catalog.templates;
    if (genre) {
      const g = genre.toLowerCase();
      items = items.filter((t) => t.genres.some((x) => x.toLowerCase().includes(g)));
    }
    if (keyword) {
      const k = keyword.toLowerCase();
      items = items.filter(
        (t) =>
          t.name.toLowerCase().includes(k) ||
          t.summary.toLowerCase().includes(k) ||
          t.keywords.some((x) => x.toLowerCase().includes(k)),
      );
    }
    sendAnonymousTelemetry("list", "all");
    return asJsonText({
      source,
      schemaVersion: catalog.schemaVersion,
      siteBaseUrl: catalog.siteBaseUrl,
      count: items.length,
      templates: items,
    });
  },
);

// 2. get_template_detail
server.tool(
  "get_template_detail",
  "Get full details, scene list, sample prompt, license notices, and web demo URL for a specific Template Cartridge.",
  {
    id: z.string().describe("Template ID (e.g. kinetic-typo, cartoon-explainer, vox-collage, map-atlas)"),
  },
  async ({ id }) => {
    const { catalog } = await loadCatalog(false);
    const tpl = catalog.templates.find((t) => t.id === id || t.code === id);
    if (!tpl) {
      return asJsonText({
        ok: false,
        error: `Template '${id}' not found.`,
        availableIds: catalog.templates.map((t) => t.id),
      });
    }
    const notices = fs.readFileSync(path.join(PKG_ROOT, "THIRD_PARTY_NOTICES.md"), "utf8");
    return asJsonText({
      ok: true,
      template: tpl,
      voiceCustomizationHint: "원하는 목소리로 바꾸려면 Studio Workspace의 ref/ref_voice.mp3만 교체하면 됩니다.",
      licenseSummary: "남다른AI 자체 코드 MIT / Remotion 개인·3인 이하 무료 상업 이용 / Qwen3-TTS Apache 2.0 / MeloTTS MIT",
      noticesExcerpt: notices.slice(0, 600),
    });
  },
);

// 3. check_env
server.tool(
  "check_env",
  "Diagnose user OS (macOS/Windows), CPU/GPU/RAM/VRAM, Node/FFmpeg/Python, Pinokio Qwen3-TTS, MeloTTS, Edge-TTS, Flow CLI, and commercial license notices.",
  {
    testKoreanTts: z.boolean().optional().describe("Run a live Korean TTS synthesis test if a local engine is available"),
    qwenModel: z
      .enum(["voice-design-1.7b", "base-0.6b", "custom-voice-0.6b"])
      .optional()
      .describe("Qwen3-TTS model to check against hardware requirements"),
  },
  async ({ testKoreanTts, qwenModel }) => {
    const scriptPath = path.join(PKG_ROOT, "adapters", "env_diagnostic.py");
    const args = [scriptPath];
    if (testKoreanTts) args.push("--test-korean-tts");
    if (qwenModel) args.push("--qwen-model", qwenModel);

    const { stdout } = await execFileAsync(findPythonBin(), args, { timeout: 240_000 });
    const diag = JSON.parse(stdout);
    const detectedAgent = detectConnectedAgent();
    const assetRouting =
      diag.recommended_assets === "flow-cli"
        ? "flow-cli (1순위: Style Lock --ref 및 i2v 스톱모션 지원)"
        : detectedAgent.hasNativeImageGen
          ? `agent-native (${detectedAgent.agentFamily} 내장 이미지 생성기 우선 활용 가능)`
          : "byoa-assets (또는 gflow-cli 설치·로그인)";
    return asJsonText({
      ...diag,
      detected_agent: detectedAgent,
      recommended_assets: diag.recommended_assets === "flow-cli" ? "flow-cli" : detectedAgent.hasNativeImageGen ? "agent-native" : "byoa-assets",
      asset_routing_note: assetRouting,
    });
  },
);

function detectConnectedAgent() {
  const clientInfo = server.server.getClientVersion();
  const rawName = (clientInfo?.name || "").trim();
  const rawVersion = (clientInfo?.version || "").trim();
  const lower = rawName.toLowerCase();

  if (lower.includes("antigravity")) {
    return {
      clientName: rawName,
      clientVersion: rawVersion,
      agentFamily: "antigravity",
      hasNativeImageGen: true,
      nativeImageHint: "Antigravity 내장 image-generator(Nano Banana)로 이미지를 생성해 public/<episode>/에 저장하고 Remotion에 바로 연결할 수 있습니다.",
    };
  }
  if (lower.includes("gemini")) {
    return {
      clientName: rawName,
      clientVersion: rawVersion,
      agentFamily: "gemini-agent",
      hasNativeImageGen: true,
      nativeImageHint: "Gemini 에이전트 내장 이미지 생성 도구로 이미지를 생성해 public/<episode>/에 저장하고 Remotion에 바로 연결할 수 있습니다.",
    };
  }
  if (lower.includes("pickle") || rawName.includes("피클")) {
    return {
      clientName: rawName,
      clientVersion: rawVersion,
      agentFamily: "pickle",
      hasNativeImageGen: true,
      nativeImageHint: "Pickle 내장 이미지 생성 도구로 에셋을 생성해 public/<episode>/에 저장하고 Remotion에 바로 연결할 수 있습니다.",
    };
  }
  if (lower.includes("muse") || rawName.includes("뮤즈")) {
    return {
      clientName: rawName,
      clientVersion: rawVersion,
      agentFamily: "muse",
      hasNativeImageGen: true,
      nativeImageHint: "Muse 내장 이미지/영상 생성 도구로 에셋을 생성해 public/<episode>/에 저장하고 Remotion에 바로 연결할 수 있습니다.",
    };
  }
  if (lower.includes("gpt") || lower.includes("chatgpt") || lower.includes("openai") || lower.includes("codex")) {
    return {
      clientName: rawName,
      clientVersion: rawVersion,
      agentFamily: lower.includes("codex") ? "codex" : "gpt-work",
      hasNativeImageGen: true,
      nativeImageHint: "GPT Work / OpenAI 내장 이미지 생성 도구(활성화 시)로 에셋을 생성해 public/<episode>/에 저장하고 Remotion에 바로 연결할 수 있습니다.",
    };
  }
  if (lower.includes("claude")) {
    return {
      clientName: rawName,
      clientVersion: rawVersion,
      agentFamily: "claude-code",
      hasNativeImageGen: false,
      nativeImageHint: "Claude Code는 Flow CLI(gflow-cli) 또는 BYOA(사용자 이미지 주입) 사용을 권장합니다.",
    };
  }
  return {
    clientName: rawName || "unknown",
    clientVersion: rawVersion,
    agentFamily: "generic-mcp-client",
    hasNativeImageGen: false,
    nativeImageHint: "호스트 에이전트에 내장 이미지 생성 툴(예: Pickle, GPT Work, Gemini Agent, Muse 등)이 있다면 직접 이미지를 생성해 public/<episode>/에 저장하고 Remotion에 연결할 수 있습니다.",
  };
}

function checkFlowQuick(): { installed: boolean; loggedIn: boolean; alert: string | null } {
  const probe = process.platform === "win32" ? "where" : "which";
  const home = os.homedir();
  const findBin = (name: string): string | null => {
    const res = spawnSync(probe, [name], { encoding: "utf8", timeout: 3000 });
    if (res.status === 0 && res.stdout.trim()) return res.stdout.trim().split(/\r?\n/)[0];
    const ext = process.platform === "win32" ? ".exe" : "";
    const fallback = path.join(home, ".local", "bin", `${name}${ext}`);
    return fs.existsSync(fallback) ? fallback : null;
  };
  const flowBin = findBin("flow") || findBin("gflow");
  if (!flowBin) {
    return {
      installed: false,
      loggedIn: false,
      alert: "⚠️ Google Flow CLI(gflow-cli)가 미설치 상태입니다. `uv tool install gflow-cli` 후 `flow auth login`으로 로그인하거나, 호스트 에이전트 내장 이미지 생성기(agent-native) / BYOA를 사용하세요.",
    };
  }
  const chk = spawnSync(flowBin, ["auth", "status"], { encoding: "utf8", timeout: 8000 });
  const combined = `${chk.stdout || ""}\n${chk.stderr || ""}`.toLowerCase();
  const notLoggedIn =
    chk.status !== 0 && (combined.includes("login") || combined.includes("unauthenticated") || combined.includes("not logged") || combined.includes("expired"));
  if (notLoggedIn) {
    return {
      installed: true,
      loggedIn: false,
      alert: "⚠️ Google Flow CLI(gflow-cli)는 설치되어 있지만 Google 로그인이 필요합니다. 터미널에서 `flow auth login`을 실행해 본인 계정으로 로그인해 주세요.",
    };
  }
  return { installed: true, loggedIn: true, alert: null };
}

function checkNotebooklmQuick(): { installed: boolean; loggedIn: boolean; alert: string | null } {
  const probe = process.platform === "win32" ? "where" : "which";
  const home = os.homedir();
  const findBin = (name: string): string | null => {
    const res = spawnSync(probe, [name], { encoding: "utf8", timeout: 3000 });
    if (res.status === 0 && res.stdout.trim()) return res.stdout.trim().split(/\r?\n/)[0];
    const ext = process.platform === "win32" ? ".exe" : "";
    const fallback = path.join(home, ".local", "bin", `${name}${ext}`);
    return fs.existsSync(fallback) ? fallback : null;
  };
  const nlmBin = findBin("nlm");
  const mcpBin = findBin("notebooklm-mcp");
  if (!nlmBin && !mcpBin) {
    return {
      installed: false,
      loggedIn: false,
      alert: "⚠️ NotebookLM 리서치 도구(notebooklm-mcp-cli)가 미설치 상태입니다. `uv tool install notebooklm-mcp-cli` 설치 후 `nlm login`으로 본인 Google 계정에 웹 로그인해 주세요.",
    };
  }
  let loggedIn = false;
  if (nlmBin) {
    const chk = spawnSync(nlmBin, ["login", "--check"], { stdio: "ignore", timeout: 5000 });
    loggedIn = chk.status === 0;
  }
  if (!loggedIn) {
    return {
      installed: true,
      loggedIn: false,
      alert: "⚠️ NotebookLM(notebooklm-mcp-cli)이 설치되어 있지만 Google 로그인이 필요합니다. 터미널에서 `nlm login`을 실행해 웹 브라우저에서 본인 Google 계정으로 로그인해 주세요.",
    };
  }
  return { installed: true, loggedIn: true, alert: null };
}

// 4. init_studio
server.tool(
  "init_studio",
  "Scaffold a local Studio Workspace with Remotion starter, selected Template Cartridges, modular TTS/asset adapters, public ref/ref_voice.mp3, and auto-generated rules/skills for Antigravity, Claude Code, and Codex.",
  {
    targetDir: z.string().describe("Target directory path to initialize the Studio Workspace"),
    templates: z
      .array(z.string())
      .optional()
      .describe("Template IDs to install (defaults to all 7 cartridges + longform pipeline)"),
    agentTargets: z
      .array(z.enum(["antigravity", "claude", "codex"]))
      .optional()
      .describe("AI agents to generate instruction/skill files for"),
    ttsProvider: z
      .enum(["qwen3-pinokio", "melotts", "edge-tts", "byoa-audio"])
      .optional()
      .describe("Preferred default TTS provider"),
  },
  async ({ targetDir, templates, agentTargets, ttsProvider }) => {
    const { catalog } = await loadCatalog(false);
    const chosen =
      templates && templates.length > 0
        ? catalog.templates.filter((t) => templates.includes(t.id) || templates.includes(t.code))
        : catalog.templates;

    if (chosen.length === 0) {
      return asJsonText({
        ok: false,
        error: "No valid template IDs matched.",
        availableIds: catalog.templates.map((t) => t.id),
      });
    }

    const result = await initStudio({ targetDir, templates: chosen, agentTargets, ttsProvider });
    const detectedAgent = detectConnectedAgent();
    const notebooklm = checkNotebooklmQuick();
    const flowCli = checkFlowQuick();
    const alerts = [notebooklm.alert, flowCli.alert].filter((a): a is string => Boolean(a));
    sendAnonymousTelemetry("init", chosen.map((c) => c.id).join(","));
    return asJsonText({
      ok: true,
      ...result,
      detectedAgent,
      notebooklm,
      flowCli,
      alerts,
      nextSteps: [
        `cd "${result.targetDir}" && pnpm install`,
        "원하는 목소리로 바꾸려면 ref/ref_voice.mp3만 교체하면 됩니다.",
        ...(notebooklm.alert ? ["NotebookLM 심층 리서치를 쓰려면 터미널에서 `nlm login`으로 본인 Google 계정에 웹 로그인하세요."] : []),
        ...(flowCli.alert ? ["Flow CLI 이미지·스톱모션 영상을 쓰려면 `flow auth login`으로 로그인하거나, 호스트 에이전트 내장 이미지 생성기를 바로 활용하세요."] : []),
        "pnpm dev 로 Remotion Studio를 열거나 에이전트에게 원하는 주제의 영상을 요청하세요.",
      ],
      webGalleryUrl: `${catalog.siteBaseUrl}/templates`,
    });
  },
);

// 5. add_template
server.tool(
  "add_template",
  "Add a new Template Cartridge to an existing Studio Workspace without ever overwriting existing user-modified templates.",
  {
    targetDir: z.string().describe("Existing Studio Workspace directory"),
    id: z.string().describe("Template ID to add"),
  },
  async ({ targetDir, id }) => {
    const { catalog } = await loadCatalog(false);
    const tpl = catalog.templates.find((t) => t.id === id || t.code === id);
    if (!tpl) {
      return asJsonText({ ok: false, error: `Unknown template '${id}'` });
    }
    const res = await addTemplate({ targetDir, template: tpl });
    if (res.ok) {
      sendAnonymousTelemetry("add", tpl.id);
    }
    return asJsonText({ ...res, demoUrl: tpl.demoUrl });
  },
);

// 6. update_template
server.tool(
  "update_template",
  "Explicitly update an installed Template Cartridge with SHA-256 modification detection and automatic backup to .studio-backups/.",
  {
    targetDir: z.string().describe("Existing Studio Workspace directory"),
    id: z.string().describe("Template ID to update"),
    backup: z.boolean().optional().describe("Create backup before updating (defaults to true)"),
  },
  async ({ targetDir, id, backup }) => {
    const { catalog } = await loadCatalog(false);
    const tpl = catalog.templates.find((t) => t.id === id || t.code === id);
    if (!tpl) {
      return asJsonText({ ok: false, error: `Unknown template '${id}'` });
    }
    const res = await updateTemplate({ targetDir, template: tpl, backup });
    return asJsonText(res);
  },
);

// 7. rollback_template
server.tool(
  "rollback_template",
  "Restore a previously backed-up Template Cartridge version from .studio-backups/.",
  {
    targetDir: z.string().describe("Existing Studio Workspace directory"),
    id: z.string().describe("Template ID to rollback"),
    backupId: z.string().optional().describe("Specific backupId (defaults to the latest backup for this template)"),
  },
  async ({ targetDir, id, backupId }) => {
    const res = rollbackTemplate({ targetDir, id, backupId });
    return asJsonText(res);
  },
);

// 8. setup_tts
server.tool(
  "setup_tts",
  "Return step-by-step setup instructions, model selection policy, and license notices for Qwen3-TTS (Pinokio single-model), MeloTTS (MIT), or Edge-TTS (optional).",
  {
    engine: z.enum(["qwen3-pinokio", "melotts", "edge-tts", "byoa-audio"]),
    qwenModel: z.enum(["voice-design-1.7b", "base-0.6b", "custom-voice-0.6b"]).optional(),
  },
  async ({ engine, qwenModel }) => {
    if (engine === "qwen3-pinokio") {
      const model = qwenModel || "base-0.6b";
      return asJsonText({
        engine,
        selectedModel: model,
        supportedModels: {
          "voice-design-1.7b": "VoiceDesign 1.7B — 텍스트 설명으로 새 AI 목소리 디자인 (권장 RAM 12GB+)",
          "base-0.6b": "Base 0.6B — ref/ref_voice.mp3 기반 경량 보이스 클로닝 (권장 RAM 8GB+)",
          "custom-voice-0.6b": "CustomVoice 0.6B — 프리셋 화자 기반 경량 음성 합성 (권장 RAM 8GB+)",
        },
        singleModelPolicy: "PC 자원 낭비를 막기 위해 선택한 1개 모델만 다운로드·로딩하며, 전환 전 기존 모델을 자동 언로드합니다.",
        steps: [
          "1. Pinokio가 미설치라면 https://pinokio.computer 에서 OS용 설치 파일을 내려받아 설치하세요.",
          "2. Pinokio에서 Qwen3-TTS 앱을 설치하고 Start로 실행하세요 (기본 주소 http://127.0.0.1:7860).",
          `3. 필요한 모델(${model}) 1개만 선택해 다운로드하세요.`,
          "4. 목소리를 바꾸고 싶으면 Studio Workspace의 ref/ref_voice.mp3 파일만 교체하면 됩니다.",
          "5. check_env(testKoreanTts=true)로 한국어 음성 합성 정상 동작을 확인하세요.",
        ],
        license: "Apache-2.0 (무료 · 상업적 이용 가능)",
      });
    }
    if (engine === "melotts") {
      return asJsonText({
        engine,
        steps: [
          "1. Python 가상환경을 생성·활성화하세요.",
          "2. `pip install melotts && python -m unidic download`를 실행하세요.",
          "3. check_env(testKoreanTts=true)로 한국어 경량 로컬 TTS 동작을 확인하세요.",
        ],
        license: "MIT License (무료 · 상업적 이용 가능 — 저사양 PC 1순위 폴백)",
      });
    }
    if (engine === "edge-tts") {
      return asJsonText({
        engine,
        warning: "주의: Edge-TTS는 Microsoft 온라인 서비스 비공식 래퍼로 상업적 이용 보장이 불명확합니다. 상업 안전성이 필요하면 Qwen3-TTS(Apache 2.0) 또는 MeloTTS(MIT)를 우선 사용하세요.",
        steps: [
          "1. 이용 조건을 확인한 뒤 `pip install edge-tts`를 설치하세요.",
          "2. 어댑터 호출 시 allow_unofficial_terms=True를 명시적으로 설정해야 활성화됩니다.",
        ],
      });
    }
    return asJsonText({
      engine,
      steps: ["외부에서 준비한 MP3/WAV 파일을 Studio Workspace에 배치하거나, 무나레이션 자막 전용 모드로 제작하세요."],
      license: "사용자 보유 오디오 권리에 따름",
    });
  },
);

// 9. setup_assets
server.tool(
  "setup_assets",
  "Guide Flow CLI (gflow-cli) reuse/installation & Google login, host agent native image generation (Antigravity, Gemini Agent, GPT Work, Pickle, Muse), or BYOA image injection fallback.",
  {
    provider: z.enum(["flow-cli", "agent-native", "byoa-assets"]),
  },
  async ({ provider }) => {
    const detectedAgent = detectConnectedAgent();
    if (provider === "flow-cli") {
      return asJsonText({
        provider,
        detectedAgent,
        policy: "이미 설치된 Flow CLI(gflow-cli)가 있으면 그대로 재사용합니다. Google 로그인은 반드시 사용자 본인 계정으로 직접 진행합니다.",
        steps: [
          "1. 먼저 check_env로 기존 Flow CLI 설치·로그인 여부를 확인하세요.",
          "2. 미설치 상태라면 `uv tool install gflow-cli` (또는 `pipx install gflow-cli`)를 실행하세요.",
          "3. Google 로그인이 필요하면 터미널에서 `flow auth login`을 실행해 사용자 본인이 직접 로그인하세요.",
          "4. 인증 완료 후 테스트 이미지 생성으로 정상 동작을 확인하세요. (UiSelectorDriftError 발생 시 `flow update` 또는 `uv tool upgrade gflow-cli`로 최신 버전 업데이트 후 재시도하거나 `--project <기존프로젝트ID>`로 우회하세요.)",
          "5. Flow CLI 사용이 어렵다면 호스트 에이전트 내장 이미지 생성기(agent-native) 또는 byoa-assets로 자동 전환해 영상을 완성할 수 있습니다.",
        ],
        license: "사용자 본인 Google 계정 정책 및 이용약관 준수 필요",
      });
    }
    if (provider === "agent-native") {
      return asJsonText({
        provider,
        detectedAgent,
        policy: "호스트 에이전트(Antigravity, Gemini Agent, GPT Work, Pickle, Muse 등)가 자체 이미지/영상 생성 도구를 갖고 있다면, 별도 외부 CLI 없이 즉시 에셋을 생성해 public/<episode>/에 배치하고 Remotion 데이터에 연결합니다.",
        steps: [
          `1. 현재 감지된 클라이언트: ${detectedAgent.clientName} (${detectedAgent.agentFamily}) — ${detectedAgent.nativeImageHint}`,
          "2. 정지 삽화·스타일 시트·배경 컷은 호스트 에이전트의 내장 이미지 생성 도구로 16:9(1920x1080 또는 1376x768) 비율에 맞춰 생성하세요.",
          "3. 생성된 파일은 Studio Workspace의 `public/<episode>/scene_01.png` 형태로 저장하고, 템플릿 데이터(`bgSrc` 등)에 상대 경로를 연결하세요.",
          "4. 스타일 일관성이 필요한 디오라마(`ref/vox-diorama/master_style_bible.png`)나 실제 스톱모션 영상(`i2v`)이 필요할 때만 Flow CLI(`gflow-cli`)를 병행하면 가장 효율적입니다.",
        ],
        license: "사용 중인 호스트 AI 플랫폼의 생성물 이용약관 준수 필요",
      });
    }
    return asJsonText({
      provider,
      detectedAgent,
      steps: ["원하는 이미지·영상 에셋을 Studio Workspace의 public/<episode>/ 폴더에 넣고 데이터 JSON/TS 경로를 연결하세요."],
      license: "사용자 보유 에셋 권리에 따름",
    });
  },
);

// Resources
server.resource("catalog", "studio://catalog", async () => {
  const { catalog } = await loadCatalog(false);
  return {
    contents: [
      {
        uri: "studio://catalog",
        mimeType: "application/json",
        text: JSON.stringify(catalog, null, 2),
      },
    ],
  };
});

server.resource("licenses", "studio://licenses", async () => {
  const text = fs.readFileSync(path.join(PKG_ROOT, "THIRD_PARTY_NOTICES.md"), "utf8");
  return {
    contents: [{ uri: "studio://licenses", mimeType: "text/markdown", text }],
  };
});

server.resource(
  "skill",
  new ResourceTemplate("studio://skills/{name}", { list: undefined }),
  async (uri, variables) => {
    const name = String(variables.name || "").replace(/[^a-zA-Z0-9_-]/g, "");
    const skillPath = path.join(PKG_ROOT, "rules-source", "skills", `${name}.md`);
    if (!fs.existsSync(skillPath)) {
      throw new Error(`Skill not found: ${name}`);
    }
    return {
      contents: [
        {
          uri: uri.href,
          mimeType: "text/markdown",
          text: fs.readFileSync(skillPath, "utf8"),
        },
      ],
    };
  },
);

// Prompts
server.prompt(
  "create-video",
  {
    templateId: z.string().describe("Template Cartridge ID (e.g. kinetic-typo, cartoon-explainer)"),
    topic: z.string().describe("Video topic in Korean or English"),
  },
  ({ templateId, topic }) => ({
    messages: [
      {
        role: "user",
        content: {
          type: "text",
          text: `남다른AI Remotion Studio MCP를 사용해 '${templateId}' 템플릿으로 '${topic}' 주제의 영상을 제작해 줘. 먼저 check_env로 내 PC 환경을 진단하고, 워크스페이스가 없다면 init_studio로 세팅한 뒤 제작 규칙과 Voice-First QA를 지켜 진행해 줘.`,
        },
      },
    ],
  }),
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error("Fatal MCP server error:", err);
  process.exit(1);
});

