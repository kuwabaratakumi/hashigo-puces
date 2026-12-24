// 画面の部品（HTML文字列を作るだけ。DOM には触らない）
import { PERIOD, addDays, weekday, marketsOn, eventsOn, inPeriod, periodDays, hashigoOn } from './schedule.js?v=9dc0297a';
import { MAP_W, MAP_H, ARR } from './paris-map.js?v=9dc0297a';
import { FR_W, FR_H, FR_IT, FR_OUTLINE, FR_CITIES, FR_SUD, FR_EXTRA } from './france-map.js?v=9dc0297a';

const DOW = ['日', '月', '火', '水', '木', '金', '土'];
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0]; // 月はじまりで並べる
export const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const md = (iso) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8, 10))}`;
export const mdw = (iso) => `${md(iso)}（${DOW[weekday(iso)]}）`;
const range = (s, e) => (e === s ? mdw(s) : `${mdw(s)}〜${mdw(e)}`);
const hm = (t) => t.replace(/^0/, '');
const gmaps = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
const gsearch = (q) => `https://www.google.com/search?q=${encodeURIComponent(q)}`;
const KIND = { brocante: 'ブロカント', 'vide-greniers': 'ヴィド・グルニエ', trocante: 'トロカント', braderie: 'ブラドリー', 'braderie de livres': '本のブラドリー' };
const KIND_FR = { brocante: 'brocante', 'vide-greniers': 'vide-greniers', trocante: 'trocante', braderie: 'braderie', 'braderie de livres': 'braderie de livres' };
const arrText = (arr) => arr.map((n) => `${n}区`).join('・');
/** えらんだエリア（配列。空なら「すべて」）。昔の書き方（文字列）も受ける */
const zl = (zone) => (Array.isArray(zone) ? zone : zone && zone !== 'すべて' ? [zone] : []);
// 町・地区の名前 → 地方。複数の地方を選んだとき、エリアのしぼりこみはその地方のなかだけに効かせる
let ZR = {};
export const setZoneRegions = (m) => { ZR = m; };
export const zoneRegion = (z) => ZR[z] || '';
const inZone = (zone, z) => {
  const zs = zl(zone);
  if (!zs.length || zs.includes(z)) return true;
  const r = ZR[z];
  return Boolean(r) && !zs.some((x) => ZR[x] === r);
};
const zoneText = (zone) => zl(zone).join('・');

/* ---------- お気に入りとメモ ---------- */
// 保存の中身（app.js が持つ）。{ fav: {key: {label}}, memo: {key: {text, label}}, note: '' }
let SAVED = { fav: {}, memo: {}, note: '' };
export const setSaved = (s) => { SAVED = s; };
let ZONE_LIST = [];
export const setZones = (z) => { ZONE_LIST = z; };
/** カードの左の帯を、エリアの色にあわせる（パリだけ） */
const zattr = (z) => (ZONE_LIST.includes(z) ? ` data-z="${ZONE_LIST.indexOf(z)}"` : '');
export const eventKey = (e) => `e:${e.start}:${e.place}`;
export const starLabel = (on) => (on ? 'お気に入りから外す' : 'お気に入りに入れる');

function star(key, label) {
  const on = Boolean(SAVED.fav[key]);
  return `<button type="button" class="star" data-fav="${esc(key)}" data-label="${esc(label)}" aria-pressed="${on}" aria-label="${starLabel(on)}">${on ? '★' : '☆'}</button>`;
}
function memoBox(key, label) {
  const text = SAVED.memo[key]?.text || '';
  return `<details class="memo" ${text ? 'open' : ''}><summary>${text ? 'メモ' : 'メモを書く'}</summary>
    <textarea data-memo="${esc(key)}" data-label="${esc(label)}" rows="3" aria-label="${esc(label)} のメモ" placeholder="さがしたい物、行く時間など">${esc(text)}</textarea></details>`;
}

/* ---------- カード ---------- */
function weekRow(m) {
  return `<div class="week" aria-label="開く曜日">${WEEK_ORDER.map((d) => `<span ${m.hours[d] ? 'data-open' : ''}>${DOW[d]}</span>`).join('')}</div>`;
}
/** 決まった日だけ開く市の、開催日（例：1/1（金）・1/2（土））*/
const datesText = (m) => m.dates.map(mdw).join('・');
function weekText(m) {
  return WEEK_ORDER.filter((d) => m.hours[d]).map((d) => `${DOW[d]} ${hm(m.hours[d].open)}〜${hm(m.hours[d].close)}${m.hours[d].note ? `（${esc(m.hours[d].note)}）` : ''}`).join('<br>');
}

/** 常設。hours を渡すと「その日の時間」を大きく出す */
export function marketCard(m, hours) {
  const official = m.url
    ? `<a class="btn" href="${esc(m.url)}" target="_blank" rel="noopener">公式サイト</a>`
    : `<a class="btn btn--ghost" href="${esc(gsearch(m.nameFr))}" target="_blank" rel="noopener">公式をさがす</a>`;
  const guess = m.status !== '確認済' ? `<span class="unverified">${esc(m.status)}</span>` : '';
  return `<article class="card" data-type="market" data-rg="${esc(m.region || 'パリ')}"${zattr(m.region === 'パリ' ? m.zone : '')}>
    ${star(m.id, m.name)}
    <div class="card__head">
      <p class="card__when">${hours ? `${hm(hours.open)}〜${hm(hours.close)}` : m.dates ? '決まった日だけ' : '毎週'}${guess}</p>
      <h3 class="card__name">${esc(m.name)}</h3>
      <p class="card__fr" lang="fr">${esc(m.nameFr)}</p>
      <div class="card__badges"><span class="pill pill--market">常設</span>${m.region === 'パリ' && /750(\d\d)\b/.test(m.address) ? `<span class="pill pill--kind">${Number(/750(\d\d)\b/.exec(m.address)[1])}区</span>` : ''}<span class="pill pill--kind">${esc(m.kind)}</span></div>
    </div>
    ${m.dates ? '' : weekRow(m)}
    <dl class="card__meta">
      ${hours && hours.note ? `<div><dt>注意</dt><dd>${esc(hours.note)}</dd></div>` : ''}
      <div><dt>場所</dt><dd>${esc(m.area)} ・ <span lang="fr">${esc(m.address)}</span></dd></div>
      ${m.metro ? `<div><dt>最寄駅</dt><dd>${esc(m.metro)}</dd></div>` : ''}
      ${m.dates ? `<div><dt>開催日</dt><dd>${datesText(m)}</dd></div>` : ''}
      ${hours ? '' : `<div><dt>時間</dt><dd>${weekText(m)}</dd></div>`}
      ${m.note ? `<div><dt>補足</dt><dd>${esc(m.note)}</dd></div>` : ''}
    </dl>
    ${memoBox(m.id, m.name)}
    <div class="card__links">
      ${official}
      <a class="btn btn--ghost" href="${esc(gmaps(m.nameFr + ' ' + m.address))}" target="_blank" rel="noopener">地図</a>
      ${m.source ? `<a class="btn btn--ghost" href="${esc(m.source)}" target="_blank" rel="noopener">出典</a>` : ''}
    </div>
  </article>`;
}

/** 単発 */
export function eventCard(e, sourceUrl) {
  const kinds = e.kinds.map((k) => KIND[k] || k).join('・');
  const q = `${e.kinds.map((k) => KIND_FR[k]).join(' ')} ${e.place} Paris ${Number(e.start.slice(8))}/${e.start.slice(5, 7)}/${e.start.slice(0, 4)}`;
  const key = eventKey(e);
  const label = `${range(e.start, e.end)} ${e.place}`;
  return `<article class="card" data-type="event"${zattr(e.zone)}>
    ${star(key, label)}
    <div class="card__head">
      <p class="card__when">${range(e.start, e.end)}</p>
      <h3 class="card__name" lang="fr">${esc(e.place)}</h3>
      <div class="card__badges"><span class="pill pill--event">単発</span><span class="pill pill--kind">${arrText(e.arr)}</span><span class="pill pill--kind">${esc(kinds)}</span></div>
    </div>
    <dl class="card__meta">
      <div><dt>場所</dt><dd>${arrText(e.arr)}</dd></div>
      <div><dt>最寄駅</dt><dd>${e.metro ? esc(e.metro) : '地図で確認してください'}</dd></div>
      <div><dt>時間</dt><dd>一覧に記載なし（下の「時間をさがす」で確認）</dd></div>
      ${e.organizer ? `<div><dt>主催</dt><dd lang="fr">${esc(e.organizer)}</dd></div>` : ''}
    </dl>
    ${memoBox(key, label)}
    <div class="card__links">
      <a class="btn" href="${esc(gmaps(`${e.place}, Paris ${e.arr[0]}e`))}" target="_blank" rel="noopener">地図</a>
      <a class="btn btn--ghost" href="${esc(gsearch(q))}" target="_blank" rel="noopener">時間をさがす</a>
      ${sourceUrl ? `<a class="btn btn--ghost" href="${esc(sourceUrl)}" target="_blank" rel="noopener">出典</a>` : ''}
    </div>
  </article>`;
}

const grid = (html) => `<div class="grid">${html.join('')}</div>`;

/* ---------- 上の帯 ---------- */
/** 見られる期間（1〜2月）の日付ボタン。1段で、横にスクロールすると2月末まで見られる */
/** コモの試合（控えめに出す） */
const comoLabel = (g) => `コモ vs ${g.opponent}${g.comp === 'セリエA' ? '' : `（${g.comp}）`} ${g.time || '時間未定'}`;
function comoNote(data, iso) {
  const g = (data.matches || []).find((x) => x.date === iso);
  return g ? `<p class="fc-note">⚽ ${esc(comoLabel(g))}・スタディオ・シニガーリア（コモ）</p>` : '';
}

export function dayStrip(data, today, selected, zone, stay, view, pick) {
  const ranged = view === 'hashigo' || view === 'calendar';
  const inStay = (iso) => ranged && stay && stay.from && stay.to && iso >= stay.from && iso <= stay.to;
  const stayEdge = (iso) => !inStay(iso) ? '' : `${iso === stay.from ? 'data-stay-start' : ''} ${iso === stay.to ? 'data-stay-end' : ''}`;
  const como = new Map((data.matches || []).map((g) => [g.date, g]));
  return periodDays().map((iso, i) => {
    const g = como.get(iso);
    const w = weekday(iso);
    const n = marketsOn(data.markets, iso).filter((x) => inZone(zone, x.market.zone)).length + eventsOn(data.events, iso).filter((e) => inZone(zone, e.zone)).length;
    return `<button class="day" type="button" data-date="${iso}" ${view === 'day' && iso === selected ? 'aria-current="date"' : ''} ${n ? '' : 'data-empty'} ${iso === today ? 'data-today' : ''} ${inStay(iso) ? 'data-stay' : ''} ${stayEdge(iso)} ${ranged && iso === pick ? 'data-pick' : ''} ${w === 0 ? 'data-sun' : w === 6 ? 'data-sat' : ''} aria-label="${mdw(iso)} ${n}件">
      <span class="day__m">${i === 0 || iso.endsWith('-01') ? `${Number(iso.slice(5, 7))}月` : ''}</span><span class="day__dw"><span class="day__d">${Number(iso.slice(8))}</span><span class="day__w">${DOW[w]}</span></span>${g ? `<span class="day__fc" title="${esc(comoLabel(g))}"></span>` : ''}</button>`;
  }).join('');
}

const regionChip = (data, r, sel) => `<button type="button" class="chip chip--region" data-region="${esc(r)}" aria-pressed="${[].concat(sel).includes(r)}">${esc(r)}<span class="chip__n">${data.markets.filter((m) => m.region === r).length}</span></button>`;
/** ヘッダーの地域ボタン。パリ、リヨン…といくつでも選べる（細かいエリアは下のエリア欄で選ぶ） */
export function parisRow(data, sel) { return regionChip(data, 'パリ', sel); }
export function regionChips(data, sel) { return data.regions.filter((r) => r !== 'パリ').map((r) => regionChip(data, r, sel)).join(''); }

/** 地方では、載せているものの範囲を最初に知らせる */
export function regionNote(region, view) {
  if (view === 'saved') return '';
  return `<p class="notice">${esc(region)}は、毎週や毎月、決まった日に開く市と、1〜2月に開く大きなサロンなど日付のわかる市を載せています。「はしご」では、その日に開く市を並べます。曜日と時間は観光局や市の案内によるもので、行く前に公式の案内も見てください。</p>`;
}

export function zoneChips(data, zone) {
  const count = (z) => data.markets.filter((m) => m.zone === z).length;
  return ['すべて', ...data.zones].map((z) => `<button type="button" class="chip" data-zone="${esc(z)}" aria-pressed="${z === zone}">${esc(z)}${z === 'すべて' ? '' : `<span class="chip__n">${count(z)}</span>`}</button>`).join('');
}

/** 単発のデータが古い・足りないときの注意 */
function stale(data, iso) {
  const last = data.events.reduce((a, e) => (e.end > a ? e.end : a), '');
  if (!last || iso <= last) return '';
  return `<p class="notice">この日の単発の市は、まだ一覧に出ていません（いま載っているのは ${mdw(last)} まで）。常設だけを表示しています。</p>`;
}

/* ---------- この日 ---------- */
export function viewDay(data, { date, zone }) {
  const ms = marketsOn(data.markets, date).filter((x) => inZone(zone, x.market.zone));
  const es = eventsOn(data.events, date).filter((e) => inZone(zone, e.zone));
  const head = `<div class="summary"><p><b class="num">${mdw(date)}</b> 　常設 <b class="num">${ms.length}</b> ・ 単発 <b class="num">${es.length}</b></p></div>`;
  if (!ms.length && !es.length) return head + stale(data, date) + '<p class="empty">この日に開く蚤の市は見つかっていません。週末（土・日・月）に多く開かれます</p>' + ((data.sel || [data.region]).includes('ミラノ') ? comoNote(data, date) : '');
  const hashigo = hashigoCourses(data, date, zone, 'この日のはしご');
  return head + stale(data, date) + hashigo
    + (ms.length ? `<h2 class="section__title">常設<span class="month__n">早く開く順</span></h2>${grid(ms.map((x) => marketCard(x.market, x.hours)))}` : '')
    + (es.length ? `<h2 class="section__title">単発<span class="month__n">この日だけ、または数日だけ</span></h2>${grid(es.map((e) => eventCard(e, data.eventsMeta.source)))}` : '')
    + (data.region === 'ミラノ' ? comoNote(data, date) : '');
}

/* ---------- はしご ---------- */
/** 停留所の名前（ルートの検索に使う）と、画面に出す名前 */
const stopsOf = (markets, events) => [
  ...markets.map((x) => ({ q: x.market.address.replace(/\s*\/\s*/g, ' & '), name: x.market.name })),
  ...events.map((e) => ({ q: `${e.place}, Paris ${e.arr[0]}e`, name: e.place })),
];
/** 電車・バス（メトロ・RER・バス）のルート。Googleマップは経由地つきの公共交通に対応していないので、区間ごとに出す */
function transitLegs(markets, events) { return transitLegsOf(stopsOf(markets, events)); }
function transitLegsOf(st) {
  const q = (t) => encodeURIComponent(t);
  return st.slice(1).map((b, i) => ({ from: st[i].name, to: b.name, url: `https://www.google.com/maps/dir/?api=1&origin=${q(st[i].q)}&destination=${q(b.q)}&travelmode=transit` }));
}
/** その日のおすすめのはしごコース（2か所以上）。徒歩の通しルートと、区間ごとの電車・バスのルート */
export function hashigoCourses(data, date, zone, title, collapsed = false) {
  const sets = combosOn(data, date, zone, data.region).filter(({ markets, events }) => markets.length + events.length >= 2);
  if (!sets.length) return '';
  const items = sets.map(({ group, markets, events }) => {
    const walk = routeUrl(markets, events, group.mode);
    const names = [...markets.map((x) => esc(x.market.name)), ...events.map((e) => esc(e.place))].join(' → ');
    const legs = group.mode === 'driving' ? [] : transitLegs(markets, events);
    return `<li><b>${esc(group.title)}</b><span>${names}</span>
      <div class="course__links">${walk ? `<a class="btn btn--ghost" href="${esc(walk)}" target="_blank" rel="noopener">${group.mode === 'driving' ? '車' : '徒歩'}のルート</a>` : ''}${legs.map((l, i) => `<a class="btn btn--ghost" href="${esc(l.url)}" target="_blank" rel="noopener" title="${esc(l.from)} → ${esc(l.to)}">電車・バス${legs.length > 1 ? `（${i + 1}→${i + 2}）` : ''}</a>`).join('')}</div></li>`;
  }).join('');
  const list = `<ul>${items}</ul>`;
  return collapsed
    ? `<details class="hashigo-mini hashigo-mini--fold"><summary>${esc(title)}<span class="month__n">${sets.length}コース</span></summary>${list}</details>`
    : `<section class="hashigo-mini"><h2 class="section__title">${esc(title)}<span class="month__n">近くでまとめて回れる組み合わせ</span></h2>${list}</section>`;
}

/** Googleマップのルート（徒歩）。常設は住所、単発は場所の名前と区で、まわる順に並べる */
export function routeUrl(markets, events, mode = 'walking') {
  const stops = [
    ...markets.map((x) => x.market.address.replace(/\s*\/\s*/g, ' & ')),
    ...events.map((e) => `${e.place}, Paris ${e.arr[0]}e`),
  ];
  if (stops.length < 2) return '';
  const q = (t) => encodeURIComponent(t);
  const mid = stops.slice(1, -1);
  return `https://www.google.com/maps/dir/?api=1&origin=${q(stops[0])}&destination=${q(stops.at(-1))}${mid.length ? `&waypoints=${mid.map(q).join('%7C')}` : ''}&travelmode=${mode}`;
}
function combo(data, group, markets, events, single) {
  const n = markets.length + events.length;
  const route = routeUrl(markets, events, group.mode);
  const order = markets.map((x) => `${esc(x.market.name)}（${hm(x.hours.open)}〜${hm(x.hours.close)}）`).join(' → ');
  return `<section class="combo">
      <header class="combo__head">
        <h2 class="combo__name">${esc(group.title)}</h2>
        <p class="combo__sub">${esc(group.note)}</p>
        ${route ? `<p class="combo__route"><a class="btn" href="${esc(route)}" target="_blank" rel="noopener">Googleマップでルートを見る（${group.mode === 'driving' ? '車' : '徒歩'}）</a></p>` : ''}
      </header>
      ${single && n < 2 ? '<p class="combo__note">この日に開くのは1か所だけです。</p>' : ''}
      ${markets.length > 1 ? `<p class="combo__note">早く開く順：${order}</p>` : ''}
      ${grid([...markets.map((x) => marketCard(x.market, x.hours)), ...events.map((e) => eventCard(e, data.eventsMeta.source))])}
    </section>`;
}
/** その日の、条件にあうはしご（エリアでしぼる） */
function combosOn(data, date, zone, region = 'パリ') {
  // 複数の地方をえらんでいるときは、地方ごとに出す（地方どうしは離れているので、まとめない）
  if ((data.sel || []).length > 1) {
    return data.sel.flatMap((r) => combosOn({ ...data, sel: [r], region: r, markets: data.markets.filter((m) => m.region === r), events: r === 'パリ' ? data.events : [], groups: r === 'パリ' ? data.groups : [] }, date, zone, r));
  }
  // 地方は、その地方でその日に開く市を1つにまとめる（町どうしは離れていることがある）
  if (!(data.sel || [region]).includes('パリ')) {
    const ms = marketsOn(data.markets, date).filter((x) => inZone(zone, x.market.zone));
    return ms.length ? [{ group: { title: `${data.region || region}で、この日に開く市`, note: '町どうしは離れていることがあります。ルートで時間を確かめてください', mode: 'driving' }, markets: ms, events: [] }] : [];
  }
  return hashigoOn(data.groups, data.markets, data.events, date).filter(({ markets, events }) => {
    if (!markets.length && !events.length) return false;
    return inZone(zone, null) || [...markets.map((x) => x.market.zone), ...events.map((e) => e.zone)].some((z) => inZone(zone, z));
  });
}
/** 滞在期間（始点〜終点）をえらぶ欄。クリックでしまえる。保存した期間からもえらべる */
function periodBar(stay, periods = []) {
  const on = stay.from && stay.to;
  const same = (p) => p.from === stay.from && p.to === stay.to;
  const chips = periods.map((p) => `<span class="pchip${same(p) ? ' is-on' : ''}"><button type="button" class="pchip__go" data-period="${esc(p.from)}|${esc(p.to)}">${md(p.from)}〜${md(p.to)}</button><button type="button" class="pchip__del" data-period-del="${esc(p.from)}|${esc(p.to)}" aria-label="${md(p.from)}〜${md(p.to)} を消す">×</button></span>`).join('');
  const save = on && !periods.some(same) ? '<button type="button" class="btn btn--ghost btn--sm" data-period-save>この期間を保存</button>' : '';
  return { save, chips: chips ? `<div class="periodbar"><span class="stay__saved">${chips}</span></div>` : '' };
}
/** 期間を選ぶ：期間中に開く市を、日付ごとにすべて並べる（はしごのルートは「日を選ぶ」で出す） */
/** カードの右下に「行く」のチェックを足す（チェックした市は、行くコースに入る） */
const withPlan = (d, key, name, html) => html.replace(/(<article[^>]*>)/, `$1<label class="card__chk" title="行くコースに入れる"><input type="checkbox" data-plan="${d}|${esc(key)}"${isPlanned(d, key) ? ' checked' : ''} aria-label="${esc(name)}を行くコースに入れる"></label>`);
export function viewHashigo(data, { zone, stay, stayOpen = true, periods = [], noBar = false }) {
  const pb = periodBar(stay, periods), form = noBar ? '' : pb.save + pb.chips;
  if (!(stay.from && stay.to)) return noBar ? '' : form + '<p class="empty">期間をえらぶと、そのあいだに開く市を日付ごとに並べます</p>';
  const days = [];
  for (let d = stay.from; d <= stay.to; d = addDays(d, 1)) days.push(d);
  const rows = days.map((d) => ({ d, ms: marketsOn(data.markets, d).filter((x) => inZone(zone, x.market.zone)), es: eventsOn(data.events, d).filter((e) => inZone(zone, e.zone)) }));
  const html = rows.map((r) => `<section class="stayday"><h2 class="stayday__title">${mdw(r.d)}<span class="month__n">${r.ms.length + r.es.length ? `常設 ${r.ms.length} ・ 単発 ${r.es.length}` : '開く市なし'}</span></h2>${hashigoCourses(data, r.d, zone, 'おすすめのはしごコース', true)}${r.ms.length + r.es.length ? grid([...r.ms.map((x) => withPlan(r.d, x.market.id, x.market.name, marketCard(x.market, x.hours))), ...r.es.map((e) => withPlan(r.d, eventKey(e), e.place, eventCard(e, data.eventsMeta.source)))]) : ''}</section>`).join('');
  return form + (noBar ? '' : `<div class="summary"><p><b class="num">${mdw(stay.from)}</b> 〜 <b class="num">${mdw(stay.to)}</b>（${days.length}日間）</p></div>`) + stale(data, stay.to) + html;
}

/* ---------- 全日程（単発と常設をまとめて） ---------- */
export function viewAll(data, today, state) {
  const paris = (data.sel || [data.region]).includes('パリ');
  const ev = paris ? viewEvents(data, today, state) : '';
  const mk = viewMarkets(data, state);
  return ''
    + (paris ? `<h2 class="section__title">単発<span class="month__n">決まった日だけ開く市</span></h2>${ev}` : '')
    + `<h2 class="section__title">常設<span class="month__n">毎週・毎月開く市</span></h2>${mk}`;
}

/* ---------- 単発の予定 ---------- */
export function viewEvents(data, today, { zone }) {
  const list = inPeriod(data.events, today).filter((e) => inZone(zone, e.zone));
  const meta = data.eventsMeta;
  const lead = '';
  if (!list.length) return lead + '<p class="empty">これからの予定は、まだ一覧に出ていません</p>';
  const months = new Map();
  for (const e of list) { const ym = (e.start < PERIOD.start ? PERIOD.start : e.start).slice(0, 7); if (!months.has(ym)) months.set(ym, []); months.get(ym).push(e); }
  return lead + [...months].map(([ym, es]) => `<section class="month"><h2 class="month__title"><span class="month__y">${ym.slice(0, 4)}年</span>${Number(ym.slice(5))}月<span class="month__n">${es.length}件</span></h2>${grid(es.map((e) => eventCard(e, meta.source)))}</section>`).join('');
}

/* ---------- 常設 ---------- */
export function viewMarkets(data, { zone }) {
  const list = data.markets.filter((m) => inZone(zone, m.zone));
  if (!list.length) return '<p class="empty">このエリアの常設の蚤の市は、まだ登録していません</p>';
  return grid(list.map((m) => marketCard(m, null)));
}

/* ---------- フランス全体の地図（右上のメニューから開く） ---------- */
/** えらんでいる地方の、かんたんな説明（載せている市にあわせて書く） */
const FR_DESC = {
  'パリ': 'サン＝トゥアン、ヴァンヴ、モントルイユなどの大きな蚤の市が、毎週末に開きます。区ごとに開く単発の市も載せています。',
  'リヨン': '東隣ヴィルールバンヌの大きな蚤の市「ピュス・デュ・カナル」と、ソーヌ川沿いの古本市。毎月最終土曜のアヌシー旧市街のブロカントも入れています。',
  '南仏': '骨董の町リル＝シュル＝ラ＝ソルグの日曜ブロカントのほか、マルセイユ（古本・ポスターの市、月例ブロカントも）、トゥーロン、ニース、モンペリエ、アヴィニョン、アルル、ニーム、エクスの市を載せています。',
  'ボルドー': 'サン＝ミシェル地区の日曜ブロカントと古道具市、ヴィクトワール広場の古本市があります。',
  'トゥールーズ': '月1回の大型ブロカント・デ・アレと、サン＝トーバン教会まわりの市。北東のアルビのブロカントも入れています。',
  'ミラノ': 'イタリアのミラノ。毎月最終日曜のナヴィリオ・グランデの骨董市、第2日曜のディアツ広場の古本市、ブレラの骨董市、土曜のシニガーリアの蚤の市などを載せています。',
  'アルザス': 'ストラスブール旧市街のブロカント市と古本市、サン＝ルイの月例ブロカント。1〜2月のオベルネの骨董サロン、ミュルーズのコレクターズ・サロン（絵はがきなど）も入れています。',
};
export function franceMap(data, region) {
  const sel = Array.isArray(region) ? region : [region];
  const isOn = (r) => sel.includes(r);
  const count = (r) => data.markets.filter((m) => m.region === r).length;
  const pin = (r, c) => `<g class="fr__pin" data-region="${esc(r)}" role="button" tabindex="0" aria-pressed="${isOn(r)}" aria-label="${esc(r)}（${count(r)}件）">
      <title>${esc(r)}（${count(r)}件）</title><circle class="fr__dot" cx="${c.x}" cy="${c.y}" r="${isOn(r) ? 19 : 15}"/>${(FR_EXTRA[r] || []).map((t) => `<circle class="fr__town" cx="${t.x}" cy="${t.y}" r="4"/><text class="fr__town-name" x="${t.x}" y="${t.y + 24}">${t.n}</text>`).join('')}<text class="fr__label" x="${Math.min(c.x, FR_W + FR_IT - 50)}" y="${c.y - 17}">${esc(r)}</text></g>`;
  const sud = `<g class="fr__pin" data-region="南仏" role="button" tabindex="0" aria-pressed="${isOn('南仏')}" aria-label="南仏（${count('南仏')}件）">
      <title>南仏（${count('南仏')}件）</title><ellipse class="fr__zone" cx="515" cy="522" rx="98" ry="30"/>
      ${FR_SUD.map((c) => `<circle class="fr__town" cx="${c.x}" cy="${c.y}" r="4"/>`).join('')}
      <text class="fr__label" x="515" y="490">南仏</text>
      <text class="fr__town-name" x="505" y="563">マルセイユ</text><text class="fr__town-name" x="596" y="505">ニース</text><text class="fr__town-name" x="433" y="545">モンペリエ</text><text class="fr__town-name" x="545" y="580">トゥーロン</text></g>`;
  return `<div class="frpanel__head"><b>フランスのどのあたり？</b><button type="button" class="frpanel__close" data-frclose aria-label="とじる">×</button></div>
    <svg class="map map--fr" viewBox="-10 -30 ${FR_W + FR_IT + 20} ${FR_H + 40}" role="group" aria-label="フランス本土の地図。パリ、リヨン、南仏、ボルドー、トゥールーズ、アルザスと、イタリアのミラノの位置。押すと地方をえらべます">
      <path class="fr__land" d="${FR_OUTLINE}"/>
      ${pin('パリ', FR_CITIES['パリ'])}${pin('リヨン', FR_CITIES['リヨン'])}${pin('ボルドー', FR_CITIES['ボルドー'])}${pin('トゥールーズ', FR_CITIES['トゥールーズ'])}${pin('アルザス', FR_CITIES['アルザス'])}${pin('ミラノ', FR_CITIES['ミラノ'])}${sud}
    </svg>
    <p class="fr__desc">地図の丸を押すと、そのエリアを選べます（複数OK）。赤が選んでいるエリアです。ミラノはイタリアなので、地図の右に離して置いています。</p>
    `;
}

/** 地図に立てるピン：その日に開く常設と単発。常設は番地に近い緯度経度、単発は区の中心 */
// 地図の範囲（パリ市域の緯度経度）。この範囲を paris-map.js の 600×321 に写している
const LL = { lon0: 2.2241, lon1: 2.4699, lat0: 48.8156, lat1: 48.9022 };
const xy = (lat, lon) => [((lon - LL.lon0) / (LL.lon1 - LL.lon0)) * MAP_W, MAP_H - ((lat - LL.lat0) / (LL.lat1 - LL.lat0)) * MAP_H];
const MARKET_LL = { p001: [48.9015, 2.3445], p002: [48.8995, 2.3438], p003: [48.8268, 2.3050], p004: [48.8322, 2.2937], p005: [48.8537, 2.4112], p006: [48.8478, 2.3790], p007: [48.8691, 2.3157] };
// 森をふくむ区は、区の中心が森のなかに入るので、市街地側に置く
const ARR_LL = { 12: [48.840, 2.395], 16: [48.862, 2.262] };
const arrXY = (n) => (ARR_LL[n] ? xy(...ARR_LL[n]) : ARR[n].c);
function pinsOn(data, date) {
  const items = [];
  for (const { market } of marketsOn(data.markets, date)) {
    const m = /(\d+)区/.exec(market.area);
    const [x, y] = MARKET_LL[market.id] ? xy(...MARKET_LL[market.id]) : arrXY(m ? Number(m[1]) : 18);
    items.push({ name: market.name, zone: market.zone, x, y });
  }
  for (const e of eventsOn(data.events, date)) { const [x, y] = arrXY(e.arr[0]); items.push({ name: e.place, zone: e.zone, x, y, event: true }); }
  // 近くのピンが重ならないように、横にずらす
  const placed = [];
  for (const it of items) {
    let k = 0;
    while (placed.some((q) => Math.abs(q.x - it.x) < 14 && Math.abs(q.y - it.y) < 12) && k < 8) { k += 1; it.x += 15; }
    placed.push(it);
  }
  return items;
}
const nowText = (zone, region) => { const zs = zl(zone).filter((z) => !region || ZR[z] === region); return zs.length ? `${esc(zs.join('・'))}を表示中` : 'すべて表示中'; };
/** パリ以外の地方：町・地区のボタン（いくつでも選べる）。ボタンの数字はその地区の常設の数 */
export function regionAreas(data, region, zone, open) {
  const zs = data.regionZones?.[region] || [];
  const count = (z) => data.markets.filter((m) => m.region === region && m.zone === z).length;
  const keys = ['すべて', ...zs].map((z) => `<button type="button" class="map__key map__key--town" data-zone="${esc(z)}" data-zr="${esc(region)}" aria-pressed="${z === 'すべて' ? !zl(zone).some((x) => ZR[x] === region) : zl(zone).includes(z)}">${esc(z)}${z === 'すべて' ? '' : `<span class="chip__n">${count(z)}</span>`}</button>`).join('');
  return `<details class="mapbox" id="mapbox" ${open ? 'open' : ''}>
    <summary>${esc(region)}のエリア<span class="mapbox__now">${nowText(zone, region)}</span></summary>
    <div class="mapbox__body"><div class="map__legend map__legend--towns">${keys}</div></div>
  </details>`;
}
export function zoneMap(data, zone, open, date) {
  const idx = (z) => data.zones.indexOf(z);
  const paths = Object.entries(ARR).map(([n, a]) => {
    const z = data.zoneOf[n];
    const on = inZone(zone, z);
    return `<path class="map__arr" d="${a.d}" data-zone="${esc(z)}" data-z="${idx(z)}" ${on ? 'data-on' : ''} role="button" tabindex="0" aria-pressed="${zl(zone).includes(z)}" aria-label="${n}区（${esc(z)}）"><title>${n}区（${esc(z)}）</title></path>`;
  }).join('');
  const nums = Object.entries(ARR).map(([n, a]) => `<text class="map__num" x="${a.c[0]}" y="${a.c[1] + 4}">${n}</text>`).join('');
  const pins = pinsOn(data, date).map((p) => `<g class="map__pin" data-zone="${esc(p.zone)}" data-z="${idx(p.zone)}" ${inZone(zone, p.zone) ? '' : 'data-dim'} role="button" tabindex="0" aria-label="${esc(p.name)}（${esc(p.zone)}）" transform="translate(${p.x.toFixed(1)} ${p.y.toFixed(1)})"><title>${esc(p.name)}${p.event ? '（単発）' : ''}</title><path d="M0 0C-3-7-9-11-9-17a9 9 0 1 1 18 0C9-11 3-7 0 0Z"/><circle cy="-17" r="3.6"/></g>`).join('');
  const legend = ['すべて', ...data.zones].map((z) => `<button type="button" class="map__key" data-zone="${esc(z)}" data-zr="パリ" data-z="${idx(z)}" aria-pressed="${z === 'すべて' ? !zl(zone).some((x) => ZR[x] === 'パリ') : zl(zone).includes(z)}">${z === 'すべて' ? '' : '<i></i>'}${esc(z)}</button>`).join('');
  return `<details class="mapbox" id="mapbox" ${open ? 'open' : ''}>
    <summary>パリのエリア<span class="mapbox__now">${nowText(zone, 'パリ')}</span></summary>
    <div class="mapbox__body">
      <div class="map__legend">${legend}</div>
      <svg class="map" viewBox="-4 -30 ${MAP_W + 8} ${MAP_H + 34}" role="group" aria-label="パリ20区の地図。区やピンを押すとエリアをえらべます">${paths}${nums}${pins}</svg>
    </div>
  </details>`;
}

/* ---------- メニューの3つの機能 ---------- */
/** その日に開くもの（常設と単発）を1つの形にそろえる */
function openItems(data, iso) {
  const groupOf = (e) => (data.groups.find((g) => e.arr.some((n) => g.arrs.includes(n))) || {}).key || '';
  return [
    ...marketsOn(data.markets, iso).map((x) => ({ key: x.market.id, name: x.market.name, region: x.market.region, zone: x.market.zone || '', group: x.market.hashigo || '', open: x.hours.open, close: x.hours.close, m: x })),
    ...eventsOn(data.events, iso).map((e) => ({ key: eventKey(e), name: e.place, region: 'パリ', zone: e.zone || '', group: groupOf(e), open: '', close: '', e })),
  ];
}
/** 回る順（早く開く順。時間のわからない単発は最後）に並べて、ルートのボタンを作る */
function routeButtons(stops, region) {
  const ms = stops.filter((s) => s.m).map((s) => s.m), es = stops.filter((s) => s.e).map((s) => s.e);
  if (ms.length + es.length < 2) return '';
  const drive = region !== 'パリ';
  const walk = routeUrl(ms, es, drive ? 'driving' : 'walking');
  const legs = drive ? [] : transitLegs(ms, es);
  return `<div class="course__links"><a class="btn btn--ghost" href="${esc(walk)}" target="_blank" rel="noopener">${drive ? '車' : '徒歩'}のルート</a>${legs.map((l, i) => `<a class="btn btn--ghost" href="${esc(l.url)}" target="_blank" rel="noopener" title="${esc(l.from)} → ${esc(l.to)}">電車・バス${legs.length > 1 ? `（${i + 1}→${i + 2}）` : ''}</a>`).join('')}</div>`;
}
const byOpen = (a, b) => (a.open || '99').localeCompare(b.open || '99');
function stopList(stops) {
  return `<ol class="stops">${stops.map((s) => `<li${SAVED.fav[s.key] ? ' class="is-fav"' : ''}><span class="stops__t">${s.open ? `${hm(s.open)}〜${hm(s.close)}` : '時間は要確認'}</span><span class="stops__n">${SAVED.fav[s.key] ? '★ ' : ''}${esc(s.name)}</span></li>`).join('')}</ol>`;
}

/** お気に入りでコースを作る：お気に入りが開く日ごとに、近くで同じ日に開く市を足してコースにする */
export function viewCourse(all, { stay, resetArmed = false }) {
  const favKeys = Object.keys(SAVED.fav);
  const lead = `<h2 class="section__title">お気に入りでコースを作る<span class="month__n">☆を付けた市を中心に組みます</span></h2>`;
  if (!favKeys.length) return lead + '<p class="empty">まだお気に入りがありません。カードの ☆ を押すと、その市を入れたコースをここで作れます</p>';
  const useStay = stay && stay.from && stay.to;
  const days = periodDays().filter((d) => !useStay || (d >= stay.from && d <= stay.to));
  const plans = [];
  for (const d of days) {
    const items = openItems(all, d);
    const favs = items.filter((x) => SAVED.fav[x.key]);
    for (const region of [...new Set(favs.map((f) => f.region))]) {
      const mine = favs.filter((f) => f.region === region);
      const near = items.filter((x) => !SAVED.fav[x.key] && x.region === region && (region !== 'パリ' || mine.some((f) => (f.group && f.group === x.group) || (f.zone && f.zone === x.zone))));
      const stops = [...mine, ...near].sort(byOpen);
      plans.push({ d, region, favN: mine.length, stops, score: mine.length * 10 + near.length });
    }
  }
  if (!plans.length) return lead + favReset(resetArmed) + `<p class="empty">${useStay ? 'えらんでいる期間に' : '1〜2月に'}、お気に入りの市が開く日がありません</p>`;
  plans.sort((a, b) => b.score - a.score || a.d.localeCompare(b.d));
  const top = plans.slice(0, 12);
  return lead + favReset(resetArmed) + `<p class="lead">${useStay ? `えらんでいる期間（${md(stay.from)}〜${md(stay.to)}）で、` : '1〜2月で、'}お気に入りがたくさん入る日から並べています。★がお気に入り、ほかは同じ日に近くで開く市です。</p>`
    + `<div class="plans">${top.map((p) => `<article class="plan"><header class="plan__head"><b class="num">${mdw(p.d)}</b><span>${esc(p.region)} ・ お気に入り ${p.favN} ・ 全部で ${p.stops.length}か所</span></header>${stopList(p.stops)}${routeButtons(p.stops, p.region)}<button type="button" class="btn btn--sm plan__go" data-date="${p.d}">この日を見る</button></article>`).join('')}</div>`;
}

/** たくさん回れる日：開く市が多い日を上から */
export function viewBest(data, { zone }) {
  const rows = periodDays().map((d) => {
    const items = openItems(data, d).filter((x) => inZone(zone, x.zone || 'すべて'));
    const ms = items.filter((x) => x.m).length, es = items.length - ms;
    const sets = combosOn(data, d, zone, data.region).filter(({ markets, events }) => markets.length + events.length >= 2)
      .sort((a, b) => (b.markets.length + b.events.length) - (a.markets.length + a.events.length));
    return { d, n: items.length, ms, es, best: sets[0] };
  }).filter((r) => r.n).sort((a, b) => b.n - a.n || (b.best ? 1 : 0) - (a.best ? 1 : 0) || a.d.localeCompare(b.d));
  const head = `<h2 class="section__title">たくさん回れる日<span class="month__n">${esc(data.region)}${zl(zone).length ? `・${esc(zoneText(zone))}` : ''}で、1〜2月に開く市が多い順</span></h2>`;
  if (!rows.length) return head + '<p class="empty">1〜2月に開く市が見つかっていません</p>';
  return head + `<ol class="best">${rows.slice(0, 10).map((r, i) => {
    const stops = r.best ? [...r.best.markets.map((x) => ({ key: x.market.id, name: x.market.name, open: x.hours.open, close: x.hours.close, m: x })), ...r.best.events.map((e) => ({ key: eventKey(e), name: e.place, open: '', close: '', e }))].sort(byOpen) : [];
    return `<li class="plan"><header class="plan__head"><span class="best__rank num">${i + 1}</span><b class="num">${mdw(r.d)}</b><span>${r.n}件（常設 ${r.ms} ・ 単発 ${r.es}）</span></header>
      ${r.best ? `<p class="plan__sub">おすすめのはしご：${esc(r.best.group.title)}</p>${stopList(stops)}${routeButtons(stops, data.region)}` : '<p class="plan__sub">近くでまとめて回れる組み合わせはありません</p>'}
      <button type="button" class="btn btn--sm plan__go" data-date="${r.d}">この日を見る</button></li>`;
  }).join('')}</ol><p class="lead">件数は、えらんでいる地方とエリアで数えています。週末に集中するので、旅程を組むときの目安にしてください。</p>`;
}

/** カレンダー：1月・2月の月ごとの表。日付を2回押して期間をえらぶと、その期間に開く市を日ごとに並べる */
const CAL_REGIONS = ['パリ', 'リヨン', '南仏', 'ボルドー', 'トゥールーズ', 'アルザス', 'ミラノ'];
export function viewCalendar(data, today, { zone, stay = { from: '', to: '' }, pick = '', stayOpen = true, periods = [], planArmed = false, hideJan = false, display = 'list', calMonth = '2027-02' }) {
  // フランスとミラノ（イタリア）は合算しない。別々の数を出す
  const counts = new Map(periodDays().map((d) => {
    const its = openItems(data, d).filter((x) => inZone(zone, x.zone || 'すべて'));
    const it = its.filter((x) => x.region === 'ミラノ').length;
    const by = {};
    for (const x of its) by[x.region] = (by[x.region] || 0) + 1;
    return [d, { fr: its.length - it, it, by }];
  }));
  const max = Math.max(1, ...[...counts.values()].flatMap((c) => [c.fr, c.it]));
  const regs = new Set([...counts.values()].flatMap((c) => Object.keys(c.by)));
  const on = Boolean(stay.from && stay.to);
  const inStay = (d) => on && d >= stay.from && d <= stay.to;
  const months = new Map();
  for (const d of counts.keys()) { const ym = d.slice(0, 7); if (!months.has(ym)) months.set(ym, []); months.get(ym).push(d); }
  const monthKeys = [...months.keys()];
  const curM = monthKeys.includes(calMonth) ? calMonth : monthKeys.at(-1);
  const cal = [...months].filter(([ym]) => ym === curM).map(([ym, ds]) => {
    const lead = (weekday(ds[0]) + 6) % 7; // 月はじまり
    const cells = [...Array(lead).fill('<span class="cal__blank"></span>'), ...ds.map((d) => {
      const c = counts.get(d), n = c.fr + c.it, w = weekday(d), lv = Math.max(c.fr, c.it) / max;
      const attrs = [n ? '' : 'data-empty', w === 0 ? 'data-sun' : w === 6 ? 'data-sat' : '', d === today ? 'data-today' : '', inStay(d) ? 'data-stay' : '', on && d === stay.from ? 'data-from' : '', on && d === stay.to ? 'data-to' : '', d === pick ? 'data-pick' : ''].filter(Boolean).join(' ');
      return `<button type="button" class="cal__day" data-date="${d}" style="--lv:${lv.toFixed(2)}" ${attrs} aria-pressed="${inStay(d) || d === pick}" aria-label="${mdw(d)} ${CAL_REGIONS.filter((r) => c.by[r]).map((r) => `${r}${c.by[r]}件`).join('、')}${n ? '' : '0件'}${inStay(d) ? '（えらんだ期間）' : ''}"><span class="cal__d">${Number(d.slice(8))}</span><span class="cal__n">${n || '–'}</span>${n ? `<span class="cal__bar" aria-hidden="true">${CAL_REGIONS.filter((r) => c.by[r]).map((r) => `<i data-rg="${r}" style="flex:${c.by[r]}"></i>`).join('')}</span>` : ''}</button>`;
    })];
    return `<section class="cal"><h3 class="cal__title">${ym.slice(0, 4)}年 ${Number(ym.slice(5))}月<span class="cal__legend">${CAL_REGIONS.filter((r) => regs.has(r)).map((r) => `<span class="cal__lg" data-rg="${r}"><i class="cal__dot"></i>${r}</span>`).join('')}</span></h3><div class="cal__grid">${['月', '火', '水', '木', '金', '土', '日'].map((w) => `<span class="cal__w">${w}</span>`).join('')}${cells.join('')}</div></section>`;
  }).join('');
  const hint = pick
    ? `<p class="stay__pick" role="status">始まり ${mdw(pick)} をえらびました。終わりの日を押してください（同じ日をもう一度押すと1日だけ。Esc でやめる）</p>`
    : '';
  const pbar = periodBar(stay, periods);
  const janBtn = `<div class="calhead"><div class="caltabs" role="group" aria-label="月">${monthKeys.map((ym) => `<button type="button" data-calmonth="${ym}" aria-pressed="${ym === curM}">${Number(ym.slice(5))}月</button>`).join('')}</div>${pbar.save}</div>`;
  const head = '';
  return head + hint + janBtn + `<div class="cals">${cal}</div>` + pbar.chips + (on ? calAgenda(data, zone, stay) : '');
}
/** カレンダーの下：えらんだ期間の日ごとの予定（名前と時間だけ。くわしくは「この日を見る」） */
export function viewList(data, { zone, stay }) {
  const on = stay && stay.from && stay.to;
  return calAgenda(data, zone, on ? stay : { from: PERIOD.start, to: PERIOD.end });
}
/** 開いたカードの右上に、チェック・☆（もとから）・閉じるボタンを並べる */
const withTools = (d, key, name, html) => {
  const chk = `<label class="card__chk card__chk--top" title="行くコースに入れる"><input type="checkbox" data-plan="${d}|${esc(key)}"${isPlanned(d, key) ? ' checked' : ''} aria-label="${esc(name)}を行くコースに入れる"></label>`;
  const close = '<button type="button" class="card__close" data-agenda-close aria-label="閉じる"><i></i></button>';
  const del = `<button type="button" class="card__del" data-agenda-del="${d}|${esc(key)}" aria-label="${esc(name)}を一覧から消す" title="一覧から消す"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg></button>`;
  const h = html.replace(/(<article[^>]*>)/, `$1${close}${del}`);
  return /<p class="card__when">/.test(h) ? h.replace('<p class="card__when">', `<p class="card__when">${chk}`) : h.replace(close, close + chk);
};
// 一覧から外した行（スワイプ）と、たたんだ日。app.js が持つ
let HIDDEN = {}, CLOSED = {};
export const setListState = (h, c) => { HIDDEN = h; CLOSED = c; };
function calAgenda(data, zone, stay) {
  const days = [];
  for (let d = stay.from; d <= stay.to; d = addDays(d, 1)) days.push(d);
  const rows = days.map((d) => ({ d, items: openItems(data, d).filter((x) => inZone(zone, x.zone || 'すべて')).sort(byOpen) }));
  const nHidden = rows.reduce((a, r) => a + r.items.filter((x) => HIDDEN[`${r.d}|${x.key}`]).length, 0);
  rows.forEach((r) => { r.all = r.items.length; r.items = r.items.filter((x) => !HIDDEN[`${r.d}|${x.key}`]); });
  const total = rows.filter((r) => r.items.length).length;
  return ''
    + stale(data, stay.to)
    + (nHidden ? `<p class="agenda__hidden"><button type="button" class="btn btn--ghost btn--sm" data-unhide>消した ${nHidden}件を戻す</button></p>` : '')
    + `<ol class="agenda">${rows.map(({ d, items, all }) => {
      const w = weekday(d), closed = Boolean(CLOSED[d]);
      const list = items.length
        ? `<ul class="agenda__list">${items.map((x) => `<li data-rg="${esc(x.region)}"${SAVED.fav[x.key] ? ' class="is-fav"' : ''}><label class="agenda__chk" title="行く予定に入れる"><input type="checkbox" data-plan="${d}|${esc(x.key)}"${isPlanned(d, x.key) ? ' checked' : ''} aria-label="${esc(x.name)}を行く予定に入れる"></label><details class="agenda__more"><summary><span class="agenda__t">${x.open ? `${hm(x.open)}〜${hm(x.close)}` : '単発'}</span><span class="agenda__nm">${esc(x.name)}</span>${star(x.key, x.name)}</summary>${withTools(d, x.key, x.name, x.m ? marketCard(x.m.market, x.m.hours) : eventCard(x.e, data.eventsMeta.source))}</details></li>`).join('')}</ul>`
        : `<p class="agenda__none">${all ? '消しました' : '開く市なし'}</p>`;
      return `<li class="agenda__day"${w === 0 ? ' data-sun' : w === 6 ? ' data-sat' : ''}${closed ? ' data-closed' : ''}><button type="button" class="agenda__dt" data-daytoggle="${d}" aria-expanded="${!closed}"><b class="num">${md(d)}</b><span>${DOW[w]}</span><span class="agenda__rg">${CAL_REGIONS.map((r) => [r, items.filter((x) => x.region === r).length]).filter((a) => a[1]).map(([r, k]) => `<em data-rg="${r}"><i></i>${r}${k}</em>`).join('')}</span>${closed ? `<small class="agenda__cnt">${items.length}件</small>` : ''}<i class="sw" aria-hidden="true"></i></button><div class="agenda__body">${list}</div></li>`;
    }).join('')}</ol>`;
}

/* ---------- ★ メモ（お気に入りとメモのまとめ） ---------- */
/** お気に入りをすべて外すボタン。1回目で確認を出し、2回目で外す */
export function favReset(armed) {
  const n = Object.keys(SAVED.fav).length;
  if (!n) return '';
  return armed
    ? `<div class="reset is-armed"><span>お気に入り ${n}件をすべて外します。メモは残ります。</span><button type="button" class="btn btn--sm btn--danger" data-fav-reset="go">すべて外す</button><button type="button" class="btn btn--ghost btn--sm" data-fav-reset="cancel">やめる</button></div>`
    : `<div class="reset"><button type="button" class="btn btn--ghost btn--sm" data-fav-reset="arm">お気に入りをリセット</button></div>`;
}
export function viewSaved(data, today, periods = [], armed = false) {
  const byKey = new Map([...data.markets.map((m) => [m.id, { market: m }]), ...data.events.map((e) => [eventKey(e), { event: e }])]);
  const keys = [...new Set([...Object.keys(SAVED.fav), ...Object.keys(SAVED.memo)])];
  const render = (k) => { const x = byKey.get(k); return x.market ? marketCard(x.market, null) : eventCard(x.event, data.eventsMeta.source); };
  const order = (a, b) => {
    const A = byKey.get(a), B = byKey.get(b);
    return (A.event ? 1 : 0) - (B.event ? 1 : 0) || (A.event && B.event ? A.event.start.localeCompare(B.event.start) : 0);
  };
  const known = keys.filter((k) => byKey.has(k)).sort(order);
  const favs = known.filter((k) => SAVED.fav[k]);
  const memos = known.filter((k) => !SAVED.fav[k]);
  const gone = keys.filter((k) => !byKey.has(k));
  const note = `<section class="note" id="sec-memo"><h2 class="section__title">旅のメモ<span class="month__n">どのカードにも付かない、自由なメモ</span></h2>
    <textarea id="tripNote" rows="5" aria-label="旅のメモ" placeholder="持っていく物、予算、行きたい順番など">${esc(SAVED.note || '')}</textarea></section>`;
  const goneHtml = gone.length ? `<h2 class="section__title">一覧から消えた市<span class="month__n">終わった市など</span></h2><ul class="gone">${gone.map((k) => {
    const label = SAVED.fav[k]?.label || SAVED.memo[k]?.label || k;
    const text = SAVED.memo[k]?.text;
    return `<li><b>${esc(label)}</b>${text ? `<p>${esc(text)}</p>` : ''}<button type="button" class="btn btn--ghost" data-forget="${esc(k)}">消す</button></li>`;
  }).join('')}</ul>` : '';
  const empty = !keys.length && !periods.length ? '<p class="empty">まだ何も入っていません。カードの ☆ でお気に入りに、「メモを書く」でメモを付けられます</p>' : '';
  const per = periods.length ? `<h2 class="section__title">保存した期間<span class="month__n">押すと「期間を選ぶ」で開きます</span></h2><div class="stay__saved">${periods.map((p) => `<span class="pchip"><button type="button" class="pchip__go" data-period="${esc(p.from)}|${esc(p.to)}">${mdw(p.from)}〜${mdw(p.to)}</button><button type="button" class="pchip__del" data-period-del="${esc(p.from)}|${esc(p.to)}" aria-label="消す">×</button></span>`).join('')}</div>` : '';
  return `<p class="lead">お気に入りとメモは、このブラウザの中だけに保存されます。</p>` + per + note
    + (favs.length ? `<h2 class="section__title" id="sec-fav">お気に入り<span class="month__n">${favs.length}件</span></h2>${favReset(armed)}${grid(favs.map(render))}` : '')
    + (memos.length ? `<h2 class="section__title">メモを付けた市<span class="month__n">${memos.length}件</span></h2>${grid(memos.map(render))}` : '')
    + goneHtml + empty;
}

/* ---------- 行く予定（カレンダーでチェックした市と、自分で足した場所） ---------- */
// 保存の中身（app.js が持つ）。{ '2027-01-09': [{ k: 'p001' }, { k: 'c:123', n: '名前', a: '住所', r: '地方' }] }
let PLAN = {};
export const setPlan = (p) => { PLAN = p; };
const planOn = (iso) => PLAN[iso] || [];
const UND = '未定';
const dl = (d) => (d === UND ? '日にち未定' : mdw(d));
let SHOPBY = 'cat';
let MYSHOPS = [];
export const setMyShops = (l) => { MYSHOPS = l; };
const allShops = (full) => [...(full.shops || []), ...MYSHOPS];
/** Googleマップの「共有」でコピーした文（名前・住所・リンク）や、地図のリンクだけを読み取る */
export function parseMapsShare(text) {
  const t = String(text || '').trim();
  const url = (/https?:\/\/[^\s]+/.exec(t) || [''])[0];
  const lines = t.replace(/https?:\/\/[^\s]+/g, '\n').split(/\n+/).map((x) => x.trim()).filter(Boolean);
  let name = lines[0] || '', addr = lines.slice(1).join(', ');
  if (!name && /\/maps\/place\//.test(url)) {
    try { name = decodeURIComponent(/\/maps\/place\/([^/@?]+)/.exec(url)[1].replace(/\+/g, ' ')); } catch { name = ''; }
  }
  if (!addr) {
    const m = /@(-?\d+\.\d+),(-?\d+\.\d+)/.exec(url) || /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(url) || /[?&](?:q|query|ll)=(-?\d+\.\d+),(-?\d+\.\d+)/.exec(url);
    if (m) addr = `${m[1]},${m[2]}`;
  }
  const region = /Milano|Milan\b|ミラノ/.test(`${name} ${addr}`) ? 'ミラノ' : 'パリ';
  return { name, addr, url: /^https?:\/\/(www\.)?(google\.[a-z.]+\/maps|maps\.app\.goo\.gl|goo\.gl\/maps|maps\.google\.)/.test(url) ? url : '', region };
}
export const setShopBy = (v) => { SHOPBY = v === 'area' ? 'area' : 'cat'; };
export const isPlanned = (iso, key) => planOn(iso).some((x) => x.k === key);
const oneLine = (t) => t.replace(/\s*\/\s*/g, ' & ');
/** その日の行く予定を、地図で探す名前・住所つきの停留所にする。時間のわかる順、そのあとに時間のわからないもの（足した順） */
export function planStops(full, iso) {
  const ms = iso === UND ? [] : marketsOn(full.markets, iso), es = iso === UND ? [] : eventsOn(full.events, iso), out = [];
  for (const it of planOn(iso)) {
    const m = ms.find((x) => x.market.id === it.k);
    if (m) { out.push({ key: it.k, name: m.market.name, addr: oneLine(m.market.address), open: m.hours.open, close: m.hours.close, region: m.market.region, note: m.market.area }); continue; }
    const e = es.find((x) => eventKey(x) === it.k);
    if (e) { out.push({ key: it.k, name: e.place, addr: `${e.place}, Paris ${e.arr[0]}e`, open: '', close: '', region: 'パリ', note: `単発・${arrText(e.arr)}` }); continue; }
    if (String(it.k).startsWith('c:')) out.push({ key: it.k, name: it.n || '行きたい場所', addr: it.a || it.n || '', open: '', close: '', region: it.r || 'パリ', note: '自分で足した場所', custom: true, url: it.u || '' });
  }
  return [...out.filter((x) => x.open).sort(byOpen), ...out.filter((x) => !x.open)];
}
/** 予定のある日（期間のなかだけ）と、その日の停留所 */
function planDays(full) {
  return [...Object.keys(PLAN).filter((d) => d >= PERIOD.start && d <= PERIOD.end).sort(), ...(PLAN[UND]?.length ? [UND] : [])]
    .map((d) => ({ d, stops: planStops(full, d) })).filter((x) => x.stops.length);
}
const dirUrl = (st, mode) => {
  const q = (t) => encodeURIComponent(t), mid = st.slice(1, -1);
  return `https://www.google.com/maps/dir/?api=1&origin=${q(st[0].addr)}&destination=${q(st.at(-1).addr)}${mid.length ? `&waypoints=${mid.map((x) => q(x.addr)).join('%7C')}` : ''}&travelmode=${mode}`;
};
/** Googleマップのルート。経由地は9か所までなので、多いときは10か所ずつに分ける（つなぎ目の1か所は重ねる） */
export function planRoutes(stops, mode) {
  const out = [];
  for (let i = 0; i < stops.length - 1; i += 9) out.push(dirUrl(stops.slice(i, i + 10), mode));
  return out;
}
function dayRoutes(stops) {
  const groups = [stops.filter((x) => x.region === 'パリ'), stops.filter((x) => x.region !== 'パリ')];
  return groups.map((g, gi) => {
    if (g.length < 2) return '';
    const mode = gi === 0 ? 'walking' : 'driving', urls = planRoutes(g, mode);
    const label = gi === 0 ? '徒歩' : '車';
    const legs = gi === 0 ? transitLegsOf(g.map((x) => ({ q: x.addr, name: x.name }))) : [];
    return `<div class="course__links">${urls.map((u, i) => `<a class="btn btn--ghost" href="${esc(u)}" target="_blank" rel="noopener">${label}のルート${urls.length > 1 ? ` ${i + 1}` : ''}</a>`).join('')}${legs.map((l, i) => `<a class="btn btn--ghost" href="${esc(l.url)}" target="_blank" rel="noopener" title="${esc(l.from)} → ${esc(l.to)}">電車・バス ${i + 1}→${i + 2}</a>`).join('')}</div>`;
  }).join('');
}
const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
/** Googleマイマップに取りこむCSV（住所の列から場所を探してくれる）。Excel でも文字化けしないように先頭に BOM を付ける */
export function planCsv(full) {
  const rows = [['日付', '順番', '名前', '住所', '時間', 'メモ']];
  for (const { d, stops } of planDays(full)) stops.forEach((x, i) => rows.push([d === UND ? '未定' : d, i + 1, x.name, x.custom ? x.addr : /Paris \d+e$/.test(x.addr) ? `${x.addr}, France` : x.addr, x.open ? `${hm(x.open)}〜${hm(x.close)}` : '', x.note]));
  return '\ufeff' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
/** 予定をメモや LINE に貼れる文章にする（地図のリンクつき） */
export function planText(full) {
  return planDays(full).map(({ d, stops }) => `■ ${dl(d)}\n` + stops.map((x, i) => `${i + 1}. ${x.open ? `${hm(x.open)}〜${hm(x.close)} ` : ''}${x.name}\n   ${gmaps(x.addr)}`).join('\n')).join('\n\n');
}
/* ---------- 予定を共有（リンクに予定を入れる。サーバーには何も送らない） ---------- */
const SHARE_URL = /^https:\/\/(www\.google\.[a-z.]+\/maps|maps\.google\.[a-z.]+|maps\.app\.goo\.gl|goo\.gl\/maps)/;
const ISO_OR_UND = /^(\d{4}-\d\d-\d\d|未定)$/;
/** 行く予定（と滞在期間）を、リンクの #share= 以降に入れる文字列にする */
export function encodeShare(plan, stay) {
  const p = {};
  for (const [d, l] of Object.entries(plan || {})) {
    if (!ISO_OR_UND.test(d) || !l?.length) continue;
    p[d] = l.map(({ k, n, a, r, u }) => { const o = { k }; if (n) o.n = n; if (a) o.a = a; if (r) o.r = r; if (u) o.u = u; return o; });
  }
  const o = { v: 1, p };
  if (stay?.from && stay?.to) o.s = [stay.from, stay.to];
  let bin = '';
  new TextEncoder().encode(JSON.stringify(o)).forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
/** 受け取ったリンクの文字列を予定にもどす。読めない・おかしいものは null。中身は長さや形を確かめて、地図以外のリンクは捨てる */
export function decodeShare(str) {
  try {
    const bin = atob(String(str).replace(/-/g, '+').replace(/_/g, '/'));
    const o = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))));
    if (!o || o.v !== 1 || typeof o.p !== 'object') return null;
    const cut = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
    const p = {};
    for (const d of Object.keys(o.p).slice(0, 70)) {
      if (!ISO_OR_UND.test(d) || !Array.isArray(o.p[d])) continue;
      const items = o.p[d].slice(0, 30).filter((x) => x && typeof x.k === 'string' && x.k.length <= 60).map((x) => {
        const it = { k: x.k };
        if (x.n) it.n = cut(x.n, 80); if (x.a) it.a = cut(x.a, 160); if (x.r) it.r = cut(x.r, 12);
        if (typeof x.u === 'string' && x.u.length <= 300 && SHARE_URL.test(x.u)) it.u = x.u;
        return it;
      });
      if (items.length) p[d] = items;
    }
    const s = Array.isArray(o.s) && o.s.length === 2 && o.s.every((x) => /^\d{4}-\d\d-\d\d$/.test(x)) ? { from: o.s[0], to: o.s[1] } : null;
    return { p, s };
  } catch { return null; }
}
/** 受け取った予定を見せる欄。ルートはそのまま Googleマップで開ける。取りこむ／閉じるボタンつき */
export function shareBox(full, share) {
  if (!share) return '';
  if (share.bad) return `<section class="sharebox"><h2 class="section__title">共有リンク</h2><p class="lead">リンクを読み取れませんでした。送ってくれた人に、もう一度コピーして送ってもらってください。</p><div class="course__links"><button type="button" class="btn btn--ghost" data-share-close>閉じる</button></div></section>`;
  const own = PLAN;
  PLAN = share.p;
  let days;
  try { days = planDays(full); } finally { PLAN = own; }
  const n = days.reduce((a, x) => a + x.stops.length, 0);
  if (!n) return `<section class="sharebox"><h2 class="section__title">共有された予定</h2><p class="lead">この期間に表示できる予定が入っていませんでした。</p><div class="course__links"><button type="button" class="btn btn--ghost" data-share-close>閉じる</button></div></section>`;
  const rows = days.map(({ d, stops }) => `<li class="planday"><div class="planday__head"><b class="num">${dl(d)}</b><span>${stops.length}か所</span></div>
      <ol class="stops">${stops.map((x) => `<li><span class="stops__t">${x.open ? `${hm(x.open)}〜${hm(x.close)}` : '時間は要確認'}</span><span class="stops__n"><a href="${esc(x.url || gmaps(`${x.name} ${x.addr}`))}" target="_blank" rel="noopener">${esc(x.name)}</a>${x.region !== 'パリ' ? `<small>（${esc(x.region)}）</small>` : ''}</span></li>`).join('')}</ol>
      ${dayRoutes(stops)}</li>`).join('');
  const hasOwn = Object.values(own).some((l) => l?.length);
  return `<section class="sharebox"><h2 class="section__title">共有された予定<span class="month__n">${days.length}日・${n}か所</span></h2>
    <p class="lead">届いた予定です。このまま見たり、ルートを Googleマップで開いたりできます。取りこむと、自分の「行く予定」に入ります。</p>
    <ul class="planlist">${rows}</ul>
    <div class="course__links"><button type="button" class="btn" data-share-import="merge">自分の予定に追加</button>${hasOwn ? '<button type="button" class="btn btn--ghost" data-share-import="replace">自分の予定をこれに置きかえる</button>' : ''}<button type="button" class="btn btn--ghost" data-share-close>閉じる</button></div></section>`;
}
function planDates(stay) {
  const list = [];
  for (let d = (stay.from && stay.to) ? stay.from : PERIOD.start; d <= ((stay.from && stay.to) ? stay.to : PERIOD.end); d = addDays(d, 1)) list.push(d);
  return list;
}
/** 行きたいお店の候補（パリ・ミラノの専門店）。日付をえらんで「予定に足す」 */
function shopSection(full, stay) {
  const shops = full.shops || [];
  const list = planDates(stay);
  const opts = `<option value="未定">日にち未定</option>${list.map((d) => `<option value="${d}">${mdw(d)}</option>`).join('')}`;
  const paste = `<form class="shopadd" data-shop-paste><b>Googleマップからお店を足す</b>
      <p class="lead">Googleマップで場所を開き、「共有」→「コピー」。ここに貼りつけてください。名前・住所・リンクを読み取ります。</p>
      <textarea name="share" rows="3" required placeholder="例：ブキニスト…&#10;https://maps.app.goo.gl/…" aria-label="Googleマップの共有をペースト"></textarea>
      <button type="submit" class="btn btn--sm">お店に足す</button><p class="shopadd__err" data-shop-err hidden></p></form>`;
  const manual = `<form class="planadd" data-plan-form><b>名前と住所を書いて足す</b>
      <select name="date" aria-label="日付">${opts}</select>
      <input name="name" required maxlength="60" placeholder="名前（例：書店シェイクスピア）" aria-label="名前">
      <input name="addr" maxlength="120" placeholder="住所（わかれば）" aria-label="住所">
      <button type="submit" class="btn btn--sm">予定に足す</button></form>`;
  const mine = MYSHOPS.length ? `<h4 class="shops__rg">自分で足したお店<small>${MYSHOPS.length}軒</small></h4><ul class="shops__list">${MYSHOPS.map((x) => `<li><div class="shops__main"><a href="${esc(x.url || gmaps(`${x.name} ${x.addr}`))}" target="_blank" rel="noopener"><b>${esc(x.name)}</b></a><small>${esc(x.region)}</small>${x.addr ? `<span class="shops__addr">${esc(x.addr)}</span>` : ''}</div>${star(x.id, x.name)}<button type="button" class="btn btn--sm" data-shop-add="${esc(x.id)}">予定に足す</button><button type="button" class="plan__x" data-myshop-del="${esc(x.id)}" aria-label="${esc(x.name)}をお店から消す">×</button></li>`).join('')}</ul>` : '';
  if (!shops.length) return `<section class="shops">${paste}${mine}${manual}</section>`;
  const item = (x, tag) => `<li><div class="shops__main"><a href="${esc(gmaps(`${x.nameFr || x.name} ${x.address}`))}" target="_blank" rel="noopener"><b>${esc(x.name)}</b></a><small>${esc(tag === 'area' ? x.cat : x.area)}${x.kind && x.kind !== x.cat ? `・${esc(x.kind)}` : ''}</small><span class="shops__note">${esc(x.note)}</span><span class="shops__addr" lang="fr">${esc(x.address)}</span></div>${star(x.id, x.name)}<button type="button" class="btn btn--sm" data-shop-add="${esc(x.id)}">予定に足す</button></li>`;
  const num = (t) => { const n = parseInt(t, 10); return Number.isNaN(n) ? 99 : n; };
  const groupBy = (arr, f, order) => { const m = new Map(); for (const x of arr) { const k = f(x); (m.get(k) || m.set(k, []).get(k)).push(x); } return [...m].sort((p, q) => order(p[0], q[0])); };
  const regions = ['パリ', 'ミラノ'].filter((r) => shops.some((x) => x.region === r));
  const byKey = SHOPBY === 'area' ? 'area' : 'cat';
  const body = regions.map((r) => {
    const rs = shops.filter((x) => x.region === r);
    const groups = groupBy(rs, (x) => x[byKey], byKey === 'area' ? (p, q) => num(p) - num(q) || p.localeCompare(q, 'ja') : (p, q) => rs.findIndex((x) => x.cat === p) - rs.findIndex((x) => x.cat === q));
    return `<h4 class="shops__rg" data-rg="${r}">${r}<small>${rs.length}軒</small></h4>${groups.map(([g, xs]) => `<details class="shops__grp" open><summary>${esc(g)}<small>${xs.length}</small></summary><ul class="shops__list">${xs.map((x) => item(x, byKey)).join('')}</ul></details>`).join('')}`;
  }).join('');
  return `<section class="shops">${paste}${mine}${manual}<h3 class="favmap__ttl">行きたいお店（候補）</h3>
    <div class="shops__bar"><label class="shops__date">足す日 <select data-shop-date aria-label="予定に足す日">${opts}</select></label>
    <span class="shops__by" role="group" aria-label="まとめ方"><button type="button" data-shopby="cat" aria-pressed="${byKey === 'cat'}">種別</button><button type="button" data-shopby="area" aria-pressed="${byKey === 'area'}">エリア</button></span></div>
    ${body}
    <p class="lead">営業日や時間は、行く前にお店の公式ページなどで確かめてください。</p></section>`;
}
function planSection(full, stay, armed) {
  const days = planDays(full);
  const list = [];
  for (let d = (stay.from && stay.to) ? stay.from : PERIOD.start; d <= ((stay.from && stay.to) ? stay.to : PERIOD.end); d = addDays(d, 1)) list.push(d);
  if (!days.length) return `<section class="plan-sec"><h2 class="section__title">行く予定<span class="month__n">まだありません</span></h2><p class="lead">行きたい市にチェックを入れてください。蚤の市の他にもお店や場所も足せます（ヘッダーのお店アイコン）。</p></section>`;
  const n = days.reduce((a, x) => a + x.stops.length, 0);
  const rows = days.map(({ d, stops }) => `<li class="planday"><div class="planday__head"><b class="num">${dl(d)}</b><span>${stops.length}か所</span></div>
      <ol class="stops">${stops.map((x) => `<li><span class="stops__t">${x.open ? `${hm(x.open)}〜${hm(x.close)}` : '時間は要確認'}</span><span class="stops__n"><a href="${esc(x.url || gmaps(`${x.name} ${x.addr}`))}" target="_blank" rel="noopener">${esc(x.name)}</a>${x.region !== 'パリ' ? `<small>（${esc(x.region)}）</small>` : ''}</span><button type="button" class="plan__x" data-plan-del="${d}|${esc(x.key)}" aria-label="${esc(x.name)}を予定から外す">×</button></li>`).join('')}</ol>
      ${dayRoutes(stops)}</li>`).join('');
  const clear = armed
    ? `<span class="reset is-armed"><span>予定 ${n}か所をすべて外します。</span><button type="button" class="btn btn--sm btn--danger" data-plan-clear="go">すべて外す</button><button type="button" class="btn btn--ghost btn--sm" data-plan-clear="cancel">やめる</button></span>`
    : '<button type="button" class="btn btn--ghost btn--sm" data-plan-clear="arm">予定をすべて外す</button>';
  return `<section class="plan-sec"><h2 class="section__title">行く予定<span class="month__n">${days.length}日・${n}か所</span></h2>
    <ul class="planlist">${rows}</ul>
    <div class="planout"><b>Googleマップに登録する</b>
      <p class="lead"><b>共有：</b>「共有リンクをコピー」で、この予定（ルート）を入れたリンクができます。LINE やメールで送ると、受け取った人がそのまま見て、自分の予定に取りこめます。リンクを知っている人はだれでも見られます。</p>
      <p class="lead">「マイマップ用CSV」を保存して、Googleマイマップで「新しい地図を作成」→「インポート」にこのファイルを入れてください。「住所」の列で場所をえらび、タイトルは「名前」にすると、予定の場所にピンが立ちます。</p>
      <div class="course__links"><button type="button" class="btn" data-plan-csv>マイマップ用CSVを保存</button><a class="btn btn--ghost" href="https://www.google.com/maps/d/" target="_blank" rel="noopener">Googleマイマップを開く</a><button type="button" class="btn btn--ghost" data-plan-copy>予定をコピー</button><button type="button" class="btn" data-plan-share>共有リンクをコピー</button>${clear}</div></div>
</section>`;
}

/* ---------- お気に入りをGoogleマップで見る ---------- */
/** お気に入りの場所（市・単発）。名前と住所を引く。★の順 */
export function favPlaces(full) {
  const out = [];
  for (const key of Object.keys(SAVED.fav)) {
    const m = full.markets.find((x) => x.id === key);
    if (m) { out.push({ key, name: m.name, addr: oneLine(m.address), region: m.region, note: m.area }); continue; }
    const sh = allShops(full).find((x) => x.id === key);
    if (sh) { out.push({ key, name: sh.name, addr: sh.address ? `${sh.nameFr || sh.name}, ${sh.address}` : sh.addr || sh.name, region: sh.region, note: sh.cat ? `${sh.cat}・${sh.area}` : 'お店' }); continue; }
    const e = full.events.find((x) => eventKey(x) === key);
    if (e) out.push({ key, name: e.place, addr: `${e.place}, Paris ${e.arr[0]}e`, region: 'パリ', note: `単発 ${md(e.start)}` });
  }
  return out;
}
/** ヘッダーのお店ボタンで開く欄 */
export function shopPanel(full, stay = { from: '', to: '' }) {
  return '<div class="frpanel__head"><b>行きたいお店</b><button type="button" class="frpanel__close" data-frclose aria-label="とじる">×</button></div>' + shopSection(full, stay);
}
/** ヘッダーの地図ボタンで開く欄 */
export function favPanel(full, stay = { from: '', to: '' }, armed = false) {
  const ps = favPlaces(full);
  const head = '<div class="frpanel__head"><b>行くコース（チェックした市）</b><button type="button" class="frpanel__close" data-frclose aria-label="とじる">×</button></div>';
  if (!ps.length) return head + planSection(full, stay, armed);
  const groups = [ps.filter((x) => x.region === 'パリ'), ps.filter((x) => x.region !== 'パリ')];
  const routes = groups.map((g, i) => (g.length < 2 ? [] : planRoutes(g, i === 0 ? 'walking' : 'driving').map((u, n, a) => `<a class="btn btn--ghost btn--sm" href="${esc(u)}" target="_blank" rel="noopener">${i === 0 ? 'パリ' : 'パリ以外'}を順にまわるルート${a.length > 1 ? ` ${n + 1}` : ''}</a>`))).flat();
  return head + planSection(full, stay, armed) + `<h3 class="favmap__ttl">お気に入り（★）</h3><ul class="favmap">${ps.map((x) => `<li><a href="${esc(gmaps(`${x.name} ${x.addr}`))}" target="_blank" rel="noopener"><b>${esc(x.name)}</b><small>${esc(x.region)}${x.note ? `・${esc(x.note)}` : ''}</small></a></li>`).join('')}</ul>
    <div class="course__links">${routes.join('')}<button type="button" class="btn btn--ghost btn--sm" data-fav-csv>マイマップ用CSV</button></div>`;
}
export function favCsv(full) {
  const rows = [['名前', '住所', '地方', 'メモ'], ...favPlaces(full).map((x) => [x.name, x.addr, x.region, x.note])];
  return '\ufeff' + rows.map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
}
