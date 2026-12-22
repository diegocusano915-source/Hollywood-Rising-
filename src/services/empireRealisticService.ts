/**
 * HOLLYWOOD RISING — Empire realistic engine (pure, offline, seeded-testable).
 *
 * Event-only economics: money is earned from customers/tenants/markets that
 * actually exist in the save, or it is not earned at all.
 *  - Businesses: demand from fame/reputation/scandal, COGS, staff capacity,
 *    branch rent, owner draws only from real cash above a buffer, distress
 *    and bankruptcy are real.
 *  - Real estate: occupancy/vacancy, tenant default, maintenance spikes,
 *    mortgage interest/principal, sale net of mortgage + closing costs.
 *  - Stocks/crypto: quarterly dividends only from profitable companies,
 *    trade friction (fees + slippage), insider scrutiny for board members
 *    and whale-size trades.
 *  - Net worth: assets (incl. market holdings) minus every debt, with a
 *    liquidity split. Nothing counted twice, nothing invented.
 */
import type { BusinessVenture, CommercialRealEstate, RealEstatePhase } from '../types/empire';

export type ScandalSeverity = 'NONE' | 'MINOR' | 'MODERATE' | 'CRITICAL';
export type Rng = () => number;

export function seededRng(seed: string): Rng {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Scandal demand shock: customers/tenants actually walk away. */
export function scandalDemandFactor(sev: ScandalSeverity): number {
  return sev === 'CRITICAL' ? 0.45 : sev === 'MODERATE' ? 0.72 : sev === 'MINOR' ? 0.9 : 1;
}

export interface EmpireContext {
  fameXp: number;
  fans: number;
  publicReputation: number; // 0-100
  scandal: ScandalSeverity;
}

// ============================================================
// BUSINESSES
// ============================================================

export interface BusinessWeekResult {
  business: BusinessVenture;
  revenue: number;
  expenses: number;
  profit: number;
  customers: number;
  ownerDraw: number; // real cash paid out to the player this week
  log?: string;
}

/**
 * One honest week for a venture. Revenue = customers who showed up, capped
 * by staff/branch capacity; expenses = COGS + staff + executives + branch
 * rent + overhead + bonus pool. Profit lands in the cash pool; the owner
 * only draws cash above an operating buffer. Negative cash = distress,
 * then bankruptcy — no valuation floor, no guaranteed customers.
 */
export function businessWeek(biz: BusinessVenture, ctx: EmpireContext, rng: Rng = Math.random): BusinessWeekResult {
  if (biz.status === 'Bankrupt' || biz.status === 'Sold') {
    return { business: biz, revenue: 0, expenses: 0, profit: 0, customers: 0, ownerDraw: 0 };
  }
  const staffCount = (biz.staff || []).reduce((a, g) => a + g.count, 0);
  const branches = biz.branches || [];
  const branchRent = branches.reduce((a, b) => a + (b.weeklyRent || 0), 0);
  // Capacity: each staffer serves ~30 customers/week, each branch adds footfall.
  const capacity = Math.max(20, staffCount * 30 + branches.length * 150);

  const fameFactor = 0.55 + Math.min(1.1, Math.log10(1 + Math.max(0, ctx.fameXp)) / 4); // nobody ~0.55, A-list ~1.65
  const repFactor = 0.6 + (clamp(ctx.publicReputation, 0, 100) / 100) * 0.7;
  const ratingFactor = 0.5 + (clamp(biz.customerRating || 3.5, 1, 5) / 5); // 0.7..1.5
  const shareFactor = 0.7 + Math.min(1.3, (biz.marketShare || 1) / 12);
  const demandMult = fameFactor * repFactor * ratingFactor * shareFactor * scandalDemandFactor(ctx.scandal);

  let revenue = 0;
  let cogs = 0;
  let customers = 0;
  const products = (biz.products || []).map((prod) => {
    const noise = 0.78 + rng() * 0.44;
    // Price elasticity: fat markups over production cost choke demand.
    const markup = prod.productionCost > 0 ? prod.price / prod.productionCost : 3;
    const elasticity = clamp(1.6 - markup * 0.16, 0.35, 1.25);
    const wanted = Math.floor(prod.weeklySales * demandMult * elasticity * noise);
    const sold = Math.max(0, Math.min(wanted, Math.max(0, capacity - customers)));
    customers += sold;
    const rev = sold * prod.price;
    revenue += rev;
    cogs += sold * (prod.productionCost || 0);
    return { ...prod, weeklyRevenue: rev, reviewsCount: (prod.reviewsCount || 0) + Math.floor(sold / 25) };
  });
  // Acquired/legacy ventures with no product line: revenue is derived from
  // their recorded weeklyRevenue as a demand baseline, never guaranteed.
  if ((biz.products || []).length === 0 && biz.weeklyRevenue > 0) {
    revenue = Math.floor(biz.weeklyRevenue * demandMult * (0.8 + rng() * 0.4));
    cogs = Math.floor(revenue * 0.42);
    customers = Math.floor(revenue / 120);
  }

  const staffCost = (biz.staff || []).reduce((a, g) => a + g.count * g.weeklyCostPerPerson, 0);
  const execCost = (biz.executives || []).reduce((a, e) => a + Math.floor(e.salary / 52), 0);
  const bonusCost = Math.floor(staffCost * ((biz.employeeBonusPercent || 0) / 100));
  const overhead = Math.floor(revenue * 0.08) + 1200; // insurance, utilities, software — even at zero sales
  const debt = biz.debt || 0;
  const interest = Math.floor(debt * 0.0016); // ~8.7%/yr on business debt
  const expenses = cogs + staffCost + execCost + branchRent + bonusCost + overhead + interest;
  const profit = revenue - expenses;

  let cashPool = (biz.cashPool || 0) + profit;
  let status: BusinessVenture['status'] = biz.status;
  let distressedWeeks = biz.distressedWeeks || 0;
  let log: string | undefined;

  // Owner draw: only real cash above an 8-week expense buffer, half the excess.
  let ownerDraw = 0;
  const buffer = Math.max(40000, expenses * 8);
  if (cashPool > buffer && profit > 0) {
    ownerDraw = Math.floor((cashPool - buffer) * 0.5);
    cashPool -= ownerDraw;
  }

  if (cashPool < 0) {
    distressedWeeks += 1;
    if (status === 'Active') {
      status = 'Distressed';
      log = `⚠️ Business Alert: ${biz.name} is distressed — cash pool $${cashPool.toLocaleString()}. Customers, costs or scandal are biting.`;
    }
    if (distressedWeeks >= 8 || cashPool < -Math.max(150000, (biz.totalValuation || 0) * 0.6)) {
      status = 'Bankrupt';
      log = `🚨 BUSINESS BANKRUPT: ${biz.name} folded after ${distressedWeeks} distressed weeks. Equity wiped out.`;
    }
  } else {
    if (status === 'Distressed' && cashPool > 25000) {
      status = 'Active';
      log = `✅ ${biz.name} recovered to Active status.`;
    }
    distressedWeeks = 0;
  }

  // Market share + rating drift from real performance, not decoration.
  const profitHistory = [...(biz.profitHistory || []), profit].slice(-26);
  const avgProfit = profitHistory.reduce((a, b) => a + b, 0) / Math.max(1, profitHistory.length);
  const marketShare = clamp((biz.marketShare || 1) + (profit > 0 ? 0.12 : -0.18) + (ctx.scandal === 'CRITICAL' ? -0.4 : 0), 0.2, 45);
  const customerRating = clamp((biz.customerRating || 3.5) + (customers > capacity * 0.9 ? -0.04 : 0.02) + (ctx.scandal === 'CRITICAL' ? -0.15 : 0), 1, 5);

  // Valuation: earnings multiple on REAL average profit + cash − debt.
  // A money-losing venture is worth its remaining cash, not a floor price.
  const multiple = avgProfit > 0 ? 4 + Math.min(4, marketShare / 8) : 0;
  const valuation = status === 'Bankrupt'
    ? 0
    : Math.max(0, Math.floor(avgProfit * 52 * multiple + Math.max(0, cashPool) - debt));

  const revenueHistory = [...(biz.revenueHistory || []), revenue].slice(-26);
  let trend: BusinessVenture['performanceTrend'] = biz.performanceTrend || 'Stable';
  if (status === 'Distressed') trend = 'Recovering';
  else if (marketShare >= 20) trend = 'Industry Leader';
  else if (revenueHistory.length >= 8) {
    const recent = revenueHistory.slice(-4).reduce((a, b) => a + b, 0);
    const prior = revenueHistory.slice(-8, -4).reduce((a, b) => a + b, 0);
    const pct = prior > 0 ? (recent - prior) / prior : 0;
    trend = pct > 0.12 ? 'Growing' : pct < -0.12 ? 'Losing Market Share' : 'Stable';
  }

  return {
    business: {
      ...biz,
      products,
      cashPool,
      weeklyRevenue: revenue,
      weeklyExpenses: expenses,
      netProfit: profit,
      totalValuation: valuation,
      marketShare: Math.round(marketShare * 10) / 10,
      customerRating: Math.round(customerRating * 10) / 10,
      status,
      distressedWeeks,
      customersLastWeek: customers,
      profitHistory,
      revenueHistory,
      performanceTrend: trend,
      ownerDrawTotal: (biz.ownerDrawTotal || 0) + ownerDraw,
    },
    revenue, expenses, profit, customers, ownerDraw, log,
  };
}

/**
 * Launch parameters scaled to seed capital: an $8M theme park and a $75K
 * coffee roaster do not sell the same 200 units. Valuation starts AT cost —
 * you have not doubled your money by signing paperwork.
 */
export function launchVenture(name: string, industry: string, logo: string, cost: number, week: number, year: number, rng: Rng = Math.random): BusinessVenture {
  const scale = Math.sqrt(Math.max(1, cost / 100000)); // 75K→0.87, 500K→2.2, 8M→8.9
  const price = Math.round(60 + scale * 45 + rng() * 40);
  const productionCost = Math.round(price * (0.38 + rng() * 0.18));
  const weeklySales = Math.round(90 * scale + rng() * 60 * scale);
  const staffBase = Math.max(4, Math.round(6 * scale));
  return {
    id: `biz_${Date.now()}_${Math.floor(rng() * 1e6)}`,
    name, industry, logo,
    cashPool: Math.floor(cost * 0.55), // rest is fit-out, deposits, licences — sunk
    weeklyRevenue: 0, weeklyExpenses: 0, netProfit: 0,
    totalValuation: cost,
    marketShare: 1.5,
    customerRating: Math.round((3.6 + rng() * 0.8) * 10) / 10,
    isPublic: false,
    totalShares: 1000000,
    sharePrice: cost / 1000000,
    performanceTrend: 'Stable',
    branchesCount: 1,
    employeeBonusPercent: 0,
    branches: [{ id: 'br_1', locationName: 'Los Angeles Flagship', staffCount: staffBase, weeklyRevenue: 0, weeklyRent: Math.round(1800 * scale), status: 'Active' }],
    products: [{
      id: `prod_${Date.now()}`,
      name: `${name} Flagship Line`,
      price, productionCost, weeklySales,
      rating: Math.round((3.8 + rng() * 0.9) * 10) / 10,
      reviewsCount: 0, weeklyRevenue: 0,
      launchWeek: week, launchYear: year,
    }],
    staff: [
      { role: 'Manager', count: Math.max(1, Math.round(scale)), weeklyCostPerPerson: 1400 },
      { role: 'Marketing', count: Math.max(1, Math.round(1.5 * scale)), weeklyCostPerPerson: 1100 },
      { role: 'Support', count: staffBase, weeklyCostPerPerson: 750 },
    ],
    executives: [],
    competitors: [],
    status: 'Active',
    fundingRaised: cost,
    foundedWeek: week,
    foundedYear: year,
    debt: 0,
    distressedWeeks: 0,
  };
}

/** Acquired company: real product/staff/debt so the weekly tick is honest. */
export function acquiredVenture(
  target: { companyName: string; industry: string; valuation: number; askingPrice: number; weeklyRevenue: number; weeklyExpenses: number; debtLevel: number },
  week: number, year: number,
): BusinessVenture {
  const price = 150;
  const weeklySales = Math.max(10, Math.round(target.weeklyRevenue / price));
  // Staff sized so payroll ≈ 55% of recorded expenses; COGS covers the rest.
  const staffCount = Math.max(5, Math.round((target.weeklyExpenses * 0.55) / 1000));
  return {
    id: `biz_acq_${Date.now()}`,
    name: target.companyName,
    industry: target.industry,
    logo: 'Building2',
    cashPool: Math.floor(target.askingPrice * 0.08),
    weeklyRevenue: target.weeklyRevenue,
    weeklyExpenses: target.weeklyExpenses,
    netProfit: target.weeklyRevenue - target.weeklyExpenses,
    totalValuation: target.valuation,
    marketShare: 8,
    customerRating: 4.1,
    isPublic: false,
    totalShares: 1000000,
    sharePrice: target.valuation / 1000000,
    branchesCount: 1,
    employeeBonusPercent: 0,
    branches: [{ id: 'br_acq', locationName: 'HQ', staffCount, weeklyRevenue: 0, weeklyRent: Math.round(target.weeklyExpenses * 0.12), status: 'Active' }],
    products: [{
      id: `prod_acq_${Date.now()}`, name: `${target.companyName} Core Line`,
      price, productionCost: Math.round(price * 0.45), weeklySales,
      rating: 4.1, reviewsCount: 500, weeklyRevenue: target.weeklyRevenue,
      launchWeek: week, launchYear: year,
    }],
    staff: [{ role: 'Support', count: staffCount, weeklyCostPerPerson: 1000 }],
    executives: [],
    competitors: [],
    status: 'Active',
    fundingRaised: target.askingPrice,
    foundedWeek: week,
    foundedYear: year,
    debt: target.debtLevel || 0,
    distressedWeeks: 0,
  };
}

// ============================================================
// REAL ESTATE (commercial + personal share the same physics)
// ============================================================

export const PHASE_DRIFT: Record<RealEstatePhase, [number, number]> = {
  Hot: [0.006, 0.014],
  Stable: [-0.001, 0.0025],
  Cooling: [-0.005, -0.0015],
  Slump: [-0.013, -0.005],
};

export const COMMERCIAL_YIELD: Record<string, number> = {
  Hotel: 0.0016, 'Office Tower': 0.0014, 'Shopping Mall': 0.0013, 'Film Lot': 0.0019,
  'Apartment Complex': 0.0012, Resort: 0.0015, 'Industrial Building': 0.0010, Warehouse: 0.0009,
};

/** Amortising weekly payment for a balance at an annual rate over N weeks. */
export function mortgagePayment(balance: number, annualRatePct: number, weeksRemaining: number): number {
  if (balance <= 0) return 0;
  const r = annualRatePct / 100 / 52;
  const n = Math.max(1, weeksRemaining);
  if (r <= 0) return Math.ceil(balance / n);
  return Math.ceil((balance * r) / (1 - Math.pow(1 + r, -n)));
}

export interface MortgageStep { payment: number; interest: number; principal: number; newBalance: number; }
export function mortgageStep(balance: number, annualRatePct: number, scheduledPayment: number): MortgageStep {
  if (balance <= 0) return { payment: 0, interest: 0, principal: 0, newBalance: 0 };
  const interest = Math.floor(balance * (annualRatePct / 100 / 52));
  const payment = Math.min(balance + interest, Math.max(scheduledPayment, interest + 1));
  const principal = payment - interest;
  return { payment, interest, principal, newBalance: Math.max(0, balance - principal) };
}

/** Sale proceeds: market discount by phase, minus mortgage, minus closing.
 *  Can be negative — selling underwater costs real money. */
export function propertySaleQuote(value: number, mortgageBalance: number, phase: RealEstatePhase): { gross: number; closing: number; mortgagePayoff: number; net: number } {
  const discount = phase === 'Hot' ? 0.97 : phase === 'Stable' ? 0.95 : phase === 'Cooling' ? 0.92 : 0.88;
  const gross = Math.floor(value * discount);
  const closing = Math.floor(gross * 0.02);
  const mortgagePayoff = Math.max(0, mortgageBalance || 0);
  return { gross, closing, mortgagePayoff, net: gross - closing - mortgagePayoff };
}

export interface CommercialWeekResult {
  property: CommercialRealEstate;
  rent: number;
  maintenance: number;
  mortgage: MortgageStep;
  net: number;
  log?: string;
}

export function commercialPropertyWeek(
  prop: CommercialRealEstate, phase: RealEstatePhase, scandal: ScandalSeverity, rng: Rng = Math.random,
): CommercialWeekResult {
  const [lo, hi] = PHASE_DRIFT[phase];
  const drift = lo + rng() * (hi - lo) + (rng() - 0.5) * 0.002;
  const valuation = Math.max(50000, Math.floor(prop.currentValuation * (1 + drift)));

  let occupancy = prop.isLeased ? prop.occupancyRate : 0;
  let rent = 0;
  let log: string | undefined;
  if (prop.isLeased) {
    const target = phase === 'Hot' ? 94 : phase === 'Stable' ? 88 : phase === 'Cooling' ? 78 : 64;
    occupancy = clamp(Math.round(occupancy + (target - occupancy) * 0.18 + (rng() - 0.5) * 5 - (scandal === 'CRITICAL' ? 4 : 0)), 30, 100);
    rent = Math.floor(valuation * (COMMERCIAL_YIELD[prop.type] || 0.0012) * (occupancy / 100) * (1 + (prop.tierLevel - 1) * 0.08));
    // Tenant default: a month of rent simply does not arrive.
    if (rng() < (phase === 'Slump' ? 0.05 : 0.015)) {
      log = `🏢 Tenant default at ${prop.name} — this week's rent ($${rent.toLocaleString()}) did not arrive.`;
      rent = 0;
      occupancy = clamp(occupancy - 8, 30, 100);
    }
  }

  // Maintenance: base + occasional real repair bill.
  let maintenance = prop.weeklyMaintenanceCost;
  if (rng() < 0.03) {
    const repair = Math.floor(valuation * (0.002 + rng() * 0.006));
    maintenance += repair;
    log = `🔧 ${prop.name} needed emergency repairs: -$${repair.toLocaleString()}.`;
  }

  const mortgage = mortgageStep(prop.mortgageBalance || 0, prop.mortgageRatePct || 6.5, prop.weeklyMortgagePayment || 0);
  const net = rent - maintenance - mortgage.payment;

  return {
    property: {
      ...prop,
      currentValuation: valuation,
      weeklyRentalIncome: rent,
      occupancyRate: occupancy,
      occupancyStatus: prop.isLeased ? 'Rented' : 'Vacant',
      mortgageBalance: mortgage.newBalance,
      valuationHistory: [...(prop.valuationHistory || [prop.purchasePrice]), valuation].slice(-26),
    },
    rent, maintenance, mortgage, net, log,
  };
}

export interface PersonalPropertyWeek {
  newPrice: number;
  rentCollected: number;
  upkeep: number;
  mortgage: MortgageStep;
  occupancy: number;
  log?: string;
}

/** Personal property: appreciation follows the market phase (down too),
 *  rent has vacancy/default, mortgage amortises with real interest. */
export function personalPropertyWeek(
  p: { price: number; weeklyUpkeep: number; weeklyRentIncome: number; isRentedOut?: boolean; isMortgaged?: boolean; mortgageRemaining?: number; weeklyMortgage: number; mortgageRatePct?: number; occupancyRate?: number },
  phase: RealEstatePhase, scandal: ScandalSeverity, rng: Rng = Math.random,
): PersonalPropertyWeek {
  const [lo, hi] = PHASE_DRIFT[phase];
  const drift = lo + rng() * (hi - lo);
  const newPrice = Math.max(10000, Math.floor(p.price * (1 + drift)));

  let occupancy = p.isRentedOut ? clamp(p.occupancyRate ?? 90, 0, 100) : 0;
  let rentCollected = 0;
  let log: string | undefined;
  if (p.isRentedOut) {
    const target = phase === 'Hot' ? 96 : phase === 'Stable' ? 92 : phase === 'Cooling' ? 84 : 72;
    occupancy = clamp(Math.round(occupancy + (target - occupancy) * 0.2 + (rng() - 0.5) * 6 - (scandal === 'CRITICAL' ? 3 : 0)), 0, 100);
    rentCollected = Math.floor(p.weeklyRentIncome * (occupancy / 100));
    if (rng() < (phase === 'Slump' ? 0.045 : 0.012)) {
      log = `🏡 Tenant missed rent this week — $0 collected.`;
      rentCollected = 0;
    }
  }

  let upkeep = p.weeklyUpkeep;
  if (rng() < 0.025) {
    const repair = Math.floor(newPrice * (0.0015 + rng() * 0.004));
    upkeep += repair;
    log = `🔧 Property repair bill: -$${repair.toLocaleString()}.`;
  }

  const mortgage = p.isMortgaged
    ? mortgageStep(p.mortgageRemaining ?? Math.round(p.price * 0.8), p.mortgageRatePct || 6.25, p.weeklyMortgage)
    : { payment: 0, interest: 0, principal: 0, newBalance: 0 };

  return { newPrice, rentCollected, upkeep, mortgage, occupancy, log };
}

/** Renovation value-add diminishes hard — no infinite +$35K for $25K loop. */
export function renovationOutcome(price: number, renovationsDone: number, cost: number): { valueAdd: number; rentAdd: number } {
  const factor = Math.max(0.15, 0.85 - renovationsDone * 0.22);
  return {
    valueAdd: Math.floor(Math.min(cost * 1.15, price * 0.06) * factor),
    rentAdd: Math.floor(300 * factor),
  };
}

// ============================================================
// STOCKS / CRYPTO
// ============================================================

/** Quarterly dividend: only profitable companies pay; loss-makers cut to 0. */
export function quarterlyDividend(shares: number, price: number, yieldPct: number, profit: number, week: number): number {
  if (shares <= 0 || yieldPct <= 0 || profit <= 0) return 0;
  if (week % 13 !== 0) return 0;
  return Math.floor(shares * price * (yieldPct / 100) / 4);
}

/** Fees + slippage: whale trades move the price against themselves. */
export function tradeFriction(tradeValue: number, marketCap: number): { fee: number; slippagePct: number; totalCost: number } {
  const fee = Math.floor(tradeValue * 0.001);
  const shareOfCap = marketCap > 0 ? tradeValue / marketCap : 0;
  const slippagePct = clamp(shareOfCap * 0.6, 0, 0.18);
  return { fee, slippagePct, totalCost: fee + Math.floor(tradeValue * slippagePct) };
}

export interface InsiderResult { flagged: boolean; fine: number; message?: string; }
/**
 * Insider scrutiny: board members and >1% holders trading big, or any
 * whale-size trade, can draw an SEC investigation. Fine claws back profit
 * plus a penalty. Trading on your own studio's slate is exactly the risk.
 */
export function insiderScrutiny(
  input: { isBoardMember: boolean; ownershipPct: number; tradeValue: number; profit: number },
  rng: Rng = Math.random,
): InsiderResult {
  const whale = input.tradeValue >= 1000000;
  const insider = input.isBoardMember || input.ownershipPct >= 1;
  if (!insider && !whale) return { flagged: false, fine: 0 };
  const chance = insider && whale ? 0.22 : insider ? 0.1 : 0.05;
  if (rng() >= chance) return { flagged: false, fine: 0 };
  const fine = Math.floor(Math.max(25000, Math.abs(input.profit) * 1.5 + input.tradeValue * 0.02));
  return {
    flagged: true,
    fine,
    message: `⚖️ SEC INVESTIGATION: your trade was flagged for insider-trading review. Fine + disgorgement: -$${fine.toLocaleString()}.`,
  };
}

// ============================================================
// HUBS / FOUNDATION / BOARD SEATS
// ============================================================

/** Global hub: revenue follows regional demand — it can lose money. */
export function hubWeek(
  hub: { weeklyOperatingExpense: number; regionDemandPct?: number },
  scandal: ScandalSeverity, rng: Rng = Math.random,
): { revenue: number; demandPct: number; net: number } {
  const demandPct = clamp(Math.round((hub.regionDemandPct || 100) + (rng() - 0.5) * 10 - (scandal === 'CRITICAL' ? 6 : 0)), 40, 160);
  const revenue = Math.max(0, Math.floor(hub.weeklyOperatingExpense * (demandPct / 100) * (0.75 + rng() * 0.9)));
  return { revenue, demandPct, net: revenue - hub.weeklyOperatingExpense };
}

/** Endowment market return: variable, can be negative. ~7%/yr expected. */
export function foundationWeek(endowment: number, rng: Rng = Math.random): { newEndowment: number; returnAmount: number } {
  const weeklyReturn = 0.0013 + (rng() - 0.52) * 0.012;
  const returnAmount = Math.floor(endowment * weeklyReturn);
  return { newEndowment: Math.max(0, endowment + returnAmount), returnAmount };
}

/** Board retainer paid quarterly; stock grant vests over 4 years. */
export function boardSeatQuarterPay(annualCompensation: number, week: number): number {
  return week % 13 === 0 ? Math.floor(annualCompensation / 4) : 0;
}

// ============================================================
// NET WORTH
// ============================================================

export interface NetWorthInputs {
  cash: number;
  savings: number;
  personalPropertyValue: number;
  personalMortgageDebt: number;
  vehicles: number;
  vault: number;
  businessEquity: number; // valuations (already incl. cash pools)
  businessDebt: number;
  commercialRealEstateValue: number;
  commercialMortgageDebt: number;
  stockHoldings: number;
  cryptoHoldings: number;
  bankLoans: number;
}

export interface NetWorthBreakdown extends NetWorthInputs {
  totalAssets: number;
  totalLiabilities: number;
  netWorth: number;
  liquidAssets: number; // cash + savings + market holdings (sellable this week)
  illiquidAssets: number;
  liquidityRatio: number; // liquid / assets
}

export function netWorthBreakdown(i: NetWorthInputs): NetWorthBreakdown {
  const totalAssets = i.cash + i.savings + i.personalPropertyValue + i.vehicles + i.vault
    + i.businessEquity + i.commercialRealEstateValue + i.stockHoldings + i.cryptoHoldings;
  const totalLiabilities = i.personalMortgageDebt + i.businessDebt + i.commercialMortgageDebt + i.bankLoans;
  const liquidAssets = i.cash + i.savings + i.stockHoldings + i.cryptoHoldings;
  return {
    ...i,
    totalAssets,
    totalLiabilities,
    netWorth: totalAssets - totalLiabilities,
    liquidAssets,
    illiquidAssets: totalAssets - liquidAssets,
    liquidityRatio: totalAssets > 0 ? liquidAssets / totalAssets : 0,
  };
}
