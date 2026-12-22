/**
 * CASTING REALISTIC SIMULATION TESTS
 * Capped acting bar, typecasting, honest salary, real rivals,
 * pipeline, non-inverted negotiation, shoot conflicts, agent flow.
 * Run: npx tsx scripts/test-casting-realistic.ts
 */
import {
  characterFit, requiredActingFor, quoteSalary, evaluateSubmission,
  advancePipeline, negotiateRound, shootConflict, agentLeadFlow,
  flopQuoteDecay, unionFloorFor,
  CastingPlayer, CastingProject, Rival, Agent,
} from '../src/services/castingRealisticService';

let pass = 0, fail = 0;
const ok = (c: boolean, label: string) => { if (c) { pass++; console.log(`  ✅ ${label}`); } else { fail++; console.log(`  ❌ ${label}`); } };

const project = (over: Partial<CastingProject> = {}): CastingProject => ({
  id: 'p1', title: 'Night Harbor', genre: 'Drama', budget: 50_000_000,
  roleType: 'Lead', characterAge: [25, 35], playerAge: 30,
  shootStartWeek: 10, shootWeeks: 8, ...over,
});
const player = (over: Partial<CastingPlayer> = {}): CastingPlayer => ({
  name: 'Peter Star', acting: 70, talents: { Drama: 80 }, fameXp: 5_000,
  quote: 1_000_000, union: true, pastRoles: [], ...over,
});
const agent = (over: Partial<Agent> = {}): Agent => ({
  name: 'Ada Agent', tier: 2, negotiationBonus: 10, leadFlow: 50, ...over,
});

console.log('\n[1] REQUIRED ACTING — capped, beginner reachable (uncapped fame/5 fix)');
{
  ok(requiredActingFor(0, 'Background') <= 15, `beginner Background bar ${requiredActingFor(0, 'Background')} <= 15`);
  ok(requiredActingFor(1_000_000_000, 'Lead') <= 85, `mega-fame Lead bar ${requiredActingFor(1_000_000_000, 'Lead')} <= 85`);
  for (const role of ['Lead', 'Principal', 'Supporting', 'Background'])
    ok(requiredActingFor(1e12, role) <= 85, `${role} never exceeds 85 at any fame`);
  ok(requiredActingFor(10_000, 'Lead') > requiredActingFor(0, 'Lead'), 'Lead bar scales with fame');
  ok(requiredActingFor(10_000, 'Lead') > requiredActingFor(10_000, 'Background'), 'Lead bar > Background bar');
}

console.log('\n[2] CHARACTER FIT — typecasting both ways + age');
{
  const success = { genre: 'Drama', roleType: 'Lead', gross: 200_000_000, budget: 50_000_000 };
  const none = characterFit(player(), project());
  const proven = characterFit(player({ pastRoles: [success, success] }), project());
  const overTyped = characterFit(player({ pastRoles: Array(8).fill(success) }), project());
  ok(proven > none, `proven same-genre/role success raises fit (${none} -> ${proven})`);
  ok(overTyped < proven, `8 identical credits over-typecast (${overTyped} < ${proven})`);
  const wrongAge = characterFit(player(), project({ playerAge: 60 }));
  ok(wrongAge < none, `age outside character range lowers fit (${wrongAge} < ${none})`);
  const flop = { genre: 'Drama', roleType: 'Lead', gross: 5_000_000, budget: 50_000_000 };
  ok(characterFit(player({ pastRoles: [flop] }), project()) < none, 'same-genre flop lowers fit');
  ok(none >= 0 && none <= 100 && overTyped >= 0, 'fit stays 0-100');
}

console.log('\n[3] SALARY — ordering, union floor, budget cap, flops/hits, agent wired');
{
  const salaries = ['Lead', 'Principal', 'Supporting', 'Background']
    .map((roleType) => quoteSalary(player(), project({ roleType, budget: 100_000_000 })));
  ok(salaries[0] > salaries[1] && salaries[1] > salaries[2] && salaries[2] > salaries[3],
    `Lead $${salaries[0].toLocaleString()} > Principal $${salaries[1].toLocaleString()} > Supporting $${salaries[2].toLocaleString()} > Background $${salaries[3].toLocaleString()}`);
  const floorProj = project({ shootWeeks: 10, budget: 10_000_000 });
  const unionPay = quoteSalary(player({ quote: 1_000, union: true }), floorProj);
  ok(unionPay >= unionFloorFor(floorProj, true), `union salary $${unionPay.toLocaleString()} >= scale floor $${unionFloorFor(floorProj, true).toLocaleString()}`);
  ok(unionPay > quoteSalary(player({ quote: 1_000, union: false }), floorProj), 'union floor beats non-union');
  const capped = quoteSalary(player({ quote: 10_000_000 }), project({ budget: 20_000_000, shootWeeks: 2 }));
  ok(capped <= 20_000_000 * 0.15, `budget cap holds: $${capped.toLocaleString()} <= 15% of $20M`);
  const clean = quoteSalary(player(), project({ budget: 100_000_000 }));
  ok(quoteSalary(player({ recentFlops: 2 }), project({ budget: 100_000_000 })) < clean, 'recent flops decay salary');
  ok(quoteSalary(player({ recentHits: 2 }), project({ budget: 100_000_000 })) > clean, 'recent hits raise salary');
  ok(quoteSalary(player(), project({ budget: 100_000_000 }), agent({ tier: 4, negotiationBonus: 12 })) > clean,
    'agent negotiation bonus actually raises salary');
  ok(quoteSalary(player(), project({ budget: 100_000_000 }), agent({ tier: 4, negotiationBonus: 0.12 })) > clean,
    'agent bonus also accepted as a fraction');
}

console.log('\n[4] FLOP QUOTE DECAY');
{
  ok(flopQuoteDecay(player(), 10_000_000, 50_000_000) < 1_000_000, 'flop decays the quote');
  ok(flopQuoteDecay(player(), 250_000_000, 50_000_000) > 1_000_000, 'hit raises the quote');
  ok(flopQuoteDecay(player(), 2_000_000, 50_000_000) < flopQuoteDecay(player(), 40_000_000, 50_000_000),
    'bigger flop decays harder');
}

console.log('\n[5] EVALUATION — rival really books, honest reasons, derived odds');
{
  const star: Rival = { name: 'Rival Star', acting: 95, fameXp: 50_000, fit: 95 };
  const r = evaluateSubmission(player(), project(), [star], null, 42);
  ok(r.winner === 'Rival Star' && r.rivalBooked, `rival outscores player and books (${r.rivalScores[0].score} vs ${r.playerScore})`);
  ok(!r.playerOffer, 'player does not get the offer the rival won');
  const text = r.reasons.join(' ');
  ok(text.includes(String(r.playerScore)) && text.includes('Rival Star') && text.includes(String(r.rivalScores[0].score)),
    'reasons reference actual scores and the actual rival');
  ok(text.includes(String(r.fit)) && text.includes(String(r.requiredActing)), 'reasons reference actual fit and acting bar');
  ok(!/table read|loved your|chemistry read/i.test(text), 'no invented table-read praise');
  const weak = evaluateSubmission(player({ acting: 10, fameXp: 0, talents: { Drama: 30 } }), project(), [star], null, 42);
  ok(weak.stage === 'rejected', `beginner vs Lead bar rejected (${weak.playerScore})`);
  ok(weak.oddsPct < 5, `hopeless odds honestly near zero, not clamped (${weak.oddsPct}%)`);
  const dominant = evaluateSubmission(
    player({ acting: 98, fameXp: 100_000, talents: { Drama: 95 } }), project(),
    [{ name: 'Weak Rival', acting: 30, fameXp: 10, fit: 40 }], null, 42);
  ok(dominant.winner === 'Peter Star' && dominant.playerOffer && dominant.oddsPct > 95,
    `dominant player wins offer at ${dominant.oddsPct}% derived odds`);
  const again = evaluateSubmission(player(), project(), [star], null, 42);
  ok(again.playerScore === r.playerScore && again.oddsPct === r.oddsPct, 'same seed = same result (deterministic)');
  const specialty = evaluateSubmission(player(), project(), [], agent({ specialtyGenre: 'Drama' }), 7);
  const offSpecialty = evaluateSubmission(player(), project(), [], agent({ specialtyGenre: 'Comedy' }), 7);
  ok(specialty.playerScore > offSpecialty.playerScore,
    `agent specialty match bonus in evaluate (${offSpecialty.playerScore} -> ${specialty.playerScore})`);
}

console.log('\n[6] PIPELINE — submission -> shortlist -> callback -> offer -> booked');
{
  const strong = player({ acting: 95, fameXp: 50_000, talents: { Drama: 92 } });
  let stage = advancePipeline('submission', strong, project(), [], null, 3).stage;
  ok(stage === 'shortlist', `submission -> ${stage}`);
  stage = advancePipeline(stage as any, strong, project(), [], null, 3).stage;
  ok(stage === 'callback', `shortlist -> ${stage}`);
  stage = advancePipeline(stage as any, strong, project(), [], null, 3).stage;
  ok(stage === 'offer', `callback -> ${stage}`);
  const booked = advancePipeline(stage as any, strong, project(), [], null, 3);
  ok(booked.stage === 'booked' && booked.winner === 'Peter Star', `offer -> ${booked.stage}, winner ${booked.winner}`);
  const weakStep = advancePipeline('submission', player({ acting: 8, fameXp: 0 }), project(), [], null, 3);
  ok(weakStep.stage === 'rejected', 'weak submission rejected at first gate');
  const rivalWin = advancePipeline('offer', player(), project(),
    [{ name: 'Rival Star', acting: 95, fameXp: 50_000, fit: 95 }], null, 3);
  ok(rivalWin.stage === 'rejected' && rivalWin.winner === 'Rival Star',
    'rival beats player at offer stage: rival books, player rejected');
  ok(advancePipeline('booked', strong, project(), [], null, 3).stage === 'booked', 'booked is terminal');
}

console.log('\n[7] NEGOTIATION — accept own offer, leverage, walkaway, deadline, memory');
{
  const base = { offerSalary: 100_000, backendPercent: 2, round: 1, deadlineRounds: 3, studioWalkedAway: false, memory: [] as string[] };
  const acceptOwn = negotiateRound(base, { salary: 100_000, backendPercent: 2 }, 0);
  ok(acceptOwn.accepted && acceptOwn.offerSalary === 100_000, 'accepting studio own offer works at ZERO leverage (inversion fixed)');
  ok(negotiateRound(base, { salary: 90_000, backendPercent: 1 }, 0).accepted, 'accepting below offer also works');
  const lowLev = negotiateRound(base, { salary: 140_000, backendPercent: 4 }, 10);
  const highLev = negotiateRound(base, { salary: 140_000, backendPercent: 4 }, 50);
  ok(!lowLev.accepted && lowLev.counterSalary > 100_000 && lowLev.counterSalary < 140_000,
    `studio counters toward ask ($${lowLev.counterSalary.toLocaleString()})`);
  ok(highLev.counterSalary > lowLev.counterSalary, `more leverage moves studio further ($${lowLev.counterSalary.toLocaleString()} -> $${highLev.counterSalary.toLocaleString()})`);
  ok(highLev.round === 2 && highLev.memory.length === 1 && highLev.memory[0].includes('140,000'),
    'round advances and memory records the actual ask');
  const withAgent = negotiateRound(base, { salary: 200_000, backendPercent: 6 }, 50, agent({ tier: 4, negotiationBonus: 20 }));
  const noAgent = negotiateRound(base, { salary: 200_000, backendPercent: 6 }, 50);
  ok(withAgent.counterSalary > noAgent.counterSalary, 'agent bonus moves the counter further');
  ok(negotiateRound(base, { salary: 130_000, backendPercent: 3 }, 80).accepted,
    'reasonable ask at high leverage closes');
  const unreasonableEarly = negotiateRound(base, { salary: 500_000, backendPercent: 10 }, 0);
  ok(!unreasonableEarly.studioWalkedAway && unreasonableEarly.counterSalary < 130_000,
    `unreasonable 5x ask barely moves studio ($${unreasonableEarly.counterSalary.toLocaleString()})`);
  const walkaway = negotiateRound({ ...base, round: 3 }, { salary: 500_000, backendPercent: 10 }, 0);
  ok(walkaway.studioWalkedAway && !walkaway.accepted, 'unreasonable ask at deadline: studio walks away');
  const deadline = negotiateRound({ ...base, round: 3 }, { salary: 140_000, backendPercent: 4 }, 10);
  ok(deadline.studioWalkedAway, 'deadline round with no agreement: studio walks away');
  ok(negotiateRound({ ...base, round: 3 }, { salary: 100_000, backendPercent: 2 }, 0).accepted,
    'accepting own offer still works ON the deadline round');
  ok(negotiateRound(walkaway.state, { salary: 100_000, backendPercent: 2 }, 100).studioWalkedAway,
    'walked-away negotiation stays dead');
}

console.log('\n[8] SHOOT CONFLICT + AGENT LEAD FLOW');
{
  const bookings = [{ title: 'Harbor Nights', shootStartWeek: 10, shootWeeks: 8 }]; // weeks 10-17
  ok(shootConflict(bookings, project({ shootStartWeek: 15, shootWeeks: 4 })) === 'Harbor Nights',
    'overlapping shoot conflicts, names the booking');
  ok(shootConflict(bookings, project({ shootStartWeek: 18, shootWeeks: 4 })) === null,
    'starting the week the other ends is fine');
  ok(shootConflict(bookings, project({ shootStartWeek: 2, shootWeeks: 8 })) === null,
    'ending the week the other starts is fine');
  ok(shootConflict([], project()) === null, 'no bookings, no conflict');
  const flows = ([1, 2, 3, 4] as const).map((tier) => agentLeadFlow(agent({ tier })));
  ok(flows[0] < flows[1] && flows[1] < flows[2] && flows[2] < flows[3],
    `lead flow rises with tier per 4 weeks: ${flows.join(' < ')}`);
  ok(agentLeadFlow(agent({ tier: 4, leadFlow: 100 })) > agentLeadFlow(agent({ tier: 4, leadFlow: 0 })),
    'leadFlow stat adds pitches on top of tier');
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
