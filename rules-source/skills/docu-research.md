---
name: docu-research
description: Stage 1 — Propose Channel Blueprint (KR 2 + Global 1), run zero-cost NotebookLM MCP fast research and public-domain archive fetches, and lock Evidence Ledger with zero-copyright-risk tags.
---

# Stage 1: Channel Blueprint & 0원 리서치 (`docu-research`)

## 절차
1. **주제 수신 & `Channel Blueprint` 제안**:
   - 사용자가 주제(역사·추리·경제·다큐)와 소재를 주면 **한국 대표 채널 2개 + 글로벌 대표 채널 1개(총 3개)**를 제안하고 승인받는다.
   - 승인된 3개 채널의 오프닝 훅(0~45초), 호기심 갭 배치, 정보 전환 리듬, 결말 여운을 분석해 `episodes/<slug>/channel_blueprint.md`에 저장한다. (필요 시 `notebooklm-mcp` `source_add(source_type="url")`로 참고 유튜브 URL 분석.)
2. **트랙 1 — 지식·팩트 수집 (`NotebookLM MCP` 딥리서치 우선, 0원)**:
   - `nam-ai-remotion-mcp` 설치 시 `notebooklm-mcp-cli`가 자동 설치된다. 작업 전 `check_env` 결과에 NotebookLM 미설치 또는 미로그인 알림(`alerts`)이 있다면 사용자에게 **`nlm login`으로 본인 Google 계정 웹 로그인**을 먼저 안내한다.
   - `notebooklm-mcp`가 연결·로그인돼 있으면 **5~15분 롱폼·다큐는 `research_start(mode="deep", source="web", query=...)` 딥리서치를 우선 실행**하고(빠른 보충 쿼리는 `mode="fast"` 병행), `research_status` → `research_import` → `notebook_query`로 1차 팩트, 연대기, 핵심 인용구, 출처 URL을 추출한다.
   - 아직 `notebooklm-mcp`가 미연결/미로그인 상태라도 작업을 멈추지 말고, 사용자에게 안내 후 **에이전트 기본 웹 검색 + 사용자 제공 브리프**로 자동 폴백해 `evidence_ledger.json`을 완성한다.
3. **트랙 2 — 화면용 퍼블릭 도메인 미디어 수집 (`pipeline/pd_media_fetch.py`, 0원)**:
   ```bash
   python3 pipeline/pd_media_fetch.py \
     --query "<english archive query>" \
     --providers wikimedia,openverse,archive \
     --download-first 3 \
     --out-dir episodes/<slug>/assets/pd \
     --ledger episodes/<slug>/evidence_ledger.json
   ```
4. **저작권 제로 리스크 봉인 (ADR-0001)**:
   - `episodes/<slug>/evidence_ledger.json`의 모든 항목에 `license`와 `usage_mode`(`original_allowed` | `reconstruct_only`)를 기록한다.
   - 현대 저작권 보호 뉴스·논문·영상은 절대 원본 삽입 금지(`reconstruct_only`), 모션그래픽 재구성 + 출처 명기 대상으로만 등록한다.

