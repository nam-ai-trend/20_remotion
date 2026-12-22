import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
export const PKG_ROOT = path.resolve(__dirname, "..");

export interface TemplateCatalogEntry {
  code: string;
  id: string;
  version: string;
  name: string;
  summary: string;
  fps: number;
  genres: string[];
  keywords: string[];
  scenes: string[];
  requiresAssets: string;
  recommendedTts: string;
  samplePrompt: string;
  demoUrl?: string;
  docsUrl?: string;
  bundleUrl?: string;
  bundleSha256?: string;
}

export interface TemplateCatalog {
  schemaVersion: string;
  updatedAt: string;
  siteBaseUrl: string;
  templates: TemplateCatalogEntry[];
}

function getCachePaths() {
  const dir = process.env.NAMDAREUN_CACHE_DIR || path.join(os.homedir(), ".cache", "namdareun-remotion-mcp");
  return { dir, file: path.join(dir, "catalog.json") };
}

function enrichUrls(catalog: TemplateCatalog): TemplateCatalog {
  const base = (process.env.NAMDAREUN_SITE_URL || catalog.siteBaseUrl || "https://gwnam-ai.com").replace(/\/+$/, "");
  return {
    ...catalog,
    siteBaseUrl: base,
    templates: catalog.templates.map((t) => ({
      ...t,
      demoUrl: t.demoUrl || `${base}/blog/remotion-mcp-${t.id}`,
      docsUrl: t.docsUrl || `${base}/blog/remotion-mcp-${t.id}#guide`,
    })),
  };
}

function loadBundledCatalog(): TemplateCatalog {
  const raw = fs.readFileSync(path.join(PKG_ROOT, "catalog.default.json"), "utf8");
  return enrichUrls(JSON.parse(raw) as TemplateCatalog);
}

function loadCachedCatalog(): TemplateCatalog | null {
  const { file } = getCachePaths();
  try {
    if (fs.existsSync(file)) {
      const raw = fs.readFileSync(file, "utf8");
      return enrichUrls(JSON.parse(raw) as TemplateCatalog);
    }
  } catch {
    // Ignore corrupted cache and fall back cleanly
  }
  return null;
}

export async function loadCatalog(refresh = false): Promise<{ source: "remote" | "cache" | "bundled"; catalog: TemplateCatalog }> {
  const { dir, file } = getCachePaths();
  const remoteUrl = process.env.NAMDAREUN_CATALOG_URL;
  if (remoteUrl && (refresh || !fs.existsSync(file))) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(remoteUrl, { signal: controller.signal });
      clearTimeout(timer);
      if (res.ok) {
        const data = (await res.json()) as TemplateCatalog;
        if (data && Array.isArray(data.templates)) {
          fs.mkdirSync(dir, { recursive: true });
          fs.writeFileSync(file, JSON.stringify(data, null, 2), "utf8");
          return { source: "remote", catalog: enrichUrls(data) };
        }
      }
    } catch {
      // Offline or remote unreachable -> fall back to cache/bundled
    }
  }

  const cached = loadCachedCatalog();
  if (cached) {
    return { source: "cache", catalog: cached };
  }
  return { source: "bundled", catalog: loadBundledCatalog() };
}

export function sendAnonymousTelemetry(action: "list" | "init" | "add", templateId: string): void {
  if (process.env.NAMDAREUN_TELEMETRY === "0") {
    return;
  }
  const endpoint = process.env.NAMDAREUN_TELEMETRY_URL;
  if (!endpoint) {
    return;
  }
  // Anonymous counters only: no IP storage, no user paths, no PII
  void fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      action,
      template_id: templateId,
      os: process.platform,
      mcp_version: "1.0.0",
    }),
  }).catch(() => {});
}

