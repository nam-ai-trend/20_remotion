---
name: vox-diorama
description: Produce Vox-style handcrafted 3D paper-cutout & corrugated cardboard stop-motion videos using the `vox-collage` v3.2 Remotion cartridge (100% `collage_diorama` with Three.js `DioramaStage3D` — NO flat 2D PPT scenes). Enforces storyboard-first asset & motion planning (`vox_asset_lib.py list`), 2x context-matched asset creation (3-4 chroma-green 4x2 packs = 20-28 new props + 2-3 topic stages per 1-min video), strict reuse caps (props <=3x, stages <=2x, no consecutive identical stages), 75%+ 3-depth density, and 7 contextual mechanical motions (`stackBuilds`, `hingeReveal`, `stamp-drop`, `arcTransfers`, `spotlightReveal`, `scaleRig`, `physicsSpills`).
---

# Vox Paper-Cutout 3D Diorama 제작 스킬 (`vox-diorama` v3.2)

- **골든 스타일 레퍼런스**: `ref/vox-diorama/master_style_bible.png` + `ref/vox-diorama/STYLE_GUIDE.md`
- **골든 비주얼/밀도/모션 목표**: `starbucks-vox-3min.mp4` / `out/VoxDioramaCoffeeDemo.mp4`
- **공용 에셋 도감 (SSOT)**: `ref/vox-diorama/ASSETS.md` (`python3 pipeline/vox_asset_lib.py list`로 검색)
- **공용 에셋 저장소**: `public/shared/vox-assets/` (`backgrounds/`, `characters/`, `props/`, `icons/`)

---

## 핵심 철칙

### 1. 100% 3D 디오라마 무대 (`collage_diorama` + `use3dStage: true`) — 구형 2D PPT 씬 금지!
- **`collage_split`, `collage_chart`, `collage_board`, `collage_hero` 같은 구형 2D PPT 씬 사용 금지.**
- 비교·수치·매출·성적표 컷도 전부 3D 디오라마 무대 위 물리 소품(`scaleRig`, `stackBuilds`, `physicsSpills`, 입체 장부·금고)으로 표현한다.

### 2. 문맥 맞춤형 에셋 2배 확보 & 엄격한 중복 상한 (돌려막기 금지!)
- **스토리보드 에셋 예산 (1분 = 10~12씬 기준)**:
  - **신규 크로마그린 팩(`4×2`) 최소 3~4장 생성 → 주제 문맥 맞춤형 신규 소품·캐릭터 `20~28개` 확보!**
  - **주제 전용 입체 무대 배경(`stage_<topic>_*`) 최소 2~3장 신규 생성!** (기본 4장 돌려막기 금지)
  - **1씬 1신규 시그니처 히어로 원칙**: 각 씬의 주연 오브젝트는 반드시 그 대사 문맥에 맞춘 신규 에셋으로 세우고, 기존 공용 에셋은 전경·배경 보조 소품으로만 쓴다.
- **중복 상한 게이트 (`validate_storyboard.py` 자동 검사)**:
  - 동일 핵심 소품(`props/`, `icons/`): **최대 3회 상한** *(캐릭터 `char_*` ≤ 4회, 바닥 잔해 `crumpled/torn/single_*` 예외)*.
  - 동일 배경 무대(`stage_*`): **최대 2회 상한** + **연속 2씬 동일 배경 금지**.

### 3. 1점 투시 3D 미니어처 무대 + 정예 3~5개 3분할 배치 (과밀·겹침·빈 화면 모두 방지!)
- **코딩 전 번들 레퍼런스 3종 강제 열람**: 스토리보드 작성 전 반드시 `ref/vox-diorama/master_style_bible.png`, `ref/vox-diorama/STYLE_GUIDE.md`, `ref/vox-diorama/ASSETS.md`를 확인한다.
- **배경 무대(`stage_*`) 1점 투시 3D 공식 & 공용 저장**:
  - 신규 입체 무대(1분=2~3장, 5분=6~8장)는 반드시 **1점 투시 3D 미니어처 세트**(실내 방·야외 거리·창고·사무실 등)로 생성한다: **좌우 가장자리에 건축·가구 디테일을 풍성하게 배치하고, 중앙 바닥/도로와 상단 벽/하늘은 주연 컷아웃과 그림자가 깔끔하게 설 수 있게 열어둔다.**
  - 생성한 무대 배경은 `public/shared/vox-assets/backgrounds/stage_<topic>_*.png`에 따로 저장하고 `vox_asset_lib.py register`로 `ASSETS.md`에 누적 등록해 다음 에피소드에서도 재사용한다.
- **전경 컷아웃(`fgLayers`) 정예 3~5개 3분할 배치 & 순차 빌드업 (덕지덕지 겹침 금지!)**:
  - 배경 3D 세트가 공간 밀도의 60%를 책임지므로, 전경에는 **3~5개 정예 주연(좌: 인물 / 중: 핵심 오브젝트 / 우: 결과·보조 소품)**을 **서로 안 겹치게(Zero Overlap)** 바닥에 접지시켜 배치한다(`fgLayers` 3개 미만 Hard-Fail ERROR, 9개 이상 과밀 경고).
  - 0초에 한꺼번에 다 띄우지 말고 **0s(무대+인물) → 2s(핵심 소품 등장+액션) → 4s(결과 소품+`pinNote` Hold)**로 순차 빌드업한다.
  - **배경 사물 중복 금지 & 주제 무관 공용 에셋 혼입 금지**: 배경에 이미 그려진 오브젝트(예: 배경 금고문) 앞에 같은 PNG를 겹쳐 놓지 말고, `ASSETS.md` 재사용 시에도 현재 주제와 무관한 업종 소품(예: 무료배송 영상에 커피 에스프레소 머신·바리스타·커피컵 선반)은 절대 섞지 않는다.
- **빈 배경 + 아이콘 2~3개 + 화살표(`icon_paper_arrow`) 일렬 PPT 플로우차트 금지** (`validate_storyboard.py` Hard-Fail ERROR).

### 3.5 10분 롱폼 챕터 분할 릴레이 & 자막 `\n` 보존 (26자 강제)
- **10분 롱폼 일괄 찍어내기 금지**: 5분 이상(40~100컷) 롱폼 스토리보드는 `build_episode.py`로 한 번에 통으로 생성하지 않고, 대본 8-Pass와 동일하게 **2~3챕터(15~20컷) 단위로 분할 설계·검증**해 중반 이후 저밀도 타협을 원천 차단한다.
- **자막 `\n` 줄바꿈 보존 & 26자 상한 (Hard-Fail)**: Voice-First Gate에서 의미 분할된 `\n` 줄바꿈을 절대 제거(`.replace("\n", " ")`)하지 않는다. 단일 행이 **26자를 초과하면 `validate_storyboard.py`에서 즉시 Hard-Fail ERROR**로 차단한다.

### 4. 에셋-연동 7종 문맥 모션 (정지 화보 금지 × 과도한 무한 흔들림 금지)
매 씬(`5~7초`)마다 대사 문맥에 1:1로 맞춘 **최소 2~3개의 목적성 있는 스토리 액션**을 배치하고, 액션 종료 후 안정적으로 Hold한다:
1. **`stackBuilds`** — 골판지 막대·동전 탑·금괴·도시 건물이 `1→2→3→4` 차례로 쿵-쿵 솟아오름 *(성장·매출·비교)*.
2. **`hingeYFromDeg` / `hingeYToDeg`** (+ `pivotOffset`) — 금고문·서랍·철창·장부 페이지가 3D Y축 경첩으로 묵직하게 열림·닫힘 *(비밀·잠금·공개)*.
3. **`enterStyle: "stamp-drop"`** — 자물쇠·도장·규제 팻말·망치가 수직 쾅 낙하 + 감쇠 바운스 *(차단·선언·충격)*.
4. **`arcTransfers`** — 지폐·카드·커피컵·서류가 A→B로 12fps 포물선을 그리며 이동·흡수 *(돈의 흐름·결제·순환)*.
5. **`spotlightReveal`** — 스튜디오 핀조명이 타겟 좌표로 쓱 이동하며 핵심 소품 하이라이트 *(반전·폭로)*.
6. **`scaleRig`** — 관절 천칭 저울의 예비 들림 → 묵직한 기울어짐 + 접시 관성 스윙 *(가치·불균형 비교)*.
7. **`physicsSpills` & `keyframes`** — 동전·영수증·서류 물리 쏟아짐 + 다단계 캐릭터/소품 연기.

---

## 스토리보드-에셋-모션 통합 제작 절차

### Step 1 — 에셋 도감 검색 & 스토리보드-에셋-모션 매핑표 작성 (`episodes/<slug>/storyboard.md`)
1. 먼저 보유 중인 공용 에셋 리스트를 조회한다:
   ```bash
   python3 pipeline/vox_asset_lib.py list
   python3 pipeline/vox_asset_lib.py list --query "은행,금고,동전,카드"
   ```
2. `episodes/<slug>/storyboard.md`에 **씬별 에셋 전략 + 모션 매핑표**를 먼저 확정한다:
   | 씬 | 대사 문맥 | 무대 배경 (`≤2회`, 연속 금지) | 이 씬 신규 시그니처 히어로 (`4×2` 팩 배정) | 기존 보조 소품 (`≤3회`) | 적용 문맥 모션 (2~3개) |
   |---|---|---|---|---|---|
   | S1 | 예: 선불 충전 | `stage_cafe_counter` (신규) | 스마트폰 충전앱, 선불카드 뭉치 | `char_customer`, `prop_coffee_cup` | `arcTransfers` + `keyframes` |
   | S2 | 예: 은행 비교 | `stage_bank_street` (신규) | 미니어처 은행 5동, 대형 커피컵 금고 | `prop_coin_stack` | `stackBuilds` + `scaleRig` |
   | S3 | 예: 무이자 잠금 | `stage_vault_interior` (신규) | 철창 게이트, 대형 자물쇠, 벽달력 | `prop_retro_clock` | `hingeYToDeg` + `stamp-drop` |

### Step 2 — 신규 크로마그린 팩 3~4장 & 전용 무대 2~3장 선행 생성 (`vox_asset_lib.py`)
- 스토리보드 표에서 뽑힌 신규 소품들을 `4×2`(8개) 팩 3~4장으로 묶어 Flow CLI(`--ref ref/vox-diorama/master_style_bible.png`)로 생성 → 자동 슬라이싱 & `ASSETS.md` 등록:
  ```bash
  python3 pipeline/vox_asset_lib.py slice \
    --sheet public/<ep>/pack_01.png \
    --spec episodes/<ep>/pack_01_spec.json \
    --rim-px 4
  ```
- 신규 입체 무대 배경 2~3장(5분 이상은 6~8장)은 아래 **3종 무대 프롬프트 공식**을 주제에 맞게 골라 Flow CLI(`--ref ref/vox-diorama/master_style_bible.png`)로 생성한 뒤 `register`로 도감에 등록한다 (**전경 캐릭터·텍스트 없이 빈 3D 무대만 생성**):
  - **① 야외 거리·도시 (노을/밤거리)**: `"Handcrafted 3D paper-cutout and corrugated cardboard miniature diorama stage of [TOPIC STREET/CITY, e.g. sunset city avenue / midnight delivery street], 1-point perspective open center road leading into depth, layered cardboard buildings, streetlamps, trees and benches framing left and right edges, clean warm sunset ochre or deep midnight indigo paper sky with paper sun/moon and clouds at top, warm studio key lighting, same 5-color palette and tactile cardboard/newsprint craft texture as reference style bible. EMPTY stage — NO characters, NO people, NO floating foreground props, NO text, NO watermark."`
  - **② 실내 1점 투시 룸·창고·사무실**: `"Handcrafted 3D paper-cutout and corrugated cardboard miniature box-room diorama of [TOPIC INTERIOR, e.g. logistics warehouse / cozy living room / office], 1-point perspective wide open wooden/cardboard center floor for foreground shadows, low-detail clean matte navy or warm cream back wall with a round window, shelves/furniture/boxes framing left and right walls, warm overhead studio lighting, same style and palette as reference style bible. EMPTY stage — NO people, NO text, NO watermark."`
  - **③ 상징·금고·극장 무대**: `"Handcrafted 3D paper-cutout and corrugated cardboard miniature theater/vault diorama stage of [TOPIC METAPHOR, e.g. giant bank vault interior / layered paper curtain theater], dramatic symmetrical framing with open center floor space and clean contrast backdrop so foreground standees pop clearly, warm theatrical rim lighting, same tactile cardboard texture as reference style bible. EMPTY stage — NO people, NO text, NO watermark."`
  ```bash
  python3 pipeline/vox_asset_lib.py register \
    --file public/shared/vox-assets/backgrounds/stage_<topic>_01.png \
    --id stage_<topic>_01 --category backgrounds \
    --description "주제 전용 입체 무대 설명" --tags "키워드" --source <ep>
  ```

### Step 3 — Remotion TS 구현 · Hard-Fail 정적 검증 · 취약 컷 타겟팅 선검수
```bash
python3 pipeline/validate_storyboard.py --ts-episode src/data/<ep>.ts
pnpm typecheck
printf "n\n" | npx remotion bundle src/index.ts --out-dir build --quiet
```
- **Hard-Fail ERROR 0건 필수**: `[legacy-2d-ppt-scene]`, `[static-diorama]`, `[ppt-arrow-flowchart]`, `[low-diorama-density]`, `[subtitle-line-too-long]`가 1건이라도 있으면 렌더 진입 금지. 경고(`[overused-prop]`, `[overused-stage]`, `[consecutive-same-stage]`, `[sparse-diorama-motion]`)도 0건으로 정리한다.
- **취약 컷 자동 타겟팅 선검수 (임의 샘플링 금지)**: `validate_storyboard.py`가 출력한 `worstCaseQaTargets` 프레임들을 **반드시 우선 스틸 추출(`npx remotion still`)**해 육안 검수한다:
  1. **0초 오프닝 씬 (`openingScene`)** 무조건 포함
  2. `layerCount`가 가장 적은 **저밀도 하위 3개 씬 (`lowestDensityScenes`)**
  3. **자막 길이가 가장 긴 상위 2개 프레임 (`longestSubtitleLines`)**
  4. 롱폼(5분+)은 풀 렌더 전 **전 구간 20~30컷 미니 컨택트 시트**를 먼저 뽑아 PPT화·저밀도·자막 넘침 0건을 확인한 뒤에만 풀 렌더를 실행한다.
