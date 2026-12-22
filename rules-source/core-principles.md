# 남다른AI Remotion Studio — 공통 제작 규칙 (SSOT)

이 문서는 Antigravity, Claude Code, Codex에서 공통으로 따르는 **남다른AI Remotion Studio** 제작 규칙 원본입니다.

## 5대 제작 철칙
1. **저작권 제로 리스크**: 퍼블릭 도메인·CC0·CC-BY·공공 아카이브만 원본 삽입(`original_allowed`). 현대 저작권 자료는 모션그래픽 재구성(`reconstruct_only`) + 출처 표기.
2. **Voice-First QA 게이트**: `ref/ref_voice.mp3` 기반 TTS 생성 직후 발음·길이 QA 통과 및 STT 발화시간·16:9 의미 분할 자막 확정 전에는 스토리보드 진입 금지. *(원하는 목소리로 바꾸려면 `ref/ref_voice.mp3`만 교체하면 됩니다.)*
3. **2트랙 비주얼 분리**: `Documentary Track`과 `Collage Track`을 한 샷에 혼용 금지.
4. **전 구간 5~8초 컷 밀도 & Dead Frame 5초 상한**: `Shot`은 전 구간 5~8초 표준(상한 10초), `Visual Beat`는 2~4초(5초 이상 무변화 금지), 3D 샷은 전체의 10~15% 이내.
5. **로컬 0원 원칙 & Provider 모듈화**: 모든 TTS(Pinokio Qwen3-TTS 단일 모델 로딩 / MeloTTS 폴백 / Edge-TTS 선택)와 이미지 생성(Flow CLI / BYOA)은 사용자 본인 PC와 계정에서 실행한다.

## 7종 템플릿 카트리지 (`#01`~`#07`) + 롱폼 파이프라인 (`#00`)
- `#01` `cartoon-explainer`: 19세기 Comic History 모직포·판지 관절 인형
- `#02` `vox-collage`: Vox 스타일 종이 컷아웃 & 골판지 디오라마
- `#03` `map-atlas`: 3D 에디토리얼 지도 아틀라스
- `#04` `kinetic-typo`: 스위스 키네틱 타이포 & 에디토리얼 브리핑 (에셋 0원)
- `#05` `tablet-sketch`: 아틀리에 태블릿 스케치 익스플레이너
- `#06` `pen-and-wash`: 펜 앤 워시 수채화 스토리북
- `#07` `ambient-loop`: 심리스 앰비언트 실루엣 & 파티클 루프
- `#00` 10~15분 롱폼 다큐멘터리 파이프라인 (5단계 스킬: `docu-research` → `docu-script` → `docu-voice-gate` → `docu-storyboard-assets` → `docu-render-qa`)

