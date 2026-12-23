/**
 * Fame rebalance verification: slow-burn x0.2 everywhere, release fame by
 * opening performance, weekly-challenge caps, ~1,000 XP in ~2 game years.
 * Run: npx tsx scripts/test-fame-rebalance.ts
 */
const store: Record<string, string> = {};
(globalThis as any).localStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v; },
  removeItem: (k: string) => { delete store[k]; },
};

import {
  FAME_XP_MULTIPLIER, scaleFameXp, releaseFameXpPaid, releaseFameRange,
} from '../src/services/fameService';
import {
  emptyDirectorState, processDirectorWeek, resolveDirectorChoice, DirectorSnapshot,
} from '../src/services/invisibleDirector';
import {
  ChainSnapshot, emptyChainState, processChainWeek, resolveChainChoice,
} from '../src/services/eventChains';
import { weekRewards, ChallengeSnapshot } from '../src/services/weeklyChallenges';
import { computeInterviewResult } from '../src/services/tvInterviewEngine';
import { INITIAL_TV_STATIONS } from '../src/database/worldDatabase';

let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { c ? pass++ : fail++; if (!c) console.log('FAIL', m); };
const inRange = (v: number, lo: number, hi: number) => v >= lo && v <= hi;

// --- 1. Central slow-burn helper ---
ok(FAME_XP_MULTIPLIER === 0.2, 'multiplier 0.2');
ok(scaleFameXp(45) === 9, 'director bold raw45 pays 9');
ok(scaleFameXp(150) === 30, 'chain verdict raw150 pays 30');
ok(scaleFameXp(55) === 11 && scaleFameXp(35) === 7 && scaleFameXp(25) === 5
  && scaleFameXp(20) === 4 && scaleFameXp(15) === 3 && scaleFameXp(5) === 1,
  'director choice ladder paid 11/7/5/4/3/1');
ok(scaleFameXp(200) === 40 && scaleFameXp(120) === 24 && scaleFameXp(60) === 12
  && scaleFameXp(50) === 10 && scaleFameXp(40) === 8 && scaleFameXp(12) === 2
  && scaleFameXp(8) === 2, 'bypass flood paid amounts');
ok(scaleFameXp(0) === 0 && scaleFameXp(1) === 1 && scaleFameXp(2) === 1,
  'zero stays zero, tiny real beats pay minimum 1');
ok(scaleFameXp(-50) === -10 && scaleFameXp(-200) === -40 && scaleFameXp(-2) === -1,
  'losses scale too: meaningful, not career-wiping');

// --- 2. Release fame by performance (PAID amounts) ---
const flop = { budget: 100_000_000, openingGross: 8_000_000, criticRating: 35, audienceRating: 38 };
const indie = { budget: 3_000_000, openingGross: 1_200_000, criticRating: 82, audienceRating: 85 };
const platform = { budget: 1_500_000, openingGross: 250_000, criticRating: 62, audienceRating: 65 };
const hit = { budget: 40_000_000, openingGross: 35_000_000, criticRating: 74, audienceRating: 78 };
const blockbuster = { budget: 180_000_000, openingGross: 140_000_000, criticRating: 84, audienceRating: 88 };

ok(releaseFameXpPaid({ roleType: 'Lead', ...flop }) === 5, 'Lead flop pays 5');
ok(inRange(releaseFameXpPaid({ roleType: 'Lead', ...indie }), 15, 25), 'Lead indie pays 15-25');
ok(inRange(releaseFameXpPaid({ roleType: 'Lead', ...platform }), 15, 25),
  'platform indie debut is not a flop (small opening, real audience)');
ok(inRange(releaseFameXpPaid({ roleType: 'Lead', ...hit }), 50, 80), 'Lead solid hit pays 50-80');
ok(inRange(releaseFameXpPaid({ roleType: 'Lead', ...blockbuster }), 120, 180), 'Lead blockbuster pays 120-180');

// Role shares: Principal 60%, Support 35% of Lead (rounding aside)
for (const [name, perf] of Object.entries({ flop, indie, hit, blockbuster })) {
  const lead = releaseFameXpPaid({ roleType: 'Lead', ...perf });
  const principal = releaseFameXpPaid({ roleType: 'Principal', ...perf });
  const support = releaseFameXpPaid({ roleType: 'Support', ...perf });
  ok(Math.abs(principal - lead * 0.6) <= 1, `${name}: Principal ~60% of Lead (${principal}/${lead})`);
  ok(Math.abs(support - lead * 0.35) <= 1, `${name}: Support ~35% of Lead (${support}/${lead})`);
  ok(lead > principal && principal >= support, `${name}: role ordering Lead>Principal>=Support`);
}

// Sequel diminishing kept: Part 2 pays half, Part 3 a third
const bbLead = releaseFameXpPaid({ roleType: 'Lead', ...blockbuster });
ok(Math.abs(releaseFameXpPaid({ roleType: 'Lead', ...blockbuster, installmentNo: 2 }) - bbLead / 2) <= 1,
  'Part 2 pays half');
ok(Math.abs(releaseFameXpPaid({ roleType: 'Lead', ...blockbuster, installmentNo: 3 }) - bbLead / 3) <= 1,
  'Part 3 pays a third');
// No opening yet = flop floor, never a promised hit
ok(releaseFameXpPaid({ roleType: 'Lead', budget: 50_000_000, openingGross: 0 }) === 5,
  'no opening gross pays flop floor');

// Booking range matches the same function tiers
for (const role of ['Lead', 'Principal', 'Support']) {
  const range = releaseFameRange(role);
  ok(range.min === releaseFameXpPaid({ roleType: role, ...flop }), `${role} range min = flop paid`);
  ok(range.max >= releaseFameXpPaid({ roleType: role, ...blockbuster })
    && range.max <= Math.round(180 * (role === 'Lead' ? 1 : role === 'Principal' ? 0.6 : 0.35)),
  `${role} range max = blockbuster ceiling`);
}
ok(releaseFameRange('Lead').min === 5 && releaseFameRange('Lead').max === 180, 'Lead booking range +5 to +180');

// --- 3. Director: bold choice pays 9, season finale pays 10 ---
const nobodySnap: DirectorSnapshot = {
  week: 1, year: 2027, playerName: 'Peter Star', fameXp: 0, fans: 0, money: 3000, debt: 0,
  publicReputation: 50, industryRespect: 50, moviesCompleted: 0, awardsWon: 0,
  auditionsPending: 0, rivals: [], partner: null, childrenCount: 0,
  booked: [], released: [], activeScandals: [], socialFollowers: 0,
};
const w1 = processDirectorWeek(emptyDirectorState(), nobodySnap);
ok(w1.effects.fameXpDelta === 0, 'director week-1 staging pays no invented fame');
const bold = resolveDirectorChoice(w1.state, 'hustle', nobodySnap);
ok(bold.effects.fameXpDelta === 9, `director bold choice pays 9 (got ${bold.effects.fameXpDelta})`);
let cross = processDirectorWeek(emptyDirectorState(), { ...nobodySnap, week: 40, fameXp: 700 }).state;
cross = resolveDirectorChoice(cross, cross.cliffhanger!.options[1].id, { ...nobodySnap, week: 40, fameXp: 700 }).state;
const finale = processDirectorWeek(cross, { ...nobodySnap, week: 41, fameXp: 820, fans: 5000 });
ok(finale.seasonChanged && finale.effects.fameXpDelta === 10,
  `season finale pays 10 (got ${finale.effects.fameXpDelta})`);

// --- 4. Event chain: amplify pays 11, verdict component pays 30 ---
const chainSnap = (week: number): ChainSnapshot => ({
  week, year: 2026, playerName: 'Ari Stone', fans: 400_000, fameXp: 6000, money: 2_000_000,
  publicReputation: 68, industryRespect: 62, socialFollowers: 900_000,
  partner: { name: 'Maya Vale', stage: 'Engaged', affection: 72 },
  rivals: [{ name: 'Jax Cole', heatLevel: 'Feud', rivalryScore: 65, resolved: false }],
  raceClash: null,
  booked: [{ title: 'Neon Harbor 2', studio: 'Apex Pictures', hypeScore: 70 }],
  released: [{ title: 'Neon Harbor', studio: 'Apex Pictures', worldwideGross: 180_000_000, budget: 60_000_000, inCinemas: true }],
  activeScandals: [],
  interview: { id: 'eco1', outlet: 'Late Night Live', anchorName: 'Dana Reed', viralMeter: 82, sentiment: 'good', week, year: 2026, brandName: 'Rolex' },
  activeBrands: [{ name: 'Rolex', category: 'Luxury Watch', weeklyPayment: 45000 }],
  dramaKinds: [],
});
{
  let state = processChainWeek(emptyChainState(), chainSnap(20)).state;
  const chain = state.chains.find((c) => !c.resolved)!;
  const amp = resolveChainChoice(state, chain.id, 'amplify', chainSnap(20));
  ok(amp.effects.fameXpDelta === 11, `chain amplify pays 11 (got ${amp.effects.fameXpDelta})`);
  state = amp.state;
  // Ride it to resolution: final week = knock-on (paid 5/2) + verdict (paid 30/18/10)
  let verdictWeekFame = -1;
  for (let week = 21; week <= 30 && verdictWeekFame < 0; week++) {
    const r = processChainWeek(state, chainSnap(week));
    state = r.state;
    if (r.resolvedChain) { verdictWeekFame = r.effects.fameXpDelta; break; }
    const c = state.chains.find((x) => !x.resolved && x.id === chain.id);
    if (c && !c.stages[c.stageIndex].choiceId) {
      state = resolveChainChoice(state, c.id, 'amplify', chainSnap(week)).state;
    }
  }
  ok(verdictWeekFame > 0 && verdictWeekFame <= 35,
    `chain verdict week pays <=35 total (knock-on + verdict 30 max, got ${verdictWeekFame})`);
}

// --- 5. Weekly challenges: paid caps, nobody XP only ---
const chSnap = (over: Partial<ChallengeSnapshot>): ChallengeSnapshot => ({
  week: 1, year: 2026, playerName: 'Peter Star', ownPosts: 0, auditionAbsWeeks: [],
  enrollments: 0, activeCourses: 0, talentTotal: 30, money: 2500, savings: 0, debt: 0,
  partnerName: null, partnerLevel: 0, fans: 0, socialFollowers: 0, fameXp: 0,
  moviesCompleted: 0, bookedCount: 0, interviews: 0, fanClubCreated: false,
  fanClubMembers: 0, activeDeals: 0, studioUnlocked: false, studioProjects: 0,
  ...over,
});
ok(weekRewards(chSnap({}), 3, 1, null).fameXpReward === 3, 'nobody perfect week pays 3');
ok(weekRewards(chSnap({}), 3, 2, 2).fameXpReward <= 3, 'nobody milestone week still <=3');
ok(weekRewards(chSnap({}), 1, 0, null).fameXpReward === 1
  && weekRewards(chSnap({}), 2, 0, null).fameXpReward === 2
  && weekRewards(chSnap({}), 0, 0, null).fameXpReward === 0, 'nobody partial weeks pay 1/2/0');
const nobodyRewards = weekRewards(chSnap({}), 3, 2, 2);
ok(nobodyRewards.fansReward === 0 && nobodyRewards.moneyReward === 0,
  'nobody gets XP only — no invented fans/money');
ok(weekRewards(chSnap({ fameXp: 300, moviesCompleted: 1, fans: 20000 }), 3, 1, null).fameXpReward === 6,
  'rising perfect week pays 6');
ok(weekRewards(chSnap({ fameXp: 3000, moviesCompleted: 8, fans: 800_000 }), 3, 1, null).fameXpReward === 12,
  'star perfect week pays 12');
ok(weekRewards(chSnap({ fameXp: 6000, moviesCompleted: 16, fans: 5_000_000 }), 3, 4, 4).fameXpReward <= 18,
  'superstar week capped at 18 incl milestone');

// --- 6. Interviews: small paid drip 2-5 ---
{
  const station = INITIAL_TV_STATIONS[0];
  const questions = Array.from({ length: 5 }, (_, i) => ({ id: `q${i}` })) as any[];
  const chosen = Array.from({ length: 5 }, () => ({
    text: 'Honest answer', crowdReaction: 'Warm applause', fansMult: 1,
    repChange: 1, scandalRisk: 0, viralScore: 10, pressChange: 0,
    industryChange: 0, partnerChange: 0, tone: 'honest',
  })) as any[];
  const ctxFor = (fameXp: number): any => ({
    player: { firstName: 'Peter', lastName: 'Star', fameXp, fans: 1000, moviesCompleted: 1, awardsWon: 0 },
    awardsWon: 0, hasScandal: false, fans: 1000, isUnionMember: false,
  });
  ok(computeInterviewResult(ctxFor(0), station, questions, chosen).fameXpGained === 2,
    'nobody full interview pays 2');
  ok(computeInterviewResult(ctxFor(5000), station, questions, chosen).fameXpGained === 5,
    'star full interview pays 5');
  ok(computeInterviewResult(ctxFor(50000), station, questions, chosen).fameXpGained === 5,
    'interview fame capped at 5');
}

// --- 7. Simulation sanity: ~1,000 fame in ~2 game years of good play ---
{
  // Weekly drip cap for a nobody: bold director (9) + perfect challenges (3)
  ok(scaleFameXp(45) + weekRewards(chSnap({}), 3, 1, null).fameXpReward === 12,
    'nobody weekly drip max = 12 (director bold 9 + challenges 3)');

  // Strong good play: director choice weekly (rotating bold/train/fan/own/
  // steady), challenges ~2 of 3 done, 2 releases/yr, occasional press/award.
  const directorRotation = [45, 35, 25, 30, 20].map(scaleFameXp); // 9,7,5,6,4 avg 6.2
  const simulate = (directorAvg: number, challengeAvg: (fame: number) => number,
    releases: Array<[number, number]>, extrasPerWeek: number) => {
    let fame = 0;
    for (let week = 1; week <= 260; week++) {
      fame += directorAvg + challengeAvg(fame) + extrasPerWeek;
      for (const [atWeek, paid] of releases) if (week === atWeek) fame += paid;
      if (fame >= 1000) return week;
    }
    return Infinity;
  };
  const strongReleases: Array<[number, number]> = [
    [26, releaseFameXpPaid({ roleType: 'Lead', ...indie })],
    [52, releaseFameXpPaid({ roleType: 'Support', ...hit })],
    [78, releaseFameXpPaid({ roleType: 'Lead', ...hit })],
    [104, releaseFameXpPaid({ roleType: 'Lead', ...indie })],
  ];
  const directorAvg = directorRotation.reduce((a, b) => a + b, 0) / directorRotation.length;
  const strongWeeks = simulate(directorAvg, (f) => (f < 150 ? 2 : 4), strongReleases, 0.5);
  ok(inRange(strongWeeks, 70, 115),
    `strong good play reaches 1000 fame in ~${strongWeeks} weeks (~${(strongWeeks / 52).toFixed(1)} game years)`);
  // Typical good play: director most weeks, ~1-2 challenges, same releases
  const typicalWeeks = simulate(4.5, () => 2, strongReleases, 0.25);
  ok(inRange(typicalWeeks, 90, 140),
    `typical good play reaches 1000 fame in ~${typicalWeeks} weeks (~${(typicalWeeks / 52).toFixed(1)} game years)`);
  console.log(`sim: strong=${strongWeeks}wk typical=${typicalWeeks}wk to 1000 fame`);
}

console.log(`fame-rebalance: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
