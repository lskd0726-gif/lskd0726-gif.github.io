// 카드뉴스 문구 자동 검사 (문체가이드.md 기준)
// 사용법: node check_copy.js <data.json>   → 오류가 있으면 종료 코드 1
const fs = require('fs');
const path = require('path');

const file = path.resolve(process.argv[2] || 'data.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));

// AI 티 나는 표현: [찾을 패턴, 바꿀 방향]
const AI = [
  [/여정/, '"~하러 감", "~하는 얘기"'],
  [/펼쳐[진지져]/, '"나옴", "시작함"'],
  [/선사/, '"줌"'],
  [/선보[인이]/, '"나옴"'],
  [/한층/, '"더 꼬임", "판이 커짐"'],
  [/더욱/, '빼거나 "더"'],
  [/마침내/, '"드디어"'],
  [/단순한 .{1,12}(가|이) 아니/, '바로 핵심을 말하기'],
  [/(을|를) 넘어(서)? /, '바로 핵심을 말하기'],
  [/그려[낸내]/, '"보여줌"'],
  [/담아[낸내]/, '"나옴"'],
  [/매력적/, '구체적인 장면·포인트로'],
  [/흥미진진/, '구체적으로'],
  [/다채로/, '구체적으로'],
  [/탄탄한/, '구체적으로'],
  [/섬세한/, '구체적으로'],
  [/놓칠 수 없/, '"이건 봐야 됨"'],
  [/주목할 만/, '"다들 기다리던"'],
  [/기대를 모[으은]/, '"다들 기다리던"'],
  [/를 통해|을 통해/, '조사 하나로 짧게'],
  [/에 있어(서)?/, '빼기'],
  [/에도 불구하고/, '"~인데"'],
  [/몰입감/, '"정신 차리면 다음 화 틀어놓고 있음"'],
  [/압도적/, '구체적으로'],
  [/^(무엇보다|결론적으로|특히|한편|또한)/, '문장 앞 접속어 빼기'],
  [/시사하는 바/, '빼기'],
  [/진정한 의미/, '빼기'],
  [/이야기가 시작된다/, '"얘기"로 말하듯'],
  [/새로운 국면/, '"판이 바뀜"'],
  [/본격적으로/, '빼거나 "제대로"'],
  [/한계를 넘어/, '구체적인 행동으로'],
  [/—/, '줄표(—) 대신 줄바꿈'],
];
// 혐오·욕설 (디시 말투 참고 시 섞이기 쉬운 것들. 발견되면 무조건 오류)
const BANNED = [/[가-힣]노$/, /운지/, /씹/, /좆/, /존나/, /시발|씨발/, /병신/, /틀딱/, /한남|한녀/, /김치녀/];

const errors = [];
const warns = [];
const where = (k) => k;

function checkText(label, text, { maxBang = 1 } = {}) {
  if (!text) return;
  const lines = text.split('\n');
  lines.forEach((ln, i) => {
    const tag = `${label}${lines.length > 1 ? ` ${i + 1}줄` : ''}`;
    if (/[^0-9]\.(\s|$)|\.$/.test(ln.replace(/\d\.\d/g, ''))) errors.push(`${tag}: 온점(.) 있음 → "${ln}"`);
    for (const [re, fix] of AI) if (re.test(ln.trim())) errors.push(`${tag}: AI 말투 "${ln.trim().match(re)[0]}" → ${fix}`);
    for (const re of BANNED) if (re.test(ln.trim())) errors.push(`${tag}: 욕설·혐오 표현 금지 → "${ln}"`);
    if (/!!|\?!|!\?/.test(ln)) errors.push(`${tag}: "!!", "?!" 금지`);
    if (/\p{Extended_Pictographic}/u.test(ln)) errors.push(`${tag}: 카드 안 이모지 금지`);
  });
  const bangs = (text.match(/!/g) || []).length;
  if (bangs > maxBang) errors.push(`${label}: 느낌표 ${bangs}개 (최대 ${maxBang})`);
  const ell = (text.match(/…|\.\.\./g) || []).length;
  if (ell > 1) errors.push(`${label}: 말줄임표 ${ell}개 (최대 1)`);
}

const c = data.cover || {};
checkText('표지 제목', c.title);
checkText('표지 부제', c.subtitle);
if ((c.title || '').split('\n').length !== 2) warns.push('표지 제목은 2줄 권장');

(data.items || []).forEach((it, n) => {
  const name = `[${n + 1}] ${it.title}`;
  const desc = it.desc || '';
  const lines = desc.split('\n');
  if (lines.length !== 4) errors.push(`${name} 소개: ${lines.length}줄 (정확히 4줄)`);
  lines.forEach((ln, i) => {
    const len = [...ln].length;
    if (len > 34) errors.push(`${name} 소개 ${i + 1}줄: ${len}자 (최대 34자, 넘치면 잘림)`);
    if (len < 8) warns.push(`${name} 소개 ${i + 1}줄: ${len}자 (너무 짧음)`);
  });
  // 4줄이 모두 같은 어미로 끝나면 AI 리듬
  const ends = lines.map((l) => l.trim().slice(-1));
  if (lines.length === 4 && new Set(ends).size === 1) errors.push(`${name} 소개: 4줄이 모두 "${ends[0]}"로 끝남 → 어미를 섞기`);
  const daEnds = lines.filter((l) => /(한다|된다|이다|있다|없다|진다|난다)$/.test(l.trim())).length;
  if (daEnds >= 2) errors.push(`${name} 소개: "~다" 서술형 어미 ${daEnds}줄 → 최대 1줄, 나머지는 말하듯 (~함, ~임, ~는 중, 명사로 끝내기)`);
  checkText(`${name} 소개`, desc);
  (it.tags || []).forEach((t) => {
    if (!/^#[^\s#]{2,8}$/.test(t)) errors.push(`${name} 해시태그 "${t}": #포함 띄어쓰기 없이 2~8자`);
    checkText(`${name} 해시태그`, t, { maxBang: 0 });
  });
  if ((it.tags || []).length !== 2) errors.push(`${name}: 해시태그는 2개`);
});

if (data.outro) checkText('마무리 질문', data.outro.question);

if (data.caption) {
  const cap = data.caption;
  const body = cap.replace(/#[^\s#]+/g, '').trim();
  const tags = cap.match(/#[^\s#]+/g) || [];
  if ([...body].length > 450) warns.push(`캡션 본문 ${[...body].length}자 (300자 안팎 권장)`);
  if (tags.length < 5 || tags.length > 8) errors.push(`캡션 해시태그 ${tags.length}개 (5~8개)`);
  for (const [re, fix] of AI) if (re.test(body)) errors.push(`캡션: AI 말투 "${body.match(re)[0]}" → ${fix}`);
  for (const re of BANNED) if (re.test(body)) errors.push('캡션: 욕설·혐오 표현 금지');
  if (/[가-힣]\.(\s|$)/.test(body)) errors.push('캡션: 온점(.) 있음 (줄바꿈으로 끊기)');
} else warns.push('caption 없음 (인스타 캡션을 함께 쓰는 것을 권장)');

warns.forEach((w) => console.log('⚠ ' + w));
errors.forEach((e) => console.log('✖ ' + e));
console.log(errors.length ? `\n문체 검사 실패: 오류 ${errors.length}개` : `\n문체 검사 통과 (경고 ${warns.length}개)`);
process.exit(errors.length ? 1 : 0);
