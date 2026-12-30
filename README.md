# 남다른AI Remotion Studio MCP (`nam-ai-remotion-mcp`)

Antigravity, Claude Code, Codex, Gemini Agent, GPT Work, Pickle, Muse 등 다양한 AI 에이전트에서 **남다른AI Remotion 정식 모션그래픽 `Template Cartridge` 8종(`#00`~`#07`)**과 **공통 5단계 제작 파이프라인 스킬(리서치 · 리텐션 대본 · Voice-First QA · 스토리보드 · 렌더 QA)**을 한 줄로 설치·활용할 수 있는 100% 무료 오픈소스 로컬 MCP 패키지입니다.

- **템플릿 갤러리 & 데모**: https://gwnam-ai.com/templates
- **npm 패키지**: https://www.npmjs.com/package/nam-ai-remotion-mcp

---

## 빠른 시작 (초보자용 채팅 복붙 2줄)

### 1) MCP 서버 등록 (PC당 최초 1회)
터미널을 열지 않고 사용 중인 AI 에이전트 채팅창에 아래 한 줄을 그대로 붙여넣으세요:

> **`MCP 서버 설정에 nam-ai-remotion 이름으로 npx -y nam-ai-remotion-mcp@latest 등록해 줘. 등록 끝나면 재시작 방법도 알려줘.`**

*(터미널 직접 등록 시)*
- **Claude Code**: `claude mcp add nam-ai-remotion -- npx -y nam-ai-remotion-mcp@latest`
- **Codex**: `codex mcp add nam-ai-remotion -- npx -y nam-ai-remotion-mcp@latest`
- **Antigravity / 일반 MCP JSON**:
  ```json
  {
    "mcpServers": {
      "nam-ai-remotion": {
        "command": "npx",
        "args": ["-y", "nam-ai-remotion-mcp@latest"]
      }
    }
  }
  ```

### 2) 새 빈 폴더 열고 스튜디오 초기화 (프로젝트마다 1줄)
> **`nam-ai-remotion MCP로 이 폴더에 Remotion 스튜디오 초기화하고 #02 vox-collage 템플릿 설치해 줘.`**

---

## 주요 특징

- **멀티 에이전트 자동 인지 & 용도별 3단계 에셋 라우팅**:
  - MCP 연결 시 호스트 클라이언트(**Antigravity · Gemini Agent · GPT Work · Codex · Pickle · Muse · Claude Code**)를 자동 감지합니다.
  - **1순위 (`flow-cli`)**: Google Flow CLI(`gflow-cli`)로 `--ref` 마스터 스타일 락 크로마그린 3×2/4×2 에셋 팩 생성 → `pipeline/vox_asset_lib.py` 자동 슬라이싱 및 공용 라이브러리 누적 재사용
  - **2순위 (`agent-native`)**: Flow 미로그인 환경이거나 빠른 정지 삽화가 필요할 때 호스트 에이전트 내장 이미지 생성기로 바로 생성해 `public/<episode>/`에 연결
  - **3순위 (`byoa-assets`)**: 사용자가 보유한 로컬 이미지·영상 직접 주입
- **동반 CLI 자동 설치 & 로그인 알림 (`postinstall` + `check_env` + `init_studio`)**:
  - 설치 시 **`notebooklm-mcp-cli`**(0원 심층 리서치)와 **`gflow-cli`**(Google Flow 이미지·영상 생성)를 자동 설치합니다. *(오프라인/제한 환경에서도 안전하게 스킵)*
  - `check_env` 및 `init_studio` 실행 시 미설치 또는 Google 미로그인 상태라면 `nlm login` / `flow auth login` 안내 알림(`alerts`)을 자동으로 표시합니다. (로그인은 반드시 본인 Google 계정으로 웹 브라우저에서 진행)
- **완성형 번들 에셋 · 파이프라인 스크립트 & 동적 레지스트리**:
  - SIL OFL 폰트 18종, 공용 스튜디오 효과음(`public/sfx/` 8종), 기본 CC0 앰비언트 음원(`public/bgm/` 2곡), **주제 맞춤형 0원 CC0 BGM 생성기(`pipeline/bgm_gen.py`)**, `vox-diorama` 마스터 스타일 바이블(`ref/vox-diorama/`)·38종 공용 컷아웃 에셋(`public/shared/vox-assets/`)·자동 슬라이서 및 도감 검색기(`pipeline/vox_asset_lib.py list/slice/register`), `comic-history` 모직포 스타일 앵커(`ref/comic-history/`)·4×2 파츠 생성기(`pipeline/comic_puppet_gen.py`), `map-atlas` 무료 실측 DEM/위성 지형 생성기(`pipeline/map_atlas_prep.py`), 롱폼 다큐 유틸(`pd_media_fetch.py`, `watch_inspect.py`, `final_qa.py`), **Hard-Fail 정적 검증 & 취약 컷 타겟팅기(`pipeline/validate_storyboard.py`)**, Three.js 3D 의존성(`three`, `@remotion/three`, `@react-three/fiber`)을 템플릿 설치 시 자동 배치합니다.
  - 일부 템플릿만 선택해 초기화하거나 `add_template`으로 추가해도 `src/core/registry.ts`가 자동 동기화되어 `pnpm typecheck`가 즉시 통과합니다.
- **전 템플릿 공통 5단계 딥리서치 롱폼 파이프라인 (`docu-research` deep → `docu-script` 8-Pass)**:
  - `#00`뿐만 아니라 `#01`~`#07` 어떤 템플릿으로든 5~15분 롱폼·다큐를 요청하면 자동으로 **NotebookLM MCP `deep` 딥리서치 → 8-Pass 리텐션 대본 → Voice-First TTS/자막 → 템플릿 전용 스킬(복수 템플릿 시 챕터 단위 분리 조합) → 렌더 QA**를 수행합니다.
- **모듈형 로컬 TTS & 자동 폴백**:
  - 1순위: **Pinokio 기반 Qwen3-TTS** (단일 모델 선택 로딩: `VoiceDesign 1.7B` / `Base 0.6B` / `CustomVoice 0.6B`, `ref_text` 생략 시 `x-vector only` 자동 전환)
  - 2순위: 저사양 PC용 한국어 무료 로컬 폴백 **MeloTTS (MIT)**
  - 선택 옵션: **Edge-TTS** (이용약관 명시 동의 후 활성화) / **BYOA** (무나레이션 또는 외부 오디오)
- **목소리 커스터마이징**: **원하는 목소리로 바꾸려면 `ref/ref_voice.mp3`만 교체하면 됩니다.** (기본 탑재된 `ref/ref_voice.mp3`는 Qwen3-TTS `VoiceDesign 1.7B`로 신규 생성한 권리 안전 AI 샘플입니다.)
- **안전한 프로젝트 업데이트**: 카탈로그 갱신과 프로젝트 업데이트를 분리하며, 사용자가 수정한 파일은 절대 덮어쓰지 않고 자동 백업·롤백(`update_template` / `rollback_template`)을 지원합니다.

---

## 포함 템플릿 카트리지 (8종)

| 코드 | ID | 설명 |
| :---: | :--- | :--- |
| **`#01`** | `cartoon-explainer` | 19세기 Comic History 모직포·판지 관절 인형 (`v4.1`: 스토리보드-퍼스트 자유 키프레임 안무, Hero Scale 60~72%, Flow 4×2 모직포 파츠 필수·`parts: {}` 금지, 주제별 비-지도 배경 `bgImageSrc`, 대형 말풍선·1.5배 자막) |
| **`#02`** | `vox-collage` | Vox 종이 컷아웃 & Three.js 3D 코드 디오라마 (`v3.2`: 100% 3D 무대·구형 2D PPT 금지, 1점 투시 3D 무대 3종 프롬프트 공식 & 누적 저장, 정예 3~5개 3분할 배치·순차 빌드업, 7종 문맥 모션, `vox_asset_lib.py list`·Hard-Fail 검증 & `worstCaseQaTargets`) |
| **`#03`** | `map-atlas` | Three.js 3D 에디토리얼 지도 아틀라스 (`v1.1`: `pipeline/map_atlas_prep.py` 위경도 1줄 무료 실측 DEM/위성 타일 자동 생성 + 프로시저럴 폴백) |
| **`#04`** | `kinetic-typo` | 스위스 키네틱 타이포 & 에디토리얼 브리핑 (100% 코드 구동, 에셋 0원) |
| **`#05`** | `tablet-sketch` | 아틀리에 태블릿 스케치 익스플레이너 (단일 캔버스 연필·스타일러스 드로잉) |
| **`#06`** | `pen-and-wash` | 펜 앤 워시 수채화 스토리북 (수채화 워시 리빌 · 2.5D 패럴랙스) |
| **`#07`** | `ambient-loop` | 심리스 앰비언트 실루엣 & 파티클 무한 루프 (`v1.1`: 주제별 원화, 씬당 9~12초 비례 확장, 기본 Qwen3-TTS·자막 + `pipeline/bgm_gen.py` 주제 맞춤형 CC0 BGM) |
| **`#00`** | `longform-docu` | 10~15분 롱폼 다큐멘터리 에디토리얼 (45종 키네틱 뼈대 + 5단계 파이프라인) |

---

## 라이선스 안내
- 남다른AI 자체 코드: **MIT License** ([LICENSE](./LICENSE))
- 외부 도구(Remotion, Qwen3-TTS, MeloTTS, Edge-TTS, Flow CLI, NotebookLM CLI 등) 및 에셋의 무료·상업적 이용 조건은 [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md)와 MCP `check_env` 진단 결과에서 확인할 수 있습니다.
