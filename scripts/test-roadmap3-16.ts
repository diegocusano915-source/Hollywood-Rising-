import * as V from '../src/services/venturesEngine';
import { seededRng } from '../src/services/empireRealisticService';
let pass = 0, fail = 0;
const ok = (c: boolean, name: string) => { c ? pass++ : fail++; console.log(`${c ? '✓' : '✗ FAIL'} ${name}`); };
const ctx: any = { fameXp: 800, fans: 500000, publicReputation: 70, scandal: 'NONE' };

// Catalogs per Peter
ok(Object.keys(V.RESTAURANT_CUISINES).length === 8, '8 cuisines');
ok(Object.values(V.RESTAURANT_CUISINES).every((m) => m.length >= 12 && m.length <= 20), 'every menu 12-20 items');
const cats = V.FASHION_LINES.map((l) => l.category);
for (const c of ['Clothes', 'Wristwatches', 'Eyeglasses', 'Shoes', 'Bags', 'Perfume']) ok(cats.includes(c), `fashion line: ${c}`);
ok(V.TECH_APP_TYPES.length >= 10 && V.TECH_APP_TYPES.length <= 15, `tech app types 10-15 (${V.TECH_APP_TYPES.length})`);
ok(V.GYM_TYPES.length >= 5, 'gym types');

// Launch each kind: player funds, detail present, staff duties
for (const [kind, sub] of [['RESTAURANT', 'Italian'], ['FASHION', 'Luxury Couture'], ['TECH', 'Fitness Coach'], ['GYM', 'Luxury Wellness Club']] as const) {
  const b = V.launchCommercialVenture(kind as any, sub, 'TestCo', 400000, 1, 2026, seededRng(kind));
  ok(!!b.venture && b.venture.kind === kind && b.cashPool === 200000 && b.venture.fundingInjected === 400000, `${kind} launch funded, half operating cash`);
  ok(b.venture!.staffRoles.length === 4 && b.venture!.staffRoles.every((s) => s.duty.length > 15), `${kind} staff roles with duties`);
  ok(b.venture!.items.length >= 4, `${kind} line items (${b.venture!.items.length})`);
}
const rest = V.launchCommercialVenture('RESTAURANT', 'Japanese', 'Sushi Peter', 400000, 1, 2026, seededRng('r'));
ok(rest.venture!.items.length === 16 && !!rest.venture!.chefQuality && !!rest.venture!.seats, 'restaurant 16-item menu + chef + seats');

// Manager candidates deterministic, hire/fire severance, manager lifts demand
const c1 = V.managerCandidates(rest); const c2 = V.managerCandidates(rest);
ok(c1.length === 3 && c1[0].name === c2[0].name && c1[2].quality > c1[0].quality, 'manager candidates deterministic, quality ladder');
ok(V.managerFactor(rest) < 1, 'no manager = demand penalty');
let managed = V.hireManager(rest, c1[2], 100);
ok(V.managerFactor(managed) > 1.1, 'top manager lifts demand');
ok(V.fireManagerSeverance(managed) === c1[2].weeklyWage * 2 && !V.fireManager(managed).venture!.manager, 'fire manager = 2wk severance');

// Weekly: profit DIRECT to bank, cash pool untouched on profit
let b: any = managed; let totalDraw = 0; let sawProfit = false;
for (let w = 0; w < 12; w++) {
  const before = b.cashPool;
  const r = V.ventureWeek(b, ctx, seededRng(`wk${w}`));
  if (r.profit > 0) { sawProfit = true; ok(r.ownerDraw === r.profit && r.business.cashPool === before, `wk${w} profit direct to bank, cash untouched`); }
  else ok(r.ownerDraw === 0 && r.business.cashPool === before + r.profit, `wk${w} loss eats operating cash`);
  totalDraw += r.ownerDraw; b = r.business;
}
ok(sawProfit && totalDraw > 0 && b.venture.lifetimeToBank === totalDraw, 'lifetime to bank tracked');
ok(b.customersLastWeek > 0 && b.venture.reviewsCount > 0 && b.venture.lastReview.length > 10, 'customers + reviews move weekly');
ok(b.venture.items.some((i: any) => i.soldLastWeek > 0 && i.revenueLastWeek > 0), 'menu items sell with revenue');

// Tech users/subscribers move; gym members move; fashion trend decays
let tech: any = V.hireManager(V.launchCommercialVenture('TECH', 'Dating', 'HeartBeat', 1000000, 1, 2026, seededRng('t')), V.managerCandidates(V.launchCommercialVenture('TECH', 'Dating', 'x', 1, 1, 2026))[2], 1);
const u0 = tech.venture.users;
for (let w = 0; w < 8; w++) tech = V.ventureWeek(tech, ctx, seededRng(`tw${w}`)).business;
ok(tech.venture.users !== u0 && tech.venture.subscribers > 0 && tech.venture.downloadsLastWeek >= 0, `tech users ${u0} -> ${tech.venture.users}, subs ${tech.venture.subscribers}`);
let gym: any = V.launchCommercialVenture('GYM', 'Strength & Iron Gym', 'Iron Peter', 400000, 1, 2026, seededRng('g'));
const m0 = gym.venture.members;
for (let w = 0; w < 8; w++) gym = V.ventureWeek(gym, ctx, seededRng(`gw${w}`)).business;
ok(gym.venture.members !== m0 && gym.venture.equipmentCondition < 100, `gym members ${m0} -> ${gym.venture.members}, equipment wears`);
let fash: any = V.launchCommercialVenture('FASHION', 'Streetwear Label', 'Peter Street', 400000, 1, 2026, seededRng('f'));
for (let w = 0; w < 6; w++) fash = V.ventureWeek(fash, ctx, seededRng(`fw${w}`)).business;
ok(fash.venture.trendHeat < 70 && fash.venture.collectionWeek === 6, 'fashion trend heat decays, collection ages');

// Actions
const nc = V.ventureAction(fash, 'NEW_COLLECTION');
ok(nc.cost === V.ACTION_COSTS.newCollection && nc.business.venture!.trendHeat === 88 && nc.business.venture!.collectionWeek === 0, 'new collection resets trend');
const up = V.ventureAction(tech, 'APP_UPDATE');
ok(up.business.venture!.appVersion === 2 && up.business.venture!.churnPct < tech.venture.churnPct, 'app update cuts churn');
const eq = V.ventureAction(gym, 'EQUIPMENT_UPGRADE');
ok(eq.business.venture!.equipmentCondition === 100 && eq.business.venture!.equipmentLevel === 3, 'equipment upgrade restores condition');
const chef = V.ventureAction(rest, 'CHEF_UPGRADE');
ok(chef.business.venture!.chefQuality > rest.venture!.chefQuality, 'star chef raises quality');

// Inject + expand/franchise scaling cost
const inj = V.injectFunds(rest, 250000);
ok(inj.cashPool === rest.cashPool + 250000 && inj.venture!.fundingInjected === 650000, 'inject funds tracked');
const e1 = V.expandCost(rest); const expanded = V.expandVenture(rest);
ok(expanded.venture!.franchiseCount === 2 && expanded.branches!.length === 2 && V.expandCost(expanded) > e1, 'franchise adds location, next costs more');
ok(expanded.venture!.staffRoles[0].count > rest.venture!.staffRoles[0].count, 'expansion hires more staff');

// Fail risk: no manager, luxury prices, scandal, thin cash -> distress/bankrupt
let doomed: any = V.launchCommercialVenture('RESTAURANT', 'French', 'Doomed', 120000, 1, 2026, seededRng('d'));
doomed = { ...doomed, cashPool: 5000, venture: { ...doomed.venture, priceLevel: 1.6 } };
const badCtx: any = { fameXp: 0, fans: 0, publicReputation: 20, scandal: 'CRITICAL' };
let weeks = 0;
while (doomed.status !== 'Bankrupt' && weeks < 30) { doomed = V.ventureWeek(doomed, badCtx, seededRng(`dw${weeks}`)).business; weeks++; }
ok(doomed.status === 'Bankrupt' && doomed.totalValuation === 0, `fail risk real: bankrupt in ${weeks} weeks`);
ok(V.sellQuote(doomed) === 0 && V.sellQuote(managed) > 0, 'sell quote: bankrupt 0, live venture pays');

// Legacy migration into detail
const legacy: any = { id: 'old1', name: 'Old Eats', industry: 'Gourmet Restaurant Chain', totalValuation: 300000, foundedWeek: 1, foundedYear: 2026, branches: [] };
ok(V.ensureVentureDetail(legacy).venture?.kind === 'RESTAURANT', 'legacy restaurant migrates to detailed venture');
const legacyGym: any = { ...legacy, id: 'old2', industry: 'Fitness & Gym Franchise' };
ok(V.ensureVentureDetail(legacyGym).venture?.kind === 'GYM', 'legacy gym migrates');
const legacyOther: any = { ...legacy, id: 'old3', industry: 'Interactive Theme Park' };
ok(!V.ensureVentureDetail(legacyOther).venture, 'other industries stay generic');

console.log(`\n${pass}/${pass + fail} passed`);
if (fail) process.exit(1);
