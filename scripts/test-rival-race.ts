/**
 * Roadmap 2.2 Rival Race verification: always-on lanes, weekly points,
 * rotating clashes, same-weekend opening war, season rollover, idempotency,
 * Week-1 honesty (no fake opening), migration.
 * Run: npx tsx scripts/test-rival-race.ts
 */
(globalThis as any).localStorage = {
  _d: new Map<string, string>(),
  getItem(k: string) { return this._d.get(k) ?? null; },
  setItem(k: string, v: string) { this._d.set(k, v); },
  removeItem(k: string) { this._d.delete(k); },
};

import { Player, ReleasedMovie } from '../src/types/game';
import { EmpireFullState } from '../src/types/empire';
import { spawnRival, ensureRivalry14, processRivalriesWeek } from '../src/services/rivalryService';
import { ensureRace, getRaceBoard, getRaceLanes, processRivalRaceWeek, raceAbsWeek } from '../src/services/rivalRaceService';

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

const mkMovie = (over: Partial<ReleasedMovie> = {}): ReleasedMovie => ({
  id: 'm1', movieTitle: 'Neon Harbor', posterUrl: '', roleType: 'Lead' as any,
  playerEarnings: 1_000_000, openingWeekendGross: 42_000_000, domesticGross: 80_000_000,
  worldwideGross: 180_000_000, audienceRating: 85, criticRating: 80, boxOfficePosition: 1,
  weeksInCinemas: 2, awardsWon: 1, inCinemas: true, releaseWeek: 9, releaseYear: 2026,
  ...over,
} as ReleasedMovie);

let pass = 0; let fail = 0;
const check = (name: string, cond: boolean, detail = '') => {
  if (cond) { pass++; console.log(`  ✓ ${name}`); }
  else { fail++; console.log(`  ✗ ${name} ${detail}`); }
};

console.log('== 1. SPAWN + BOARD ==');
{
  const p = mkPlayer();
  const r = spawnRival(p, [], 180_000_000, true);
  check('race initialised at spawn', !!r.race && r.race.pointsYou === 0 && r.race.pointsThem === 0);
  check('first clash scheduled +3 weeks', !!r.race!.clash && r.race!.clash.resolveWeek === raceAbsWeek(10, 2026) + 3);
  const board = getRaceBoard(p, r, { releasedMovies: [mkMovie()], activeBrandDeals: 2 });
  check('board has 5 lanes', board.lanes.length === 5);
  check('lanes cover opening/role/brand/awards/followers',
    ['OPENING', 'ROLE', 'BRAND', 'AWARDS', 'FOLLOWERS'].every((k) => board.lanes.some((l) => l.kind === k)));
  const opening = board.lanes.find((l) => l.kind === 'OPENING')!;
  check('opening lane reads real opening gross', opening.you === 42_000_000 && opening.youNote.includes('Neon Harbor'));
  const brand = board.lanes.find((l) => l.kind === 'BRAND')!;
  check('brand lane reads active deals', brand.you === 2 + (r.stolenBrandsByPlayer || 0));
  // deterministic migration: same rival copy -> same first clash kind
  const legacy = JSON.parse(JSON.stringify(r)); delete legacy.race;
  const legacy2 = JSON.parse(JSON.stringify(r)); delete legacy2.race;
  ensureRace(legacy, p); ensureRace(legacy2, p);
  check('legacy race migration deterministic', legacy.race.clash.kind === legacy2.race.clash.kind);
}

console.log('== 2. WEEK-1 HONESTY ==');
{
  const p = mkPlayer({ dateWeek: 1, fameXp: 0, fans: 0, moviesCompleted: 0, awardsWon: 0, leadRolesCount: 0 });
  const r = spawnRival(p, [], 0, true);
  const lanes = getRaceLanes(p, r, { releasedMovies: [], activeBrandDeals: 0 });
  const opening = lanes.find((l) => l.kind === 'OPENING')!;
  check('nobody opening lane is 0, not invented', opening.you === 0 && opening.youNote.includes('earned, not given'));
  check('nobody awards/roles lanes are 0', lanes.find((l) => l.kind === 'AWARDS')!.you === 0 && lanes.find((l) => l.kind === 'ROLE')!.you === 0);
}

console.log('== 3. WEEKLY POINTS + IDEMPOTENCY ==');
{
  const p = mkPlayer();
  const r = spawnRival(p, [], 180_000_000, true);
  // Make player clearly lead awards + roles, rival lead followers.
  p.awardsWon = 9; p.leadRolesCount = 20;
  r.power!.awards = 1; r.power!.fans = 50_000_000; r.power!.followers = 50_000_000;
  const ctx = { releasedMovies: [mkMovie()], activeBrandDeals: 3 };
  const res1 = processRivalRaceWeek(r, p, 11, 2026, ctx);
  const ptsAfter1 = r.race!.pointsYou + r.race!.pointsThem;
  check('weekly tick banks lane points', ptsAfter1 > 0 && ptsAfter1 <= 5, `pts=${ptsAfter1}`);
  check('awards lane point to player', r.race!.lanes.AWARDS.pointsYou === 1);
  check('followers lane point to rival', r.race!.lanes.FOLLOWERS.pointsThem === 1);
  const res2 = processRivalRaceWeek(r, p, 11, 2026, ctx);
  check('same week idempotent (no double points)', r.race!.pointsYou + r.race!.pointsThem === ptsAfter1 && res2.logMessages.length === 0);
  processRivalRaceWeek(r, p, 12, 2026, ctx);
  check('next week scores again', r.race!.pointsYou + r.race!.pointsThem > ptsAfter1);
  check('streaks tracked', r.race!.lanes.AWARDS.streakYou === 2);
  void res1;
}

console.log('== 4. CLASH RESOLUTION ==');
{
  const p = mkPlayer({ awardsWon: 10 });
  const r = spawnRival(p, [], 180_000_000, true);
  r.power!.awards = 0;
  r.race!.clash = { kind: 'AWARDS', title: 'Awards Race', scheduledWeek: raceAbsWeek(10, 2026), resolveWeek: raceAbsWeek(11, 2026) };
  const before = r.race!.pointsYou;
  const res = processRivalRaceWeek(r, p, 11, 2026, { releasedMovies: [mkMovie()], activeBrandDeals: 0 });
  check('clash won by lane leader', r.race!.clashesWon === 1);
  check('clash worth +3 points (plus weekly lane point)', r.race!.pointsYou >= before + 3);
  check('clash pays fame/fans (paid 24, slow-burn)', res.fameXpDelta >= 24 && res.fameXpDelta <= 40);
  check('next clash scheduled after resolution', !!r.race!.clash && !r.race!.clash.resolved && r.race!.clash.resolveWeek > raceAbsWeek(11, 2026));
  check('clash in history + timeline + headlines',
    r.race!.history.some((h) => h.includes('Awards')) &&
    r.timeline.some((t) => t.eventText.includes('Awards Race')) &&
    r.mediaHeadlines.some((h) => h.includes('Rival Race')));
  // losing clash
  const p2 = mkPlayer({ awardsWon: 0 });
  const r2 = spawnRival(p2, [], 180_000_000, true);
  r2.power!.awards = 7;
  r2.race!.clash = { kind: 'AWARDS', title: 'Awards Race', scheduledWeek: raceAbsWeek(10, 2026), resolveWeek: raceAbsWeek(11, 2026) };
  processRivalRaceWeek(r2, p2, 11, 2026, {});
  check('clash lost when rival leads lane', r2.race!.clashesLost === 1 && r2.race!.pointsThem >= 3);
  // drawn clash
  const p3 = mkPlayer({ awardsWon: 3 });
  const r3 = spawnRival(p3, [], 180_000_000, true);
  r3.power!.awards = 3;
  r3.race!.clash = { kind: 'AWARDS', title: 'Awards Race', scheduledWeek: raceAbsWeek(10, 2026), resolveWeek: raceAbsWeek(11, 2026) };
  processRivalRaceWeek(r3, p3, 11, 2026, {});
  check('drawn clash splits points', r3.race!.clashesDrawn === 1);
}

console.log('== 5. SAME-WEEKEND OPENING WAR ==');
{
  const p = mkPlayer();
  const r = spawnRival(p, [], 180_000_000, true);
  ensureRivalry14(r, p, 180_000_000);
  // Rival release lands in 2 weeks while player's film is in cinemas.
  r.careerSim!.nextReleaseWeek = raceAbsWeek(12, 2026);
  r.race!.clash = { kind: 'ROLE', title: 'Role Race', scheduledWeek: raceAbsWeek(10, 2026), resolveWeek: raceAbsWeek(16, 2026) };
  const res = processRivalRaceWeek(r, p, 10, 2026, { releasedMovies: [mkMovie()], activeBrandDeals: 0 });
  check('clash upgraded to same-weekend opening war',
    r.race!.clash!.sameWeekend === true && r.race!.clash!.kind === 'OPENING' &&
    r.race!.clash!.resolveWeek === raceAbsWeek(12, 2026));
  check('same-weekend warning logged', res.logMessages.some((m) => m.includes('SAME-WEEKEND')));
  const board = getRaceBoard(p, r, { releasedMovies: [mkMovie()] });
  check('board flags same-weekend threat', board.sameWeekendThreat === true);
  // No film in cinemas -> no fake same-weekend war.
  const p2 = mkPlayer();
  const r2 = spawnRival(p2, [], 180_000_000, true);
  r2.careerSim!.nextReleaseWeek = raceAbsWeek(12, 2026);
  r2.race!.clash = { kind: 'ROLE', title: 'Role Race', scheduledWeek: raceAbsWeek(10, 2026), resolveWeek: raceAbsWeek(16, 2026) };
  processRivalRaceWeek(r2, p2, 10, 2026, { releasedMovies: [mkMovie({ inCinemas: false })] });
  check('no same-weekend war without a film in cinemas', !r2.race!.clash!.sameWeekend);
}

console.log('== 6. SEASON ROLLOVER + FULL TICK INTEGRATION ==');
{
  const p = mkPlayer({ dateWeek: 52, dateYear: 2026, awardsWon: 10 });
  const r = spawnRival(p, [], 180_000_000, true);
  r.power!.awards = 0;
  r.race!.pointsYou = 40; r.race!.pointsThem = 25;
  processRivalRaceWeek(r, p, 1, 2027, { releasedMovies: [mkMovie()] });
  check('season champion remembered', r.race!.seasonTitlesYou === 1 && r.race!.seasonYear === 2027);
  check('points reset for new season (then weekly scoring)', r.race!.pointsYou < 40);
  // Full processRivalriesWeek integration
  const state = { rivalries: [spawnRival(mkPlayer(), [], 180_000_000, true)] } as any as EmpireFullState;
  const res = processRivalriesWeek(state, mkPlayer(), 180_000_000, 11, 2026,
    { releasedMovies: [mkMovie()], activeBrandDeals: 2 });
  check('race tick runs inside processRivalriesWeek',
    (state.rivalries[0].race!.pointsYou + state.rivalries[0].race!.pointsThem) > 0);
  check('integration returns result shape', Array.isArray(res.logMessages));
  // Resolved rival: race stops
  const r3 = spawnRival(mkPlayer(), [], 180_000_000, true);
  r3.resolved = true;
  const beforePts = r3.race!.pointsYou + r3.race!.pointsThem;
  processRivalRaceWeek(r3, mkPlayer(), 11, 2026, {});
  check('resolved feud stops racing', r3.race!.pointsYou + r3.race!.pointsThem === beforePts);
}

console.log(`\nRIVAL RACE: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
