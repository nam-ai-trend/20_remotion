# Vox Paper-Cutout Diorama — Golden Style Reference (`ref/vox-diorama/`)

`vox-collage` 카트리지(`collage_diorama` Three.js 3D 코드 무대 + 보조 `collage_hero/board/split/chart`)의 공식 기준 스타일 시트 및 제작 가이드입니다.
새 에셋 팩이나 빈 무대를 만들 때 **이 폴더의 `master_style_bible.png`를 `--ref`로 걸고 Google Flow CLI로 생성**하면 동일한 종이 공예·골판지·색감을 100% 유지할 수 있습니다.

## 1. 레퍼런스 이미지 및 카탈로그
| 파일 | 역할 | 사용 시점 |
|---|---|---|
| `master_style_bible.png` | **마스터 디자인 스타일 시트** (분리하지 않고 `--ref` 화풍 락 전용 유지) | 신규 에셋 팩 / 빈 무대 생성 시 최우선 `--ref` |
| `ASSETS.md` | **공용 에셋 도감 (SSOT)** (`public/shared/vox-assets/` 전체 목록) | 스토리보드 작성 전 **필수 선조회** 및 신규 에셋 누적 적재 |
| `ref_scene_01_stage.png` | 무대/캐릭터 상호작용/은유(손) 구도 예시 | 극장 무대 + Hero Scale 캐릭터·손 낚아채기 씬 참고 |
| `ref_scene_02_scale.png` | 천칭 저울·비교 은유 구도 예시 | `scaleRig` 물리 낙하·바운스 비교 씬 참고 |
| `ref_scene_03_crumble.png` | 붕괴·쏟아짐·구겨진 신문지 구도 예시 | `drawer-pop` + `physicsSpills` 위기/손실 씬 참고 |
| `ref_scene_04_ending.png` | 따뜻한 조명·여운 엔딩 구도 예시 | 결론·메시지·감성 마무리 씬 참고 |

## 2. 컬러 팔레트 (5색 락)
- Warm Kraft Brown (골판지/크래프트지): `#C8A97E` / `#B59268`
- Newsprint Cream (신문지/크림): `#F0EAE0`
- Burnt Terracotta Orange (테라코타 오렌지): `#E85D2A`
- Editorial Yellow (Vox 옐로우): `#FFDE17`
- Deep Charcoal Ink (딥 차콜/네이비): `#1A1D24` / `#121316`

## 3. 에셋 & 코드 모션 전략: **Three.js 3D 코드 조립 + Hero Scale + 타격감 스톱모션**
- **마스터 시트 유지**: `master_style_bible.png`는 자르지 않고 화풍 통일용 `--ref`로만 유지한다.
- **씬 통이미지·AI 통영상(`i2v`)·단일 Depth 스틸 미사용**: 씬마다 16:9 통그림이나 Veo 영상을 뽑지 않고, **공용 빈 무대(`stage_*`) + 개별 투명 컷아웃 에셋(`fgLayers`)**을 `DioramaStage3D` Three.js 물리 조명·실루엣 그림자 위에서 순수 코드로 조립해 움직인다.
- **Hero Scale 룰 (작고 빈약한 배치 금지)**:
  - 메인 인물·핵심 사물은 화면 세로 높이의 **60~80% (`620~820px`)**로 큼직하게 배치한다.
  - 캐릭터와 카운터/소품 사이를 밀착시켜 여백이 휑해 보이지 않게 하고, 바닥 `scatterClusters`는 4~12개 이내로 절제한다.
- **Craft Stop-Motion & Beat-Lock Hold 룰 (단순 이동·무한 촐싹거림 금지)**:
  - **무한 흔들림 금지**: 캐릭터·가구에 끝없이 반복되는 `walk`/`breathe-act` 루프나 높은 `flutter`를 걸지 않고, 동작이 끝나면 `motionEndFrame`으로 꺼서 묵직하게 정지(Hold, `flutter: 0.04~0.08`)한다.
  - **대사 1마디 = 스토리 액션 1개 (Beat-Lock)**: 모든 `delayFrames`, `keyframes`, `tiltStartFrame`, `startFrame`을 실제 나레이션/자막 타임코드에 1:1로 맞춘다. 무대 카메라는 정적 프로시니엄(`panX: 0, panY: 0, zoomTo: 1.015`)을 기본으로 삼는다.
  - `keyframes` 다단계 안무 + `moveEasing: "snap-anticipation" | "overshoot"` + `pivotOffset`(발바닥/어깨 핀 회전) + `stepFps: 6 | 12` + `slap`/`pop-overshoot` 스쿼시·스트레치로 살아 있는 종이인형 연기를 만든다.
- **공용 에셋 저장소 (`public/shared/vox-assets/`)**:
  - `backgrounds/`: 빈 무대 세트(`stage_*`) 및 종이·골판지 텍스처
  - `characters/`: 신문지/종이 인형 캐릭터, 손, 실루엣 (투명 PNG)
  - `props/`: 커피컵, 저울 부품(`part_scale_*`), 동전, 카운터, 서랍, 시계, 건물, 소파 등 소품 (투명 PNG)
  - `icons/`: 수제 종이 화살표, 번개 등 기호 (투명 PNG)

## 4. 표준 크로마그린 팩 프롬프트 접두어
```text
A clean 3x2 grid asset pack sheet on a flat solid pure neon chroma-key green (#00FF00) background,
with generous empty green space between all 6 separate items, NO grid lines, NO boxes, NO frames,
NO drop shadows on the green background, NO text, NO words, NO numbers, NO labels, NO watermark.
Using the exact same handcrafted paper-cutout and corrugated cardboard craft style, newsprint texture,
and 5-color palette (warm kraft brown, newsprint cream, burnt terracotta orange, editorial yellow,
deep charcoal) from the reference style bible.
```
