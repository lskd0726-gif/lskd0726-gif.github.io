# 카드뉴스

날짜별 폴더에 완성된 카드뉴스(2000×2000 PNG)와 그때 쓴 `data.json`(문구·작품 목록)을 보관합니다.

| 날짜 | 주제 | 장수 |
|---|---|---|
| 2026-12-03 | [2027 신작 애니 6선](2026-12-03_2027-신작-애니-6선/) | 표지 + 6장 + 마무리 |

## 틀 규칙
애니 신작 · 추천 만화 · 장르별 추천은 [CLAUDE.md](CLAUDE.md)의 틀을 따릅니다.

## 다시 만들기 (`생성기/render.js`)
1. 작업 폴더에 `render.js`, `data.json`, `img/`(작품 이미지, 파일명 = AniList ID), `font/`(Pretendard: `npm pack pretendard@1.3.9` 후 압축 해제)를 둡니다.
2. `data.json`에서 작품 ID·제목·해시태그 2개·소개 4줄·방영/OTT 한 줄을 바꿉니다.
3. `node render.js` → `out/`에 표지, 작품별 장, 마무리 장 PNG가 생깁니다. 마무리 질문은 `data.json`의 `outro.question`으로 바꿉니다.

작품 이미지는 AniList(`s4.anilist.co`)에서 받습니다. 게시할 때 이미지 출처를 함께 적어 주세요.
