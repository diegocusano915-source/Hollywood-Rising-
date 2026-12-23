/** Roadmap 3 #4 relationship rebuild tests. Run: npx tsx scripts/test-roadmap3-4.ts */
import * as fs from 'fs';
import * as path from 'path';
import { generatePerson, seededRng, isIdentityConsistent } from '../src/services/personGeneratorService';
import { RelationshipEngine, absWeek, MAX_CHILDREN } from '../src/services/relationshipService';
import type { NpcProfile, Player } from '../src/types/game';

let passed = 0; let failed = 0;
const check = (name: string, cond: boolean, detail = '') => {
  if (cond) { passed++; console.log(`  ✓ ${name}`); } else { failed++; console.log(`  ✗ ${name} ${detail}`); }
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
  ...generatePerson({ rng: seededRng('r34-npc'), gender: 'Female' }),
  stage: 'Stranger', relationshipLevel: 0, trustLevel: 30, weeksInCurrentStage: 0,
  orientation: 'Everyone', ...over,
});
const prenup = (status: any) => ({ protectCash: true, protectSavings: true, protectBusinesses: true, protectRealEstate: true, protectInvestments: true, protectRoyalties: true, protectLuxuryAssets: true, protectFutureEarnings: true, protectInheritance: true, protectDebtResponsibility: true, status });

console.log('— NPC pictures exist on disk, gender-matched —');
{
  const dir = path.join(process.cwd(), 'public/assets/relationships');
  const files = fs.readdirSync(dir);
  check('24 portrait files', files.length === 24, files.join(','));
  check('all real Pexels photos embedded (JPEG data URI, offline)', files.every((f) => {
    const s = fs.readFileSync(path.join(dir, f), 'utf8');
    return fs.statSync(path.join(dir, f)).size > 15000 && s.includes('<svg')
      && s.includes('data:image/jpeg;base64,') && s.includes('Pexels License');
  }));
  const credits = fs.readFileSync(path.join(process.cwd(), 'NPC-PHOTO-CREDITS.md'), 'utf8');
  check('photo credits list all 24 Pexels sources', files.every((f) => credits.includes(f)) && (credits.match(/pexels\.com\/photo\//g) || []).length === 24);
  const people = Array.from({ length: 200 }, (_, i) => generatePerson({ rng: seededRng(`pic-${i}`) }));
  check('generated portraits exist + identity consistent', people.every((p) => isIdentityConsistent(p) && fs.existsSync(path.join(process.cwd(), 'public', p.avatar))));
}

console.log('— Super Like + messaging thread —');
{
  let plain = 0; let supered = 0;
  for (let i = 0; i < 200; i++) {
    const cand = { ...generatePerson({ rng: seededRng(`sl-${i}`), preference: 'Women' }), orientation: 'Everyone' as const };
    if (RelationshipEngine.processMatchAttempt(player, cand, { rng: seededRng(`slr-${i}`) }).status === 'ACCEPTED') plain++;
    if (RelationshipEngine.processMatchAttempt(player, cand, { rng: seededRng(`slr-${i}`), superLike: true }).status === 'ACCEPTED') supered++;
  }
  check('super like raises match rate', supered > plain, `${plain} -> ${supered}`);
  const matched = RelationshipEngine.processMatchAttempt(player, npc({ relationshipLevel: 0 }), { rng: () => 0.01, superLike: true });
  // force accepted path check via messages when accepted, else retry seeds
  let acc = matched;
  for (let i = 0; acc.status !== 'ACCEPTED' && i < 50; i++) {
    acc = RelationshipEngine.processMatchAttempt(player, { ...generatePerson({ rng: seededRng(`acc-${i}`), preference: 'Women' }), orientation: 'Everyone' }, { rng: seededRng(`accr-${i}`), superLike: true });
  }
  check('match seeds opening message + togetherSince', acc.status === 'ACCEPTED' && (acc.updatedNpc.messages?.length || 0) >= 1 && acc.updatedNpc.togetherSinceAbsWeek === absWeek(player));
  const chat = RelationshipEngine.sendMessage(player, acc.updatedNpc, 'Coffee this week?');
  check('sendMessage appends player+reply', (chat.updatedNpc.messages?.length || 0) >= 3 && chat.reply.length > 3);
  check('boyfriend/girlfriend label', RelationshipEngine.stageLabel(npc({ stage: 'Exclusive', gender: 'Female' })) === 'Girlfriend'
    && RelationshipEngine.stageLabel(npc({ stage: 'Partner', gender: 'Male', name: 'Leo Hayes', avatar: '/assets/relationships/male-01.svg' })) === 'Boyfriend');
}

console.log('— Timeline: engaged ~1yr, married ~2yr, kids ~1yr married max 5 —');
{
  const young = npc({ stage: 'Partner', relationshipLevel: 95, trustLevel: 90, weeksInCurrentStage: 20, prenupTerms: prenup('AGREED'), togetherSinceAbsWeek: absWeek(player) - 30 });
  check('proposal blocked before 1 year together', !RelationshipEngine.evaluateProposal(player, young, 50000).accepted);
  const ready = { ...young, togetherSinceAbsWeek: absWeek(player) - 60 };
  check('proposal allowed after 1 year', RelationshipEngine.evaluateProposal(player, ready, 50000).accepted);
  const engagedYoung = npc({ stage: 'Engaged', weeksInCurrentStage: 10, publicStatus: 'public', togetherSinceAbsWeek: absWeek(player) - 70 });
  check('wedding blocked before 2 years together', !RelationshipEngine.hostWedding(player, engagedYoung, 'Beach').success);
  const plan = { hall: 'Beverly Ballroom', reception: 'Classic Banquet', guestsInvited: 120, ringStyle: 'Diamond Solitaire', dressStyle: 'Designer Couture', giftRegistry: 'Home & Living' };
  const cost = RelationshipEngine.weddingPlanCost(plan);
  check('wedding plan cost = hall+reception+dress', cost === 35000 + 280 * 120 + 40000, String(cost));
  const wed = RelationshipEngine.hostWedding(player, { ...engagedYoung, togetherSinceAbsWeek: absWeek(player) - 110 }, 'Luxury Hotel', { plan, rng: () => 0.5, socialFollowers: 900_000 });
  check('wedding with planner: guests+gifts+marriedAbsWeek', wed.success && (wed.updatedNpc!.weddingPlan?.guestsAttended || 0) > 0 && (wed.updatedNpc!.weddingPlan?.giftsReceived || 0) > 0 && wed.updatedNpc!.marriedAbsWeek === absWeek(player), wed.message);
  const newlywed = { ...wed.updatedNpc! };
  check('kids blocked in first year of marriage', !RelationshipEngine.tryConceive(player, newlywed, 'Nova', 'Female', { rng: () => 0 }).success);
  const settled = { ...newlywed, marriedAbsWeek: absWeek(player) - 60 };
  check('kids allowed after 1 year married', RelationshipEngine.tryConceive(player, settled, 'Nova', 'Female', { rng: () => 0 }).success);
  const five = { ...settled, children: Array.from({ length: MAX_CHILDREN }, (_, i) => ({ id: `c${i}`, name: `Kid${i}`, gender: 'Female' as const, age: 3, schoolType: 'Public School' as const, personality: 'Calm', birthYear: 2024, birthWeek: 1 })) };
  check('max 5 children enforced', !RelationshipEngine.tryConceive(player, five, 'Sixth', 'Male', { rng: () => 0 }).success);
}

console.log('— Partner career weekly, jealousy, power couple —');
{
  const partner = npc({ stage: 'Partner', publicStatus: 'public', relationshipLevel: 90, trustLevel: 85, fameXp: 2000, careerLevel: 50, jealousy: 40, lastInteractionAbsWeek: absWeek(player), shipName: 'PeSo' });
  let careerMoved = false; let powerCouple = false;
  for (let i = 0; i < 60; i++) {
    const tick = RelationshipEngine.tickWeek(player, partner, { rng: seededRng(`pc-${i}`), socialFollowers: 900_000 });
    if (tick.npc.careerLevel !== 50 || tick.events.some((e) => e.kind === 'PARTNER_CAREER')) careerMoved = true;
    if (tick.events.some((e) => e.kind === 'POWER_COUPLE')) powerCouple = true;
  }
  check('partner career moves weekly', careerMoved);
  check('power-couple buzz fires for famous public pair', powerCouple);
  const neglected = RelationshipEngine.tickWeek(player, { ...partner, lastInteractionAbsWeek: absWeek(player) - 5 }, { rng: () => 0.99 });
  check('jealousy rises with neglect', (neglected.npc.jealousy || 0) > 40);
}

console.log('— Dynasty: invisible death 80-95, will, fight, heir takeover —');
{
  const dyn = RelationshipEngine.ensureDynasty(player);
  check('death age seeded 80-95, stable', dyn.deathAge >= 80 && dyn.deathAge <= 95 && RelationshipEngine.ensureDynasty(player).deathAge === dyn.deathAge);
  const kid = (id: string, name: string, age: number) => ({ id, name, gender: 'Female' as const, age, schoolType: 'Private School' as const, personality: 'Creative', birthYear: player.dateYear - age, birthWeek: 1, actingInterest: 60, nepoAdvantage: 40 });
  const spouse = npc({ stage: 'Married', children: [kid('k1', 'Nova Star', 25), kid('k2', 'Luna Star', 22)] });
  const old: Player = { ...player, age: 90, dynasty: { generation: 1, deathAge: 88 } };
  check('alive before death age => no succession', RelationshipEngine.checkSuccession({ ...old, age: 80 }, [spouse]) === null);
  const fight = RelationshipEngine.checkSuccession(old, [spouse])!;
  check('no will + 2 kids => property fight, heir takes over', fight.heirName === 'Nova Star' && /fought over the property/.test(fight.message) && fight.updatedPlayer.firstName === 'Nova' && fight.updatedPlayer.dynasty?.generation === 2);
  check('ancestors + siblings recorded, spouse no longer spouse', (fight.updatedPlayer.dynasty?.ancestors?.length || 0) === 1 && fight.updatedRelationships[0].stage !== 'Married');
  const will = RelationshipEngine.finalizeWill(old, 'k2', { k1: 40, k2: 60 });
  check('finalize will costs lawyer fee', will.success && will.updatedPlayer!.money === old.money - 5000 && will.updatedPlayer!.dynasty?.willFinalized === true);
  check('shares must total 100', !RelationshipEngine.finalizeWill(old, 'k2', { k1: 10 }).success);
  const smooth = RelationshipEngine.checkSuccession(will.updatedPlayer!, [spouse])!;
  check('finalized will => chosen heir, no fight, more inherited', smooth.heirName === 'Luna Star' && !/fought/.test(smooth.message) && smooth.updatedPlayer.money > fight.updatedPlayer.money);
  const noHeir = RelationshipEngine.checkSuccession(old, [npc({ stage: 'Married', children: [] })])!;
  check('no heir => dynasty ends honestly', noHeir.updatedPlayer.dynasty?.ended === true);
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
