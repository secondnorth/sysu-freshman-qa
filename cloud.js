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

// 从各学科的中心出发，沿螺旋线往外找第一个不撞的位置
function layout(W) {
  const list = cloudWords(), max = list[0].num, wide = W > 560;
  const ctx = document.createElement('canvas').getContext('2d'), family = getComputedStyle(document.body).fontFamily;
  const at = wide ? [[.5, .5], [.2, .36], [.8, .28], [.8, .74], [.24, .82], [.55, .98]] : [[.5, .34], [.5, .6], [.5, .06], [.5, .82], [.5, 1.02], [.5, 1.2]];
  let area = 0;
  for (const w of list) {
    w.size = w.num ? Math.round(13 + (wide ? 33 : 23) * Math.sqrt(w.num / max)) : 13;
    ctx.font = `${w.num ? 600 : 400} ${w.size}px ${family}`;
    w.w = Math.ceil(ctx.measureText(w.t).width) + 8; w.h = Math.ceil(w.size * 1.3) + 2;
    area += w.w * w.h;
  }
  const H = area * 1.12 / W, done = [];
  for (const w of list) {
    const cx = at[w.f][0] * W, cy = at[w.f][1] * H;
    // 每步走约 5 像素，远处也不会漏掉空位
    for (let a = 0; ; a += Math.min(.4, 5 / (a * .8 + 1))) {
      const r = a * .8, x = cx + r * Math.cos(a) * (wide ? 1.5 : 1) - w.w / 2, y = cy + r * Math.sin(a) - w.h / 2;
      if (r > 3000) break;
      if (x < 0 || x + w.w > W || done.some(d => x < d.x + d.w && d.x < x + w.w && y < d.y + d.h && d.y < y + w.h)) continue;
      w.x = x; w.y = y; done.push(w); break;
    }
  }
  const top = Math.min(...done.map(w => w.y));
  done.forEach(w => { w.y -= top; });
  return [done, Math.max(...done.map(w => w.y + w.h))];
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
    `<button type="button" data-w="${i}" data-f="${w.f}" title="${esc(w.n)}${w.num ? `：2025 年普通录取 ${w.num} 人` : ''}" style="left:${w.x.toFixed(1)}px;top:${w.y.toFixed(1)}px;width:${w.w}px;height:${w.h}px;font-size:${w.size}px;font-weight:${w.num ? 600 : 400};color:${FIELDS[w.f][1]}">${esc(w.t)}</button>`).join('');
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
addEventListener('resize', drawCloud);
