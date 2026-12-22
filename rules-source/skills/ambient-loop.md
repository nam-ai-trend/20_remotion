---
name: ambient-loop
description: Produce high-craft seamless atmospheric ambient loop videos using the `ambient-loop` Remotion cartridge (`illustrated_ambient`). Pairs topic-matched Flow CLI painterly nocturnal/nature illustrations with mathematically periodic Canvas 2D FX layers (volumetric lighthouse beam, fireflies & mist, warm embers & snowfall, rain ripples) and forbids jarring flat geometric/ink scenes.
---

# Illustrated Seamless Ambient Loop 제작 스킬 (`ambient-loop`)

## 핵심 철칙
1. **페인터리 원화 + Canvas 2D 실시간 FX 하이브리드 (밋밋한 코드 도형 금지)**:
   - 배경 사물(등대, 오두막, 소나무, 산, 호수 등)을 Canvas 사각형/삼각형으로 직접 그리지 않는다.
   - 모든 씬은 **주제에 맞춘 고퀄리티 2D 페인터리 일러스트(Google Flow CLI `nano2`, 구아슈·디지털 잉크·Cartoon Saloon 감성)**를 깔고, 그 위에 **Canvas 2D 수학적 주기 FX**를 실시간 합성한다.
2. **전 구간 비주얼 일관성 (21초 이후 `ink_breath` 등 이질적 씬 혼용 금지)**:
   - 페인터리 야경 씬들 뒤에 갑자기 검정 배경 단순 원형(`ink_breath`)이나 추상 파티클 씬을 붙이지 않는다.
   - 한 에피소드의 모든 씬은 동일한 조명 톤(심야 인디고·딥 틸 + 따뜻한 앰버 포인트 광원)과 `illustrated_ambient` 렌더러로 통일하고, 씬 간 `1.8~2.4초` 부드러운 크로스페이드로 연결한다.
3. **100% 심리스 무한 루프 수학 규칙**:
   - 모든 Canvas 2D 모션은 `phase = ((localT % period) / period) * 2π`의 정수 배수 조화함수(`sin(k·phase)`, `cos(k·phase)`) 또는 모듈로 래핑으로 계산해 `t=0`과 `t=period`가 **단 1프레임의 끊김도 없이 무한 반복**되도록 한다.
   - 안개/광원은 `fillRect` 직사각형 클리핑을 절대 쓰지 않고 **타원형 방사 그라디언트(`ctx.scale(1, 0.22)` + `arc`)**로 그려 수평 밴딩 아티팩트를 0%로 차단한다.

---

## 주제별 원화 + Canvas 2D FX 프리셋 매칭표

| 주제 / 분위기 | `fxOverlay` | Canvas 2D 실시간 연출 요소 | 광원 좌표 `lightPos` 지정 팁 |
|---|---|---|---|
| **바다 · 등대 · 항구** | `"lighthouse_beam"` | 랜턴 중심 듀얼 볼류메트릭 빛줄기 스윕 + 펄스 후광 + 별빛 + 타원 안개 | 등대 랜턴 유리 정중앙 `[x, y]` |
| **숲 · 호수 · 여름밤** | `"fireflies_mist"` | 42개 금빛 반딧불이 부유 + 수면/랜턴 쉬머 + 별빛 + 타원 안개 | 부두 랜턴 또는 달빛 수면 반사점 |
| **산장 · 별밤 · 겨울/가을** | `"embers_snow"` | 굴뚝/창가 따뜻한 불씨(Ember) 상승 + 잔잔한 별먼지/눈송이 낙하 + 상단 은은한 오로라 리본 + 창문 맥동 후광 | 산장 창문 또는 굴뚝 중심 `[x, y]` |
| **빗소리 · 창가 · 야경** | `"rain_ripples"` | 사선 잔비 레이어 + 하단 수면 동심원 빗방울 파문 + 원경 보케 라이트 | 가로등 또는 창가 불빛 중심 |

---

## 제작 절차
1. **주제별 씬 3종 설계 (씬당 9~12초, 총 27~36초 또는 무한 루프)**:
   - 모든 씬 프롬프트에 공통 스타일 락 접두어 적용:
     `"Atmospheric 2D painterly nocturnal illustration, rich hand-painted gouache and delicate digital ink texture, Cartoon Saloon aesthetic, deep midnight indigo-teal palette with warm glowing amber lantern/window accents, 16:9 wide cinematic shot, calming sleep and meditation mood. Strict constraint: NO text, NO words, NO letters, NO watermark."`
2. **Flow CLI 원화 생성 & `cut-mark` 워터마크 제거**:
   - `1376×768` 생성 후 `remove_watermark.py -x 1250 -y 646 -r 38` 적용.
   - 생성된 이미지를 **반드시 육안 확인**해 실제 랜턴/창문의 정규화 좌표 `lightPos: [0..1, 0..1]`를 정확히 기입한다.
3. **오디오 동기화**:
   - 저작권 0원 잔잔한 앰비언트 패드/파도/빗소리 BGM + (선택) 느리고 편안한 Qwen3-TTS 명상 내레이션.
4. **검증**:
   - `pnpm typecheck` → `remotion bundle` → 전 씬 스틸(`npx remotion still`) 육안 검수로 수평 밴딩·워터마크·광원 좌표 어긋남·자막 가독성 확인.

