/**
 * Cloudflare Worker for Namdareun AI Remotion Studio MCP Hub:
 * - GET  /api/mcp/catalog        -> Serves R2 catalog.json with Edge cache
 * - POST /api/mcp/telemetry      -> Records anonymous template usage counts in D1
 * - GET  /templates              -> Template Cartridge Gallery with D1 popularity counts
 * - GET  /templates/:id          -> 1:1 Template Hub (R2 demo video, 3-agent 1-click MCP setup,
 *                                   scene breakdown, ref_voice.mp3 guide, license badges)
 */

const ALLOWED_ACTIONS = new Set(["list", "init", "add", "view"]);
const ALLOWED_OS = new Set(["darwin", "win32", "linux", "web"]);

function escapeHtml(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

async function readCatalog(env) {
  const obj = await env.STUDIO_R2.get("catalog.json");
  if (!obj) {
    return null;
  }
  const text = await obj.text();
  return JSON.parse(text);
}

async function recordTelemetry(env, { templateId, action, os }) {
  const safeId = String(templateId || "all").slice(0, 64).replace(/[^a-zA-Z0-9_-]/g, "");
  const safeAction = ALLOWED_ACTIONS.has(action) ? action : "view";
  const safeOs = ALLOWED_OS.has(os) ? os : "web";
  const day = new Date().toISOString().slice(0, 10);
  const now = new Date().toISOString();

  await env.STUDIO_D1.prepare(
    `INSERT INTO telemetry_daily (day, template_id, action, os, count)
     VALUES (?, ?, ?, ?, 1)
     ON CONFLICT(day, template_id, action, os) DO UPDATE SET count = count + 1`,
  )
    .bind(day, safeId, safeAction, safeOs)
    .run();

  if (safeAction === "view") {
    await env.STUDIO_D1.prepare(
      `INSERT INTO template_stats (template_id, views, installs, updated_at)
       VALUES (?, 1, 0, ?)
       ON CONFLICT(template_id) DO UPDATE SET views = views + 1, updated_at = excluded.updated_at`,
    )
      .bind(safeId, now)
      .run();
  } else if (safeAction === "init" || safeAction === "add") {
    await env.STUDIO_D1.prepare(
      `INSERT INTO template_stats (template_id, views, installs, updated_at)
       VALUES (?, 0, 1, ?)
       ON CONFLICT(template_id) DO UPDATE SET installs = installs + 1, updated_at = excluded.updated_at`,
    )
      .bind(safeId, now)
      .run();
  }
}

async function getStatsMap(env) {
  const map = new Map();
  try {
    const res = await env.STUDIO_D1.prepare(
      `SELECT template_id, views, installs FROM template_stats`,
    ).all();
    for (const row of res.results || []) {
      map.set(row.template_id, { views: Number(row.views || 0), installs: Number(row.installs || 0) });
    }
  } catch {
    // Graceful fallback if D1 table is empty or unavailable
  }
  return map;
}

function renderGalleryHtml(catalog, statsMap, env) {
  const youtubeUrl = env.YOUTUBE_CHANNEL_URL || "#";
  const blogUrl = env.BLOG_BASE_URL || "#";
  const cards = catalog.templates
    .map((t) => {
      const st = statsMap.get(t.id) || { views: 0, installs: 0 };
      return `
      <article class="card">
        <div class="meta">
          <span class="badge code">${escapeHtml(t.code)}</span>
          <span class="badge mit">MIT · 무료</span>
          <span class="stat">조회 ${st.views} · 설치 ${st.installs}</span>
        </div>
        <h2><a href="/templates/${escapeHtml(t.id)}">${escapeHtml(t.name)}</a></h2>
        <p>${escapeHtml(t.summary)}</p>
        <div class="chips">${(t.scenes || []).map((s) => `<span>${escapeHtml(s)}</span>`).join("")}</div>
        <a class="cta" href="/templates/${escapeHtml(t.id)}">데모 영상 &amp; 1클릭 MCP 설정 →</a>
      </article>`;
    })
    .join("\n");

  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>남다른AI Remotion Studio MCP — 무료 모션그래픽 템플릿 갤러리</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;background:#0e0f12;color:#f4f4f6;margin:0;padding:40px 20px}
    .wrap{max-width:1080px;margin:0 auto}
    header{border-bottom:1px solid #262932;padding-bottom:24px;margin-bottom:32px}
    .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:20px}
    .card{background:#16181f;border:1px solid #262932;padding:20px;display:flex;flex-direction:column;gap:12px}
    .meta{display:flex;gap:8px;align-items:center;font-size:12px;color:#a0a7b8}
    .badge{padding:2px 8px;font-weight:700}
    .code{background:#ffc21a;color:#111}
    .mit{background:#1f3b2d;color:#6ee7b7}
    .stat{margin-left:auto}
    h2{margin:0;font-size:18px}
    h2 a{color:#fff;text-decoration:none}
    p{margin:0;color:#b8bfd0;font-size:14px;line-height:1.55}
    .chips{display:flex;flex-wrap:wrap;gap:6px}
    .chips span{font-size:11px;background:#222633;padding:3px 7px;color:#cfd6e6}
    .cta{margin-top:auto;color:#ffc21a;text-decoration:none;font-weight:700;font-size:14px}
    .notice{margin-top:36px;padding:16px;background:#16181f;border-left:3px solid #ffc21a;font-size:13px;color:#c9d0df}
  </style>
</head>
<body>
  <div class="wrap">
    <header>
      <h1>남다른AI Remotion Studio MCP</h1>
      <p>Antigravity · Claude Code · Codex에서 1줄로 설치하는 100% 무료 오픈소스 모션그래픽 템플릿 카트리지</p>
      <p><a href="${escapeHtml(youtubeUrl)}" style="color:#ffc21a">유튜브 채널</a> · <a href="${escapeHtml(blogUrl)}" style="color:#ffc21a">블로그 가이드</a></p>
    </header>
    <section class="grid">${cards}</section>
    <section class="notice">
      <strong>라이선스 &amp; 상업적 이용 안내:</strong> 남다른AI 자체 코드(MIT)는 100% 무료·상업적 이용 가능. Remotion은 개인 및 3인 이하 소규모 팀 무료 상업 이용(4인 이상 기업은 Company License 필요). Qwen3-TTS(Apache 2.0) · MeloTTS(MIT) 상업 이용 가능 · Edge-TTS는 비공식 선택 옵션(약관 확인 필요).
    </section>
  </div>
</body>
</html>`;
}

function renderDetailHtml(tpl, stats, env) {
  const mcpJson = JSON.stringify(
    {
      mcpServers: {
        "nam-ai-remotion": {
          command: "npx",
          args: ["-y", "nam-ai-remotion-mcp"],
        },
      },
    },
    null,
    2,
  );
  const claudeCmd = "claude mcp add nam-ai-remotion -- npx -y nam-ai-remotion-mcp";
  const codexCmd = "codex mcp add nam-ai-remotion -- npx -y nam-ai-remotion-mcp";
  const videoUrl = tpl.previewVideoUrl || `${(env.R2_PUBLIC_URL || "").replace(/\/+$/, "")}/demos/${tpl.id}/preview.mp4`;

  return `<!doctype html>
<html lang="ko">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>${escapeHtml(tpl.code)} ${escapeHtml(tpl.name)} — 남다른AI Remotion Studio MCP</title>
  <style>
    body{font-family:system-ui,-apple-system,sans-serif;background:#0e0f12;color:#f4f4f6;margin:0;padding:40px 20px}
    .wrap{max-width:920px;margin:0 auto}
    a{color:#ffc21a}
    video{width:100%;background:#000;border:1px solid #262932;margin:16px 0}
    pre{background:#16181f;border:1px solid #262932;padding:14px;overflow:auto;font-size:13px}
    .tabs{display:flex;gap:8px;margin-top:12px}
    .tabs button{background:#222633;color:#fff;border:1px solid #353b4d;padding:8px 14px;cursor:pointer}
    .tabs button.active{background:#ffc21a;color:#111;font-weight:700}
    .panel{display:none}.panel.active{display:block}
    .box{background:#16181f;border:1px solid #262932;padding:18px;margin:18px 0}
  </style>
</head>
<body>
  <div class="wrap">
    <p><a href="/templates">← 전체 템플릿 갤러리</a></p>
    <h1>${escapeHtml(tpl.code)} ${escapeHtml(tpl.name)} <small>(v${escapeHtml(tpl.version)})</small></h1>
    <p>${escapeHtml(tpl.summary)}</p>
    <p style="font-size:13px;color:#9aa3b8">조회 ${stats.views} · 설치 ${stats.installs} · FPS ${escapeHtml(tpl.fps)}</p>

    <video controls playsinline preload="metadata" src="${escapeHtml(videoUrl)}"></video>

    <section class="box" id="setup">
      <h2>3대 AI 에이전트 1클릭 MCP 설정</h2>
      <div class="tabs">
        <button class="active" onclick="showTab('antigravity', this)">Antigravity</button>
        <button onclick="showTab('claude', this)">Claude Code</button>
        <button onclick="showTab('codex', this)">Codex</button>
      </div>
      <div id="tab-antigravity" class="panel active"><pre>${escapeHtml(mcpJson)}</pre></div>
      <div id="tab-claude" class="panel"><pre>${escapeHtml(claudeCmd)}</pre></div>
      <div id="tab-codex" class="panel"><pre>${escapeHtml(codexCmd)}</pre></div>
    </section>

    <section class="box" id="guide">
      <h2>복붙용 시작 프롬프트</h2>
      <pre>${escapeHtml(tpl.samplePrompt)}</pre>
      <h3>목소리 변경 방법</h3>
      <p>원하는 목소리로 바꾸려면 Studio Workspace의 <code>ref/ref_voice.mp3</code>만 교체하면 됩니다.</p>
      <h3>포함된 씬(Scene)</h3>
      <ul>${(tpl.scenes || []).map((s) => `<li><code>${escapeHtml(s)}</code></li>`).join("")}</ul>
    </section>

    <section class="box">
      <h2>라이선스 &amp; 상업적 이용 조건</h2>
      <ul>
        <li><strong>남다른AI 자체 코드</strong>: MIT License (무료 · 상업적 이용 가능)</li>
        <li><strong>Remotion</strong>: 개인 및 3인 이하 소규모 팀 무료 상업 이용 (4인 이상 기업은 Company License 필요)</li>
        <li><strong>Qwen3-TTS (Pinokio)</strong>: Apache 2.0 (무료 · 상업적 이용 가능, 단일 모델 선택 로딩)</li>
        <li><strong>MeloTTS</strong>: MIT (저사양 PC 1순위 한국어 무료 로컬 폴백)</li>
        <li><strong>Edge-TTS</strong>: 선택 옵션 (비공식 래퍼, 상업적 이용 전 서비스 약관 확인 필요)</li>
      </ul>
    </section>
  </div>
  <script>
    function showTab(id, btn){
      document.querySelectorAll('.panel').forEach(p=>p.classList.remove('active'));
      document.querySelectorAll('.tabs button').forEach(b=>b.classList.remove('active'));
      document.getElementById('tab-'+id).classList.add('active');
      btn.classList.add('active');
    }
  </script>
</body>
</html>`;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const { pathname } = url;

    if (request.method === "GET" && pathname === "/api/mcp/catalog") {
      const catalog = await readCatalog(env);
      if (!catalog) {
        return new Response(JSON.stringify({ error: "catalog.json not found in R2" }), {
          status: 404,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify(catalog), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Cache-Control": "public, max-age=300",
        },
      });
    }

    if (request.method === "POST" && pathname === "/api/mcp/telemetry") {
      try {
        const body = await request.json();
        await recordTelemetry(env, {
          templateId: body?.template_id,
          action: body?.action,
          os: body?.os,
        });
        return new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      } catch {
        return new Response(JSON.stringify({ ok: false, error: "Invalid telemetry payload" }), {
          status: 400,
          headers: { "Content-Type": "application/json" },
        });
      }
    }

    if (request.method === "GET" && (pathname === "/templates" || pathname === "/templates/")) {
      const catalog = await readCatalog(env);
      if (!catalog) return new Response("Catalog not available", { status: 503 });
      const statsMap = await getStatsMap(env);
      return new Response(renderGalleryHtml(catalog, statsMap, env), {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }

    const detailMatch = pathname.match(/^\/templates\/([a-zA-Z0-9_-]+)$/);
    if (request.method === "GET" && detailMatch) {
      const id = detailMatch[1];
      const catalog = await readCatalog(env);
      if (!catalog) return new Response("Catalog not available", { status: 503 });
      const tpl = catalog.templates.find((t) => t.id === id);
      if (!tpl) return new Response("Template not found", { status: 404 });

      await recordTelemetry(env, { templateId: id, action: "view", os: "web" });
      const statsMap = await getStatsMap(env);
      const stats = statsMap.get(id) || { views: 1, installs: 0 };
      return new Response(renderDetailHtml(tpl, stats, env), {
        status: 200,
        headers: { "Content-Type": "text/html; charset=utf-8" },
      });
    }

    return new Response("Not Found", { status: 404 });
  },
};

