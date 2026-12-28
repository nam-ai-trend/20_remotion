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

### 3. 화면 밀도 75~85% 3단 공간 구성 (빈 화면 금지)
- 빈 평면 바닥(`stage_topdown_desk`)에 소품 2개만 놓는 구도 금지.
- 모든 씬은 **① 입체 공간 배경(`z3d: -0.6~-0.2`) + ② Hero Scale 주연 2~3개(`height: 620~820px`) + ③ 맥락 소품 4~6개(`z3d: 0.35~0.8`)**로 화면 75%+를 채운다.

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
- 신규 입체 무대 배경 2~3장도 `register`로 도감에 등록한다:
  ```bash
  python3 pipeline/vox_asset_lib.py register \
    --file public/shared/vox-assets/backgrounds/stage_<topic>_01.png \
    --id stage_<topic>_01 --category backgrounds \
    --description "주제 전용 입체 무대 설명" --tags "키워드" --source <ep>
  ```

### Step 3 — Remotion TS 구현 · 정적 검증 · 스틸 QA
```bash
python3 pipeline/validate_storyboard.py --ts-episode src/data/<ep>.ts
pnpm typecheck
printf "n\n" | npx remotion bundle src/index.ts --out-dir build --quiet
```
- 경고(`[legacy-2d-ppt-scene]`, `[overused-prop]`, `[overused-stage]`, `[consecutive-same-stage]`, `[low-diorama-density]`, `[sparse-diorama-motion]`)가 0건이 되도록 보정한 뒤 대표 프레임 스틸 검수 → 최종 렌더링!
