# Vox 공용 에셋 도감 (`public/shared/vox-assets/`)

> **스토리보드 작성 전 필수 참조 파일 (SSOT)**
> 복스(`vox-diorama`) 에피소드 스토리보드를 짤 때는 **반드시 이 목록을 먼저 확인**하고,
> 이미 있는 에셋은 그대로 재사용(`shared/vox-assets/...`)한다.
> 목록에 없는 소품·캐릭터·배경만 Google Flow CLI로 추가 생성 → `pipeline/vox_asset_lib.py`로 잘라서 저장·자동 등록한다.

## 사용 규칙
- **경로 규칙**: Remotion `staticFile()` 기준 `shared/vox-assets/<카테고리>/<파일명>` 사용.
- **재사용 허용**: `shared/vox-assets/` 아래 모든 에셋은 **여러 씬·여러 에피소드에서 자유롭게 재사용**할 수 있다 (`validate_storyboard.py` 자동 허용).
- **스타일 통일**: 신규 에셋 팩 생성 시 반드시 `--ref ref/vox-diorama/master_style_bible.png`를 걸어 5색 팔레트와 골판지·신문지 질감을 맞춘다.

## 에셋 목록

| ID | 카테고리 | Remotion 경로 | 설명 | 추천 활용(키워드/은유) | 등록 출처 |
|---|---|---|---|---|---|
| `paper_cream` | `backgrounds` | `shared/vox-assets/backgrounds/paper_cream.jpg` | 따뜻한 크림색 구겨진 신문지·도화지 텍스처 | 배경, 크림, 밝은 무대, 상황극, 탑뷰 테이블 | shared-seed |
| `paper_green` | `backgrounds` | `shared/vox-assets/backgrounds/paper_green.jpg` | 딥 에디토리얼 그린 텍스처 종이 배경 | 배경, 그린, 차트, 경제, 대조, 어두운 무대 | shared-seed |
| `char_customer` | `characters` | `shared/vox-assets/characters/char_customer.png` | 테라코타 오렌지 코트와 목도리를 두른 종이 컷아웃 손님 캐릭터 (전신) | 캐릭터, 손님, 소비자, 시민, 걷기, 거래 | vox-pack-coffee-chars-props |
| `char_barista` | `characters` | `shared/vox-assets/characters/char_barista.png` | 신문지 셔츠와 딥차콜 앞치마를 입은 종이 컷아웃 바리스타 캐릭터 (전신) | 캐릭터, 바리스타, 사장님, 자영업자, 노동자 | vox-pack-coffee-chars-props |
| `prop_reaching_hand` | `characters` | `shared/vox-assets/characters/prop_reaching_hand.png` | 딥차콜 소매에서 옆으로 뻗어 나온 종이 컷아웃 손 | 손, 거래, 빼앗김, 비용, 압박, 대치 | vox-pack-coffee-chars-props |
| `prop_coffee_cup` | `props` | `shared/vox-assets/props/prop_coffee_cup.png` | 골판지 슬리브와 차콜 뚜껑이 있는 테이크아웃 종이 커피컵 | 커피, 상품, 소비, 음료, 원가 | vox-pack-coffee-chars-props |
| `prop_cafe_counter` | `props` | `shared/vox-assets/props/prop_cafe_counter.png` | 작은 종이 계산대가 올라간 골판지 카페 카운터 | 카운터, 매장, 계산대, 거래, 자영업 | vox-pack-coffee-chars-props |
| `prop_cafe_shop` | `props` | `shared/vox-assets/props/prop_cafe_shop.png` | 줄무늬 어닝이 달린 미니어처 골판지 카페 건물 | 가게, 건물, 임대료, 공간, 부동산, 상권 | vox-pack-coffee-chars-props |
| `prop_coffee_cup_cream` | `props` | `shared/vox-assets/props/prop_coffee_cup_cream.png` | 골판지 슬리브와 크림 뚜껑이 있는 테이크아웃 종이 커피컵 | 커피, 테이크아웃, 음료, 카페, 소비 | vox-pack-coffee-chars-props |
| `prop_balance_scale` | `props` | `shared/vox-assets/props/prop_balance_scale.png` | 양쪽 접시가 매달린 골판지 천칭 저울 | 저울, 비교, 비율, 불균형, 원가 대조 | vox-pack-economy-props |
| `prop_coin_stack` | `props` | `shared/vox-assets/props/prop_coin_stack.png` | 차곡차곡 쌓인 골판지·노란 종이 동전 더미 | 돈, 동전, 수익, 비용, 자본, 금융 | vox-pack-economy-props |
| `prop_cardboard_drawer` | `props` | `shared/vox-assets/props/prop_cardboard_drawer.png` | 열려 있는 골판지 서랍장·파일함 | 서랍, 고정비, 서류, 유출, 위기, 붕괴 | vox-pack-economy-props |
| `prop_crumpled_newsprint` | `props` | `shared/vox-assets/props/prop_crumpled_newsprint.png` | 구겨진 신문지 종이 뭉치 | 신문지, 낭비, 손실, 쓰레기, 혼란 | vox-pack-economy-props |
| `prop_receipt_stack` | `props` | `shared/vox-assets/props/prop_receipt_stack.png` | 겹쳐 있는 긴 종이 영수증 다발 | 영수증, 세금, 수수료, 청구서, 비용, 지출 | vox-pack-economy-props |
| `prop_retro_clock` | `props` | `shared/vox-assets/props/prop_retro_clock.png` | 따뜻한 크래프트지 둥근 탁상 알람 시계 | 시계, 시간, 여유, 공간, 여운, 엔딩 | vox-pack-economy-props |
| `prop_warm_lamp` | `props` | `shared/vox-assets/props/prop_warm_lamp.png` | 노란 종이 빛이 퍼지는 스탠드 조명 램프 | 램프, 조명, 공간, 밤, 분위기, 여운 | vox-pack-economy-props |
| `stage_theater_warm` | `backgrounds` | `shared/vox-assets/backgrounds/stage_theater_warm.png` | 4겹 찢어진 오렌지·크래프트 종이 커튼과 크림 뒷벽·골판지 바닥이 있는 빈 미니어처 극장 무대 | 빈 무대, 극장, 커튼, 상황극, 대치, 거래 | vox-stage-sets |
| `stage_studio_tabletop` | `backgrounds` | `shared/vox-assets/backgrounds/stage_studio_tabletop.png` | 딥차콜 스튜디오 벽과 따뜻한 핀조명이 비추는 빈 골판지 테이블탑 무대 | 빈 무대, 테이블탑, 스튜디오, 저울, 비교, 데이터 | vox-stage-sets |
| `stage_topdown_desk` | `backgrounds` | `shared/vox-assets/backgrounds/stage_topdown_desk.png` | 어두운 책상 위에 찢어진 크림 도화지가 놓인 빈 탑뷰 스튜디오 무대 | 빈 무대, 탑뷰, 책상, 쏟아짐, 서류, 위기 | vox-stage-sets |
| `stage_night_room` | `backgrounds` | `shared/vox-assets/backgrounds/stage_night_room.png` | 밤 창문과 노란 찢어진 벽면·골판지 바닥이 있는 빈 밤 실내 카페 무대 | 빈 무대, 밤, 실내, 창문, 카페, 엔딩, 여운 | vox-stage-sets |
| `prop_cardboard_sofa` | `props` | `shared/vox-assets/props/prop_cardboard_sofa.png` | 쿠션이 놓인 미니어처 골판지 1인용 안락의자 소파 | 소파, 의자, 가구, 휴식, 공간, 카페, 실내 | vox-pack-furniture-details |
| `prop_espresso_machine` | `props` | `shared/vox-assets/props/prop_espresso_machine.png` | 신문지 디테일이 들어간 미니어처 골판지 에스프레소 머신 | 에스프레소, 커피머신, 카페, 장비, 카운터 | vox-pack-furniture-details |
| `prop_banknote_flying` | `props` | `shared/vox-assets/props/prop_banknote_flying.png` | 구겨지고 접힌 채 날아다니는 크래프트 종이 지폐 | 지폐, 돈, 현금, 결제, 거래, 비용, 유출 | vox-pack-furniture-details |
| `prop_coffee_beans` | `props` | `shared/vox-assets/props/prop_coffee_beans.png` | 종이 컷아웃으로 만든 로스팅 커피 원두 무리 | 원두, 커피콩, 재료, 원가, 소품 | vox-pack-furniture-details |
| `prop_single_coin` | `props` | `shared/vox-assets/props/prop_single_coin.png` | 반짝이는 노란 종이 낱개 동전 | 동전, 800원, 순이익, 돈, 강조, 엔딩 | vox-pack-furniture-details |
| `prop_folder_docs` | `props` | `shared/vox-assets/props/prop_folder_docs.png` | 신문지 세금·청구 서류가 쏟아져 나오는 크래프트 서류 봉투 | 서류, 봉투, 세금, 수수료, 문서, 고정비 | vox-pack-furniture-details |
| `part_scale_base` | `props` | `shared/vox-assets/props/part_scale_base.png` | 천칭 저울의 중앙 골판지 기둥과 받침대 (고정 부품) | 저울, 기둥, 받침대, 리깅, 비교 | vox-pack-scale-rig-parts |
| `part_scale_beam` | `props` | `shared/vox-assets/props/part_scale_beam.png` | 천칭 저울의 가로 골판지 막대 (피벗 회전 부품) | 저울, 막대, 회전, 리깅, 비교 | vox-pack-scale-rig-parts |
| `part_scale_pan` | `props` | `shared/vox-assets/props/part_scale_pan.png` | 천칭 저울의 골판지 접시 (수평 유지 부품) | 저울, 접시, 리깅, 비교 | vox-pack-scale-rig-parts |
| `prop_open_drawer_single` | `props` | `shared/vox-assets/props/prop_open_drawer_single.png` | 구겨진 신문지가 가득 넘치는 기울어진 골판지 서랍칸 | 서랍, 붕괴, 유출, 비용, 쓰레기, 위기 | vox-pack-scale-rig-parts |
| `prop_wall_shelf` | `props` | `shared/vox-assets/props/prop_wall_shelf.png` | 작은 커피컵 3개가 올라간 골판지 벽 선반 | 선반, 벽장식, 카페, 실내, 배경 소품 | vox-pack-scale-rig-parts |
| `icon_paper_lightning` | `icons` | `shared/vox-assets/icons/icon_paper_lightning.png` | 거칠게 찢어진 테라코타 오렌지 수제 종이 번개 조각 | 번개, 충격, 위기, 경고, 강조, 아이콘 | vox-pack-scale-rig-parts |
| `prop_crumpled_kraft` | `props` | `shared/vox-assets/props/prop_crumpled_kraft.png` | 구겨진 갈색 크래프트 골판지 종이 뭉치 | 크래프트, 구겨진 종이, 바닥 소품, 군집, 쏟아짐 | vox-pack-debris-cluster |
| `prop_torn_receipt` | `props` | `shared/vox-assets/props/prop_torn_receipt.png` | 거칠게 찢어진 짧은 종이 영수증 조각 | 영수증, 조각, 비용, 지출, 쏟아짐, 군집 | vox-pack-debris-cluster |
| `prop_single_bean` | `props` | `shared/vox-assets/props/prop_single_bean.png` | 종이 컷아웃 로스팅 커피콩 3알 | 원두, 커피콩, 작은 소품, 바닥 군집 | vox-pack-debris-cluster |
| `icon_paper_arrow` | `icons` | `shared/vox-assets/icons/icon_paper_arrow.png` | 거칠게 찢어진 테라코타 오렌지 수제 종이 화살표 | 화살표, 방향, 흐름, 강조, 아이콘 | vox-pack-debris-cluster |
| `prop_torn_memo` | `props` | `shared/vox-assets/props/prop_torn_memo.png` | 찢어진 정사각 크림 메모지 조각 | 메모, 종이조각, 바닥 소품, 군집, 쏟아짐 | vox-pack-debris-cluster |
| `prop_pencil_stub` | `props` | `shared/vox-assets/props/prop_pencil_stub.png` | 미니어처 종이 컷아웃 노란 연필 | 연필, 문구, 책상, 테이블, 바닥 소품 | vox-pack-debris-cluster |
