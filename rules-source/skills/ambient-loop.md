---
name: ambient-loop
description: Produce high-craft seamless atmospheric ambient loop videos using the `ambient-loop` v1.1 Remotion cartridge (`illustrated_ambient`). Pairs original topic-matched Flow CLI painterly nocturnal/nature illustrations with mathematically periodic Canvas 2D FX layers, defaults to calm Qwen3-TTS narration + subtitles (`showSubtitles: true`), enforces 9-12s per scene (scaling scene count proportionally to target duration), and ships bundled CC0 ambient BGM (`public/bgm/`).
---

# Illustrated Seamless Ambient Loop 제작 스킬 (`ambient-loop`, `#07` v1.1)

## 핵심 철칙
1. **페인터리 원화 + Canvas 2D 실시간 FX 하이브리드 (밋밋한 코드 도형 금지)**:
   - 배경 사물(건물, 숲, 바다, 창가 등)을 Canvas 사각형/삼각형으로 직접 그리지 않는다.
   - 모든 씬은 **사용자 주제에 맞춘 고퀄리티 2D 페인터리 일러스트(Google Flow CLI `nano2`, 구아슈·디지털 잉크·Cartoon Saloon 감성)**를 깔고, 그 위에 **Canvas 2D 수학적 주기 FX**를 실시간 합성한다.
2. **예시 복제 금지 — 반드시 사용자 주제에 맞는 고유 장면 창작**:
   - 아래 매칭표의 등대·호수·산장·창가는 **`fxOverlay` 매핑 참고용일 뿐**이다.
   - **절대 등대·호수·산장 예시를 그대로 복제하지 말고**, 사용자가 요청한 주제·장소·계절에 맞는 고유 장면을 직접 설계한 뒤 가장 어울리는 `fxOverlay`만 매핑한다.
3. **씬 길이 상한(9~12초) 엄수 & 목표 길이에 비례해 씬 개수 확장**:
   - 한 씬을 15~20초씩 길게 늘여 지루하게 방치하지 않는다(**씬당 `9~12초` 상한 엄수**).
   - 목표 영상 길이에 맞춰 씬 개수를 비례 확장한다:
     - **30초 영상**: `3씬` (각 10초)
     - **60초(1분) 영상**: **`5~6씬`** (각 10~12초)
     - **90초 영상**: `8씬` (각 11초)
4. **기본 TTS 내레이션 + 자막(`showSubtitles: true`) + 번들 CC0 BGM 필수**:
   - **내레이션 기본값**: 사용자가 *"무음"*, *"내레이션 없이 배경만"*이라고 명시하지 않는 한, **기본값은 `Qwen3-TTS`(`ref/ref_voice.mp3`)로 차분하고 느린 명상/에세이 한국어 내레이션을 생성**해 붙인다.
   - **자막 기본값**: 항상 `showSubtitles: true`로 설정한다. 사용자가 무나레이션 모드를 명시한 경우에도 화면을 비워두지 말고 **6~8초 간격으로 잔잔한 감성 에세이/명상 자막**을 배치한다.
   - **BGM 기본값 (주제 맞춤형 자동 생성 1순위, 핑크 노이즈 급조 금지)**:
     - **1순위 (주제별 신규 생성)**: `pipeline/bgm_gen.py`로 주제·분위기·영상 길이에 맞는 고유 CC0 BGM을 2초 만에 생성한다 (`--seed`, `--transpose`를 바꿔 매번 새로운 멜로디 변주!):
       ```bash
       python3 pipeline/bgm_gen.py \
         --mood rain_piano \          # sea_pad | rain_piano | forest_harp | fireplace_warm | atlas_tension | comic_waltz | kinetic_pulse | docu_noir
         --ambience auto \            # auto | none | rain | sea | wind | fire | night
         --duration 60 --seed 101 \
         --out public/<slug>/bgm.mp3
       ```
     - **2순위 (즉시 폴백)**: 오프라인·빠른 테스트 시 번들 CC0 음원 `bgm/ambient_pad_cc0.mp3` 또는 `bgm/rain_piano_cc0.mp3` 사용 (FFmpeg `anoisesrc` 단순 노이즈 급조 금지).
5. **전 구간 비주얼 일관성 & 100% 심리스 무한 루프**:
   - 페인터리 야경 씬들 뒤에 갑자기 검정 배경 단순 원형(`ink_breath`) 등 이질적 씬을 혼용하지 않는다. 모든 씬을 `illustrated_ambient`로 통일하고 씬 간 `1.8~2.4초` 부드러운 크로스페이드로 연결한다.
   - 모든 Canvas 2D 모션은 `phase = ((localT % period) / period) * 2π`의 정수 배수 조화함수로 계산하며, 안개/광원은 타원형 방사 그라디언트로 그려 수평 밴딩 아티팩트를 0%로 차단한다.

---

## `fxOverlay` 매핑 참고표 (예시 복제 금지 — 사용자 주제 장면에 매핑)

| 어울리는 분위기 / 환경 (참고) | `fxOverlay` | Canvas 2D 실시간 연출 요소 | 광원 좌표 `lightPos` 지정 팁 |
|---|---|---|---|
| **바다 · 항구 · 야간 스포트라이트** | `"lighthouse_beam"` | 광원 중심 듀얼 볼류메트릭 빛줄기 스윕 + 펄스 후광 + 별빛 + 타원 안개 | 랜턴/가로등/조명 중심 `[x, y]` |
| **숲 · 정원 · 호수 · 여름밤** | `"fireflies_mist"` | 42개 금빛 반딧불이 부유 + 수면/조명 쉬머 + 별빛 + 타원 안개 | 작은 등불 또는 수면 반사점 |
| **난로 · 카페 · 골목 · 겨울/가을밤** | `"embers_snow"` | 따뜻한 불씨(Ember) 상승 + 잔잔한 별먼지/눈송이 낙하 + 은은한 상단 오로라 + 창문 맥동 후광 | 창문/난로/모닥불 중심 `[x, y]` |
| **비 오는 거리 · 창가 · 서점 · 도심 야경** | `"rain_ripples"` | 사선 잔비 레이어 + 하단 수면/바닥 동심원 파문 + 원경 보케 라이트 | 가로등 또는 따뜻한 창가 불빛 중심 |

---

## 제작 절차
1. **목표 길이 비례 씬 구성 설계 (씬당 9~12초 상한 — 예: 60초 = 5~6씬)**:
   - 사용자 주제에 맞는 고유 장면들을 설계하고, 모든 씬 프롬프트에 공통 스타일 락 접두어 적용:
     `"Atmospheric 2D painterly nocturnal illustration, rich hand-painted gouache and delicate digital ink texture, Cartoon Saloon aesthetic, deep midnight indigo-teal palette with warm glowing amber lantern/window accents, 16:9 wide cinematic shot, calming sleep and meditation mood. Strict constraint: NO text, NO words, NO letters, NO watermark."`
2. **Flow CLI 원화 생성 & `cut-mark` 워터마크 제거**:
   - `1376×768` 생성 후 `remove_watermark.py -x 1250 -y 646 -r 38` 적용.
   - 생성된 이미지를 **반드시 육안 확인**해 실제 광원(창문/가로등/등불)의 정규화 좌표 `lightPos: [0..1, 0..1]`를 정확히 기입한다.
3. **오디오 & 자막 동기화**:
   - 기본: `Qwen3-TTS`(`ref/ref_voice.mp3`) 차분한 내레이션 + 번들 BGM(`bgm/ambient_pad_cc0.mp3` 또는 `bgm/rain_piano_cc0.mp3`, `bgmVolume: 0.22`) + `showSubtitles: true`.
   - 무나레이션 명시 시에만 내레이션 생략, BGM(`bgmVolume: 0.38`) + 6~8초 간격 감성 자막 유지.
4. **검증**:
   - `pnpm typecheck` → `remotion bundle` → 전 씬 스틸(`npx remotion still`) 육안 검수로 수평 밴딩·워터마크·광원 좌표·자막 가독성 확인.
