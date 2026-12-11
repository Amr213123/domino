/* حسابات التقييم لوحدها: تغيير الموسم، والرياضيات بتاعة elo.
   شغّله بـ node tests/rating.mjs — مش محتاج سيرفر ولا مكتبات. */

import { seasonKey, ratingState, ratingDelta, ratingInfo } from '../worker.js';

const info = ratingInfo();
const RATING_BASE = info.base, RATING_K = info.k, GAME_IDS = info.games;

let pass = 0, fail = 0;
function ok(name, cond, extra) {
  if (cond) { pass++; console.log('  ok   ' + name); }
  else { fail++; console.log('  FAIL ' + name + (extra ? ' :: ' + extra : '')); }
}

console.log('الموسم');
const season = seasonKey();
ok('شكل الموسم سنة-شهر', /^\d{4}-\d{2}$/.test(season), season);
ok('أربع ألعاب', GAME_IDS.join(',') === 'domino,tawla,skru,konkan', GAME_IDS.join(','));

console.log('البداية');
const fresh = ratingState({});
ok('حساب جديد بيبدأ من ' + RATING_BASE,
  GAME_IDS.every((g) => fresh.games[g] === RATING_BASE), JSON.stringify(fresh.games));
ok('مفيش موسم فات في أول مرة', fresh.last === null, JSON.stringify(fresh.last));
ok('الحساب الفاضي بيتحسب الموسم الحالي', fresh.season === season, fresh.season);

console.log('نفس الموسم');
const same = ratingState({ rating: { season: season, games: { domino: 1120, tawla: 995, skru: 1000, konkan: 1005 }, at: Date.now() } });
ok('أرقام الموسم الحالي بتفضل', same.games.domino === 1120 && same.games.tawla === 995, JSON.stringify(same.games));
ok('ومفيش موسم فات', same.last === null);

console.log('موسم جديد');
const rolled = ratingState({ rating: { season: '2025-01', games: { domino: 1180, tawla: 1010, skru: 990, konkan: 1000 }, at: 1737000000000 } });
ok('الأرقام بترجع للأساس', GAME_IDS.every((g) => rolled.games[g] === RATING_BASE), JSON.stringify(rolled.games));
ok('الموسم اللي فات بيتحفظ', !!rolled.last && rolled.last.season === '2025-01', JSON.stringify(rolled.last));
ok('وأرقامه زي ما هي', rolled.last.games.domino === 1180 && rolled.last.games.skru === 990, JSON.stringify(rolled.last.games));
ok('الموسم الجديد هو الحالي', rolled.season === season, rolled.season);
ok('التحديث بتاع الشهر الجديد مش موجود', rolled.at === 0, String(rolled.at));

console.log('اللعبة اللي اتلعبت');
const playedNow = ratingState({ rating: { season: season, games: { domino: 1030 }, played: { domino: 1737000000000 } } });
ok('اللعبة اللي اتلعبت الشهر ده بتفضل معلومة', !!playedNow.played.domino, JSON.stringify(playedNow.played));
const playedOld = ratingState({ rating: { season: '2025-01', games: { domino: 1030 }, played: { domino: 1737000000000 } } });
ok('ومع موسم جديد بتبدأ فاضية', Object.keys(playedOld.played).length === 0, JSON.stringify(playedOld.played));

console.log('موسمين ورا بعض');
const twice = ratingState({ rating: { season: '2024-11', games: { domino: 900 }, last: { season: '2024-10', games: { domino: 1100 } } } });
ok('بيسيب الموسم الأقرب بس', twice.last.season === '2024-11', JSON.stringify(twice.last));

console.log('الرياضيات');
const win = ratingDelta(1000, 1000, true);
const loss = ratingDelta(1000, 1000, false);
ok('الفوز على نفس المستوى موجب', win > 0, String(win));
ok('الخسارة على نفس المستوى سالبة', loss < 0, String(loss));
ok('الفوز والخسارة متوازنين', win + loss === 0, win + ' / ' + loss);
ok('الفوز على أقوى بيدّي أكتر', ratingDelta(1000, 1200, true) > win, ratingDelta(1000, 1200, true) + ' vs ' + win);
ok('الخسارة من أضعف بتكلف أكتر', ratingDelta(1000, 800, false) < loss, ratingDelta(1000, 800, false) + ' vs ' + loss);
ok('أقصى مكسب ما بيعديش K', Math.abs(ratingDelta(1000, 3000, true)) <= RATING_K, String(ratingDelta(1000, 3000, true)));
ok('مفيش مكسب أكبر من الفوز على الأقوى', ratingDelta(1000, 3000, true) >= ratingDelta(1000, 1200, true), String(ratingDelta(1000, 3000, true)));

console.log('\n' + pass + ' ok, ' + fail + ' failed');
process.exit(fail ? 1 : 0);
