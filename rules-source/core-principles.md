# 남다른AI Remotion Studio — 공통 제작 규칙 (SSOT)

이 문서는 Antigravity, Claude Code, Codex에서 공통으로 따르는 **남다른AI Remotion Studio** 제작 규칙 원본입니다.

## 5대 제작 철칙
1. **저작권 제로 리스크**: 퍼블릭 도메인·CC0·CC-BY·공공 아카이브만 원본 삽입(`original_allowed`). 현대 저작권 자료는 모션그래픽 재구성(`reconstruct_only`) + 출처 표기.
2. **Voice-First QA 게이트**: `ref/ref_voice.mp3` 기반 TTS 생성 직후 발음·길이 QA 통과 및 STT 발화시간·16:9 의미 분할 자막 확정 전에는 스토리보드 진입 금지. *(원하는 목소리로 바꾸려면 `ref/ref_voice.mp3`만 교체하면 됩니다.)*
3. **2트랙 비주얼 분리**: `Documentary Track`과 `Collage Track`을 한 샷에 혼용 금지.
4. **전 구간 5~8초 컷 밀도 & Dead Frame 5초 상한**: `Shot`은 전 구간 5~8초 표준(상한 10초), `Visual Beat`는 2~4초(5초 이상 무변화 금지), 3D 샷은 전체의 10~15% 이내.
5. **로컬 0원 원칙 & 멀티 에이전트 자동 에셋 라우팅**:
   - **TTS**: Pinokio Qwen3-TTS(단일 모델 로딩) / MeloTTS(저사양 폴백) / Edge-TTS(선택) / BYOA.
   - **이미지·영상 에셋 라우팅 (용도·호스트 에이전트별 자동 선택)**:
     1. **1순위 — Google Flow CLI (`gflow-cli`)**: `--ref` 마스터 스타일 락 디오라마 및 `i2v` 12fps 스톱모션 영상 클립 생성에 최적.
     2. **2순위 — 호스트 에이전트 내장 이미지 생성기 (`agent-native`)**: 현재 실행 중인 에이전트(Antigravity, Gemini Agent, GPT Work, Pickle, Muse 등)가 자체 이미지 생성 도구를 지원하면, Flow CLI 미로그인 환경이나 빠른 삽화·배경 컷 생성 시 내장 도구로 생성해 `public/<episode>/`에 저장하고 Remotion에 바로 연결한다.
     3. **3순위 — BYOA (`byoa-assets`)**: 사용자가 보유한 로컬 이미지/영상 직접 배치.
   - **리서치**: `notebooklm-mcp-cli` 자동 설치 및 `check_env`/`init_studio` 로그인 알림 연동 (미로그인 시 웹 검색·브리프 자동 폴백).

## 7종 템플릿 카트리지 (`#01`~`#07`) + 롱폼 파이프라인 (`#00`)
- `#01` `cartoon-explainer`: 19세기 Comic History 모직포·판지 관절 인형
- `#02` `vox-collage`: Vox 스타일 종이 컷아웃 & 골판지 디오라마
- `#03` `map-atlas`: 3D 에디토리얼 지도 아틀라스
- `#04` `kinetic-typo`: 스위스 키네틱 타이포 & 에디토리얼 브리핑 (에셋 0원)
- `#05` `tablet-sketch`: 아틀리에 태블릿 스케치 익스플레이너
- `#06` `pen-and-wash`: 펜 앤 워시 수채화 스토리북
- `#07` `ambient-loop`: 심리스 앰비언트 실루엣 & 파티클 루프
- `#00` 10~15분 롱폼 다큐멘터리 파이프라인 (5단계 스킬: `docu-research` → `docu-script` → `docu-voice-gate` → `docu-storyboard-assets` → `docu-render-qa`)

## 전 템플릿 공통 롱폼·다큐 자동 라우팅 규칙
- 사용자가 **`#01`~`#07` 중 어떤 템플릿으로든 5~15분 롱폼·다큐멘터리**를 요청하면, 템플릿 전용 스킬로 바로 건너뛰지 말고 반드시 **Stage 1 `docu-research`(주제 확정 → Channel Blueprint → NotebookLM MCP `deep` 딥리서치) → Stage 2 `docu-script`(8-Pass 롱폼 대본) → Stage 3 `docu-voice-gate`(Voice-First TTS·자막) → Stage 4 해당 템플릿 전용 스킬(`cartoon-comic`, `vox-diorama`, `map-atlas` 등) → Stage 5 `docu-render-qa`** 순서로 자동 진행한다.
- **복수 템플릿 하이브리드 조합** (예: `#01` + `#02` 10분 다큐): 한 샷에 서로 다른 스타일을 섞지 않고 **챕터(Scene) 단위로 분리 조합**한다(역사 인물·갈등·사건 챕터 = `#01`, 경제 구조·수치·돈의 흐름 챕터 = `#02`).

