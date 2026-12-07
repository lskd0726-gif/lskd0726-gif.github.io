// 카드뉴스 자동 생성기: data.json + img/ → out/*.png (2000x2000)
// 사용법: node render.js <data.json> [출력 폴더]   (먼저 node fetch.js <data.json>)
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const ROOT = __dirname;
const data = JSON.parse(fs.readFileSync(path.resolve(process.argv[2] || path.join(ROOT, 'data.json')), 'utf8'));
data.handle = data.handle || '@ swan.377167'; // 계정명 기본값
const OUT = path.resolve(process.argv[3] || path.join(ROOT, 'out'));
fs.mkdirSync(OUT, { recursive: true });

const FONT = path.join(ROOT, 'font/package/dist/public/static');
const imgFile = (id) => {
  const f = fs.readdirSync(path.join(ROOT, 'img')).find((n) => n.replace(/\.\w+$/, '') === id);
  if (!f) throw new Error('이미지 없음: ' + id);
  return 'file://' + path.join(ROOT, 'img', f);
};
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
const br = (s) => esc(s).split('\n').join('<br>');

const base = `
@font-face{font-family:P;font-weight:400;src:url(file://${FONT}/Pretendard-Regular.otf)}
@font-face{font-family:P;font-weight:500;src:url(file://${FONT}/Pretendard-Medium.otf)}
@font-face{font-family:P;font-weight:700;src:url(file://${FONT}/Pretendard-Bold.otf)}
*{margin:0;padding:0;box-sizing:border-box}
html,body{width:2000px;height:2000px;background:#070707;font-family:P,sans-serif;overflow:hidden}
.stage{position:relative;width:2000px;height:2000px;overflow:hidden;background:#070707}
.handle{position:absolute;color:rgba(255,255,255,.55);font-size:46px;letter-spacing:.5px}
.tag{position:absolute;background:#fff;color:#111;border:2px solid #222;font-weight:500;font-size:58px;padding:16px 26px;line-height:1.15;white-space:nowrap;letter-spacing:-1px;z-index:3}
`;

function coverHTML(c) {
  const cells = c.grid.map((id, i) => {
    const x = (i % 2) * 1000, y = Math.floor(i / 2) * 835;
    return `<div style="position:absolute;left:${x}px;top:${y}px;width:1000px;height:${i < 2 ? 835 : 1165}px;
      background:url(${imgFile(id)}) center 20%/cover;border:2px solid #111"></div>`;
  }).join('');
  return `<style>${base}
  .dim{position:absolute;inset:0;background:rgba(10,10,10,.42)}
  .grad{position:absolute;left:0;right:0;bottom:0;height:1100px;background:linear-gradient(to bottom,rgba(7,7,7,0),rgba(7,7,7,.55) 35%,rgba(7,7,7,.92) 75%,#070707)}
  .label{position:absolute;left:157px;top:163px;background:#fff;color:#111;border:2px solid #222;font-size:84px;padding:22px 34px;letter-spacing:-2px}
  .title{position:absolute;left:157px;top:1130px;color:#fff;font-weight:700;font-size:150px;line-height:1.12;letter-spacing:-5px}
  .sub{position:absolute;left:160px;top:1560px;color:rgba(255,255,255,.72);font-size:80px;letter-spacing:-2px}
  </style><div class="stage">${cells}<div class="dim"></div><div class="grad"></div>
  <div class="label">${esc(c.label)}</div>
  <div class="title">${br(c.title)}</div>
  <div class="sub">${esc(c.subtitle)}</div>
  <div class="handle" style="left:160px;top:1745px;color:#fff;font-size:54px">${esc(data.handle)}</div></div>`;
}

function itemHTML(it) {
  const bg = imgFile(it.bg || it.img || it.id);
  return `<style>${base}
  .bg{position:absolute;left:-40px;right:-40px;top:-40px;height:1000px;-webkit-mask-image:linear-gradient(to bottom,#000 55%,transparent 95%);background:url(${bg}) center 25%/cover;filter:grayscale(1) blur(3px) brightness(.45) contrast(1.1)}
  .bgfade{display:none}
  .poster{position:absolute;left:50%;top:157px;transform:translateX(-50%);height:1000px;border:3px solid #fff;box-shadow:0 30px 80px rgba(0,0,0,.6);z-index:2;background:#fff}
  .poster img{display:block;height:100%}
  .title{position:absolute;left:0;right:0;top:1320px;text-align:center;color:#fff;font-weight:700;font-size:80px;letter-spacing:-2px}
  .desc{position:absolute;left:120px;right:120px;top:1445px;text-align:center;color:rgba(255,255,255,.6);font-size:46px;line-height:1.58;letter-spacing:-1.2px}
  .meta{position:absolute;left:0;right:0;top:1810px;text-align:center;color:rgba(255,255,255,.42);font-size:36px;letter-spacing:-.5px}
  </style><div class="stage"><div class="bg"></div><div class="bgfade"></div>
  <div class="handle" style="right:222px;top:162px">${esc(data.handle)}</div>
  <div class="poster" id="poster"><img src="${imgFile(it.img || it.id)}"></div>
  <div class="tag" id="t1">${esc(it.tags[0])}</div>
  <div class="tag" id="t2">${esc(it.tags[1])}</div>
  <div class="title">${esc(it.title)}</div>
  <div class="desc">${br(it.desc)}</div>
  <div class="meta">${esc(it.meta || '')}</div></div>
  <script>
  // 해시태그 위치: 템플릿처럼 왼쪽 위 / 오른쪽 아래로 포스터 모서리에 걸치게
  document.fonts.ready.then(()=>{const p=document.getElementById('poster').getBoundingClientRect();
    const a=document.getElementById('t1'),b=document.getElementById('t2');
    a.style.left=(p.left-a.offsetWidth+90)+'px';a.style.top='345px';
    b.style.left=(p.right-90)+'px';b.style.top='818px';document.body.dataset.ready=1;});
  </script>`;
}

// 마무리 장: Animarble 로고 + "많은 좋아요와 팔로워 부탁드립니다!" 배경 위에 질문 2줄
function outroHTML(o) {
  const lines = (o && o.question) || '여러분의 기대되는 신작 애니는 무엇인가요?\n많은 댓글로 알려주세요';
  return `<style>${base}
  .q{position:absolute;left:0;right:0;top:1246px;text-align:center;color:rgb(134,140,145);font-size:77px;line-height:102px;letter-spacing:-.5px}
  </style><div class="stage" style="background:url(file://${path.join(ROOT, 'assets/outro_base.png')}) 0 0/2000px 2000px">
  <div class="q">${br(lines)}</div></div>`;
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 2000, height: 2000 } });
  const shots = [['00_cover', coverHTML(data.cover)], ...data.items.map((it, i) => [String(i + 1).padStart(2, '0') + '_' + it.id, itemHTML(it)])];
  shots.push([String(data.items.length + 1).padStart(2, '0') + '_outro', outroHTML(data.outro)]);
  for (const [name, html] of shots) {
    const tmp = path.join(OUT, '.tmp.html');
    fs.writeFileSync(tmp, '<!doctype html><meta charset="utf-8">' + html);
    await page.goto('file://' + tmp);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(150);
    await page.screenshot({ path: path.join(OUT, name + '.png') });
    console.log('saved', name);
  }
  fs.unlinkSync(path.join(OUT, '.tmp.html'));
  if (data.caption) { fs.writeFileSync(path.join(OUT, 'caption.txt'), data.caption + '\n'); console.log('saved caption.txt'); }
  await browser.close();
})();
