/* 排名换算：校排 → 市排 → 省排 → 高考分。每一步都返回 [乐观, 保守] 两个排名 */

// 在已知点之间按对数插值；比第一个点还靠前时按同样倍数缩放
function interp(pts, r) {
  if (r <= pts[0][0]) return r * pts[0][1] / pts[0][0];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    if (r <= x1) return y0 * (y1 / y0) ** (Math.log(r / x0) / Math.log(x1 / x0));
  }
  return null; // 超出已知范围，不外推
}

function cityToProv(kl, r) {
  const c = CITY_COEF[kl].find(c => r <= c[0]);
  if (!c) return null;
  const est = [r * c[1], r * c[2]];
  // 对照表只到 6376 名，再往后沿用最后一行的倍数
  if (kl === '物理类') est.push(interp(CITY_TABLE, r) || r * 43357 / 6376);
  return [Math.min(...est), Math.max(...est)];
}

function szmsToProv(r, kl) {
  const est = SZMS[kl].map(c => interp(c, r)).filter(Boolean);
  if (!est.length) return null;
  // 只有一条曲线时没有上下界，留 10% 余量；182 名以后只有一个推算点，余量逐渐放宽到 25%
  const rough = kl === '物理类' && r > 182;
  const w = est.length > 1 ? 0 : rough ? Math.min(0.25, 0.1 + 0.15 * Math.log(r / 182)) : 0.1;
  return { range: [Math.min(...est) * (1 - w), Math.max(...est) * (1 + w)], rough };
}

// 省排 → 2026 年高考分
function provToScore(kl, r) {
  const { top, n } = SEG2026[kl];
  let sum = 0;
  for (let i = 0; i < n.length; i++) { sum += n[i]; if (r <= sum) return top - i; }
  return null;
}

// 输入 {kl, from, n, school, s0, c0}，返回 {city, prov, note} 或 {msg}
function convert(o) {
  const { kl, from, n } = o;
  if (!(n >= 1)) return { msg: '' };
  if (from === 'prov') return { prov: [n, n] };
  if (from === 'city') {
    const prov = cityToProv(kl, n);
    return prov ? { prov } : { msg: '市排太靠后，这套换算不准了，不硬算。' };
  }
  if (o.school === 'sz') {
    const p = szmsToProv(n, kl);
    if (p) return { prov: p.range, note: p.rough ? '年级 180 名以后公开数据很少，这个结果比较粗。' : '' };
    return { msg: kl === '历史类' ? '深中历史类只有年级前 26 名有公开数据。学校选「深圳其他高中」，填你上次联考的校排和市排，就能算。' : '年级 1250 名以后没有公开数据，不硬算。有市排的话，用市排来换。' };
  }
  if (!(o.s0 >= 1 && o.c0 >= 1)) return { msg: '再填上次深圳联考的校排和市排，用来定位你们学校在全市的位置。' };
  if (o.c0 < o.s0) return { msg: '市排不会比校排还靠前，检查一下是不是填反了。' };
  const city = Math.max(n, Math.round(n * o.c0 / o.s0)), prov = cityToProv(kl, city);
  if (!prov) return { msg: `市排大约 ${rank(city)} 名，太靠后了，再往下换算不准，不硬算。` };
  const far = n / o.s0 > 2 || o.s0 / n > 2;
  return { city, prov, note: far ? '这次校排和上次联考差得比较远，结果会偏得多一些。' : '' };
}

const tidy = r => { const u = r >= 10000 ? 500 : r >= 1000 ? 100 : r >= 100 ? 10 : 1; return Math.max(1, Math.round(r / u) * u); };
const span = (a, b, unit) => a === b ? `${a}${unit}` : `${a}～${b}${unit}`;

// 排名区间：两头各算一次，取最外面的边界
function convertRange(o) {
  const a = convert(o);
  if (!(o.n2 > o.n) || a.msg !== undefined) return a;
  const b = convert({ ...o, n: o.n2 });
  if (b.msg !== undefined) return b;
  return { city: a.city && [a.city, b.city], prov: [a.prov[0], b.prov[1]], note: b.note || a.note };
}

function rankHtml(o) {
  const c = convertRange(o);
  if (c.msg !== undefined) return c.msg ? `<p>${c.msg}</p>` : '';
  const exact = o.from === 'prov';
  const [lo, hi] = exact ? c.prov : c.prov.map(tidy);
  const best = provToScore(o.kl, lo), worst = provToScore(o.kl, hi), top = SEG2026[o.kl].top, bottom = top - SEG2026[o.kl].n.length + 1;
  const score = best === null ? `${bottom} 分以下` : worst === null ? `${best} 分以下` : best === top && worst === top ? `${top} 分以上` : span(worst, best, ' 分');
  const row = (k, v) => `<tr><td>${k}</td><td class="n big">${v}</td></tr>`;
  const now = line('广东', 2026, o.kl), gs = groups('广东', o.kl, '普通录取');
  const v = [lo, hi].map(r => verdict((now[6] - r) / now[6], 'rank'));
  const sure = gs.filter(g => g[3] >= hi), maybe = gs.filter(g => g[3] >= lo && g[3] < hi);
  return '<table>' + (o.dept ? row('折算校排', '约 ' + (o.n2 > o.n ? span(rank(o.n), rank(o.n2), '') : rank(o.n))) : '') + (c.city ? row('深圳市排名', '约 ' + [c.city].flat().map(rank).join('～')) : '') +
    (o.from === 'prov' ? '' : row('广东省排名', '约 ' + span(rank(lo), rank(hi), ''))) +
    row('相当于 2026 年高考', score) + '</table>' +
    `<p>上中大：${v[0] === v[1] ? `<b>${v[0]}</b>` : `往好了算，<b>${v[0]}</b>；保守算，<b>${v[1]}</b>`}。2026 年广东${o.kl}最低 ${now[5]} 分，位次 ${rank(now[6])}。</p>` +
    (maybe.length ? `<p class="cat">在边缘，可以冲</p>${maybe.map(g => groupCard(g)).join('')}` : '') +
    (sure.length ? `<p class="cat">够得着的专业组</p>${sure.map(g => groupCard(g)).join('')}` : '') +
    `<p class="note">${c.note || ''}${exact ? '' : '这是估算，不是官方换算。'}一次考试也会有起伏，多看几次排名更稳。</p>`;
}

// “300-500”“300～500”“300到500” → [300, 500]；只有一个数就是 [300, 300]
function readRange(text) {
  const a = (text.match(/\d+/g) || []).map(Number).filter(n => n > 0);
  return a.length ? [Math.min(...a), Math.max(...a)] : [0, 0];
}

function drawRank() {
  const pick = $('r-from').value, dept = pick === 'dept', from = dept ? 'school' : pick, other = $('r-sch').value === 'other';
  $('r-school').hidden = from !== 'school';
  $('r-dept').hidden = !dept;
  document.querySelectorAll('#r-school .other').forEach(e => { e.hidden = !other; });
  let [n, n2] = readRange($('r-n').value), tip = '';
  if (dept && n) {
    const d = +$('r-d').value, g = +$('r-g').value;
    if (!(d >= 1 && g >= 1)) tip = '再填级部人数和年级人数，按百分位折成校排。';
    else if (d > g) tip = '级部人数不会比年级人数多，检查一下是不是填反了。';
    else if (n2 > d) tip = '级部排名不会超过级部人数，检查一下。';
    else [n, n2] = [n, n2].map(x => Math.max(1, Math.round(x / d * g)));
  }
  const h = tip ? `<p>${tip}</p>` : rankHtml({ kl: $('r-kl').value, from, n, n2, dept, school: $('r-sch').value, s0: +$('r-s0').value, c0: +$('r-c0').value });
  $('r-out').innerHTML = h ? `<div class="card">${h}</div>` : '';
}

// 问答框里问“深中校排300”“深圳市排2000”之类
function rankAnswer(q, kl) {
  const m = q.match(/(?:校排|年级排|年级第|市排|全市)\D{0,6}(\d{1,5})/) || q.match(/(\d{1,5})\s*名/);
  const isCity = /市排|全市/.test(q), sz = /深中|深圳中学/.test(q);
  const go = '<p class="note"><a href="#rank">去「排名换算」自己填</a></p>';
  const otherCity = isCity && /广州|东莞|佛山|珠海|惠州|中山市|汕头/.test(q);
  if (!m || otherCity || (!isCity && !sz))
    return `<h3>看排名就对了</h3><p>${otherCity ? '市排换算目前只有深圳的数据，其他城市不能套用。知道省排的话可以直接换成高考分。' : '模考分数没法直接比，排名可以。各校差别大，要用你上次联考的校排和市排来推。'}</p>${go}`;
  const n = +m[1], ks = kl ? [kl === 'sci' ? '物理类' : '历史类'] : ['物理类'];
  return `<h3>${isCity ? '深圳市排' : '深圳中学校排'} ${n} 名 · ${ks[0]}</h3>` + rankHtml({ kl: ks[0], from: isCity ? 'city' : 'school', n, school: 'sz' }) +
    (kl ? '' : '<p class="note">没说科类，先按物理类算。历史类请注明。</p>') + go;
}

/* ---------- 反过来：目标专业 → 省排、分数、市排、校排 ---------- */

// 2026 年专业名 → 2025 年的叫法（只列改过名的）
const OLD_NAME = {
  '网络空间安全': '网络空间安全（含鸿网创新班）', '电子信息类': '电子信息类（含电子信息创新基地班）', '生物医学工程': '生物医学工程（含振声创新班）',
  '临床医学（深圳）': '临床医学（含眼科创新班，深圳）', '工商管理类': '工商管理类（广州）', '旅游管理类（数智化方向）': '旅游管理类',
  '工商管理（管理学、计算机双学士学位项目）': '工商管理（管理学、计算机双学士学位项目，广州）',
};
// 2026 年广东普通批能报的专业，g 是所在专业组，old 是 2025 年该专业的录取数据
const goals = kl => groups('广东', kl, '普通录取').flatMap(g => GROUP2026[g[0]].m.map(m => ({
  name: m[0], g, old: MAJORS['广东|' + kl].find(r => r[0] === (OLD_NAME[m[0]] || m[0])),
})));

// 从第 1 名往后试，[稳, 冲] = 保守算、乐观算还够线的最后一名；full 表示数据到头了仍然够线
function lastRank(toProv, target, max) {
  let safe = 0, reach = 0, end = 0;
  for (let n = 1; n <= max; n++) {
    const p = toProv(n);
    if (!p) break;
    end = n;
    if (p[1] <= target) safe = n;
    if (p[0] <= target) reach = n;
  }
  return { safe, reach, full: safe === end };
}

function goalHtml(kl, name) {
  const { g, old } = goals(kl).find(x => x.name === name);
  const target = old ? Math.min(old[3], g[3]) : g[3]; // 两年里取更难的
  const say = r => r.full ? `前 ${rank(r.safe)} 名都够` : !r.reach ? '算不出来' : r.safe && tidy(r.safe) < tidy(r.reach) ? `稳 ${rank(tidy(r.safe))} 名，冲 ${rank(tidy(r.reach))} 名` : `前 ${rank(tidy(r.reach))} 名`;
  const city = lastRank(n => cityToProv(kl, n), target, 15000);
  const sz = lastRank(n => (szmsToProv(n, kl) || {}).range, target, 1250);
  const row = (k, v) => `<tr><td>${k}</td><td class="n big wrap">${v}</td></tr>`;
  return `<table>${row('广东省排名', `前 ${rank(target)} 名`)}${row('2026 年高考分', provToScore(kl, target) + ' 分')}${row('深圳市排名', say(city))}${row('深圳中学校排', say(sz))}</table>` +
    `<p>${old ? `2025 年这个专业最低 ${old[2]} 分，${rank(old[3])} 名。` : ''}2026 年在 ${g[0]} 组，投档线 ${g[2]} 分，${rank(g[3])} 名。${old ? '按更难的那年算。' : ''}</p>` +
    `<p class="note">${old ? '' : '2025 年没有单独的分数，只能按专业组投档线算，实际多半要更高。'}${sz.full && kl === '历史类' ? '深中历史类只有年级前 26 名有公开数据，再往后不清楚。' : ''}“稳”是保守算也够，“冲”是乐观算才够。市排、校排是估算，留点余量。</p>`;
}

function drawGoal() {
  const kl = $('g-kl').value;
  fill($('g-major'), goals(kl).map(x => x.name));
  $('g-out').innerHTML = `<div class="card">${goalHtml(kl, $('g-major').value)}</div>`;
}

// 问答框里问“想上计算机要校排多少”
function goalAnswer(x) {
  const out = ['物理类', '历史类'].filter(k => !x.kl || isSci(k) === (x.kl === 'sci'))
    .flatMap(k => goals(k).filter(m => x.major.test(m.name)).map(m => `<p class="cat">${k}</p><p><b>${m.name}</b></p>` + goalHtml(k, m.name)));
  return out.length ? `<h3>要排多少名</h3>${out.join('')}<p class="note"><a href="#rank">去「排名换算」看别的专业</a></p>` : '<h3>这个专业 2026 年没在广东普通批招生</h3><p><a href="#rank">去「排名换算」看能报的专业</a></p>';
}
