-- Cloudflare D1 schema for anonymous template views & MCP install telemetry
-- Strictly anonymous counters: no IP, no user identifiers, no local file paths.

CREATE TABLE IF NOT EXISTS template_stats (
  template_id TEXT PRIMARY KEY,
  views INTEGER NOT NULL DEFAULT 0,
  installs INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS telemetry_daily (
  day TEXT NOT NULL,
  template_id TEXT NOT NULL,
  action TEXT NOT NULL,
  os TEXT NOT NULL,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, template_id, action, os)
);

