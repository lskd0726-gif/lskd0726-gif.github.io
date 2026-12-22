# 카드뉴스

날짜별 폴더에 완성된 카드뉴스(2000×2000 PNG)와 그때 쓴 `data.json`(문구·작품 목록)을 보관합니다.

| 날짜 | 주제 | 장수 |
|---|---|---|
| 2026-12-03 | [2027 신작 애니 6선](2026-12-03_2027-신작-애니-6선/) | 표지 + 6장 + 마무리 |
| 2026-12-03 | [로맨스 만화 추천 6선](2026-12-03_로맨스-만화-추천-6선/) | 표지 + 6장 + 마무리 (만화) |
| 2026-12-07 | [음지 만화 추천 6선](2026-12-07_음지-만화-추천-6선/) | 표지 + 6장 + 마무리 (만화) |
| 2026-12-09 | [매운맛 일상 만화 추천 6선](2026-12-09_매운맛-일상-만화-추천-6선/) | 표지 + 6장 + 마무리 (만화) |
| 2026-12-11 | [잔혹 왕따 만화 추천 7선](2026-12-11_잔혹-왕따-만화-추천-7선/) | 표지 + 7장 + 마무리 (만화) |
| 2026-12-22 | [잔인한 애니 추천 6선](2026-12-22_잔인한-애니-추천-6선/) | 표지 + 6장 + 마무리 |

만들면서 나눈 대화와 결정 사항은 [대화기록.md](대화기록.md)에 있습니다.

## 틀 규칙
애니 신작 · 추천 만화 · 장르별 추천은 [CLAUDE.md](CLAUDE.md)의 틀을 따릅니다.

## 워크플로우 (Claude Code 하네스)
Claude Code에서 `/cardnews <주제>` 또는 "○○ 카드뉴스 만들어줘"라고 하면 아래 순서로 진행됩니다.

```
주제 → cardnews-researcher → cardnews-copywriter → check_copy.js → fetch.js → render.js → cardnews-checker → 보관·전달
       (작품·방영일·OTT)    (data.json 문구)    (문체 자동 검사) (이미지·폰트) (PNG 생성)  (통과/반려)     (날짜 폴더·커밋)
```

| 파일 | 역할 |
|---|---|
| `.claude/skills/cardnews/SKILL.md` | 전체 순서 (스킬) |
| `.claude/agents/cardnews-researcher.md` | 주제 후보, 작품 선정, 방영일·국내 OTT 확인 |
| `.claude/agents/cardnews-copywriter.md` | 표지 제목, 해시태그 2개, 소개 4줄, 마무리 질문 |
| `.claude/agents/cardnews-checker.md` | 틀·넘침·이미지·사실·OTT·스포일러 검수 |
| `카드뉴스/생성기/fetch.js` | AniList 이미지·정보, Pretendard 폰트 받기 |
| `카드뉴스/생성기/render.js` | data.json → 표지·작품·마무리 PNG + caption.txt |
| `카드뉴스/생성기/check_copy.js` | 문구 자동 검사: 온점, AI 말투, 욕설·혐오 표현, 줄 수·길이, 해시태그 |
| `카드뉴스/문체가이드.md` | 사람이 쓴 것 같은 말투 규칙 (트위터·디시·인스타 참고) |

OpenAI Codex는 저장소 루트의 `AGENTS.md`를 읽고 같은 순서로 진행합니다 (에이전트 역할을 단계로 합침).

굿즈 카드뉴스는 틀을 받은 뒤 추가합니다.

## 직접 실행하기
```bash
cd 카드뉴스/생성기
node check_copy.js ../<날짜_주제>/data.json   # 문체 검사 (오류 0개여야 함)
node fetch.js ../<날짜_주제>/data.json
NODE_PATH=$(npm root -g) node render.js ../<날짜_주제>/data.json ../<날짜_주제>
```
`data.json` 형식은 `생성기/data.example.json`을 참고하세요. 마무리 질문은 `outro.question`으로 바꿉니다.
AniList(`graphql.anilist.co`, `s4.anilist.co`)에 접속할 수 있어야 합니다. 게시할 때 이미지 출처를 함께 적어 주세요.

## 인스타그램 게시
`생성기/instagram.js`가 Instagram Graph API로 캐러셀을 올립니다. 준비물과 순서는 [AGENTS.md](../AGENTS.md) 6단계를 보세요.
