// node scripts/test.mjs
import assert from 'node:assert/strict';
import { parseHeading, parseItem, parseLines } from './import-paris.mjs';
import { parisToday, addDays, weekday, marketsOn, eventsOn, hashigoOn } from '../public/schedule.js';

const nov = { month: 11, year: 2026, label: 'Novembre 2026' };
const dec = { month: 12, year: 2026, label: 'Décembre 2026' };
assert.deepEqual(parseHeading('Mercredi 11 novembre', nov), { start: '2026-11-11', end: '2026-11-11' });
assert.deepEqual(parseHeading('Du vendredi 13 au dimanche 15 novembre', nov), { start: '2026-11-13', end: '2026-11-15' });
assert.deepEqual(parseHeading('Samedi 14 et dimanche 15 novembre', nov), { start: '2026-11-14', end: '2026-11-15' });
assert.deepEqual(parseHeading('Du vendredi 20 novembre au dimanche 22 novembre', nov), { start: '2026-11-20', end: '2026-11-22' });
assert.deepEqual(parseHeading('Du mercredi 27 janvier au samedi 30 janvier 2027', { month: 1, year: 2027, label: 'Janvier 2027' }), { start: '2027-01-27', end: '2027-01-30' });
assert.deepEqual(parseHeading('Dimanche 1er décembre', dec), { start: '2026-12-01', end: '2026-12-01' });
// 月をまたぐ
assert.deepEqual(parseHeading('Du samedi 28 novembre au mardi 1er décembre', nov), { start: '2026-11-28', end: '2026-12-01' });
assert.deepEqual(parseHeading('Du jeudi 31 décembre au vendredi 1er janvier', dec), { start: '2026-12-31', end: '2027-01-01' });
// ページ側の月のまちがい（12月の中に novembre）は、章の月で読んで注意を出す
const w = [];
assert.deepEqual(parseHeading('Samedi 5 et dimanche 6 novembre', dec, w), { start: '2026-12-05', end: '2026-12-06' });
assert.equal(w.length, 1);
assert.equal(parseHeading('Brocante, rue de Passy (16e)', nov), null);

assert.deepEqual(parseItem("Brocante, rue de Passy (16e), Société parisienne d'animation et de manifestation"),
  { kind: 'brocante', place: 'rue de Passy', arr: [16], organizer: "Société parisienne d'animation et de manifestation" });
assert.deepEqual(parseItem('Brocante,vide-greniers, avenue des Gobelins (5e) - Société Broc et Compagnie'),
  { kind: 'brocante+vide-greniers', place: 'avenue des Gobelins', arr: [5], organizer: 'Société Broc et Compagnie' });
assert.deepEqual(parseItem('Vide-greniers, avenue du Général Leclerc (14e), le samedi 14 et le dimanche 15 novembre 2026, Société OHVL Organisation'),
  { kind: 'vide-greniers', place: 'avenue du Général Leclerc', arr: [14], organizer: 'Société OHVL Organisation' });
assert.deepEqual(parseItem('Vide-greniers, place Sainte-Marthe Simard (14e) et avenue de la Porte de Vanves (14e), Société Prom Ayath'),
  { kind: 'vide-greniers', place: 'place Sainte-Marthe Simard et avenue de la Porte de Vanves', arr: [14], organizer: 'Société Prom Ayath' });
assert.deepEqual(parseItem('Brocante, vide-greniers, place de la République (3e, 11e et 10e), Société OVHL Organisation').arr, [3, 11, 10]);
assert.equal(parseItem('Brocante, place Django Reinhardt (18e), Société OVHL Organisation').organizer, 'Société OHVL Organisation');
assert.equal(parseItem('Brocante et vide-greniers, boulevard de Grenelle (15e), Société RZ Organisation').kind, 'brocante+vide-greniers');
assert.equal(parseItem('Braderie de livres, avenue de Breteuil (15e) - Bibliothèque pour tous').kind, 'braderie de livres');
assert.equal(parseItem("Dans le cadre des fêtes de fin d'année, ventes de sapins, rue du Théâtre (15e), Papillon Fleuriste"), null);

// 目次（章の名前だけが並ぶ）のあとに本文が来ても読める
const { events } = parseLines(['Novembre 2026', 'Décembre 2026', 'Les marchés les plus célèbres de Paris', 'Novembre 2026', 'Samedi 14 novembre', 'Brocante, rue Monge (5e), A', 'Brocante, rue Monge (5e), A',
  'Décembre 2026', 'Samedi 5 décembre', 'Vide-greniers, rue X (12e), B', 'Les marchés les plus célèbres de Paris', 'Samedi 6 décembre', 'Brocante, rue Y (1er), C']);
assert.equal(events.length, 2);
assert.equal(events[1].start, '2026-12-05');

// 日付
assert.equal(parisToday(new Date('2026-11-14T23:30:00Z')), '2026-11-15'); // パリは UTC+1
assert.equal(parisToday(new Date('2026-07-14T21:30:00Z')), '2026-07-14'); // 夏は UTC+2
assert.equal(addDays('2026-12-31', 1), '2027-01-01');
assert.equal(weekday('2026-11-14'), 6);

const H = (o, c) => ({ open: o, close: c });
const markets = [
  { id: 'a', hashigo: '南', hours: [H('07:30', '14:00'), null, null, null, null, null, H('07:00', '14:00')] },
  { id: 'b', hashigo: '南', hours: [H('09:00', '18:00'), null, null, null, null, null, H('09:00', '18:00')] },
  { id: 'c', hashigo: '北', hours: [H('10:00', '18:00'), H('11:00', '17:00'), null, null, null, H('08:00', '12:00'), H('10:00', '18:00')] },
];
assert.deepEqual(marketsOn(markets, '2026-11-14').map((x) => x.market.id), ['a', 'b', 'c']); // 土
assert.deepEqual(marketsOn(markets, '2026-11-16').map((x) => x.market.id), ['c']);           // 月
assert.deepEqual(marketsOn(markets, '2026-11-17'), []);                                      // 火
const evs = [{ start: '2026-11-13', end: '2026-11-15', arr: [16] }, { start: '2026-11-14', end: '2026-11-14', arr: [14] }];
assert.equal(eventsOn(evs, '2026-11-14').length, 2);
assert.equal(eventsOn(evs, '2026-11-15').length, 1);
const hs = hashigoOn([{ key: '南', arrs: [14, 15] }, { key: '北', arrs: [18] }], markets, evs, '2026-11-14');
assert.deepEqual(hs.map((x) => [x.markets.length, x.events.length]), [[2, 1], [1, 0]]);

console.log('テストOK');

// 期間(2027-01-01〜02-28)
{
  const { PERIOD, clampToPeriod, periodDays, inPeriod } = await import('../public/schedule.js');
  assert.equal(PERIOD.start, '2027-01-01'); assert.equal(PERIOD.end, '2027-02-28');
  assert.equal(clampToPeriod('2026-11-15'), '2027-01-01');
  assert.equal(clampToPeriod('2027-02-10'), '2027-02-10');
  assert.equal(clampToPeriod('2027-04-01'), '2027-02-28');
  assert.equal(periodDays().length, 59);
  const ev = [{ start: '2026-12-20', end: '2026-12-21' }, { start: '2027-01-27', end: '2027-01-30' }, { start: '2027-03-29', end: '2027-03-29' }];
  assert.deepEqual(inPeriod(ev, '2026-11-15'), [ev[1]]);
  console.log('期間テストOK');
}

// 地方（リヨン・南仏・ボルドー）
{
  const fs = await import('node:fs');
  const j = JSON.parse(fs.readFileSync(new URL('../public/data/puces.json', import.meta.url), 'utf8'));
  assert.deepEqual(j.regions, ['パリ', 'リヨン', '南仏', 'ボルドー', 'トゥールーズ', 'アルザス', 'ミラノ']);
  for (const m of j.markets) {
    assert.ok(j.regions.includes(m.region), `${m.id} の region`);
    if (m.region !== 'パリ') assert.ok(m.zone, `${m.id} は地方なので町・地区の zone がある`);
    assert.ok(m.hours.some(Boolean), `${m.id} に開く曜日がある`);
  }
  const by = (r) => j.markets.filter((m) => m.region === r).length;
  assert.ok(by('パリ') === 8 && by('リヨン') >= 1 && by('南仏') >= 1 && by('ボルドー') >= 1);
  // 2027-01-03（日）はボルドーとリヨンの日曜の市が開く
  const { marketsOn } = await import('../public/schedule.js');
  const open = (r) => marketsOn(j.markets.filter((m) => m.region === r), '2027-01-03').map((x) => x.market.id);
  assert.deepEqual(open('ボルドー'), ['b001']);
  assert.deepEqual(open('リヨン').sort(), ['r001', 'r002']);
  // 2027-01-04（月）はニースのブロカントとイル・オ・ブロカント、マルセイユは休み
  assert.deepEqual(marketsOn(j.markets.filter((m) => m.region === '南仏'), '2027-01-04').map((x) => x.market.id).sort(), ['s003', 's004']);
  // 決まった日だけ開く市（dates）：トゥールーズのブロカント・デ・アレとアルル
  const ids = (r, d) => marketsOn(j.markets.filter((m) => m.region === r), d).map((x) => x.market.id).sort();
  assert.deepEqual(ids('トゥールーズ', '2027-01-02'), ['t001', 't002', 't003']); // 土：第1週の3日間 + サン＝トーバン + アルビ
  assert.deepEqual(ids('トゥールーズ', '2027-01-09'), ['t002', 't003']); // 土：第2週は t001 は休み
  assert.deepEqual(ids('トゥールーズ', '2027-02-07'), ['t001']);         // 日：第1週
  assert.ok(ids('南仏', '2027-01-06').includes('s008'));                  // アルル 第1水曜
  assert.ok(!ids('南仏', '2027-01-13').includes('s008'));                 // 第2水曜は休み
  assert.ok(ids('南仏', '2027-02-17').includes('s008'));                  // 第3水曜
  assert.deepEqual(ids('南仏', '2027-01-03').includes('s009'), true);     // アヴィニョン 日曜
  assert.ok(ids('南仏', '2027-01-01').includes('s011') && ids('南仏', '2027-01-02').includes('s010')); // ニーム金・ヴィルヌーヴ土
  assert.deepEqual(ids('アルザス', '2027-01-01'), ['x001']);         // 金
  assert.deepEqual(ids('アルザス', '2027-01-02'), ['x001', 'x002']); // 土：ブロカント市と古本市
  assert.deepEqual(ids('アルザス', '2027-01-03'), []);               // 日は休み
  assert.deepEqual(ids('アルザス', '2027-01-05'), ['x002']);         // 火：古本市
  assert.deepEqual(ids('アルザス', '2027-01-23'), ['x001', 'x002', 'x003']); // オベルネのサロン（土日）
  assert.deepEqual(ids('アルザス', '2027-02-14'), ['x004']);         // ミュルーズのサロン
  assert.deepEqual(ids('アルザス', '2027-01-17'), ['x005']);         // サン＝ルイ 第3日曜
  assert.ok(!ids('アルザス', '2027-01-24').includes('x005'));
  // マルセイユ：クール・ジュリアンは第2土曜（古本）と第3日曜（ブロカント）、カヌビエールは最終日曜
  assert.ok(ids('南仏', '2027-01-09').includes('s014') && !ids('南仏', '2027-01-16').includes('s014'));
  assert.ok(ids('南仏', '2027-02-21').includes('s015') && ids('南仏', '2027-02-28').includes('s018'));
  assert.ok(ids('南仏', '2027-01-16').includes('s017') && ids('南仏', '2027-01-16').includes('s019'));
  // ミラノ：最終日曜のナヴィリオ、第2日曜のディアツ広場の古本市、土曜のシニガーリア
  assert.deepEqual(ids('ミラノ', '2027-01-31'), ['m001']);
  assert.deepEqual(ids('ミラノ', '2027-02-14'), ['m004', 'm007', 'm008']);
  assert.deepEqual(ids('ミラノ', '2027-01-23'), ['m003']);
  assert.deepEqual(ids('ミラノ', '2027-01-21'), ['m005']); // 第3木曜
  assert.deepEqual(ids('ミラノ', '2027-01-28'), []);       // 第4木曜は休み
  { // コモの試合：上の日付に小さな点、ミラノの「日を選ぶ」に1行
    const { dayStrip, viewDay } = await import('../public/views.js');
    assert.equal(j.matches.length, 7);
    const strip = dayStrip({ ...j, markets: [], events: [] }, '2026-12-18', '2027-01-24', 'すべて', {}, 'day', '');
    assert.equal((strip.match(/day__fc/g) || []).length, 7);
    const mi = { ...j, region: 'ミラノ', markets: j.markets.filter((m) => m.region === 'ミラノ'), events: [], groups: [] };
    assert.ok(viewDay(mi, { date: '2027-01-24', zone: 'すべて' }).includes('コモ vs ナポリ 15:00'));
    assert.ok(viewDay(mi, { date: '2027-02-28', zone: 'すべて' }).includes('ACミラン 時間未定'));
    assert.ok(!viewDay({ ...mi, region: 'パリ' }, { date: '2027-01-24', zone: 'すべて' }).includes('コモ'));
    // 期間の帯：はじめと終わりに印
    const st = dayStrip({ ...j, markets: [], events: [] }, '2026-12-18', '2027-01-05', 'すべて', { from: '2027-01-04', to: '2027-01-08' }, 'hashigo', '');
    assert.ok(st.includes('data-stay-start') && st.includes('data-stay-end') && (st.match(/data-stay /g) || []).length === 5);
  }
  assert.ok(ids('リヨン', '2027-01-30').includes('l001') && ids('リヨン', '2027-02-27').includes('l001')); // 最終土曜
  assert.ok(!ids('リヨン', '2027-01-23').includes('l001'));
  { // 地方にも「はしご」：その日に開く市を1つにまとめ、ルートは車
    const { viewHashigo, viewDay, setZones: sz } = await import('../public/views.js');
    const fs = await import('node:fs/promises');
    const d = JSON.parse(await fs.readFile(new URL('../public/data/puces.json', import.meta.url), 'utf8')); sz(d.zones);
    const sud = { ...d, markets: d.markets.filter((m) => m.region === '南仏'), events: [], groups: [] };
    // はしごのルートは「日を選ぶ」に出す
    const one = viewDay({ ...sud, region: '南仏' }, { date: '2027-01-03', zone: 'すべて' });
    assert.ok(one.includes('hashigo-mini') && one.includes('travelmode=driving') && one.includes('車'));
    const rng = viewHashigo(sud, { date: '2027-01-03', zone: 'すべて', stay: { from: '2027-01-01', to: '2027-01-03' }, region: '南仏' });
    assert.ok(rng.includes('stayday__title'));
  }
  console.log('地方テストOK');
}

{
  const { franceMap } = await import('../public/views.js');
  const { FR_CITIES, FR_SUD, FR_OUTLINE } = await import('../public/france-map.js');
  const regions = ['パリ', 'リヨン', '南仏', 'ボルドー', 'トゥールーズ', 'アルザス', 'ミラノ'];
  const html = franceMap({ markets: [{ region: 'リヨン' }] }, 'リヨン');
  for (const r of regions) assert.ok(html.includes(`data-region="${r}"`), `${r} のマーカー`);
  assert.ok(html.includes('aria-pressed="true"') && html.includes('data-frclose'));
  assert.deepEqual(Object.keys(FR_CITIES).sort(), ['パリ', 'リヨン', 'ボルドー', 'トゥールーズ', 'アルザス', 'ミラノ'].sort());
  assert.ok(FR_SUD.length >= 8 && FR_OUTLINE.startsWith('M'));
  assert.ok(FR_CITIES['パリ'].y < FR_CITIES['リヨン'].y && FR_CITIES['リヨン'].y < FR_CITIES['トゥールーズ'].y); // 北から南
  assert.ok(FR_CITIES['ボルドー'].x < FR_CITIES['パリ'].x && FR_CITIES['パリ'].x < FR_CITIES['リヨン'].x);       // 西から東
  console.log('フランス地図テストOK');
}

{
  const { viewHashigo, zoneMap, marketCard, setZones } = await import('../public/views.js');
  const data = JSON.parse(await (await import('node:fs/promises')).readFile(new URL('../public/data/puces.json', import.meta.url), 'utf8'));
  setZones(data.zones);
  const paris = { ...data, markets: data.markets.filter((m) => m.region === 'パリ') };
  // 滞在期間: 日曜(2027-01-03)と月曜をふくむ期間で、はしごが日ごとに出る
  const r = viewHashigo(paris, { date: '2027-01-03', zone: 'すべて', stay: { from: '2027-01-01', to: '2027-01-10' } });
  assert.ok(r.includes('stayday__title') && r.includes('10日間'.replace('10', '10')));
  const one = viewHashigo(paris, { date: '2027-01-03', zone: 'すべて', stay: { from: '', to: '' } });
  assert.ok(!one.includes('stayday'));
  // 地図: 見出しとピン
  const map = zoneMap(paris, 'すべて', true, '2027-01-03');
  assert.ok(map.includes('パリのエリア') && map.includes('class="map__pin"'));
  // カードの帯の色はエリアの番号
  assert.ok(marketCard(paris.markets.find((m) => m.zone === '左岸'), null).includes(`data-z="${data.zones.indexOf('左岸')}"`));
  console.log('滞在・ピンテストOK');
}

{
  // 版番号: 参照にハッシュが付き、もう一度走らせても変わらない
  const fs = await import('node:fs/promises');
  const { stamp, version } = await import('./stamp.mjs');
  const a = await stamp();
  const b = await stamp();
  assert.match(a.version, /^[0-9a-f]{8}$/);
  assert.equal(b.version, a.version);
  assert.deepEqual(b.changed, []);
  const idx = await fs.readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.ok(idx.includes(`href="style.css?v=${a.version}"`) && idx.includes(`src="app.js?v=${a.version}"`));
  assert.ok(idx.includes('fonts.googleapis.com/css2?family=') && !/fonts\.googleapis\.com[^"]*\?v=/.test(idx)); // 外部のURLは触らない
  const views = await fs.readFile(new URL('../public/views.js', import.meta.url), 'utf8');
  assert.ok(views.includes(`from './schedule.js?v=${a.version}'`) && views.includes(`from './france-map.js?v=${a.version}'`));
  assert.equal(await version(), a.version);
  console.log('版番号テストOK');
}

{
  // 1段目はパリとパリのエリア、2段目はパリ以外の地方。Googleマップのルート
  const { parisRow, regionChips, routeUrl } = await import('../public/views.js');
  const fs = await import('node:fs/promises');
  const data = JSON.parse(await fs.readFile(new URL('../public/data/puces.json', import.meta.url), 'utf8'));
  const row1 = parisRow(data, ['パリ']);
  assert.ok(row1.includes('data-region="パリ"') && !row1.includes('data-zone') && !row1.includes('data-areamap') && !row1.includes('data-region="リヨン"'));
  assert.equal((parisRow(data, ['パリ', 'リヨン']) + regionChips(data, ['パリ', 'リヨン'])).match(/aria-pressed="true"/g).length, 2, '地方は複数えらべる');
  const row2 = regionChips(data, ['パリ']);
  assert.ok(row2.includes('data-region="リヨン"') && row2.includes('data-region="トゥールーズ"') && !row2.includes('data-region="パリ"'));
  const m = (id) => ({ market: data.markets.find((x) => x.id === id) });
  const u = routeUrl([m('p002'), m('p001')], []);
  assert.ok(u.startsWith('https://www.google.com/maps/dir/?api=1&origin=') && u.includes('&destination=') && u.endsWith('&travelmode=walking') && !u.includes('waypoints'));
  const u3 = routeUrl([m('p003'), m('p004')], [{ place: 'rue de Vaugirard', arr: [15] }]);
  assert.ok(u3.includes('&waypoints=') && decodeURIComponent(u3).includes('rue de Vaugirard, Paris 15e'));
  assert.equal(routeUrl([m('p001')], []), '');
  console.log('1段目・ルートテストOK');
}

// 複数エリア・行く予定・マイマップCSV
{
  const fs = await import('node:fs');
  const V = await import('../public/views.js');
  const j = JSON.parse(fs.readFileSync(new URL('../public/data/puces.json', import.meta.url), 'utf8'));
  assert.ok(j.regionZones['南仏'].length >= 5, '南仏に町が複数ある');
  V.setZoneRegions(Object.fromEntries(Object.entries(j.regionZones).flatMap(([r, zs]) => zs.map((z) => [z, r]))));
  const html = V.regionAreas({ ...j, markets: j.markets.filter((m) => m.region === '南仏') }, '南仏', ['マルセイユ', 'ニース'], true);
  assert.ok(html.includes('data-zone="マルセイユ"') && (html.match(/aria-pressed="true"/g) || []).length === 2, '地方のエリアは複数えらべる');
  // お気に入りをGoogleマップで見る
  V.setSaved({ fav: { [j.markets[0].id]: { label: 'x' }, [j.markets.find((m) => m.region === '南仏').id]: { label: 'y' } }, memo: {}, note: '' });
  const fp = V.favPanel(j);
  assert.ok(fp.includes('google.com/maps/search') && fp.includes('data-fav-csv'), 'お気に入りの地図リンクとCSV');
  assert.ok(V.favCsv(j).includes(j.markets[0].name), 'お気に入りCSV');
  V.setSaved({ fav: {}, memo: {}, note: '' });
  assert.ok(V.favPanel(j).includes('行くコース'));
  const day = '2027-01-09';
  const sat = j.markets.find((m) => m.region === 'パリ' && m.hours[6]);
  V.setPlan({ [day]: [{ k: sat.id }, { k: 'c:x1', n: 'テスト書店', a: '37 Rue de la Bûcherie, 75005 Paris', r: 'パリ' }] });
  const stops = V.planStops(j, day);
  assert.equal(stops.length, 2); assert.equal(stops[1].name, 'テスト書店');
  const urls = V.planRoutes(stops, 'walking');
  assert.equal(urls.length, 1); assert.ok(urls[0].includes('travelmode=walking') && urls[0].includes('origin='));
  assert.equal(V.planRoutes(Array.from({ length: 12 }, (_, i) => ({ addr: 'a' + i })), 'driving').length, 2, '10か所ずつに分ける');
  const csv = V.planCsv(j);
  assert.ok(csv.startsWith('\ufeff"日付","順番","名前","住所"') && csv.includes('テスト書店'), 'CSVにBOMと見出し');
  assert.ok(V.planText(j).includes('google.com/maps'), '予定テキストに地図リンク');
  V.setPlan({});
  console.log('複数エリア・行く予定テストOK');
}

// 複数の地方をえらんだら、はしごは地方ごとに出る
{
  const fs = await import('node:fs');
  const V = await import('../public/views.js');
  const j = JSON.parse(fs.readFileSync(new URL('../public/data/puces.json', import.meta.url), 'utf8'));
  V.setZoneRegions({});
  const sel = ['パリ', '南仏'];
  const data = { ...j, sel, region: sel.join('・'), markets: j.markets.filter((m) => sel.includes(m.region)) };
  const html = V.hashigoCourses(data, '2027-01-09', [], 'この日のはしご');
  assert.ok(html.includes('南仏で、この日に開く市'), '南仏のはしごが出る');
  assert.ok(html.length > 0);
  console.log('地方ごとのはしごテストOK');
}

// Googleマップの共有コピーを読み取る
{
  const V = await import('../public/views.js');
  const a = V.parseMapsShare("L'Ancienne Librairie\n3 Rue Pierre l'Ermite, 75018 Paris, France\nhttps://maps.app.goo.gl/abc123");
  assert.equal(a.name, "L'Ancienne Librairie"); assert.ok(a.addr.includes('75018')); assert.equal(a.url, 'https://maps.app.goo.gl/abc123'); assert.equal(a.region, 'パリ');
  const b = V.parseMapsShare('https://www.google.com/maps/place/Milano+Manifesti/@45.4857,9.1888,17z/data=x');
  assert.equal(b.name, 'Milano Manifesti'); assert.equal(b.addr, '45.4857,9.1888');
  const c = V.parseMapsShare('Libreria Bocca, Milano\nhttps://maps.app.goo.gl/zzz');
  assert.equal(c.region, 'ミラノ');
  assert.equal(V.parseMapsShare('https://maps.app.goo.gl/only').name, '');
  console.log('マップ共有の読み取りテストOK');
}

// 予定の共有リンク
{
  const V = await import('../public/views.js');
  const plan = { '2027-01-09': [{ k: 'p001' }, { k: 'c:u1', n: 'ブキニスト 書店', a: '1 Quai, 75005 Paris', r: 'パリ', u: 'https://maps.app.goo.gl/abc' }], '未定': [{ k: 'c:u2', n: 'お店', u: 'https://evil.example/x' }] };
  const code = V.encodeShare(plan, { from: '2027-01-08', to: '2027-01-10' });
  assert.ok(/^[\w-]+$/.test(code), 'URLに使える文字だけ');
  const back = V.decodeShare(code);
  assert.deepEqual(back.s, { from: '2027-01-08', to: '2027-01-10' });
  assert.equal(back.p['2027-01-09'].length, 2);
  assert.equal(back.p['2027-01-09'][1].n, 'ブキニスト 書店');
  assert.equal(back.p['2027-01-09'][1].u, 'https://maps.app.goo.gl/abc');
  assert.equal(back.p['未定'][0].u, undefined, '地図以外のリンクは捨てる');
  assert.equal(V.decodeShare('!!!'), null); assert.equal(V.decodeShare(''), null);
  assert.equal(V.decodeShare(Buffer.from(JSON.stringify({ v: 2, p: {} })).toString('base64url')), null);
  console.log('共有リンクテストOK');
}
