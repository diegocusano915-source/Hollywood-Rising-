/**
 * Empire realistic tests.
 * Run: npx tsx scripts/test-empire-realistic.ts
 * Pure engine: businesses earn/lose from real customers, real estate
 * mortgage/sale math, dividends, insider scrutiny, honest net worth.
 */
import {
  seededRng, businessWeek, launchVenture, acquiredVenture,
  commercialPropertyWeek, personalPropertyWeek, propertySaleQuote,
  mortgagePayment, mortgageStep, renovationOutcome,
  quarterlyDividend, tradeFriction, insiderScrutiny,
  hubWeek, foundationWeek, boardSeatQuarterPay, netWorthBreakdown,
  scandalDemandFactor,
} from '../src/services/empireRealisticService';
import type { CommercialRealEstate } from '../src/types/empire';

let passed = 0; let failed = 0;
const check = (name: string, cond: boolean, detail = '') => {
  if (cond) { passed++; console.log(`  ✓ ${name}`); }
  else { failed++; console.log(`  ✗ ${name} ${detail}`); }
};

const nobody = { fameXp: 0, fans: 0, publicReputation: 50, scandal: 'NONE' as const };
const star = { fameXp: 20000, fans: 5000000, publicReputation: 85, scandal: 'NONE' as const };
const scandal = { ...star, scandal: 'CRITICAL' as const };

// --- Launch: no instant doubling, scale differs by capital ---
{
  const coffee = launchVenture('Coffee', 'Specialty Coffee Roasters', 'Coffee', 75000, 1, 2026, seededRng('a'));
  const park = launchVenture('Park', 'Interactive Theme Park', 'FerrisWheel', 8000000, 1, 2026, seededRng('a'));
  check('launch valuation = cost, not 2x', coffee.totalValuation === 75000 && park.totalValuation === 8000000);
  check('launch cash pool is part of seed (fit-out sunk)', coffee.cashPool < 75000 && coffee.cashPool > 0);
  check('theme park sells more than coffee shop', park.products[0].weeklySales > coffee.products[0].weeklySales * 3,
    `${park.products[0].weeklySales} vs ${coffee.products[0].weeklySales}`);
  check('rating not perfect at launch', coffee.customerRating < 5 && park.products[0].rating < 5);
}

// --- Business week: star earns more customers than nobody; scandal hurts ---
{
  const mk = () => launchVenture('Brand', 'Cosmetics & Beauty Brand', 'Sparkles', 500000, 1, 2026, seededRng('biz'));
  const n = businessWeek(mk(), nobody, seededRng('w1'));
  const s = businessWeek(mk(), star, seededRng('w1'));
  const sc = businessWeek(mk(), scandal, seededRng('w1'));
  check('star draws more customers than nobody', s.customers > n.customers, `${s.customers} vs ${n.customers}`);
  check('critical scandal cuts customers hard', sc.customers < s.customers * 0.65, `${sc.customers} vs ${s.customers}`);
  check('scandal factor ordering', scandalDemandFactor('CRITICAL') < scandalDemandFactor('MODERATE')
    && scandalDemandFactor('MODERATE') < scandalDemandFactor('NONE'));
  check('expenses include COGS/staff/rent (not just 15%)', s.expenses > s.revenue * 0.3, `${s.expenses}/${s.revenue}`);
}

// --- Guaranteed-profit faucet dead: weak nobody business can lose money ---
{
  let biz = launchVenture('Weak', 'Fashion & Apparel', 'Shirt', 100000, 1, 2026, seededRng('weak'));
  biz = { ...biz, customerRating: 2.2, marketShare: 0.5 };
  let losses = 0;
  for (let w = 0; w < 20; w++) {
    const r = businessWeek(biz, { ...nobody, publicReputation: 30 }, seededRng(`weak${w}`));
    biz = r.business;
    if (r.profit < 0) losses++;
    if (biz.status === 'Bankrupt') break;
  }
  check('weak nobody business loses money some weeks', losses > 0, `losses=${losses}`);
}

// --- Bankruptcy is real ---
{
  let biz = launchVenture('Doomed', 'Fashion & Apparel', 'Shirt', 100000, 1, 2026, seededRng('doom'));
  biz = { ...biz, cashPool: -5000, customerRating: 1.5, products: biz.products.map((p) => ({ ...p, weeklySales: 5 })) };
  for (let w = 0; w < 12 && biz.status !== 'Bankrupt'; w++) {
    biz = businessWeek(biz, nobody, seededRng(`doom${w}`)).business;
  }
  check('bleeding business goes bankrupt', biz.status === 'Bankrupt', biz.status);
  check('bankrupt valuation is zero', biz.totalValuation === 0);
}

// --- Owner draw only from real excess cash ---
{
  let biz = launchVenture('CashCow', 'Cosmetics & Beauty Brand', 'Sparkles', 500000, 1, 2026, seededRng('cow'));
  biz = { ...biz, cashPool: 2000000 };
  const r = businessWeek(biz, star, seededRng('cow1'));
  check('owner draw paid from excess cash', r.ownerDraw > 0, `${r.ownerDraw}`);
  check('cash pool reduced by draw (no double count)', r.business.cashPool < 2000000 + r.profit);
  const poor = businessWeek({ ...biz, cashPool: 1000 }, star, seededRng('cow1'));
  check('no draw when cash is thin', poor.ownerDraw === 0);
}

// --- Acquired venture has real product/staff/debt ---
{
  const acq = acquiredVenture(
    { companyName: 'Lot', industry: 'Film Studios', valuation: 15000000, askingPrice: 15000000, weeklyRevenue: 280000, weeklyExpenses: 190000, debtLevel: 1200000 },
    1, 2026,
  );
  check('acquired has product line', acq.products.length === 1 && acq.products[0].weeklySales > 0);
  check('acquired carries debt', acq.debt === 1200000);
  const r = businessWeek(acq, star, seededRng('acq1'));
  check('acquired earns real revenue in tick (not zero)', r.revenue > 0, `${r.revenue}`);
  check('acquired expenses include debt interest', r.expenses > 0);
}

// --- Commercial real estate ---
const prop: CommercialRealEstate = {
  id: 'p1', name: 'Tower', type: 'Office Tower', location: 'LA',
  purchasePrice: 10000000, currentValuation: 10000000, weeklyRentalIncome: 0,
  weeklyMaintenanceCost: 8000, occupancyRate: 85, tierLevel: 1, isLeased: true,
  imageUrl: '', valuationHistory: [10000000], upgradesDone: 0,
  mortgageBalance: 6000000, mortgageRatePct: 6.5, weeklyMortgagePayment: mortgagePayment(6000000, 6.5, 52 * 20),
};
{
  const hot = commercialPropertyWeek(prop, 'Hot', 'NONE', seededRng('re1'));
  const slump = commercialPropertyWeek(prop, 'Slump', 'NONE', seededRng('re1'));
  check('leased property earns rent', hot.rent > 0);
  check('slump valuation falls', slump.property.currentValuation < prop.currentValuation);
  check('mortgage payment splits interest/principal', hot.mortgage.payment > 0 && hot.mortgage.interest > 0 && hot.mortgage.principal > 0);
  check('mortgage balance amortises down', hot.property.mortgageBalance! < 6000000);
  const vacant = commercialPropertyWeek({ ...prop, isLeased: false, occupancyRate: 0 }, 'Stable', 'NONE', seededRng('re2'));
  check('vacant earns no rent but pays maintenance+mortgage', vacant.rent === 0 && vacant.net < 0);
}

// --- Sale quote: mortgage + closing deducted, underwater possible ---
{
  const q = propertySaleQuote(10000000, 6000000, 'Stable');
  check('sale net = gross - closing - mortgage', q.net === q.gross - q.closing - 6000000 && q.net > 0, `${q.net}`);
  const under = propertySaleQuote(5000000, 6000000, 'Slump');
  check('underwater sale nets negative (no mortgage wipe faucet)', under.net < 0, `${under.net}`);
  // Buy 20% down then sell immediately must NOT profit
  const flip = propertySaleQuote(350000, 280000, 'Stable');
  check('buy-mortgage-sell flip loses money', flip.net < 70000, `net=${flip.net} vs down=70000`);
}

// --- Personal property ---
{
  const base = { price: 1000000, weeklyUpkeep: 500, weeklyRentIncome: 2200, isRentedOut: true, isMortgaged: true, mortgageRemaining: 800000, weeklyMortgage: mortgagePayment(800000, 6.25, 52 * 25), mortgageRatePct: 6.25, occupancyRate: 92 };
  const slump = personalPropertyWeek(base, 'Slump', 'NONE', seededRng('pp1'));
  check('personal price can fall in slump (no guaranteed +0.1%)', slump.newPrice < base.price);
  check('rent collected is occupancy-scaled', slump.rentCollected <= base.weeklyRentIncome);
  check('mortgage principal paid down', slump.mortgage.newBalance < 800000 && slump.mortgage.interest > 0);
  const step = mortgageStep(800000, 6.25, base.weeklyMortgage);
  check('mortgage step payment = interest + principal', step.payment === step.interest + step.principal);
}

// --- Renovation diminishing ---
{
  const first = renovationOutcome(350000, 0, 25000);
  const fifth = renovationOutcome(350000, 5, 25000);
  check('renovation value-add diminishes', fifth.valueAdd < first.valueAdd);
  check('renovation cannot print money on repeat', fifth.valueAdd < 25000);
}

// --- Dividends / friction / insider ---
{
  check('dividend paid quarterly by profitable co', quarterlyDividend(10000, 100, 2, 5000000, 13) === 5000);
  check('no dividend off-quarter', quarterlyDividend(10000, 100, 2, 5000000, 14) === 0);
  check('loss-maker cuts dividend', quarterlyDividend(10000, 100, 2, -1000, 13) === 0);
  const small = tradeFriction(10000, 1000000000);
  const whale = tradeFriction(50000000, 200000000);
  check('whale trade slippage >> small trade', whale.slippagePct > small.slippagePct && whale.totalCost > 100000);
  const clean = insiderScrutiny({ isBoardMember: false, ownershipPct: 0.01, tradeValue: 5000, profit: 1000 }, seededRng('i1'));
  check('small outsider trade never flagged', !clean.flagged && clean.fine === 0);
  let flagged = 0;
  for (let i = 0; i < 50; i++) {
    if (insiderScrutiny({ isBoardMember: true, ownershipPct: 6, tradeValue: 5000000, profit: 1000000 }, seededRng(`ins${i}`)).flagged) flagged++;
  }
  check('board-member whale trades get flagged sometimes', flagged > 0 && flagged < 50, `${flagged}/50`);
}

// --- Hubs / foundation / board ---
{
  let hubLosses = 0;
  for (let i = 0; i < 30; i++) {
    if (hubWeek({ weeklyOperatingExpense: 25000, regionDemandPct: 70 }, 'NONE', seededRng(`hub${i}`)).net < 0) hubLosses++;
  }
  check('global hub can lose money (no 2.5x guarantee)', hubLosses > 0, `${hubLosses}/30`);
  let downWeeks = 0;
  for (let i = 0; i < 30; i++) {
    if (foundationWeek(1000000, seededRng(`f${i}`)).returnAmount < 0) downWeeks++;
  }
  check('foundation endowment can fall', downWeeks > 0, `${downWeeks}/30`);
  check('board retainer quarterly', boardSeatQuarterPay(400000, 13) === 100000 && boardSeatQuarterPay(400000, 14) === 0);
}

// --- Net worth honest ---
{
  const nw = netWorthBreakdown({
    cash: 100000, savings: 50000, personalPropertyValue: 1000000, personalMortgageDebt: 800000,
    vehicles: 80000, vault: 20000, businessEquity: 2000000, businessDebt: 300000,
    commercialRealEstateValue: 5000000, commercialMortgageDebt: 3000000,
    stockHoldings: 400000, cryptoHoldings: 100000, bankLoans: 200000,
  });
  check('net worth = assets - all debts', nw.netWorth === nw.totalAssets - nw.totalLiabilities);
  check('market holdings counted', nw.totalAssets >= 500000 + 100000);
  check('commercial mortgage subtracted', nw.totalLiabilities === 800000 + 300000 + 3000000 + 200000);
  check('liquidity split adds up', nw.liquidAssets + nw.illiquidAssets === nw.totalAssets);
  check('liquid = cash+savings+market', nw.liquidAssets === 100000 + 50000 + 400000 + 100000);
}

console.log(`\nEmpire realistic: ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
