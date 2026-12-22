import {
  tierForPlayer, weeklyPayFor, conflictCheck, makeOffer, signDeal, doDeliverable,
  buyoutCost, buyoutDeal, processDealsWeek, migrateSponsorships, ENDORSEMENT_CATALOG,
} from '../src/services/endorsementEngine';
import { BrandDealOffer } from '../src/types/representation';

let pass = 0, fail = 0;
const ok = (c: boolean, n: string) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };
const ctx = (over: any = {}) => ({ fameXp: 2000, fans: 200000, reputation: 80, absWeek: 100, rng: () => 0.1, ...over });

// Tiers earned by fame/fans/rep, pay scales with audience
ok(tierForPlayer(0, 0, 50) === 'Local', 'unknown is Local tier');
ok(tierForPlayer(2000, 200000, 80) === 'Luxury', 'famous = Luxury tier');
ok(tierForPlayer(5000, 2000000, 90) === 'Global', 'mega = Global tier');
ok(weeklyPayFor('National', ctx({ fans: 1000000 })) > weeklyPayFor('National', ctx({ fans: 10000 })), 'pay scales with fans');

// Sign + category exclusivity
const deals: BrandDealOffer[] = [];
const nike = makeOffer({ brandName: 'Nike Athletics', brandCategory: 'Athletics', tier: 'National', deliverables: 'posts' }, ctx());
deals.push(nike);
const signed = signDeal(deals, nike.id, ctx());
ok(signed.success && signed.signingBonusDue === nike.signingBonus && nike.status === 'ACTIVE', 'sign pays signing bonus');
const adidas = makeOffer({ brandName: 'Adidas', brandCategory: 'Athletics', tier: 'National', deliverables: 'posts' }, ctx());
deals.push(adidas);
ok(conflictCheck(deals, adidas).blocked, 'rival same category blocked');
ok(!signDeal(deals, adidas.id, ctx()).success, 'cannot sign rival while exclusive');
const rolex = makeOffer({ brandName: 'Rolex Geneva', brandCategory: 'Luxury Watch', tier: 'Luxury', deliverables: 'red carpet' }, ctx());
deals.push(rolex);
ok(signDeal(deals, rolex.id, ctx()).success, 'different category signs fine');
const nike2 = makeOffer({ brandName: 'Nike Athletics', brandCategory: 'Athletics', tier: 'National', deliverables: 'posts' }, ctx());
ok(conflictCheck(deals, nike2).blocked, 'same brand duplicate blocked');

// Gates
const apple = makeOffer({ brandName: 'Apple Vision', brandCategory: 'Tech', tier: 'Global', deliverables: 'campaign' }, ctx());
const poor: BrandDealOffer[] = [apple];
ok(!signDeal(poor, apple.id, ctx({ fameXp: 10, fans: 10, reputation: 10 })).success, 'Global gate blocks unknown');

// Weekly pay + fan bonus once
nike.deliverableDueAbsWeek = 999; rolex.deliverableDueAbsWeek = 999;
const before = nike.weeksRemaining;
let tick = processDealsWeek(deals, ctx({ absWeek: 101, fans: 10000000 }));
ok(tick.earnings >= nike.weeklyPayment + rolex.weeklyPayment, 'weekly pay both deals');
ok(nike.bonusPaid === true && tick.notifications.some(n => n.includes('fan bonus')), 'fan bonus paid at target');
tick = processDealsWeek(deals, ctx({ absWeek: 102, fans: 10000000 }));
ok(!tick.notifications.some(n => n.includes('fan bonus')), 'fan bonus only once');
ok(nike.weeksRemaining === before - 2, 'term counts down');

// Deliverables: do them, miss them, breach at 3
const d2: BrandDealOffer[] = [];
const bev = makeOffer({ brandName: 'Perrier', brandCategory: 'Beverage', tier: 'National', termWeeks: 52, deliverables: 'posts' }, ctx());
d2.push(bev); signDeal(d2, bev.id, ctx({ absWeek: 100 }));
ok(doDeliverable(d2, bev.id).success && doDeliverable(d2, bev.id).success, 'deliverables done');
ok(!doDeliverable(d2, bev.id).success, 'no extra deliverable credit');
tick = processDealsWeek(d2, ctx({ absWeek: 104 }));
ok((bev.missedDeliverables || 0) === 0, 'done month not missed');
for (let m = 0; m < 3; m++) tick = processDealsWeek(d2, ctx({ absWeek: 108 + m * 4 }));
ok(bev.status === 'TERMINATED' && tick.expenses > 0, '3 missed months = breach termination + penalty');

// Morals clause: pause, halve, terminate + clawback
const d3: BrandDealOffer[] = [];
const lux = makeOffer({ brandName: 'Porsche', brandCategory: 'Automotive', tier: 'Luxury', termWeeks: 52, deliverables: 'ads' }, ctx());
d3.push(lux); signDeal(d3, lux.id, ctx());
lux.deliverableDueAbsWeek = 999;
tick = processDealsWeek(d3, ctx({ absWeek: 101, scandalSeverity: 'MODERATE' }));
ok(tick.earnings === Math.round(lux.weeklyPayment / 2), 'MODERATE scandal halves pay');
tick = processDealsWeek(d3, ctx({ absWeek: 102, scandalSeverity: 'CRITICAL' }));
ok(tick.earnings === 0 && lux.status === 'ACTIVE', 'CRITICAL pauses pay');
processDealsWeek(d3, ctx({ absWeek: 103, scandalSeverity: 'CRITICAL' }));
tick = processDealsWeek(d3, ctx({ absWeek: 104, scandalSeverity: 'CRITICAL' }));
ok(lux.status === 'TERMINATED' && tick.expenses === Math.round((lux.signingBonus || 0) / 2), '3 paused weeks terminates + clawback');

// Expiry: renewal + poach, exclusivity forces a choice
const d4: BrandDealOffer[] = [];
const fash = makeOffer({ brandName: 'Gucci', brandCategory: 'Fashion', tier: 'National', termWeeks: 1, deliverables: 'shows' }, ctx());
d4.push(fash); signDeal(d4, fash.id, ctx()); fash.deliverableDueAbsWeek = 999;
tick = processDealsWeek(d4, ctx({ absWeek: 101 }));
ok(fash.status === 'COMPLETED', 'term completes');
const renewal = tick.newOffers.find(o => o.isRenewal); const poach = tick.newOffers.find(o => o.isPoach);
ok(!!renewal && renewal.brandName === 'Gucci', 'renewal offer from same brand');
ok(!!poach && poach.brandName !== 'Gucci' && poach.weeklyPayment > (renewal?.weeklyPayment || 0), 'rival poach pays more');
d4.push(...tick.newOffers);
ok(signDeal(d4, poach!.id, ctx({ absWeek: 102 })).success, 'poach can be signed after expiry');
ok(!signDeal(d4, renewal!.id, ctx({ absWeek: 102 })).success, 'renewal then blocked by poach exclusivity');

// Buyout frees category, costs 60% remaining
const cost = buyoutCost(poach!);
ok(cost === Math.round(poach!.weeklyPayment * poach!.weeksRemaining * 0.6), 'buyout = 60% remaining');
ok(!buyoutDeal(d4, poach!.id, 10).success, 'buyout needs money');
ok(buyoutDeal(d4, poach!.id, cost).success && poach!.status === 'TERMINATED', 'buyout terminates');
ok(signDeal(d4, renewal!.id, ctx({ absWeek: 103 })).success, 'category free after buyout');

// Over-endorsement reputation + luxury block
const d5: BrandDealOffer[] = [];
for (const name of ['Bistro', 'Cafe', 'Diner']) {
  const o = makeOffer({ brandName: name, brandCategory: 'Beverage', tier: 'Local', deliverables: 'tag' }, ctx());
  o.brandCategory = (['Beverage', 'Fashion', 'Beauty'] as const)[d5.length];
  d5.push(o); signDeal(d5, o.id, ctx({ fameXp: 0, fans: 0, reputation: 50 }));
  o.deliverableDueAbsWeek = 999;
}
tick = processDealsWeek(d5, ctx({ absWeek: 101 }));
ok(tick.reputationDelta === -1, 'famous + 3 cheap deals hurts reputation');
ok(conflictCheck(d5, { brandName: 'Rolex Geneva', brandCategory: 'Luxury Watch', tier: 'Luxury' }).blocked, 'luxury blocked by cheap roster');

// Sponsorship migration into one system
const migrated: BrandDealOffer[] = [];
const n = migrateSponsorships(migrated, [{ id: 'sp1', sponsorName: 'Nike Worldwide', category: 'Sports Brands', annualValue: 52000, weeklyValue: 1000, perksDescription: 'shoes', requiredFameXp: 800, requiredMoviesCount: 5, status: 'ACTIVE', weeksRemaining: 30 } as any]);
ok(n === 1 && migrated[0].kind === 'SPONSORSHIP' && migrated[0].brandCategory === 'Athletics' && migrated[0].status === 'ACTIVE', 'sponsorship migrates to deals');
ok(migrateSponsorships(migrated, [{ id: 'sp1' } as any]) === 0, 'migration idempotent');
migrated[0].deliverableDueAbsWeek = 999;
tick = processDealsWeek(migrated, ctx({ absWeek: 101 }));
ok(tick.earnings === 1000, 'migrated sponsorship pays through deals tick');

// Catalog sanity
ok(ENDORSEMENT_CATALOG.length >= 8 && new Set(ENDORSEMENT_CATALOG.map(c => c.brandCategory)).size >= 6, 'catalog spans categories/tiers');

console.log(`endorsements: ${pass} pass, ${fail} fail`);
if (fail) process.exit(1);
