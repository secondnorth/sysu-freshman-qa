/* ---------- 培养方案（2026 级） ---------- */

const TERMS = ['', '大一上', '大一下', '大二上', '大二下', '大三上', '大三下', '大四上', '大四下', '大五上', '大五下'];
const JWXT = '<p class="src">来源：<a href="https://jwxt.sysu.edu.cn/" target="_blank" rel="noopener">中山大学本科教务系统，2026 级培养方案</a></p>';
const PLAN_Q = /培养方案|培养路径|课程|课表|学什么|学些什么|学哪些|学啥|什么课|哪些课|啥课|要学|学不学|毕业.*学分|多少学分|几学分|必修|选修/;
const isPlanQ = q => PLAN_Q.test(q) && !/转专业|辅修|微专业|选课系统/.test(q);

// 数据有 600KB，用到时才加载
let currReady;
const loadCurr = () => currReady ||= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = 'data/plans.js'; s.onload = ok;
  s.onerror = () => { currReady = null; s.remove(); no(new Error('培养方案没加载出来')); };
  document.head.append(s);
});

const coursesOf = p => {
  const out = [];
  for (let i = 0; i < p[7].length; i += 5) {
    const [n, credit, type, term, mod] = p[7].slice(i, i + 5);
    out.push({ n: CURR.names[n], credit, type, term, mod: CURR.mods[mod] });
  }
  return out;
};
const courseList = list => list.map(c => `${esc(c.n)}<span class="soft"> ${c.credit}</span>`).join('、');
const by = (list, key) => { const m = new Map(); list.forEach(c => m.set(key(c), [...(m.get(key(c)) || []), c])); return [...m]; };
const planLink = (i, t = CURR.p[i][0]) => `<a href="#plan" data-plan="${i}">${esc(t)}</a>`;

// 开头几句：学制、学位、学分构成
function planHead(p) {
  const [pub, major, base, prac, elect] = p[5];
  const parts = [[pub, '公共课'], [major, '专业课'], [base, '平台课'], [prac, '实践课'], [elect, '选修']].filter(x => x[0]);
  return (p[4] ? `<p>${p[2]} 年，毕业要修 <b>${p[4]} 学分</b>${p[3] ? '，拿' + esc(p[3]) : ''}。</p>` : '') +
    (parts.length ? `<p>${parts.map(x => `${x[1]} ${x[0]}`).join(' · ')}</p>` : '');
}

function planHtml(i) {
  const p = CURR.p[i], all = coursesOf(p), kids = CURR.p.map((x, j) => x[6] === i ? j : -1).filter(j => j >= 0);
  const must = all.filter(c => c.type < 3), elect = all.filter(c => c.type === 3);
  let s = `<h2>${esc(p[0])}</h2>` + planHead(p);
  if (p[6] >= 0) s += `<p>先按 ${planLink(p[6])} 上课，再分到这个专业。下面已经把两段的课合在一起。</p>`;
  if (kids.length) s += `<p>之后分到：${kids.map(j => planLink(j)).join('、')}。</p>`;
  if (must.length) {
    // 有的专业列出的课比要求的多，说明是从里面选
    const pickFrom = ['专业课', '平台课', '实践课'].map((t, k) => {
      const sum = must.filter(c => c.type === k).reduce((n, c) => n + c.credit, 0), need = p[5][k + 1];
      return need && sum > need + 1.6 ? `${t}选够 ${need} 学分` : '';
    }).filter(Boolean).join('，');
    const kinds = [0, 1, 2].filter(k => must.some(c => c.type === k));
    s += `<h2>要学的课${pickFrom ? `（${pickFrom}）` : ''}</h2><p>字越大，学分越多。点课名看学期。</p>` +
      `<p class="kinds">${kinds.map(k => `<span><i style="background:${KINDS[k][1]}"></i>${KINDS[k][0]}</span>`).join('')}</p><div id="must"></div>` +
      '<details class="aslist"><summary>按学期列出来</summary><div><table class="terms">' +
      by([...must].sort((a, b) => (a.term || 99) - (b.term || 99)), c => c.term).map(([t, l]) => `<tr><td>${TERMS[t] || '不限'}</td><td>${courseList(l)}</td></tr>`).join('') + '</table></div></details>';
  }
  if (p[8].length) s += '<h2>培养路径</h2>' + p[8].map(([name, rows]) => `<details><summary>${esc(name)}</summary><div>` +
    rows.map(([t, credit, note]) => `<p><b>${esc(t)}${credit ? ` ${credit} 学分` : ''}</b>${note < 0 ? '' : '<br>' + esc(CURR.notes[note]).replace(/\n/g, '<br>')}</p>`).join('') + '</div></details>').join('');
  if (elect.length) {
    const mods = [...new Set(elect.map(c => c.mod))];
    s += `<h2>可以选的课</h2><details><summary>${new Set(elect.map(c => c.n)).size} 门课，点开看</summary><div>` +
      (mods.length > 1 ? `<div class="mods" role="group" aria-label="按模块看">${mods.map(m => `<button type="button" data-mod="${esc(m)}" aria-pressed="false">${esc(m || '其他')}</button>`).join('')}</div>` : '') +
      '<div id="elect"></div></div></details>';
  }
  return s + JWXT;
}

function drawPlan(info = '') {
  $('c-info').innerHTML = info;
  $('c-out').innerHTML = $('c-major').value === '' ? '' : planHtml(+$('c-major').value);
  if ($('c-major').value !== '') drawPlanClouds(+$('c-major').value);
}
function fillPlans() {
  const col = $('c-col').value, old = $('c-major').value;
  $('c-major').innerHTML = '<option value="">选一个专业</option>' + CURR.p.map((p, i) => !col || p[1] === col ? `<option value="${i}">${esc(p[0])}</option>` : '').join('');
  if (old && (!col || CURR.p[old][1] === col)) $('c-major').value = old;
  drawPlan();
}
// i 是要看的方案；从云图点进来时 info 带上招生人数和校区
async function openPlans(i, info) {
  try { await loadCurr(); } catch (e) { $('c-out').innerHTML = `<p>${e.message}，刷新一下再试。</p>`; return; }
  if (!$('c-col').options.length) {
    const cols = [...new Set(CURR.p.map(p => p[1]))].sort((a, b) => a.localeCompare(b, 'zh-CN'));
    $('c-col').innerHTML = '<option value="">全部学院</option>' + cols.map(c => `<option>${esc(c)}</option>`).join('');
    $('c-major').innerHTML = '';
    fillPlans();
  }
  drawCloud();
  if (i == null) return;
  $('c-col').value = ''; fillPlans(); $('c-major').value = i; drawPlan(info);
  $('c-pick').scrollIntoView();
}

// 问答框里问“某专业学什么”：挑最普通的那份方案回答，其余给链接
const mainName = n => n.replace(/（.*$/, '').replace(/类$/, '');
const odd = p => (p[4] ? 0 : 4) + (/双学位|第二学士|联合培养|合作办学/.test(p[0]) ? 2 : 0) + (/强基|拔尖|创新班|实验班|计划/.test(p[0]) ? 1 : 0);
const sortPlans = ids => ids.sort((a, b) => odd(CURR.p[a]) - odd(CURR.p[b]) || CURR.p[a][0].length - CURR.p[b][0].length);
function findPlans(q, major) {
  const clean = q.replace(/\s/g, '');
  const names = CURR.p.map((p, i) => [p, i]);
  const exact = Math.max(0, ...names.map(([p]) => clean.includes(mainName(p[0])) ? mainName(p[0]).length : 0));
  const hit = names.filter(([p]) => exact ? mainName(p[0]).length === exact && clean.includes(mainName(p[0])) : major && major.test(p[0]));
  return sortPlans(hit.map(x => x[1]));
}
function planAnswerHtml(ids) {
  const p = CURR.p[ids[0]], must = coursesOf(p).filter(c => c.type < 2);
  return `<h3>${esc(p[0])}学什么</h3>` + planHead(p) +
    by(must, c => Math.ceil(c.term / 2)).sort((a, b) => a[0] - b[0]).map(([y, l]) => `<p><b>${['不限', '大一', '大二', '大三', '大四', '大五'][y]}</b>：${l.map(c => esc(c.n)).join('、')}</p>`).join('') +
    `<p>${planLink(ids[0], '看完整培养方案')}</p>` +
    (ids.length > 1 ? `<p>还有：${ids.slice(1, 9).map(i => planLink(i)).join('、')}</p>` : '') + JWXT;
}

// 先切到「专业」页，再打开方案，免得切页时又滚回顶部
function openPlanLink(i) {
  if (location.hash === '#plan') return openPlans(i);
  addEventListener('hashchange', () => openPlans(i), { once: true });
  location.hash = '#plan';
}
$('c-col').addEventListener('change', fillPlans);
$('c-major').addEventListener('change', () => drawPlan());
document.addEventListener('click', e => {
  const a = e.target.closest('[data-plan]'); if (a) { e.preventDefault(); openPlanLink(+a.dataset.plan); }
});
