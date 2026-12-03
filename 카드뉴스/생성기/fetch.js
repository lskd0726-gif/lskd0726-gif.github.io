// 카드뉴스 자료 준비: data.json에 적힌 AniList ID의 이미지와 Pretendard 폰트를 받아 둔다.
// 사용법: node fetch.js <data.json>
//   - img/<id>.<ext>     포스터(coverImage)
//   - img/<id>_b.<ext>   배너(bannerImage, 있을 때만)
//   - font/              Pretendard (없을 때만 npm pack)
//   - meta.json          AniList 원본 정보(방영일·스튜디오 등, 검수용)
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = __dirname;
const dataPath = path.resolve(process.argv[2] || path.join(ROOT, 'data.json'));
const data = JSON.parse(fs.readFileSync(dataPath, 'utf8'));
const IMG = path.join(ROOT, 'img');
fs.mkdirSync(IMG, { recursive: true });

// 필요한 이미지 키: 표지 그리드, 작품 id / img / bg ("123_b"는 123의 배너)
const keys = new Set(data.cover.grid);
for (const it of data.items) [it.id, it.img, it.bg].filter(Boolean).forEach((k) => keys.add(k));
const ids = [...new Set([...keys].map((k) => Number(k.replace(/_b$/, ''))))];

const have = (k) => fs.readdirSync(IMG).some((n) => n.replace(/\.\w+$/, '') === k);

(async () => {
  // data.type: "ANIME"(기본) 또는 "MANGA"(만화 추천)
  const type = (data.type || 'ANIME').toUpperCase();
  const query = `query($ids:[Int],$type:MediaType){Page(perPage:50){media(id_in:$ids,type:$type){
    id title{romaji native} startDate{year month day} season seasonYear episodes volumes chapters format status
    studios(isMain:true){nodes{name}} coverImage{extraLarge} bannerImage}}}`;
  const res = await fetch('https://graphql.anilist.co', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ query, variables: { ids, type } }),
  });
  if (!res.ok) throw new Error('AniList 응답 오류 ' + res.status);
  const media = (await res.json()).data.Page.media;
  const byId = Object.fromEntries(media.map((m) => [String(m.id), m]));
  fs.writeFileSync(path.join(ROOT, 'meta.json'), JSON.stringify(byId, null, 2));

  for (const k of keys) {
    if (have(k)) continue;
    const isBanner = k.endsWith('_b');
    const m = byId[k.replace(/_b$/, '')];
    if (!m) { console.warn('AniList에 없음:', k); continue; }
    const url = isBanner ? m.bannerImage : m.coverImage.extraLarge;
    if (!url) { console.warn('이미지 없음:', k, isBanner ? '(배너 없음 → bg 지우고 포스터로 대체하세요)' : ''); continue; }
    const buf = Buffer.from(await (await fetch(url)).arrayBuffer());
    fs.writeFileSync(path.join(IMG, k + path.extname(new URL(url).pathname)), buf);
    console.log('이미지 받음', k);
  }

  const fontDir = path.join(ROOT, 'font/package/dist/public/static');
  if (!fs.existsSync(fontDir)) {
    fs.mkdirSync(path.join(ROOT, 'font'), { recursive: true });
    execSync('npm pack pretendard@1.3.9 --silent && tar xzf pretendard-1.3.9.tgz', { cwd: path.join(ROOT, 'font'), stdio: 'inherit' });
    console.log('폰트 준비 완료');
  }

  for (const m of media) {
    const d = m.startDate;
    console.log(`${m.id}\t${m.title.romaji}\t${d.year || '?'}-${d.month || '?'}-${d.day || '?'}\t${m.status}${m.volumes ? ' ' + m.volumes + '권' : ''}\t${m.studios.nodes.map((s) => s.name).join(', ')}`);
  }
})().catch((e) => { console.error(e.message); process.exit(1); });
