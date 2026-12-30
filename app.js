'use strict';
// 매직가든 운영실 — 구글 로그인 → 게임 서버(admin·admin_data·bug_report)와 직접 주고받는다. 플레이어가 쓴 글은 항상 esc()로
{
const PROJECT = '5e6559f8-d9f7-4ee6-b224-cc85417a8947', CLIENT = '30706634807-vhpra22b6mjudmhg8uvs8fvtfplfhtsv.apps.googleusercontent.com';
const $ = q => document.querySelector(q), esc = s => String(s ?? '').replace(/[&<>"'`]/g, c => '&#' + c.charCodeAt() + ';'), J = JSON.stringify;
const TABS = { dash: '대시보드', reports: '제보', players: '플레이어', villages: '마을', play: '플레이 시간', values: '값·글', events: '이벤트', notices: '공지', arcade: '놀이마당', settings: '점검', balance: '보고서', testers: '테스터 신청' }, KIND = { bug: '버그', inconvenience: '불편', idea: '요청', guestbook: '방명록 신고', village_name: '마을 이름 신고', worker_name: '일꾼 이름 신고', village_desc: '소개 글 신고', sign_text: '전광판 글 신고', photo: '사진 신고' };
const ICON = { dash: '📊', reports: '📮', players: '👤', villages: '🏘', play: '⏱', values: '🔧', events: '🎉', notices: '📢', arcade: '🎮', settings: '🛠', balance: '📈', testers: '🙋' }, PHONE = ['dash', 'reports', 'values', 'notices'];   // 12/9 폰 아래 탭 4개 + 더보기
let found = null, findMsg = '', loadedAt = 0, tests = null, testBusy = false, togs = [], aucs = [];
let vill = null, villBusy = false, villErr = '', villAt = 0, vf = 'all', vs = 'val', vfind = '';   // 1.0.1 [마을] 탭 (social.js admin_villages)   // v0.18.55 [플레이어] 찾은 사람 · 12/9 화면 새로 받은 시각
const EMPTY = () => ({ values: {}, events: [], notices: [], settings: { maintenance: false, maintenanceText: '', minAndroid: '', minIos: '', urlAndroid: 'https://play.google.com/store/apps/details?id=com.magicgarden.game', urlIos: '', off: [], testMin: '', testers: [] }, ww: { look: 45, up: 10, cap: 10000, outer: 20, tiers: {} }, att: {}, ref: { from: 30, to: 10, max: 10, hall: 3, off: false, toItem: '', toCount: 0, fromItem: '', fromCount: 0 }, arcade: { w: {}, g: {} } });
const fill = o => { const e = EMPTY(); o = o || {}; return { ...e, ...o, settings: { ...e.settings, ...(o.settings || {}) }, ww: { ...e.ww, ...(o.ww || {}), tiers: { ...((o.ww || {}).tiers || {}) } }, att: { ...e.att, ...(o.att || {}) }, ref: { ...e.ref, ...(o.ref || {}) }, arcade: { w: { ...((o.arcade || {}).w || {}) }, g: { ...((o.arcade || {}).g || {}) } } }; };
const copy = o => JSON.parse(J(o)), when = t => new Date(t).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
const day = d => new Date(Date.now() + d * 864e5 + 9 * 36e5).toISOString().slice(0, 10) + 'T00:00';
let token = '', cat = null, srv = {}, pub = EMPTY(), st = EMPTY(), reports = [], stats = null, done = new Set(), tab = 'dash', q = '', table = 'crop', only = false, show = 60, rf = 'open', rk = '', auto = false, agroups = [], histC = null, busy = false, arm = '', note = '', vmode = 'num';
const shots = new Map();

// ---- 서버
async function post(url, body, headers, again) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: J(body) });
  // v0.18.64 로그인 유지: 열쇠(1시간)가 끝나면 저장해 둔 세션으로 새 열쇠를 받아 한 번 더
  if (r.status === 401 && !again && headers && headers.Authorization && await renew()) return post(url, body, { ...headers, Authorization: 'Bearer ' + token }, true);
  if (r.status === 401) { token = ''; forget(); login(); throw new Error('다시 로그인해 주세요'); }
  if (!r.ok) throw new Error('서버가 응답하지 않아요 (' + r.status + ')');
  return r.json();
}
async function call(name, params) {
  const r = (await post(`https://cloud-code.services.api.unity.com/v1/projects/${PROJECT}/scripts/${name}`, { params }, { Authorization: 'Bearer ' + token })).output;
  if (!r || !r.ok) throw new Error((r && r.error ? r.error : '서버 오류') + (r && r.id ? ` (내 ID: ${r.id})` : ''));
  return r;
}
// v0.18.64 로그인 유지 (사용자 12/8): 게임 서버 세션을 이 브라우저에 저장 → 다음엔 구글 로그인 없이 바로 (운영자 계정 확인은 서버가 그대로)
const SESS = 'mg_admin_session';
const keep = a => { token = a.idToken; try { if (a.sessionToken) localStorage.setItem(SESS, a.sessionToken); } catch (e) {} };
const forget = () => { try { localStorage.removeItem(SESS); } catch (e) {} };
async function renew() {
  let s = ''; try { s = localStorage.getItem(SESS) || ''; } catch (e) {}
  if (!s) return false;
  try {
    const r = await fetch('https://player-auth.services.api.unity.com/v1/authentication/session-token', { method: 'POST', headers: { 'Content-Type': 'application/json', ProjectId: PROJECT }, body: J({ sessionToken: s }) });
    if (!r.ok) { forget(); return false; }
    keep(await r.json()); return !!token;
  } catch (e) { return false; }
}
async function start() {
  $('#login').hidden = true; $('#main').textContent = '불러오는 중…';
  if (await renew()) { try { await load(); return; } catch (e) { fail(e); } }
  login();
}
async function onGoogle(res) {
  $('#login').hidden = true; if (!cat) $('#main').textContent = '불러오는 중…';
  try {
    keep(await post('https://player-auth.services.api.unity.com/v1/authentication/external-token/google.com', { idProvider: 'google.com', token: res.credential, signInOnly: true }, { ProjectId: PROJECT }));
    await load();
  } catch (e) { login(); fail(e); }
}
async function load() {
  {
    if (!cat) {
      const part = {};   // 서버 스크립트 하나가 128KB까지라 조각으로 나뉨 (live.py와 같게) · 한 번에 부르면 'Failed to fetch' → 차례로
      for (const k of ['admin_data', 'admin_data2', 'admin_data3', 'admin_icons', 'admin_icons2']) part[k] = (await call(k, {})).data;
      const zip = new Blob([Uint8Array.from(atob(part.admin_data + part.admin_data2 + part.admin_data3), c => c.charCodeAt(0))]).stream().pipeThrough(new DecompressionStream('gzip'));
      cat = await new Response(zip).json(); document.documentElement.style.setProperty('--icons', `url(data:image/webp;base64,${part.admin_icons + part.admin_icons2})`);
    }
    await refresh(true);
  }
}
function login() {
  $('#login').hidden = false; $('#refresh').hidden = $('#dock').hidden = true; $('#title').textContent = '로그인'; if (!cat) $('#main').textContent = '';
  const g = window.google?.accounts?.id; if (!g) { setTimeout(login, 300); return; }
  g.initialize({ client_id: CLIENT, callback: onGoogle, auto_select: true, itp_support: true });
  g.renderButton($('#gbtn'), { size: 'large', text: 'signin_with', locale: 'ko' }); g.prompt();
}
const fail = e => { note = e.message || '잠시 뒤에 다시 해 주세요'; $('#stat').textContent = note; dock(); };
function take(r) { srv = r; pub = fill(r.pub && r.pub.state); done = new Set(r.done); }
async function refresh(first) {
  const b = $('#refresh'); b.hidden = false; b.disabled = true; b.textContent = '받는 중'; note = '';
  try {
    const clean = J(st) === J(pub), old = srv.pub?.version;
    const [a, rep, sta, ts, tg, au] = await Promise.all([call('admin', { action: 'load' }), getReports(), call('stats', { action: 'view' }).catch(() => null), call('teststatus', {}).catch(() => null), call('together', { action: 'admin' }).catch(() => null), call('auction', { action: 'admin' }).catch(() => null)]);
    take(a); reports = rep; stats = sta; tests = ts || tests; togs = (tg && tg.events) || togs; aucs = (au && au.auctions) || aucs; loadedAt = Date.now();
    if (first) { let d = null; try { d = JSON.parse(localStorage.getItem('draft') || 'null'); } catch (e) {} st = d && d.v === (srv.pub?.version || 0) ? fill(d.st) : copy(pub); }
    else if (clean) st = copy(pub);
    else if (old !== srv.pub?.version) note = '다른 기기에서 적용한 내용이 있어요. 바꾼 것을 버리고 다시 해 주세요';
  } catch (e) { fail(e); }
  b.disabled = false; b.textContent = '새로고침'; render();
}
async function getReports() {
  const out = []; let after = '';
  for (let i = 0; i < 10; i++) { const r = await call('bug_report', after ? { action: 'list', after } : { action: 'list' }); out.push(...r.reports); after = r.next; if (!after) break; }
  return out;
}
async function shot(id) {
  if (!shots.has(id)) shots.set(id, call('bug_report', { action: 'shot', id }).then(r => { const b = typeof r.shot === 'string' ? r.shot : r.shot?.jpg || ''; return /^[A-Za-z0-9+/=]+$/.test(b) ? 'data:image/jpeg;base64,' + b : ''; }).catch(() => { shots.delete(id); return ''; }));
  return shots.get(id);
}
const seen = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; seen.unobserve(e.target); const s = await shot(e.target.dataset.shot); if (!s) { e.target.textContent = '사진을 못 불러왔어요'; return; } const m = new Image(); m.src = s; m.alt = '제보 화면'; e.target.replaceChildren(m); }), { rootMargin: '300px' });

// ---- 바뀐 것
function diff() {
  let n = 0; for (const k of new Set([...Object.keys(pub.values), ...Object.keys(st.values)])) if (J(pub.values[k]) !== J(st.values[k])) n++;
  for (const k of ['events', 'notices']) { const a = new Map(pub[k].map(x => [x.id, J(x)])); for (const x of st[k]) { if (a.get(x.id) !== J(x)) n++; a.delete(x.id); } n += a.size; }
  for (const k in st.settings) if (J(pub.settings[k]) !== J(st.settings[k])) n++;
  if (J(pub.ww) !== J(st.ww)) n++;   // v0.18.54 금주의 일꾼 기준
  if (J(pub.att) !== J(st.att)) n++;   // v0.18.55 기본 출석 아이템
  if (J(pub.ref) !== J(st.ref)) n++;   // 1.0.4 친구 추천
  for (const k of new Set([...Object.keys(pub.arcade.w), ...Object.keys(st.arcade.w)])) if (J(pub.arcade.w[k]) !== J(st.arcade.w[k])) n++;   // 1.0.13 놀이마당 (주마다 하나)
  for (const k of new Set([...Object.keys(pub.arcade.g), ...Object.keys(st.arcade.g)])) if (J(pub.arcade.g[k]) !== J(st.arcade.g[k])) n++;   // 1.1 고른 세 게임
  return n;
}
function dock() {
  const n = cat ? diff() : 0; $('#dock').hidden = !token || (!n && !note);
  $('#msg').textContent = note || `아직 게임에 안 들어간 것 ${n}개`; $('#msg').className = note ? 'bad' : '';
  $('#apply').disabled = busy || !n; $('#undo').hidden = !n; $('#undo').textContent = arm === 'undo' ? '정말 버리기' : '바꾼 것 버리기';
  if (cat) $('#stat').textContent = (srv.pub ? `게임에 적용: ${when(srv.pub.at)}` : '아직 게임에 적용한 것이 없어요') + (srv.pre ? ` · 나에게만 먼저: ${when(srv.pre.at)}` : '');
}
function touch() { note = ''; arm = ''; try { localStorage.setItem('draft', J({ v: srv.pub?.version || 0, st })); } catch (e) {} dock(); }
// v0.18.56 적용 전 확인창: 지금 적용된 것과 달라지는 것만 (비밀번호는 12/8 없앰)
const pwBox = () => '';   // 12/8 비밀번호 없앰 (사용자)
function review() {
  const r = LiveCore.compile(cat, st, 1), ul = (h, a, c) => a.length ? `<h2 class="${c}">${h}</h2><ul>${a.slice(0, 60).map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
  let was = []; try { was = LiveCore.compile(cat, pub, 1).notes; } catch (e) {}
  const add = r.notes.filter(x => !was.includes(x)), gone = was.filter(x => !r.notes.includes(x));
  const d = $('#dlg'); d.className = '';
  d.innerHTML = ul('고쳐야 해요', r.errs, 'bad') + ul('확인해 주세요', r.warns, 'bad') + ul('새로 적용돼요', add, '') + ul('원래대로 돌아가요 (지금 적용된 것에서 빠져요)', gone, '') + (add.length + gone.length ? '' : '<p>지금 적용된 것과 달라지는 게 없어요.</p>') + (r.notes.length ? `<details><summary>적용 뒤 전체 내용 (${r.notes.length}개)</summary><ul>${r.notes.slice(0, 120).map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : '') + (r.errs.length ? '' : pwBox()) + `<div class="acts">${r.errs.length ? '' : '<button class="go" data-send="preview">나에게만 먼저</button><button data-send="publish">모두에게 적용</button>'}<button data-close>닫기</button></div><p class="bad" id="dmsg" role="alert"></p>`;
  if (!d.open) d.showModal();
  $('#pw')?.focus();
}
function rollbackAsk() {
  const d = $('#dlg'); d.className = '';
  d.innerHTML = `<h2 class="bad">되돌리기</h2><p>바로 전에 적용했던 상태로 돌아가요. 지금 적용된 것은 없어져요.</p>${pwBox()}<div class="acts"><button class="go" data-send="rollback">되돌리기</button><button data-close>닫기</button></div><p class="bad" id="dmsg" role="alert"></p>`;
  if (!d.open) d.showModal();
  $('#pw')?.focus();
}
async function send(action, btn) {
  if (busy) return; busy = true; $('#dlg').querySelectorAll('button').forEach(b => b.disabled = true); if (btn) btn.textContent = '적용하는 중';
  try {
    const r = LiveCore.compile(cat, st, 1), body = { sheet: r.sheet, att: r.att, notices: r.notices, ww: r.ww, ref: r.ref, state: st };
    take(await call('admin', action === 'rollback' ? { action } : { action, json: J(body), n: srv.pub?.version || 0 }));
    if (action !== 'preview') { st = copy(pub); try { localStorage.removeItem('draft'); } catch (e) {} }
    note = ''; $('#dlg').close(); render();
  } catch (e) { if ($('#dlg').open) { $('#dlg').querySelectorAll('button').forEach(b => b.disabled = false); if (btn) btn.textContent = '다시 적용'; $('#dmsg').textContent = e.message; } else fail(e); }
  busy = false; dock();
}

// ---- 화면
const key = (r, f) => `${r.t}.${r.i}.${f}`;
const isLong = f => f === 'description' || f.endsWith('Dialog') || ['start', 'onText', 'offText', 'targetId', 'brief'].includes(f);   // 1.0.12 납품 물건·한 줄 안내도 글 보기에서 (표 칸이 좁아 겹침)   // v0.18.64 특별 퀘스트·감정 말
function field(r, f) {
  const b = r.f[f], k = key(r, f), c = k in st.values, v = c ? st.values[k] : b, arr = Array.isArray(b), txt = typeof b === 'string', long = txt && isLong(f), s = x => esc(arr ? x.join(', ') : x);
  return `<label data-cell class="${c ? 'ch ' : ''}${long || arr ? 'w' : ''}">${esc(cat.tables[r.t].f[f] || '값')}${long ? `<textarea data-k="${esc(k)}" maxlength="600">${esc(v)}</textarea>` : `<input data-k="${esc(k)}" ${txt || arr ? '' : 'inputmode="decimal"'} value="${s(v)}">`}${c ? `<small>원래 ${s(b)}</small>` : ''}</label>`;
}
// v0.18.58 표 한 칸 (값·글 [숫자] 보기) — 그 항목에 없는 칸은 '–'
// 12/21 폰: 표를 카드로 보일 때 칸마다 머리글 이름이 위에 나오게 (data-l)
function labelCells(root) {
  if (!root) return;
  root.querySelectorAll('table.vt').forEach(t => {
    const hs = [...t.querySelectorAll('thead th')].map(h => h.textContent.trim());
    t.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((c, i) => { if (c.tagName === 'TD' && hs[i] && !c.dataset.l) c.dataset.l = hs[i]; }));
  });
}
function cell(r, f) {
  if (!(f in r.f)) return '<td class="na">–</td>';
  const b = r.f[f], k = key(r, f), c = k in st.values, v = c ? st.values[k] : b, arr = Array.isArray(b), txt = typeof b === 'string', s = x => esc(arr ? x.join(', ') : x);
  return `<td data-cell class="${c ? 'ch' : ''}${txt ? ' tx' : ''}"><input data-k="${esc(k)}" aria-label="${esc(r.n + ' ' + (cat.tables[r.t].f[f] || f))}" ${txt || arr ? '' : 'inputmode="decimal"'} value="${s(v)}">${c ? `<small>원래 ${s(b)}</small>` : ''}</td>`;
}
const icon = r => r.g === undefined ? '' : `<div class="ic" style="background-position:${-(r.g % 20) * 48}px ${-Math.floor(r.g / 20) * 48}px"></div>`;
const hasLong = t => Object.keys(cat.tables[t].f).some(isLong);
function group(t, rs) {
  const head = `<h3 class="gh">${esc(cat.tables[t].name)} <small>${rs.length}개</small></h3>`;
  if (t === 'config')   // 게임 설정: 항목마다 칸이 달라서 '항목 · 값' 두 줄 표
    return head + `<div class="tw"><table class="vt cf"><thead><tr><th class="sn">항목</th><th>값</th></tr></thead><tbody>${rs.map(r => { const f = Object.keys(r.f)[0]; return `<tr><th class="sn"><b>${esc(r.n)}</b><small>${esc(f)}${r.c ? ' · 자주 쓰는 것' : ''}</small></th>${cell(r, f)}</tr>`; }).join('')}</tbody></table></div>`;
  if (vmode === 'text' && hasLong(t))   // 긴 글(설명·대사)은 카드로
    return head + rs.map(r => `<div class="row"><div class="nm ${r.g === undefined ? 'x' : ''}">${icon(r)}<div><b>${esc(r.n)}</b><small>${esc(r.i)}</small></div></div><div class="fs">${Object.keys(r.f).filter(f => typeof r.f[f] === 'string').map(f => field(r, f)).join('')}</div></div>`).join('');
  const fs = Object.keys(cat.tables[t].f).filter(f => !isLong(f) && !((t === 'quest' || t === 'weekly' || t === 'ach') && f === 'title'));
  return head + `<div class="tw"><table class="vt"><thead><tr><th class="sn">이름</th>${fs.map(f => `<th>${esc(cat.tables[t].f[f])}</th>`).join('')}</tr></thead><tbody>${rs.map(r => `<tr><th class="sn"><div class="nm ${r.g === undefined ? 'x' : ''}">${icon(r)}<div><b>${esc(r.n)}</b><small>${esc(r.i)}</small></div></div></th>${fs.map(f => cell(r, f)).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function list() {
  const s = q.trim().toLowerCase(), rows = cat.rows.filter(r => r.t !== 'gift' && (s || only || r.t === table) && (!s || (r.n + ' ' + r.i + ' ' + (r.t === 'config' ? Object.keys(r.f)[0] : '')).toLowerCase().includes(s)) && (!only || Object.keys(r.f).some(f => key(r, f) in st.values)));
  const part = rows.slice(0, show), order = [];
  for (const r of part) if (!order.includes(r.t)) order.push(r.t);
  setTimeout(() => labelCells($('#list')));
  $('#list').innerHTML = order.map(t => group(t, part.filter(r => r.t === t))).join('') + (rows.length > show ? `<button id="more">더 보기 (${rows.length - show}개 남음)</button>` : rows.length ? '' : '<p>찾는 것이 없어요.</p>');
}
// 1.0.4 로비 [매직가든 소식] 창: 그림·버튼 고르기 (앱 LobbyNewsPanel.IconOf와 같은 이름)
const NEWS_ICONS = { '': '기본', letter: '편지', gift: '선물', festival: '축제', star: '별', heart: '하트', coin: '골드', gem: '보석', book: '책', fireworks: '축하' }, NEWS_BTNS = { '': '없음', invite: '게임 공유하기' };
const pick = (a, i, k, l, o) => `<label>${l}<select data-a="${a}" data-i="${i}" data-f="${k}">${Object.entries(o).map(([v, n]) => `<option value="${v}" ${(st[a][i][k] || '') === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`;
// 그림 고르기: 실제 그림 버튼 (선택한 것은 테두리)
const pics = (a, i) => `<div class="w"><span>그림</span><div class="pics">${Object.entries(NEWS_ICONS).map(([v, n]) => { const on = (st[a][i].icon || '') === v; return `<button type="button" class="pic${on ? ' on' : ''}" data-pic="${v}" data-a="${a}" data-i="${i}" aria-pressed="${on}" title="${n}">${v ? `<img src="news_${v}.png" alt="">` : '<b>기본</b>'}<small>${n}</small></button>`; }).join('')}</div></div>`;
const newsBox = (a, i) => `<fieldset><legend>로비 [매직가든 소식] 창</legend>${a === 'events' ? inp(a, i, 'desc', '소개 (200자, 비우면 자동)', 'area', 'maxlength="200"') : ''}${pics(a, i)}${pick(a, i, 'btn', '버튼', NEWS_BTNS)}<div class="w"><span>게임에서 이렇게 보여요 (한 줄 약 26자)</span><div class="nprev" data-prev="${a}:${i}">${prevCard(a, i)}</div></div></fieldset>`;
// 1.0.4 소식 카드 미리보기 — 게임 카드와 같은 글꼴(neodgm)·같은 줄 폭(글 560 / 글자 21 = 약 26자)
const prevCard = (a, i) => {
  const e = st[a][i], ev = a === 'events', gift = !ev && (Number(e.gold) > 0 || Number(e.gems) > 0 || ['', '2', '3', '4', '5'].some(k => e['item' + k] && Number(e['count' + k]) > 0));
  const ic = e.icon || (ev ? 'festival' : gift ? 'gift' : 'letter');
  let body = ev ? String(e.desc || '').trim() : String(e.text || '');
  const auto = ev && !body;
  const btn = e.btn === 'invite' ? '<div class="pv-btn"><img src="news_share.png" alt="">게임 공유하기</div>' : '';
  return `<div class="pv-card"><img class="pv-ic" src="news_${ic}.png" alt=""><b class="pv-t">${esc(e.title || (ev ? '이름 없는 이벤트' : '제목 없는 공지'))}</b><div class="pv-b${auto ? ' auto' : ''}">${auto ? '(비워 두면 게임이 효과를 보고 자동으로 적어요)' : esc(body)}${gift ? '<span class="pv-g">\n선물은 마을에 들어가면 우체통에서 받아요</span>' : ''}</div>${btn}</div>`;
};
// 1.0.4 글자 수 칸 (maxlength가 있는 칸: '지금/최대' · 이벤트 제목은 게임에 예쁘게 14자)
const cnt = (a, k, v, x) => { const m = /maxlength="(\d+)"/.exec(x); if (!m) return ''; const n = [...String(v ?? '')].length, ok = (a === 'events' || a === 'notices') && k === 'title' ? 14 : 0; return ` <small class="cnt${ok && n > ok ? ' over' : ''}" data-ok="${ok}">${n}/${m[1]}자${ok ? ` (게임에 예쁘게 ${ok}자까지)` : ''}</small>`; };
const inp = (a, i, k, l, t = 'text', x = '') => `<label ${t === 'area' || (t === 'text' && /maxlength="([3-9]\d|\d{3})"/.test(x)) ? 'class="w"' : ''}>${l}${cnt(a, k, st[a][i][k], x)}${t === 'area' ? `<textarea data-a="${a}" data-i="${i}" data-f="${k}" ${x}>${esc(st[a][i][k])}</textarea>` : `<input type="${t}" data-a="${a}" data-i="${i}" data-f="${k}" value="${esc(st[a][i][k])}" ${x}>`}</label>`;
// 현황 그래프: 막대를 누르거나 올리면 위 글자가 그날 숫자로 바뀐다
const span = e => { const f = x => x ? `${+x.slice(5, 7)}/${+x.slice(8, 10)} ${x.slice(11, 16)}` : '?', now = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 16); return `${f(e.from)} ~ ${f(e.until)}${e.from <= now && now < e.until ? ' · 지금 진행 중' : now >= e.until ? ' · 끝남' : ' · 예약됨'}`; };   // v0.18.58 카드 제목 옆 기간
// 12/26 (사용자: 계속 스크롤해야 함 · 12/22 시안) 이벤트·공지 = [진행 중][예정][지난 것] + 찾기 + 접는 카드. 한 사람 공지(답장·선물)는 따로
const evf = { events: 'on', notices: 'on' }, vq = { events: '', notices: '' }, openC = new Set();
const isAi = e => String(e.id).startsWith('drep');   // 제보에 AI가 답한 것 (reply_report.py) — q = 물어본 글
const PH = { on: '진행 중', wait: '예정', end: '지난 것', one: '한 사람에게', ai: 'AI 답변' };
const phase = (a, e) => { const now = new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 16); return a === 'notices' && isAi(e) ? 'ai' : a === 'notices' && e.to ? 'one' : now >= e.until ? 'end' : now < e.from ? 'wait' : 'on'; };
const foldHit = (a, e) => phase(a, e) === evf[a] && (!vq[a] || Object.values(e).some(v => typeof v === 'string' && v.toLowerCase().includes(vq[a].toLowerCase())));
const foldBar = a => { const n = k => st[a].filter(e => phase(a, e) === k).length; return `<div class="chips">${Object.entries(PH).filter(([k]) => (k !== 'one' && k !== 'ai') || a === 'notices').map(([k, l]) => `<button data-evf="${k}" aria-pressed="${evf[a] === k}">${l} ${n(k)}</button>`).join('')}</div><div class="bar"><input id="vq" type="search" placeholder="이름·글·아이템으로 찾기" aria-label="찾기" value="${esc(vq[a])}"></div><p class="hint" id="vnone" ${st[a].some(e => foldHit(a, e)) ? 'hidden' : ''}>여기엔 아무것도 없어요.</p>`; };
const foldTags = e => [[e.cropMult && +e.cropMult !== 1, '작물 값 ×' + e.cropMult], [e.togItem, '함께 모으기'], [+e.playGems, '놀이마당 보석 ' + e.playGems], [e.aucItem, '경매'], [e.aqItem || e.aqItem1, '운영실 퀘스트'], [+e.attGems || e.attItem, '출석 보상'], [+e.gold, '골드 ' + e.gold], [+e.gems, '보석 ' + e.gems], [e.item, '선물 아이템']].filter(x => x[0]).map(x => `<em class="ftag">${esc(x[1])}</em>`).join('');
// 12/28 끝나고 3일 뒤 서버(push.js cleanOld)가 매시 정각에 지움 · 제보 답장은 남김
const goneTag = (a, e) => { if (!e.until || isAi(e)) return ''; const u = Date.parse(e.until + ':00+09:00'), left = u + 3 * 864e5 - Date.now(); if (!(Date.now() >= u)) return ''; return `<em class="ftag del">${left < 36e5 ? '곧 자동 삭제' : left < 864e5 ? Math.ceil(left / 36e5) + '시간 뒤 자동 삭제' : Math.ceil(left / 864e5) + '일 뒤 자동 삭제'}</em>`; };
const foldHead = (a, e, none, sub) => `<details class="card fold" data-fold="${esc(e.id)}" ${openC.has(e.id) ? 'open' : ''} ${foldHit(a, e) ? '' : 'hidden'}><summary><h3>${esc(e.title || none)}</h3><small>${esc(sub)}</small>${goneTag(a, e)}${foldTags(e)}</summary>${e.q ? `<p class="hint aiq"><b>${esc(e.qwho || '')} 물어본 것</b><br>${esc(e.q)}</p>` : ''}`;
document.addEventListener('toggle', e => { const k = e.target.dataset && e.target.dataset.fold; if (k) e.target.open ? openC.add(k) : openC.delete(k); }, true);
document.addEventListener('input', e => { if (e.target.id !== 'vq') return; vq[tab] = e.target.value.trim(); let any = false; document.querySelectorAll('[data-fold]:not([data-fold=attbase])').forEach(c => { const x = st[tab].find(y => y.id === c.dataset.fold), on = x && foldHit(tab, x); c.hidden = !on; any = any || on; }); $('#vnone').hidden = any; });
const md = d => `${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
// 1.0.11 (사용자 12/18) 운영실 퀘스트: 물건(최대 3가지)을 모아 오면 보상 — 이벤트 기간 동안 게임 새 부탁 맨 위(금색) · 마을마다 한 번
const aqBox = (e, i) => `<fieldset><legend>운영실 퀘스트 (물건을 비우면 없음)</legend><p class="hint w">이벤트 기간 동안 모든 마을 퀘스트 창 새 부탁 맨 위에 금색으로 떠요. 수락 → 가방에 있는 만큼 나눠서 [주기] → 다 채우면 보상. 마을마다 한 번, 기간이 끝나면 못 끝낸 것은 사라져요. 아이템 보상에 [공지]의 옷 만들기 글자(cloth:…)도 돼요.</p>${inp('events', i, 'aqTitle', '퀘스트 이름 (비우면 물건 이름으로)', 'text', 'maxlength="40"')}${inp('events', i, 'aqWho', '부탁하는 사람 (이장님 · 단비 · 만복)', 'text', 'maxlength="10"')}${[1, 2, 3].map(k => inp('events', i, 'aq' + k + 'Item', '모을 물건 ' + k + ' (이름으로 찾기)', 'text', 'list="items"') + inp('events', i, 'aq' + k + 'Count', '개수', 'number', 'min="0"')).join('')}${inp('events', i, 'aqGold', '보상 골드', 'number', 'min="0"')}${inp('events', i, 'aqGems', '보상 보석', 'number', 'min="0" max="300"')}${inp('events', i, 'aqItem', '보상 아이템 (이름으로 찾기)', 'text', 'list="gifts"')}${inp('events', i, 'aqCount', '아이템 개수', 'number', 'min="0"')}</fieldset>`;
// 1.0.11 (사용자 12/18) 옷 만들기: 옷 + 능력치별 강화 + 최대·남은 강화 횟수 → 'cloth:옷ID|이동,작업,체력,운반|최대|남은' 글자를 빈 아이템 칸에 넣음 (게임 ClothGift)
const clothBox = i => `<fieldset><legend>옷 만들기 (선물 칸에 넣기)</legend><p class="hint w">옷을 고르고 강화(한 능력치 0~5)·최대 강화 횟수(0 = 강화 불가, 비우면 옷 기본)·남은 횟수(비우면 최대와 같음)를 적은 뒤 [아이템 칸에 넣기]. 운영실 전용 옷: admin_cape · starlight · gold_rose</p><label>옷 (이름으로 찾기)<input type="text" id="cl_id_${i}" list="cloths"></label><label>이동 +<input type="number" id="cl_m_${i}" min="0" max="5" value="0"></label><label>작업 +<input type="number" id="cl_w_${i}" min="0" max="5" value="0"></label><label>체력 +<input type="number" id="cl_s_${i}" min="0" max="5" value="0"></label><label>운반 +<input type="number" id="cl_c_${i}" min="0" max="5" value="0"></label><label>최대 강화 횟수<input type="number" id="cl_x_${i}" min="0" max="20" placeholder="옷 기본"></label><label>남은 횟수<input type="number" id="cl_l_${i}" min="0" max="20" placeholder="최대와 같음"></label><button data-cloth="${i}">아이템 칸에 넣기</button></fieldset>`;
function clothSpec(i) {
  const v = k => ($('#cl_' + k + '_' + i) || {}).value, n = k => Math.max(0, Math.min(5, Math.floor(Number(v(k)) || 0)));
  const id = String(v('id') || '').trim();
  if (!cat.rows.some(r => r.t === 'cloth' && r.i === id)) return null;
  const st4 = [n('m'), n('w'), n('s'), n('c')], x = v('x'), l = v('l');
  let out = 'cloth:' + id;
  if (st4.some(Boolean) || x !== '' || l !== '') out += '|' + st4.join(',') + '|' + (x === '' ? '' : Math.max(0, Math.min(20, Math.floor(Number(x) || 0)))) + '|' + (l === '' ? '' : Math.max(0, Math.floor(Number(l) || 0)));
  return out;
}
function rows(title, list) {
  const top = Math.max(1, ...list.map(x => x[1])), sum = list.reduce((a, x) => a + x[1], 0) || 1;
  return `<section class="card ch1"><h3>${title}</h3>${list.map(([n, v]) => `<div class="hb"><span>${esc(n)}</span><i><s style="width:${v / top * 100}%"></s></i><b>${v}명 · ${Math.round(v / sum * 100)}%</b></div>`).join('')}</section>`;
}
// ---- 12/9 대시보드 (사용자 요청: 통계 사이트처럼 한눈에 + 카드마다 마지막 수집 시각)
const kst = t => new Date(new Date(t).getTime() + 9 * 36e5).toISOString();
const hm = t => { const k = kst(t), today = kst(Date.now()).slice(0, 10) === k.slice(0, 10); return (today ? '' : `${+k.slice(5, 7)}/${+k.slice(8, 10)} `) + k.slice(11, 16); };
const ago = t => { const m = Math.round((Date.now() - new Date(t).getTime()) / 6e4); return m < 1 ? '방금' : m < 60 ? m + '분 전' : m < 1440 ? Math.floor(m / 60) + '시간 전' : Math.floor(m / 1440) + '일 전'; };
const got = t => t ? `마지막 수집 ${hm(t)} (${ago(t)})` : '마지막 수집 시각은 서버 업데이트 뒤 나와요';
const isAuto = r => String(r.text).startsWith('[자동]');
const nowK = () => kst(Date.now()).slice(0, 16), live = e => e.from <= nowK() && nowK() < e.until;
const md2 = d => `${+d.slice(5, 7)}/${+d.slice(8, 10)}`;
const step = v => { if (v <= 1) return 1; const p = 10 ** Math.floor(Math.log10(v)), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; };
const hbar = (list, fmt) => { const top = Math.max(1, ...list.map(x => x[1])); return `<div class="bars">${list.map(([n, v, old]) => `<div class="${old ? 'old' : ''}"><span>${esc(n)}</span><i><s style="width:${v / top * 100}%"></s></i><span>${fmt(v)}</span></div>`).join('')}</div>`; };
// 최근 14일 접속·가입 선 그래프 (선 2개 = 범례 + 끝 숫자 · 올리면 그날 숫자)
function lineChart(days) {
  const V = innerWidth < 760 ? 360 : 600, L = 40, R = V - 14, T = 16, B = 186,   // 폰은 좁은 그림판 → 글자가 작아지지 않게
  n = days.length, st3 = step(Math.max(3, ...days.map(d => Math.max(d.a, d.n))) / 3), top = st3 * 3;
  const x = i => n > 1 ? L + (R - L) * i / (n - 1) : (L + R) / 2, y = v => B - (B - T) * v / top, pts = k => days.map((d, i) => `${x(i).toFixed(1)},${y(d[k]).toFixed(1)}`).join(' ');
  const tip = d => `${md2(d.d)}|${d.a}|${d.n}`, l = days[n - 1], w = n > 1 ? (R - L) / (n - 1) : R - L;
  const grid = [0, 1, 2, 3].map(j => `<line class="${j ? 'gl' : 'base'}" x1="${L}" x2="${R}" y1="${y(st3 * j)}" y2="${y(st3 * j)}"/><text x="${L - 8}" y="${y(st3 * j) + 4}" text-anchor="end">${(st3 * j).toLocaleString('ko-KR')}</text>`).join('');
  const lab = (k, c) => { const ya = y(l.a), yn = y(l.n), up = k === 'a' ? ya <= yn : yn < ya, yy = (k === 'a' ? ya : yn) + (up ? -8 : 16); return `<text class="${c}" x="${x(n - 1) - 6}" y="${Math.max(12, Math.min(B - 4, yy))}" text-anchor="end">${l[k]}</text>`; };
  return `<p class="ltip">${md2(l.d)} · 접속 <b>${l.a}명</b> · 새 가입 <b>${l.n}명</b></p>
    <svg class="lc" viewBox="0 0 ${V} 214" width="100%" role="img" aria-label="최근 ${n}일 접속과 새 가입">${grid}
    <polyline class="la" points="${pts('a')}"/><polyline class="lb" points="${pts('n')}"/>
    <line class="xh" x1="${x(n - 1)}" x2="${x(n - 1)}" y1="${T}" y2="${B}"/>
    <circle class="da" cx="${x(n - 1)}" cy="${y(l.a)}" r="4"/><circle class="db" cx="${x(n - 1)}" cy="${y(l.n)}" r="4"/>${lab('a', 'ta')}${lab('n', 'tb')}
    <text x="${L}" y="206">${md2(days[0].d)}</text>${n > 2 ? `<text x="${x(Math.floor((n - 1) / 2))}" y="206" text-anchor="middle">${md2(days[Math.floor((n - 1) / 2)].d)}</text>` : ''}<text x="${R}" y="206" text-anchor="end">오늘</text>
    ${days.map((d, i) => `<rect data-pt="${tip(d)}" data-x="${x(i)}" data-ya="${y(d.a)}" data-yn="${y(d.n)}" x="${x(i) - w / 2}" y="0" width="${w}" height="${B}" fill="transparent"/>`).join('')}</svg>`;
}
function pt(e) {   // 선 그래프: 올리거나 누른 날로 세로선·점·글자 옮기기
  const r = e.target.closest && e.target.closest('[data-pt]'); if (!r) return;
  const g = r.ownerSVGElement, [d, a, n] = r.dataset.pt.split('|'), X = r.dataset.x;
  g.querySelector('.xh').setAttribute('x1', X); g.querySelector('.xh').setAttribute('x2', X);
  g.querySelector('.da').setAttribute('cx', X); g.querySelector('.da').setAttribute('cy', r.dataset.ya);
  g.querySelector('.db').setAttribute('cx', X); g.querySelector('.db').setAttribute('cy', r.dataset.yn);
  g.closest('.card').querySelector('.ltip').innerHTML = `${esc(d)} · 접속 <b>${esc(a)}명</b> · 새 가입 <b>${esc(n)}명</b>`;
}
// 12/9 비공개 테스트 현황 (서버 teststatus가 구글·애플에 직접 물어봄, 10분마다)
const TRACK = { alpha: '비공개 테스트', internal: '내부 테스트', beta: '공개 테스트', production: '정식 출시' }, GST = { completed: '배포 완료', inProgress: '단계적 배포 중', draft: '초안', halted: '중지됨' };
const BST = { READY_FOR_BETA_TESTING: '테스트 가능', IN_BETA_TESTING: '테스트 중', WAITING_FOR_BETA_REVIEW: '심사 대기', IN_BETA_REVIEW: '심사 중', BETA_REJECTED: '거절됨', BETA_APPROVED: '승인됨', PROCESSING: '처리 중', MISSING_EXPORT_COMPLIANCE: '수출 규정 답 필요', EXPIRED: '만료', READY_FOR_BETA_SUBMISSION: '제출 전', PROCESSING_EXCEPTION: '처리 실패' };
const AST = { WAITING_FOR_REVIEW: ['심사 대기', 0], IN_REVIEW: ['심사 중', 0], PENDING_DEVELOPER_RELEASE: ['승인 · 출시 대기', 1], READY_FOR_SALE: ['출시됨', 0], READY_FOR_DISTRIBUTION: ['출시됨', 0], REJECTED: ['거절됨', 1], METADATA_REJECTED: ['정보 거절됨', 1], DEVELOPER_REJECTED: ['제출 취소함', 0], PREPARE_FOR_SUBMISSION: ['제출 준비', 0], PROCESSING_FOR_DISTRIBUTION: ['출시 처리 중', 0] };
function testCard() {
  const t = tests, row = (l, v, w) => `<div class="tr"><span>${l}</span><span class="tag ${w ? 'w' : ''}">${esc(v)}</span></div>`;
  if (!t) return `<div class="card tests"><h3>비공개 테스트</h3><p class="hint">현황을 받지 못했어요.</p><button id="tfresh">다시 받기</button></div>`;
  const g = (t.google || []).map(x => x.releases.map(r => row(`${TRACK[x.track] || x.track} <small>구글</small>`, `${r.name}${r.codes.length ? ' (' + r.codes.join(',') + ')' : ''} · ${GST[r.status] || r.status}`, r.status === 'halted')).join('')).join('');
  const a = t.apple, b = a && a.builds && a.builds[0], st = a && a.store && a.store[0], as = st && (AST[st.state] || [st.state, 0]);
  return `<div class="card tests"><h3>비공개 테스트 <small>${t.apple ? '스토어에서 직접' : '구글 플레이에서 직접'}</small></h3>
    ${g || row('구글 플레이', t.googleError ? '못 읽음' : '출시 없음', !!t.googleError)}
    ${a ? (b ? row('TestFlight <small>애플</small>', `${b.ver} (${b.build}) · ${BST[b.external] || BST[b.internal] || b.processing}`, b.external === 'BETA_REJECTED') : '') + (a.testers != null ? row('TestFlight 테스터', a.testers + '명') : '') + (st ? row('앱스토어 ' + esc(st.ver), as[0], as[1]) : '') : t.appleError && t.appleError !== '열쇠 없음' ? row('애플', '못 읽음', true) : ''}
    <div class="when">${t.at ? got(t.at) : ''} · <button id="tfresh" class="lk" ${testBusy ? 'disabled' : ''}>${testBusy ? '받는 중…' : '지금 다시 받기'}</button></div></div>`;
}
function dash() {
  const s = stats && stats.stats, at = (stats && stats.at) || {}, P = srv.pub ? pub : null;
  const openN = reports.filter(r => !done.has(r.id) && !isAuto(r)).length, autoN = reports.filter(r => !done.has(r.id) && isAuto(r)).length;
  const lastRep = reports.reduce((m, r) => Math.max(m, new Date(r.at).getTime() || 0), 0);
  const go = (t, label, tag, warn) => `<button data-tab="${t}"><span>${label}</span><span class="tag ${warn ? 'w' : ''}">${esc(tag)}</span></button>`;
  const ns = pub.notices.filter(live), es = pub.events.filter(live), se = pub.settings;
  const alerts = `<div class="card alerts"><h3>지금 확인할 것</h3>
    ${go('reports', '📮 안 본 제보', openN + '개', openN > 0)}${go('reports', '🤖 안 본 자동 보고', autoN + '개', false)}
    ${se.maintenance ? go('settings', '🛠 점검 중 (운영자만 들어옴)', '켜짐', true) : ''}
    ${ns.length ? ns.slice(0, 3).map(e => go('notices', '📢 ' + esc(e.title || '제목 없는 공지'), '~' + md2(e.until) + (e.to ? ' · 한 사람' : ''), false)).join('') : go('notices', '📢 진행 중 공지', '없음', false)}
    ${es.length ? es.map(e => go('events', '🎉 ' + esc(e.title || '이름 없는 이벤트'), '~' + md2(e.until), false)).join('') : go('events', '🎉 진행 중 이벤트', '없음', false)}
    ${go('settings', '🛠 최소 버전', se.minAndroid || se.minIos ? `안드 ${se.minAndroid || '—'} · 아이폰 ${se.minIos || '—'}` : '없음', false)}
    ${se.off.length ? go('settings', '🚫 닫아 둔 기능', se.off.length + '개', true) : ''}
    ${go('values', '🔧 서버에서 바꿔 둔 값', Object.keys(pub.values).length + '개', false)}
    ${diff() ? go('values', '✏️ 아직 적용 안 한 것', diff() + '개', true) : ''}
    <div class="when">${P ? `운영실 적용 ${hm(srv.pub.at)} (${ago(srv.pub.at)})` : '아직 운영실에서 적용한 것이 없어요'}</div></div>`;
  // 제보 최근 7일 종류별
  const wk = Date.now() - 7 * 864e5, rk = {};
  for (const r of reports) if (new Date(r.at).getTime() >= wk) { const k = isAuto(r) ? '자동 보고' : KIND[r.kind] || r.kind; rk[k] = (rk[k] || 0) + 1; }
  const repCard = `<div class="card"><h3>제보 <small>최근 7일 종류별</small></h3>${Object.keys(rk).length ? hbar(Object.entries(rk).sort((a, b) => (a[0] === '자동 보고') - (b[0] === '자동 보고') || b[1] - a[1]).map(([k, v]) => [k, v, k === '자동 보고']), v => v + '개') : '<p class="hint">최근 7일 제보가 없어요.</p>'}<div class="when">${lastRep ? `가장 최근 제보 ${hm(lastRep)} (${ago(lastRep)})` : '제보 없음'}</div></div>`;
  if (!stats || !s) return `<div class="grid g2"><div class="card"><h3>이용 현황</h3><p class="hint">${!stats ? '현황을 받지 못했어요. 새로고침해 주세요.' : '아직 기록이 없어요.'}</p></div>${alerts}</div><div class="grid g3">${testCard()}${repCard}</div>`;
  const dayAt = n => new Date(Date.parse(stats.today) - n * 864e5).toISOString().slice(0, 10), get = d => ({ d, n: 0, a: 0, r1: 0, r7: 0, ...s.days[d] });
  const first = Object.keys(s.days).sort()[0], days = []; for (let i = 29; i >= 0; i--) if (dayAt(i) >= first) days.push(get(dayAt(i)));
  const t = get(dayAt(0)), y = get(dayAt(1)), sa = at.stats;
  const delta = (a, b) => a === b ? '<div class="d">어제와 같아요</div>' : `<div class="d ${a > b ? 'up' : 'dn'}">${a > b ? '▲' : '▼'} 어제보다 ${a > b ? '+' : '−'}${Math.abs(a - b)}</div>`;
  const back = (k, n) => { const c = days.filter(d => d.d < dayAt(n)).slice(-7), all = c.reduce((a, d) => a + d.n, 0), came = c.reduce((a, d) => a + d[k], 0); return all ? [Math.round(came / all * 100) + '%', `${all}명 중 ${came}명`] : ['—', `가입 ${n + 1}일 뒤부터 나와요`]; };
  const r1 = back('r1', 1), r7 = back('r7', 7), os = s.os || {}, osAll = Object.values(os).reduce((a, v) => a + v, 0) || 1;
  const osTxt = Object.entries(os).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${{ android: '안드', ios: '아이폰', pc: 'PC' }[k] || k} ${Math.round(v / osAll * 100)}%`).join(' · ');
  const kpi = (l, v, d, w) => `<div class="card kpi"><small>${l}</small><div class="v">${v}</div>${d}<div class="when">${w}</div></div>`;
  const kpis = `<div class="grid kpis">${kpi('오늘 접속', t.a.toLocaleString('ko-KR') + '명', delta(t.a, y.a), got(sa))}${kpi('오늘 새 가입', t.n.toLocaleString('ko-KR') + '명', delta(t.n, y.n), got(sa))}${kpi('다음 날 다시 옴', r1[0], `<div class="d">${r1[1]}</div>`, '최근 7일 가입자 기준')}${kpi('7일 뒤 다시 옴', r7[0], `<div class="d">${r7[1]}</div>`, '8일 넘은 가입자 중 최근 7일')}${kpi('전체 가입자', s.total.toLocaleString('ko-KR') + '명', `<div class="d">${osTxt || '—'}</div>`, got(sa))}</div>`;
  const d14 = days.slice(-14);
  const chart = `<div class="card"><h3>날짜별 접속·가입 <small>최근 ${d14.length}일</small></h3><div class="legend"><span><i class="ka"></i>접속</span><span><i class="kb"></i>새 가입</span></div>${lineChart(d14)}<div class="when">${got(sa)}</div>
    <details><summary>표로 보기</summary><table><tr><th>날짜</th><th>새 가입</th><th>접속</th><th>다음 날 옴</th><th>7일 뒤 옴</th></tr>${days.slice().reverse().map(d => `<tr><td>${md(d.d)}</td><td>${d.n}</td><td>${d.a}</td><td>${d.r1}</td><td>${d.r7}</td></tr>`).join('')}</table></details></div>`;
  // 앱 버전: 최신 하나 + 그 전 (옛 버전이 얼마나 남았나)
  const vs = Object.entries(s.ver || {}).sort((a, b) => b[0].localeCompare(a[0], 'en', { numeric: true })), vAll = vs.reduce((a, x) => a + x[1], 0) || 1;
  const vl = vs.slice(0, 3).map(([k, v], i) => [k, v, i > 0]); if (vs.length > 3) vl.push(['그 전', vs.slice(3).reduce((a, x) => a + x[1], 0), true]);
  const verCard = `<div class="card"><h3>앱 버전 <small>옛 버전이 얼마나 남았나</small></h3>${hbar(vl, v => Math.round(v / vAll * 100) + '%')}<div class="when">사람마다 마지막 접속 기준 · ${got(sa).replace('마지막 수집 ', '')}</div></div>`;
  const hg = [['시작 전', 0, 0], ['1~2', 1, 2], ['3~5', 3, 5], ['6~9', 6, 9], ['10+', 10, 999]].map(([l, lo, hi]) => [l, Object.entries(s.hall || {}).reduce((a, [k, v]) => a + (+k >= lo && +k <= hi ? v : 0), 0)]);
  const hallCard = `<div class="card"><h3>마을 단계 <small>회관 단계 합</small></h3>${hbar(hg, v => v.toLocaleString('ko-KR') + '명')}<div class="when">${got(sa)}</div></div>`;
  const er = errView().replace('</section>', `<div class="when">${got(at.errors)}</div></section>`), fu = funnelView();
  return `${kpis}<div class="grid g2">${chart}${alerts}</div><div class="grid g3">${testCard()}${verCard}${hallCard}${repCard}</div>
    <h3 class="gh">자세히</h3><div class="grid g2b">${er}${fu ? fu.replace('</section>', `<div class="when">${got(at.funnel)}</div></section>`) : ''}</div>`;
}
// 12/11 값·글 '바꾼 기록': 적용할 때마다 남은 것(서버 hist, 최근 10번) — 바로 앞 것과 달라진 줄만
// 요약(notes)에 안 나오는 것: 점검 칸(최소 버전 등) · 같은 공지·이벤트의 글 고침
function extra(a, b) {
  if (!b) return [];
  const SN = { maintenance: '점검 중', minAndroid: '안드로이드 최소 버전', minIos: '아이폰 최소 버전', testMin: '테스터 최소 버전', maintenanceText: '점검 안내 글' }, out = [];
  for (const k in SN) if (J(a.settings[k]) !== J(b.settings[k])) out.push(`${SN[k]} ${b.settings[k] === '' || b.settings[k] == null ? '없음' : b.settings[k]} → ${a.settings[k] === '' || a.settings[k] == null ? '없음' : a.settings[k]}`);
  for (const [k, n] of [['notices', '공지'], ['events', '이벤트']]) { const m = new Map(b[k].map(x => [x.id, J(x)])); for (const x of a[k]) if (m.has(x.id) && m.get(x.id) !== J(x)) out.push(`${n} '${x.title || '제목 없음'}' 고침`); }
  return out;
}
function histCard() {
  if (!srv.pub) return '';
  const all = [{ at: srv.pub.at, state: srv.pub.state }].concat(srv.hist || []);
  if (!histC || histC.src !== srv) {
    const notes = all.map(x => { try { return LiveCore.compile(cat, fill(x.state), 1).notes; } catch (e) { return []; } });
    histC = { src: srv, rows: all.slice(0, Math.max(1, all.length - 1)).map((x, i) => { const p = notes[i + 1] || []; return { at: x.at, lines: notes[i].filter(n => !p.includes(n)).concat(p.filter(n => !notes[i].includes(n)).map(n => '빠짐: ' + n), extra(fill(x.state), all[i + 1] ? fill(all[i + 1].state) : null)) }; }) };
  }
  const rows = histC.rows, sum = l => l.length ? esc(l.slice(0, 2).join(' · ')) + (l.length > 2 ? ` <small class="in">외 ${l.length - 2}개</small>` : '') : '바뀐 것 없음';
  return `<section class="card hist"><h3>바꾼 기록 <small class="in">최근 ${rows.length}번 · 맨 위가 지금 게임에 적용된 것</small></h3>${rows.map(r => `<div class="hr"><span>${r.at ? hm(r.at) : '?'}</span>${r.lines.length > 2 ? `<details><summary>${sum(r.lines)}</summary><ul>${r.lines.slice(0, 80).map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : `<span>${sum(r.lines)}</span>`}</div>`).join('')}${srv.back ? '<div class="acts"><button id="back">바로 전으로 되돌리기</button></div>' : ''}</section>`;
}
// 12/11 이벤트·공지 기간 막대: 오늘 앞 3일 ~ 뒤 11일 · 진행 중 초록 · 예약 연갈색 · 끝남 회색 · 빨간 선 = 지금
function timeline(list, title) {
  if (!list.length) return '';
  const now = Date.now(), d0 = now - 3 * 864e5, d1 = now + 11 * 864e5, sp = d1 - d0, t = x => new Date((x || '') + ':00+09:00').getTime();
  const pc = v => Math.max(0, Math.min(100, (v - d0) / sp * 100)), np = pc(now);
  const ticks = [0, 3, 7, 11].map(o => { const k = kst(now + o * 864e5); return `<span style="left:${pc(now + o * 864e5)}%">${o ? md2(k.slice(0, 10)) : '오늘'}</span>`; }).join('');
  return `<section class="card tl"><h3>${title} <small class="in">오늘 앞뒤 2주</small></h3>${list.map(e => { const a = t(e.from), b = t(e.until), c = !(a < b) ? 'bad' : b <= now ? 'end' : a > now ? 'wait' : 'on', l = pc(a), r = pc(b); return `<div class="tr2"><span title="${esc(e.title)}">${esc(e.title || '이름 없음')}</span><div class="trk">${r > l ? `<s class="${c}" style="left:${l}%;width:${r - l}%"></s>` : ''}<b class="now" style="left:${np}%"></b></div></div>`; }).join('')}<div class="tr2"><span></span><div class="ax">${ticks}</div></div></section>`;
}
// 1.0.13 [놀이마당] 이번 주·다음 주 보상 + 이번 주 순위 (서버 arcade.js admin_top·admin_remove)
let play = null, playErr = '', playBusy = false, playGame = 'box';
const PLAY = LiveCore.PLAY_NAMES;
async function loadPlay() {
  if (playBusy) return; playBusy = true; playErr = '';
  try { play = await call('arcade', { action: 'admin_top' }); } catch (e) { playErr = e.message; }
  playBusy = false; if (tab === 'arcade') render();
}
const playWk = i => LiveCore.playWeek() + i;
const playOf = i => LiveCore.playTiers(st.arcade.w, playWk(i));
const playEdit = (i, fn) => { const t = playOf(i); fn(t); st.arcade.w[playWk(i)] = t; touch(); };
const playRange = (ts, n) => { const from = n ? ts[n - 1].to + 1 : 1; return ts[n].to ? (from < ts[n].to ? `${from}~${ts[n].to}등` : `${ts[n].to}등`) : '참가한 모두'; };
// 1.1 그 주에 여는 세 게임: 안 고르면 저절로(무작위, 지난주와 많아야 하나 겹침), 누르면 직접 고르기
function playPickRow(i) {
  const wk = playWk(i), own = st.arcade.g[wk], now = Array.isArray(own) ? own : LiveCore.playGames(st.arcade.g, wk);
  return `<h4>여는 게임 <small class="in">${own ? (now.length === 3 ? '직접 고름' : `셋을 골라 주세요 (지금 ${now.length}개)`) : '저절로 정해짐'}</small></h4><div class="chips">${Object.entries(PLAY).map(([k, n]) => `<button data-ptpick="${i}.${k}" aria-pressed="${now.includes(k)}">${n}</button>`).join('')}${own ? `<button class="lk" data-ptauto="${i}">저절로 정하기</button>` : ''}</div>${i ? '' : '<p class="hint">이번 주 게임을 도중에 바꾸면, 뺀 게임은 새로 못 하지만 지금까지의 순위 보상은 월요일에 그대로 나가요.</p>'}`;
}
function playCard(i) {
  const ts = playOf(i), wk = playWk(i), own = Array.isArray(st.arcade.w[wk]), cnt = i || !play ? '' : ` · 참가 ${Math.max(...play.list.filter(x => x.week === wk).map(x => x.n), 0)}마을`;
  const num = (n, f, v, l) => `<input type="number" inputmode="numeric" min="0" data-pt="${i}.${n}.${f}" value="${esc(v || (f === 'gems' ? 0 : ''))}" aria-label="${l}">`;
  const it = (n, f, v) => `<input type="text" list="refitems" data-pt="${i}.${n}.${f}" value="${esc(v)}" placeholder="없음" aria-label="아이템"><small>${esc(v ? itemName(v) : '')}</small>`;
  const titles = cat.rows.filter(r => r.i.startsWith('title:')).map(r => [r.i.slice(6), r.n.replace('칭호 ', '')]);
  const rows = ts.map((t, n) => `<tr><td>${t.to ? `<span class="prk">${n ? ts[n - 1].to + 1 : 1} ~ ${num(n, 'to', t.to, '몇 등까지')}등</span>` : '참가한 모두'}</td><td>${num(n, 'gems', t.gems, '보석')}</td><td>${it(n, 'item', t.item)}</td><td>${num(n, 'count', t.count, '개수')}</td><td>${it(n, 'item2', t.item2)}</td><td>${num(n, 'count2', t.count2, '개수')}</td><td><select data-pt="${i}.${n}.title" aria-label="칭호"><option value="">없음</option>${titles.map(([v, l]) => `<option value="${esc(v)}" ${v === t.title ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></td><td>${ts.length > 1 ? `<button class="lk" data-ptdel="${i}.${n}">빼기</button>` : ''}</td></tr>`).join('');
  return `<section class="card"><h3>${i ? '다음 주' : '이번 주'} <small class="in">${LiveCore.playDates(wk)}${cnt}</small></h3>${playPickRow(i)}<div class="tw"><table class="vt pt"><thead><tr><th>순위</th><th>보석</th><th>아이템 1</th><th>개수</th><th>아이템 2</th><th>개수</th><th>칭호</th><th></th></tr></thead><tbody>${rows}</tbody></table></div><p class="hint">${i ? (own ? '월요일 0시부터 이 보상으로 바뀌어요. 플레이어에게는 그때부터 보여요.' : '아직 따로 정하지 않아서 이번 주와 똑같이 나가요.') : '이번 주 보상을 바꾸면 플레이어 화면에도 바로 바뀌어요. 줄이면 불만이 생길 수 있어요.'}</p><div class="chips"><button data-ptadd="${i}">순위 구간 더하기</button>${i ? '<button data-ptcopy="1">이번 주 보상 그대로 가져오기</button>' : ''}<button data-ptprev="${i}">플레이어 화면 미리 보기</button></div></section>`;
}
function playTop() {
  const g = play && play.list.find(x => x.week === play.week && x.game === playGame), sec = s => s >= 60 ? `${Math.floor(s / 60)}분 ${s % 60}초` : `${s}초`;
  const body = playErr ? `<p class="bad">${esc(playErr)}</p>` : !play ? '<p class="hint">순위를 받는 중…</p>' : !g || !g.rows.length ? '<p class="hint">아직 이번 주 기록이 없어요.</p>' :
    `<div class="tw"><table class="vt"><thead><tr><th>순위</th><th>마을</th><th>점수</th><th>플레이 시간</th><th></th></tr></thead><tbody>${g.rows.map((r, n) => `<tr><td>${n + 1}</td><td>${esc(r.name || r.code || r.id.slice(0, 8))}</td><td>${r.score.toLocaleString()}</td><td>${sec(r.secs)}</td><td><button data-ptout="${esc(r.id)}">기록 빼기</button></td></tr>`).join('')}</tbody></table></div>${g.x ? `<p class="hint">이번 주에 뺀 기록 ${g.x}개</p>` : ''}`;
  return `<section class="card"><h3>이번 주 순위 <small class="in">이상한 점수는 여기서 빼요</small></h3><div class="chips">${Object.entries(PLAY).map(([k, n]) => `<button data-ptgame="${k}" aria-pressed="${k === playGame}">${n}</button>`).join('')}<button id="ptfresh">다시 받기</button></div>${body}</section>`;
}
const views = {
  arcade() {
    if (!play && !playErr) loadPlay();
    const dl = `<datalist id="refitems">${cat.rows.filter(x => ['item', 'crop', 'facility', 'gift'].includes(x.t) && !x.i.startsWith('title:')).map(x => `<option value="${esc(x.i)}">${esc(x.n)}</option>`).join('')}<option value="boost_ticket">힘내기 30분 이용권</option></datalist>`;
    return `<p class="hint">여섯 게임 중 셋이 매주 열리고(지난주 게임은 많아야 하나만 다시) 랭킹은 게임마다 따로예요. 1.0.14까지의 앱에는 처음 세 게임이 늘 열려요. 보상도 게임마다 따로 나가요 — 세 게임 모두 1등이면 1등 보상을 세 번 받아요(칭호는 한 번).<br>매주 월요일 0시에 '다음 주'가 '이번 주'로 넘어가요. 다음 주를 안 정하면 이번 주와 똑같이 나가요.</p>${dl}${playCard(0)}${playCard(1)}${playTop()}`;
  },
  dash,
  reports() {   // 12/11 개편(시안): 위 칩(안 본 것·처리한 것·모두 / 종류) · 종류 꼬리표 · 자동 보고는 같은 글끼리 한 줄
    const akey = r => String(r.text).split('\n')[0].replace(/^\[자동\]\s*/, '').split(/[\d·:(]/)[0].trim().slice(0, 40) || '자동 보고';   // 숫자 앞 낱말끼리 (예: 느린 접속)
    const kindOf = r => isAuto(r) ? 'auto' : ['bug', 'inconvenience', 'idea'].includes(r.kind) ? r.kind : 'report';
    const KN = { bug: '버그', inconvenience: '불편', idea: '요청', report: '신고', auto: '자동 보고' };
    const inF = r => rf === 'all' || (rf === 'done') === done.has(r.id), openN = reports.filter(r => !done.has(r.id) && !isAuto(r)).length;
    const cnt = k => reports.filter(r => kindOf(r) === k && inF(r)).length;
    const base = reports.filter(r => inF(r) && (!rk || kindOf(r) === rk)), hand = base.filter(r => !isAuto(r)).slice(0, 100);
    const gm = new Map(); for (const r of base.filter(isAuto)) { const k = akey(r); if (!gm.has(k)) gm.set(k, []); gm.get(k).push(r); }
    agroups = [...gm.values()].sort((a, b) => b.length - a.length);
    const last = reports.reduce((m, r) => Math.max(m, new Date(r.at).getTime() || 0), 0);
    const chip = (attr, v, cur, label) => `<button data-${attr}="${v}" aria-pressed="${cur === v}">${label}</button>`;
    const tag = r => `<span class="tag k-${kindOf(r)}">${esc(KIND[r.kind] || r.kind)}</span>`;
    const card = r => `<article class="rep ${r.hasShot ? '' : 'no'} ${done.has(r.id) ? 'ok' : ''}">${r.hasShot ? `<button class="shot" data-shot="${esc(r.id)}" aria-label="사진 크게 보기">사진 받는 중</button>` : ''}<div><b>${tag(r)} ${esc(r.village || '이름 없는 마을')}</b><small>${esc(when(r.at))}${r.version ? ' · ' + esc(r.version) : ''}${r.device ? ' · ' + esc(r.device) : ''}${r.level ? ' · Lv ' + esc(r.level) : ''}</small><p>${esc(r.text)}</p>${r.target && r.kind === 'village_desc' ? `<button data-descdel="${esc(r.id)}">소개 글 지우기</button>` : ''}${r.target && r.kind === 'sign_text' ? `<button data-signdel="${esc(r.id)}">전광판 글 지우기</button>` : ''}${r.photo && r.kind === 'photo' ? `<button data-photodown="${esc(r.photo)}">사진 내리기</button> <button data-photoup="${esc(r.photo)}">다시 보이기</button> ` : ''}${r.target && (r.kind === 'village_name' || r.kind === 'worker_name') ? `<button data-rename="${esc(r.id)}">${r.kind === 'village_name' ? '마을 이름 바꾸기' : '일꾼 이름 바꾸기'}</button> ` : ''}<button data-done="${esc(r.id)}">${done.has(r.id) ? '안 본 것으로' : '처리함'}</button></div></article>`;
    const range = a => { const t = a.map(r => new Date(r.at).getTime()).sort((x, y) => x - y); return t.length > 1 ? `${hm(t[0])} ~ ${hm(t[t.length - 1])}` : hm(t[0]); };
    const vers = a => { const v = [...new Set(a.map(r => r.version).filter(Boolean))].sort(); return v.length ? ' · ' + (v.length > 1 ? `${v[0]}~${v[v.length - 1]}` : v[0]) : ''; };
    const gcard = (a, i) => `<article class="rep no grp ${a.every(r => done.has(r.id)) ? 'ok' : ''}"><div><b><span class="tag k-auto">자동 보고</span> ${esc(akey(a[0]))} <em class="cnt">${a.length}</em></b><small>${esc(range(a))} · 기기 ${new Set(a.map(r => r.device || r.village)).size}대${esc(vers(a))}</small><details><summary>하나씩 보기</summary><ul>${a.slice(0, 50).map(r => `<li>${esc(when(r.at))} · ${esc(r.village || '이름 없는 마을')}${r.device ? ' · ' + esc(r.device) : ''}<br>${esc(r.text)}</li>`).join('')}</ul></details>${a.some(r => !done.has(r.id)) ? `<button data-donegrp="${i}">모두 처리함</button>` : ''}</div></article>`;
    return `<p class="hint">${last ? `가장 최근 제보 ${hm(last)} (${ago(last)})` : '아직 제보가 없어요'}</p><div class="chips">${chip('rf', 'open', rf, `안 본 것 ${openN}`)}${chip('rf', 'done', rf, '처리한 것')}${chip('rf', 'all', rf, '모두')}</div><div class="chips">${chip('rk', '', rk, '종류 모두')}${['bug', 'inconvenience', 'idea', 'report', 'auto'].map(k => chip('rk', k, rk, `${KN[k]} ${cnt(k)}`)).join('')}</div>` +
      ((hand.map(card).join('') + agroups.map(gcard).join('')) || '<p>여기에 해당하는 제보가 없어요.</p>');
  },
  values: () => `<div class="bar two"><input id="q" type="search" placeholder="밀, 은행, 출석… 이름으로 찾기" aria-label="찾기" value="${esc(q)}"></div><div class="seg" role="group" aria-label="보기"><button data-only="1" aria-pressed="${only}">바뀐 값만 ${Object.keys(st.values).length}</button><button data-only="" aria-pressed="${!only}">전체</button></div>${only || q ? '' : `<div class="chips">${Object.entries(cat.tables).filter(([k]) => k !== 'gift').map(([k, t]) => `<button data-tb="${k}" aria-pressed="${k === table}">${esc(t.name)}</button>`).join('')}</div>`}${!only && !q && hasLong(table) ? `<div class="seg" role="group" aria-label="칸"><button data-vm="num" aria-pressed="${vmode === 'num'}">숫자</button><button data-vm="text" aria-pressed="${vmode === 'text'}">이름·설명·대사</button></div>` : ''}<details class="hd2"><summary>도움말</summary><p class="hint">칸을 고치면 주황색이 되고 아래에 원래 값이 나와요. 칸을 비우면 원래 값으로 돌아가요. 가공품 값은 작물 값을 자동으로 따라가요.</p></details><div id="list"></div>${histCard()}`,
  events: () => `${srv.pre && srv.pre.state ? `<p class="hint">[나에게만 먼저] ${when(srv.pre.at)}에 저장한 것이 있어요 <button id="loadpre" class="lk">그대로 불러오기</button></p>` : ''}<p class="hint">시간은 한국 시간이에요. 이벤트가 끝나면 값이 저절로 돌아와요.</p><datalist id="items">${cat.rows.filter(r => ['item', 'crop', 'gift'].includes(r.t)).map(r => `<option value="${esc(r.i)}">${esc(r.n)}</option>`).join('')}</datalist><datalist id="gifts">${cat.rows.filter(r => ['item', 'crop', 'gift', 'facility'].includes(r.t)).map(r => `<option value="${esc(r.i)}">${esc(r.n)}</option>`).join('')}<option value="boost_ticket">힘내기 30분 이용권</option></datalist><datalist id="auccur"><option value="gold">골드</option><option value="gems">보석</option>${cat.rows.filter(r => ['item', 'crop'].includes(r.t)).map(r => `<option value="${esc(r.i)}">${esc(r.n)}</option>`).join('')}</datalist>${foldBar('events')}${timeline(st.events.filter(e => phase('events', e) === evf.events), '이벤트 기간')}<h2>이벤트 ${st.events.length ? `<small>${st.events.length}개</small>` : ''}</h2>${st.events.map((e, i) => `${foldHead('events', e, '이름 없는 이벤트', span(e))}<fieldset><legend>기본</legend>${inp('events', i, 'title', '이름 (로비에 보여요)', 'text', 'maxlength="30"')}${inp('events', i, 'from', '시작', 'datetime-local')}${inp('events', i, 'until', '끝', 'datetime-local')}<label class="ck"><input type="checkbox" data-a="events" data-i="${i}" data-f="push" ${e.push === false ? '' : 'checked'}>시작할 때 폰 알림 (모두에게 '${esc(e.title || '이벤트')} 시작!')</label></fieldset>${newsBox('events', i)}<fieldset><legend>효과</legend>${inp('events', i, 'cropMult', '작물 파는 값 배율 (1 = 그대로)', 'number', 'min="0.1" max="5" step="0.1"')}</fieldset><fieldset><legend>출석 보상 (0 = 7일 표 그대로)</legend>${inp('events', i, 'attGems', '평소 보석', 'number', 'min="0"')}${inp('events', i, 'attWeek', '7일째 보석', 'number', 'min="0"')}${inp('events', i, 'attItem', '선물 아이템 (이름으로 찾기)', 'text', 'list="items"')}${inp('events', i, 'attCount', '선물 개수', 'number', 'min="0" max="99"')}</fieldset>${togBox(e, i)}<fieldset><legend>놀이마당 첫 도전 (비우면 없음)</legend><p class="hint w">기간 안에 게임마다 처음 한 판을 끝내면 보석이 우체통으로 가요. 한 사람이 게임마다 한 번만 받아요. 앱 1.0.13부터.</p>${inp('events', i, 'playGems', '게임마다 줄 보석', 'number', 'min="0" max="50"')}</fieldset>${aucBox(e, i)}${aqBox(e, i)}<button data-del="events" data-i="${i}">이벤트 지우기</button></details>`).join('')}<button id="add" class="go">+ 이벤트 만들기</button>${attBase()}`,
  villages: () => villView(),
  play: () => playView(),
  testers: () => testView(),
  balance: () => balView(),
  players: () => `<p class="hint">설정 화면의 문의 ID나 친구 코드(마을이름#1234)로 찾아요. 선물은 [공지]에서 '받는 사람'에 ID를 넣어 보내요.</p><div class="bar"><input id="pq" type="search" placeholder="문의 ID 또는 마을이름#1234" aria-label="플레이어 찾기"><button id="find" class="go">찾기</button></div>${findMsg ? `<p class="bad">${esc(findMsg)}</p>` : ''}${found ? `<div class="tiles">${[['마을', found.village || found.code || '—'], ['레벨', 'Lv ' + found.lv], ['평원 회관', (found.hall || 0) + '단계'], ['사막 회관', found.dh ? found.dh + '단계' : '—'], ['골드', found.gold >= 0 ? Number(found.gold).toLocaleString('ko-KR') + 'G' : '— (1.0.1부터)'], ['보석', found.gems], ['마지막 접속', found.last || '—'], ['처음 접속', found.first || '—'], ['앱 버전', (found.ver || '—') + ' · ' + (found.os || '')], ['튜토리얼', found.funnel + '번째 메인']].map(([l, v]) => `<div><small>${esc(l)}</small><b>${esc(v)}</b></div>`).join('')}</div><p class="hint">ID: ${esc(found.id)}</p><button data-gift="${esc(found.id)}">이 사람에게 선물 공지 쓰기</button> <button data-rename-p="${esc(found.id)}">마을 이름 바꾸기</button>` : ''}`,
  notices: () => pushBox() + `${srv.pre && srv.pre.state ? `<p class="hint">[나에게만 먼저] ${when(srv.pre.at)}에 저장한 것이 있어요 <button id="loadpre" class="lk">그대로 불러오기</button></p>` : ''}<p class="hint">모든 유저에게 보여요(받는 사람을 적으면 그 사람만). 선물은 한 사람이 한 번만 받아요. [나에게만 먼저]로 먼저 확인하세요.</p>${foldBar('notices')}${timeline(st.notices.filter(e => phase('notices', e) === evf.notices), '공지 기간')}<datalist id="items">${cat.rows.filter(r => ['item', 'crop', 'facility', 'gift'].includes(r.t)).map(r => `<option value="${esc(r.i)}">${esc(r.n)}</option>`).join('')}<option value="boost_ticket">힘내기 30분 이용권</option></datalist><datalist id="cloths">${cat.rows.filter(r => r.t === 'cloth').map(r => `<option value="${esc(r.i)}">${esc(r.n)}</option>`).join('')}</datalist>${st.notices.map((e, i) => `${foldHead('notices', e, '제목 없는 공지', `${span(e)} · ${e.to ? '한 사람에게' : '모두에게'} · 받은 사람 ${Number((srv.claims || {})['d_' + e.id] || 0)}명`)}<fieldset><legend>글</legend>${inp('notices', i, 'title', '제목', 'text', 'maxlength="30"')}${inp('notices', i, 'text', '글', 'area', 'maxlength="300"')}</fieldset><fieldset><legend>기간</legend>${inp('notices', i, 'from', '보이기 시작', 'datetime-local')}${inp('notices', i, 'until', '끝', 'datetime-local')}</fieldset><fieldset><legend>선물 (없으면 0)</legend>${inp('notices', i, 'gold', '골드', 'number', 'min="0"')}${inp('notices', i, 'gems', '보석', 'number', 'min="0"')}${inp('notices', i, 'item', '아이템 1 (이름으로 찾기)', 'text', 'list="items"')}${inp('notices', i, 'count', '개수', 'number', 'min="0"')}${inp('notices', i, 'item2', '아이템 2', 'text', 'list="items"')}${inp('notices', i, 'count2', '개수', 'number', 'min="0"')}${inp('notices', i, 'item3', '아이템 3', 'text', 'list="items"')}${inp('notices', i, 'count3', '개수', 'number', 'min="0"')}${inp('notices', i, 'item4', '아이템 4', 'text', 'list="items"')}${inp('notices', i, 'count4', '개수', 'number', 'min="0"')}${inp('notices', i, 'item5', '아이템 5', 'text', 'list="items"')}${inp('notices', i, 'count5', '개수', 'number', 'min="0"')}</fieldset>${clothBox(i)}<fieldset><legend>받는 사람</legend>${inp('notices', i, 'to', '플레이어 ID (비우면 모두)', 'text', 'maxlength="64"')}<label class="ck"><input type="checkbox" data-a="notices" data-i="${i}" data-f="push" ${e.push === false ? '' : 'checked'}>보이기 시작할 때 폰 알림 (모두에게 '${esc(e.title || '공지')}' · 받는 사람을 적으면 안 보냄)</label></fieldset>${newsBox('notices', i)}<button data-del="notices" data-i="${i}">공지 지우기</button></details>`).join('')}<button id="add" class="go">+ 공지 쓰기</button>`,
  settings() {
    const s = st.settings, t = (k, l, p = '') => `<label>${l}<input data-s="${k}" value="${esc(s[k])}" placeholder="${esc(p)}"></label>`;
    return `<h2>서버 점검</h2><p class="hint">켜면 운영자 말고는 게임에 들어올 수 없어요.</p><div class="form"><label class="ck"><input type="checkbox" data-s="maintenance" ${s.maintenance ? 'checked' : ''}>점검 중</label>${t('maintenanceText', '안내 한 줄', '오후 3시에 끝나요')}</div><h2>최신 버전만 들어오게</h2><p class="hint">스토어에 새 버전이 올라온 뒤에 적으세요. 지금 앱은 ${esc(cat.version)}이에요.</p><div class="form">${t('minAndroid', '안드로이드 최소 버전', cat.version)}${t('urlAndroid', '플레이 스토어 주소')}${t('minIos', '아이폰 최소 버전', cat.version)}${t('urlIos', '앱스토어 주소', 'https://apps.apple.com/…')}</div><h2>테스터만 최소 버전</h2><p class="hint">고른 테스터 계정에만 걸려요 (TestFlight·비공개 테스트에 새 버전이 올라온 뒤에 적으세요). 테스터는 [마을] 탭에서 [테스터로]를 눌러 골라요.</p><div class="form">${t('testMin', '테스터 최소 버전', cat.version)}</div><p>${(s.testers || []).length ? (s.testers || []).map(x => `${esc(x.name || x.id)} <button class="mini" data-tdel="${esc(x.id)}">빼기</button>`).join(' · ') : '<span class="hint">고른 테스터가 없어요</span>'}</p><h2>잠시 닫을 기능</h2><div class="form">${Object.entries(cat.features).map(([k, n]) => `<label class="ck"><input type="checkbox" data-off="${k}" ${s.off.includes(k) ? 'checked' : ''}>${esc(n)}</label>`).join('')}</div>${srv.back ? `<h2>되돌리기</h2><p class="hint">게임에 적용한 것을 바로 전 내용으로 돌려요.</p><button id="back">${arm === 'back' ? '정말 되돌리기' : '바로 전으로 되돌리기'}</button>` : ''}` + refView() + wwView();
  }
};
// 1.0.4 친구 추천 보상 (점검 탭 아래, 서버 social.js가 읽음)
function refView() {
  const r = st.ref, num = (k, l, h) => `<label>${l}<input type="number" inputmode="numeric" data-rf="${k}" value="${esc(r[k])}"><small>${h}</small></label>`;
  const it = (k, l) => `<label>${l}<input type="text" list="refitems" data-rf="${k}" value="${esc(r[k] || '')}"><small>비우면 없음 · 이름으로 찾기</small></label>`;
  const dl = `<datalist id="refitems">${cat.rows.filter(x => ['item', 'crop', 'facility', 'gift'].includes(x.t)).map(x => `<option value="${esc(x.i)}">${esc(x.n)}</option>`).join('')}<option value="boost_ticket">힘내기 30분 이용권</option></datalist>`;
  return `<h2>친구 추천</h2><p class="hint">새 마을을 만들 때 추천한 마을을 넣으면, 새 사람이 평원 회관 단계에 닿을 때 둘 다 보석을 받아요. 아이템은 우체통으로 가요. 같은 폰·전에 마을을 만든 계정은 막혀요. 기록은 [마을] 탭 아래.</p>${dl}<div class="form">${num('from', '추천한 사람 보석', '0~300')}${num('to', '새 사람 보석', '0~300')}${it('fromItem', '추천한 사람 아이템')}${num('fromCount', '개수', '0~99')}${it('toItem', '새 사람 아이템')}${num('toCount', '개수', '0~99')}${num('max', '한 사람이 받는 최대 횟수', '0~100')}${num('hall', '보상 받는 평원 회관 단계', '1~9')}<label class="ck"><input type="checkbox" data-rf="off" ${r.off ? 'checked' : ''}>추천 받기 잠시 닫기</label></div>`;
}
// v0.18.54 금주의 일꾼 기준 (점검 탭 아래) — 적용하면 이번 주 순위부터 바뀜
function wwView() {
  const w = st.ww, T = LiveCore.WW_TIER, num = (k, l, h) => `<label>${l}<input type="number" inputmode="numeric" data-w="${k}" value="${esc(w[k])}"><small>${h}</small></label>`;
  const cl = cat.rows.filter(r => r.t === 'cloth').map(r => { const v = r.i in w.tiers ? w.tiers[r.i] : r.i in T ? T[r.i] : 1;
    return `<label class="tier">${esc(r.f.displayName || r.i)}<select data-wt="${esc(r.i)}">${[0, 1, 2, 3, 4].map(n => `<option value="${n}" ${n === v ? 'selected' : ''}>${n}</option>`).join('')}</select></label>`; }).join('');
  return `<h2>금주의 일꾼 기준</h2><p class="hint">점수 = 옷 점수 + 일 점수 + 능력치 강화 점수 (합 100). 적용하면 이번 주 순위부터 바뀌어요.</p><div class="form">${num('look', '옷 점수 비율 (0~100)', `일 점수 = ${100 - (Number(w.look) || 0) - (Number(w.up) || 0)}`)}${num('up', '능력치 강화 점수 (0~100)', '이동·작업·체력·운반 강화 단계 합 8 = 만점')}${num('cap', '일 만점 횟수 (한 주)', '이만큼 일하면 일 점수 만점')}${num('outer', '겉옷 무게 % (0~100)', '옷 점수 중 겉옷 몫')}</div><h3>옷 등급 (0 = 속옷 ~ 4 = 최고)</h3><div class="form tiers">${cl}</div>`;
}
// v0.18.55 [현황] 많이 난 오류 5개 (최근 14일) · 튜토리얼 어디까지 (메인 퀘스트 몇 번째까지 한 사람 수)
function errView() {
  const e = (stats && stats.errors) || [];
  return `<section class="card ch1"><h3>많이 난 오류 <small>최근 14일</small></h3>${e.length ? e.map(x => `<div class="hb e"><span>${esc(x.msg)}</span><b>${x.n}번</b></div>`).join('') : '<p class="hint">오류 기록이 없어요.</p>'}</section>`;
}
function funnelView() {
  const f = (stats && stats.funnel) || {}, ks = Object.keys(f).map(Number).sort((a, b) => a - b);
  if (!ks.length) return '';
  return rows('튜토리얼 어디까지 (메인 퀘스트)', ks.map(k => [k === 0 ? '마을 만듦' : k + '번째 끝냄', f[k]]));
}
// v0.18.56 출석 7일 표 (날마다 보석·아이템). 보석 칸을 비우면 앱 기본값
const cfgOf = k => { const v = st.values['config.main.' + k]; if (v !== undefined) return v; const r = cat.rows.find(x => x.t === 'config' && k in x.f); return r ? r.f[k] : 0; };
function attDays() {
  const a = st.att || {};
  if (Array.isArray(a.days) && a.days.length === 7) return a.days.map(x => ({ ...x }));
  return [0, 1, 2, 3, 4, 5, 6].map(d => d === 6 && a.weekItem ? { gems: null, item: a.weekItem, count: a.weekCount } : { gems: null, item: a.item || '', count: a.count || 0 });
}
const itemName = id => { if (!id) return ''; if (id === 'boost_ticket') return '힘내기 30분 이용권'; const r = cat.rows.find(x => x.i === id && ['item', 'crop', 'gift', 'facility'].includes(x.t)); return r ? r.n : '목록에 없는 아이템'; };
// 1.0.3 운영자 경매: 물건·개수·값 낼 것·시작 값·최소 올림·이기는 사람 수 + 진행·취소 (서버 auction.js admin)
function aucBox(e, i) {
  const s = (aucs || []).find(x => x.id === e.id);
  const curNm = c => c === 'gold' ? 'G' : c === 'gems' ? ' 보석' : ' ' + ((cat.rows.find(r => r.i === c) || {}).n || c);
  const prog = s ? `<div class="tog"><p>부른 마을 ${s.people}곳${s.cancel ? ' · <b>취소됨</b>' : s.fin ? ' · 마감' : ''}</p>${s.top.length ? `<p class="hint">${s.top.map((t, k) => `${k + 1}. ${esc(t.name)} ${t.amt.toLocaleString()}${esc(curNm(s.auc.cur))}${(t.odd || []).length ? ` <b class="bad" title="${esc(t.odd.join(' · '))}">⚠ ${esc(t.odd[0])}</b>` : ''}${s.fin ? '' : ` <button class="mini" data-aucx="${esc(s.id)}" data-who="${esc(t.who)}">이 입찰 취소</button>`}`).join('<br>')}</p>` : ''}${s.fin ? '' : `<button class="mini" data-aucx="${esc(s.id)}">경매 전체 취소 (모두 돌려줌)</button>`}</div>` : '';
  return `<fieldset><legend>운영자 경매 (물건을 비우면 없음)</legend><p class="hint w">시작 전엔 운영자만 보여요. 시작하면 폰 알림 + 경매상이 마을에 와요. 높은 값 순서로 이기는 사람 수만큼 물건을 받고(같은 값이면 먼저 부른 사람), 진 사람은 낸 값을 우체통으로 돌려받아요. 다시 부르면 차이만 더 내요. 시간 연장 없음.</p>${prog}${inp('events', i, 'aucItem', '물건 (이름으로 찾기)', 'text', 'list="gifts"')}${inp('events', i, 'aucCount', '한 사람이 받는 개수', 'number', 'min="1"')}${inp('events', i, 'aucWinners', '이기는 사람 수', 'number', 'min="1" max="100"')}${inp('events', i, 'aucCur', '값 낼 것 (gold · gems · 아이템 이름)', 'text', 'list="auccur"')}${inp('events', i, 'aucStart', '시작 값', 'number', 'min="1"')}${inp('events', i, 'aucStep', '최소 올림 값', 'number', 'min="1"')}</fieldset>`;
}

// 1.0.1 모두 함께 모으기: 물건·목표·구간 3개 + 진행 (서버 together.js admin)
function togBox(e, i) {
  const s = (togs || []).find(x => x.id === e.id), nm = id => { const r = cat.rows.find(x => x.i === id); return r ? r.n : id; };
  const prog = s ? `<div class="tog"><div class="tbar"><i style="width:${Math.min(100, s.total / Math.max(1, s.goal) * 100).toFixed(1)}%"></i></div><p>${s.total.toLocaleString()} / ${s.goal.toLocaleString()} · 낸 마을 ${s.people}곳</p>${s.top.length ? `<p class="hint">많이 낸 마을: ${s.top.map((t, k) => `${k + 1}. ${esc(t.name)} ${t.n.toLocaleString()}`).join(' · ')}</p>` : ''}</div>` : '';
  return `<fieldset><legend>모두 함께 모으기 (물건을 비우면 없음)</legend><p class="hint w">모두가 낸 양을 합쳐요. 끝나면 구간 1 이상 낸 사람만 보상 — 목표를 채우면 넘은 구간 중 가장 높은 구간 보상, 못 채우면 힘내기 30분 이용권 1장. 게임 퀘스트 창 맨 위에 보여요. 목표를 채우면 바로 마감(끝나는 날까지 카드는 보임). 시작을 나중으로 적으면 예약 — 시작 시각이 되면 게임 퀘스트 목록에 떠요(그 전엔 안 보임). 이 이벤트를 지우면 보상을 안 받은 사람은 우체통으로 받아요.</p>${prog}${inp('events', i, 'togItem', '모을 물건 (이름으로 찾기)', 'text', 'list="items"')}${inp('events', i, 'togGoal', '모두의 목표 개수', 'number', 'min="0"')}${[1, 2, 3].map(k => `<p class="hint w">구간 ${k}${e['t' + k + 'Item'] ? ' · ' + esc(nm(e['t' + k + 'Item'])) : ''}</p>${inp('events', i, 't' + k + 'Min', '몇 개 이상 낸 사람', 'number', 'min="0"')}${inp('events', i, 't' + k + 'Gold', '골드', 'number', 'min="0"')}${inp('events', i, 't' + k + 'Gems', '보석', 'number', 'min="0" max="300"')}${inp('events', i, 't' + k + 'Item', '아이템 (이름으로 찾기)', 'text', 'list="gifts"')}${inp('events', i, 't' + k + 'Count', '아이템 개수', 'number', 'min="0"')}`).join('')}</fieldset>`;
}
function attBase() {
  const ds = attDays();
  return `<details class="card fold" data-fold="attbase" ${openC.has('attbase') ? 'open' : ''}><summary><h3>출석 보상 7일 표</h3><small>이벤트가 없는 날</small></summary><div class="tw"><table class="vt att"><thead><tr><th class="sn">날</th><th>보석</th><th>아이템 (이름으로 찾기)</th><th>개수</th></tr></thead><tbody>${ds.map((x, d) => `<tr><th class="sn"><b>${d + 1}일째</b></th><td><input type="number" data-att="${d}.gems" aria-label="${d + 1}일째 보석" value="${x.gems == null ? '' : esc(x.gems)}" placeholder="${esc(cfgOf(d === 6 ? 'attendanceWeekGems' : 'attendanceGems'))} (기본)" min="0" max="300"></td><td class="tx"><input type="text" data-att="${d}.item" aria-label="${d + 1}일째 아이템" value="${esc(x.item || '')}" list="items" placeholder="없음">${x.item ? `<small>${esc(itemName(x.item))}</small>` : ''}</td><td><input type="number" data-att="${d}.count" aria-label="${d + 1}일째 개수" value="${esc(x.count || 0)}" min="0" max="99"></td></tr>`).join('')}</tbody></table></div><p class="hint">보석 칸을 비우면 기본값이에요. 보석 0 + 아이템이면 보석 대신 아이템을 줘요. 이벤트 기간엔 이벤트에 적은 보석·아이템이 이 표를 덮어요.</p></details>`;
}
// 1.0.1 [마을] 탭: 최근 접속 마을(둘러보기 풀, 최대 200곳) + 앱 안에 든 더미 마을
let villRefs = [];
// 1.0.4 폰 푸시 알림: 지금 모두에게 보내기 (서버 push.js → FCM 주제 all) + 최근 보낸 것
let pushLog = null, pushMsg = '', pushBusy = false;
function pushBox() {
  if (pushLog === null) { pushLog = []; call('push', { action: 'log' }).then(r => { pushLog = r.list || []; if (tab === 'notices') render(); }).catch(e => { pushMsg = e.message; }); }
  const t = x => new Date(x).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  return `<section class="card"><div class="ch2"><h3>📱 폰 알림 보내기</h3><small>앱을 깐 모든 폰에 바로 가요 (되돌릴 수 없어요)</small></div><div class="form"><label>제목<input id="ptitle" maxlength="40" placeholder="매직가든"></label><label class="w">글<input id="ptext" maxlength="120" placeholder="오늘 저녁 8시까지 작물 값 2배!"></label></div><button id="psend" class="go" ${pushBusy ? 'disabled' : ''}>${pushBusy ? '보내는 중…' : '지금 모두에게 보내기'}</button> ${pushMsg ? `<span class="${/보냈/.test(pushMsg) ? '' : 'bad'}">${esc(pushMsg)}</span>` : ''}<p class="hint">이벤트는 카드의 '시작할 때 폰 알림'을 켜 두면 시작하고 1시간 안에(정각마다) 저절로 보내요.</p>${(pushLog || []).length ? `<details><summary>최근 보낸 알림 ${pushLog.length}개</summary><ul>${pushLog.map(x => `<li>${t(x.at)} · ${esc(x.by || '')} · <b>${esc(x.title)}</b> ${esc(x.text)}</li>`).join('')}</ul></details>` : ''}</section>`;
}
async function pushSend() {
  const title = ($('#ptitle')?.value || '').trim(), text = ($('#ptext')?.value || '').trim();
  if (!title || !text) { pushMsg = '제목과 글을 적어 주세요'; render(); return; }
  if (!confirm(`모든 폰에 보낼까요?

${title}
${text}`)) return;
  pushBusy = true; pushMsg = ''; render();
  try { await call('push', { action: 'send', title, text }); pushMsg = '보냈어요'; pushLog = null; }
  catch (e) { pushMsg = e.message; }
  pushBusy = false; render();
}
// 1.0.4 친구 추천 기록: 막힌 것·너무 빠름(넣고 12시간 안에 보상) 표시
function refTable() {
  if (!villRefs.length) return '<h2>친구 추천</h2><p class="hint">아직 추천 기록이 없어요.</p>';
  const ST = { ok: '', old: '막힘 · 전에 마을을 만든 계정', same_dv: '막힘 · 같은 폰', dv_used: '막힘 · 이 폰으로 이미 추천' };
  const t = x => x ? new Date(x).toLocaleString('ko-KR', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
  const fast = x => x.paidAt && x.paidAt - x.at < 12 * 3600e3;
  const okN = villRefs.filter(x => x.st === 'ok').length, paidN = villRefs.filter(x => x.paidAt).length, badN = villRefs.length - okN, fastN = villRefs.filter(fast).length;
  return `<h2>친구 추천</h2><p class="hint">넣음 ${okN} · 보상 받음 ${paidN} · 막힘 ${badN}${fastN ? ` · <span class="bad">⚡ 너무 빠름 ${fastN}</span>` : ''} (최근 100개)</p><div class="tw"><table class="vt"><thead><tr><th class="sn">새 마을</th><th>추천한 마을</th><th>넣은 때</th><th>보상</th><th>표시</th></tr></thead><tbody>${villRefs.map(x => `<tr><th class="sn">${esc(x.toCode || '—')}</th><td>${esc(x.fromCode || '—')}</td><td>${t(x.at)}</td><td>${x.paidAt ? `${t(x.paidAt)}<br><small class="hint">보석 ${x.fromGems || 0} + ${x.toGems || 0}</small>` : '—'}</td><td>${ST[x.st] ? `<span class="bad">${esc(ST[x.st])}</span>` : ''}${fast(x) ? '<span class="bad">⚡ 12시간 안에 보상</span>' : ''}</td></tr>`).join('')}</tbody></table></div>`;
}
// 1.0.5 밸런스 보고서 (balance_report.py가 6시간마다 → 서버 비공개 데이터 → admin.js 'balance')
let balL = null, balErr = '', balBusy = false, balOpen = 0;
async function loadBal() {
  if (balBusy) return; balBusy = true; balErr = '';
  try { balL = (await call('admin', { action: 'balance' })).list || []; } catch (e) { balErr = e.message; }
  balBusy = false; if (tab === 'balance') render();
}
function balView() {
  if (!balL && !balBusy && !balErr) loadBal();
  if (!balL) return `<p class="${balErr ? 'bad' : 'hint'}">${esc(balErr || '불러오는 중…')}</p><button id="bfresh">다시 받기</button>`;
  if (!balL.length) return '<p>아직 보고서가 없어요. 6시간마다 새로 써요.</p><button id="bfresh" class="lk">다시 받기</button>';
  const sec = s => `<h3>${esc(s.h)}</h3>` + (s.rows ? `<div class="tw"><table class="vt"><thead><tr>${s.cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${s.rows.map(r => `<tr>${r.map(c => `<td>${esc(String(c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '')
    + (s.lines ? `<ul>${s.lines.map(l => `<li>${esc(l)}</li>`).join('')}</ul>` : '');
  const card = (r, i) => `<article class="rep no ${i === balOpen ? '' : 'ok'}"><div><b>${esc(r.title)}</b> <small class="hint">${when(r.at)}</small> ${i === balOpen ? '' : `<button class="lk" data-bopen="${i}">펼치기</button>`}</div>
    <ul>${(r.summary || []).map((l, k) => `<li${k === 0 && l.startsWith('지금 급함 있음') ? ' class="bad"' : ''}>${esc(l)}</li>`).join('')}</ul>${i === balOpen ? (r.sections || []).map(sec).join('') : ''}</article>`;
  return `<p class="hint">실제 플레이어 기준 밸런스 보고서예요. 6시간마다 새로 써요 (최근 ${balL.length}개). <button id="bfresh" class="lk">다시 받기</button></p>` + balL.map(card).join('');
}

// 1.0.4 테스터 신청 (초대 페이지 → 서버 tester.js) — 플레이 콘솔에 넣은 뒤 [넣음]을 누르면 목록에서 지움
let testersL = null, testersErr = '', testersBusy = false;
async function loadTesters() {
  if (testersBusy) return; testersBusy = true; testersErr = '';
  try { testersL = (await call('tester', { action: 'list' })).list || []; } catch (e) { testersErr = e.message; }
  testersBusy = false; if (tab === 'testers') render();
}
function testView() {
  if (!testersL && !testersBusy && !testersErr) loadTesters();
  if (!testersL) return `<p class="${testersErr ? 'bad' : 'hint'}">${esc(testersErr || '불러오는 중…')}</p><button id="trfresh">다시 받기</button>`;
  const rows = testersL.slice().sort((a, b) => a.at - b.at).map(x => `<tr><td>${esc(x.e)}</td><td>${esc(x.c) || '-'}</td><td>${x.at ? when(x.at) : ''}</td><td><button class="lk" data-tdone="${esc(x.e)}">넣음</button></td></tr>`).join('');
  return `<h2>테스터 신청 ${testersL.length}명</h2><p class="hint">초대 페이지에서 안드로이드 사용자가 신청한 이메일이에요. 플레이 콘솔 비공개 테스트 명단에 넣은 뒤 [넣음] → [콘솔에 넣었어요]를 누르면 목록에서 지워져요 (지운 건 되살릴 수 없어요).</p>
  <div class="bar"><button id="tcopy" ${testersL.length ? '' : 'disabled'}>이메일 모두 복사</button> <button id="trfresh" class="lk">다시 받기</button></div>
  ${testersL.length ? `<div class="tw"><table class="vt"><thead><tr><th>이메일</th><th>추천 코드</th><th>신청 시각</th><th></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p>새 신청이 없어요.</p>'}`;
}
// 12/28 [마을] 찾기: 이름 일부·#숫자·ID — 치는 대로 바로 걸러짐 (띄어쓰기·대소문자·끝 '마을'은 안 따짐)
const vNorm = s => String(s || '').toLowerCase().replace(/\s+/g, ''), vKey = r => vNorm(r.code) + ' ' + String(r.id || '').toLowerCase();
const vMatch = (key, f) => { const k = vNorm(f), short = k.length > 2 && k.endsWith('마을') ? k.slice(0, -2) : k; return !k || key.includes(k) || key.includes(short); };
const vHit = r => vMatch(vKey(r), vfind);
const vfText = n => `'${esc(vfind)}' ${n}곳${n ? '' : vf === 'all' ? ' · 최근 접속한 200곳 안에 없어요' : " · 보기를 '모두'로 바꿔 보세요"}`;
document.addEventListener('input', e => {
  if (e.target.id !== 'vfind') return; vfind = e.target.value.trim(); let n = 0;
  document.querySelectorAll('[data-vk]').forEach(x => { const on = vMatch(x.dataset.vk, vfind); x.hidden = !on; if (on) n++; });
  const p = $('#vfn'); p.hidden = !vfind; p.innerHTML = vfText(n);
});
// ---- 12/28 [플레이 시간] (12/22 시안): 서버 push.js가 매시 정각에 마을마다 늘어난 플레이 시간을 날짜별로 쌓음
let ptm = null, ptmBusy = false, ptmErr = '', prange = 7, pone = '';
async function loadPtm() {
  if (ptmBusy) return; ptmBusy = true; ptmErr = ''; if (tab === 'play') render();
  try { ptm = await call('push', { action: 'play' }); ptm.got = Date.now(); } catch (e) { ptmErr = e.message; }
  ptmBusy = false; if (tab === 'play') render();
}
const phr = s => { const h = s / 3600; return h >= 10 ? Math.round(h) + '시간' : h >= 1 ? h.toFixed(1) + '시간' : Math.round(s / 60) + '분'; };
const pday = (d, n) => new Date(Date.parse(d + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const pname = id => ((ptm.names[id] || '').split('#')[0] || id.slice(0, 6)).replace(/(.{2,})마을$/, '$1');
// 날짜별 [합계 초, 플레이한 마을 수] — 1분도 안 한 마을은 안 셈, 기록이 시작된 날부터 빈 날도 0으로
function playDays() {
  const ds = Object.keys(ptm.days).sort(); if (!ds.length) return [];
  const out = []; for (let d = ds[0]; d <= ptm.today; d = pday(d, 1)) { const v = Object.values(ptm.days[d] || {}).filter(x => x >= 60); out.push({ d, sum: v.reduce((a, b) => a + b, 0), n: v.length }); }
  return out;
}
const pavg = l => { const n = l.reduce((a, x) => a + x.n, 0); return n ? l.reduce((a, x) => a + x.sum, 0) / n : 0; };
function playLine(list, val, tipOf, label) {   // 선 하나 (제목이 이름표) · 누르거나 올리면 그날 숫자
  const V = innerWidth < 760 ? 360 : 600, L = 40, R = V - 14, T = 16, B = 186, n = list.length, hs = list.map(x => val(x) / 3600), s = step(Math.max(1, ...hs) / 3), top = s * 3;
  const x = i => n > 1 ? L + (R - L) * i / (n - 1) : (L + R) / 2, y = v => B - (B - T) * v / top, w = n > 1 ? (R - L) / (n - 1) : R - L, m = Math.floor((n - 1) / 2), last = d => d === ptm.today ? '오늘' : md2(d);
  return `<p class="ltip">${tipOf(list[n - 1])}</p><svg class="lc" viewBox="0 0 ${V} 214" width="100%" role="img" aria-label="${label}">
    ${[0, 1, 2, 3].map(j => `<line class="${j ? 'gl' : 'base'}" x1="${L}" x2="${R}" y1="${y(s * j)}" y2="${y(s * j)}"/><text x="${L - 8}" y="${y(s * j) + 4}" text-anchor="end">${+(s * j).toFixed(1)}h</text>`).join('')}
    <polyline class="la" points="${hs.map((h, i) => `${x(i).toFixed(1)},${y(h).toFixed(1)}`).join(' ')}"/><line class="xh" x1="${x(n - 1)}" x2="${x(n - 1)}" y1="${T}" y2="${B}"/>
    ${n <= 31 ? hs.map((h, i) => `<circle class="da" cx="${x(i)}" cy="${y(h)}" r="3"/>`).join('') : ''}
    <text x="${n > 1 ? L : x(0)}" y="206" ${n > 1 ? '' : 'text-anchor="middle"'}>${last(list[0].d)}</text>${n > 2 ? `<text x="${x(m)}" y="206" text-anchor="middle">${md2(list[m].d)}</text>` : ''}${n > 1 ? `<text x="${R}" y="206" text-anchor="end">${last(list[n - 1].d)}</text>` : ''}
    ${list.map((d, i) => `<rect data-ptip="${esc(tipOf(d))}" data-x="${x(i)}" x="${x(i) - w / 2}" y="0" width="${w}" height="${B}" fill="transparent"/>`).join('')}</svg>`;
}
function ptip(e) { const r = e.target.closest && e.target.closest('[data-ptip]'); if (!r) return; const g = r.ownerSVGElement, l = g.querySelector('.xh'); l.setAttribute('x1', r.dataset.x); l.setAttribute('x2', r.dataset.x); g.previousElementSibling.textContent = r.dataset.ptip; }
document.addEventListener('pointermove', ptip); document.addEventListener('pointerdown', ptip);
const pcut = l => prange ? l.slice(-prange) : l;
function playOne() {
  const f = vNorm(pone); if (!f) return '<p class="hint">마을 이름을 치면 그 마을의 날짜별 시간이 나와요.</p>';
  const ids = Object.keys(ptm.names).filter(id => vMatch(vNorm(ptm.names[id]) + ' ' + id.toLowerCase(), pone));
  if (!ids.length) return `<p class="hint">'${esc(pone)}' 기록이 없어요. (기록을 시작한 뒤 플레이한 마을만 나와요)</p>`;
  const id = ids.find(i => vNorm(pname(i)) === f || vNorm(pname(i)) + '마을' === f) || ids[0], l = pcut(playDays()).map(x => ({ d: x.d, s: (ptm.days[x.d] || {})[id] || 0 })), on = l.filter(x => x.s >= 60).map(x => x.s), sum = l.reduce((a, x) => a + x.s, 0);
  return `<p class="hint"><b>${esc(ptm.names[id] || id)}</b>${ids.length > 1 ? ` (비슷한 이름 ${ids.length}곳 · #숫자까지 치면 정확해요)` : ''} · ${on.length}일 플레이${on.length ? ` · 하루 ${on.length > 1 ? phr(Math.min(...on)) + ' ~ ' : ''}${phr(Math.max(...on))} · 합계 ${phr(sum)}` : ''}</p>` + playLine(l, x => x.s, x => `${md2(x.d)} · ${phr(x.s)}`, '고른 마을의 하루 플레이 시간');
}
function playView() {
  if (!ptm && !ptmBusy && !ptmErr) loadPtm();
  if (!ptm) return `<p class="${ptmErr ? 'bad' : 'hint'}">${esc(ptmErr || '불러오는 중…')}</p>${ptmErr ? '<button id="pfresh">다시 받기</button>' : ''}`;
  const all = playDays(), re = `<button id="pfresh" class="lk" ${ptmBusy ? 'disabled' : ''}>${ptmBusy ? '받는 중…' : '다시 받기'}</button> <small class="hint">받은 시각 ${hm(ptm.got)}</small>`;
  if (!all.length) return `<p class="hint">기록을 막 시작했어요. 매시 정각에 쌓이니 조금 뒤에 다시 봐 주세요.</p>${re}`;
  const yd = pday(ptm.today, -1), y = all.find(x => x.d === yd), day = y && y.n ? yd : ptm.today, dn = day === yd ? '어제' : '오늘', D = all.find(x => x.d === day), l = pcut(all), rn = prange ? prange + '일' : '전체';
  const top = Object.entries(ptm.days[day] || {}).filter(x => x[1] >= 60).sort((a, b) => b[1] - a[1]).slice(0, 10);
  return `<div class="chips">${[[7, '7일'], [30, '30일'], [0, '전체']].map(([k, t]) => `<button data-prange="${k}" aria-pressed="${prange === k}">${t}</button>`).join('')}</div>
    <div class="tiles t3"><div><small>${dn} 하루 평균</small><b>${phr(pavg([D]))}</b></div><div><small>${dn} 플레이한 마을</small><b>${D.n}곳</b></div><div><small>${rn} 평균</small><b>${phr(pavg(l))}</b></div></div>
    <div class="card"><h3>하루 평균 플레이 시간 <small>그날 플레이한 마을 기준</small></h3>${playLine(l, x => pavg([x]), x => `${md2(x.d)} · 평균 ${phr(pavg([x]))} · ${x.n}곳`, '하루 평균 플레이 시간')}</div>
    <div class="card ptop"><h3>${dn} 많이 한 마을</h3>${top.length ? hbar(top.map(([id, s]) => [pname(id), s]), phr) : '<p class="hint">아직 없어요.</p>'}</div>
    <div class="card"><h3>마을 하나 보기</h3><div class="bar"><input id="pone" type="search" placeholder="마을 이름이나 #숫자" aria-label="마을 하나 보기" value="${esc(pone)}"></div><div id="poneOut">${playOne()}</div></div>
    <p class="hint">${md2(all[0].d)}부터 쌓은 기록이에요 (한국 날짜 · 운영자 빼고 · 1분 넘게 한 마을만). 게임이 30분에 한 번 알려 줘서 자정 앞뒤 몇십 분은 다음 날에 들어갈 수 있어요. ${re}</p>`;
}
document.addEventListener('input', e => { if (e.target.id !== 'pone') return; pone = e.target.value.trim(); $('#poneOut').innerHTML = playOne(); });
async function loadVill() {
  if (villBusy) return; villBusy = true; villErr = ''; if (tab === 'villages') render();
  try { const r = await call('social', { action: 'admin_villages' }); vill = (r.rows || []).filter(x => !x.dummy); /* 12/13 더미 마을은 아예 빼고 봄 */ villRefs = r.refs || []; villAt = Date.now(); }
  catch (e) { villErr = e.message; }
  villBusy = false; if (tab === 'villages') render();
}
function villView() {
  if (!vill && !villBusy && !villErr) loadVill();
  if (!vill) return `<p class="${villErr ? 'bad' : 'hint'}">${esc(villErr || '불러오는 중…')}</p>${villErr ? '<button id="vfresh">다시 받기</button>' : ''}`;
  const n = x => Number(x || 0).toLocaleString('ko-KR'), real = vill.filter(r => !r.op && !r.nb).length, nbN = vill.filter(r => r.nb).length;
  const key = { val: r => r.val, gold: r => r.gold, at: r => r.at, hall: r => (r.hall || 0) * 100 + (r.dh || 0), dh: r => (r.dh || 0) * 100 + (r.hall || 0), lv: r => r.lv, pt: r => r.pt, cr: r => r.cr ? -r.cr : 0 };
  const on = vill.filter(r => r.on).length;
  const odd = r => (r.odd || []).length > 0, oddN = vill.filter(odd).length;   // 1.0.3 이상한 마을 (서버 social.js oddOf)
  const dvN = vill.filter(r => r.sameDv > 1).length;   // 1.0.4 같은 폰으로 들어온 마을 (하트 몰아주기 ③)
  const rs = vill.filter(r => vf === 'all' || (vf === 'odd' ? odd(r) : vf === 'dv' ? r.sameDv > 1 : vf === 'on' ? r.on : vf === 'real' && !r.op && !r.nb)).sort((a, b) => (a.nb ? 1 : 0) - (b.nb ? 1 : 0) || (key[vs](b) || 0) - (key[vs](a) || 0));   // 12/13 마을 만들기 전은 맨 아래
  // 1.0.4 나쁜 일·연애 횟수 (게임 checkin ev — 마을마다 쌓인 합)
  const EVL = { suitor: '손님이 반함', suitor_join: '반한 손님 영입', move_in: '살고 싶어요 영입', bus_crush: '버스 손님 설렘', playboy: '바람둥이 들통', strike: '파업', quarrel: '다툼', heat_faint: '폭염 쓰러짐', bad_guest: '민박 나쁜 손님', sick_cold: '감기', sick_stomach: '배탈', sick_ache: '몸살', sick_pneumon: '폐렴', sick_cancer: '큰 병(요양)' };
  const evSum = {}; for (const r of vill) if (r.ev && !r.dummy) for (const k in r.ev) evSum[k] = (evSum[k] || 0) + Number(r.ev[k] || 0);
  const evLine = Object.keys(evSum).length ? `<p class="hint"><b>나쁜 일·연애 횟수</b> (1.0.4부터, 마을마다 쌓인 합) · ${Object.keys(evSum).sort((a, b) => evSum[b] - evSum[a]).map(k => `${esc(EVL[k] || k)} ${n(evSum[k])}`).join(' · ')}</p>` : '';
  const SPL = { build: '새 건물(1.0.12까지는 업그레이드도)', build_d: '사막 새 건물', upg: '업그레이드', upg_d: '사막 업그레이드', fix: '고치기', fix_d: '사막 고치기', decor: '장식', oil: '석유', land: '땅', seed: '씨앗', mat: '재료', up: '강화', cloth: '옷', hire: '고용', etc: '그 밖' };   // 1.0.8 7일 지출 종류
  const spOf = r => r.mo && r.mo.sp ? Object.keys(r.mo.sp).filter(k => r.mo.sp[k] > 0).sort((a, b) => r.mo.sp[b] - r.mo.sp[a]).map(k => `${esc(SPL[k] || k)} ${n(r.mo.sp[k])}`).join(' · ') : '';
  // 1.0.8 하루 반복 부탁 (하루 20장) — 오늘/어제/들어준 날/20장 다 끝낸 날
  const rqOf = r => { const a = String(r.rq || '').split('/').map(Number); return a.length === 4 ? `<br>부탁 오늘 ${a[0]} · 어제 ${a[1]} · 다 끝낸 날 ${a[3]}/${a[2]}일` : ''; };
  const evOf = r => [r.ev ? Object.keys(r.ev).filter(k => r.ev[k] > 0).map(k => `${esc(EVL[k] || k)} ${n(r.ev[k])}`).join(' · ') : '', spOf(r) ? '7일 지출: ' + spOf(r) : ''].filter(Boolean).join('<br>');
  const kind = r => r.dummy ? '<span class="tag">더미</span>' : r.op ? '<span class="tag w">운영자</span>' : r.nb ? '<span class="tag" title="로그인만 하고 마을 이름을 짓기 전에 나감 (영어 이름 = 계정 임시 이름) · 둘러보기·순위엔 안 나와요">마을 만들기 전</span>' : '<span class="tag ok">실제</span>';
  const ago = t => { if (!t) return '—'; const m = Math.floor((Date.now() - t) / 6e4); return m < 60 ? m + '분 전' : m < 1440 ? Math.floor(m / 60) + '시간 전' : Math.floor(m / 1440) + '일 전'; };
  // 1.0.2 플레이 시간 기록: '12시간 · 가입 5일 · 3장' + 작게 '켠 횟수 · 접속한 날'
  const play = r => { if (r.dummy || !r.pt) return '—'; const h = r.pt / 3600, d = r.cr ? Math.floor((Date.now() / 1000 - r.cr) / 86400) : -1;
    return `${h < 10 ? h.toFixed(1) : Math.round(h)}시간${d >= 0 ? ' · 가입 ' + d + '일' : ''}${r.ch ? ' · ' + r.ch + '장' : ''}<br><small class="hint">${n(r.sn)}번 켬 · ${n(r.ad)}일 접속${r.fm ? ' · 농지 ' + esc(r.fm).replace(/\/0\b/g, '/없음') : ''}${rqOf(r)}</small>${chap(r)}`; };   // 1.0.4 농지 수/상한
  // 1.0.4 장마다 머문 시간: '5장 6.1시간·1.2일 · 6장(하는 중) 3.0시간·0.5일'
  const chap = r => {
    if (!r.cl) return '';
    const done = r.cl.split(';').map(x => x.split(',').map(Number)).filter(x => x.length === 3 && x[0] > 0).sort((a, b) => a[0] - b[0]);
    if (!done.length) return '';
    const hd = (s, a) => `${(s / 3600).toFixed(1)}시간·${(a / 86400).toFixed(1)}일`;
    const out = []; let ps = 0, pa = 0;
    for (const [c, age, pt] of done) { out.push(`${c}장 ${hd(Math.max(0, pt - ps), Math.max(0, age - pa))}`); ps = pt; pa = age; }
    if (r.ch > done[done.length - 1][0] && r.pt && r.cr) out.push(`<b>${r.ch}장(하는 중) ${hd(Math.max(0, r.pt - ps), Math.max(0, Date.now() / 1000 - r.cr - pa))}</b>`);
    return `<br><small class="hint">${out.slice(-4).join(' · ')}</small>`;
  };
  const fb = (k, l) => `<button data-vf="${k}" aria-pressed="${vf === k}">${l}</button>`, sb = (k, l) => `<button data-vs="${k}" aria-pressed="${vs === k}">${l}</button>`;
  return `<div class="bar"><input id="vfind" type="search" placeholder="마을 이름이나 #숫자로 찾기" aria-label="마을 찾기" value="${esc(vfind)}"></div><p class="hint" id="vfn" ${vfind ? '' : 'hidden'}>${vfText(rs.filter(vHit).length)}</p><p class="hint"><span class="dot on"></span> 지금 플레이 중 <b>${on}곳</b> · 플레이어 <b>${real}곳</b>${nbN ? ` · 마을 만들기 전 ${nbN}곳` : ''}</p><details class="hd2"><summary>도움말 · 나쁜 일 횟수</summary><p class="hint"><span class="dot on"></span> = 2분 30초 안에 게임을 하고 있었음 · 플레이어 = 운영자 빼고, 최근에 접속한 순서로 최대 200곳 · 마을 만들기 전 = 맨 아래, 이름 짓기 전에 나감. 골드·버전은 1.0.1부터, 플레이 시간은 1.0.2부터 접속하면 채워져요 (30분에 한 번 · 예전 마을의 '가입'은 1.0.2로 처음 들어간 날부터).</p>${evLine}</details><div class="vbar"><small class="vl">보기</small><span class="seg">${fb('all', '모두')}${fb('on', '플레이 중')}${fb('real', '운영자 빼고')}${fb('odd', `⚠ 이상한 마을 ${oddN}`)}${fb('dv', `📱 같은 폰 ${dvN}`)}</span> <small class="vl">순서</small><span class="seg">${sb('val', '마을 가치')}${sb('gold', '골드')}${sb('hall', '평원 회관')}${sb('dh', '사막 회관')}${sb('lv', '레벨')}${sb('pt', '플레이 시간')}${sb('cr', '오래된 마을')}${sb('at', '최근 접속')}</span> <button id="vfresh" class="lk" ${villBusy ? 'disabled' : ''}>${villBusy ? '받는 중…' : '다시 받기'}</button> <small class="hint">${villAt ? '받은 시각 ' + hm(villAt) : ''}</small></div>
    <div class="tw"><table class="vt"><thead><tr><th class="sn">마을</th><th>구분</th><th>마을 가치</th><th>평원 회관</th><th>사막 회관</th><th>레벨</th><th>골드</th><th>플레이</th><th>마지막 접속</th><th>앱 버전</th></tr></thead><tbody>${rs.map(r => `<tr data-vk="${esc(vKey(r))}" ${vHit(r) ? '' : 'hidden'}><th class="sn">${r.dummy ? '' : `<span class="dot${r.on ? ' on' : ''}" title="${r.on ? '지금 플레이 중' : '플레이 중 아님'}"></span>`}<b>${esc(r.code)}</b>${odd(r) ? `<br><small class="bad">⚠ ${r.odd.map(x => esc(x.why) + (x.hard ? ' (순위에서 뺌)' : '')).join('<br>⚠ ')}</small>` : ''}${r.dummy ? '' : `<small><button class="lk" data-pfind="${esc(r.id)}">자세히</button> <button class="lk" data-tester="${esc(r.id)}" data-tname="${esc(r.code)}">${(st.settings.testers || []).some(x => x.id === r.id) ? '테스터 ✔' : '테스터로'}</button></small>`}${r.sameDv > 1 ? `<br><small class="bad">📱 같은 폰 마을 ${r.sameDv}곳 (서로 준 하트는 안 셈)</small>` : ''}${evOf(r) ? `<br><small class="hint">${evOf(r)}</small>` : ''}</th><td>${kind(r)}</td><td>${n(r.val)}G</td><td>${r.hall || 0}단계</td><td>${r.dh ? r.dh + '단계' : '—'}</td><td>Lv ${r.lv || 0}</td><td>${r.gold >= 0 ? n(r.gold) + 'G' : '—'}</td><td>${play(r)}</td><td>${r.dummy ? '—' : ago(r.at)}</td><td>${esc(r.ver || '—')}</td></tr>`).join('')}</tbody></table></div>` + refTable();
}
async function findPlayer() {
  const v = ($('#pq')?.value || '').trim(); if (!v) return;
  findMsg = '찾는 중…'; found = null; render();
  try { found = (await call('admin', { action: 'player', json: v })).player; findMsg = ''; }
  catch (e) { findMsg = e.message; }
  render(); if ($('#pq')) $('#pq').value = v;
}
// 1.0.3 경매 취소 — who가 있으면 그 사람 입찰만 (낸 값은 우체통으로 돌려줌)
async function aucCancelAsk(id, who) {
  if (!confirm(who ? '이 입찰을 취소하고 낸 값을 우체통으로 돌려줄까요?' : '경매 전체를 취소하고 모두에게 낸 값을 돌려줄까요? (되돌릴 수 없어요)')) return;
  try { const x = await call('auction', who ? { action: 'admin', cancel: id, who } : { action: 'admin', cancel: id }); aucs = x.auctions || aucs; note = '취소했어요'; }
  catch (e) { note = e.message; }
  render();
}
// 1.0.2 소개 글 신고 → 지우기 (3번 지워지면 그 사람은 소개 글을 못 씀)
async function descDelAsk(id) {
  const r = reports.find(x => x.id === id), target = r ? r.target : id;
  if (!confirm('이 마을의 소개 글을 지울까요? (3번 지워지면 더 못 써요)')) return;
  try { const x = await call('admin', { action: 'desc_del', json: J({ id: target }) }); note = `지웠어요 (이 사람 ${x.n}번째)`; if (r) { done.add(r.id); call('admin', { action: 'done', json: J([...done]) }).catch(() => {}); } }
  catch (e) { note = e.message; }
  render();
}
// 1.1 전광판 글 신고 → 지우기 (그 사람이 다음에 켤 때 지워짐)
async function signDelAsk(id) {
  const r = reports.find(x => x.id === id); if (!r) return;
  if (!confirm('이 마을의 전광판 글을 모두 지울까요? (그 사람이 다음에 켤 때 지워져요)')) return;
  try { await call('admin', { action: 'rename', json: J({ id: r.target, sign: 1 }) }); note = '지우게 했어요'; done.add(r.id); call('admin', { action: 'done', json: J([...done]) }).catch(() => {}); }
  catch (e) { note = e.message; }
  render();
}
async function renameAsk(id, worker) {
  const r = reports.find(x => x.id === id), target = r ? r.target : id;
  const name = prompt(worker ? `일꾼 '${r && r.wname || ''}'의 새 이름` : '새 마을 이름 (끝에 "마을"까지)', worker ? '이름 없음' : '이름 없는 마을');
  if (!name) return;
  try { await call('admin', { action: 'rename', json: J(worker ? { id: target, wid: r.wid, worker: name } : { id: target, village: name }) }); note = '바꿨어요. 그 사람이 다음에 켤 때 바뀌어요'; if (r) { done.add(r.id); call('admin', { action: 'done', json: J([...done]) }).catch(() => {}); } }
  catch (e) { note = e.message; }
  render();
}
// 몇 분마다 새로 받기 (바꾸는 중이 아니고 창을 보고 있을 때만)
setInterval(() => { if (token && cat && !busy && document.visibilityState === 'visible' && J(st) === J(pub) && !$('#dlg').open) refresh(); }, 3 * 60e3);

function render() {
  if (!cat) return;
  const openN = reports.filter(r => !done.has(r.id) && !isAuto(r)).length, nb = k => k === 'reports' && openN ? `<b class="nb">${openN}</b>` : '';
  $('#nav').innerHTML = Object.entries(TABS).map(([k, n]) => `<button role="tab" data-tab="${k}" aria-selected="${k === tab}"><span>${ICON[k]} ${n}</span>${nb(k)}</button>`).join('');
  // 12/9 폰: 아래 탭 4개 + 더보기 (플레이어·이벤트·점검)
  $('#tabs').innerHTML = PHONE.map(k => `<button data-tab="${k}" aria-selected="${k === tab}"><i>${ICON[k]}</i>${TABS[k]}${nb(k)}</button>`).join('') + `<button id="moreTabs" aria-selected="${!PHONE.includes(tab)}" aria-expanded="${!$('#sheet').hidden}"><i>⋯</i>더보기</button>`;
  $('#sheet').innerHTML = Object.keys(TABS).filter(k => !PHONE.includes(k)).map(k => `<button data-tab="${k}" aria-selected="${k === tab}">${ICON[k]} ${TABS[k]}</button>`).join('');
  $('#title').textContent = TABS[tab]; $('#loaded').textContent = loadedAt ? `화면 새로 받음 ${hm(loadedAt)}` : '';
  $('#main').innerHTML = views[tab](); if (tab === 'values') list(); labelCells($('#main'));
  document.querySelectorAll('[data-shot]').forEach(x => seen.observe(x)); dock();
}

// ---- 누르기
document.addEventListener('input', e => {
  const t = e.target, d = t.dataset;
  if (t.id === 'q') { q = t.value; show = 60; list(); }
  else if (d.s) { st.settings[d.s] = t.type === 'checkbox' ? t.checked : t.value.trim(); touch(); }
  else if (d.att) { const [i, f] = d.att.split('.'), ds = attDays(); ds[+i][f] = f === 'item' ? t.value.trim() : t.value === '' ? null : Number(t.value); st.att = { days: ds }; touch(); }
  else if (d.rf) { st.ref[d.rf] = d.rf === 'off' ? t.checked : d.rf === 'toItem' || d.rf === 'fromItem' ? t.value.trim() : t.value === '' ? '' : Number(t.value); touch(); }   // 비우면 기본값 · 1.0.7 아이템
  else if (d.w) { st.ww[d.w] = Number(t.value); touch(); if (d.w === 'look') t.parentNode.querySelector('small').textContent = `일 점수 = ${100 - (Number(t.value) || 0) - (Number(st.ww.up) || 0)}`; }
  else if (d.pt) { const [i, n, f] = d.pt.split('.'); playEdit(+i, ts => { ts[+n][f] = t.type === 'number' ? Number(t.value) : t.value.trim(); if (f === 'to' && !(ts[+n].to > 0)) ts[+n].to = 1; }); }   // 1.0.13 놀이마당 보상
  else if (d.wt) { const v = Number(t.value), T = LiveCore.WW_TIER, def = d.wt in T ? T[d.wt] : 1; if (v === def) delete st.ww.tiers[d.wt]; else st.ww.tiers[d.wt] = v; touch(); }
  else if (d.off) { const o = new Set(st.settings.off); t.checked ? o.add(d.off) : o.delete(d.off); st.settings.off = [...o]; touch(); }
  else if (d.a) { st[d.a][d.i][d.f] = t.type === 'checkbox' ? t.checked : t.type === 'number' ? Number(t.value) : t.value; touch();
    const c = t.closest('label')?.querySelector('small.cnt'), mx = t.getAttribute('maxlength');   // 1.0.4 글자 수 바로 고침
    if (c && mx) { const n = [...t.value].length, ok = Number(c.dataset.ok) || 0; c.textContent = `${n}/${mx}자${ok ? ` (게임에 예쁘게 ${ok}자까지)` : ''}`; c.classList.toggle('over', ok > 0 && n > ok); }
    const pv = document.querySelector(`.nprev[data-prev="${d.a}:${d.i}"]`); if (pv) pv.innerHTML = prevCard(d.a, d.i); }
});
document.addEventListener('change', e => {
  const t = e.target, k = t.dataset.k;
  if (t.dataset.att && t.dataset.att.endsWith('.item')) { render(); return; }
  if (t.dataset.pt) { render(); return; }
  if (t.id === 'rf') { rf = t.value; render(); } else if (t.id === 'auto') { auto = t.checked; render(); }
  else if (t.id === 'table') { table = t.value; q = ''; show = 60; render(); } else if (t.id === 'only') { only = t.checked; show = 60; list(); }
  if (!k) return;
  const r = cat.rows.find(r => Object.keys(r.f).some(f => key(r, f) === k)), f = k.slice(k.lastIndexOf('.') + 1), b = r.f[f]; let v = t.value;
  if (!v.trim()) v = b;
  else if (Array.isArray(b)) { v = v.split(',').map(x => x.trim() === '' ? NaN : Number(x)); if (v.length !== b.length || v.some(x => !(x >= 0))) { note = `숫자 ${b.length}개를 쉼표로 적어 주세요`; dock(); return; } }
  else if (typeof b === 'number') { const sg = (cat.core.signed || []).includes(r.t + '.' + f); v = Number(v.replace(/,/g, '')); if (!(sg ? v >= -100 : v >= 0)) { note = sg ? '숫자를 적어 주세요' : '0 이상 숫자를 적어 주세요'; dock(); return; } }   // v0.18.64 음수 칸
  if (J(v) === J(b)) delete st.values[k]; else st.values[k] = v;
  const h = t.closest('[data-cell]'), td = h.tagName === 'TD', box = document.createElement(td ? 'tr' : 'div'); box.innerHTML = td ? cell(r, f) : field(r, f); const nw = box.firstElementChild; h.replaceWith(nw); if (td) labelCells(nw.closest('.tw')); touch();
});
document.addEventListener('pointerover', pt);
document.addEventListener('click', async e => {
  pt(e);
  const t = e.target.closest('button'); if (!t) { if (e.target.closest('dialog.pic')) $('#dlg').close(); return; }
  const d = t.dataset;
  if (t.id === 'moreTabs') { $('#sheet').hidden = !$('#sheet').hidden; t.setAttribute('aria-expanded', !$('#sheet').hidden); return; }
  $('#sheet').hidden = true;
  if (d.tab) { tab = d.tab; arm = ''; render(); scrollTo(0, 0); }
  else if (t.id === 'refresh') refresh();
  else if (t.id === 'psend') pushSend();   // 1.0.4 폰 알림
  else if (t.id === 'tfresh') { testBusy = true; render(); try { tests = await call('teststatus', { fresh: true }); } catch (err) { note = err.message; } testBusy = false; render(); }
  else if (t.id === 'more') { show += 60; list(); }
  else if (d.ptadd) { playEdit(+d.ptadd, ts => { const n = ts.findIndex(x => !x.to), at = n < 0 ? ts.length : n, prev = at ? ts[at - 1].to : 0; ts.splice(at, 0, { to: prev + 10, gems: 0, item: '', count: 0, item2: '', count2: 0, title: '' }); }); render(); }   // 1.0.13 놀이마당
  else if (d.ptdel) { const [i, n] = d.ptdel.split('.'); playEdit(+i, ts => ts.splice(+n, 1)); render(); }
  else if (d.ptcopy) { st.arcade.w[playWk(1)] = playOf(0); touch(); render(); }
  else if (d.ptprev) { const ts = playOf(+d.ptprev), g = $('#dlg'); g.className = '';
    g.innerHTML = `<h2>주간 보상</h2><p class="hint">${LiveCore.playDates(playWk(+d.ptprev))}</p><ul>${ts.map((x, n) => `<li><b>${playRange(ts, n)}</b> ${esc([x.title && `칭호 [${itemName('title:' + x.title).replace('칭호 ', '')}]`, x.gems && `보석 ${x.gems}`, x.item && `${itemName(x.item)} ${x.count}`, x.item2 && `${itemName(x.item2)} ${x.count2}`].filter(Boolean).join(' · ') || '없음')}</li>`).join('')}</ul><div class="acts"><button data-close>닫기</button></div>`; g.showModal(); }
  else if (d.ptpick) { const [i, g] = d.ptpick.split('.'), wk = playWk(+i), a = (Array.isArray(st.arcade.g[wk]) ? st.arcade.g[wk] : LiveCore.playGames(st.arcade.g, wk)).slice(); st.arcade.g[wk] = a.includes(g) ? a.filter(x => x !== g) : a.concat(g); touch(); render(); }
  else if (d.ptauto) { delete st.arcade.g[playWk(+d.ptauto)]; touch(); render(); }
  else if (d.ptgame) { playGame = d.ptgame; render(); }
  else if (t.id === 'ptfresh') { play = null; playErr = ''; render(); }
  else if (d.ptout) { if (!confirm(`${PLAY[playGame]} 순위에서 이 기록을 뺄까요? 이번 주에는 이 게임 순위에 다시 못 올라와요.`)) return; t.disabled = true; try { play = await call('arcade', { action: 'admin_remove', game: playGame, to: d.ptout }); } catch (er) { alert(er.message); } render(); }
  else if (d.vm) { vmode = d.vm; render(); }
  else if (d.rf !== undefined) { rf = d.rf; render(); }   // 12/11 제보 칩
  else if (d.rk !== undefined) { rk = d.rk; render(); }
  else if (d.donegrp !== undefined) { for (const r of agroups[+d.donegrp] || []) done.add(r.id); render(); call('admin', { action: 'done', json: J([...done]) }).catch(fail); }
  else if (d.only !== undefined) { only = !!d.only; show = 60; render(); }   // 12/11 값·글 [바뀐 값만]/[전체]
  else if (d.tb) { table = d.tb; q = ''; show = 60; render(); }
  else if (d.evf) { evf[tab] = d.evf; render(); }
  else if (t.id === 'add') { const id = Date.now().toString(36); evf[tab] = 'on'; vq[tab] = ''; openC.add(id); st[tab].push(tab === 'events' ? { id, title: '', from: day(0), until: day(3), cropMult: 1, attGems: 0, attWeek: 0, attItem: '', attCount: 0 } : { id, title: '', text: '', from: day(0), until: day(7), gold: 0, gems: 0, item: '', count: 0, to: '' }); touch(); render(); }
  else if (d.cloth !== undefined) { const i = +d.cloth, spec = clothSpec(i), n = st.notices[i]; if (!spec) { note = '옷을 목록에서 골라 주세요'; dock(); return; } const k = ['', '2', '3', '4', '5'].find(k => !String(n['item' + k] || '').trim()); if (k === undefined) { note = '아이템 칸 5개가 다 찼어요'; dock(); return; } n['item' + k] = spec; n['count' + k] = 1; touch(); render(); }   // 1.0.11 옷 만들기
  else if (d.del) { if (d.arm) { st[d.del].splice(+d.i, 1); touch(); render(); } else { d.arm = 1; t.textContent = '정말 지우기'; } }
  else if (t.id === 'undo') { if (arm === 'undo') { st = copy(pub); touch(); render(); } else { arm = 'undo'; dock(); } }
  else if (t.id === 'back') rollbackAsk();
  else if (t.id === 'apply') review();
  else if (d.send) send(d.send, t);
  else if (d.close !== undefined) $('#dlg').close();
  else if (d.shot) { const s = await shot(d.shot); if (!s) return; const g = $('#dlg'), m = new Image(); m.src = s; m.alt = '제보 화면'; g.className = 'pic'; g.replaceChildren(m); g.showModal(); }
  else if (d.done) { done.has(d.done) ? done.delete(d.done) : done.add(d.done); render(); call('admin', { action: 'done', json: J([...done]) }).catch(fail); }
  else if (t.id === 'find') findPlayer();   // v0.18.55
  else if (d.pic !== undefined && d.a) { st[d.a][d.i].icon = d.pic; touch(); render(); }   // 1.0.4 소식 창 그림
  else if (t.id === 'loadpre') { if (srv.pre && srv.pre.state && confirm('[나에게만 먼저]에 저장한 내용으로 바꿀까요? (지금 고치던 것은 사라져요)')) { st = fill(copy(srv.pre.state)); touch(); render(); } }   // 1.0.4 다른 기기에서 써 둔 것 이어서
  else if (t.id === 'bfresh') { balL = null; balErr = ''; render(); }
  else if (d.bopen) { balOpen = Number(d.bopen); render(); }
  else if (t.id === 'trfresh') { testersL = null; testersErr = ''; render(); }
  else if (t.id === 'tcopy') { try { await navigator.clipboard.writeText(testersL.map(x => x.e).join(', ')); t.textContent = '복사했어요'; } catch (er) { alert('복사하지 못했어요'); } }
  else if (d.tdone && t.dataset.armed !== '1') { document.querySelectorAll('[data-tdone][data-armed="1"]').forEach(b => { b.dataset.armed = ''; b.textContent = '넣음'; }); t.dataset.armed = '1'; t.textContent = '콘솔에 넣었어요 (지우기)'; }   // 12/16 한 번 눌러 실수로 지우지 않게 (복구 안 됨)
  else if (d.tdone) { t.disabled = true; try { await call('tester', { action: 'done', email: d.tdone }); testersL = testersL.filter(x => x.e !== d.tdone); render(); } catch (er) { alert(er.message); t.disabled = false; } }
  else if (t.id === 'vfresh') { villErr = ''; loadVill(); }   // 1.0.1 [마을]
  else if (t.id === 'pfresh') { ptmErr = ''; loadPtm(); }   // 12/28 [플레이 시간]
  else if (d.prange) { prange = +d.prange; render(); }
  else if (d.vf) { vf = d.vf; render(); }
  else if (d.vs) { vs = d.vs; render(); }
  else if (d.aucx) aucCancelAsk(d.aucx, d.who || '');   // 1.0.3 경매 취소
  else if (d.pfind) { tab = 'players'; render(); $('#pq').value = d.pfind; findPlayer(); }
  else if (d.tester) { const a = st.settings.testers = (st.settings.testers || []).slice(), i = a.findIndex(x => x.id === d.tester); if (i >= 0) a.splice(i, 1); else a.push({ id: d.tester, name: d.tname || '' }); touch(); render(); }   // 1.0.3 테스터만 최소 버전
  else if (d.tdel) { st.settings.testers = (st.settings.testers || []).filter(x => x.id !== d.tdel); touch(); render(); }
  else if (d.descdel) { descDelAsk(d.descdel); }
  else if (d.signdel) { signDelAsk(d.signdel); }
  else if (d.photodown || d.photoup) {   // 1.0.11 사진 신고: 내리기(남에게 숨김) / 다시 보이기(신고 수 0부터)
    const k = d.photodown || d.photoup, down = !!d.photodown;
    if (!confirm(down ? '이 사진을 다른 사람에게 안 보이게 할까요?' : '이 사진을 다시 보이게 할까요? (신고 수는 0부터)')) return;
    try { await call('photo', { action: 'takedown', text: k, n: down ? 1 : 0 }); alert(down ? '사진을 내렸어요' : '사진을 다시 보이게 했어요'); }
    catch (err) { alert(err.message); }
  }
  else if (d.rename) { const r = reports.find(x => x.id === d.rename); renameAsk(d.rename, r && r.kind === 'worker_name'); }
  else if (d.renameP) renameAsk(d.renameP, false);
  else if (d.gift) { const id = Date.now().toString(36); st.notices.push({ id, title: '선물이 도착했어요', text: '', from: day(0), until: day(7), gold: 0, gems: 0, item: '', count: 0, to: d.gift }); tab = 'notices'; touch(); render(); }
});
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.id === 'pq') findPlayer(); });
let rsz = 0; addEventListener('resize', () => { clearTimeout(rsz); rsz = setTimeout(() => { if ((tab === 'dash' || (tab === 'play' && document.activeElement?.id !== 'pone')) && cat) render(); }, 300); });   // 12/9 그래프 폭
start();   // v0.18.64 저장된 세션이 있으면 로그인 없이
}
