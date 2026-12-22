---
name: vox-diorama
description: Produce Vox-style handcrafted paper-cutout & corrugated cardboard diorama videos using the `vox-collage` Remotion cartridge (`collage_diorama` scene). Uses Generate-First Google Flow CLI with Master Style Bible (`--ref`), shared reusable asset pool, 12fps stop-motion flutter, layered paper-paste transitions, and clean subtitle-only storytelling (optional silent narrative).
---

# Vox Paper-Cutout Diorama 제작 스킬 (`vox-diorama`)

**골든 스타일 레퍼런스**: `ref/vox-diorama/` (`master_style_bible.png` + `ref_scene_01~04.png` + `STYLE_GUIDE.md`)

## 핵심 철칙
1. **Generate-First (외부 API 긁어오기 대신 직접 생성)**:
   - 모든 핵심 씬과 에셋은 **Google Flow CLI** (`flow`, `gflow-cli >= 0.119.0`, 기본 프로필 또는 사용자 지정 프로필)로 생성한다.
   - 질감이 튀는 외부 무료 사진 스크래핑(`collage_asset_pipeline.py`)은 역사적 실제 증거 사진이 꼭 필요한 예외 씬에만 사용한다.
2. **마스터 에셋시트 Style Lock**:
   - 에피소드당 먼저 **마스터 디자인 에셋시트 1장**(`16:9`)을 `ref/vox-diorama/master_style_bible.png`를 `--ref`로 걸어 생성한다. (주제에 맞는 5색 팔레트, 주인공 종이 캐릭터 1~2명, 핵심 소품/아이콘 4~5종 포함)
   - 이후 모든 씬 디오라마는 **해당 에피소드의 마스터 시트를 `--ref`로 고정**해 생성한다.
3. **고유 씬 vs 공통 재사용 구분**:
   - **재사용 금지**: 풀프레임 씬 배경 `bgSrc`는 모든 씬에서 100% 고유해야 한다 (`validate_storyboard.py`로 검증).
   - **재사용 허용**: 공통으로 쓸 수 있는 UI·텍스처·반복 소품(`public/shared/...`, `src/templates/vox-collage/scrapbookKit.tsx`의 압정·테이프·찢어진 메모, 종이 텍스처)은 적극 재사용해 생성량을 절감한다.
4. **PPT/텍스트 박스 금지 — 자막 + 상황극 중심**:
   - 화면에 큰 제목 카드나 문장 박스를 덕지덕지 붙이지 않는다.
   - **상황·은유를 직접 보여주는 풀프레임 16:9 디오라마** + **하단 자막**만으로 내용을 전달한다.
   - 필요할 때만 우측 상단에 빨간 압정으로 꽂힌 **작은 찢어진 메모(`pinNote`) 0~1개**만 허용한다.
   - 오디오는 기본 **무나레이션(`silentNarrative: true`, BGM + 전환/팝 SFX만)** 또는 필요 시 Qwen3-TTS 나레이션 선택.
5. **12fps 스톱모션 & 레이어드 모션**:
   - `CollageDiorama`의 12fps 끊어지는 카메라 드리프트·미세 팔랑거림(`FlutterLayer`), `PaperLayerStackEntrance`(2D 종이 겹쳐 붙이기 트랜지션)을 사용한다.
   - **평면 벡터 SVG 스티커(`accents`)는 남발 금지** — 실제 수제 종이 질감을 해치지 않도록 꼭 필요할 때만 최소한으로 쓴다.
   - 킬러 씬 1~2개만 필요 시 `flow video` (`i2v`)로 짧은 실제 스톱모션 모션을 추가할 수 있다.

## 제작 절차
1. **스토리보드 설계 (은유 & 상황극 중심)**:
   - 씬당 `5~7초` 표준. 각 씬마다 "이 자막을 **말 없이 한 장면의 종이 공예 상황극**으로 어떻게 보여줄까?"를 구체적 물리 동작·소품으로 설계한다.
   - 좋은 은유 예시: 대치/거래(벽 뒤에서 돈을 찢어가는 손들), 비율(기운 골판지 천칭 저울), 위기/유출(무너지는 서랍/서버랙 + 구겨진 신문지), 압도(거대한 종이 손바닥), 여운(조명 아래 작은 동전 1개와 시계).
   - 씬별 자막은 `2~3초` 단위, 한 줄~두 줄 이내의 짧은 문장으로 분할하고 핵심어 1개만 `highlights` 지정.
2. **마스터 에셋시트 생성**:
   ```bash
   GFLOW_CLI_UPDATE_CHECK=0 flow image i2i \
     "<주제별 마스터 시트 프롬프트>" \
     --ref ref/vox-diorama/master_style_bible.png \
     --aspect 16:9 -n 1 --model nano2 --out public/<ep>/master --json
   ```
   - 생성 직후 이미지를 눈으로 검수해 `public/<ep>/master_asset_sheet.png`로 확정.
3. **씬별 풀프레임 디오라마 생성**:
   - `ref/vox-diorama/STYLE_GUIDE.md`의 표준 프롬프트 접두어 + `NO text, NO words, NO numbers, NO letters, NO labels, NO subtitle bar, NO watermark` 제약을 반드시 포함.
   - `--ref public/<ep>/master_asset_sheet.png`로 순차 생성(요청 간 2초 간격).
4. **워터마크 제거 (`cut-mark`)**:
   - `1376x768` Flow 출력물 우측 하단 스파클 제거:
   ```bash
   /usr/bin/python3 ~/.gemini/config/skills/cut-mark/scripts/remove_watermark.py <in.png> -x 1250 -y 646 -r 38 -o <out.png>
   ```
   - *(해상도가 다르면 우측 하단 밝기 최댓값으로 좌표를 먼저 확인한 뒤 적용한다.)*
5. **에피소드 데이터 작성 & 검증**:
   - `src/data/<ep>.ts`에 `VoxCollageEpisode` (`type: "collage_diorama"`, `silentNarrative: true`) 작성 및 `src/Root.tsx`에 `<Composition>` 등록.
   - 검증 3종:
     ```bash
     /usr/bin/python3 pipeline/validate_storyboard.py --ts-episode src/data/<ep>.ts
     pnpm typecheck
     printf "n\n" | npx remotion bundle src/index.ts --out-dir build --quiet
     ```
6. **스틸 육안 QA → 렌더**:
   - 전 씬 대표 스틸 + 트랜지션 중간 프레임 1장을 `npx remotion still`로 추출해 깨진 글자·워터마크·자막 가독성·압정 메모 겹침을 확인한 뒤 `npx remotion render` 실행.

