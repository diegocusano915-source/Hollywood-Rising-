/**
 * Relationships realistic tests.
 * Run: npx tsx scripts/test-relationships-realistic.ts
 * Pure engines only — identity invariant, preference, declines, gates,
 * paparazzi/shipping/co-star, pregnancy→birth, kid aging/school, divorce
 * prenup vs none, migration repair. No fake stats: money/fans are real deltas.
 */
import {
  generatePerson, generatePeople, seededRng, isIdentityConsistent,
  nameGender, portraitGender, repairNpcIdentity, repairRoster, portraitForName,
} from '../src/services/personGeneratorService';
import { RelationshipEngine, SCHOOL_WEEKLY_COST, absWeek } from '../src/services/relationshipService';
import { generateNpcProfiles } from '../src/database/storageService';
import { AGENT_POOL, MANAGER_POOL, AWARD_ACTOR_POOL, NPC_CELEBRITY_POOL } from '../src/database/representationDatabase';
import type { NpcProfile, Player, PrenupTerms } from '../src/types/game';

let passed = 0; let failed = 0;
const check = (name: string, cond: boolean, detail = '') => {
  if (cond) { passed++; console.log(`  ✓ ${name}`); }
  else { failed++; console.log(`  ✗ ${name} ${detail}`); }
};

const player: Player = {
  id: 'player_001', firstName: 'Peter', lastName: 'Star', gender: 'Male', age: 28,
  country: 'United States', city: 'Los Angeles', avatarUrl: '', personality: 'Charming',
  dateWeek: 10, dateYear: 2027, money: 2_000_000, energy: 100, maxEnergy: 100,
  fans: 800_000, fameXp: 3000, moviesCompleted: 5, awardsWon: 1, leadRolesCount: 3,
  principalRolesCount: 2, isUnionMember: true,
  talents: { acting: 70, voice: 50, comedy: 60, drama: 65, action: 55, dancing: 40 },
  activeCourses: [], datingProfile: { gender: 'Male', age: 28, country: 'United States', preference: 'Women', created: true },
};
const npc = (over: Partial<NpcProfile> = {}): NpcProfile => ({
  ...generatePerson({ rng: seededRng('base-npc'), gender: 'Female' }),
  stage: 'Stranger', relationshipLevel: 0, trustLevel: 30, weeksInCurrentStage: 0,
  orientation: 'Everyone', ...over,
});
const prenup = (status: PrenupTerms['status'], protect = true): PrenupTerms => ({
  protectCash: protect, protectSavings: protect, protectBusinesses: protect, protectRealEstate: protect,
  protectInvestments: protect, protectRoyalties: protect, protectLuxuryAssets: protect,
  protectFutureEarnings: protect, protectInheritance: protect, protectDebtResponsibility: protect, status,
});

console.log('— Identity invariant: 10k generations, zero mismatches —');
{
  const rng = seededRng('invariant-10k');
  let mismatches = 0; const seen = new Set<string>();
  for (let i = 0; i < 10000; i++) {
    const p = generatePerson({ rng });
    if (!isIdentityConsistent(p)) mismatches++;
    if (nameGender(p.name) !== p.gender) mismatches++;
    if (portraitGender(p.avatar) !== p.gender) mismatches++;
    seen.add(p.name);
  }
  check('0 name/gender/avatar mismatches in 10,000', mismatches === 0, `mismatches=${mismatches}`);
  check('names are diverse (not 12 recycled)', seen.size > 400, `unique=${seen.size}`);
  // The exact audit bugs:
  const seb = repairNpcIdentity(npc({ name: 'Sebastian Cole', gender: 'Male', avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=300' }));
  check('Sebastian Cole repaired to male portrait', portraitGender(seb.avatar) === 'Male', seb.avatar);
  const xav = repairNpcIdentity(npc({ name: 'Xavier Reed', gender: 'Male', avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=300' }));
  check('Xavier Reed repaired to male portrait', portraitGender(xav.avatar) === 'Male', xav.avatar);
}

console.log('— Agents/managers/award pool portraits gender-matched —');
{
  const badAgents = AGENT_POOL.filter((a) => !isIdentityConsistent({ name: a.name, gender: nameGender(a.name)!, avatarUrl: a.avatarUrl }));
  const badManagers = MANAGER_POOL.filter((m) => !isIdentityConsistent({ name: m.name, gender: nameGender(m.name)!, avatarUrl: m.avatarUrl }));
  const badAward = AWARD_ACTOR_POOL.filter((a) => portraitGender(a.avatarUrl) !== a.gender);
  const badCeleb = NPC_CELEBRITY_POOL.filter((c) => portraitGender(c.avatarUrl) !== nameGender(c.name));
  check('all agents matched (incl. Nora Blake)', badAgents.length === 0, badAgents.map((a) => a.name).join(','));
  check('all managers matched', badManagers.length === 0, badManagers.map((m) => m.name).join(','));
  check('award actor pool matched', badAward.length === 0, badAward.map((a) => a.name).join(','));
  check('celebrity pool matched', badCeleb.length === 0, badCeleb.map((c) => c.name).join(','));
  check('portraitForName deterministic', portraitForName('Nora Blake', 'agent_1') === portraitForName('Nora Blake', 'agent_1'));
}

console.log('— Preference filter + no Aria clones on refresh —');
{
  const women = generateNpcProfiles(50, { preference: 'Women', rng: seededRng('pref-w') });
  check('preference Women => all female, matched portraits', women.every((p) => p.gender === 'Female' && isIdentityConsistent(p)));
  const men = generateNpcProfiles(50, { preference: 'Men', rng: seededRng('pref-m') });
  check('preference Men => all male, matched portraits', men.every((p) => p.gender === 'Male' && isIdentityConsistent(p)));
  const pool = generatePeople(12, { preference: 'Everyone', rng: seededRng('pool') });
  const names = new Set(pool.map((p) => p.name));
  check('pool has no duplicate names', names.size === pool.length);
  let clones = 0; const existing = [...names];
  for (let i = 0; i < 200; i++) {
    const fresh = generateNpcProfiles(1, { preference: 'Women', excludeNames: existing, rng: seededRng(`refresh-${i}`) })[0];
    if (existing.includes(fresh.name)) clones++;
    if (fresh.name === 'Aria Vance' && existing.includes('Aria Vance')) clones++;
  }
  check('200 Pass-refreshes, zero clones of existing people', clones === 0, `clones=${clones}`);
}

console.log('— Compatibility explained + seeded chemistry —');
{
  const a = npc({ values: ['Generosity', 'Adventure'], personalityTraits: ['Romantic', 'Kind'], occupation: 'Film Director', age: 27, fameXp: 2500 });
  const b1 = RelationshipEngine.compatibilityBreakdown(player, a);
  const b2 = RelationshipEngine.compatibilityBreakdown(player, a);
  check('same pair => same score/chemistry (seeded)', b1.score === b2.score && b1.chemistry === b2.chemistry);
  check('reasons shown incl. shared values + career', b1.reasons.some((r) => r.includes('Shared values')) && b1.reasons.some((r) => r.includes('Industry insider')), b1.reasons.join('|'));
  const far = npc({ id: 'far', age: 55, fameXp: 0, values: ['Faith'], personalityTraits: ['Private', 'Jealous'] });
  check('age/fame/values mismatch scores lower', RelationshipEngine.calculateCompatibility(player, far) < b1.score);
}

console.log('— Match declines are real (no guaranteed match, no Match stage) —');
{
  const statuses = new Set<string>();
  for (let i = 0; i < 300; i++) {
    const cand = generatePerson({ rng: seededRng(`cand-${i}`), preference: 'Women' });
    const res = RelationshipEngine.processMatchAttempt(player, { ...cand, orientation: 'Everyone' }, { rng: seededRng(`roll-${i}`) });
    statuses.add(res.status);
    if (res.updatedNpc.stage === 'Match') statuses.add('CORRUPT_MATCH_STAGE');
    if (res.status === 'ACCEPTED' && res.updatedNpc.stage !== 'Acquaintance') statuses.add('WRONG_STAGE');
  }
  check('multiple outcomes incl. declines', statuses.size >= 4 && [...statuses].some((s) => s !== 'ACCEPTED'), [...statuses].join(','));
  check('never the corrupted Match stage', !statuses.has('CORRUPT_MATCH_STAGE') && !statuses.has('WRONG_STAGE'));
  const married = RelationshipEngine.processMatchAttempt(player, npc(), { hasSpouse: true, rng: () => 0 });
  check('married player cannot match', married.status === 'ALREADY_DATING');
  const wrongPref = RelationshipEngine.processMatchAttempt(player, npc({ gender: 'Male', name: 'Leo Hayes', avatar: '/assets/relationships/male-01.svg' }), { rng: () => 0 });
  check('outside player preference filtered', wrongPref.status === 'NOT_INTERESTED');
  const notIntoYou = RelationshipEngine.processMatchAttempt(player, npc({ orientation: 'Women' }), { rng: () => 0 });
  check('NPC orientation respected', notIntoYou.status === 'NOT_INTERESTED');
  const career = RelationshipEngine.processMatchAttempt(player, npc({ personalityTraits: ['Career-Focused'], values: ['Generosity'], age: 27, fameXp: 2500 }), { rng: () => 0.1 });
  check('career-focused decline path', career.status === 'CAREER_FOCUSED', career.status);
}

console.log('— Stage gates: weeks + affinity + trust —');
{
  const early = npc({ stage: 'Acquaintance', relationshipLevel: 90, trustLevel: 90, weeksInCurrentStage: 0 });
  check('weeks gate blocks instant advance', !RelationshipEngine.advanceStage(player, early).success);
  const ready = npc({ stage: 'Acquaintance', relationshipLevel: 40, trustLevel: 30, weeksInCurrentStage: 3 });
  const adv = RelationshipEngine.advanceStage(player, ready);
  check('gates met => Friend', adv.success && adv.updatedNpc?.stage === 'Friend');
  const dating = npc({ stage: 'Dating', relationshipLevel: 80, trustLevel: 75, weeksInCurrentStage: 7 });
  const excl = RelationshipEngine.advanceStage(player, dating);
  check('Dating => Exclusive starts secret (choose public later)', excl.success && excl.updatedNpc?.publicStatus === 'secret');
  check('Partner cannot skip proposal', !RelationshipEngine.advanceStage(player, npc({ stage: 'Partner', relationshipLevel: 100, trustLevel: 100, weeksInCurrentStage: 99 })).success);
}

console.log('— Activities: diminishing repeats + filming conflict —');
{
  const act = { id: 'coffee', name: 'Coffee Date', category: 'CASUAL' as const, cost: 25, energyCost: 5, affinityGain: 10, trustGain: 5, timeHours: 1, description: 'Coffee.' };
  const first = RelationshipEngine.performActivity(player, npc({ stage: 'Dating', relationshipLevel: 50 }), act, { rng: () => 0.9 });
  const second = RelationshipEngine.performActivity(player, first.updatedNpc!, act, { rng: () => 0.9 });
  const gain1 = first.updatedNpc!.relationshipLevel - 50;
  const gain2 = second.updatedNpc!.relationshipLevel - first.updatedNpc!.relationshipLevel;
  check('repeat same date diminishes', gain2 < gain1, `${gain1} -> ${gain2}`);
  const tired = RelationshipEngine.performActivity({ ...player, energy: 10 }, npc({ stage: 'Dating' }), act, { filming: true });
  check('filming schedule conflict blocks low-energy date', !tired.success && /Filming/.test(tired.message));
}

console.log('— Public/secret, shipping, paparazzi —');
{
  const secret = npc({ stage: 'Exclusive', publicStatus: 'secret', relationshipLevel: 85 });
  const pub = RelationshipEngine.setPublicStatus(player, secret, 'public', 900_000);
  check('going public creates ship name + real fan buzz', pub.success && !!pub.updatedNpc?.shipName && pub.fansDelta > 0, JSON.stringify(pub));
  const nobody = RelationshipEngine.setPublicStatus({ ...player, fans: 10 }, secret, 'public', 20);
  check('no audience => no fake buzz', nobody.fansDelta === 0);
  // Paparazzi in weekly tick (rng forced low)
  const tick = RelationshipEngine.tickWeek(player, secret, { rng: () => 0.01, socialFollowers: 900_000 });
  check('secret spotted by paparazzi => public + event', tick.npc.publicStatus === 'public' && tick.events.some((e) => e.kind === 'PAPARAZZI'), tick.events.map((e) => e.kind).join(','));
  const buzz = RelationshipEngine.shippingBuzz(player, { ...secret, publicStatus: 'public' }, 900_000);
  check('shipping buzz scaled to followers', buzz.fansDelta > 0 && buzz.fansDelta < 900_000 * 0.01, String(buzz.fansDelta));
}

console.log('— Neglect, arguments, cheating, ex memory —');
{
  const neglected = npc({ stage: 'Partner', relationshipLevel: 80, trustLevel: 70, weeksInCurrentStage: 5, lastInteractionAbsWeek: absWeek(player) - 6 });
  const tick = RelationshipEngine.tickWeek(player, neglected, { rng: () => 0.99 });
  check('neglect decays affinity', tick.npc.relationshipLevel < 80 && tick.events.some((e) => e.kind === 'NEGLECT'));
  const shaky = npc({ stage: 'Exclusive', relationshipLevel: 60, trustLevel: 20, jealousy: 90, lastInteractionAbsWeek: absWeek(player) });
  const argTick = RelationshipEngine.tickWeek(player, shaky, { rng: () => 0.01 });
  check('low trust/jealousy => argument', argTick.events.some((e) => e.kind === 'ARGUMENT'));
  const doomed = npc({ stage: 'Exclusive', relationshipLevel: 40, trustLevel: 10, lastInteractionAbsWeek: absWeek(player) - 8, publicStatus: 'public' });
  // rng sequence: argument check passes first, then cheating roll
  let calls = 0; const seq = () => (++calls === 1 ? 0.99 : 0.01);
  const cheatTick = RelationshipEngine.tickWeek(player, doomed, { rng: seq });
  check('cheating discovered => ex, hostile, no rekindle', cheatTick.npc.isEx === true && cheatTick.npc.exMemory?.canRekindle === false, cheatTick.events.map((e) => e.kind).join(','));
  const breakup = RelationshipEngine.processBreakup(player, npc({ stage: 'Partner' }), 'Personal Differences');
  check('breakup creates ex with memory', breakup.updatedNpc.isEx === true && !!breakup.updatedNpc.exMemory);
  const rekindle = RelationshipEngine.rekindle(player, breakup.updatedNpc, { rng: () => 0.1 });
  check('amicable ex can rekindle', rekindle.success && rekindle.updatedNpc?.stage === 'Acquaintance');
  const hostile = RelationshipEngine.rekindle(player, cheatTick.npc, { rng: () => 0.1 });
  check('hostile ex refuses rekindle', !hostile.success);
  const marriedBreakup = RelationshipEngine.processBreakup(player, npc({ stage: 'Married' }), 'Done');
  check('married breakup blocked (divorce instead)', marriedBreakup.updatedNpc.stage === 'Married');
}

console.log('— Proposal / wedding gates, one spouse —');
{
  const partner = npc({ stage: 'Partner', relationshipLevel: 90, trustLevel: 85, weeksInCurrentStage: 3, prenupTerms: prenup('AGREED') });
  check('proposal weeks gate', !RelationshipEngine.evaluateProposal(player, partner, 50000).accepted);
  const readyPartner = { ...partner, weeksInCurrentStage: 10, togetherSinceAbsWeek: absWeek(player) - 60 };
  check('proposal accepted when gates met', RelationshipEngine.evaluateProposal(player, readyPartner, 50000).accepted);
  check('no prenup decision => delayed', !RelationshipEngine.evaluateProposal(player, { ...readyPartner, prenupTerms: undefined }, 50000).accepted);
  check('skipped prenup allowed (risky)', RelationshipEngine.evaluateProposal(player, { ...readyPartner, prenupTerms: prenup('SKIPPED', false) }, 50000).accepted);
  check('already married => rejected', !RelationshipEngine.evaluateProposal(player, readyPartner, 50000, { hasSpouse: true }).accepted);
  const engaged = npc({ stage: 'Engaged', weeksInCurrentStage: 2, publicStatus: 'public', relationshipLevel: 95, togetherSinceAbsWeek: absWeek(player) - 110 });
  check('wedding planning gate', !RelationshipEngine.hostWedding(player, engaged, 'Beach').success);
  const wedding = RelationshipEngine.hostWedding(player, { ...engaged, weeksInCurrentStage: 6 }, 'Luxury Hotel', { socialFollowers: 900_000 });
  check('wedding costs venue + fan buzz', wedding.success && wedding.updatedPlayer!.money === player.money - 50000 && wedding.fansDelta > 0);
  check('second spouse blocked', !RelationshipEngine.hostWedding(player, { ...engaged, weeksInCurrentStage: 6 }, 'Beach', { hasSpouse: true }).success);
}

console.log('— Pregnancy → birth, kid aging/school/nepo, family money —');
{
  const spouse = npc({ stage: 'Married', relationshipLevel: 95, publicStatus: 'public', weeklyIncome: 4000 });
  check('no instant child for unmarried', !RelationshipEngine.tryConceive(player, npc({ stage: 'Partner' }), 'Kid', 'Female', { rng: () => 0 }).success);
  const conceived = RelationshipEngine.tryConceive(player, spouse, 'Nova', 'Female', { rng: () => 0 });
  check('conception starts 36-40wk pregnancy', conceived.success && conceived.updatedNpc!.pregnancy!.totalWeeks >= 36 && conceived.updatedNpc!.pregnancy!.totalWeeks <= 40);
  let cur = conceived.updatedNpc!; let born = null as any; let weeks = 0;
  while (!born && weeks < 45) { const r = RelationshipEngine.advancePregnancy(player, cur); cur = r.updatedNpc; born = r.bornChild; weeks++; }
  check('birth after countdown, named child', !!born && born.name === 'Nova' && cur.children?.length === 1, `weeks=${weeks}`);
  const kid = { ...born, birthYear: player.dateYear - 7, birthWeek: 1, age: 0 };
  check('child age computed from birth date', RelationshipEngine.childAge(kid, player) === 7);
  const agedTick = RelationshipEngine.tickWeek(player, { ...spouse, children: [kid] }, { rng: () => 0.99 });
  check('weekly tick ages kid + school effects', agedTick.npc.children![0].age === 7 && (agedTick.npc.children![0].actingInterest ?? 0) > (kid.actingInterest ?? 0));
  check('university blocked under 18', !RelationshipEngine.setChildSchool({ ...kid, age: 7 }, 'University').success);
  const privateSchool = RelationshipEngine.setChildSchool({ ...kid, age: 7 }, 'Private School');
  check('school choice sets real weekly cost', privateSchool.success && SCHOOL_WEEKLY_COST['Private School'] === 650);
  const econ = RelationshipEngine.familyWeeklyEconomics({ ...spouse, children: [{ ...kid, age: 7, schoolType: 'Private School' }] });
  check('family economics: spouse income - household - school', econ.moneyDelta === 2000 - 350 - 650, JSON.stringify(econ));
  const teen = { ...kid, age: 16, actingInterest: 60, nepoAdvantage: 40 };
  const teenTick = RelationshipEngine.tickWeek({ ...player, dateYear: player.dateYear + 9 }, { ...spouse, children: [teen] }, { rng: () => 0.99 });
  check('grown kid nepo/acting tracked', (teenTick.npc.children![0].nepoAdvantage ?? 0) >= 40);
}

console.log('— Divorce: prenup vs no prenup settlement (real money) —');
{
  const kid = { id: 'c1', name: 'Nova', gender: 'Female' as const, age: 5, schoolType: 'Public School' as const, personality: 'Creative', birthYear: 2022, birthWeek: 1 };
  const noPrenup = npc({ stage: 'Married', publicStatus: 'public', prenupTerms: prenup('SKIPPED', false), children: [kid] });
  const div1 = RelationshipEngine.processDivorce(player, noPrenup, { assets: 2_000_000, socialFollowers: 900_000 });
  check('no prenup => ~50% settlement', div1.success && div1.settlement === 1_000_000, String(div1.settlement));
  check('custody shared + child support weekly', div1.childSupportWeekly > 0 && div1.updatedNpc!.children![0].custody === 'shared');
  check('settlement deducted from player money', div1.updatedPlayer!.money === player.money - div1.settlement);
  check('public divorce costs fans', div1.fansDelta < 0);
  const withPrenup = npc({ stage: 'Married', publicStatus: 'public', prenupTerms: prenup('AGREED', true), children: [kid] });
  const div2 = RelationshipEngine.processDivorce(player, withPrenup, { assets: 2_000_000 });
  check('agreed prenup protects most assets', div2.settlement < div1.settlement * 0.3, `${div2.settlement} vs ${div1.settlement}`);
  check('ex-spouse memory, cannot instantly rekindle', div2.updatedNpc!.isEx === true && div2.updatedNpc!.exMemory?.wasMarried === true);
  const supportTick = RelationshipEngine.tickWeek(player, div1.updatedNpc!, { rng: () => 0.99 });
  check('child support charged weekly after divorce', supportTick.moneyDelta <= -div1.childSupportWeekly, String(supportTick.moneyDelta));
}

console.log('— Co-star romance —');
{
  // Find a high-chemistry co-star deterministically
  let coStar = npc({ occupation: 'Actor' });
  for (let i = 0; i < 200 && RelationshipEngine.chemistry(player, coStar) < 70; i++) {
    coStar = { ...generatePerson({ rng: seededRng(`costar-${i}`), gender: 'Female', occupation: 'Actor' }), orientation: 'Everyone' };
  }
  const cs = RelationshipEngine.coStarTick(player, coStar, 'Midnight Reel', { rng: () => 0.1, socialFollowers: 900_000 });
  check('co-star chemistry builds affinity + movie buzz', cs.npc.relationshipLevel > coStar.relationshipLevel && cs.buzzDelta > 0, `chem=${RelationshipEngine.chemistry(player, coStar)} buzz=${cs.buzzDelta}`);
  const drama = RelationshipEngine.coStarTick(player, coStar, 'Midnight Reel', { rng: () => 0.01, hasPartner: true });
  check('partnered player => on-set drama risk', drama.event?.kind === 'COSTAR_DRAMA' && drama.buzzDelta < 0);
}

console.log('— Migration repair: progress kept, clones deduped, stages fixed —');
{
  const legacy = npc({
    name: 'Sebastian Cole', gender: 'Male', avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?w=300',
    stage: 'Match' as any, relationshipLevel: 77, trustLevel: 66,
    children: [{ id: 'c9', name: 'Kai', gender: 'Male', age: 3, schoolType: 'Public School', personality: 'Calm', birthYear: 2024, birthWeek: 5 }],
  });
  const repaired = repairNpcIdentity(legacy);
  check('portrait repaired, progress/children kept', portraitGender(repaired.avatar) === 'Male' && repaired.relationshipLevel === 77 && repaired.children?.length === 1);
  check('corrupt Match stage repaired to Acquaintance', repaired.stage === 'Acquaintance');
  const clones = Array.from({ length: 4 }, (_, i) => npc({ id: `clone-${i}`, name: 'Aria Vance', stage: 'Stranger' }));
  const roster = repairRoster(clones, 'Women');
  check('Aria clones deduped to unique people', new Set(roster.map((r) => r.name)).size === 4, roster.map((r) => r.name).join(','));
  check('repaired roster all identity-consistent', roster.every((r) => isIdentityConsistent(r)));
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
