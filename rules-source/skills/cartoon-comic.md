---
name: cartoon-comic
description: Produce authentic 19th-century Comic History lineless wool-felt & cardstock paper-puppet explainer videos using the `cartoon-explainer` v4.1 Remotion cartridge (`#01`: Storyboard-First freeform keyframe choreography for puppets & props, topic-matched non-map backgrounds via Flow CLI `bgImageSrc`, Hero Scale 60-72%, mandatory 4x2 wool-felt PNG parts with NO `parts: {}` fallback, large 56px/38px speech bubbles & 50px captions, 24fps camera + 12fps stop-motion).
---

# Comic History 모직포 판지 관절 인형 제작 스킬 (`cartoon-comic`, `#01` v4.1)

`#01 cartoon-explainer` v4.1은 **스토리보드-퍼스트 자유 키프레임 안무** 엔진이다.
정해진 모션 프리셋 몇 개나 지도 배경을 기계적으로 돌려쓰지 않고, **주제와 대사 상황에 맞는 배경·소품·캐릭터 연기를 스토리보드에 먼저 설계한 뒤** 그대로 Remotion으로 구현한다.

---

## 필수 제작 순서 (Step 1부터 건너뛰기 금지)

### Step 1 — 스토리보드-퍼스트 연출 설계 (`episodes/<slug>/storyboard.md`)
코드를 작성하기 전에, 먼저 전체 패널의 **배경 · 캐릭터 연기 · 소품 동선 · 말풍선 · 카메라**를 스토리보드에 구체적으로 설계한다.

1. **주제 맞춤형 배경 설계 (지도 집착 금지!)**:
   - `comic_map_panel`은 **영토 분할·국경 이동·항로/전선 변화가 핵심인 패널에만** 사용한다.
   - 인물 대화, 사건 전개, 조약 서명, 민중 생활, 경제/사회 배경 패널은 반드시 **`comic_scene_panel` + `bgImageSrc`**(Flow CLI로 생성한 19세기 수채화·판화·종이 공예 배경 일러스트)로 주제에 맞게 구성한다. (보조로 내장 `sceneBackdrop` 7종: `parliament_hall`, `harbor_dock`, `treaty_desk`, `factory_street`, `battlefield_sky`, `parchment_study`, `civilian_facade` 사용 가능)
2. **상황 맞춤형 자유 키프레임 안무 (`poseKeyframes` + `props[].keyframes`)**:
   - 정해진 프리셋 이름(`actions`)만 기계적으로 반복하지 말고, 대사와 상황에 맞춰 **캐릭터 관절 키프레임(`poseKeyframes`)**을 직접 설계한다:
     ```ts
     poseKeyframes: {
       hero: [
         { t: 0.0, pos: { x: 0.28, y: 0.80 }, bodyLean: 0, frontHand: { x: 0.34, y: 0.62 }, expression: "neutral" },
         { t: 1.4, pos: { x: 0.36, y: 0.80 }, bodyLean: 0.16, frontHand: { x: 0.56, y: 0.44 }, backHand: { x: 0.22, y: 0.56 }, expression: "alt", easing: "spring" },
         { t: 2.8, pos: { x: 0.32, y: 0.80 }, bodyLean: -0.18, headAngle: -0.14, hatOffset: { x: -18, y: -64 }, hatAngle: -0.45, expression: "shock", easing: "snap" },
       ],
     }
     ```
   - **움직이는 종이 소품(`props[].keyframes`)**도 상황에 맞게 다단계 동선(`t, x, y, scale, rotationDeg, opacity, lift, easing`)으로 직접 연출한다 (예: 배가 항구에 진입해 정박하고 흔들림, 조약서가 공중에서 쾅 내려앉음, 신문/동전/깃발이 날아옴).
   - **코믹 2D 이펙트(`fxEvents`)**: 감정·타격 타이밍에 `exclaim_pop` (`!`, `?!`), `anger_vein`, `sparkle_burst`, `stamp_slam` (거대 붉은 도장), `paper_confetti`, `speed_lines`를 조합한다.

### Step 2 — Flow CLI 에셋 선행 생성 (필수, `parts: {}` 폴백 절대 금지)
1. **캐릭터 모직포 4×2 파츠 PNG (`pipeline/comic_puppet_gen.py`)**:
   - 모든 주요 배우는 반드시 영구 스타일 앵커(`ref/comic-history/wool_felt_texture_ref.jpg`) 기반 `4×2` 크로마그린(`#00FF00`) 시트로 파츠를 생성해 `headNeutral`, `headAlt`, `headShock`, `hat`, `torso`, `upperArm`, `forearm`, `leg`를 장착한다.
   - **배우 `parts: {}` 프로시저럴 도형 폴백 렌더는 절대 금지** (`validate_storyboard.py`에서 자동 차단).
   ```bash
   python3 pipeline/comic_puppet_gen.py \
     --spec episodes/<slug>/puppet_sheets.json \
     --out-dir public/<slug>/parts
   ```
2. **주제별 배경(`bgImageSrc`) & 소품(`props[].src`) 생성**:
   - 스토리보드에서 지정한 비-지도 배경 일러스트와 움직이는 종이 소품 PNG도 Flow CLI(`image i2i --ref ref/comic-history/wool_felt_texture_ref.jpg` 또는 `t2i`)로 함께 생성해 `public/<slug>/`에 배치한다.

### Step 3 — Voice-First 나레이션 생성 & 타이트 호흡
- `ref/ref_voice.mp3` 기반 Qwen3-TTS로 전 구간 한글 음성과 `timings.json`을 먼저 확정한다.
- 청크 간 침묵은 같은 패널 내 `0.30초` / 패널 전환 시 `0.55초` 이내로 유지하고, 실제 `timings.json`에 맞춰 `cameraTrack`, `poseKeyframes`, `props`, `speechBubbles`, `captions`를 칼싱크한다.

### Step 4 — Remotion TS 구현 · 정적 검증 · 스틸 검수
- **Hero Scale 60~72% 룰**: 메인 캐릭터는 패널 높이의 **60~72%**를 당당하게 채워야 한다 (`BASE_PUPPET_SCALE` 적용 기준, 주인공 `scale`은 `1.0~1.5` 권장, `0.85` 미만 축소 금지).
- **듀얼 프레임 레이트**: 카메라·그림자 `24fps`("on ones"), 종이 인형 `12fps`("on twos") 스톱모션.
- **대형 타이포그래피 락**: 말풍선 `56px / 38px`(빨간 강조 `#C8463A`, 좌상단 연도 카드 자동 회피), 연도 카드 `58~80px` 이중 테두리(`Old Standard TT`), 하단 자막 카드 `50px`(1.5배 확대, `#F5E9C4` 불투명).

---

## 검증 명령 (렌더 전 필수 통과)
```bash
# 1. 배우 parts: {} 폴백 금지 & 에셋 정적 검증
python3 pipeline/validate_storyboard.py --ts-episode src/data/<ep>.ts

# 2. 타입 검사, 번들 빌드, 핵심 프레임 스틸 검수
pnpm typecheck
pnpm build
npx remotion still src/index.ts <CompositionId> out/still_check.png --frame=186
```
