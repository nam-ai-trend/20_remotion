# 남다른AI Remotion Studio MCP (`nam-ai-remotion-mcp`)

Antigravity, Claude Code, Codex에서 **남다른AI Remotion 정식 모션그래픽 `Template Cartridge` 8종(`#00`~`#07`)**과 **공통 5단계 롱폼 제작 파이프라인 스킬(리서치·대본·Voice-First QA·스토리보드·렌더 QA)**을 1줄 설정으로 설치·활용할 수 있는 100% 무료 오픈소스 로컬 MCP 패키지입니다.

## 빠른 설치 (`npx`)
- **Claude Code**: `claude mcp add nam-ai-remotion -- npx -y nam-ai-remotion-mcp`
- **Codex**: `codex mcp add nam-ai-remotion -- npx -y nam-ai-remotion-mcp`
- **Antigravity**: MCP 설정에 `"nam-ai-remotion": { "command": "npx", "args": ["-y", "nam-ai-remotion-mcp"] }` 추가

## 주요 특징
- **3대 AI 에이전트 완벽 지원**: Antigravity, Claude Code, Codex용 제작 규칙과 스킬(리서치·대본·Voice-First QA·스토리보드·렌더 QA)을 단일 원본에서 자동 생성합니다.
- **로컬 0원 렌더링**: Remotion 렌더링과 TTS/이미지 생성은 모두 사용자 본인의 PC 및 계정에서 실행됩니다.
- **모듈형 로컬 TTS & 자동 폴백**:
  - 1순위: **Pinokio 기반 Qwen3-TTS** (단일 모델 선택 로딩: `VoiceDesign 1.7B` / `Base 0.6B` / `CustomVoice 0.6B`)
  - 2순위: 저사양 PC용 한국어 무료 로컬 폴백 **MeloTTS (MIT)**
  - 선택 옵션: **Edge-TTS** (온라인 서비스 이용약관 확인 후 선택 활성화)
- **목소리 커스터마이징**: **원하는 목소리로 바꾸려면 `ref/ref_voice.mp3`만 교체하면 됩니다.** (기본 탑재된 `ref/ref_voice.mp3`는 Qwen3-TTS `VoiceDesign 1.7B`로 신규 생성한 권리 안전 AI 샘플입니다.)
- **안전한 프로젝트 업데이트**: 카탈로그 갱신과 프로젝트 업데이트를 분리하며, 사용자가 수정한 프로젝트는 절대 자동으로 덮어쓰지 않고 백업/복구를 지원합니다.

## 라이선스 안내
- 남다른AI 자체 코드: **MIT License** ([LICENSE](./LICENSE))
- 외부 도구(Remotion, Qwen3-TTS, MeloTTS, Edge-TTS, Flow CLI 등) 및 에셋의 무료·상업적 이용 조건은 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)와 MCP `check_env` 진단 결과에서 확인할 수 있습니다.

