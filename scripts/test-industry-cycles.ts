/**
 * Roadmap 2.5 Industry Cycles verification: living genre demand from
 * Week 1, phased macro shocks (streaming war / strike / recession /
 * AI actors), real effects on casting/salary/box office/offers/streaming,
 * player hits heating genres, determinism/idempotency, migration.
 * Run: npx tsx scripts/test-industry-cycles.ts
 */
(globalThis as any).localStorage = {
  _d: new Map<string, string>(),
  getItem(k: string) { return this._d.get(k) ?? null; },
  setItem(k: string, v: string) { this._d.set(k, v); },
  removeItem(k: string) { this._d.delete(k); },
};

import {
  IndustrySnapshot, IndustryState, emptyIndustryState, ensureIndustryState,
  processIndustryWeek, canonicalGenre, genreDemandIndex, castingIndustryDelta,
  salaryIndustryMultiplier, boxOfficeIndustryMultiplier, offerVolumeMultiplier,
  streamingIndustryMultiplier, hottestGenre, coldestGenre,
  loadIndustryState, saveIndustryState, INDUSTRY_GENRES,
} from '../src/services/industryCycles';
import { evaluateSubmission } from '../src/services/castingRealisticService';
import { advanceRunWeek, createRun } from '../src/services/boxOfficeRunService';

let pass = 0; let fail = 0;
const check = (name: string, cond: boolean, detail = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name} ${detail}`); }
};

const snap = (over: Partial<IndustrySnapshot> = {}): IndustrySnapshot => ({
  week: 1, year: 2026, playerName: 'New Kid', playerFameXp: 0,
  inCinemasGenres: [], released: [], bookedGenres: [], ...over,
});
const withShock = (kind: any, phase: any = 'active', intensity = 3): IndustryState => {
  const s = emptyIndustryState();
  s.shocks = [{ kind, phase, intensity, weeksLeft: 4, startedAbsWeek: 1 }];
  return s;
};

// --- Week-1 living town ---
{
  const s = emptyIndustryState();
  check('all 8 genres have demand', INDUSTRY_GENRES.every((g) => s.genreDemand[g] >= 40 && s.genreDemand[g] <= 160));
  check('town is alive Week 1 (hot + cold genres exist)', hottestGenre(s).demand > 100 && coldestGenre(s).demand < 100);
  const r = processIndustryWeek(s, snap());
  check('week tick processes', r.state.lastProcessedKey === '2026-1');
  check('no film in cinemas = no buzz invented', r.boxOfficeBuzzDelta === 0);
  const again = processIndustryWeek(r.state, snap());
  check('idempotent same week', again.events.length === 0 && again.state.totalShifts === r.state.totalShifts);
}

// --- Canonical genre mapping ---
check('Sci-Fi Thriller maps Sci-Fi', canonicalGenre('Sci-Fi Thriller') === 'Sci-Fi');
check('Crime Drama maps Thriller', canonicalGenre('Crime Drama') === 'Thriller');
check('Romantic Comedy maps Romance', canonicalGenre('Romantic Comedy') === 'Romance');
check('unknown maps Drama', canonicalGenre('') === 'Drama');

// --- Demand drift bounded + deterministic ---
{
  let a = emptyIndustryState(); let b = emptyIndustryState();
  for (let w = 1; w <= 104; w++) {
    const wk = ((w - 1) % 52) + 1; const yr = 2026 + Math.floor((w - 1) / 52);
    a = processIndustryWeek(a, snap({ week: wk, year: yr })).state;
    b = processIndustryWeek(b, snap({ week: wk, year: yr })).state;
  }
  check('demand stays bounded 40-160 over 2 years', INDUSTRY_GENRES.every((g) => a.genreDemand[g] >= 40 && a.genreDemand[g] <= 160));
  check('deterministic over 2 years', JSON.stringify(a.genreDemand) === JSON.stringify(b.genreDemand));
  check('shocks occurred over 2 years', a.totalShifts > 0, `shifts=${a.totalShifts}`);
  check('never more than 2 shocks at once', a.shocks.length <= 2);
  check('strike+recession never stack', !(a.shocks.some((s) => s.kind === 'strike') && a.shocks.some((s) => s.kind === 'recession')));
}

// --- Player hits heat / flops cool their genre ---
{
  const base = emptyIndustryState();
  const hit = processIndustryWeek(base, snap({ released: [{ genre: 'Horror', gross: 90000000, budget: 10000000 }] })).state;
  const flop = processIndustryWeek(base, snap({ released: [{ genre: 'Horror', gross: 2000000, budget: 10000000 }] })).state;
  check('player hit heats genre vs flop', hit.genreDemand.Horror > flop.genreDemand.Horror,
    `${hit.genreDemand.Horror} vs ${flop.genreDemand.Horror}`);
}

// --- Effects: casting / salary / box office / offers / streaming ---
{
  const hot = emptyIndustryState(); hot.genreDemand.Horror = 150;
  const cold = emptyIndustryState(); cold.genreDemand.Horror = 50;
  check('hot genre casting delta positive', castingIndustryDelta(hot, 'Horror', 0) > 0);
  check('cold genre casting delta negative', castingIndustryDelta(cold, 'Horror', 0) < 0);
  check('hot genre salary up', salaryIndustryMultiplier(hot, 'Horror') > 1);
  check('cold genre salary down', salaryIndustryMultiplier(cold, 'Horror') < 1);
  check('hot genre box office up', boxOfficeIndustryMultiplier(hot, ['Horror']) > 1);
  check('cold genre box office down', boxOfficeIndustryMultiplier(cold, ['Horror']) < 1);

  const strike = withShock('strike');
  check('strike crushes offer volume', offerVolumeMultiplier(strike) < 0.4, `${offerVolumeMultiplier(strike)}`);
  check('strike hurts casting', castingIndustryDelta(strike, 'Drama', 0) < castingIndustryDelta(emptyIndustryState(), 'Drama', 0));
  const war = withShock('streamingWar');
  check('streaming war lifts streaming payouts', streamingIndustryMultiplier(war) > 1.2);
  check('streaming war lifts offer volume', offerVolumeMultiplier(war) > 1);
  check('streaming war dents theatrical', boxOfficeIndustryMultiplier(war, ['Drama']) < boxOfficeIndustryMultiplier(emptyIndustryState(), ['Drama']));
  const rec = withShock('recession');
  check('recession dents box office + salary', boxOfficeIndustryMultiplier(rec, ['Drama']) < 1 && salaryIndustryMultiplier(rec, 'Drama') < 1);
  const ai = withShock('aiActors');
  check('AI panic squeezes unknowns', castingIndustryDelta(ai, 'Drama', 0) < castingIndustryDelta(emptyIndustryState(), 'Drama', 0));
  check('AI panic rewards proven names', castingIndustryDelta(ai, 'Drama', 5000) > castingIndustryDelta(emptyIndustryState(), 'Drama', 5000));
  const rumbling = withShock('strike', 'rumbling');
  check('rumbling bites far less than active', offerVolumeMultiplier(rumbling) > offerVolumeMultiplier(strike));
}

// --- Shock lifecycle: rumbling -> active -> cooling -> cooldown ---
{
  let s = withShock('streamingWar', 'rumbling', 2);
  s.shocks[0].weeksLeft = 1;
  let r = processIndustryWeek(s, snap({ week: 2 }));
  check('rumbling escalates to active with headline+inbox', r.state.shocks[0]?.phase === 'active' && r.headlines.length > 0 && r.inbox.length > 0);
  s = r.state; s.shocks[0].weeksLeft = 1;
  r = processIndustryWeek(s, snap({ week: 3 }));
  check('active cools', r.state.shocks[0]?.phase === 'cooling');
  s = r.state; s.shocks[0].weeksLeft = 1;
  r = processIndustryWeek(s, snap({ week: 4 }));
  check('cooling ends + cooldown + memory', r.state.shocks.length === 0 && (r.state.shockCooldownUntil.streamingWar || 0) > 0 && r.state.memory.length > 0);
}

// --- Casting pipeline consumes the delta ---
{
  const player = { name: 'New Kid', acting: 60, fameXp: 100, talents: { Horror: 60 }, pastRoles: [] };
  const proj = { id: 'p1', title: 'Test', genre: 'Horror', budget: 5000000, roleType: 'Lead', shootStartWeek: 1, shootWeeks: 4 };
  const plain = evaluateSubmission(player as any, proj as any, [], null, 7);
  const boosted = evaluateSubmission(player as any, { ...proj, industryDelta: 8, industryNote: 'Industry cycle: Horror demand 150/160 bends this casting +8.' } as any, [], null, 7);
  check('casting score rises with industry delta', boosted.playerScore > plain.playerScore, `${boosted.playerScore} vs ${plain.playerScore}`);
  check('casting reason cites industry', boosted.reasons.some((x) => x.includes('Industry cycle')));
}

// --- Box-office run consumes demand multiplier ---
{
  const mk = () => createRun({
    id: 'm1', title: 'Test Film', budget: 20000000, paSpend: 10000000,
    genre: 'horror', studioPower: 50, awareness: 45, firstChoice: 35,
    cinemaScore: 80, criticRating: 75, audienceRating: 80, fanRush: 0.3,
    releaseWeek: 1, releaseYear: 2026,
  } as any, 42);
  const hotRun = advanceRunWeek(mk(), { demandMultiplier: 1.24 });
  const coldRun = advanceRunWeek(mk(), { demandMultiplier: 0.76 });
  const hotGross = hotRun.weeklyLog[hotRun.weeklyLog.length - 1]?.worldwide || 0;
  const coldGross = coldRun.weeklyLog[coldRun.weeklyLog.length - 1]?.worldwide || 0;
  check('hot demand gross > cold demand gross', hotGross > coldGross, `${hotGross} vs ${coldGross}`);
}

// --- Migration / persistence ---
{
  const migrated = ensureIndustryState({ genreDemand: { Horror: 999 }, shocks: [{ kind: 'bogus' }, { kind: 'strike', phase: 'active', intensity: 9, weeksLeft: 3 }] });
  check('migration clamps demand', migrated.genreDemand.Horror === 160);
  check('migration drops bogus shock, clamps intensity', migrated.shocks.length === 1 && migrated.shocks[0].intensity === 3);
  check('migration fills missing genres', INDUSTRY_GENRES.every((g) => typeof migrated.genreDemand[g] === 'number'));
  saveIndustryState(migrated);
  check('persistence round-trip', loadIndustryState().genreDemand.Horror === 160);
  check('genreDemandIndex canonicalizes', genreDemandIndex(migrated, 'Horror / Mystery') === 160);
}

console.log(`\nIndustry Cycles: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
