// 인스타그램 게시 도구 (Instagram Graph API, 캐러셀)
//
//   node instagram.js jpg  <결과 폴더>             PNG → 인스타용/*.jpg (1080×1080, 용량 작게)
//   node instagram.js whoami                        토큰으로 연결된 인스타 비즈니스 계정 ID 찾기
//   node instagram.js post <결과 폴더>              게시 미리보기 (아무것도 올리지 않음)
//   node instagram.js post <결과 폴더> --publish    실제로 인스타에 게시
//
// 준비물
//   - 인스타 계정: 비즈니스 또는 크리에이터 계정 + 페이스북 페이지 연결
//   - 액세스 토큰: 권한 instagram_basic, instagram_content_publish, pages_show_list, pages_read_engagement
//       · 클라우드 세션: 네트워크 시크릿(graph.facebook.com)으로 저장하면 프록시가 자동으로 넣어 줌
//       · 내 컴퓨터: 환경변수 IG_ACCESS_TOKEN
//   - 인스타 계정 ID: instagram.json 의 igUserId 또는 환경변수 IG_USER_ID (whoami 로 찾음)
//   - 이미지 주소: 인스타가 이미지를 URL로 가져가므로, 인스타용 JPG를 커밋·push 한 뒤에 게시한다
//     (공개 저장소의 raw.githubusercontent.com 주소를 씀)
const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const ROOT = __dirname;
const HOST = process.env.IG_GRAPH_HOST || 'graph.facebook.com';
const VER = process.env.IG_GRAPH_VERSION || 'v21.0';
const TOKEN = process.env.IG_ACCESS_TOKEN || 'proxy-injected'; // 클라우드에서는 프록시가 진짜 토큰으로 바꿔 넣음
const CONF = path.join(ROOT, 'instagram.json');
const conf = fs.existsSync(CONF) ? JSON.parse(fs.readFileSync(CONF, 'utf8')) : {};
const IG_USER = process.env.IG_USER_ID || conf.igUserId;
const CREDIT = conf.credit || '이미지 출처: 각 작품 공식 표지·키비주얼';

async function graph(method, p, params = {}) {
  const url = new URL(`https://${HOST}/${VER}/${p}`);
  const opt = { method, headers: { Authorization: `Bearer ${TOKEN}` } };
  if (method === 'GET') for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  else { opt.headers['Content-Type'] = 'application/x-www-form-urlencoded'; opt.body = new URLSearchParams(params).toString(); }
  const res = await fetch(url, opt);
  const j = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(`Graph API ${res.status}: ${JSON.stringify(j.error || j)}`);
  return j;
}

const sh = (c) => execSync(c, { cwd: ROOT, encoding: 'utf8' }).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const jpgDir = (dir) => path.join(dir, '인스타용');
const listJpgs = (dir) => fs.existsSync(jpgDir(dir)) ? fs.readdirSync(jpgDir(dir)).filter((n) => /^\d\d_.*\.jpg$/.test(n)).sort() : [];

async function makeJpgs(dir) {
  let chromium;
  try { ({ chromium } = require('playwright')); } catch { throw new Error('playwright가 없습니다. NODE_PATH=$(npm root -g) 로 실행하세요'); }
  const pngs = fs.readdirSync(dir).filter((n) => /^\d\d_.*\.png$/.test(n)).sort();
  if (!pngs.length) throw new Error('PNG가 없습니다: ' + dir);
  fs.mkdirSync(jpgDir(dir), { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1080, height: 1080 } });
  for (const n of pngs) {
    const b64 = fs.readFileSync(path.resolve(dir, n)).toString('base64');
    await page.setContent(`<body style="margin:0"><img src="data:image/png;base64,${b64}" style="width:1080px;height:1080px;display:block">`);
    await page.waitForLoadState('load');
    const out = path.join(jpgDir(dir), n.replace(/\.png$/, '.jpg'));
    await page.screenshot({ path: out, type: 'jpeg', quality: 90 });
    console.log('saved', path.relative(dir, out), Math.round(fs.statSync(out).size / 1024) + 'KB');
  }
  await browser.close();
}

function rawUrl(file) {
  const remote = sh('git remote get-url origin');
  const m = remote.match(/github\.com[/:]([^/]+)\/([^/]+?)(?:\.git)?$/) || remote.match(/\/git\/([^/]+)\/([^/]+?)(?:\.git)?$/);
  if (!m) throw new Error('GitHub 저장소 주소를 알 수 없습니다: ' + remote);
  const branch = sh('git rev-parse --abbrev-ref HEAD');
  const top = sh('git rev-parse --show-toplevel');
  const rel = path.relative(top, path.resolve(file)).split(path.sep).map(encodeURIComponent).join('/');
  return `https://raw.githubusercontent.com/${m[1]}/${m[2]}/${branch.split('/').map(encodeURIComponent).join('/')}/${rel}`;
}

async function post(dir, publish) {
  const jpgs = listJpgs(dir);
  if (!jpgs.length) throw new Error('인스타용 JPG가 없습니다. 먼저: node instagram.js jpg ' + dir);
  if (jpgs.length < 2 || jpgs.length > 10) throw new Error(`캐러셀은 2~10장입니다 (지금 ${jpgs.length}장)`);
  const capFile = path.join(dir, 'caption.txt');
  const caption = (fs.existsSync(capFile) ? fs.readFileSync(capFile, 'utf8').trim() : '') + '\n\n' + CREDIT;
  if (caption.length > 2200) throw new Error('캡션이 2200자를 넘습니다');
  const urls = jpgs.map((n) => rawUrl(path.join(jpgDir(dir), n)));

  console.log(`계정 ID: ${IG_USER || '(없음: whoami 로 찾아서 instagram.json 에 적으세요)'}`);
  console.log(`이미지 ${urls.length}장:`); urls.forEach((u, i) => console.log(`  ${i + 1}. ${decodeURIComponent(u)}`));
  console.log('캡션:\n' + caption.split('\n').map((l) => '  | ' + l).join('\n'));

  // 인스타가 가져갈 수 있는지(커밋·push 됐는지) 확인
  for (const u of urls) {
    const r = await fetch(u, { method: 'HEAD' });
    if (!r.ok) throw new Error(`이미지 주소에 접근할 수 없습니다 (${r.status}). 인스타용 JPG를 커밋하고 push 했는지 확인하세요:\n${decodeURIComponent(u)}`);
  }
  console.log('이미지 주소 확인 완료');
  if (!publish) { console.log('\n미리보기만 했습니다. 실제로 올리려면 --publish 를 붙이세요'); return; }
  if (!IG_USER) throw new Error('인스타 계정 ID가 없습니다');

  const children = [];
  for (const u of urls) {
    const { id } = await graph('POST', `${IG_USER}/media`, { image_url: u, is_carousel_item: 'true' });
    children.push(id); console.log('  이미지 등록', id);
  }
  const { id: carousel } = await graph('POST', `${IG_USER}/media`, { media_type: 'CAROUSEL', children: children.join(','), caption });
  for (let i = 0; i < 30; i++) {
    const { status_code } = await graph('GET', carousel, { fields: 'status_code' });
    if (status_code === 'FINISHED') break;
    if (status_code === 'ERROR' || status_code === 'EXPIRED') throw new Error('인스타 처리 실패: ' + status_code);
    await sleep(3000);
  }
  const { id: mediaId } = await graph('POST', `${IG_USER}/media_publish`, { creation_id: carousel });
  const { permalink } = await graph('GET', mediaId, { fields: 'permalink' });
  console.log('게시 완료', permalink || mediaId);
}

async function whoami() {
  const j = await graph('GET', 'me/accounts', { fields: 'name,instagram_business_account{id,username}' });
  const rows = (j.data || []).filter((p) => p.instagram_business_account);
  if (!rows.length) { console.log('연결된 인스타 비즈니스 계정이 없습니다. 인스타를 비즈니스/크리에이터 계정으로 바꾸고 페이스북 페이지에 연결하세요'); return; }
  for (const p of rows) console.log(`페이지 "${p.name}" → 인스타 @${p.instagram_business_account.username}  igUserId=${p.instagram_business_account.id}`);
}

(async () => {
  const [cmd, dir, flag] = process.argv.slice(2);
  if (cmd === 'jpg' && dir) return makeJpgs(dir);
  if (cmd === 'post' && dir) return post(dir, flag === '--publish');
  if (cmd === 'whoami') return whoami();
  console.log('사용법: node instagram.js jpg <폴더> | whoami | post <폴더> [--publish]');
})().catch((e) => { console.error(e.message); process.exit(1); });
