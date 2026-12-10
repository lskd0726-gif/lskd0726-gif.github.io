---
name: cardnews
description: 애니마블 인스타 카드뉴스를 만든다 (애니 신작, 추천 만화, 장르별 추천, 애니 정보). "카드뉴스 만들어줘", "/cardnews 겨울 신작", "로맨스 애니 추천 카드뉴스" 같은 요청에 쓴다. 굿즈 카드뉴스는 아직 틀이 없으므로 쓰지 않는다.
---

# 카드뉴스 워크플로우

틀 규칙은 `카드뉴스/CLAUDE.md`, 말투 규칙은 `카드뉴스/문체가이드.md`가 기준이다. 시작 전에 둘 다 읽는다.
작업 폴더 이름: `카드뉴스/<오늘 날짜 YYYY-MM-DD>_<주제-하이픈>/`

## 0. 주제 정하기
- 사용자가 주제를 주면 그대로 쓴다. 장수(기본 6편)와 종류(신작 / 추천 만화 / 장르별 / 정보)를 확인한다.
- 주제가 없으면 `cardnews-researcher` 에이전트에게 "이번 주 주제 후보 3개"를 받아 사용자에게 고른다.
- 굿즈 주제면 멈추고 "굿즈 틀을 아직 받지 않았다"고 말한다.

## 1. 작품 고르기 · 자료 모으기 → `cardnews-researcher`
요청 내용: 주제, 편수, 오늘 날짜.
돌려받을 것: 작품별 AniList ID, 한국어 제목, 방영일(확정/월만/미정), 국내 OTT, 근거 링크.
- 국내 OTT는 저장소 루트 `og-data.json`(애니마블 데이터, 키 = AniList ID)의 "…에서 시청" 부분을 쓴다. 신작에 정보가 없으면 이전 시즌 OTT를 "1·2기 ○○"로 적거나 "국내 OTT 미정".

- 만화 추천이면 `data.json`에 `"type": "MANGA"`, meta는 "정발 완결 28권 · 리디 · 네이버 시리즈" (data/mangaPlatforms.json, data/mangaReleases.json 기준)

## 2. 문구 쓰기 → `cardnews-copywriter`
1의 결과를 넘기고 `data.json` 초안을 받는다. 형식은 `카드뉴스/생성기/data.example.json`과 같다.
- cover: label, title(2줄), subtitle, grid(이미지 키 4개)
- items[]: id, title, tags(2개), desc(4줄), meta, 필요하면 img / bg
- outro.question: 주제에 맞는 질문 2줄
- caption: 인스타 캡션
- 받은 뒤 `node 카드뉴스/생성기/check_copy.js <data.json>`을 돌린다. 오류가 있으면 출력을 그대로 카피라이터에게 돌려보내 고치게 한다 (오류 0개까지).

## 3. 자료 받기 · 이미지 만들기
```bash
cd 카드뉴스/생성기
node fetch.js ../<작업 폴더>/data.json        # 이미지·폰트·meta.json
NODE_PATH=$(npm root -g) node render.js ../<작업 폴더>/data.json ../<작업 폴더>
```
- fetch.js가 출력한 방영일이 data.json의 meta와 다르면 고친다.
- AniList(graphql.anilist.co, s4.anilist.co)가 막히면 환경의 네트워크 허용 목록을 확인한다.

## 4. 검수 → `cardnews-checker`
작업 폴더 경로를 넘긴다. 반려 항목이 있으면 2~3을 다시 하고, 통과할 때까지 반복한다 (최대 2회).
직접 표지와 작품 장 1장 이상을 열어 눈으로 확인한다.

## 5. 보관 · 전달
- 출력 파일명을 `00_표지.png`, `01_<제목>.png` … `NN_마무리.png`로 바꾼다.
- `카드뉴스/README.md` 표에 한 줄 추가한다.
- 커밋하고 개발 브랜치에 push한다.
- 사용자에게 PNG 전체와 caption.txt를 보내고, 확인이 필요한 항목(미확정 방영일 등)을 짧게 알린다.

## 6. 인스타 게시 (사용자가 요청할 때만)
`AGENTS.md` 6단계대로 `instagram.js jpg` → 커밋·push → `post`(미리보기) → 사용자 확인 → `post --publish`.
