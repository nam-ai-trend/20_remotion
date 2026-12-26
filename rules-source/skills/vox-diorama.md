---
name: vox-diorama
description: Produce Vox-style handcrafted paper-cutout & corrugated cardboard stop-motion videos using the `vox-collage` Remotion cartridge (`collage_diorama` with Three.js `DioramaStage3D` + optional `collage_hero/board/split/chart` for data cuts). Enforces Hero Scale (60-80% screen height), tactile 6fps/12fps craft stop-motion choreography (multi-stage keyframes, snap-anticipation/overshoot easing, brass-pin pivotOffset, physics spills & articulated rigs), persistent shared asset library (`public/shared/vox-assets/` + `ref/vox-diorama/ASSETS.md`), Master Style Bible (`--ref`) lock, and chroma-green pack auto-slicing via `pipeline/vox_asset_lib.py`.
---

# Vox Paper-Cutout Diorama 제작 스킬 (`vox-diorama` v3.0)

- **골든 스타일 레퍼런스**: `ref/vox-diorama/master_style_bible.png` + `ref/vox-diorama/STYLE_GUIDE.md`
- **골든 비주얼/스케일 목표 영상**: `out/VoxDioramaCoffeeDemo.mp4`
- **표준 코드 엔진 데모**: `src/data/demoVoxCodeCoffee.ts` (`VoxCodeCoffeeDemo`)
- **공용 에셋 도감 (스토리보드 작성 전 필독 SSOT)**: `ref/vox-diorama/ASSETS.md`
- **공용 에셋 저장소**: `public/shared/vox-assets/` (`backgrounds/`, `characters/`, `props/`, `icons/`)

## 핵심 철칙
1. **공용 에셋 도감 선조회 & 누적 재사용 (Asset-First Reuse)**:
   - 복스 스타일 스토리보드를 짜기 전에 **반드시 `ref/vox-diorama/ASSETS.md`를 먼저 읽는다.**
   - 이미 저장된 빈 무대(`stage_*`), 캐릭터, 소품, 아이콘은 `shared/vox-assets/<category>/<id>.png` 경로로 **여러 씬·여러 에피소드에서 적극 재사용**한다 (`validate_storyboard.py` 자동 허용).
   - 도감에 없는 에셋만 Google Flow CLI (`flow`)로 추가 생성해 공용 저장소에 적재한다.
2. **마스터 에셋시트 Style Lock 유지 (분리하지 않음)**:
   - `ref/vox-diorama/master_style_bible.png`는 **잘라내지 않고 화풍·팔레트 통일용 `--ref` 기준으로 그대로 유지**한다.
3. **크로마그린 멀티 에셋 팩 생성 → 자동 슬라이싱·적재**:
   - 씬마다 16:9 통이미지나 AI 통영상(`i2v`)을 뽑지 않는다.
   - 필요한 신규 캐릭터·소품·아이콘은 **16:9 순수 크로마그린(`#00FF00`) 배경 위에 3×2(6개) 또는 4×2(8개) 그리드 팩**으로 묶어 한 번에 생성 → `pipeline/vox_asset_lib.py slice`로 자동 누끼·디스필·저장·`ASSETS.md` 등록까지 한 번에 끝낸다.
4. **Three.js 3D 코드 모션그래픽 (`use3dStage: true`) + Hero Scale 60~80% 강제**:
   - 모든 `collage_diorama` 씬은 **`use3dStage: true` (`DioramaStage3D`)**를 기본으로 사용해 물리 스튜디오 조명·알파 실루엣 그림자·다층 깊이(`z3d`)를 구현한다.
   - **Hero Scale 룰 (작아 보임 금지)**: 메인 인물·핵심 오브젝트는 반드시 **화면 높이의 60~80% (`height: 620~820px` 또는 `scaleRig.scale >= 1.35`)**로 큼직하게 배치하고, 상호작용 대상(손님↔카운터↔손, 저울 접시↔소품)을 밀착시킨다.
   - **바닥 소품 절제**: `scatterClusters`는 씬당 **4~12개 이내**로 절제해 주연 시선을 방해하지 않는다.
5. **대사 1:1 스토리-싱크 & 묵직한 정지(Beat-Lock & Hold) 원칙**:
   - **무한 흔들림(촐싹거림) 금지**: 캐릭터와 가구에 끝없이 반복되는 좌우 흔들림(`walk`/`breathe-act` 무한 루프, 높은 `flutter`)을 금지한다. 캐릭터는 이동·동작이 끝나면 반드시 `motionEndFrame`으로 루프를 끄고 묵직하게 정지(Hold, `flutter: 0.04~0.08`)한다.
   - **대사 1마디 = 스토리 액션 1개 (Beat-Lock)**: 모든 핵심 액션(손 낚아채기, 저울 낙하, 서랍 1차·2차 분출, 동전 강조)의 `delayFrames`·`keyframes`·`tiltStartFrame`·`startFrame`을 실제 나레이션/자막 타임코드에 1:1로 맞춘다.
   - **묵직한 무대 카메라**: 디오라마 무대는 `panX: 0, panY: 0, zoomTo: 1.015`의 정적 프로시니엄을 기본으로 삼아 스토리 액션에 시선을 집중한다.
   - **타격감 코드 모션 기법**:
     - 다단계 연기 `keyframes` + `moveEasing: "snap-anticipation" | "overshoot"` + `pivotOffset`(발바닥 `[0, -0.46]`, 어깨 `[-0.45, 0]`).
     - 물리 & 리깅: `scaleRig`(예비 들림 → 묵직한 낙하 → 감쇠 바운스 + 접시 관성 스윙), `physicsSpills`(중력·바운스·적층).
6. **보조 에디토리얼 씬 & PPT 박스 금지**:
   - 데이터·수치·비교가 꼭 필요한 컷에만 2D 코드 씬(`collage_hero`, `collage_split`, `collage_chart`, `collage_board`)을 보조로 사용한다.
   - 디오라마 씬에는 큰 텍스트 박스를 붙이지 않고 **종이 상황극 + 하단 자막 + 선택적 빨간 압정 `pinNote` 0~1개(10자 이내)**로만 전달한다.

## 제작 절차
1. **에셋 도감 확인 (`ref/vox-diorama/ASSETS.md`)**:
   - 먼저 `ref/vox-diorama/ASSETS.md`를 읽어 재사용 가능한 빈 무대(`stage_*`), 캐릭터, 소품, 아이콘을 파악한다.
2. **스토리보드 설계 (Hero Scale + 다단계 코드 안무)**:
   - 씬당 `5~7초` 표준. 각 씬을 **빈 무대 1장 + Hero Scale(60~80%) 주연 2~4개 + 다단계 `keyframes` / `scaleRig` / `physicsSpills` 안무**로 설계한다.
   - 씬별 자막은 `2~3초` 단위, 한 줄~두 줄 이내로 분할하고 핵심어 1개만 `highlights` 지정.
3. **부족한 에셋만 크로마그린 팩으로 생성 & 슬라이싱·등록**:
   - **Step 3a. Flow CLI로 3×2 또는 4×2 크로마그린 팩 생성** (`--ref ref/vox-diorama/master_style_bible.png` 필수):
     ```bash
     GFLOW_CLI_UPDATE_CHECK=0 flow image i2i \
       "A clean 3x2 grid asset pack sheet on a flat solid pure neon chroma-key green (#00FF00) background, with wide empty green margins between all 6 items, NO grid lines, NO borders, NO text, NO labels, NO drop shadows on the green background. Same handcrafted corrugated cardboard and newsprint paper-cutout style and 5-color palette as the reference style bible. Top row (left to right): (1) ..., (2) ..., (3) .... Bottom row (left to right): (4) ..., (5) ..., (6) ...." \
       --ref ref/vox-diorama/master_style_bible.png \
       --aspect 16:9 -n 1 --model nano2 \
       --out-file public/<ep>/pack_01.png --json
     ```
   - **Step 3b. JSON 스펙 작성 후 자동 슬라이싱 & `ASSETS.md` 등록**:
     ```bash
     /usr/bin/python3 pipeline/vox_asset_lib.py slice \
       --sheet public/<ep>/pack_01.png \
       --spec episodes/<ep>/pack_01_spec.json \
       --rim-px 4
     ```
   - 단일 배경/빈 무대를 추가할 때는 `register` 서브커맨드 사용:
     ```bash
     /usr/bin/python3 pipeline/vox_asset_lib.py register \
       --file public/shared/vox-assets/backgrounds/stage_custom.png \
       --id stage_custom --category backgrounds \
       --description "빈 무대 설명" \
       --tags "빈 무대, ..." --source ep-slug
     ```
4. **에피소드 데이터 작성 & 검증**:
   - `src/data/<ep>.ts`에 `VoxCollageEpisode` 작성 및 `src/Root.tsx`에 `<Composition>` 등록.
   - 검증 3종:
     ```bash
     /usr/bin/python3 pipeline/validate_storyboard.py --ts-episode src/data/<ep>.ts
     pnpm typecheck
     printf "n\n" | npx remotion bundle src/index.ts --out-dir build --quiet
     ```
5. **프레임 육안 QA → 렌더**:
   - 전 씬 대표 프레임 + 액션 피크 프레임을 눈으로 확인해 **메인 피사체 크기(60~80%)·누끼 품질·실루엣 그림자·키프레임 동작·자막 가독성**을 검수한 뒤 `npx remotion render` 실행.
