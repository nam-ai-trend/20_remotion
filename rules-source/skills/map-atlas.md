---
name: map-atlas
description: Produce 3D editorial geopolitical & maritime map videos using the `#03 map-atlas` Remotion cartridge (`atlas_timeline`). Generates real 0-cost DEM + Sentinel-2 satellite terrain packages into `public/terrain/<region>/` from any lon/lat via `pipeline/map_atlas_prep.py`, with procedural fallback when offline.
---

# `#03` 3D 에디토리얼 지도 아틀라스 제작 가이드 (`map-atlas`)

## 1. 실측 DEM · 위성 지형 패키지 자동 생성 (`pipeline/map_atlas_prep.py`, 0원)
`#03 map-atlas`는 **AWS Elevation Tiles (Terrarium PNG)**와 **EOX Sentinel-2 Cloudless 2020 (CC BY 4.0)** 무료 타일을 조합해 전 세계 어디든 3D 지형 패키지(`public/terrain/<region>/`)를 자동 생성한다.

### 빠른 실행 (중심 경도·위도 + 반경 자동 계산 — 권장)
```bash
# 호르무즈 해협 예시
python3 pipeline/map_atlas_prep.py \
  --region hormuz \
  --center 56.25,26.55 \
  --span-km 700 \
  --with-world

# 한반도 예시
python3 pipeline/map_atlas_prep.py \
  --region korea \
  --center 127.8,36.5 \
  --span-km 1100 \
  --with-world
```
- `--region <slug>`만 지정하면 출력 경로가 자동으로 `public/terrain/<slug>/`로 잡히며, `fine` / `wide` 영역과 타일 줌 레벨이 자동 계산된다.
- 정밀 영역을 직접 지정하려면 `--bbox lonMin,latMin,lonMax,latMax --zoom 8 --wide-bbox ... --wide-zoom 5` 옵션을 사용한다.
- 의존성: `pip install numpy pillow opencv-python` (로컬 타일 캐시는 `.cache/map-atlas-tiles/`에 재사용됨).

### 생성되는 파일 (`public/terrain/<region>/`)
- `meta.json` — Web Mercator / km 투영 경계 및 고도 메타데이터
- `height.bin` — Float32 고도·수심 그리드
- `albedo.jpg`, `shadow.png`, `coast.png` — 위성 텍스처, 사전 베이크 그림자, 해안/수심 마스크
- `wide_*` — 광역 LOD 지형
- `world_albedo.jpg`, `world_mask.png` — 3D 지구본용 전 세계 텍스처 (`--with-world` 사용 시)

## 2. Remotion 에피소드 연결 규칙
생성된 지형 패키지는 `MapAtlasEpisode`의 `terrainMode`와 `terrainDir`에 연결한다(`public/` 제외 상대 경로):

```ts
export const EPISODE: MapAtlasEpisode = {
  episodeId: "hormuz-blockade",
  title: "호르무즈 해협 봉쇄 시나리오",
  fps: 30,
  width: 1920,
  height: 1080,
  terrainMode: "tiles",
  terrainDir: "terrain/hormuz", // public/terrain/hormuz/meta.json 자동 로드
  themeSkin: "obsidian-gold",   // obsidian-gold | midnight-copper | abyssal-emerald | noir-crimson
  showSubtitles: true,
  scenes: [
    {
      id: "hormuz-main",
      durationSec: 45,
      refLon: 56.25,
      refLat: 26.55,
      landExaggeration: 3.2,
      globeDissolveRangeKm: [2000, 3600],
      camera: [/* t=0 지구본(distKm ~9000) -> 해협 클로즈업(distKm ~250) -> 복귀 */],
      routes: [/* 항로 리본 및 선박 트래픽 */],
      nightLights: [/* 주요 도시/항구 야간 조명 */],
    },
  ],
};
```

- **오프라인 폴백**: 네트워크가 막혀 `map_atlas_prep.py`를 실행할 수 없을 때만 `terrainMode: "procedural"`을 사용한다. 온라인 환경에서는 반드시 실측 DEM/위성 타일을 먼저 생성한다.
- **Voice-First 싱크**: 나레이션 음성을 먼저 생성해 실제 발화 타임스탬프를 확정한 뒤, 카메라 키프레임(`camera[i].t`)과 자막(`subtitles`)을 발화 구간에 맞춘다.

