// 1.0.4 폰 알림: 서버(push.js)는 매시 정각에, 시작 뒤 125분 안이면 보낸다 → 다음 정각이 그보다 늦으면 안 감
const late = a => Math.ceil(Date.now() / 3600000) * 3600 - a >= 125 * 60;
// 매직가든 운영실: 바꾼 내용을 검사하고 게임이 읽는 값표로 바꾼다 (가공품 값 식은 MagicGardenBuilder.ApplyProcessedPrices와 같음)
//  cat = live.py catalog가 만든 값 목록 · st = 운영실에서 바꾼 내용 {values, events, notices, settings}
// 1.0.4 로비 [매직가든 소식] 창: 소개·그림·버튼 (앱 LobbyNewsPanel이 읽음, 모르는 값은 버림)
const news = e => { const o = {}, ic = String(e.icon || ''), bt = String(e.btn || ''), ds = String(e.desc || '').trim().slice(0, 200); if (/^(letter|gift|festival|star|heart|coin|gem|book|flags|fireworks)$/.test(ic)) o.icon = ic; if (bt === 'invite') o.btn = bt; if (ds) o.desc = ds; return o; };
(function (root) {
const has = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
// 1.0.11 옷 선물: 옷 ID 또는 'cloth:옷ID|이동,작업,체력,운반|최대|남은' (게임 ClothGift.Parse와 같게)
const clothOk = (cat, i) => { const m = /^(?:cloth:)?([a-z0-9_]+)(?:\|(\d+),(\d+),(\d+),(\d+)(?:\|(\d*)(?:\|(\d*))?)?)?$/.exec(String(i)); return !!m && cat.rows.some(r => r.t === 'cloth' && r.i === m[1]) && [2, 3, 4, 5].every(k => m[k] === undefined || +m[k] <= 5) && (m[6] === undefined || m[6] === '' || +m[6] <= 20); };
const rint = x => { const f = Math.floor(x), d = x - f; return d > .5 || (d === .5 && f % 2) ? f + 1 : f; };   // Unity RoundToInt와 같게
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// v0.18.54 금주의 일꾼 옷 등급 기본값 (서버 social.js CLOTH_TIER와 같게 · 여기 없는 옷 = 1)
const WW_TIER = {
  casual: 1, work: 1, raincoat: 1, straw: 1, rain_boots: 1,
  sweater: 2, suit: 2, dress: 2, baker: 2, gardener: 2, postman: 2, explorer: 2,
  hoodie: 2, overalls: 2, cafe_apron: 2, flower_dress: 2, angler: 2,
  hanbok: 3, parka: 3, festival: 3, heart: 3, white_cloak: 3,
  caravan_trader: 3, guild_suit: 3, pungmul: 3, silk_cloak: 3, tal: 3, yukata: 3, star_robe: 4,
  gem_idol: 4, gem_mafia: 4, gem_pirate: 4, gem_royal: 4, gem_sakura: 4, gem_wizard: 4,
  xmas_rudolph: 4, xmas_santa: 4, legend_star: 4, legend_work: 4,
};

// 1.0.13 마을 놀이마당 주간 보상 (서버 arcade.js·claim_gifts.js와 같게): 주 번호 = 한국 월요일 0시에 바뀜 · 그 주에 정한 것 → 없으면 그 전에 마지막으로 정한 것 → 기본
const PLAY_TIERS = [{ to: 1, gems: 5, item: 'scroll_random', count: 2, item2: '', count2: 0, title: 'play_king' }, { to: 3, gems: 3, item: 'scroll_random', count: 1, item2: '', count2: 0, title: '' }];
const playWeek = t => Math.floor(((t || Date.now()) / 36e5 + 9 + 72) / 168);
const playTiers = (w, wk) => { const k = Object.keys(w || {}).map(Number).filter(n => n <= wk && Array.isArray(w[n]) && w[n].length).sort((a, b) => b - a)[0]; return JSON.parse(JSON.stringify(k === undefined ? PLAY_TIERS : w[k])); };
const playDates = wk => { const f = d => { const x = new Date((wk * 7 - 3 + d) * 864e5); return `${x.getUTCMonth() + 1}월 ${x.getUTCDate()}일`; }; return `${f(0)}(월) ~ ${f(6)}(일)`; };

// 1.1 이번 주 세 게임: 고른 것(arcade.g[주]) → 셈 (서버 arcade.js gamesOf·weekPick과 숫자까지 같게)
const GAMES = ['box', 'guard', 'night', 'stack', 'camel', 'bus'], PLAY_NAMES = { box: '와르르 수확상자', guard: '내 밭을 지켜줘!', night: '오늘도 무사히', stack: '차곡차곡 수확탑', camel: '껑충껑충 낙타', bus: '어서 타세요!' };
const OLD3 = ['box', 'guard', 'night'];
const okPick = l => Array.isArray(l) && l.length === 3 && new Set(l).size === 3 && l.every(g => GAMES.includes(g));
// 주 번호 → 그 주 세 게임 (사용자 12/26): 새 게임이 나온 첫 주(START_WEEK) = 새 셋 → 그 뒤는 무작위, 지난주 게임은 많아야 하나만 다시. picks = 운영실에서 고른 주
//  ArcadeServer.PickOf(앱) · arcade.js · core.js 셋이 숫자까지 같게 ★ 출시할 때 START_WEEK을 게시하는 주로 셋 다 바꿀 것
const START_WEEK = 2974, NEW3 = ['stack', 'camel', 'bus'];
function weekPick(wk, picks) {
  picks = picks || {}; let cur = OLD3;
  for (let w = START_WEEK; w <= wk; w++) {
    if (okPick(picks[w])) { cur = GAMES.filter(g => picks[w].includes(g)); continue; }
    if (w === START_WEEK) { cur = NEW3; continue; }
    const opts = [];
    for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) for (let k = j + 1; k < 6; k++) { const t = [GAMES[i], GAMES[j], GAMES[k]]; if (t.filter(g => cur.includes(g)).length <= 1) opts.push(t); }
    let s = (w * 7919 + 13) % 2147483647; for (let i = 0; i < 3; i++) s = s * 16807 % 2147483647;
    cur = opts[s % opts.length];
  }
  return cur;
}
const playGames = (all, wk) => { all = all || {}; return okPick(all[wk]) ? GAMES.filter(g => all[wk].includes(g)) : weekPick(wk, all); };

function baseOf(cat) {
  if (cat._base) return cat._base;
  const b = {};
  for (const r of cat.rows) { b[r.t] = b[r.t] || {}; b[r.t][r.i] = Object.assign(b[r.t][r.i] || {}, r.f); }
  return cat._base = b;
}
function names(cat) { if (!cat._names) { cat._names = {}; for (const r of cat.rows) for (const f in r.f) cat._names[`${r.t}.${r.i}.${f}`] = r.t === 'config' ? r.n : `${r.n} · ${cat.tables[r.t].f[f] || f}`; } return cat._names; }

function prices(cat) {
  const b = baseOf(cat), p = {};
  for (const t of ['item', 'crop']) for (const i in b[t]) if (has(b[t][i], 'sellPrice')) p[i] = b[t][i].sellPrice;
  return p;
}
function derived(cat, price0, fixed) {
  const C = cat.core, item = baseOf(cat).item, price = {}, done = new Set(fixed);
  for (const k in price0) if (!has(C.markup, k) || done.has(k)) price[k] = price0[k];
  for (let n = 0; n < 6; n++) for (const r of C.recipes) {
    if (done.has(r.o) || !has(C.markup, r.o) || !has(item, r.o) || r.in.some(s => !has(price, s[0]))) continue;
    const total = r.in.reduce((a, s) => a + price[s[0]] * s[1], 0);
    price[r.o] = Math.max(1, rint(total * C.markup[r.o] / Math.max(1, r.n)));
    done.add(r.o);
  }
  const best = Object.assign({}, price);
  for (let n = 0; n < 6; n++) for (const r of C.recipes) {
    if (!has(best, r.o) || r.g > 0) continue;
    const total = r.in.reduce((a, s) => a + (price[s[0]] || 0) * s[1], 0);
    if (total <= 0) continue;
    const ratio = best[r.o] * Math.max(1, r.n) / total;
    for (const s of r.in) if (has(price, s[0])) best[s[0]] = Math.max(best[s[0]], price[s[0]] * ratio);
  }
  return [price, { wheatBuyPrice: Math.ceil(best.wheat * 1.05), potatoBuyPrice: Math.ceil(best.potato * 1.05) }];
}
// 판매가를 바꾸면 가공품·곡물 가게·거래소 값도 따라간다 (over = {'표.ID.칸': 값}, 직접 정한 값이 먼저)
function follow(cat, over) {
  if (!Object.keys(over).some(k => k.endsWith('.sellPrice'))) return over;
  const p0 = prices(cat), p1 = Object.assign({}, p0), fixed = [], out = Object.assign({}, over), M = cat.core.markup;
  for (const k in over) { const [t, i, f] = k.split('.'); if (f === 'sellPrice') { p1[i] = over[k]; if (t === 'item' && has(M, i)) fixed.push(i); } }
  const [a, ga] = derived(cat, p0, []), [b, gb] = derived(cat, p1, fixed);
  const put = (k, v) => { if (!has(out, k)) out[k] = v; };
  for (const i in M) if (a[i] !== b[i]) put(`item.${i}.sellPrice`, b[i]);
  for (const k in gb) if (ga[k] !== gb[k]) put('config.main.' + k, gb[k]);
  let changed = false;
  const pool = cat.core.pool.map(e => {
    const o = a[e.id] || 0, n = has(b, e.id) ? b[e.id] : p1[e.id] || 0;
    if (e.kind === 0 && o > 0 && n > o) { changed = true; return Object.assign({}, e, { price: Math.ceil(e.price * n / o) }); }
    return e;
  });
  if (changed) out['config.main.exchangePool'] = pool;
  return out;
}
function patches(over) {
  const m = new Map();
  for (const k in over) { const [t, i, f] = k.split('.'), key = t + '.' + i; if (!m.has(key)) m.set(key, { t, id: i, d: {} }); m.get(key).d[f] = over[k]; }
  return [...m.values()].map(x => ({ t: x.t, id: x.id, json: JSON.stringify(x.d), keys: Object.keys(x.d) }));
}

function compile(cat, st, version) {
  const errs = [], warns = [], notes = [], B = baseOf(cat), L = names(cat), s = st.settings || {}, A = ['attendanceGems', 'attendanceWeekGems'].map(k => 'config.main.' + k);
  const when = (x, what) => { const t = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(x || '') ? Date.parse(x + ':00+09:00') / 1000 : NaN; if (!(t > 0)) { errs.push(what + '날짜를 정해 주세요'); return 0; } return t; };
  const cut = v => { v = String(v); return v.length > 30 ? v.slice(0, 30) + '…' : v; };
  const int = v => Math.floor(Number(v) || 0);
  function read(vals, what) {
    const over = {};
    for (const key in vals || {}) {
      let v = vals[key];
      const [t, i, f] = key.split('.'), cur = B[t] && has(B[t], i) && has(B[t][i], f) ? B[t][i][f] : undefined, l = what + (L[key] || key);
      if (cur === undefined) { errs.push(l + ': 지금 앱에 없는 값이에요'); continue; }
      if (Array.isArray(cur)) { if (!Array.isArray(v) || v.length !== cur.length || v.some(x => typeof x !== 'number' || !(x >= 0))) { errs.push(`${l}: 숫자 ${cur.length}개를 쉼표로 적어 주세요`); continue; } }
      else if (typeof cur === 'string') {
        if (typeof v !== 'string' || v.length > 600 || (!v.trim() && cur)) { errs.push(l + ': 글이 비었거나 너무 길어요'); continue; }
        const tok = x => (x.match(/\{\w*\}/g) || []).sort().join();
        if (t === 'quest' && f === 'targetId') {   // 1.0.12 납품 물건: 아는 물건 ID만 · 만들 길이 없는 물건이면 알림 (딸기 주스·털목도리처럼 레시피가 빠진 물건)
          const parts = v.split(',').map(x => x.trim()), made = new Set(cat.core.recipes.map(r => r.o)), was = new Set(cur.split(',').map(x => x.trim().split(':')[0].replace('@S', '')));
          const bad = parts.filter(x => { const m = /^([a-z0-9_]+)(?:@S)?(?::(\d+))?$/.exec(x); return !m || !(has(B.item || {}, m[1]) || has(B.crop || {}, m[1])) || (m[2] !== undefined && !(+m[2] >= 1 && +m[2] <= 9999)); });
          if (bad.length || new Set(parts.map(x => x.split(':')[0])).size !== parts.length) { errs.push(`${l}: '${cut(bad[0] || v)}' — 물건ID:개수 를 쉼표로 적어 주세요 (같은 물건 두 번 X · 앱에 있는 물건만)`); continue; }
          if (cur.includes(',') !== v.includes(',')) { errs.push(l + ': 한 가지 ↔ 여러 가지 납품은 서로 못 바꿔요'); continue; }
          if (!v.includes(',') && v.includes(':')) { errs.push(l + ": 한 가지 납품은 물건ID만 적고, 개수는 '목표 수' 칸에 적어 주세요"); continue; }
          if (!has(over, `quest.${i}.brief`) && !has(vals, `quest.${i}.brief`) && has(B.quest[i], 'brief')) warns.push(l + ": '한 줄 안내'와 대사에도 물건 이름이 있으면 같이 바꿔 주세요");
          for (const x of parts) { const i = x.split(':')[0].replace('@S', ''); if (!was.has(i) && has(B.item || {}, i) && !made.has(i)) warns.push(`${l}: ${(B.item[i].displayName || i)}은(는) 만드는 레시피가 없어요 — 물고기·가축·광물이 아니면 얻을 길이 없을 수 있어요`); }
        }
        if (tok(v) !== tok(cur)) { errs.push(l + ': { } 로 된 자리는 그대로 두어야 해요'); continue; }
      } else {
        const tf = t + '.' + f, signed = (cat.core.signed || []).includes(tf);   // v0.18.64 감정 값 등은 음수도
        if (typeof v !== 'number' || !(signed ? v >= -100 : v >= 0) || v > 2e9) { errs.push(l + (signed ? ': 숫자여야 해요' : ': 0 이상 숫자여야 해요')); continue; }
        if (t === 'config' ? cat.core.types[f] !== 'float' : !['growSeconds', 'buildSeconds', 'seconds'].includes(f) && !(cat.core.floats || []).includes(tf)) v = rint(v);
        if ((t === 'weekly' && f === 'amount' || t === 'ach' && f === 'goal') && v < 1) { errs.push(l + ': 1 이상이어야 해요'); continue; }
        const isBool = (cat.core.bools || []).includes(tf);   // 1.0.8 켜고 끄는 칸 (지역 '곧 열려요')
        if (isBool && v !== 0 && v !== 1) { errs.push(l + ': 0(꺼짐) 또는 1(켜짐)만 적어 주세요'); continue; }
        if (!isBool && cur > 0 && (v > cur * 10 || v < cur / 10)) warns.push(`${l}: ${cur} → ${v} (10배 넘게 바뀌어요)`);
      }
      if (same(v, cur)) continue;
      over[key] = v; notes.push(`${l}: ${cut(cur)} → ${cut(v)}`);
    }
    for (const i of new Set(Object.keys(over).filter(k => /^crop\..*\.(sellPrice|seedCost)$/.test(k)).map(k => k.split('.')[1]))) {
      const g = k => has(over, `crop.${i}.${k}`) ? over[`crop.${i}.${k}`] : B.crop[i][k];
      if (g('seedCost') >= g('sellPrice')) warns.push(`${what}${B.crop[i].displayName}: 씨앗 값이 파는 값 이상이라 손해예요`);
    }
    return over;
  }
  const over = read(st.values, ''), ground = follow(cat, over), events = [], attEv = [], att0 = k => has(over, k) ? over[k] : B.config.main[k.split('.')[2]];
  // v0.18.56 출석 7일 표 (날마다 보석·아이템) — 서버 gems.js가 그날 칸을 주고, 앱 도장판이 sheet.att로 그린다
  const SA = st.att || {}, defG = d => d === 6 ? att0(A[1]) : att0(A[0]);
  const oldDays = () => [0, 1, 2, 3, 4, 5, 6].map(d => d === 6 && SA.weekItem ? { item: SA.weekItem, count: SA.weekCount } : { item: SA.item, count: SA.count });
  const days = (Array.isArray(SA.days) && SA.days.length === 7 ? SA.days : oldDays()).map((x, d) => {
    x = x || {};
    const g = x.gems === '' || x.gems == null ? defG(d) : int(x.gems), it = String(x.item || '').trim(), c = Math.min(99, int(x.count));
    if (g < 0 || g > 300) errs.push(`출석 ${d + 1}일째: 보석은 0~300개예요`);
    if (it && !cat.rows.some(r => r.i === it)) errs.push(`출석 ${d + 1}일째: 아이템을 목록에서 골라 주세요`);
    if (it && c < 1) errs.push(`출석 ${d + 1}일째: 아이템 개수를 적어 주세요`);
    return { gems: g, item: c > 0 ? it : '', count: it ? c : 0 };
  });
  const nmOf = i => { const r = cat.rows.find(x => x.i === i); return r ? r.n : i; };
  const dayText = (x, d) => `${d + 1}일째 ` + ([x.gems && `보석 ${x.gems}`, x.count && `${nmOf(x.item)} ${x.count}개`].filter(Boolean).join(' + ') || '없음');
  days.forEach((x, d) => { if (x.gems !== defG(d) || x.count) notes.push('출석 ' + dayText(x, d)); });
  for (const e of st.events || []) {
    const nm = `[이벤트 ${e.title || '이름 없음'}] `, a = when(e.from, nm), b = when(e.until, nm), ev = read(e.values, nm), mult = Number(e.cropMult) || 1;
    if (b <= a) errs.push(nm + '끝나는 때가 시작보다 늦어야 해요');
    if (!(mult >= .1 && mult <= 5)) errs.push(nm + '작물 값 배율은 0.1~5배까지예요');
    if (mult !== 1) {
      for (const i in B.crop) { const k = `crop.${i}.sellPrice`, v = has(over, k) ? over[k] : B.crop[i].sellPrice; if (v > 0 && !has(ev, k)) ev[k] = Math.max(1, rint(v * mult)); }
      notes.push(`${nm}작물 파는 값 ${mult}배`);
    }
    const g = int(e.attGems) || att0(A[0]), w = int(e.attWeek) || att0(A[1]);
    const ai = String(e.attItem || '').trim(), ac = int(e.attCount) || 0;   // v0.18.55
    let evDays = null;
    if (ai && ac > 0 || int(e.attGems) || int(e.attWeek)) {
      if (ai && !cat.rows.some(r => r.i === ai)) errs.push(nm + '출석 아이템을 목록에서 골라 주세요');
      if (int(e.attGems) || int(e.attWeek)) { ev[A[0]] = g; ev[A[1]] = w; }
      evDays = days.map((x, d) => ({ gems: (d === 6 ? int(e.attWeek) : int(e.attGems)) || x.gems, item: ai && ac > 0 ? ai : x.item, count: ai && ac > 0 ? Math.min(99, ac) : x.count }));
      attEv.push({ from: a, until: b, gems: g, week: w, days: evDays });
      notes.push(nm + '출석: ' + evDays.map(dayText).join(' · '));
    }
    const full = follow(cat, Object.assign({}, over, ev)), d = {};
    for (const k in full) if (!same(full[k], ground[k])) d[k] = full[k];
    // 1.0.1 모두 함께 모으기 (서버 together.js · 게임 TogetherEvent) — 물건을 고르면 켜짐
    let tog = null;
    const ti = String(e.togItem || '').trim();
    if (ti) {
      const ok = id => cat.rows.some(r => r.i === id) || id === 'boost_ticket', goal = int(e.togGoal), tiers = [];
      if (!cat.rows.some(r => r.i === ti && ['item', 'crop'].includes(r.t))) errs.push(nm + '모으기: 모을 물건을 목록에서 골라 주세요');
      if (goal < 1 || goal > 1e9) errs.push(nm + '모으기: 목표 개수를 적어 주세요');
      for (const k of [1, 2, 3]) {
        const min = int(e['t' + k + 'Min']), gold = int(e['t' + k + 'Gold']), gems = int(e['t' + k + 'Gems']), it = String(e['t' + k + 'Item'] || '').trim(), c = it ? int(e['t' + k + 'Count']) : 0;
        if (!min) continue;
        if (gold < 0 || gold > 1e7 || gems < 0 || gems > 300 || c < 0 || c > 9999) errs.push(`${nm}모으기 구간 ${k}: 골드 1,000만 · 보석 300 · 아이템 9,999개까지예요`);
        if (it && !ok(it)) errs.push(`${nm}모으기 구간 ${k}: 없는 아이템이에요: ${it}`);
        if (it && c < 1) errs.push(`${nm}모으기 구간 ${k}: 아이템 개수를 적어 주세요`);
        tiers.push({ min, gold, gems, item: c > 0 ? it : '', count: c });
      }
      tiers.sort((x, y) => x.min - y.min);
      if (!tiers.length) errs.push(nm + '모으기: 구간을 하나 이상 적어 주세요 (몇 개 이상 → 보상)');
      tog = { item: ti, goal, tiers };
      notes.push(`${nm}모두 함께 모으기: ${nmOf(ti)} ${goal.toLocaleString()}개 · ` + tiers.map((t, k) => `${t.min.toLocaleString()}개↑ ` + ([t.gold && `${t.gold.toLocaleString()}G`, t.gems && `보석 ${t.gems}`, t.count && `${t.item === 'boost_ticket' ? '힘내기 30분 이용권' : nmOf(t.item)} ${t.count}`].filter(Boolean).join('+') || '없음')).join(' / ') + ' · 못 채우면 구간 1 이상 낸 사람에게 힘내기 30분 이용권');
    }
    // 1.0.3 운영자 경매 (서버 auction.js · 게임 AuctionSystem) — 물건을 고르면 켜짐
    let auc = null;
    const ai2 = String(e.aucItem || '').trim();
    if (ai2) {
      const okG = id => cat.rows.some(r => r.i === id) || id === 'boost_ticket';
      const cur = String(e.aucCur || 'gold').trim(), count = int(e.aucCount) || 1, start = int(e.aucStart), step = int(e.aucStep) || 1, winners = int(e.aucWinners) || 1;
      if (!okG(ai2)) errs.push(nm + '경매: 물건을 목록에서 골라 주세요');
      if (cur !== 'gold' && cur !== 'gems' && !cat.rows.some(r => r.i === cur && ['item', 'crop'].includes(r.t))) errs.push(nm + '경매: 값을 낼 것은 골드·보석 또는 목록의 아이템이에요');
      if (count < 1 || count > 9999) errs.push(nm + '경매: 물건 개수는 1~9,999개예요');
      if (start < 1 || start > 1e9) errs.push(nm + '경매: 시작 값을 적어 주세요');
      if (step < 1 || step > 1e8) errs.push(nm + '경매: 최소 올림 값은 1 이상이에요');
      if (winners < 1 || winners > 100) errs.push(nm + '경매: 이기는 사람 수는 1~100명이에요');
      if ((b - a) < 600) errs.push(nm + '경매: 10분 이상 열어 주세요');
      auc = { item: ai2, count, start, step, winners, cur };
      const curNm = cur === 'gold' ? '골드' : cur === 'gems' ? '보석' : nmOf(cur);
      notes.push(`${nm}경매: ${ai2 === 'boost_ticket' ? '힘내기 30분 이용권' : nmOf(ai2)} ${count}개 · ${winners}명 · ${curNm} ${start.toLocaleString()}부터 ${step.toLocaleString()}씩`);
    }
    // 1.0.11 운영실 퀘스트 (게임 AdminQuest) — 모을 물건을 하나라도 적으면 켜짐
    let aq = null;
    const aqParts = [1, 2, 3].map(k => ({ item: String(e['aq' + k + 'Item'] || '').trim(), count: int(e['aq' + k + 'Count']) })).filter(x => x.item);
    if (aqParts.length) {
      for (const x of aqParts) {
        if (!cat.rows.some(r => r.i === x.item && ['item', 'crop'].includes(r.t))) errs.push(nm + '운영실 퀘스트: 모을 물건을 목록에서 골라 주세요: ' + x.item);
        if (x.count < 1 || x.count > 9999) errs.push(nm + '운영실 퀘스트: 개수는 1~9,999개예요: ' + x.item);
      }
      const ag = int(e.aqGold), am = int(e.aqGems), ai3 = String(e.aqItem || '').trim(), ac3 = ai3 ? int(e.aqCount) : 0;
      if (ag < 0 || ag > 1e7 || am < 0 || am > 300 || ac3 < 0 || ac3 > 9999) errs.push(nm + '운영실 퀘스트: 골드 1,000만 · 보석 300 · 아이템 9,999개까지예요');
      if (ai3 && !(cat.rows.some(r => r.i === ai3) || ai3 === 'boost_ticket' || clothOk(cat, ai3))) errs.push(nm + '운영실 퀘스트: 없는 보상 아이템이에요: ' + ai3);
      if (ai3 && ac3 < 1) errs.push(nm + '운영실 퀘스트: 보상 아이템 개수를 적어 주세요');
      if (!ag && !am && !ac3) errs.push(nm + '운영실 퀘스트: 보상을 하나 이상 적어 주세요');
      aq = { title: String(e.aqTitle || '').trim().slice(0, 40), who: String(e.aqWho || '').trim().slice(0, 10), items: aqParts, gold: ag, gems: am, item: ac3 > 0 ? ai3 : '', count: ac3 };
      notes.push(`${nm}운영실 퀘스트: ` + aqParts.map(x => `${nmOf(x.item)} ${x.count}`).join(' · ') + ' → ' + ([ag && `${ag.toLocaleString()}G`, am && `보석 ${am}`, ac3 && `${ai3.startsWith('cloth:') ? ai3 : nmOf(ai3)} ${ac3}`].filter(Boolean).join(' + ')));
    }
    // 1.0.13 놀이마당 첫 도전: 기간 안에 게임마다 처음 한 판을 끝내면 보석 (서버 arcade.js submit)
    const pg = int(e.playGems);
    if (pg < 0 || pg > 50) errs.push(nm + '놀이마당 첫 도전 보석은 0~50개예요');
    if (pg > 0) notes.push(`${nm}놀이마당 첫 도전: 게임마다 한 번 보석 ${pg}개 (한 주에 세 게임 모두 하면 ${pg * 3}개)`);
    if (e.push !== false && late(a) && b > Date.now() / 1000) notes.push(nm + '시작 시각이 이미 지나서 시작 폰 알림은 안 가요 (필요하면 [공지] 탭 [지금 알림 보내기])');   // 1.0.4 서버는 매시 정각, 시작 뒤 125분 안에만 보냄
    events.push(Object.assign({ id: String(e.id), title: String(e.title || '').slice(0, 30), from: a, until: b, values: patches(d), push: e.push !== false }, news(e), evDays ? { att: evDays } : {}, tog ? { tog } : {}, auc ? { auc } : {}, aq ? { aq } : {}, pg > 0 ? { play: { gems: pg } } : {}));
  }
  {   // 1.0.3 경매끼리 기간이 겹치면 안 됨 (경매상 NPC는 한 명)
    const ac = events.filter(e => e.auc).sort((x, y) => x.from - y.from);
    for (let i = 1; i < ac.length; i++) if (ac[i].from < ac[i - 1].until) errs.push(`[이벤트 ${ac[i].title || '이름 없음'}] 경매 기간이 '${ac[i - 1].title || '이름 없음'}'와 겹쳐요`);
  }
  {   // 1.0.2 모으기 이벤트끼리 기간이 겹치면 안 됨 (게임 카드는 하나만 보임)
    const tg = events.filter(e => e.tog).sort((x, y) => x.from - y.from);
    for (let i = 1; i < tg.length; i++) if (tg[i].from < tg[i - 1].until) errs.push(`[이벤트 ${tg[i].title || '이름 없음'}] 모두 함께 모으기 기간이 '${tg[i - 1].title || '이름 없음'}'와 겹쳐요`);
  }
  const att = { gems: days[0].gems, week: days[6].gems, item: '', count: 0, days, events: attEv };
  // v0.18.54 금주의 일꾼 기준 (서버 social.js가 읽음) — 옷 등급표는 앱의 옷 전부, 정하지 않은 옷 = WW_TIER 기본 또는 1
  const W = st.ww || {}, wl = Number(W.look ?? 45), wu = Number(W.up ?? 10), wc = Number(W.cap ?? 10000), wo = Number(W.outer ?? 20), tiers = {};
  if (!(wl >= 0 && wl <= 100)) errs.push('금주의 일꾼: 옷 점수 비율은 0~100이에요');
  if (!(wu >= 0 && wl + wu <= 100)) errs.push('금주의 일꾼: 강화 점수는 0 이상, 옷 + 강화가 100 이하예요');   // 1.0.3
  if (!(wc >= 100 && wc <= 1e6)) errs.push('금주의 일꾼: 일 만점 횟수는 100~1,000,000이에요');
  if (!(wo >= 0 && wo <= 100)) errs.push('금주의 일꾼: 겉옷 무게는 0~100이에요');
  for (const i in (B.cloth || {})) {
    const v = W.tiers && has(W.tiers, i) ? Number(W.tiers[i]) : has(WW_TIER, i) ? WW_TIER[i] : 1;
    if (!(v >= 0 && v <= 4) || v !== Math.floor(v)) errs.push(`금주의 일꾼: ${B.cloth[i].displayName || i} 등급은 0~4예요`);
    tiers[i] = v;
  }
  const ww = { look: wl, up: wu, work: 100 - wl - wu, cap: Math.floor(wc), outer: wo, tiers };
  if (wl !== 45 || wu !== 10 || wc !== 10000 || wo !== 20) notes.push(`금주의 일꾼: 옷 ${wl} : 일 ${100 - wl - wu} : 강화 ${wu} · 일 만점 ${Math.floor(wc).toLocaleString()}번 · 겉옷 무게 ${wo}%`);
  const tierNotes = Object.keys(W.tiers || {}).filter(i => has(B.cloth || {}, i) && W.tiers[i] !== (has(WW_TIER, i) ? WW_TIER[i] : 1));
  if (tierNotes.length) notes.push('금주의 일꾼 옷 등급: ' + tierNotes.map(i => `${B.cloth[i].displayName || i} ${W.tiers[i]}`).join(', '));
  const off = (s.off || []).filter(f => has(cat.features, f));
  for (const [k, u, n] of [['minAndroid', 'urlAndroid', '안드로이드'], ['minIos', 'urlIos', '아이폰']]) {
    if (s[u] && !/^https:\/\/(play\.google\.com|apps\.apple\.com)\//.test(s[u])) errs.push(n + ' 스토어 주소가 이상해요');
    if (!s[k]) continue;
    if (!/^\d+\.\d+\.\d+$/.test(s[k])) errs.push(`${n} 최소 버전은 0.18.51처럼 적어 주세요`);
    warns.push(`${n}: ${s[k]}보다 옛 버전은 못 들어와요. 스토어에 새 버전이 올라와 있어야 해요`);
    if (!s[u]) errs.push(n + ' 스토어 주소를 적어 주세요');
  }
  // 1.0.3 테스터만 최소 버전: 고른 계정(서버 live.js가 계정 번호로 봄)만 이 버전보다 옛 앱이면 업데이트 화면
  const testers = (Array.isArray(s.testers) ? s.testers : []).filter(x => x && typeof x.id === 'string' && /^[A-Za-z0-9_-]{6,64}$/.test(x.id)).slice(0, 200);
  if (s.testMin) {
    if (!/^\d+\.\d+\.\d+$/.test(s.testMin)) errs.push('테스터 최소 버전은 1.0.3처럼 적어 주세요');
    else if (!testers.length) warns.push('테스터 최소 버전을 적었지만 고른 테스터가 없어요');
    else warns.push(`테스터 ${testers.length}명(${testers.map(x => x.name || x.id).join(', ')}): ${s.testMin}보다 옛 버전이면 업데이트 화면이 떠요. TestFlight·비공개 테스트에 새 버전이 올라와 있어야 해요`);
  }
  if (s.maintenance) warns.push('점검 중이 켜져 있어요. 운영자 말고는 아무도 못 들어와요');
  if (off.length) notes.push('닫은 기능: ' + off.map(f => cat.features[f]).join(', '));
  const notices = (st.notices || []).map(n => {
    const nm = `[공지 ${n.title || '제목 없음'}] `, a = when(n.from, nm), b = when(n.until, nm), g = int(n.gold), m = int(n.gems), it = String(n.item || ''), c = it ? int(n.count) : 0;
    if (!String(n.title || '').trim() || !String(n.text || '').trim()) errs.push(nm + '제목과 글을 적어 주세요');
    if (b <= a) errs.push(nm + '끝나는 때가 시작보다 늦어야 해요');
    if (String(n.title).length > 30 || String(n.text).length > 300) errs.push(nm + '제목 30자 · 글 300자까지예요');
    if (g < 0 || g > 1e7 || m < 0 || m > 1000 || c < 0 || c > 9999) errs.push(nm + '선물은 골드 1,000만 · 보석 1,000 · 아이템 9,999개까지예요');
    // 1.0.4 아이템 5칸 (item·item2~5)
    const its = ['', '2', '3', '4', '5'].map(k => { const i = String(n['item' + k] || '').trim(); return { i, c: i ? int(n['count' + k]) : 0 }; });
    for (const { i, c: ci } of its) {
      if (i && !['item', 'crop', 'facility'].some(t => has(B[t], i)) && !cat.rows.some(r => r.t === 'gift' && r.i === i) && i !== 'boost_ticket' && !clothOk(cat, i)) errs.push(nm + '없는 아이템이에요: ' + i);   // 1.0.2 사용권·펫 옷도 · 1.0.11 옷·만든 옷
      if (i && ci < 1) errs.push(nm + '아이템 개수를 적어 주세요: ' + i);
      if (ci < 0 || ci > 9999) errs.push(nm + '아이템은 9,999개까지예요');
    }
    if (n.push !== false && !String(n.to || '').trim() && late(a) && b > Date.now() / 1000) notes.push(nm + '보이기 시작이 이미 지나서 폰 알림은 안 가요 (필요하면 맨 위 [지금 알림 보내기])');   // 1.0.4
    notes.push(nm + ([g && `골드 ${g}`, m && `보석 ${m}`, ...its.map(x => x.c && `${x.i} ${x.c}개`)].filter(Boolean).join(' · ') || '선물 없음'));
    return { ...news(n), id: 'd_' + n.id, title: String(n.title || ''), text: String(n.text || ''), gold: g, gems: m, item: its[0].i, count: its[0].c, item2: its[1].i, count2: its[1].c, item3: its[2].i, count3: its[2].c, item4: its[3].i, count4: its[3].c, item5: its[4].i, count5: its[4].c, to: String(n.to || '').trim().slice(0, 64), until: b * 1000, at: a * 1000, push: n.push !== false && !String(n.to || '').trim() };   // 1.0.4 공지도 폰 알림 (한 사람 공지는 X)
  });
  // 1.0.13 놀이마당 주간 보상: 순위 구간(to) 오름차순으로, 구간 밖은 보상 없음(참가 보상 X) · 보상을 아직 못 받은 사람이 있을 수 있어 지난 10주는 남김
  const play = {}, wkNow = playWeek(), PW = (st.arcade && st.arcade.w) || {}, last = Object.keys(PW).map(Number).filter(n => n <= wkNow - 10).sort((a, b) => b - a)[0];
  // 1.1 직접 고른 이번 주·다음 주 세 게임 (지난 것도 모두 남김 — 자동으로 고르는 다음 주가 지난주 셋을 보고 정해져서, 빠지면 주 중간에 바뀜)
  const playPick = {}, PG = (st.arcade && st.arcade.g) || {};
  for (const k in PG) {
    const wk = Number(k); if (!Number.isInteger(wk) || !Array.isArray(PG[k])) continue;
    if (!okPick(PG[k])) { errs.push(`[놀이마당 ${wk === wkNow ? '이번 주' : wk === wkNow + 1 ? '다음 주' : playDates(wk)}] 게임을 꼭 셋 골라야 해요 (지금 ${PG[k].length}개)`); continue; }
    playPick[wk] = GAMES.filter(g => PG[k].includes(g));
    if (wk >= wkNow) notes.push(`[놀이마당 ${wk === wkNow ? '이번 주' : wk === wkNow + 1 ? '다음 주' : playDates(wk)}] 게임 — ${playPick[wk].map(g => PLAY_NAMES[g]).join(' · ')}`);
  }
  for (const k in PW) {
    const wk = Number(k), nm = `[놀이마당 ${wk === wkNow ? '이번 주' : wk === wkNow + 1 ? '다음 주' : playDates(wk)}] `;
    if (!Number.isInteger(wk) || !Array.isArray(PW[k]) || (wk < wkNow - 10 && wk !== last)) continue;
    if (!PW[k].length) { errs.push(nm + '순위 구간이 하나는 있어야 해요'); continue; }
    const seenTo = new Set(), out = PW[k].map(t => {
      const o = { to: int(t.to), gems: int(t.gems), item: String(t.item || '').trim(), count: int(t.count), item2: String(t.item2 || '').trim(), count2: int(t.count2), title: String(t.title || '') };
      const l = nm + `${o.to}등까지: `;
      if (o.to < 1 || o.to > 1000) errs.push(l + '순위는 1~1,000이에요');
      if (seenTo.has(o.to)) errs.push(l + '같은 순위 구간이 두 번 있어요'); seenTo.add(o.to);
      if (o.gems < 0 || o.gems > 300) errs.push(l + '보석은 0~300개예요');
      for (const [i, n] of [['item', 'count'], ['item2', 'count2']]) {
        if (!o[i]) { o[n] = 0; continue; }
        if (o[i].startsWith('title:') || !(cat.rows.some(r => r.i === o[i] && ['item', 'crop', 'facility', 'gift'].includes(r.t)) || o[i] === 'boost_ticket')) errs.push(`${l}아이템 '${o[i]}'을 찾지 못했어요`);
        if (o[n] < 1 || o[n] > 999) errs.push(l + '아이템 개수는 1~999개예요');
      }
      if (o.title && !cat.rows.some(r => r.i === 'title:' + o.title)) errs.push(l + '칭호를 목록에서 골라 주세요');
      if (!o.gems && !o.item && !o.item2 && !o.title) warns.push(l + '보상이 비어 있어요');
      return o;
    }).sort((a, b) => (a.to || 1e9) - (b.to || 1e9));
    play[k] = out;
    if (wk >= wkNow) out.forEach((o, n) => { const from = n ? (out[n - 1].to || 0) + 1 : 1, nmI = i => { const r = cat.rows.find(x => x.i === i); return r ? r.n : i === 'boost_ticket' ? '힘내기 30분 이용권' : i; };
      notes.push(nm + (from < o.to ? `${from}~${o.to}등` : `${o.to}등`) + ' — ' + ([o.title && nmI('title:' + o.title), o.gems && `보석 ${o.gems}`, o.item && `${nmI(o.item)} ${o.count}개`, o.item2 && `${nmI(o.item2)} ${o.count2}개`].filter(Boolean).join(' · ') || '없음')); });
  }
  const sheet = { version, minAndroid: s.minAndroid || '', minIos: s.minIos || '', urlAndroid: s.urlAndroid || '', urlIos: s.urlIos || '', maintenance: !!s.maintenance, maintenanceText: String(s.maintenanceText || '').slice(0, 60), off, values: patches(ground), events, att: days,
    arcade: { w: play, g: playPick },
    testMin: s.testMin && testers.length ? s.testMin : '', testers: s.testMin ? testers.map(x => x.id) : [] };
  // 1.0.4 친구 추천 (서버 social.js refRules가 읽음)
  const R = st.ref || {}, rn = (k, d) => R[k] === undefined || R[k] === '' ? d : Number(R[k]);
  const ref = { from: rn('from', 30), to: rn('to', 10), max: rn('max', 10), hall: rn('hall', 3), off: !!R.off,
    toItem: String(R.toItem || '').trim(), toCount: rn('toCount', 0), fromItem: String(R.fromItem || '').trim(), fromCount: rn('fromCount', 0) };   // 1.0.7 아이템
  const known = new Set(cat.rows.map(x => x.i).concat(['boost_ticket']));
  for (const [k, c, l] of [['toItem', 'toCount', '새 사람'], ['fromItem', 'fromCount', '추천한 사람']]) {
    if (ref[k] && !known.has(ref[k])) errs.push(`친구 추천: ${l} 아이템 '${ref[k]}'을 찾지 못했어요`);
    if (!(ref[c] >= 0 && ref[c] <= 99 && ref[c] === Math.floor(ref[c]))) errs.push(`친구 추천: ${l} 아이템 개수는 0~99예요`);
    if (ref[k] && !ref[c]) errs.push(`친구 추천: ${l} 아이템 개수를 적어 주세요`);
    if (!ref[k]) ref[c] = 0;
  }
  if (ref.toItem || ref.fromItem) notes.push(`친구 추천 아이템: 새 사람 ${ref.toItem ? ref.toItem + ' ' + ref.toCount + '개' : '없음'} · 추천한 사람 ${ref.fromItem ? ref.fromItem + ' ' + ref.fromCount + '개' : '없음'}`);
  if (![ref.from, ref.to].every(x => x >= 0 && x <= 300 && x === Math.floor(x))) errs.push('친구 추천: 보석은 0~300 정수예요');
  if (!(ref.max >= 0 && ref.max <= 100 && ref.max === Math.floor(ref.max))) errs.push('친구 추천: 최대 횟수는 0~100이에요');
  if (!(ref.hall >= 1 && ref.hall <= 9 && ref.hall === Math.floor(ref.hall))) errs.push('친구 추천: 회관 단계는 1~9예요');
  if (ref.from !== 30 || ref.to !== 10 || ref.max !== 10 || ref.hall !== 3) notes.push(`친구 추천: 추천한 사람 보석 ${ref.from} · 새 사람 ${ref.to} · 최대 ${ref.max}번 · 평원 회관 ${ref.hall}단계`);
  if (ref.off) warns.push('친구 추천 받기가 닫혀 있어요');
  return { sheet, att, notices, ww, ref, errs, warns, notes };
}
root.LiveCore = { compile, WW_TIER, playWeek, playTiers, playDates, playGames, weekPick, PLAY_NAMES };
})(typeof module === 'object' && module.exports ? module.exports : window);
