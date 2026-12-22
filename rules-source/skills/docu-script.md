---
name: docu-script
description: Stage 2 — Write a 10-15 minute (5,000-7,500 chars, 10-14 Scenes) non-fiction documentary script using the 8-Pass relay architecture anchored to Channel Blueprint and Evidence Ledger.
---

# Stage 2: 8-Pass 논픽션 롱폼 대본 집필 (`docu-script`)

## 절대 규칙
- 한 번에 10~15분 전체 대본을 통으로 쓰지 않는다 (요약 참사·설정 붕괴 방지).
- `episodes/<slug>/evidence_ledger.json`에 없는 사실·수치·인용구를 창작하지 않는다.

## 8-Pass 공정
1. **Pass 0 (기획 & Channel Blueprint)**: `channel_blueprint.md`의 훅/리텐션 공식 + 핵심 미해결 질문(Hook) 확정.
2. **Pass 0.5 (Evidence Ledger 확인)**: 사용할 `EV-xxx` 목록 매핑.
3. **Pass 1 (스토리 바이블)**: 화자 어조, 도입 45초 약속, 시각 트랙(`documentary` vs `collage`) 결정.
4. **Pass 2 (거시 구조)**: 4~5개 막, **10~14개 `Scene`** 분할 (`Scene`당 45~75초, 450~650자 강제 할당).
5. **Pass 3 (연속성·팩트 원장)**: 연도·인물·기관·이미 공개된 단서 vs 미공개 복선 장부 작성.
6. **Pass 4 (씬 계약)**: 각 `Scene`별 `[핵심 질문 / Evidence ID / 클리프행어 / 다음 씬 인과]` 계약.
7. **Pass 5 (릴레이 집필)**: 1번 `Scene`부터 순차 집필. 매 씬마다 `[앞선 요약 + 직전 씬 마지막 문장 + 연속성 원장 + Evidence ID]` 인수인계 패킷 주입.
8. **Pass 6~7 (국소·전역 검수)**: 씬별 팩트/TTS 발음 검수 후 전체 훅 회수·러닝타임(5,000~7,500자) 리밸런싱 → `episodes/<slug>/script.json` (`chunks` 배열 포함) 확정.

