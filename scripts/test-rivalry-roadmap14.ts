/**
 * Roadmap 14 rivalries verification: personalities, head-to-head, trash/respect
 * arc, role/brand stealing, scheduled showdowns, simulated careers, legacy.
 * Run: npx tsx scripts/test-rivalry-roadmap14.ts
 */
(globalThis as any).localStorage = {
  _d: new Map<string, string>(),
  getItem(k: string) { return this._d.get(k) ?? null; },
  setItem(k: string, v: string) { this._d.set(k, v); },
  removeItem(k: string) { this._d.delete(k); },
};

import { Player } from '../src/types/game';
import { EmpireFullState, RivalryNPC } from '../src/types/empire';
import {
  spawnRival, ensureRivalry14, getHeadToHead, computeLegacyVerdict,
  executeRivalryAction, processRivalriesWeek, computeActionOdds, getActionLock,
  getPlayerPower, respectArcFor, PERSONALITY_DEFS, absWeekOf,
} from '../src/services/rivalryService';

const mkPlayer = (over: Partial<Player> = {}): Player => ({
  id: 'p1', firstName: 'Ari', lastName: 'Stone', gender: 'Male' as any, age: 24,
  country: 'USA', city: 'LA', avatarUrl: '', personality: {} as any,
  dateWeek: 10, dateYear: 2026, money: 50_000_000, energy: 100, maxEnergy: 100,
  fans: 250_000, fameXp: 8_000, moviesCompleted: 6, awardsWon: 2, leadRolesCount: 4,
  principalRolesCount: 2, isUnionMember: true, talents: {} as any, activeCourses: [],
  netWorth: 12_000_000, industryRespect: 60, publicReputation: 70, criticReputation: 65,
  quote: 4_000_000,
  ...over,
} as Player);
const emptyState = (): EmpireFullState => ({ rivalries: [] } as any as EmpireFullState);

let pass = 0; let fail = 0;
const check = (name: string, cond: boolean, detail = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name} ${detail}`); }
};

console.log('== 1. PERSONALITIES ==');
{
  const p = mkPlayer();
  const kinds = new Set<string>();
  for (let i = 0; i < 60; i++) {
    const r = spawnRival(p, [], 180_000_000, true);
    kinds.add(r.personality!.kind);
    const def = PERSONALITY_DEFS[r.personality!.kind];
    for (const k of ['aggression','ego','respectfulness','volatility','workEthic','mediaSavvy'] as const) {
      const [lo, hi] = def.ranges[k];
      if (r.personality![k] < lo || r.personality![k] > hi) check(`trait ${k} in ${r.personality!.kind} range`, false, String(r.personality![k]));
    }
  }
  check('multiple personality kinds spawn', kinds.size >= 4, [...kinds].join(','));
  check('8 personality defs', Object.keys(PERSONALITY_DEFS).length === 8);

  // legacy migration deterministic
  const legacy: RivalryNPC = {
    id: 'legacy1', name: 'Xavier Vance', role: 'Actor', avatarUrl: '', relationshipLevel: 'Feud', heatLevel: 'Feud',
    rivalryScore: 60, cause: 'legacy', weekStarted: 1, yearStarted: 2026, career: 'Legacy Star', moviesTogether: [],
    awardsCompared: { playerWon: 0, rivalWon: 0 },
    socialMediaActivity: { followersCount: 1_000_000, sentiment: 'Aggressive', trendingHashtag: '#x' },
    timeline: [], fansCount: 500_000, legalHistory: [], businessHistory: [], lastEventDescription: '', mediaHeadlines: [],
    directorSupport: '', studioReaction: '',
  };
  ensureRivalry14(legacy, p, 180_000_000);
  const kind1 = legacy.personality!.kind; const agg1 = legacy.personality!.aggression;
  const copy = JSON.parse(JSON.stringify(legacy)); delete copy.personality; delete copy.careerSim; copy.respect = 0;
  ensureRivalry14(copy, p, 180_000_000);
  check('legacy personality deterministic from name/id', copy.personality.kind === kind1 && copy.personality.aggression === agg1);
  check('legacy career seeded with quote/films', legacy.careerSim!.quote > 0 && legacy.careerSim!.filmsReleased >= 2);
  check('respect arc from respect meter', legacy.respectArc === respectArcFor(legacy.respect!));
}

console.log('== 2. HEAD-TO-HEAD + LEGACY ==');
{
  const p = mkPlayer();
  const r = spawnRival(p, [], 180_000_000, true);
  const h2h = getHeadToHead(p, r, 180_000_000);
  check('h2h has 8 categories incl quote/films', h2h.rows.length === 8 && h2h.rows.some(x => x.label === 'Salary Quote'));
  check('h2h leader counts consistent', h2h.youLead + h2h.themLead <= 8);
  const strong = mkPlayer({ fameXp: 50000, fans: 20_000_000, awardsWon: 9, moviesCompleted: 30, quote: 30_000_000 });
  const vStrong = computeLegacyVerdict(strong, r, 900_000_000);
  check('dominant player owns era', vStrong.playerPoints > vStrong.rivalPoints && vStrong.verdict.includes('Own'), vStrong.verdict);
  const weak = mkPlayer({ fameXp: 100, fans: 100, awardsWon: 0, moviesCompleted: 0, quote: 5000 });
  const vWeak = computeLegacyVerdict(weak, r, 0);
  check('weak player loses legacy', vWeak.rivalPoints > vWeak.playerPoints, `${vWeak.playerPoints}-${vWeak.rivalPoints}`);
  check('legacy lines explain record/awards/quote', vStrong.lines.length === 4 && vStrong.lines.join(' ').includes('Quote'));
}

console.log('== 3. TRASH TALK / RESPECT ARC ==');
{
  const p = mkPlayer(); const st = emptyState();
  const r = spawnRival(p, [], 180_000_000, true); st.rivalries.push(r);
  r.personality = { kind: 'Beloved Veteran', tagline: '', aggression: 20, ego: 40, respectfulness: 95, volatility: 20, workEthic: 70, mediaSavvy: 70 };
  r.respect = 40; r.respectArc = respectArcFor(40);
  const odds = computeActionOdds(getPlayerPower(p, 180_000_000), r.power!, 'SHOW_RESPECT', { personality: r.personality });
  check('respect odds high for respectful personality', odds > 0.85, String(odds));
  let respectBefore = r.respect;
  for (let i = 0; i < 6; i++) {
    p.dateWeek = 10 + i * 3; r.cooldownUntilWeek = 0;
    const res = executeRivalryAction(st, p, r.id, 'SHOW_RESPECT', 180_000_000);
    st.rivalries = res.state.rivalries; Object.assign(r, res.state.rivalries[0]);
  }
  check('respect arc grows with respect moves', (r.respect || 0) > respectBefore && (r.respectMoves||0) >= 4 && r.respectArc === "Legends' Circle", `${respectBefore}->${r.respect} ${r.respectArc}`);

  const heatBefore = r.rivalryScore; const respBefore2 = r.respect || 0;
  p.dateWeek = 40; r.cooldownUntilWeek = 0;
  const trash = executeRivalryAction(st, p, r.id, 'TRASH_TALK', 180_000_000);
  const rv = trash.state.rivalries[0];
  check('trash talk heats feud + drops respect', trash.ok && rv.rivalryScore > heatBefore && (rv.respect || 0) < respBefore2);
  check('trash comeback line remembered (anti-repeat)', (rv.saidLines || []).length >= 1 && rv.trashTalkCount === 1);
}

console.log('== 4. ROLE / BRAND STEALING ==');
{
  const p = mkPlayer(); const st = emptyState();
  const r = spawnRival(p, [], 180_000_000, true); st.rivalries.push(r);
  check('steal role locked for unknown', getActionLock(r, 'STEAL_ROLE', getPlayerPower(mkPlayer({ fameXp: 10 }), 0), 10) !== null);
  let sawMoney = false; let attempts = 0;
  for (let i = 0; i < 30 && attempts < 30; i++) {
    p.dateWeek = 10 + i * 5; const cur = st.rivalries[0]; cur.cooldownUntilWeek = 0;
    const res = executeRivalryAction(st, p, r.id, i % 2 ? 'STEAL_BRAND' : 'STEAL_ROLE', 180_000_000);
    if (res.ok) { attempts++; st.rivalries = res.state.rivalries; if ((res.moneyDelta || 0) > 0) sawMoney = true; }
  }
  const rv = st.rivalries[0];
  check('steal attempts resolve + counters move', attempts > 0 && ((rv.stolenRolesByPlayer||0)+(rv.stolenBrandsByPlayer||0)+(rv.stolenRolesByRival||0)+(rv.stolenBrandsByRival||0)) === attempts);
  check('winning a steal pays real fee/advance', sawMoney);
  check('steal affects rival momentum/quote', rv.careerSim!.momentum !== undefined && rv.careerSim!.quote > 0);
}

console.log('== 5. SCHEDULED SHOWDOWN ==');
{
  const p = mkPlayer(); const st = emptyState();
  const r = spawnRival(p, [], 180_000_000, true); r.rivalryScore = 60; st.rivalries.push(r);
  const res = executeRivalryAction(st, p, r.id, 'SCHEDULE_SHOWDOWN', 180_000_000);
  st.rivalries = res.state.rivalries;
  const rv = st.rivalries[0];
  check('showdown scheduled +3 weeks', res.ok && !!rv.showdown && rv.showdown!.resolveWeek === absWeekOf(10, 2026) + 3, JSON.stringify(rv.showdown));
  check('second showdown locked while pending', getActionLock(rv, 'SCHEDULE_SHOWDOWN', getPlayerPower(p, 180_000_000), 11) !== null);
  // tick to resolution
  let resolvedLog = false;
  for (let w = 11; w <= 14; w++) {
    const tick = processRivalriesWeek(st, { ...p, dateWeek: w }, 180_000_000, w, 2026);
    if (tick.logMessages.some(m => m.includes('SHOWDOWN'))) resolvedLog = true;
  }
  check('showdown resolves on schedule with score', rv.showdown!.resolved === true && rv.showdown!.playerScore !== undefined);
  check('showdown resolution logged + record moved', resolvedLog && ((rv.showdownsWon||0)+(rv.showdownsLost||0)+(rv.draws||0)) >= 1);
  // idempotent: extra tick same week does not re-resolve
  const winsBefore = (rv.playerWins||0) + (rv.rivalWins||0);
  processRivalriesWeek(st, { ...p, dateWeek: 14 }, 180_000_000, 14, 2026);
  check('showdown/career tick idempotent same week', (rv.playerWins||0) + (rv.rivalWins||0) === winsBefore);
}

console.log('== 6. SIMULATED CAREER + RIVAL STEALING + RETIREMENT ==');
{
  const p = mkPlayer(); const st = emptyState();
  const r = spawnRival(p, [], 180_000_000, true); st.rivalries.push(r);
  const filmsBefore = r.careerSim!.filmsReleased;
  const grossBefore = r.careerSim!.totalGross;
  r.careerSim!.nextReleaseWeek = absWeekOf(11, 2026);
  processRivalriesWeek(st, { ...p, fameXp: 0, dateWeek: 11 }, 180_000_000, 11, 2026);
  check('release week adds film + gross', r.careerSim!.filmsReleased === filmsBefore + 1 && r.careerSim!.totalGross > grossBefore);
  check('next release scheduled in future', r.careerSim!.nextReleaseWeek > absWeekOf(11, 2026));
  const films2 = r.careerSim!.filmsReleased;
  processRivalriesWeek(st, { ...p, fameXp: 0, dateWeek: 11 }, 180_000_000, 11, 2026);
  check('career sim idempotent same week', r.careerSim!.filmsReleased === films2);

  // aggressive hot rival steals on schedule
  const r2 = spawnRival(p, st.rivalries, 180_000_000, true);
  r2.personality = { kind: 'Ruthless', tagline: '', aggression: 95, ego: 90, respectfulness: 10, volatility: 50, workEthic: 80, mediaSavvy: 70 };
  r2.rivalryScore = 80; r2.heatLevel = 'Arch Rival'; r2.nextStrikeWeek = 999;
  r2.nextStealWeek = absWeekOf(20, 2026);
  r2.careerSim!.nextReleaseWeek = absWeekOf(20, 2026) + 100;
  st.rivalries.push(r2);
  const tick = processRivalriesWeek(st, { ...p, fameXp: 0, dateWeek: 20 }, 180_000_000, 20, 2026);
  check('aggressive rival attempts steal', tick.logMessages.some(m => m.includes('STOLE') || m.includes('Held off')), tick.logMessages.join(' | '));
  check('steal rescheduled', (r2.nextStealWeek || 0) > absWeekOf(20, 2026));

  // calm rival never steals
  const r3 = spawnRival(p, st.rivalries, 180_000_000, true);
  r3.rivalryScore = 20; r3.nextStealWeek = absWeekOf(21, 2026); r3.nextStrikeWeek = 999;
  r3.careerSim!.nextReleaseWeek = absWeekOf(21, 2026) + 100;
  st.rivalries.push(r3);
  const tick2 = processRivalriesWeek(st, { ...p, fameXp: 0, dateWeek: 21 }, 180_000_000, 21, 2026);
  check('cold feud: no steal attempt', !tick2.logMessages.some(m => m.includes(r3.name) && (m.includes('STOLE') || m.includes('Held off'))));

  // retirement finalizes legacy
  let retired = false;
  for (let t = 0; t < 200 && !retired; t++) {
    const rr = spawnRival(p, [], 180_000_000, true);
    rr.careerSim!.filmsReleased = 45; rr.careerSim!.momentum = -40;
    rr.careerSim!.nextReleaseWeek = absWeekOf(30, 2026);
    const st2 = emptyState(); st2.rivalries.push(rr);
    processRivalriesWeek(st2, { ...p, fameXp: 0, dateWeek: 30 }, 180_000_000, 30, 2026);
    if (rr.careerSim!.status === 'Retired') {
      retired = true;
      check('retirement resolves + finalizes legacy', rr.resolved === true && rr.legacyVerdict?.finalized === true && !!rr.legacyVerdict?.verdict);
    }
  }
  check('long fading career can retire', retired);
}

console.log(`\nRESULT: ${pass} passed, ${fail} failed`);
process.exit(fail > 0 ? 1 : 0);
