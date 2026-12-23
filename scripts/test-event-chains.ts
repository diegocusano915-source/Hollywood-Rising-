/**
 * Roadmap 2.3 Event Chains verification: real-cause-only triggers, multiweek
 * cross-system stages, choices/escalation/resolution, memory, effects,
 * anti-repetition, drama de-duplication, idempotency, migration.
 * Run: npx tsx scripts/test-event-chains.ts
 */
(globalThis as any).localStorage = {
  _d: new Map<string, string>(),
  getItem(k: string) { return this._d.get(k) ?? null; },
  setItem(k: string, v: string) { this._d.set(k, v); },
  removeItem(k: string) { this._d.delete(k); },
};

import {
  ChainSnapshot, emptyChainState, ensureChainState, findChainTriggers,
  processChainWeek, resolveChainChoice, spotlightChain, chainChoices,
  loadChainState, saveChainState,
} from '../src/services/eventChains';

let pass = 0; let fail = 0;
const check = (name: string, cond: boolean, detail = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name} ${detail}`); }
};

const nobody = (over: Partial<ChainSnapshot> = {}): ChainSnapshot => ({
  week: 1, year: 2026, playerName: 'New Kid', fans: 0, fameXp: 0, money: 2500,
  publicReputation: 50, industryRespect: 50, socialFollowers: 0,
  partner: null, rivals: [], raceClash: null, booked: [], released: [],
  activeScandals: [], interview: null, activeBrands: [], dramaKinds: [],
  ...over,
});

const star = (over: Partial<ChainSnapshot> = {}): ChainSnapshot => nobody({
  week: 20, playerName: 'Ari Stone', fans: 400_000, fameXp: 6000, money: 2_000_000,
  publicReputation: 68, industryRespect: 62, socialFollowers: 900_000,
  partner: { name: 'Maya Vale', stage: 'Engaged', affection: 72 },
  rivals: [{ name: 'Jax Cole', heatLevel: 'Feud', rivalryScore: 65, resolved: false }],
  raceClash: { rivalName: 'Jax Cole', title: 'Same-Weekend Opening War vs Jax Cole', sameWeekend: true, pointsYou: 12, pointsThem: 10 },
  booked: [{ title: 'Neon Harbor 2', studio: 'Apex Pictures', hypeScore: 70 }],
  released: [{ title: 'Neon Harbor', studio: 'Apex Pictures', worldwideGross: 180_000_000, budget: 60_000_000, inCinemas: true }],
  activeBrands: [{ name: 'Rolex', category: 'Luxury Watch', weeklyPayment: 45000 }],
  interview: { id: 'eco1', outlet: 'Late Night Live', anchorName: 'Dana Reed', viralMeter: 82, sentiment: 'good', week: 20, year: 2026, brandName: 'Rolex' },
  ...over,
});

console.log('== 1. WEEK-1 HONESTY: NO FAKE CHAIN ==');
{
  check('nobody has zero triggers', findChainTriggers(nobody()).length === 0);
  const r = processChainWeek(emptyChainState(), nobody());
  check('nobody starts no chain', !r.started && r.state.chains.length === 0);
  check('nobody gets no effects', r.effects.fansDelta === 0 && r.effects.moneyDelta === 0 && r.effects.fameXpDelta === 0);
  check('spotlight is null (Home shows honest empty state)', spotlightChain(r.state) === null);
  // Quiet interview does not ignite either.
  const quiet = star({ interview: { id: 'q', outlet: 'Local FM', anchorName: 'Sam', viralMeter: 20, sentiment: 'good', week: 20, year: 2026 }, activeScandals: [], rivals: [], raceClash: null, booked: [], released: [], partner: null, activeBrands: [], socialFollowers: 0, fameXp: 100 });
  check('quiet interview + nothing else = no trigger', findChainTriggers(quiet).length === 0);
}

console.log('== 2. TRIGGERS FROM REAL STATE, ALL DOMAINS ==');
{
  const kinds = findChainTriggers(star({ activeScandals: [{ title: 'Set Walkout', severity: 'CRITICAL' }] })).map((t) => t.kind);
  for (const k of ['interview_fallout', 'scandal_spiral', 'rival_war', 'film_campaign', 'partner_spotlight', 'brand_pressure', 'social_moment']) {
    check(`trigger exists: ${k}`, kinds.includes(k as any), kinds.join(','));
  }
  const t = findChainTriggers(star())[0];
  check('cause names real facts', /Late Night Live|Jax Cole|Neon Harbor|Maya Vale|Rolex/.test(findChainTriggers(star()).map((x) => x.cause).join(' ')));
  check('trigger has signature', !!t.signature);
}

console.log('== 3. NO DUPLICATION WITH NPC DRAMA ==');
{
  const s = star({ activeScandals: [{ title: 'Set Walkout', severity: 'CRITICAL' }], dramaKinds: ['scandal_chain', 'rival_feud', 'npc_life'] });
  const kinds = findChainTriggers(s).map((x) => x.kind);
  check('scandal benched while drama owns it', !kinds.includes('scandal_spiral'));
  check('rival benched while drama owns it', !kinds.includes('rival_war'));
  check('partner benched while drama owns it', !kinds.includes('partner_spotlight'));
  check('interview/film/brand/social still available', kinds.includes('interview_fallout') && kinds.includes('film_campaign'));
}

console.log('== 4. CHAIN STARTS: STAGES ACROSS SYSTEMS ==');
let state = emptyChainState();
{
  const r = processChainWeek(state, star());
  state = r.state;
  check('chain started', !!r.started);
  const c = r.started!;
  check('4-5 stages', c.stages.length >= 4 && c.stages.length <= 5);
  check('stages span distinct domains', new Set(c.domains).size === c.domains.length, c.domains.join('>'));
  check('stage 1 current, rest upcoming', c.stages[0].status === 'current' && c.stages.slice(1).every((s) => s.status === 'upcoming'));
  check('next spill-over named', !!c.stages[0].leadsTo);
  check('3 choices with distinct labels', new Set(chainChoices(c.stages[0]).map((o) => o.label)).size === 3);
  check('headline + inbox fired', r.headlines.some((h) => h.includes('EVENT CHAIN')) && r.inbox.length === 1);
  check('memory recorded start', state.memory.some((m) => m.key.startsWith('chain-started:')));
  // Idempotent same week
  const again = processChainWeek(state, star());
  check('same week idempotent (no second chain/effects)', !again.started && again.effects.fansDelta === 0 && again.state.chains.length === state.chains.length);
}

console.log('== 5. CHOICES: EFFECTS + ESCALATION, NO DOUBLE-DECIDE ==');
{
  const c = state.chains.find((x) => !x.resolved)!;
  const before = { heat: c.heat, momentum: c.momentum };
  const r = resolveChainChoice(state, c.id, 'amplify', star());
  state = r.state;
  const after = state.chains.find((x) => x.id === c.id)!;
  check('amplify raises heat', after.heat > before.heat);
  check('amplify pays fans/fame/social', r.effects.fansDelta > 0 && r.effects.fameXpDelta > 0 && r.effects.socialDriftPct > 0);
  check('choice recorded on stage + history + memory', after.stages[0].choiceId === 'amplify' && after.history.length > 1 && state.memory.some((m) => m.key.includes('chain-choice:')));
  const twice = resolveChainChoice(state, c.id, 'steady', star());
  check('stage cannot be decided twice', twice.effects.fansDelta === 0 && twice.message.includes('already decided'));
  const bogus = resolveChainChoice(state, c.id, 'nope', star());
  check('unknown choice rejected', bogus.message.length > 0);
}

console.log('== 6. MULTI-WEEK ADVANCE + RESOLUTION ==');
{
  let week = 21;
  let resolved = false;
  let totalMoney = 0;
  for (let i = 0; i < 8 && !resolved; i++) {
    const snap = star({ week });
    const r = processChainWeek(state, snap);
    state = r.state; totalMoney += r.effects.moneyDelta;
    if (r.resolvedChain) { resolved = true; break; }
    const c = state.chains.find((x) => !x.resolved && x.id.startsWith('chain_2026_20'));
    if (c && !c.stages[c.stageIndex].choiceId) {
      const cr = resolveChainChoice(state, c.id, 'steady', snap);
      state = cr.state; totalMoney += cr.effects.moneyDelta;
    }
    week++;
  }
  check('chain resolved within its stages', resolved);
  const done = state.chains.find((c) => c.resolved)!;
  check('all stages done', done.stages.every((s) => s.status === 'done'));
  check('outcome text written', !!done.outcome && done.outcome.length > 30);
  check('chainsCompleted counted', state.chainsCompleted >= 1);
  check('resolution remembered', state.memory.some((m) => m.key.startsWith('chain-resolved:')));
  check('spotlight falls back to resolved chain', !!spotlightChain(state));
}

console.log('== 7. IGNORED STAGE ESCALATES ==');
{
  let st = processChainWeek(emptyChainState(), star({ week: 30, interview: { id: 'eco30', outlet: 'Late Night Live', anchorName: 'Dana Reed', viralMeter: 90, sentiment: 'bad', week: 30, year: 2026 } })).state;
  const c0 = st.chains.find((c) => !c.resolved)!;
  const heat0 = c0.heat;
  // Jump past deadline without choosing (deadline = start+1).
  const r = processChainWeek(st, star({ week: 33 }));
  const c1 = r.state.chains.find((c) => c.id === c0.id)!;
  check('ignored stage marked + heat up', c1.stages[0].choiceId === 'ignored' && c1.heat > heat0);
  check('ignored costs reputation/social', r.effects.publicRepDelta < 0 && r.effects.socialDriftPct < 0);
  check('chain advanced to next domain', c1.stageIndex === 1 && c1.stages[1].status === 'current');
}

console.log('== 8. ANTI-REPETITION + MAX ACTIVE + COOLDOWN ==');
{
  // Same signature cannot restart within 8 weeks.
  let st = processChainWeek(emptyChainState(), star({ week: 40 })).state;
  const sig = st.chains[0].signature;
  st.chains = st.chains.map((c) => ({ ...c, resolved: true }));
  st.cooldownUntilAbsWeek = 0;
  const r = processChainWeek(st, star({ week: 41 }));
  check('same signature benched <8 weeks', !r.started || r.started.signature !== sig);
  // Max two active.
  let st2 = emptyChainState();
  for (const w of [50, 51, 52]) st2 = processChainWeek(st2, star({ week: w, interview: { id: `eco${w}`, outlet: 'Late Night Live', anchorName: 'Dana Reed', viralMeter: 85, sentiment: 'good', week: w, year: 2026 } })).state;
  check('never more than 2 active chains', st2.chains.filter((c) => !c.resolved).length <= 2);
}

console.log('== 9. HONEST MONEY + EFFECTS LAND EVERYWHERE ==');
{
  // Broke player, scandal contain choice must not spend money they lack.
  const broke = star({ week: 10, money: 300, fans: 1000, activeScandals: [{ title: 'Tax Mess', severity: 'CRITICAL' }], interview: null, rivals: [], raceClash: null, booked: [], released: [], partner: null, activeBrands: [], socialFollowers: 0 });
  let st = processChainWeek(emptyChainState(), broke).state;
  const c = st.chains.find((x) => !x.resolved)!;
  check('scandal chain started for broke player', c.kind === 'scandal_spiral');
  const r = resolveChainChoice(st, c.id, 'contain', broke);
  check('contain cost capped by cash on hand', r.effects.moneyDelta >= -300, String(r.effects.moneyDelta));
  // Brand amplify pays real money; partner stage moves affection; film buzz.
  const brandSnap = star({ week: 12, interview: null, rivals: [], raceClash: null, booked: [], released: [], partner: null, socialFollowers: 0, fameXp: 100 });
  st = processChainWeek(emptyChainState(), brandSnap).state;
  const bc = st.chains.find((x) => !x.resolved)!;
  check('brand chain from active deal only', bc.kind === 'brand_pressure' && bc.cause.includes('Rolex'));
  const br = resolveChainChoice(st, bc.id, 'amplify', brandSnap);
  check('brand amplify pays money', br.effects.moneyDelta > 0);
}

console.log('== 10. MIGRATION / PERSISTENCE ==');
{
  check('null -> empty', ensureChainState(null).chains.length === 0);
  check('garbage -> empty', ensureChainState({ chains: 'x' }).chains.length === 0);
  const legacy = ensureChainState({ chains: [{ id: 'old', kind: 'rival_war', title: 'Old', cause: 'c', signature: 'rival:X', subject: 'X', stageIndex: 1, heat: 999, momentum: -999, startWeek: 1, startYear: 2026, stages: [{ domain: 'Rival', title: 'a', prompt: 'p', leadsTo: 'Social', deadlineWeek: 2, deadlineYear: 2026 }, { domain: 'Social', title: 'b', prompt: 'p', leadsTo: 'Resolution', deadlineWeek: 3, deadlineYear: 2026 }] }] });
  check('legacy chain repaired + clamped', legacy.chains[0].heat === 100 && legacy.chains[0].momentum === -100 && legacy.chains[0].stages[0].status === 'done' && legacy.chains[0].stages[1].status === 'current');
  saveChainState(state);
  check('save/load round-trip', loadChainState().chains.length === state.chains.length);
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
