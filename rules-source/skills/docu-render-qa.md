---
name: docu-render-qa
description: Stage 5 — Attach 99sounds.org SFX and CC0 BGM (-14 LUFS), inspect stills before full render, render 1080p30 MP4 via Remotion, and execute 2nd QA with at most 2 auto-fix loops.
---

# Stage 5: Remotion 렌더 · 사운드 · 2차 QA (`docu-render-qa`)

## 절차
1. **사운드 배치 (`99sounds.org` + `add-sfx` / `sound-effects` 스킬)**:
   - `assets/audio/sfx/`의 `99sounds.org` 무료 SFX를 `Visual Beat` 타이밍에 배치한다.
   - 챕터별 CC0 BGM(`assets/audio/bgm/`)을 나레이션 구간 `-18 ~ -22 dB` 덕킹으로 합성한다.
2. **풀 렌더 전 스틸 선검수**:
   - `pnpm still EpisodeDemo episodes/<slug>/qa/still_01.jpg --frame=<N>` 형태로 주요 `Scene` 대표 스틸을 먼저 뽑아 `read_file`로 직접 시각 검수한다 (16:9 자막 겹침, 텍스트 잘림, `Style Lock` 이탈 0건).
3. **최종 풀HD 렌더링 & `-14 LUFS` 마스터링**:
   - `pnpm render`로 `episodes/<slug>/render/draft_v1.mp4` (`1920×1080`, `30fps`) 출력.
4. **2차 정량·시각 QA (최대 2회 자동 수정 루프)**:
   ```bash
   python3 pipeline/final_qa.py \
     --mp4 episodes/<slug>/render/draft_v1.mp4 \
     --out-dir episodes/<slug>/qa
   ```
   - `episodes/<slug>/qa/qa_grid.jpg`를 `read_file`로 직접 눈으로 검수한다.
   - 동일 이슈는 최대 2회까지만 자동 수정하고, 미해결 시 원인·시도 내역과 함께 사용자에게 보고한다. 확인 불가 항목은 절대 통과로 추정하지 않는다.

