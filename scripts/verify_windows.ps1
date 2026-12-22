# Windows 11 One-Click E2E Verification Script for Namdareun AI Remotion Studio MCP
$ErrorActionPreference = "Stop"

Write-Host "=== [1/5] Node & Python check ==="
node --version
python --version

Write-Host "=== [2/5] Install & Build MCP server ==="
npm install --no-audit --no-fund
npm run build

Write-Host "=== [3/5] Phase 1 QA & Security Audit ==="
python tests/phase1_qa.py
python tests/phase4_windows_compat.py

Write-Host "=== [4/5] Phase 2 & 3 MCP Protocol + R2/Worker QA ==="
node tests/phase2_qa.mjs
node tests/phase3_qa.mjs

Write-Host "=== [5/5] Live Windows Environment Diagnostic ==="
python adapters/env_diagnostic.py

Write-Host "=== WINDOWS E2E VERIFICATION PASSED ==="

