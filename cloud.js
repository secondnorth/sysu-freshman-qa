/* ---------- 专业云图：字号 = 2025 年招生人数，按学科聚成一片一片 ---------- */

// 医科的红和经管法的棕，色弱的人分不清，所以布局里这两片不挨着
const FIELDS = [
  // [名称, 颜色, 学位开头, 额外归进来的专业]
  ['工科', '#1757ac', /^工学/, /^智慧交通/],
  ['理科', '#00704a', /^理学/, /^大气科学/],
  ['医科', '#c02a2b', /^医学/, /^(药学|护理学|医学检验技术|康复治疗学)/],
  ['文史哲艺', '#6a3fc4', /^(文学|历史学|哲学|艺术学)/, null],
  ['经管法', '#9a5b00', /^(经济学|管理学|法学)/, /^金融学/],
  ['农学、体育', '#5d6963', /^(农学|教育学)/, null],
];
const SHORT = { 临床医学BRIGHT_X眼科创新班: '眼科创新班', 基础物理与天文学术新星培养实验班: '物理天文新星班', 地理空间智能与规划实验班: '地理空间智能班' };
const shortName = n => SHORT[n.replace('-', '_')] || n;

// 同名的合成一个词：计算机类、物理学（珠海）→ 计算机、物理学
let words;
function cloudWords() {
  if (words) return words;
  const enroll = {}, map = new Map();
  Object.values(MAJORS).flat().forEach(m => { const n = mainName(m[0]); enroll[n] = (enroll[n] || 0) + m[1]; });
  CURR.p.forEach((p, i) => {
    const n = mainName(p[0]), w = map.get(n) || { n, t: shortName(n), num: enroll[n] || 0, ids: [], deg: '' };
    w.ids.push(i); w.deg ||= p[3]; map.set(n, w);
  });
  words = [...map.values()];
  words.forEach(w => {
    w.ids = sortPlans(w.ids);
    const extra = FIELDS.findIndex(f => f[3] && f[3].test(w.n));
    w.f = extra >= 0 ? extra : FIELDS.findIndex(f => f[2].test(w.deg));
  });
  return words.sort((a, b) => b.num - a.num || a.t.length - b.t.length);
}

const isWide = W => W > 560;
// 量出每个词占多大；太长放不下就缩小字号，还放不下就截断
const pen = document.createElement('canvas').getContext('2d');
function measure(w, W) {
  const family = getComputedStyle(document.body).fontFamily;
  const width = () => { pen.font = `${w.bold ? 600 : 400} ${w.size}px ${family}`; return Math.ceil(pen.measureText(w.t).width) + 8; };
  while ((w.w = width()) > W && w.size > 13) w.size--;
  while (w.w > W) { w.t = w.t.replace(/…$/, '').slice(0, -1) + '…'; w.w = width(); }
  w.h = Math.ceil(w.size * 1.3) + 2;
  return w;
}
// 从 w.cx、w.cy 出发，沿螺旋线往外找第一个不撞的位置。返回总高度
function pack(list, W, stretch) {
  const done = [];
  for (const w of list) {
    // 每步走约 5 像素，远处也不会漏掉空位
    for (let a = 0; ; a += Math.min(.4, 5 / (a * .8 + 1))) {
      const r = a * .8, x = w.cx + r * Math.cos(a) * stretch - w.w / 2, y = w.cy + r * Math.sin(a) - w.h / 2;
      if (x < 0 || x + w.w > W || done.some(d => x < d.x + d.w && d.x < x + w.w && y < d.y + d.h && d.y < y + w.h)) continue;
      w.x = x; w.y = y; done.push(w); break;
    }
  }
  const top = Math.min(...done.map(w => w.y));
  done.forEach(w => { w.y -= top; });
  return Math.max(...done.map(w => w.y + w.h));
}
const wordStyle = w => `left:${w.x.toFixed(1)}px;top:${w.y.toFixed(1)}px;width:${w.w}px;height:${w.h}px;font-size:${w.size}px;font-weight:${w.bold ? 600 : 400};color:${w.color}`;

function layout(W) {
  const list = cloudWords(), max = list[0].num, wide = isWide(W);
  const at = wide ? [[.5, .5], [.2, .36], [.8, .28], [.8, .74], [.24, .82], [.55, .98]] : [[.5, .34], [.5, .6], [.5, .06], [.5, .82], [.5, 1.02], [.5, 1.2]];
  list.forEach(w => {
    w.t = shortName(w.n); w.bold = !!w.num; w.color = FIELDS[w.f][1];
    w.size = w.num ? Math.round(13 + (wide ? 33 : 23) * Math.sqrt(w.num / max)) : 13;
    measure(w, W);
  });
  const H = list.reduce((n, w) => n + w.w * w.h, 0) * 1.12 / W;
  list.forEach(w => { w.cx = at[w.f][0] * W; w.cy = at[w.f][1] * H; });
  return [list, pack(list, W, wide ? 1.5 : 1)];
}

let cloudW = 0, onlyField = -1;
function drawCloud() {
  const box = $('cloud'), W = box.clientWidth;
  if (!W || W === cloudW || !currReady || typeof CURR === 'undefined') return;
  cloudW = W;
  const [list, H] = layout(W);
  box.style.height = H + 'px';
  // 按学科排 DOM 顺序，键盘和读屏时同类挨着
  box.innerHTML = list.map((w, i) => [w, i]).sort((a, b) => a[0].f - b[0].f).map(([w, i]) =>
    `<button type="button" data-w="${i}" data-f="${w.f}" title="${esc(w.n)}${w.num ? `：2025 年普通录取 ${w.num} 人` : ''}" style="${wordStyle(w)}">${esc(w.t)}</button>`).join('');
  box.onclick = e => { const b = e.target.closest('[data-w]'); if (b) pickWord(list[b.dataset.w]); };
  $('fields').innerHTML = FIELDS.map((f, i) => `<button type="button" data-field="${i}" aria-pressed="${i === onlyField}"><i style="background:${f[1]}"></i>${f[0]}</button>`).join('');
  showField();
}
function showField() {
  $('cloud').querySelectorAll('button').forEach(b => b.classList.toggle('dim', onlyField >= 0 && +b.dataset.f !== onlyField));
  $('fields').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', +b.dataset.field === onlyField));
}

function pickWord(w) {
  const where = [...new Set(CAMPUS.filter(c => mainName(c[0]) === w.n).map(c => c[2]))];
  const facts = [w.num && `2025 年普通录取 <b>${w.num} 人</b>`, where.length && `大二起在${where.join('、')}`].filter(Boolean);
  openPlans(w.ids[0], (facts.length ? `<p>${facts.join('，')}</p>` : '') +
    (w.ids.length > 1 ? `<p>还有：${w.ids.slice(1).map(i => planLink(i)).join('、')}</p>` : ''));
}

$('fields').addEventListener('click', e => {
  const b = e.target.closest('[data-field]'); if (!b) return;
  onlyField = onlyField === +b.dataset.field ? -1 : +b.dataset.field; showField();
});

/* ---------- 课程云图：字号 = 学分，颜色 = 课程类型，一个学年一片 ---------- */

const KINDS = [['专业课', '#1757ac'], ['平台课', '#00704a'], ['实践课', '#c02a2b'], ['选修课', '#6a3fc4']];
const YEARS = ['学期不限', '大一', '大二', '大三', '大四', '大五'];

// 同一学年里同名的课合成一个词，点开再列出每一门
function courseWords(list) {
  const map = new Map();
  list.forEach(c => {
    const y = Math.ceil(c.term / 2), key = [y, c.type, c.n].join();
    const w = map.get(key) || { n: c.n, y, type: c.type, credit: 0, all: [] };
    w.credit = Math.max(w.credit, c.credit); w.all.push(c); map.set(key, w);
  });
  return [...map.values()].sort((a, b) => b.credit - a.credit || a.n.length - b.n.length);
}
const courseTip = w => `<b>${esc(w.n)}</b><br>` + [...new Set(w.all.map(c =>
  [KINDS[c.type][0], c.credit + ' 学分', TERMS[c.term], c.type === 3 && c.mod].filter(Boolean).map(esc).join(' · ')))].slice(0, 4).join('<br>');

function drawCourses(box, list) {
  const W = box.clientWidth, wide = isWide(W);
  if (!W) return;
  const words = courseWords(list);
  box.innerHTML = by(words, w => w.y).sort((a, b) => (a[0] || 9) - (b[0] || 9)).map(([y, ws]) => {
    ws.forEach((w, k) => {
      w.t = w.n; w.bold = w.credit >= 3; w.color = KINDS[w.type][1]; w.cy = 0;
      w.cx = W * (wide ? .5 : k % 2 ? .75 : .25); // 手机上左右轮流放，不然会堆成细长一条
      w.size = Math.round(12 + (wide ? 16 : 8) * Math.sqrt(Math.min(w.credit, 6) / 6));
      measure(w, W);
    });
    const H = pack(ws, W, 3);
    return `<p class="cat">${YEARS[y]}</p><div class="cloud" style="height:${H}px">` + ws.map(w =>
      `<button type="button" data-c="${words.indexOf(w)}" style="${wordStyle(w)}">${esc(w.t)}</button>`).join('') + '</div>';
  }).join('');
  box.onclick = e => {
    const b = e.target.closest('[data-c]'), old = box.querySelector('.tip'), same = old && b && old.dataset.of === b.dataset.c;
    old?.remove();
    if (!b || same) return;
    const tip = document.createElement('div');
    tip.className = 'tip'; tip.dataset.of = b.dataset.c; tip.setAttribute('role', 'status');
    tip.innerHTML = courseTip(words[b.dataset.c]);
    b.parentNode.append(tip);
    tip.style.top = b.offsetTop + b.offsetHeight + 4 + 'px';
    tip.style.left = Math.max(0, Math.min(b.offsetLeft + b.offsetWidth / 2 - tip.offsetWidth / 2, W - tip.offsetWidth)) + 'px';
  };
}

// 必修直接画；选修折叠着，展开时才画
let courseW = 0;
function drawPlanClouds(i) {
  const all = coursesOf(CURR.p[i]), must = $('must'), elect = $('elect');
  courseW = $('c-out').clientWidth;
  if (must) drawCourses(must, all.filter(c => c.type < 3));
  if (!elect) return;
  const list = all.filter(c => c.type === 3), fold = elect.closest('details'), btns = [...fold.querySelectorAll('[data-mod]')];
  const draw = () => {
    if (!fold.open) return;
    const on = btns.find(b => b.getAttribute('aria-pressed') === 'true');
    drawCourses(elect, on ? list.filter(c => c.mod === on.dataset.mod) : list);
  };
  fold.ontoggle = draw;
  btns.forEach(b => {
    b.onclick = () => {
      const on = b.getAttribute('aria-pressed') !== 'true';
      btns.forEach(x => x.setAttribute('aria-pressed', x === b && on));
      draw();
    };
  });
  draw();
}

addEventListener('resize', () => {
  drawCloud();
  if ($('c-major').value !== '' && $('c-out').clientWidth && $('c-out').clientWidth !== courseW) drawPlanClouds(+$('c-major').value);
});
