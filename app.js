const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const PROVS = [...new Set(LINES.map(l => l[0]))].sort((a, b) =>
  (b === '广东') - (a === '广东') || a.localeCompare(b, 'zh-CN'));
const ODD = { 上海: '上海满分 660', 海南: '海南用标准分，满分 900' };
const srcHtml = s => '<p class="src">来源：' + s.split(' ').map(k =>
  `<a href="${SRC[k][1]}" target="_blank" rel="noopener">${SRC[k][0]}</a>`).join('、') + '</p>';
const rank = r => r ? r.toLocaleString('en-US') : '未公布';
const klName = k => k === '综合改革' ? '不分文理' : k;
const isSci = k => /物理|理工/.test(k);

const groups = (p, k, t) => p === '广东' ? (GD2026[k] || []).filter(g => g[1] === t) : [];
// 2026 年只有广东的投档线（第三方），取该类型里最低的一组，格式和 LINES 一致
for (const k in GD2026) for (const t of ['普通录取', '高校专项']) {
  const low = groups('广东', k, t).sort((a, b) => b[3] - a[3])[0];
  if (low) LINES.push(['广东', 2026, k, t, null, low[2], low[3], null]);
}
const line = (p, y, k, t = '普通录取') => LINES.find(l => l[0] === p && l[1] === y && l[2] === k && l[3] === t);
const kinds = (p, y = 2025) => [...new Set(LINES.filter(l => l[0] === p && l[1] === y).map(l => l[2]))].sort((a, b) => isSci(b) - isSci(a));

/* ---------- 听懂问题 ---------- */

// 口语叫法 → 官方专业名（只匹配括号前的主名）
const ALIAS = [
  [/计算机/, /^计算机/], [/软件/, /^软件/], [/人工智能|\bAI\b/i, /^人工智能/], [/网安|网络安全|网络空间/, /^网络空间/],
  [/八年制/, /^临床医学（八年制/], [/临床|学医|当医生/, /^临床医学/], [/口腔|牙医/, /^口腔/], [/护理/, /^护理/],
  [/法学|法律/, /^法学/], [/中文|汉语言/, /^汉语言/], [/历史学|历史系/, /^历史学/], [/哲学/, /^哲学/],
  [/数学/, /^数学/], [/物理学|物理系/, /^物理学/], [/化学/, /^化学/], [/生医工|生物医学工程/, /^生物医学/],
  [/电子信息|电信/, /^电子信息/], [/微电子|芯片|集成电路/, /^微电子/], [/金融/, /^(金融|经济学类)/], [/经济/, /^经济学/],
  [/工商管理|会计/, /^工商管理/], [/新闻|传播/, /^新闻/], [/心理/, /^心理/], [/药学/, /^药学/], [/预防|公卫|公共卫生/, /^预防/],
  [/航空|航天/, /^航空航天/], [/机械/, /^机械/], [/土木/, /^土木/], [/材料/, /^材料/], [/生物科学|生科/, /^生物科学/],
  [/外语|英语/, /^(外国语言|英语)/], [/旅游|酒店/, /^旅游/], [/大气|气象/, /^大气/], [/环境/, /^环境/], [/地理/, /^地理/], [/海洋/, /^海洋/],
];
const majorNames = [...new Set([...CAMPUS.map(c => c[0]), ...Object.values(MAJORS).flat().map(m => m[0])])]
  .map(n => n.replace(/（.*$/, '').replace(/类$/, '')).filter(n => n.length > 2).sort((a, b) => b.length - a.length);

function findMajor(q) {
  const full = majorNames.find(n => q.includes(n));
  const alias = ALIAS.find(([re]) => re.test(q));
  if (alias) return alias[1];
  return full ? { test: n => n.startsWith(full) } : null;
}

function parse(q) {
  const p = PROVS.find(x => q.includes(x)) || null;
  const rest = q.replace(/物理学|历史学|物理系|历史系/g, '');
  const kl = /物理|理科|理工/.test(rest) ? 'sci' : /历史|文科|文史/.test(rest) ? 'art' : null;
  const t = /高校专项/.test(q) ? '高校专项' : /国家专项/.test(q) ? '国家专项' : '普通录取';
  const bare = q.replace(/20\d\d\s*年?/g, '').replace(/[,，](?=\d{3})/g, '');
  const rk = bare.match(/(?:位次|排名|排位|排|全省)\D{0,4}(\d{2,6})|(\d{2,6})\s*(?:名|位)/);
  const sc = !rk && bare.match(/(?:^|\D)([3-8]\d\d)(?!\d)/);
  return { p, kl, t, major: findMajor(q), rank: rk ? +(rk[1] || rk[2]) : null, score: sc ? +sc[1] : null };
}

/* ---------- 专业组（广东 2026） ---------- */

const tidyName = n => n.replace(/双学士学位项目/, '双学位').replace(/，(广州|珠海|深圳)）/, '）').replace(/（(广州|珠海|深圳)）/, '');
const groupMajors = id => [...new Set(GROUP2026[id].m.map(m => tidyName(m[0])))].join('、');
// g 是 GD2026 里的一行；hit 用来突出问到的专业
const groupCard = (g, hit) => {
  const { x, m } = GROUP2026[g[0]];
  return `<div class="group"><p><b>${g[0]} 组</b><span>${g[2]} 分 · ${rank(g[3])} 名</span></p>` +
    `<p>${hit ? m.filter(r => hit.test(r[0])).map(r => `<b>${tidyName(r[0])}</b>（${r[1]}，招 ${r[2]} 人）`).join('、') + '<br>同组还有：' + ([...new Set(m.filter(r => !hit.test(r[0])).map(r => tidyName(r[0])))].join('、') || '没有别的专业') : groupMajors(g[0])}</p>` +
    `<details><summary>选科${x} · 招 ${m.reduce((n, r) => n + r[2], 0)} 人</summary><table>` +
    m.map(r => `<tr><td>${r[0]}${r[3] ? `<br><span class="soft">含${r[3]}</span>` : ''}</td><td>${r[1]}</td><td class="n">${r[2]} 人</td></tr>`).join('') + '</table></details></div>';
};

function groupAnswer(q, x) {
  if (x.p && x.p !== '广东') return `<h3>${x.p}的专业组还没收录</h3><p>目前只整理了广东的。${x.p}各专业的分数和位次可以直接看。</p><p><a href="#score" data-prov="${x.p}">看${x.p}分数表</a></p>`;
  const all = Object.keys(GD2026).filter(k => !x.kl || isSci(k) === (x.kl === 'sci')).flatMap(k => GD2026[k].map(g => [k, g]));
  const ids = q.match(/2[01]\d(?=\s*(?:专业)?组)/g);
  const list = ids ? all.filter(([, g]) => ids.includes(g[0])) : x.major ? all.filter(([, g]) => GROUP2026[g[0]].m.some(m => x.major.test(m[0]))) : all.filter(([, g]) => g[1] === x.t);
  if (!list.length) return `<h3>2026 年广东没有这个组</h3><p>中大在广东的专业组是 201～218 组：历史类 201～205，物理类 206～218。</p>`;
  const intro = ids || x.major || x.t !== '普通录取' ? '' : '<p>按选科和学科分。历史类 4 个组，物理类 11 个组，下面按分数从高到低排。</p>';
  return `<h3>2026 年广东专业组</h3>${intro}` + [...new Set(list.map(l => l[0]))].map(k => `<p class="cat">${k}</p>` +
    list.filter(l => l[0] === k).map(([, g]) => groupCard(g, ids ? null : x.major)).join('')).join('') + srcHtml('gd group');
}

/* ---------- 分数类回答 ---------- */

// 你的分数/位次和 2025 年录取线比，给一句结论。
// score 模式：gap = 你的分 - 最低分；rank 模式：gap = (最低位次 - 你的位次) / 最低位次。正数表示比线好。
// TODO(human): 按你对“冲、稳、保”的理解调整这里的档位和措辞
function verdict(gap, mode) {
  const safe = mode === 'rank' ? 0.15 : 8;
  if (gap >= safe) return '有戏，比录取线高出一截';
  if (gap >= 0) return '有希望，但压着线，不算稳';
  if (gap >= -safe) return '有点悬，可以冲一冲';
  return '比较难，离录取线差得有点多';
}

const history = (p, k, t) => [line(p, 2026, k, t), line(p, 2025, k, t),
  line(p, 2024, k, t) || line(p, 2024, isSci(k) ? '理工' : '文史', t)].filter(Boolean);
const scoreSrc = p => srcHtml(p === '广东' ? 'scores gd' : 'scores');

function scoreAnswer(x) {
  const { p, kl, t, major } = x;
  const ks = kinds(p).filter(k => k === '综合改革' || !kl || isSci(k) === (kl === 'sci'));
  const out = [];
  for (const k of ks) {
    const now = line(p, 2026, k, t) || line(p, 2025, k, t);
    if (!now) { out.push(`<p>${klName(k)}：2025 年没有${t}的录取数据。</p>`); continue; }
    const list = t === '普通录取' ? MAJORS[p + '|' + k] || [] : [];
    const mine = x.score || x.rank;
    // 新疆、西藏官网没公布位次，用位次提问时没法比
    if (x.rank && !now[6]) { out.push(`<p>${klName(k)}：官网没公布${p}的位次，没法比，最低分是 ${now[5]}。</p>`); continue; }
    const ok = m => x.score ? m[2] <= x.score : m[3] && m[3] >= x.rank;
    const mode = x.score ? 'score' : 'rank';
    const gapTo = (lo, rk) => x.score ? x.score - lo : (rk - x.rank) / rk;
    let s = '';
    if (major) {
      const hit = list.filter(m => major.test(m[0]));
      if (hit.length) {
        s = '<p>' + hit.map(m => `${klName(k)} · ${m[0]}：${mine ? `<b>${verdict(gapTo(m[2], m[3]), mode)}</b>。2025 年最低 ${m[2]} 分` : `<b>${m[2]} 分</b>`}，位次 ${rank(m[3])}`).join('<br>') + '</p>';
        if (mine) s += `<p>学校整体 ${now[1]} 年最低是 ${now[5]} 分，位次 ${rank(now[6])}。</p>`;
        const own = groups(p, k, t).filter(g => GROUP2026[g[0]].m.some(m => major.test(m[0])));
        if (own.length) s += `<p>2026 年在 ${own.map(g => `${g[0]} 组（投档线 ${g[2]} 分，${rank(g[3])} 名）`).join('、')}。</p>`;
        out.push(s); continue;
      }
      s = `<p>${klName(k)}：没查到这个专业在${p}的 2025 年${t}分数。</p>`;
    }
    if (!major || mine) {
      if (mine) {
        s = `<p>${klName(k)}：<b>${verdict(gapTo(now[5], now[6]), mode)}</b>。${now[1]} 年最低 ${now[5]} 分，位次 ${rank(now[6])}。</p>` + s;
        const gs = groups(p, k, t).filter(g => (x.score ? g[2] <= x.score : g[3] >= x.rank));
        if (gs.length) s += `<p>2026 年 ${groups(p, k, t).length} 个专业组里，够得着 ${gs.length} 个：</p>` + gs.map(g => groupCard(g)).join('');
        if (!major && !gs.length) {
          const can = list.filter(ok).sort((a, b) => b[2] - a[2]).slice(0, 5);
          if (can.length) s += `<p>按 2025 年的线，这个水平够得着的有：${can.map(m => `${m[0]} ${m[2]}`).join('、')}。</p>`;
        }
      } else {
        s = `<p>${klName(k)}：` + history(p, k, t).map((l, i) => i
          ? `${l[1]} 年 ${l[5]} 分，位次 ${rank(l[6])}` : `${l[1]} 年 <b>${l[5]} 分</b>，位次 ${rank(l[6])}`).join('；') + '。</p>';
      }
    }
    out.push(s);
  }
  return `<h3>${p} · ${t}最低分</h3>${out.join('')}` +
    `<p>${ODD[p] ? ODD[p] + '。' : ''}<a href="#score" data-prov="${p}">看完整分数表</a></p>` + scoreSrc(p);
}

function planAnswer(p) {
  const rows = PLANS.filter(r => r[0] === p);
  return `<h3>${p} · 2026 年招生计划</h3><p>一共 <b>${rows.reduce((n, r) => n + r[3], 0)} 人</b>：` +
    rows.map(r => `${klName(r[1])}${r[2]} ${r[3]}`).join('、') + '。</p>' + srcHtml('plan');
}

function campusAnswer(re) {
  const rows = CAMPUS.filter(c => re.test(c[0]));
  if (!rows.length) return '';
  const seen = [...new Set(rows.map(r => `${r[0].replace(/（.*$/, '')}（${r[1].replace(/（.*$/, '')}）：<b>${r[2]}</b>`))];
  return `<h3>大二起在这里上课</h3><p>${seen.join('<br>')}</p>` + srcHtml('majors');
}

/* ---------- 普通问答匹配 ---------- */

const norm = s => s.toLowerCase().replace(/[\s，。？?！!、,.：:（）()“”"']/g, '').replace(/中山大学|中大|请问|怎么样|怎么|什么|多少|可以|孩子/g, '');
const grams = s => { const g = new Set(); for (let i = 0; i < s.length - 1; i++) g.add(s.slice(i, i + 2)); return g; };
const INDEX = FAQ.map(f => ({ f, g: grams(norm(f.q)), k: f.k.toLowerCase().split(' ') }));

function search(q) {
  const raw = q.toLowerCase().replace(/\s/g, ''), g = grams(norm(q));
  return INDEX.map(({ f, g: fg, k }) => {
    let s = k.reduce((n, w) => n + (raw.includes(w) ? w.length : 0), 0);
    let same = 0; g.forEach(x => { if (fg.has(x)) same++; });
    if (g.size) s += 4 * same / g.size;
    return { f, s };
  }).filter(r => r.s >= 2).sort((a, b) => b.s - a.s);
}

const faqHtml = f => `<h3>${f.q}</h3><p>${f.a}</p>${srcHtml(f.s)}`;
const chips = (list, label = x => x) => `<div class="chips">${list.map(t => `<button type="button" data-ask="${esc(t)}">${esc(label(t))}</button>`).join('')}</div>`;

const ASKS_SCORE = /多少分|几分|分数|录取线|最低分|位次|排名|分能|能上|能不能上|考得上|稳不稳|投档线|校排|年级排|市排/;
// 查表就能答的分数、排名问题，不给 AI 按钮
const byTable = q => { const x = parse(q); return !!(x.rank || x.score) || ASKS_SCORE.test(q); };

function answer(q) {
  const x = parse(q);
  if (/校排|年级排|年级第|市排|全市/.test(q)) return x.major && !/\d/.test(q) ? goalAnswer(x) : rankAnswer(q, x.kl);
  if (/模考|一模|二模|三模|联考|月考|模拟考|调研考/.test(q)) return faqHtml(FAQ.find(f => f.q.startsWith('模考')));
  const special = /强基|综评|综合评价|怎么报|加分/.test(q);
  const asksScore = ASKS_SCORE.test(q);
  if (!special && !x.rank && !x.score && /专业组|分组|哪个组|哪一组|什么组|几个组|2[01]\d\s*组/.test(q)) return groupAnswer(q, x);
  if (!special && x.p && (asksScore || x.score || x.rank)) return scoreAnswer(x);
  if (!special && (asksScore || x.score || x.rank))
    return `<h3>你是哪个省的？</h3><p>各省分数差很多，点一下就告诉你。</p>${chips(PROVS.map(p => p + ' ' + q), t => t.split(' ')[0])}`;
  if (x.p && /招.*(人|个)|计划|名额/.test(q) && !/专项/.test(q)) return planAnswer(x.p);
  if (x.major && /校区|哪里|在哪|哪个校/.test(q)) { const c = campusAnswer(x.major); if (c) return c; }
  const hits = search(q);
  if (!hits.length)
    return `<h3>这个还没收录</h3><p>你可以试试这些：</p>${chips(['广东专业组怎么分的', '广东多少分能上', '能转专业吗', '宿舍怎么样', '什么时候报到'])}<p>招办电话 <a href="tel:02084110558">020-84110558</a></p>`;
  const more = hits.slice(1).filter(h => h.s >= hits[0].s * 0.5).slice(0, 3);
  return faqHtml(hits[0].f) + (more.length ? `<p class="cat">你可能还想问</p>${chips(more.map(h => h.f.q))}` : '');
}

// GitHub Pages 和本地文件没有中转服务，不显示 AI
const AI_ON = !location.hostname.endsWith('github.io') && location.protocol !== 'file:';
let asking = 0; // 防止上一个问题的回答盖住下一个

function ask(q) {
  q = q.trim(); if (!q) return;
  $('q').value = q;
  if (isPlanQ(q)) return askPlan(q);
  showAnswer(q);
}
function showAnswer(q) {
  const html = answer(q), missed = html.startsWith('<h3>这个还没收录');
  const id = ++asking;
  $('answer').innerHTML = `<div class="card">${html}</div>` + (AI_ON ? '<div id="ai" aria-live="polite"></div>' : '');
  if (!AI_ON) return;
  if (missed) askAI(q, id);
  else if (!byTable(q)) {
    $('ai').innerHTML = '<div class="chips"><button type="button">没答到点上？问 AI</button></div>';
    $('ai').querySelector('button').onclick = () => askAI(q, id);
  }
}

// 问某个专业学什么课，查培养方案；没提到专业就按普通问题答
async function askPlan(q) {
  const id = ++asking;
  let ids = [];
  $('answer').innerHTML = '<div class="card"><p>正在查培养方案……</p></div>';
  try { await loadCurr(); ids = findPlans(q, findMajor(q)); } catch { /* 没加载出来就走普通问答 */ }
  if (id !== asking) return;
  if (ids.length) $('answer').innerHTML = `<div class="card">${planAnswerHtml(ids)}</div>`;
  else showAnswer(q);
}

async function askAI(q, id) {
  const show = html => { if (id === asking) $('ai').innerHTML = `<div class="card">${html}</div>`; };
  show('<p>AI 正在想……</p>');
  let r;
  try {
    const res = await fetch('/api/ask', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ q: q.slice(0, 200) }) });
    r = await res.json();
  } catch { r = {}; }
  show(r.a ? `<h3>AI 回答</h3><p>${esc(r.a).replace(/\n+/g, '<br>')}</p><p class="src">来源：<a href="${esc(r.u)}" target="_blank" rel="noopener">${esc(r.t)}</a></p>`
    : `<p>${esc(r.error || 'AI 没连上，过一会儿再试。')}</p>`);
}

/* ---------- 分数线页 ---------- */

const fill = (el, list, label = x => x) => {
  const old = el.value;
  el.innerHTML = list.map(v => `<option value="${v}">${label(v)}</option>`).join('');
  if (list.includes(old)) el.value = old;
};
function drawScores() {
  const p = $('prov').value;
  fill($('kl'), kinds(p), klName);
  const k = $('kl').value;
  fill($('type'), ['普通录取', '国家专项', '高校专项', '民族班'].filter(t => line(p, 2025, k, t)));
  const t = $('type').value, plan = PLANS.find(r => r[0] === p && r[1] === k && r[2] === t);
  const rows = history(p, k, t), gs = groups(p, k, t);
  $('lines').innerHTML = `<table><tr><th>年份</th><th class="n">最低分</th><th class="n">最低位次</th><th class="n">平均分</th><th class="n">录取人数</th></tr>` +
    rows.map(l => `<tr><td>${l[1]}</td><td class="n big">${l[5]}</td><td class="n">${rank(l[6])}</td><td class="n">${l[7] ?? '—'}</td><td class="n">${l[4] ?? '—'}</td></tr>`).join('') + '</table>' +
    `<p>${plan ? `2026 年计划招 ${plan[3]} 人。` : ''}${ODD[p] ? ODD[p] + '。' : ''}</p>${scoreSrc(p)}` +
    (gs.length ? `<h2>2026 年各专业组投档线</h2>` + gs.map(g => groupCard(g)).join('') + srcHtml('gd group') : '');
  const m = t === '普通录取' ? MAJORS[p + '|' + k] : null;
  $('majors').innerHTML = m ? `<h2>2025 年各专业分数</h2><table><tr><th>专业</th><th class="n">最低分</th><th class="n">位次</th><th class="n">人数</th></tr>` +
    [...m].sort((a, b) => b[2] - a[2]).map(r => `<tr><td>${r[0]}</td><td class="n big">${r[2]}</td><td class="n">${rank(r[3])}</td><td class="n">${r[1]}</td></tr>`).join('') + '</table>' : '';
}

/* ---------- 初始化 ---------- */

$('chips').innerHTML = chips(['广东多少分能上', '广东专业组怎么分的', '大一在哪个校区', '学费多少', '能转专业吗', '计算机要学什么课', '深圳中学校排300能上吗', '计算机在哪个校区', '家里困难怎么办']);
$('faq').innerHTML = [...new Set(FAQ.map(f => f.c))].map(c => `<p class="cat">${c}</p>` +
  FAQ.filter(f => f.c === c).map(f => `<details><summary>${f.q}</summary><div><p>${f.a}</p>${srcHtml(f.s)}</div></details>`).join('')).join('');
$('campuses').innerHTML = ['广州校区南校园', '广州校区东校园', '广州校区北校园', '珠海校区', '深圳校区'].map(c =>
  `<details><summary>${c}</summary><div>${[...new Set(CAMPUS.filter(r => r[2] === c).map(r => r[1]))].map(y =>
    `<p><b>${y}</b>：${CAMPUS.filter(r => r[2] === c && r[1] === y).map(r => r[0]).join('、')}</p>`).join('')}</div></details>`).join('');
fill($('prov'), PROVS); drawScores();

$('form').addEventListener('submit', e => { e.preventDefault(); ask($('q').value); });
['prov', 'kl', 'type'].forEach(id => $(id).addEventListener('change', drawScores));
$('p-rank').addEventListener('input', drawRank); drawRank();
$('g-kl').addEventListener('change', drawGoal); $('g-major').addEventListener('change', drawGoal); drawGoal();
document.addEventListener('click', e => {
  const b = e.target.closest('[data-ask]'); if (b) { ask(b.dataset.ask); $('q').scrollIntoView({ block: 'nearest' }); }
  const a = e.target.closest('[data-prov]'); if (a) { $('prov').value = a.dataset.prov; drawScores(); }
});
function route() {
  const id = ['ask', 'score', 'rank', 'plan', 'campus'].includes(location.hash.slice(1)) ? location.hash.slice(1) : 'ask';
  document.querySelectorAll('main > section').forEach(s => { s.hidden = s.id !== 'p-' + id; });
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (id === 'plan') openPlans();
  scrollTo(0, 0);
}
addEventListener('hashchange', route); addEventListener('DOMContentLoaded', route);
