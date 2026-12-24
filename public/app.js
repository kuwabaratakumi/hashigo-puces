import { parisToday, clampToPeriod, addDays, PERIOD } from './schedule.js?v=9dc0297a';
import { dayStrip, parisRow, regionChips, zoneMap, franceMap, viewDay, viewHashigo, viewAll, viewSaved, viewCourse, viewBest, viewCalendar, viewList, setListState, regionAreas, favPanel, favCsv, setZoneRegions, zoneRegion, planCsv, planText, setPlan, encodeShare, decodeShare, shareBox, setShopBy, setMyShops, shopPanel, parseMapsShare, setSaved, setZones, starLabel, esc } from './views.js?v=9dc0297a';
// ぷらり！蚤の市 — パリの蚤の市を日付で見て、同じ日に回れる組み合わせを探す

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 保存できなくても表示は続ける */ } },
};
const VIEWS = ['all', 'list', 'day', 'hashigo', 'saved', 'course', 'best', 'calendar'];
const state = {
  data: null,
  view: 'calendar', // 開いたときはいつもカレンダーから
  hideJan: false,
  calMonth: '2027-02',
  display: store.get('hashigo-puces:display', 'list'), // 選んだ期間の見せ方：list / card
  region: store.get('hashigo-puces:region', 'パリ'),
  regions: store.get('hashigo-puces:regions', null), // えらんでいる地方（いくつでも）
  zonesBy: store.get('hashigo-puces:zones', null) || (() => { const z = store.get('hashigo-puces:zone', 'すべて'); return z && z !== 'すべて' ? { パリ: [z] } : {}; })(),
  zone: [], // いま見ている地方で、えらんでいるエリア（空なら すべて）
  planArmed: false,
  mapOpen: store.get('hashigo-puces:map', true),
  frPanel: false,
  shopPanel: false,
  share: null, // 届いた共有リンクの予定
  frMap: false,
  fold: store.get('hashigo-puces:fold', false),
  menu: false,
  stayOpen: store.get('hashigo-puces:stayOpen', true),
  periods: store.get('hashigo-puces:periods', []),
  pick: '',
  resetArmed: false, // お気に入りのリセット：確認を出しているとき // 期間を選ぶ：先に押した始まりの日
  stay: store.get('hashigo-puces:stay', { from: '', to: '' }),
  date: '',
};
// お気に入りとメモ（このブラウザの中だけに保存）
const saved = {
  fav: store.get('hashigo-puces:fav', {}),
  memo: store.get('hashigo-puces:memo', {}),
  note: store.get('hashigo-puces:note', ''),
};
setSaved(saved);
// 行く予定：{ '2027-01-09': [{ k: 市のid }, { k: 'c:…', n, a, r }] }
let plan = store.get('hashigo-puces:plan', {});
let myshops = store.get('hashigo-puces:myshops', []);
setMyShops(myshops);
setPlan(plan);
// 一覧から消した行（スワイプ）：{ '日付|キー': true }。たたんだ日はこの画面だけ
let hidden = store.get('hashigo-puces:hidden', {});
const closedDays = {};
setListState(hidden, closedDays);
const $ = (s, el = document) => el.querySelector(s);

function render() {
  const today = parisToday();
  const all = state.data;
  if (state.region === 'ストラスブール') state.region = 'アルザス'; // 前の名前で保存していた人
  state.regions = (state.regions || [state.region]).map((r) => (r === 'ストラスブール' ? 'アルザス' : r)).filter((r) => all.regions.includes(r));
  if (!state.regions.length) state.regions = ['パリ'];
  if (!state.regions.includes(state.region)) state.region = state.regions[0];
  const sel = state.regions, paris = sel.includes('パリ');
  setZoneRegions({ ...Object.fromEntries(all.zones.map((z) => [z, 'パリ'])), ...Object.fromEntries(Object.entries(all.regionZones || {}).flatMap(([r, zs]) => zs.map((z) => [z, r]))) });
  // 地方は、その地方の常設だけ。単発・はしごはパリをえらんでいるときだけ
  const data = { ...all, full: all, region: sel.join('・'), sel, markets: all.markets.filter((m) => sel.includes(m.region)), events: paris ? all.events : [], groups: paris ? all.groups : [] };
  if (!VIEWS.includes(state.view)) state.view = 'calendar';
  state.zone = []; // エリアでのしぼりこみは使わない（保存されていても無視）
  // （保存されたエリアは使わない）
  const clampStay = (d) => (d && d >= PERIOD.start && d <= PERIOD.end ? d : '');
  state.stay = { from: clampStay(state.stay.from), to: clampStay(state.stay.to) };
  if (state.stay.from && state.stay.to && state.stay.to < state.stay.from) state.stay = { from: state.stay.to, to: state.stay.from };
  if (!state.date || state.date < PERIOD.start || state.date > PERIOD.end) state.date = clampToPeriod(today);
  document.querySelectorAll('.iconbtn[data-view]').forEach((b) => { b.setAttribute('aria-pressed', String(b.dataset.view === state.view)) });
  $('#regions').innerHTML = parisRow(all, sel) + regionChips(all, sel);
  $('#days').hidden = true; // ヘッダーの日付は出さない
  $('#sharebox').innerHTML = shareBox(all, state.share); $('#sharebox').hidden = !state.share;
  const sp = $('#shoppanel'); sp.innerHTML = state.shopPanel ? shopPanel(all, state.stay) : ''; sp.hidden = !state.shopPanel; $('#shopbtn').setAttribute('aria-expanded', String(state.shopPanel));
  const fp = $('#frpanel'); fp.innerHTML = favPanel(all, state.stay, state.planArmed); fp.hidden = !state.frPanel; $('#mapbtn').setAttribute('aria-expanded', String(state.frPanel)); const fm = $('#frmap'); fm.innerHTML = state.frMap ? franceMap(all, [...state.regions]) : ''; fm.hidden = !state.frMap;
  
  $('#menu').hidden = !state.menu; $('#menubtn').setAttribute('aria-expanded', String(state.menu));
  const body = state.view === 'hashigo' ? viewHashigo(data, state)
    : state.view === 'day' ? viewDay(data, state)
    : state.view === 'saved' ? viewSaved(all, today, state.periods, state.resetArmed)
    : state.view === 'course' ? viewCourse(all, state)
    : state.view === 'best' ? viewBest(data, state)
    : state.view === 'calendar' ? viewCalendar(data, today, state)
    : state.view === 'list' ? viewList(data, state)
    : viewAll(data, today, state);
  // ★ メモの画面はエリアでしぼらないので、地図は出さない。地図はパリだけ
  const area = sel.map((r, i) => {
    const h = r === 'パリ' ? zoneMap(data, state.zone, state.mapOpen, state.date) : regionAreas(data, r, state.zone, state.mapOpen);
    return h;
  }).join('');
  const noArea = state.view === 'saved' || state.view === 'course';
  // エリア欄は本文の上。一括で開閉できる
  const allBtn = `<button type="button" class="btn btn--ghost btn--sm mapall" data-mapall aria-pressed="${state.mapOpen}">エリア欄を${state.mapOpen ? 'すべて閉じる' : 'すべて開く'}</button>`;
  void allBtn; void area; // エリアの詳細（細かいエリア・地図）は表示しない
  $('#main').innerHTML = body;
}

function toggleFav(btn) {
  const key = btn.dataset.fav;
  if (saved.fav[key]) delete saved.fav[key]; else saved.fav[key] = { label: btn.dataset.label };
  store.set('hashigo-puces:fav', saved.fav);
  if (state.view === 'saved') return render();
  // ほかの画面では、書きかけのメモを消さないようにボタンだけ書きかえる
  const on = Boolean(saved.fav[key]);
  document.querySelectorAll('[data-fav]').forEach((b) => {
    if (b.dataset.fav !== key) return;
    b.textContent = on ? '★' : '☆';
    b.setAttribute('aria-pressed', String(on));
    b.setAttribute('aria-label', starLabel(on));
  });
}

function savePlan(d, fn) {
  const next = fn(plan[d] || []);
  if (next.length) plan[d] = next; else delete plan[d];
  store.set('hashigo-puces:plan', plan); setPlan(plan);
}
function download(name, text, type) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function act(t) {
  if (t.dataset.fav) return toggleFav(t);
  if (t.dataset.favReset) {
    if (t.dataset.favReset === 'go') { saved.fav = {}; store.set('hashigo-puces:fav', saved.fav); setSaved(saved); }
    state.resetArmed = t.dataset.favReset === 'arm';
    return render();
  }
  state.resetArmed = false;
  if (t.dataset.forget) {
    delete saved.fav[t.dataset.forget]; delete saved.memo[t.dataset.forget];
    store.set('hashigo-puces:fav', saved.fav); store.set('hashigo-puces:memo', saved.memo);
  } else if (t.dataset.view) { state.view = t.dataset.view; state.pick = ''; }
  else if (t.dataset.menu) {
    state.menu = false;
    if (t.dataset.menu === 'map') { state.frMap = true; state.frPanel = false; state.menu = false; render(); return; }
    if (['course', 'best'].includes(t.dataset.menu)) { state.view = t.dataset.menu; render(); $('#main').scrollIntoView({ block: 'start' }); return; }
    state.view = 'saved'; render();
    const el = t.dataset.menu === 'memo' ? $('#sec-memo') : ($('#sec-fav') || $('#main'));
    el?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    if (t.dataset.menu === 'memo') $('#tripNote')?.focus({ preventScroll: true });
    return;
  }
  else if ('periodSave' in t.dataset) {
    const { from, to } = state.stay;
    if (from && to && !state.periods.some((p) => p.from === from && p.to === to)) { state.periods = [...state.periods, { from, to }].sort((a, b) => a.from.localeCompare(b.from)); store.set('hashigo-puces:periods', state.periods); }
  } else if (t.dataset.period) {
    const [from, to] = t.dataset.period.split('|'); state.stay = { from, to }; state.view = 'calendar'; state.pick = ''; store.set('hashigo-puces:stay', state.stay);
  } else if (t.dataset.periodDel) {
    state.periods = state.periods.filter((p) => `${p.from}|${p.to}` !== t.dataset.periodDel); store.set('hashigo-puces:periods', state.periods);
  }
  else if ('stayClear' in t.dataset) { state.stay = { from: '', to: '' }; store.set('hashigo-puces:stay', state.stay); }
  else if ('stayAll' in t.dataset) { state.stay = { from: PERIOD.start, to: PERIOD.end }; store.set('hashigo-puces:stay', state.stay); }
  else if (t.dataset.date) {
    if (state.view === 'calendar' && t.matches('.cal__day')) {
      // カレンダーの表の中：1回目で始まり、2回目で終わり
      if (!state.pick) { state.pick = t.dataset.date; render(); return; }
      const [a, b] = [state.pick, t.dataset.date].sort();
      state.stay = { from: a, to: b }; state.pick = ''; store.set('hashigo-puces:stay', state.stay);
    } else {
      // 上の日付：押すとその日の表示。ドラッグ（スマホは長押ししてから）で期間の表示に自動で切りかわる
      state.date = t.dataset.date; state.view = 'day'; state.pick = '';
    }
  }
  else if (t.dataset.goto) { state.date = t.dataset.goto; state.view = 'day'; }
  else if (t.dataset.region) {
    const r = t.dataset.region, on = state.regions.includes(r);
    if (on && state.regions.length > 1) { state.regions = state.regions.filter((x) => x !== r); if (state.region === r) state.region = state.regions[0]; }
    else if (!on) { state.regions = [...state.regions, r]; state.region = r; }
    store.set('hashigo-puces:region', state.region); store.set('hashigo-puces:regions', state.regions);
  }
  else if ('favCsv' in t.dataset) { download('puces-favorites.csv', favCsv(state.data), 'text/csv;charset=utf-8'); return; }
  else if ('frclose' in t.dataset) { state.frPanel = false; state.frMap = false; state.shopPanel = false; }
  else if ('areamap' in t.dataset) {
    // 下の「パリのエリアからえらぶ」を開いて、そこまで流す
    state.mapOpen = true; store.set('hashigo-puces:map', true);
    if (state.view === 'saved' || state.view === 'course') state.view = 'calendar';
    render();
    $('#mapbox')?.scrollIntoView({ block: 'start', behavior: 'smooth' }); return;
  }
  else if (t.dataset.display) { state.display = t.dataset.display; store.set('hashigo-puces:display', state.display); }
  else if (t.dataset.daytoggle) { const d = t.dataset.daytoggle; if (closedDays[d]) delete closedDays[d]; else closedDays[d] = true; }
  else if ('unhide' in t.dataset) { hidden = {}; store.set('hashigo-puces:hidden', hidden); setListState(hidden, closedDays); }
  else if ('mapall' in t.dataset) { state.mapOpen = !state.mapOpen; store.set('hashigo-puces:map', state.mapOpen); }
  else if (t.dataset.calmonth) { state.calMonth = t.dataset.calmonth; }
  else if (t.dataset.zone) {
    const z = t.dataset.zone, r = z === 'すべて' ? t.dataset.zr : zoneRegion(z), cur = state.zonesBy[r] || [];
    if (z === 'すべて' && !r) state.zonesBy = {};
    else state.zonesBy[r] = z === 'すべて' ? [] : cur.includes(z) ? cur.filter((x) => x !== z) : [...cur, z];
    store.set('hashigo-puces:zones', state.zonesBy);
  }
  else if (t.dataset.planDel) { const [d, k] = t.dataset.planDel.split('|'); savePlan(d, (l) => l.filter((x) => x.k !== k)); }
  else if (t.dataset.planClear) {
    if (t.dataset.planClear === 'go') { plan = {}; store.set('hashigo-puces:plan', plan); setPlan(plan); state.planArmed = false; } else state.planArmed = t.dataset.planClear === 'arm';
  }
  else if ('planCsv' in t.dataset) { download('puces-plan.csv', planCsv(state.data), 'text/csv;charset=utf-8'); return; }
  else if ('planCopy' in t.dataset) {
    const txt = planText(state.data);
    navigator.clipboard?.writeText(txt).then(() => { t.textContent = 'コピーしました'; setTimeout(() => { t.textContent = '予定をコピー'; }, 1800); }, () => { t.textContent = 'コピーできませんでした'; });
    return;
  }
  else return;
  render();
  if ((t.dataset.date || t.dataset.goto) && state.view === 'day') $('#main').scrollIntoView({ block: 'start' });
}

function bind() {
  const SEL = '[data-fav],[data-fav-reset],[data-forget],[data-view],[data-menu],[data-period-save],[data-period],[data-period-del],[data-date],[data-goto],[data-region],[data-zone],[data-fav-csv],[data-mapall],[data-daytoggle],[data-unhide],[data-display],[data-calmonth],[data-plan-del],[data-plan-clear],[data-plan-csv],[data-plan-copy],[data-stay-clear],[data-stay-all],[data-frclose],[data-areamap]';
  document.addEventListener('click', (e) => {
    if (e.target.closest('#mapbtn')) { state.frPanel = !state.frPanel; state.frMap = false; state.menu = false; state.shopPanel = false; return render(); }
    if (e.target.closest('#shopbtn')) { state.shopPanel = !state.shopPanel; state.frPanel = false; state.frMap = false; state.menu = false; return render(); }
    if (e.target.closest('#menubtn')) { state.menu = !state.menu; state.frPanel = false; state.frMap = false; state.shopPanel = false; return render(); }
    if (state.menu && !e.target.closest('#menu')) { state.menu = false; render(); }
    if (state.frPanel && !e.target.closest('#frpanel, .areawrap, #menu, #mapbtn')) { state.frPanel = false; render(); }
    if (state.frMap && !e.target.closest('#frmap, #menu, #menubtn')) { state.frMap = false; render(); }
    if (state.shopPanel && !e.target.closest('#shoppanel, #shopbtn')) { state.shopPanel = false; render(); }
    const cb = e.target.closest('[data-agenda-close]');
    if (cb) { cb.closest('details').open = false; return; }
    // 開いたカードの空いたところを押すと、もとの1行にもどる
    const oc = e.target.closest('.agenda__more > .card');
    if (oc && !e.target.closest('a, button, input, label, textarea, summary') && e.target.closest('details') === oc.parentElement) { oc.parentElement.open = false; return; }
    const t = e.target.closest(SEL);
    if (t && t.dataset.fav && t.closest('summary')) e.preventDefault(); // ☆を押しても詳細は開閉しない
    if (t) act(t);
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.pick && !state.frPanel && !state.menu) { state.pick = ''; render(); return; }
    if (e.key === 'Escape' && (state.frPanel || state.menu || state.shopPanel)) { state.frPanel = false; state.menu = false; state.shopPanel = false; render(); $('#menubtn').focus(); } });
  // 地図の区はボタンではないので、キーボードでも押せるようにする
  document.addEventListener('keydown', (e) => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('path[data-zone],g[data-zone],[data-region][role="button"]')) { e.preventDefault(); act(e.target); }
  });
  // 日付の帯をドラッグして、滞在期間をえらぶ（マウス・ペン：そのままドラッグ／タッチ：長押ししてからドラッグ）
  const strip = $('#days');
  let drag = null, suppress = false, hold = 0;
  const dayAt = (x, y) => document.elementFromPoint(x, y)?.closest?.('.day[data-date]');
  const paint = () => {
    const [a, b] = [drag.from, drag.to].sort();
    strip.querySelectorAll('.day').forEach((d) => { d.toggleAttribute('data-drag', d.dataset.date >= a && d.dataset.date <= b); });
  };
  const move = (x, y) => { last = [x, y]; const d = dayAt(x, y); if (d && drag && d.dataset.date !== drag.to) { drag.to = d.dataset.date; drag.moved = true; paint(); } };
  // ドラッグ中に帯の左右の端へ寄せると、帯が自動で流れて先の日（2月）までえらべる
  let last = null, rolling = 0;
  const roll = () => {
    rolling = 0;
    if (!drag || !last) return;
    const r = strip.getBoundingClientRect(), edge = 48, [x, y] = last;
    const v = x > r.right - edge ? Math.min(18, (x - (r.right - edge)) / 2 + 4) : x < r.left + edge ? -Math.min(18, ((r.left + edge) - x) / 2 + 4) : 0;
    if (v) { strip.scrollLeft += v; move(Math.min(Math.max(x, r.left + 2), r.right - 2), y); }
    rolling = requestAnimationFrame(roll);
  };
  const startRoll = () => { if (!rolling) rolling = requestAnimationFrame(roll); };
  const finish = () => {
    if (!drag) return;
    const { from, to, moved } = drag; drag = null; last = null; clearTimeout(hold);
    strip.querySelectorAll('.day[data-drag]').forEach((d) => d.removeAttribute('data-drag'));
    if (!moved || from === to) return;
    suppress = true; setTimeout(() => { suppress = false; }, 0);
    const [a, b] = [from, to].sort();
    state.stay = { from: a, to: b }; state.view = 'calendar'; state.pick = '';
    store.set('hashigo-puces:stay', state.stay);
    render(); $('#main').scrollIntoView({ block: 'start' });
  };
  strip.addEventListener('pointerdown', (e) => {
    const d = e.target.closest('.day[data-date]'); if (!d || e.pointerType === 'touch' || e.button > 0) return;
    drag = { from: d.dataset.date, to: d.dataset.date, moved: false };
  });
  document.addEventListener('pointermove', (e) => { if (drag && e.pointerType !== 'touch') { move(e.clientX, e.clientY); startRoll(); } });
  document.addEventListener('pointerup', (e) => { if (e.pointerType !== 'touch') finish(); });
  document.addEventListener('click', (e) => { if (suppress) { e.stopPropagation(); e.preventDefault(); } }, true);
  strip.addEventListener('touchstart', (e) => {
    const t = e.touches[0], d = dayAt(t.clientX, t.clientY); if (!d) return;
    hold = setTimeout(() => { drag = { from: d.dataset.date, to: d.dataset.date, moved: false, touch: true }; paint(); navigator.vibrate?.(20); }, 450);
  }, { passive: true });
  strip.addEventListener('touchmove', (e) => { if (drag?.touch) { e.preventDefault(); move(e.touches[0].clientX, e.touches[0].clientY); startRoll(); } else clearTimeout(hold); }, { passive: false });
  strip.addEventListener('touchend', () => { clearTimeout(hold); if (drag?.touch) { const moved = drag.moved; finish(); if (moved) suppress = true, setTimeout(() => { suppress = false; }, 400); } });
  strip.addEventListener('touchcancel', () => { clearTimeout(hold); drag = null; strip.querySelectorAll('.day[data-drag]').forEach((d) => d.removeAttribute('data-drag')); });
  // 一覧の行を左右にスワイプして消す（もどすときは「消した◯件を戻す」）
  {
    let sw = null, swiped = false, trash = null, undoTimer = null;
    // しばらくのあいだ「元にもどす」を出す
    const showUndo = (k) => {
      document.querySelector('.toast')?.remove(); clearTimeout(undoTimer);
      const el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status');
      el.innerHTML = '<span>一覧から消しました</span><button type="button" data-undo>元にもどす</button>';
      document.body.append(el);
      el.querySelector('[data-undo]').addEventListener('click', () => { delete hidden[k]; store.set('hashigo-puces:hidden', hidden); setListState(hidden, closedDays); el.remove(); const y = window.scrollY; render(); window.scrollTo(0, y); });
      undoTimer = setTimeout(() => el.remove(), 7000);
    };
    // 開いたカードの赤いゴミ箱で、一覧から消す
    document.addEventListener('click', (e) => {
      const b = e.target.closest('[data-agenda-del]'); if (!b) return;
      e.preventDefault();
      const k = b.dataset.agendaDel;
      hidden[k] = true; store.set('hashigo-puces:hidden', hidden); setListState(hidden, closedDays);
      const y = window.scrollY; render(); window.scrollTo(0, y); showUndo(k);
    });
    const THRESH = 90;
    document.addEventListener('pointerdown', (e) => {
      const li = e.target.closest?.('.agenda__list > li');
      if (!li || e.target.closest('input, label, a, textarea, .card') || (e.pointerType === 'mouse' && e.button !== 0)) return;
      sw = { li, x: e.clientX, y: e.clientY, dx: 0, on: false, id: e.pointerId };
    });
    document.addEventListener('pointermove', (e) => {
      if (!sw || e.pointerId !== sw.id) return;
      const dx = e.clientX - sw.x, dy = e.clientY - sw.y;
      if (!sw.on) { if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5) { sw.on = true; sw.li.setPointerCapture?.(e.pointerId); } else if (Math.abs(dy) > 12) { sw = null; return; } else return; }
      if (!trash) { // 動かしている間、行の下に赤いゴミ箱を出す
        trash = document.createElement('div'); trash.className = 'agenda__trash';
        trash.style.cssText = `top:${sw.li.offsetTop}px;height:${sw.li.offsetHeight}px;`;
        trash.innerHTML = '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
        sw.li.parentNode.append(trash);
      }
      trash.dataset.side = dx < 0 ? 'right' : 'left';
      sw.dx = dx; sw.li.style.transition = 'none'; sw.li.style.transform = `translateX(${dx}px)`; sw.li.style.opacity = String(Math.max(.25, 1 - Math.abs(dx) / 260));
    });
    const end = (e) => {
      if (!sw || e.pointerId !== sw.id) return;
      const { li, dx, on } = sw; sw = null;
      if (!(Math.abs(dx) >= THRESH)) { trash?.remove(); trash = null; }
      if (!on) return;
      swiped = true; setTimeout(() => { swiped = false; }, 400);
      if (Math.abs(dx) >= THRESH) {
        const k = li.querySelector('input[data-plan]')?.dataset.plan;
        if (k) { hidden[k] = true; store.set('hashigo-puces:hidden', hidden); setListState(hidden, closedDays); trash?.remove(); trash = null; const y = window.scrollY; render(); window.scrollTo(0, y); showUndo(k); return; }
      }
      li.style.transition = 'transform .15s, opacity .15s'; li.style.transform = ''; li.style.opacity = '';
    };
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
    document.addEventListener('click', (e) => { if (swiped) { e.stopPropagation(); e.preventDefault(); } }, true);
  }
  // 行く予定：カレンダーの「行く」のチェック。描きなおしても、チェックの場所にもどる
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (!t.dataset?.plan) return;
    const [d, k] = t.dataset.plan.split('|');
    savePlan(d, (l) => (t.checked ? (l.some((x) => x.k === k) ? l : [...l, { k }]) : l.filter((x) => x.k !== k)));
    state.planArmed = false;
    // 開いているカードは、描きなおしても開いたままにする
    const openKeys = [...document.querySelectorAll('.agenda__more[open] input[data-plan]')].map((i) => i.dataset.plan);
    const y = window.scrollY; render(); window.scrollTo(0, y);
    document.querySelectorAll('.agenda__more input[data-plan]').forEach((i) => { if (openKeys.includes(i.dataset.plan)) i.closest('details').open = true; });
    document.querySelector(`[data-plan="${CSS.escape(t.dataset.plan)}"]`)?.focus({ preventScroll: true });
  });
  // Googleマップの共有コピーをペーストして、お店に足す
  document.addEventListener('submit', (e) => {
    const f = e.target.closest?.('[data-shop-paste]'); if (!f) return;
    e.preventDefault();
    const r = parseMapsShare(f.elements.share.value), err = f.querySelector('[data-shop-err]');
    if (!r.name) { err.textContent = '名前が読み取れませんでした。Googleマップの「共有」でコピーした文を、そのまま貼ってください。'; err.hidden = false; return; }
    myshops = [...myshops, { id: `u${Date.now().toString(36)}`, name: r.name, addr: r.addr, region: r.region, url: r.url }];
    store.set('hashigo-puces:myshops', myshops); setMyShops(myshops);
    const y = window.scrollY, p = $('#shoppanel'), py = p ? p.scrollTop : 0; render(); window.scrollTo(0, y); if ($('#shoppanel')) $('#shoppanel').scrollTop = py;
  });
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-myshop-del]'); if (!b) return;
    myshops = myshops.filter((x) => x.id !== b.dataset.myshopDel); store.set('hashigo-puces:myshops', myshops); setMyShops(myshops);
    const p = $('#shoppanel'), py = p ? p.scrollTop : 0; render(); if ($('#shoppanel')) $('#shoppanel').scrollTop = py;
  });
  // 行きたいお店：まとめ方（種別／エリア）
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-shopby]'); if (!b) return;
    state.shopBy = b.dataset.shopby; setShopBy(state.shopBy);
    const y = window.scrollY, p = $('#shoppanel'), py = p ? p.scrollTop : 0; render(); window.scrollTo(0, y); if ($('#shoppanel')) $('#shoppanel').scrollTop = py;
  });
  // 行きたいお店の候補を、えらんだ日の予定に足す
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-shop-add]'); if (!b) return;
    const shop = [...(state.data.shops || []), ...myshops].find((x) => x.id === b.dataset.shopAdd); if (!shop) return;
    const d = b.closest('.shops').querySelector('[data-shop-date]').value, k = `c:${shop.id}`;
    savePlan(d, (l) => (l.some((x) => x.k === k) ? l : [...l, { k, n: shop.name, a: shop.address ? `${shop.nameFr || shop.name}, ${shop.address}` : (shop.addr || shop.name), r: shop.region, ...(shop.url && !shop.address && { u: shop.url }) }]));
    state.planArmed = false;
    const y = window.scrollY; render(); window.scrollTo(0, y);
  });
  // 行く予定に、お店や場所を自分で足す
  document.addEventListener('submit', (e) => {
    const f = e.target.closest?.('[data-plan-form]'); if (!f) return;
    e.preventDefault();
    const d = f.elements.date.value, n = f.elements.name.value.trim(), a = f.elements.addr.value.trim();
    if (!n) return;
    savePlan(d, (l) => [...l, { k: `c:${Date.now().toString(36)}`, n, a, r: state.region }]);
    state.planArmed = false;
    const y = window.scrollY; render(); window.scrollTo(0, y);
  });
  // 滞在期間の始点・終点。片方だけえらんだときは、もう片方を同じ日にする
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id !== 'stayFrom' && t.id !== 'stayTo') return;
    const from = $('#stayFrom').value, to = $('#stayTo').value;
    state.stay = t.id === 'stayFrom' ? { from, to: to && to >= from ? to : from } : { from: from && from <= to ? from : to, to };
    store.set('hashigo-puces:stay', state.stay);
    render();
  });
  document.addEventListener('input', (e) => {
    const t = e.target;
    if (t.dataset?.memo) {
      const text = t.value.trim();
      if (text) saved.memo[t.dataset.memo] = { text: t.value, label: t.dataset.label }; else delete saved.memo[t.dataset.memo];
      store.set('hashigo-puces:memo', saved.memo);
    } else if (t.id === 'tripNote') { saved.note = t.value; store.set('hashigo-puces:note', saved.note); }
  });
  // 地図を開いているかどうかを覚える（toggle は親に伝わらないので capture で受ける）
  document.addEventListener('toggle', (e) => {
    if (e.target.classList?.contains('mapbox') && e.target.open !== state.mapOpen) { state.mapOpen = e.target.open; store.set('hashigo-puces:map', state.mapOpen); render(); }
    if (e.target.id === 'staybox') { state.stayOpen = e.target.open; store.set('hashigo-puces:stayOpen', state.stayOpen); }
  }, true);
}

// 共有リンク（#share=…）を受け取る
function readShareHash() {
  const m = /^#share=([\w-]+)$/.exec(location.hash);
  if (!m) return false;
  const sh = decodeShare(m[1]);
  state.share = sh || { bad: true };
  return true;
}
function closeShare() { state.share = null; history.replaceState(null, '', location.pathname + location.search); }
document.addEventListener('click', (e) => {
  const t = e.target.closest?.('[data-plan-share],[data-share-import],[data-share-close]');
  if (!t) return;
  if ('shareClose' in t.dataset) { closeShare(); render(); return; }
  if (t.dataset.shareImport) {
    const sh = state.share; if (!sh?.p) return;
    if (t.dataset.shareImport === 'replace') { plan = {}; store.set('hashigo-puces:plan', plan); setPlan(plan); }
    for (const [d, items] of Object.entries(sh.p)) savePlan(d, (l) => [...l, ...items.filter((it) => !l.some((x) => x.k === it.k))]);
    if (sh.s && !(state.stay.from && state.stay.to)) { state.stay = sh.s; store.set('hashigo-puces:stay', state.stay); }
    closeShare(); state.frPanel = true; state.shopPanel = false; state.menu = false; state.frMap = false;
    render(); return;
  }
  // 自分の予定を共有リンクにしてコピー
  const url = `${location.origin}${location.pathname}#share=${encodeShare(plan, state.stay)}`;
  const done = (txt) => { t.textContent = txt; setTimeout(() => { t.textContent = '共有リンクをコピー'; }, 2200); };
  const fallback = () => {
    done('下のリンクをコピーしてください');
    let i = t.parentElement.querySelector('input[data-share-url]');
    if (!i) { i = document.createElement('input'); i.readOnly = true; i.dataset.shareUrl = ''; i.className = 'shareurl'; i.setAttribute('aria-label', '共有リンク'); t.parentElement.append(i); }
    i.value = url; i.focus(); i.select();
  };
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    navigator.share({ title: 'ぷらり！蚤の市の予定', text: 'フランス蚤の市の行く予定です', url }).catch((err) => { if (err?.name !== 'AbortError') fallback(); });
  } else if (navigator.clipboard?.writeText) navigator.clipboard.writeText(url).then(() => done('コピーしました'), fallback);
  else fallback();
});
addEventListener('hashchange', () => { if (readShareHash() && state.data) render(); });

async function main() {
  try {
    state.data = await fetch(`data/puces.json?t=${Date.now()}`).then((r) => r.json());
    setZones(state.data.zones);
    $('#builtAt').textContent = `データ更新 ${new Date(state.data.builtAt).toLocaleString('ja-JP', { timeZone: 'Asia/Tokyo', month: 'numeric', day: 'numeric', hour: 'numeric', minute: '2-digit' })}（日本時間）`;
    bind();
    readShareHash();
    render();
  } catch (err) {
    $('#main').innerHTML = `<p class="empty">データを読み込めませんでした（${esc(err.message)}）</p>`;
  }
}
main();
