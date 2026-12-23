/**
 * Roadmap 2.7 Fall/Comeback verification: falls only from real
 * flop/scandal/divorce/debt once a career exists, choices move momentum,
 * only real proof (hit/award/viral interview/fan campaign/debt cleared)
 * seals redemption, ignored deadlines deepen, idempotent, migration.
 * Run: npx tsx scripts/test-fall-comeback.ts
 */
(globalThis as any).localStorage = {
  _d: new Map<string, string>(),
  getItem(k: string) { return this._d.get(k) ?? null; },
  setItem(k: string, v: string) { this._d.set(k, v); },
  removeItem(k: string) { this._d.delete(k); },
};

import {
  FallSnapshot, emptyFallState, ensureFallState, processFallWeek,
  resolveFallChoice, detectFallTriggers, detectProofEvents,
  hasCareerToLose, fallChoices, fallAbsWeek, loadFallState, saveFallState,
} from '../src/services/fallComeback';

let pass = 0; let fail = 0;
const check = (name: string, cond: boolean, detail = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name} ${detail}`); }
};

const snap = (over: Partial<FallSnapshot> = {}): FallSnapshot => ({
  week: 10, year: 2027, playerName: 'Test Star', fans: 500000, fameXp: 4000,
  money: 200000, debt: 0, publicReputation: 60, industryRespect: 60,
  moviesCompleted: 6, awardsWon: 1, socialFollowers: 900000,
  partner: null, divorce: null, activeScandals: [], released: [],
  bookedCount: 1, interview: null, fanClub: null, ...over,
});
const flopFilm = {
  title: 'Galaxy Heist 2', gross: 30000000, budget: 90000000, inCinemas: true,
  audienceRating: 41, criticRating: 28, awardsWon: 0,
  releaseAbsWeek: fallAbsWeek(9, 2027),
};

// --- Week-1 nobody: nothing to fall from ---
{
  const nobody = snap({ fans: 0, fameXp: 0, moviesCompleted: 0, released: [flopFilm], debt: 999999 });
  check('nobody has no career to lose', !hasCareerToLose(nobody));
  check('nobody triggers nothing', detectFallTriggers(nobody, fallAbsWeek(10, 2027)).length === 0);
  const r = processFallWeek(emptyFallState(), nobody);
  check('nobody gets no arc, no effects', !r.state.arc && r.effects.fansDelta === 0 && !r.started);
}

// --- Each real trigger fires ---
{
  const abs = fallAbsWeek(10, 2027);
  check('flop triggers', detectFallTriggers(snap({ released: [flopFilm] }), abs).some((t) => t.kind === 'flop'));
  check('hit does not trigger flop', !detectFallTriggers(snap({ released: [{ ...flopFilm, gross: 400000000 }] }), abs).some((t) => t.kind === 'flop'));
  check('old flop (stale) does not trigger', !detectFallTriggers(snap({ released: [{ ...flopFilm, inCinemas: false, releaseAbsWeek: fallAbsWeek(10, 2026) }] }), abs).some((t) => t.kind === 'flop'));
  check('critical scandal triggers', detectFallTriggers(snap({ activeScandals: [{ title: 'Set Walkout', severity: 'CRITICAL' }] }), abs).some((t) => t.kind === 'scandal'));
  check('minor scandal does not trigger', !detectFallTriggers(snap({ activeScandals: [{ title: 'Rude Tweet', severity: 'MINOR' }] }), abs).some((t) => t.kind === 'scandal'));
  check('recent divorce triggers', detectFallTriggers(snap({ divorce: { name: 'Maya Chen', settlementPaid: 500000, breakupAbsWeek: abs - 3 } }), abs).some((t) => t.kind === 'divorce'));
  check('ancient divorce does not trigger', !detectFallTriggers(snap({ divorce: { name: 'Maya Chen', settlementPaid: 1, breakupAbsWeek: abs - 80 } }), abs).some((t) => t.kind === 'divorce'));
  check('debt spiral triggers', detectFallTriggers(snap({ money: 20000, debt: 400000 }), abs).some((t) => t.kind === 'debt'));
  check('manageable debt does not trigger', !detectFallTriggers(snap({ money: 500000, debt: 100000 }), abs).some((t) => t.kind === 'debt'));
}

// --- Arc starts, bites, idempotent ---
{
  const r = processFallWeek(emptyFallState(), snap({ released: [flopFilm] }));
  check('arc started from flop', r.started && !!r.state.arc && r.state.arc.causeKind === 'flop');
  check('arc has 5 stages', r.state.arc!.stages.length === 5);
  check('fall bites fans/rep', r.effects.fansDelta < 0 && r.effects.publicRepDelta < 0);
  check('headline + inbox fired', r.headlines.length === 1 && r.inbox.length === 1);
  const again = processFallWeek(r.state, snap({ released: [flopFilm] }));
  check('idempotent same week', !again.started && again.headlines.length === 0 && again.state.arc!.weeksInFall === 0);
}

// --- Choices move momentum, once per stage ---
{
  let st = processFallWeek(emptyFallState(), snap({ released: [flopFilm] })).state;
  const before = st.arc!.momentum;
  const res = resolveFallChoice(st, 'own', snap({ released: [flopFilm] }));
  check('own-it choice lifts momentum', res.state.arc!.momentum > before);
  check('own-it choice lifts rep', res.effects.publicRepDelta > 0);
  const twice = resolveFallChoice(res.state, 'fight', snap({ released: [flopFilm] }));
  check('second choice same stage rejected', twice.effects.fansDelta === 0);
  check('choices offered match cause', fallChoices(st.arc!).length === 3);
  st = res.state;
  const next = processFallWeek(st, snap({ week: 11, released: [flopFilm] }));
  check('stage advances after decided week', next.state.arc!.stageIndex === 1);
}

// --- Ignored deadline deepens ---
{
  let st = processFallWeek(emptyFallState(), snap({ released: [flopFilm] })).state;
  const depth0 = st.arc!.depth;
  // Skip two weeks without choosing.
  st = processFallWeek(st, snap({ week: 11, released: [flopFilm] })).state;
  const r = processFallWeek(st, snap({ week: 12, released: [flopFilm] }));
  check('ignored deadline deepens fall', r.state.arc!.depth > depth0 || r.state.arc!.stages[0].choiceId === 'ignored');
}

// --- Proof detection: only real events after the fall started ---
{
  const st = processFallWeek(emptyFallState(), snap({ released: [flopFilm] })).state;
  const arc = st.arc!;
  const abs = fallAbsWeek(14, 2027);
  const hit = { title: 'Indie Darling', gross: 60000000, budget: 10000000, inCinemas: true, audienceRating: 91, criticRating: 88, awardsWon: 1, releaseAbsWeek: fallAbsWeek(13, 2027) };
  const proof = detectProofEvents(snap({ week: 14, released: [flopFilm, hit] }), arc, abs);
  check('hit after fall is proof', proof.some((p) => p.startsWith('hit:')));
  check('award after fall is proof', proof.some((p) => p.startsWith('award:')));
  const oldHit = { ...hit, releaseAbsWeek: fallAbsWeek(2, 2027) };
  check('hit before fall is not proof', !detectProofEvents(snap({ week: 14, released: [oldHit] }), arc, abs).some((p) => p.startsWith('hit:')));
  const viral = detectProofEvents(snap({ week: 14, interview: { id: 'i1', outlet: 'Velvet Rope', viralMeter: 88, sentiment: 'good', absWeek: fallAbsWeek(13, 2027) } }), arc, abs);
  check('viral good interview is proof', viral.some((p) => p.startsWith('viral:')));
  const badViral = detectProofEvents(snap({ week: 14, interview: { id: 'i2', outlet: 'Velvet Rope', viralMeter: 88, sentiment: 'bad', absWeek: fallAbsWeek(13, 2027) } }), arc, abs);
  check('viral bad interview is not proof', !badViral.some((p) => p.startsWith('viral:')));
  const fans = detectProofEvents(snap({ week: 14, fanClub: { members: 5000, loyalty: 80 } }), arc, abs);
  check('loyal fan club campaign is proof', fans.some((p) => p.startsWith('fancampaign:')));
  const weakFans = detectProofEvents(snap({ week: 14, fanClub: { members: 20, loyalty: 30 } }), arc, abs);
  check('tiny disloyal club is not proof', !weakFans.some((p) => p.startsWith('fancampaign:')));
}

// --- Full redemption arc: choices + hit = comeback ---
{
  let st = processFallWeek(emptyFallState(), snap({ released: [flopFilm] })).state;
  const hit = { title: 'Indie Darling', gross: 60000000, budget: 10000000, inCinemas: true, audienceRating: 91, criticRating: 88, awardsWon: 0, releaseAbsWeek: fallAbsWeek(13, 2027) };
  for (let w = 11; w <= 17 && !st.arc!.resolved; w++) {
    const s = snap({ week: w, released: w >= 13 ? [flopFilm, hit] : [flopFilm] });
    const stage = st.arc!.stages[st.arc!.stageIndex];
    if (!stage.choiceId) st = resolveFallChoice(st, 'own', s).state;
    st = processFallWeek(st, s).state;
  }
  check('redemption arc resolves', st.arc!.resolved);
  check('comeback sealed with proof', st.arc!.phase === 'redeemed' && st.comebacks === 1);
  check('history + memory recorded', st.history.length === 1 && st.memory.length === 1);
  check('cooldown set after verdict', st.cooldownUntil > fallAbsWeek(17, 2027));
}

// --- No proof = faded, however nicely you choose ---
{
  let st = processFallWeek(emptyFallState(), snap({ activeScandals: [{ title: 'Set Walkout', severity: 'CRITICAL' }] })).state;
  for (let w = 11; w <= 22 && !st.arc!.resolved; w++) {
    const s = snap({ week: w, activeScandals: [{ title: 'Set Walkout', severity: 'CRITICAL' }] });
    const stage = st.arc!.stages[st.arc!.stageIndex];
    if (!stage.choiceId) st = resolveFallChoice(st, 'quiet', s).state;
    st = processFallWeek(st, s).state;
  }
  check('no-proof arc resolves faded', st.arc!.resolved && st.arc!.phase === 'faded' && st.comebacks === 0);
  check('fall survived counted', st.fallsSurvived === 1);
}

// --- Debt arc redeemed by actually clearing debt ---
{
  let st = processFallWeek(emptyFallState(), snap({ money: 20000, debt: 400000 })).state;
  check('debt arc started', st.arc!.causeKind === 'debt');
  for (let w = 11; w <= 17 && !st.arc!.resolved; w++) {
    const cleared = w >= 13;
    const s = snap({ week: w, money: cleared ? 300000 : 20000, debt: cleared ? 5000 : 400000 });
    const stage = st.arc!.stages[st.arc!.stageIndex];
    if (!stage.choiceId) st = resolveFallChoice(st, 'own', s).state;
    st = processFallWeek(st, s).state;
  }
  check('debt cleared = comeback', st.arc!.phase === 'redeemed');
}

// --- Signature bench: same flop cannot restart during cooldown ---
{
  let st = processFallWeek(emptyFallState(), snap({ released: [flopFilm] })).state;
  st.arc!.resolved = true; st.cooldownUntil = 0;
  const r = processFallWeek(st, snap({ week: 12, released: [flopFilm] }));
  check('same signature benched', !r.started);
}

// --- Migration / persistence ---
{
  check('garbage migrates to empty', ensureFallState('nope').arc === null);
  check('partial migrates safely', ensureFallState({ arc: { causeKind: 'bogus', stages: [] } }).arc === null);
  const st = processFallWeek(emptyFallState(), snap({ released: [flopFilm] })).state;
  saveFallState(st);
  const loaded = loadFallState();
  check('persist round-trip keeps arc', loaded.arc?.causeKind === 'flop' && loaded.arc?.stages.length === 5);
  const migrated = ensureFallState(JSON.parse(JSON.stringify(st)));
  check('migration keeps depth/momentum bounded', migrated.arc!.depth >= 0 && migrated.arc!.depth <= 100);
}

console.log(`\nfall-comeback: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
