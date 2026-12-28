---
name: vox-diorama
description: Produce Vox-style handcrafted 3D paper-cutout & corrugated cardboard stop-motion videos using the `vox-collage` Remotion cartridge (100% `collage_diorama` with Three.js `DioramaStage3D` — NO flat 2D PPT `collage_split/chart/board/hero` scenes). Enforces Starbucks-reference 75%+ 3-depth stage density (architectural backdrop + Hero Scale 60-80% leads + 4-6 contextual foreground/midground props), purposeful context-matched 2-3 beat story choreography per scene (no frozen stills, no manic infinite wobble), persistent shared asset library (`public/shared/vox-assets/` + `ref/vox-diorama/ASSETS.md`), Master Style Bible (`--ref`) lock, and chroma-green pack auto-slicing via `pipeline/vox_asset_lib.py`.
---

# Vox Paper-Cutout 3D Diorama 제작 스킬 (`vox-diorama` v3.1)

- **골든 스타일 레퍼런스**: `ref/vox-diorama/master_style_bible.png` + `ref/vox-diorama/STYLE_GUIDE.md`
- **골든 비주얼/밀도/모션 목표 영상**: `starbucks-vox-3min.mp4` / `out/VoxDioramaCoffeeDemo.mp4`
- **표준 코드 엔진 데모**: `src/data/demoVoxCodeCoffee.ts` (`VoxCodeCoffeeDemo`)
- **공용 에셋 도감 (스토리보드 작성 전 필독 SSOT)**: `ref/vox-diorama/ASSETS.md`
- **공용 에셋 저장소**: `public/shared/vox-assets/` (`backgrounds/`, `characters/`, `props/`, `icons/`)

---

## 핵심 철칙

### 1. 100% 3D 디오라마 무대 (`collage_diorama` + `use3dStage: true`) — 구형 2D PPT 씬 금지!
- **절대 `collage_split`, `collage_chart`, `collage_board`, `collage_hero` 같은 구형 2D PPT 씬을 쓰지 않는다.**
- 비교·수치·매출·성적표 컷도 2D 가로 막대그래프나 50:50 분할 화면 대신, **100% `collage_diorama` (`use3dStage: true`) 무대 위에서 물리 소품으로 표현**한다:
  - 비교 컷 → 골판지 양팔 저울(`scaleRig`) + 양쪽 접시에 쌓이는 동전/건물/카드 더미
  - 수치·성적표 컷 → 책상 위 3D 골판지 막대기 스택 + 입체 장부 + 쏟아지는 금화(`physicsSpills`)
  - 잠금/제약 컷 → 골판지 금고문 + 철창 + 자물쇠 + 벽시계/달력

### 2. 화면 밀도 75~85% 3단 공간 구성 (Starbucks 레퍼런스 기준 — 빈 화면 금지!)
- **빈 평면 바닥(`stage_topdown_desk`) 위에 소품 2개만 덩그러니 띄우는 휑한 구도 절대 금지!**
- 모든 `collage_diorama` 씬은 반드시 **3단 깊이(`z3d`)로 화면의 75~85%를 꽉 채운다**:
  1. **공간 배경 레이어 (`z3d: -0.6 ~ -0.2`)**: 창문·벽면·금고문·선반·책상·도시 블록 등 입체 공간감이 있는 무대 배경.
  2. **주연 레이어 (`z3d: 0.0 ~ 0.3`, Hero Scale 60~80%)**: 메인 캐릭터·핵심 오브젝트 **2~3개** (`height: 620~820px` 또는 `scaleRig.scale >= 1.35`).
  3. **맥락 소품 레이어 (`z3d: 0.35 ~ 0.8`, 최소 4~6개)**: 주제를 설명하는 실물 골판지 소품(카운터, 포스기, 벽시계, 달력, 책상 램프, 선반 컵, 계산기, 톱니바퀴, 구겨진 종이, 동전 더미 등)을 전경·중경에 조밀하게 배치해 시선이 머무는 디테일을 만든다. (`layers` 최소 5개 이상 권장; `scaleRig` 포함 시 최소 4개 이상).

### 3. 문맥에 맞는 목적성 있는 스토리 모션 (정지 화보 금지 × 과도한 무한 흔들림 금지)
- **"과하게 흔들리지 말라"는 것은 "가만히 멈춰 있으라"는 뜻이 아니다!**
- **매 씬(`5~7초`)마다 나레이션 문맥과 1:1로 맞물리는 최소 2~3개의 목적성 있는 스토리 액션**을 반드시 부여한다:
  - **Beat 1 (진입/세팅, `0.0~1.2s`)**: 주연 소품이나 캐릭터가 목적을 갖고 등장(위에서 묵직하게 착지, 옆에서 걸어와 정지, 카운터 위로 컵이 쓱 밀려옴) 후 `motionEndFrame`으로 안정 정지.
  - **Beat 2 (문맥 핵심 사건, `1.5~4.0s`)**: 대사 핵심어 타이밍에 정확히 맞춰 물리 변화 발생:
    - 돈이 쌓임/흘러넘침 → `physicsSpills`로 동전·지폐·카드 쏟아짐 또는 골판지 막대/동전 탑 순차 상승
    - 비교/불균형 → `scaleRig` 예비 들림 → 묵직한 기울어짐 + 접시 관성 스윙
    - 잠금/차단/경고 → 자물쇠 쾅 낙하(`snap-anticipation`), 달력 X표시 팝업, 램프/번개 강조 점등
    - 인물 상호작용 → 손이 뻗어 낚아채기/건네기(`pivotOffset` 어깨/발바닥 회전 + `overshoot`), 고개 끄덕임
  - **Beat 3 (마무리 잔향, `4.0s~끝`)**: 핵심 수치·결론을 담은 빨간 압정 `pinNote`(10자 이내)가 톡 꽂히고, 화면 전체는 안정적으로 Hold(`flutter: 0.04~0.08`, 정적 프로시니엄 카메라 `zoomTo: 1.02`).
- **금지 사항**: 이유 없이 씬 내내 캐릭터·가구가 좌우로 촐싹거리는 무한 루프(`walk`/`breathe-act` 무한 반복)와, 반대로 5초 동안 아무 일도 안 일어나는 완전 정지 씬 모두 금지.

### 4. 공용 에셋 도감 선조회 & 크로마그린 팩 자동 슬라이싱
- 스토리보드를 짜기 전에 반드시 `ref/vox-diorama/ASSETS.md`를 먼저 읽어 공용 무대·캐릭터·소품을 적극 재사용한다.
- 도감에 없는 **주제 핵심 소품·캐릭터·공간 배경**은 반드시 `ref/vox-diorama/master_style_bible.png`를 `--ref`로 걸고 Flow CLI 3×2 또는 4×2 크로마그린(`#00FF00`) 팩으로 생성 → `pipeline/vox_asset_lib.py slice`로 자동 누끼·디스필·`ASSETS.md` 등록한다.

---

## 제작 절차
1. **에셋 도감 확인 (`ref/vox-diorama/ASSETS.md`)**: 재사용 가능한 입체 무대·캐릭터·맥락 소품 파악.
2. **스토리보드 설계 (100% `collage_diorama` + 75% 밀도 + 씬당 2~3개 문맥 액션)**:
   - 씬당 `5~7초` 표준. 각 씬마다 **입체 무대 1 + Hero Scale 주연 2~3 + 맥락 소품 4~6 + 나레이션 타임코드에 맞춘 2~3단계 `keyframes` / `scaleRig` / `physicsSpills`**를 설계한다.
   - 자막은 `2~3초` 단위, 1~2줄 이내로 분할하고 핵심어 1개만 `highlights` 지정.
3. **부족한 주제 소품 크로마그린 팩 생성 & 슬라이싱 (`pipeline/vox_asset_lib.py`)**:
   ```bash
   python3 pipeline/vox_asset_lib.py slice \
     --sheet public/<ep>/pack_01.png \
     --spec episodes/<ep>/pack_01_spec.json \
     --rim-px 4
   ```
4. **에피소드 데이터 작성 & 정적 QA 검증**:
   ```bash
   python3 pipeline/validate_storyboard.py --ts-episode src/data/<ep>.ts
   pnpm typecheck
   printf "n\n" | npx remotion bundle src/index.ts --out-dir build --quiet
   ```
5. **프레임 육안 QA → 렌더**:
   - 전 씬 대표 프레임 + 액션 피크 프레임을 눈으로 확인해 **화면 밀도(빈 공간 없이 75%+ 채움)·Hero Scale(60~80%)·문맥 모션 변화·누끼 품질·자막 가독성**을 검수한 뒤 `npx remotion render` 실행.
