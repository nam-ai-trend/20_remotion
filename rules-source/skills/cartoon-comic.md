---
name: cartoon-comic
description: Produce authentic 19th-century Comic History lineless wool-felt & cardstock paper-puppet explainer videos using the `cartoon-explainer` v4.0 Remotion cartridge (`#01`: 24fps page camera, 12fps stop-motion brass-pin FK/IK paper puppets, 6-panel comic page on a table, 6 native paper actions, Flow CLI `i2i --ref` 4x2 wool-felt part sheets, Korean-only captions, and tight Voice-First narration sync).
---

# Comic History 모직포 판지 관절 인형 제작 스킬 (`cartoon-comic`, `#01`)

`lemomo-ai/lemo-opuscar`의 **comic-history** 문법을 Remotion 캔버스 엔진으로 구현한 **`#01` `cartoon-explainer` v4.0** 제작 가이드.

## 핵심 철칙
1. **1장의 코믹 페이지 + 페이지 카메라 (디졸브·3D 플립 금지)**:
   - 전체 영상은 `#7B6A57` 나무 테이블 위에 놓인 **6패널 만화 페이지**(Wide + Narrow 교차 3행×2열) 위에서 진행된다.
   - 7가지 카메라 문법만 사용: 패널 내부 슬로우 푸시(`1.04→1.11`), 카메라 쉐이크(소/대/헤비), 전체 페이지 풀백(`0.31×`/`0.72×`), 거터 너머 이전 패널이 보이는 측면 슬라이드(좁은 패널 우측 파킹), 대각선 스피드라인 휩팬, 행 전환 드롭, 2.5D 테이블탑 틸트다운(`1.84×`).
2. **듀얼 프레임 레이트**:
   - **카메라 & 그림자**: `24fps`("on ones")로 부드럽게 이동.
   - **종이 인형(퍼펫)**: `12fps`("on twos") 스톱모션 케이던스로 톡톡 끊어지게 구동.
3. **외곽선 없는(Lineless) 모직포 & 수제 면지 판지 관절 인형**:
   - **검은 만화 외곽선 금지**: 두꺼운 모직포(Wool felt) + 거친 수제 면지(Cotton-rag cardstock)를 가위로 오린 실물 공예 질감 + `5px` 크림색 종이 엣지(`#F3ECDA`).
   - 모든 관절(어깨, 팔꿈치, 엉덩이, 목)에 `#D9B158` 황동 할핀을 박고, 다리는 2D FK, 팔은 2-bone IK(Canvas 2D `+Y` 기준 `bendDir = -facing`으로 팔꿈치가 바깥쪽으로 꺾이게)로 실제 추출된 판지 파츠를 조립해 구동한다.
   - 직선 보간 금지: 스프링 오버슈트, 타격 전 떨림(tremble) → 1프레임 잉크 모션 아크(smear) → 반동, 표정 교체 시 머리 `1.09×` 팝업, 충격 시 분리형 모자 날아감.
4. **6대 네이티브 종이 액션 & 팔레트/자막 락**:
   - 6대 종이 액션: 가위질(`scissors_cut`), 높이 비례 그림자 패치 붙이기(`slap_patch`), 종이 찢어 던지기(`tear_patch`), 어두운 패널 무표정 손 + 모서리 말림(`dark_hand_press`), 겹쳐 붙이기 2.5D 두께 스택(`stack_patch`), 신분증 도장(`rubber_stamp`), 지도 라벨 핀(`map_pin`).
   - 팔레트: 양피지 `#F1E8D2`, 잉크 `#2B2219`, 바다 `#A6CCD3`, 강조 빨강 `#C8463A`(가위 손잡이 & 말풍선 한국어 강조 전용), 자막 카드 `#F5E9C4` (**반투명 금지**, 기본 **한글 1줄 단독 표시**).
   - 타이포그래피: 지명은 `IM Fell English SC`(외곽선/그림자 금지), **모든 숫자와 연도는 반드시 `Old Standard TT`(Lining Figures)** 사용.
5. **Voice-First 타이트 호흡**:
   - Qwen3-TTS(`ref/ref_voice.mp3`)로 먼저 전 구간 한글 나레이션을 뽑고, 청크 간 침묵은 **같은 패널 내 `0.30초` / 패널 전환 시 `0.55초`** 이내로 제한한다(1초 이상 공백 금지).
   - 실제 생성된 `timings.json`에 맞춰 `cameraTrack`, `paperActions`, `actions`, `captions`, `DURATION_SEC`를 100% 칼싱크한다.

---

## Flow CLI 모직포 4×2 파츠 시트 생성 (`pipeline/comic_puppet_gen.py`)

신규 주제의 캐릭터·소품이 필요할 때는 **Google Flow CLI `image i2i --ref`**로 영구 스타일 앵커(`ref/comic-history/wool_felt_texture_ref.jpg`)를 물고 `4×2` 크로마 그린(`#00FF00`) 디자인 시트를 생성한다:
- **주인공 캐릭터 시트 표준 (`4×2 = 8칸`)**:
  - Row 1: `head_neutral`, `head_alt(smug/angry)`, `head_shock`, `hat` (분리형 모자 단독)
  - Row 2: `torso` (팔·머리·다리 없는 몸통 단독), `upper_arm`, `forearm` (손 포함), `leg` (장화 포함)
- 워터마크는 `cut-mark` 정밀 인페인팅으로 선제거하고, 셀 중앙 메인 컴포넌트 우선 추출 필터로 이웃 칸 침범·얼굴 잘림을 원천 차단한다.

```bash
# 내장 홍콩 데모 프리셋 (3장 4x2 시트 -> 24개 파츠 추출)
/usr/bin/python3 pipeline/comic_puppet_gen.py --preset hongkong

# 신규 주제 커스텀 파츠 시트 JSON 실행 (wool_felt_texture_ref.jpg & 스타일 락 자동 주입)
/usr/bin/python3 pipeline/comic_puppet_gen.py \
  --spec episodes/<slug>/puppet_sheets.json \
  --out-dir public/<slug>/parts
```

---

## 검증 명령
```bash
pnpm typecheck
pnpm build
npx remotion still src/index.ts ComicHistoryHongKongDemo out/hk_still.png --frame=78
```
