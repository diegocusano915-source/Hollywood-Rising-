// Roadmap 3 #11: Real Estate — tiers, lease, NPC competition, staff, tenants, agent.
import { readFileSync, existsSync } from 'fs';
import {
  AGENT_CANDIDATES, STAFF_ROLES, agentFee, askingRent, ensureProperty, hireAgent,
  hireStaff, housePhotoFor, intrusionChance, leaseDeposit, leaseWeeklyRent,
  npcBidChance, processRealEstateWeek, staffWeeklyWages, tenantFindChance, tierLabel,
} from '../src/services/realEstateEngine';
import { PropertyItem } from '../src/types/network';

let pass = 0, fail = 0;
const ok = (c: boolean, n: string) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };
const seq = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]; };

const base = (over: Partial<PropertyItem> = {}): PropertyItem => ensureProperty({
  id: 'prop_11', name: 'Test Villa', location: 'LA', tier: 'Medium', price: 2000000,
  downPayment: 400000, weeklyMortgage: 2500, weeklyUpkeep: 500, weeklyRentIncome: 3500,
  bedrooms: 4, bathrooms: 3, sqft: 3200, imageUrl: 'https://images.unsplash.com/x',
  description: 'x', isOwned: false, ...over,
} as PropertyItem);

// Tiers + offline photos
ok(tierLabel('Elite') === 'Highest' && ensureProperty(base({ tier: 'Elite' })).tier === 'Highest', 'Elite legacy -> Highest');
ok(!base().imageUrl.includes('unsplash') && base().imageUrl.startsWith('/assets/properties/house-'), 'offline house photo, no hotlink');
for (let n = 1; n <= 16; n++) {
  const f = `public/assets/properties/house-${String(n).padStart(2, '0')}.svg`;
  ok(existsSync(f) && readFileSync(f, 'utf8').includes('data:image/jpeg;base64') && readFileSync(f, 'utf8').includes('Pexels License'), `${f} embedded Pexels jpeg`);
}
ok(readFileSync('PROPERTY-PHOTO-CREDITS.md', 'utf8').match(/house-\d\d\.svg/g)!.length >= 16, 'credits list all 16');
ok(housePhotoFor(base({ tier: 'Small', id: 'prop_01' })) !== housePhotoFor(base({ tier: 'Highest', id: 'prop_20' })), 'tier-graded photos');

// Staff: 10 roles, duties, wages scale, hire
ok(STAFF_ROLES.length === 10, '10 staff roles');
ok(STAFF_ROLES.every((d) => d.duty.length > 20 && d.baseWage > 0), 'every role duty+wage');
const gardener = hireStaff(base(), 'GARDENER', 100, seq([0.5, 0.1, 0.2]));
ok(gardener.quality >= 45 && gardener.quality <= 95 && gardener.weeklyWage > 0 && gardener.name.includes(' '), 'hire gardener named/quality/wage');
ok(hireStaff(base({ tier: 'Highest' }), 'SECURITY', 1, seq([0.5, 0, 0])).weeklyWage >
   hireStaff(base({ tier: 'Small' }), 'SECURITY', 1, seq([0.5, 0, 0])).weeklyWage, 'wages scale with tier');
ok(intrusionChance(base({ isOwned: true, staff: { SECURITY: { name: 'S', quality: 95, weeklyWage: 1, hiredWeek: 1 } } })) <
   intrusionChance(base({ isOwned: true })), 'security cuts intrusion chance');

// No staff = decay; full staff = scores hold/rise, wages really paid
const bare = base({ isOwned: true, isPrimaryResidence: true });
let r = processRealEstateWeek([bare], null, 'Stable', 1000, seq([0.99]));
ok(r.properties[0].condition! < bare.condition! && r.properties[0].cleanliness! < bare.cleanliness!, 'no staff condition/cleanliness decay');
const staffed = base({ isOwned: true, isPrimaryResidence: true });
for (const d of STAFF_ROLES) staffed.staff![d.role] = { name: 'X Y', quality: 90, weeklyWage: 1000, hiredWeek: 1 };
r = processRealEstateWeek([staffed], null, 'Stable', 1000, seq([0.99]));
ok(r.wagesOut === 10000 && staffWeeklyWages(staffed) === 10000, 'staff wages paid weekly');
ok(r.properties[0].cleanliness! >= staffed.cleanliness! && r.properties[0].grounds! >= staffed.grounds!, 'staff duties hold cleanliness/grounds');

// Lease: deposit, weekly rent, expiry refund
ok(leaseWeeklyRent(base()) === Math.round(3500 * 1.05) && leaseDeposit(base()) === leaseWeeklyRent(base()) * 4, 'lease rent + 4wk deposit');
const leased = base({ lease: { weeklyRent: 3675, weeksRemaining: 1, depositPaid: 14700, startedWeek: 1 }, isPrimaryResidence: true, condition: 100 });
r = processRealEstateWeek([leased], null, 'Stable', 1000, seq([0.99]));
ok(r.leaseOut === 3675 && r.properties[0].lease === null && r.cashDelta > 0, 'lease expiry charges rent, refunds deposit');

// Tenants: vacancy -> tenant -> rent; agent speeds + commissions
ok(tenantFindChance(base({ isListedForRent: true }), hireAgent(AGENT_CANDIDATES[2], 'YEARLY', 0, 1, 1), 'Stable') >
   tenantFindChance(base({ isListedForRent: true }), null, 'Stable'), 'agent finds tenants faster');
ok(tenantFindChance(base({ isListedForRent: true, askingRentPct: 90 }), null, 'Stable') >
   tenantFindChance(base({ isListedForRent: true, askingRentPct: 110 }), null, 'Stable'), 'cheaper asking rent fills faster');
const listed = base({ isOwned: true, isListedForRent: true });
r = processRealEstateWeek([listed], null, 'Hot', 1000, seq([0.01, 0.5, 0.5, 0.5, 0.99, 0.99]));
ok(!!r.properties[0].tenant && r.rentIn > 0, 'vacant listed home gets tenant and rent');
const tenanted = base({ isOwned: true, isListedForRent: true, tenant: { name: 'T', quality: 90, weeklyRent: 3500, weeksRemaining: 10, missedPayments: 0, satisfaction: 80 } });
const agent = hireAgent(AGENT_CANDIDATES[1], 'MONTHLY', 2000000, 1, 1);
r = processRealEstateWeek([tenanted], agent, 'Stable', 1000, seq([0.99]));
ok(r.agentCommissionOut === Math.floor(3500 * agent.commissionPct / 100) && r.rentIn === 3500 - r.agentCommissionOut, 'agent commission from rent');
ok(r.agent!.weeksRemaining === 3, 'monthly agent contract counts down');
// missed payments -> eviction at 3
let ev = base({ isOwned: true, isListedForRent: true, tenant: { name: 'Bad', quality: 15, weeklyRent: 3500, weeksRemaining: 20, missedPayments: 2, satisfaction: 30 } });
r = processRealEstateWeek([ev], null, 'Slump', 1000, seq([0.5, 0.99, 0.99, 0.0, 0.99]));
ok(r.properties[0].tenant === null && r.logs.some((l) => l.includes('evicted')), '3 missed payments evicted');
// asking rent reflects condition
ok(askingRent(base({ condition: 100 })) > askingRent(base({ condition: 30 })), 'condition moves asking rent');

// Agent fees: yearly discounted vs 13x monthly
ok(agentFee(80, 'YEARLY', 5000000, 3) < agentFee(80, 'MONTHLY', 5000000, 3) * 13, 'yearly agent discount');
ok(hireAgent(AGENT_CANDIDATES[0], 'MONTHLY', 0, 0, 1).weeksRemaining === 4 &&
   hireAgent(AGENT_CANDIDATES[0], 'YEARLY', 0, 0, 1).weeksRemaining === 52, 'monthly 4w / yearly 52w');
r = processRealEstateWeek([base({ isOwned: true })], { ...agent, weeksRemaining: 1 }, 'Stable', 1000, seq([0.99]));
ok(r.agent === null && r.logs.some((l) => l.includes('contract')), 'agent contract expiry logged');

// NPC competition: bid -> NPC owned -> relist
ok(npcBidChance(base(), 'Hot') > npcBidChance(base(), 'Slump'), 'NPC bids hotter in hot market');
r = processRealEstateWeek([base()], null, 'Hot', 1000, seq([0.0, 0.5, 0.5]));
ok(r.properties[0].marketStatus === 'NPC_BIDDING' && r.properties[0].npcBid! > 0, 'NPC bids on listing');
const bidding = { ...r.properties[0], npcBidWeeksLeft: 1 };
r = processRealEstateWeek([bidding], null, 'Stable', 1001, seq([0.5]));
ok(r.properties[0].marketStatus === 'NPC_OWNED' && r.properties[0].price > bidding.price, 'NPC buys, price up, off market');
const relist = { ...r.properties[0], npcReturnWeek: 1002 };
r = processRealEstateWeek([relist], null, 'Stable', 1002, seq([0.5]));
ok(r.properties[0].marketStatus === 'AVAILABLE', 'NPC-owned home relists later');
// player-owned never NPC-bid
r = processRealEstateWeek([base({ isOwned: true })], null, 'Hot', 1000, seq([0.0]));
ok(r.properties[0].marketStatus === 'AVAILABLE', 'owned home not NPC-bid');

// Mortgage still amortises through new engine
const mort = base({ isOwned: true, isMortgaged: true, mortgageRemaining: 1600000, mortgageRatePct: 6.25, weeklyMortgage: 2500 });
r = processRealEstateWeek([mort], null, 'Stable', 1000, seq([0.99]));
ok(r.mortgageOut === 2500 && r.properties[0].mortgageRemaining! < 1600000, 'mortgage payment + principal');

console.log(`roadmap3-11: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
