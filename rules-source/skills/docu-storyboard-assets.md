---
name: docu-storyboard-assets
description: Stage 4 — Build voice-synced Storyboard (Scene/Shot/Visual Beat, no Dead Frame >5s), generate Style-Locked Episode Assets via Google Flow CLI, and pass static storyboard validation.
---

# Stage 4: 스토리보드 & 멀티-아키타입 `Style Lock` 에셋 생성 (`docu-storyboard-assets`)

## 절차
1. **주제별 4계층 실물 레퍼런스 키트 선확보 (`docs/theme-asset-and-motion-system.md`)**:
   - 스토리보드 코딩 전, 동일 이미지 반복과 PPT 느낌을 막기 위해 ① **PD 아카이브 B-roll 영상**(Internet Archive Prelinger 등, 15~20초 무음 MP4 클립), ② **고해상도 PD 역사 사진**(Wikimedia Commons / LOC), ③ **공식 원문 PDF 페이지 PNG**(FRASER / GovInfo), ④ **10대 비주얼 아키타입 물리 모듈**(`kino_montage`, `archive_lighttable`, `halftone_dossier`, `data_physical`, `white_model`, `newsreel`, `art_deco`, `spreadsheet`, `split_flap`, `countdown_split` 등)을 먼저 설계·확보하고 `evidence_ledger.json`에 출처·라이선스를 기록한다.
   - 부족한 시대 배경만 `Flow CLI` + `style_lock.json` (`--aspect 16:9`)으로 보강하며 반드시 `생성 재현` 표기를 붙인다.
2. **멀티-아키타입 스토리보드 설계 (`src/data/episode<slug>Full.ts` 또는 `episodes/<slug>/storyboard.json`)**:
   - 반드시 확정된 `timeline/voice_timeline.json`을 입력으로 삼는다.
   - **전 구간 컷 밀도 강제 (Hard Fail 규칙)**: `Scene`(45~65초) → `Shot`(**표준 `5~8초`, 절대 상한 `10.0초` 초과 금지**, 문장 경계 스냅) → `Visual Beat`(2~4초마다 물리적 변화, **5초 이상 `Dead Frame` 금지**). 0~60초만 촘촘히 만들고 1분 이후를 15~30초 샷으로 방치하는 것을 엄격히 금지한다. (10~15분 기준 전체 **85~120샷**, `spotlight_bridge` 최대 **5.5초** 상한)
   - **아키타입 교차 원칙 & `v4_balanced` 카메라 호흡**: 한 에피소드에서 최소 4종 이상의 비주얼 아키타입을 서사 기능에 맞게 교차 배치하며, 모든 샷 전환은 **0.43초 `easeInOutCubic` 묵직한 글라이드**로 통일한다.
   - **공통 채널 락**: 아키타입별 지면 질감(다크/인쇄지/라이트 테이블)을 살리되, `57px` 직각 에디토리얼 자막(`EditorialSubtitle`), 시그널 컬러(`#FFC21A` / `#D52B1E`·`#FF4A3D`), `0px` 직각 프레임, 상단 텔레메트리와 하단 출처 표기로 채널 브랜드를 통합한다.
   - 모든 샷 전환·물리 장치(도장 타격, 루페 착지, 블록 적재, 플랩 회전, 숨겨진 열 확장)에 CC0 SFX 큐(`whoosh`, `tick`, `click`, `impact`, `glass`, `riser`, `cinematic_impact`)를 프레임 단위로 동기화한다.
3. **정적 밀도·뼈대·에셋 3대 QA 게이트 & 전 구간 시각 검수 (`pipeline/watch_inspect.py`)**:
   - 풀 렌더 전 반드시 아래 3가지 정적 게이트를 스크립트로 전수 검증한다 (하나라도 실패 시 렌더 차단):
     1. **밀도 게이트**: 모든 샷 길이 `≤ 10.0초` (표준 5~8초), `spotlight_bridge ≤ 5.5초`.
     2. **뼈대(구조) 중복 게이트**: **동일한 뼈대(화면 구조) 최대 `3회` 이하** (10~15분 롱폼 기준 최소 **40종 이상** 서로 다른 뼈대 구조 사용).
     3. **에셋 중복 게이트**: 고유 사진/삽화 35장 이상 + 동일 이미지 최대 4회 이하 + 동일 영상 최소 8샷 간격.
   - 0~60초 샘플뿐 아니라 **1분~엔딩 전 구간 대표 스틸/컨택트 시트**를 추출해 정지 구간·겹침·줄바꿈·자막 대비를 검증한 뒤 풀 렌더에 진입한다.

---

## 트랙 B 분기: `vox-collage` (`paper_diorama`) 카트리지 사용 시
에피소드 카트리지가 `vox-collage` (종이 공예·골판지 컷아웃 디오라마)인 경우, 위 다큐멘터리 트랙 대신 **전용 스킬 [vox-diorama](../vox-diorama/SKILL.md)**와 **골든 레퍼런스 [ref/vox-diorama/](../../../ref/vox-diorama/STYLE_GUIDE.md)**를 따른다.
- **에셋 정책**: 외부 API 스크래핑 대신 **Google Flow CLI 직접 생성 (`Generate-First`)**. 에피소드당 마스터 에셋시트 1장을 먼저 생성하고 모든 씬을 `--ref`로 Style Lock 한다.
- **재사용 규칙**: 풀프레임 씬 배경(`bgSrc`)은 씬당 100% 고유(재사용 금지). 공통 소품·텍스처(`public/shared/...`, `scrapbookKit.tsx`)는 재사용 허용.
- **연출**: PPT 카드/제목 박스 금지, **풀프레임 상황 디오라마 + 하단 자막** 중심 (선택적 `pinNote` 0~1개, 기본 `silentNarrative: true`), 12fps 스톱모션 & `PaperLayerStackEntrance` 트랜지션, 생성 직후 `cut-mark`로 우측 하단 스파클 워터마크 제거.
