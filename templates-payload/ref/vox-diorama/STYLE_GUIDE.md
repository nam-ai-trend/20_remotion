# Vox Paper-Cutout Diorama — Golden Style Reference (`ref/vox-diorama/`)

`vox-collage` 카트리지(`collage_diorama` 씬)의 공식 기준 스타일 시트 및 레퍼런스입니다.
새 에피소드를 만들 때 **이 폴더의 이미지를 `--ref`로 걸고 Google Flow CLI로 생성**하면 동일한 종이 공예·골판지·조명·색감을 100% 재현할 수 있습니다.

## 1. 레퍼런스 이미지 목록
| 파일 | 역할 | 사용 시점 |
|---|---|---|
| `master_style_bible.png` | **마스터 디자인 에셋시트** (5색 팔레트·캐릭터·소품 기준) | 새 에피소드의 자체 마스터 시트 또는 씬 생성 시 최우선 `--ref` |
| `ref_scene_01_stage.png` | 무대/캐릭터 상호작용/은유(손) 구도 예시 | 인물·대치·거래·상황극 씬 참고 |
| `ref_scene_02_scale.png` | 천칭 저울·비교 은유 구도 예시 | 비율·대비·무게 비교 씬 참고 |
| `ref_scene_03_crumble.png` | 붕괴·쏟아짐·구겨진 신문지 구도 예시 | 위기·손실·비용 유출·충격 씬 참고 |
| `ref_scene_04_ending.png` | 따뜻한 조명·여운 엔딩 구도 예시 | 결론·메시지·감성 마무리 씬 참고 |

## 2. 컬러 팔레트 (5색 락)
- Warm Kraft Brown (골판지/크래프트지): `#C8A97E` / `#B59268`
- Newsprint Cream (신문지/크림): `#F0EAE0`
- Burnt Terracotta Orange (테라코타 오렌지): `#E85D2A`
- Editorial Yellow (Vox 옐로우): `#FFDE17`
- Deep Charcoal Ink (딥 차콜/네이비): `#1A1D24` / `#121316`

## 3. 에셋 전략: **Generate-First + 공용 재사용**
- **외부 API 대량 스크래핑 금지** (품질·질감 불일치 방지).
- **만들 것 (Flow CLI)**:
  1. 에피소드당 **마스터 에셋시트 1장** (`flow image t2i` 또는 `i2i --ref ref/vox-diorama/master_style_bible.png`)
  2. 씬별 **풀프레임 상황 디오라마** (`flow image i2i --ref <에피소드_마스터시트>`) — **씬 `bgSrc`는 씬당 100% 고유 (재사용 금지)**
- **공통 재사용 허용 (`public/shared/vox-diorama/` + `scrapbookKit.tsx`)**:
  - 빨간 압정, 마스킹테이프, 우측 상단 찢어진 메모(`PinnedTornNote`), 번개/화살표/버스트 SVG
  - 구겨진 종이/골판지 텍스처 (`paper_cream.jpg`, `paper_green.jpg`)
  - 마스터 시트·공용 아이콘·캐릭터 컷아웃 등 `public/shared/`에 등록한 공통 소품

## 4. 표준 프롬프트 접두어 (`paper_diorama`)
```text
Using the exact same handcrafted stop-motion paper-cutout diorama style, corrugated cardboard texture,
rough hand-torn paper edges, visible physical paper thickness, soft cast shadows between layers,
newsprint paper characters, and color palette (warm kraft brown, newsprint cream, burnt terracotta orange,
editorial yellow, deep charcoal) from the reference style bible. Full-frame 16:9 miniature tabletop set photograph,
warm overhead studio lighting. Strict constraint: NO text, NO words, NO numbers, NO letters, NO labels,
NO subtitle bar, NO watermark.
```

## 5. 스톱모션 영상화 (`Flow i2v`) & 워터마크 후처리 (`cut-mark`)
- 모든 핵심 씬 스틸(`scene_XX.png`)은 `flow video i2v --aspect 16:9`로 12fps 스톱모션 종이공예 영상(`.mp4`)으로 변환해 `CollageDiorama`의 `bgVideoSrc`에 연결하는 것을 기본 표준으로 합니다.
- 표준 `i2v` 프롬프트 프레임:
```text
Handcrafted 12fps stop-motion paper-cutout cardboard diorama animation. <씬별 구체적 물리 동작(손·저울·서랍·시계·김·불꽃 등)>. Tactile stop-motion cadence, steady locked camera, warm studio lighting, no text.
```
- **이미지 (`1376x768`)** 우측 하단 스파클 워터마크 제거:
```bash
/usr/bin/python3 ~/.gemini/config/skills/cut-mark/scripts/remove_watermark.py <input.png> -x 1250 -y 646 -r 38 -o <output.png>
```
- **비디오 (`1280x720`, Veo i2v)** 우측 하단 `Veo` 워터마크 제거:
```bash
/usr/bin/python3 ~/.gemini/config/skills/cut-mark/scripts/remove_watermark.py <raw.mp4> -x 1253 -y 699 -r 24 -o <scene_motion.mp4>
```

