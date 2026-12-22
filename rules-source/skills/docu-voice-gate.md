---
name: docu-voice-gate
description: Stage 3 — Enforce the Voice-First Gate (ADR-0003): generate Qwen3-TTS narration from ref/ref_voice.mp3, run immediate Whisper+Jamo QA with up to 2 auto-retries, confirm STT timestamps, and emit 16:9 semantic subtitles.
---

# Stage 3: Voice-First Gate (`docu-voice-gate`)

## 실행 전 확인
1. Pinokio `Qwen3-TTS` 기동 상태 확인 (`pinokio` 스킬 규칙 준수):
   ```bash
   PTERM=~/pinokio/bin/npm/bin/pterm
   REF="pinokio://192.168.124.110:42000/api/Qwen3-TTS-Pinokio.git"
   "$PTERM" status "$REF" --probe
   ```
2. 레퍼런스 음성: `./ref/ref_voice.mp3` 사용.

## 실행 명령 (0원, 로컬)
```bash
~/antigravity/stickman/.venv-rea/bin/python \
  pipeline/voice_gate.py \
  --script-json episodes/<slug>/script.json \
  --out-dir episodes/<slug> \
  --ref-voice ./ref/ref_voice.mp3 \
  --whisper-model small
```

## 게이트 통과 조건 (ADR-0003)
- **즉시 TTS QA**: 모든 청크가 `jamo_sim >= 0.78`, 클리핑(`<= -0.5 dBFS`), 정상 발화 속도 통과 (불량 청크만 최대 2회 자동 재생성).
- **러닝타임 검증**: 전체 길이가 목표(10~15분, `600~900s`) 범위에 들지 않거나 2회 재시도 후에도 불량 청크가 남으면 원인 보고 후 중단 (스토리보드 진입 금지).
- **16:9 자막**: 1문장 1카드 기본, 26자 초과 문장은 한국어 의미 경계로 2분할된 `timeline/subtitles.srt` 및 `timeline/voice_timeline.json` 확정.

