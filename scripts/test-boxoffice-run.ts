import {
  createRun, advanceRunWeek, simulateRun, rankChart, streamingDecision,
  runConsequences, residualsTail, type RunFilmInput, type RunState,
} from '../src/services/boxOfficeRunService';

let pass = 0, fail = 0;
const t = (name: string, cond: boolean) => { cond ? pass++ : fail++; console.log(cond ? 'PASS' : 'FAIL', name); };
const approx = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;
const clone = (s: RunState): RunState => JSON.parse(JSON.stringify(s));

const tentpoleHit: RunFilmInput = {
  id: 'hit', title: 'Galaxy Siege', budget: 180_000_000, paSpend: 90_000_000,
  genre: 'action', studioPower: 90, awareness: 92, firstChoice: 75,
  cinemaScore: 88, criticRating: 82, audienceRating: 88, fanRush: 0.6,
  franchise: true, releaseWeek: 26, releaseYear: 2027, backendPercent: 5,
};
const tentpoleFlop: RunFilmInput = {
  id: 'flop', title: 'Iron Harvest', budget: 200_000_000, paSpend: 100_000_000,
  genre: 'action', studioPower: 85, awareness: 65, firstChoice: 25,
  cinemaScore: 38, criticRating: 30, audienceRating: 35, fanRush: 0.85,
  releaseWeek: 30, releaseYear: 2027, backendPercent: 5,
};
const sleeper: RunFilmInput = {
  id: 'sleeper', title: 'The Quiet Hours', budget: 3_000_000, paSpend: 2_000_000,
  genre: 'drama', studioPower: 30, awareness: 18, firstChoice: 12,
  cinemaScore: 93, criticRating: 92, audienceRating: 91, fanRush: 0.08,
  releaseWeek: 40, releaseYear: 2027, platformRelease: true,
};
const wideSleeper: RunFilmInput = {
  id: 'wide-sleeper', title: 'Summer Letters', budget: 20_000_000, paSpend: 10_000_000,
  genre: 'drama', studioPower: 50, awareness: 45, firstChoice: 35,
  cinemaScore: 92, criticRating: 90, audienceRating: 90, fanRush: 0.1,
  releaseWeek: 32, releaseYear: 2027,
};

// --- createRun: screens, tracking, no preseeded gross
const created = createRun(tentpoleHit, 42);
t('wide screens 3500-4500', created.screens >= 3500 && created.screens <= 4500);
t('cumulative starts at 0 (never preseeded)',
  created.cumulativeDomestic === 0 && created.cumulativeInternational === 0 && created.cumulativeWorldwide === 0);
t('tracking brackets estimate', created.opening.trackingLow < created.opening.estimate
  && created.opening.estimate < created.opening.trackingHigh);
t('presales/previews are part of opening, not extra gross',
  created.opening.presales > 0 && created.opening.previews > 0
  && created.opening.previews < created.opening.estimate && created.opening.actuals === 0);
t('breakeven = budget + PA', created.breakeven === 270_000_000);
const plat = createRun(sleeper, 7);
t('platform starts 4-50 screens', plat.screens >= 4 && plat.screens <= 50);
t('state is JSON-serializable', JSON.stringify(clone(created)) === JSON.stringify(created));

// --- week 1: domestic = screens x PTA, admissions ~ gross/12
const w1 = createRun(tentpoleHit, 42);
advanceRunWeek(w1);
const log1 = w1.weeklyLog[0];
t('week1 domestic approx screens*pta', approx(log1.domestic, log1.screens * log1.pta, log1.screens));
t('opening actuals = week1 domestic', w1.opening.actuals === log1.domestic);
t('admissions approx worldwide/12', approx(log1.admissions, log1.worldwide / 12, 1));
t('deterministic: same seed same opening', (() => {
  const a = simulateRun(tentpoleHit, 99), b = simulateRun(tentpoleHit, 99);
  return JSON.stringify(a.weeklyLog) === JSON.stringify(b.weeklyLog);
})());

// --- cumulative is exactly the sum of the weekly log
for (const [name, input, seed] of [['hit', tentpoleHit, 1], ['flop', tentpoleFlop, 2], ['sleeper', sleeper, 3]] as const) {
  const s = simulateRun(input, seed);
  t(`${name}: cumulativeDomestic = sum weekly`, s.cumulativeDomestic === s.weeklyLog.reduce((a, w) => a + w.domestic, 0));
  t(`${name}: cumulativeInternational = sum weekly`, s.cumulativeInternational === s.weeklyLog.reduce((a, w) => a + w.international, 0));
  t(`${name}: cumulativeWorldwide = dom + intl`, s.cumulativeWorldwide === s.cumulativeDomestic + s.cumulativeInternational);
  t(`${name}: market cumulatives sum to intl`,
    s.markets.reduce((a, m) => a + m.cumulative, 0) === s.cumulativeInternational);
  t(`${name}: run within 20 weeks`, s.week <= 20 && s.weeklyLog.length === s.week);
}

// --- nobody platform expansion + sleeper legs
const sleepRun = simulateRun(sleeper, 7);
const maxScreens = Math.max(...sleepRun.weeklyLog.map(w => w.screens));
t(`nobody platform expands (${plat.screens} -> ${maxScreens})`, maxScreens > plat.screens * 5);
const flopRun = simulateRun(tentpoleFlop, 2);
t(`sleeper runs >=18 weeks or outlasts flop (${sleepRun.week} vs ${flopRun.week})`,
  sleepRun.week >= 18 || sleepRun.week > flopRun.week);
const multiplier = sleepRun.cumulativeDomestic / sleepRun.weeklyLog[0].domestic;
t(`sleeper domestic multiplier >4 (${multiplier.toFixed(1)}x)`, multiplier > 4);

// --- tentpole flop pulled early; hit plays long
t(`tentpole flop pulled <=6 (status=${flopRun.status} week=${flopRun.pulledWeek})`,
  flopRun.status === 'pulled' && (flopRun.pulledWeek ?? 99) <= 6);
const hitRun = simulateRun(tentpoleHit, 1);
t(`hit reaches 18-20 weeks (${hitRun.week})`, hitRun.week >= 18 && hitRun.week <= 20);
t('advancing a finished run is a no-op', (() => {
  const before = flopRun.week; advanceRunWeek(flopRun); return flopRun.week === before;
})());

// --- week-2 drop bands
t(`fan-rush low-score week2 drop 60-70% (${flopRun.weeklyLog[1].dropPct}%)`,
  flopRun.weeklyLog[1].dropPct >= 60 && flopRun.weeklyLog[1].dropPct <= 70);
const wideSleepRun = simulateRun(wideSleeper, 5);
t(`sleeper week2 drop 25-40% (${wideSleepRun.weeklyLog[1].dropPct}%)`,
  wideSleepRun.weeklyLog[1].dropPct >= 25 && wideSleepRun.weeklyLog[1].dropPct <= 40);
t('holds improve after week 2 for sleeper',
  wideSleepRun.weeklyLog[4].dropPct < wideSleepRun.weeklyLog[1].dropPct);

// --- holiday / award / competition move gross proportionally
const mk = () => { const s = createRun(wideSleeper, 11); advanceRunWeek(s); advanceRunWeek(s); return s; };
const plain = mk(); advanceRunWeek(plain);
const hol = mk(); advanceRunWeek(hol, { holiday: true });
const awd = mk(); advanceRunWeek(awd, { awardBump: true });
const comp = mk(); advanceRunWeek(comp, { competition: 1 });
t('holiday boosts gross', hol.weeklyLog[2].domestic > plain.weeklyLog[2].domestic);
t('award bump scales with gross (~+25%, not flat)',
  approx(awd.weeklyLog[2].domestic / plain.weeklyLog[2].domestic, 1.25, 0.02));
t('competition hurts gross', comp.weeklyLog[2].domestic < plain.weeklyLog[2].domestic);

// --- international stagger + China block
const intl = createRun(tentpoleHit, 3);
advanceRunWeek(intl);
const china1 = intl.markets.find(m => m.name === 'China')!;
t('China not open week 1 (staggered)', !china1.opened && china1.cumulative === 0);
t('some markets open week 1', intl.markets.some(m => m.opened));
advanceRunWeek(intl); advanceRunWeek(intl); advanceRunWeek(intl);
t('China opens by week 3-4 when approved', china1.opened && china1.cumulative > 0);
const blocked = simulateRun({ ...tentpoleHit, chinaApproved: false }, 3);
const blockedChina = blocked.markets.find(m => m.name === 'China')!;
t('China blocked: never opens, earns 0', !blockedChina.opened && blockedChina.cumulative === 0);
t('blocked China earns less intl than approved', blocked.cumulativeInternational < hitRun.cumulativeInternational);
const comedy = simulateRun({ ...wideSleeper, genre: 'comedy' }, 5);
t('comedy is domestic-heavy vs action intl-heavy',
  comedy.cumulativeInternational / comedy.cumulativeWorldwide
  < hitRun.cumulativeInternational / hitRun.cumulativeWorldwide);

// --- rentals + backend only after breakeven, with catchup
const be = createRun(tentpoleHit, 1);
advanceRunWeek(be);
t('backend 0 before breakeven', be.rentals < be.breakeven && be.backendAccrued === 0 && be.backendDue === 0);
t(`backend accrues after breakeven (${hitRun.backendAccrued})`,
  hitRun.rentals > hitRun.breakeven && hitRun.backendAccrued > 0);
t('backend = 5% of rentals above breakeven (catchup recomputed cumulatively)',
  approx(hitRun.backendAccrued, 0.05 * (hitRun.rentals - hitRun.breakeven), 1));
t('backendDue = accrued - paid', hitRun.backendDue === Math.max(0, hitRun.backendAccrued - hitRun.backendPaid));
t('flop backend stays 0', flopRun.backendAccrued === 0 && flopRun.rentals < flopRun.breakeven);
t('rentals approx 50% dom / 40% intl / 25% china', (() => {
  const china = hitRun.markets.find(m => m.name === 'China')!.cumulative;
  const expected = 0.5 * hitRun.cumulativeDomestic
    + 0.4 * (hitRun.cumulativeInternational - china) + 0.25 * china;
  return approx(hitRun.rentals, expected, 1);
})());

// --- chart: movement, no filler
const chart = rankChart([
  { id: 'a', title: 'Alpha', weeklyGross: 50_000_000, previousRank: 3 },
  { id: 'b', title: 'Beta', weeklyGross: 80_000_000, previousRank: 1 },
  { id: 'c', title: 'Gamma', weeklyGross: 10_000_000 },
  { id: 'd', title: 'Delta', weeklyGross: 30_000_000, previousRank: 2 },
]);
t('chart has exactly the given films (no filler)', chart.length === 4);
t('chart sorted by weekly gross', chart[0].id === 'b' && chart[3].id === 'c');
t('chart movement UP/DOWN/STABLE/NEW',
  chart.find(e => e.id === 'a')!.movement === 'UP'
  && chart.find(e => e.id === 'b')!.movement === 'STABLE'
  && chart.find(e => e.id === 'd')!.movement === 'DOWN'
  && chart.find(e => e.id === 'c')!.movement === 'NEW');
const stateChart = rankChart([hitRun, flopRun, sleepRun]);
t('chart accepts RunStates, still no filler', stateChart.length === 3 && stateChart[0].rank === 1);

// --- streaming: PVOD cannibalizes, no double/triple dip
const base3 = createRun(tentpoleHit, 21);
advanceRunWeek(base3); advanceRunWeek(base3); advanceRunWeek(base3);
const holdRun = clone(base3); const pvodRun = clone(base3);
const pvod = streamingDecision(pvodRun, 'pvod');
t('PVOD pays revenue and moves rights', pvod.ok && pvod.revenue > 0 && pvodRun.rights === 'pvod' && pvodRun.pvodRevenue === pvod.revenue);
streamingDecision(holdRun, 'hold');
advanceRunWeek(holdRun); advanceRunWeek(pvodRun);
t('PVOD cannibalizes theatrical vs hold',
  pvodRun.weeklyLog[3].domestic < holdRun.weeklyLog[3].domestic);
const sellAfterPvod = streamingDecision(pvodRun, 'sell');
t('no triple dip: cannot sell after PVOD', !sellAfterPvod.ok && sellAfterPvod.revenue === 0);
const sellRun = clone(base3);
const sell1 = streamingDecision(sellRun, 'sell');
const sell2 = streamingDecision(sellRun, 'sell');
t('streaming sell pays bid once', sell1.ok && sell1.revenue > 0 && sellRun.rights === 'streaming_sold');
t('cannot sell twice', !sell2.ok && sell2.revenue === 0 && sellRun.streamingBid === sell1.revenue);
t('hold changes nothing', (() => {
  const h = clone(base3); const r = streamingDecision(h, 'hold');
  return r.ok && r.revenue === 0 && h.rights === 'theatrical';
})());

// --- consequences
const flopCons = runConsequences(flopRun);
t(`flop/bomb verdict (${flopCons.verdict}, breakevenPct=${flopCons.breakevenPct})`,
  flopCons.verdict === 'flop' || flopCons.verdict === 'bomb');
t('flop cuts quote and trust', flopCons.quoteChangePct < 0 && flopCons.studioTrustDelta < 0);
t('flop causes offer drought', flopCons.offerDroughtWeeks > 0);
t('flop gets no sequel', !flopCons.sequelGreenlit);
const hitCons = runConsequences(hitRun);
t(`hit verdict + sequel greenlit (${hitCons.verdict}, breakevenPct=${hitCons.breakevenPct})`,
  (hitCons.verdict === 'hit' || hitCons.verdict === 'profitable') && hitCons.sequelGreenlit
  && hitCons.quoteChangePct > 0 && hitCons.offerDroughtWeeks === 0);

// --- residuals tail
t('residuals 0 before release', residualsTail(createRun(tentpoleHit, 1), 4) === 0);
const r1 = residualsTail(hitRun, 1), r10 = residualsTail(hitRun, 10), r52 = residualsTail(hitRun, 52);
t(`residuals >0 after end and decaying (${r1} > ${r10} > ${r52} > 0)`, r1 > r10 && r10 > r52 && r52 > 0);

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
