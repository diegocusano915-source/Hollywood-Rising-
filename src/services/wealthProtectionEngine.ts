/**
 * Roadmap 10 — Syndication, Security, Financial Advisor,
 * Financial Reputation & Estate Planning.
 * Pure-ish engine: every dollar is derived from real save state
 * (released films, hired packages/personnel, bank balances/loans,
 * fans/scandal, heirs). No income without a signed deal, no
 * protection without hired coverage, no advisor magic without fees.
 */
import type { NetworkFullState, RoyaltySource, FinancialAdvisor, FinancialReputationRating } from '../types/network';
import type { ReleasedMovie } from '../types/game';
import { processLawyerReview, estateAssets } from './estateEngine';

export const absWeek = (week: number, year: number) => (year - 2026) * 52 + week;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };

export interface WealthContext {
  week: number; year: number; cash: number; fans: number;
  scandal: 'NONE' | 'MINOR' | 'MODERATE' | 'CRITICAL';
  netWorth: number; weeklyIncome: number;
  releasedMovies: ReleasedMovie[];
  childAges?: Record<string, number>;
  rng?: () => number;
}
export interface WealthTickResult {
  cashDelta: number; logs: string[]; txs: { description: string; amount: number; category: string }[];
  fanDelta: number; reputationDelta: number;
  inbox?: Array<{ sender: string; subject: string; body: string }>;
}

/* ---------------- SYNDICATION ---------------- */
const BUYERS = [
  { name: 'NovaStream', window: 'Global Streaming', mult: 1.35, tier: 'Global Streaming' as const },
  { name: 'Silver Peak Cable', window: 'Cable reruns', mult: 1.0, tier: 'Cable Network' as const },
  { name: 'Harbor Broadcast Group', window: 'Worldwide Broadcast', mult: 1.2, tier: 'Worldwide Broadcast' as const },
  { name: 'Local Syndication Co-op', window: 'Local TV', mult: 0.55, tier: 'Local TV' as const },
];

/** Library value from REAL gross/ratings/awards — a flop is worth little. */
export function libraryValue(m: { worldwideGross?: number; audienceRating?: number; criticRating?: number; awardsWon?: number }): number {
  const gross = m.worldwideGross || 0;
  const quality = 0.5 + ((m.audienceRating || 50) + (m.criticRating || 50)) / 200; // 0.5–1.5
  const awards = 1 + Math.min(0.6, (m.awardsWon || 0) * 0.12);
  return Math.round(gross * 0.045 * quality * awards);
}

function makeOffer(src: RoyaltySource, now: number) {
  const buyer = BUYERS[Math.floor(hash(src.id + now) * BUYERS.length)];
  const value = src.libraryValue || 0;
  const term = value > 20_000_000 ? 156 : value > 3_000_000 ? 104 : 52;
  src.buyer = buyer.name; src.window = buyer.window; src.syndicationTier = buyer.tier;
  src.offerTermWeeks = term;
  src.offerUpfront = Math.round(value * 0.18 * buyer.mult);
  src.offerWeekly = Math.max(0, Math.round((value * buyer.mult) / term));
  src.offerExpiresAbsWeek = now + 6;
  src.exclusivity = buyer.mult > 1.1;
  src.backendPct = src.isHit ? 3 : 1;
}

/** Sync catalog from released films. In-cinemas films earn nothing here. */
export function syncSyndication(state: NetworkFullState, movies: ReleasedMovie[], week: number, year: number): RoyaltySource[] {
  const now = absWeek(week, year);
  state.syndicationSources = state.syndicationSources || [];
  for (const m of movies || []) {
    if (m.inCinemas) continue;
    let src = state.syndicationSources.find((s) => s.movieId === m.id || s.title === m.movieTitle);
    const value = libraryValue(m);
    if (!src) {
      src = {
        id: `syn_${m.id}`, movieId: m.id, title: m.movieTitle, type: m.isTvSeries ? 'TV Series' : 'Movie',
        releaseYear: m.releaseYear || year, weeklyRoyaltyAmount: 0, totalRoyaltiesEarned: 0,
        syndicationTier: 'Cable Network', isHit: (m.worldwideGross || 0) > 50_000_000,
        gross: m.worldwideGross || 0, audienceRating: m.audienceRating, criticRating: m.criticRating,
        awardsWon: m.awardsWon || 0, status: 'AVAILABLE', libraryValue: value, demandPct: 100,
      };
      makeOffer(src, now);
      state.syndicationSources.push(src);
    } else {
      src.movieId = m.id; src.gross = m.worldwideGross || 0; src.libraryValue = value;
      src.isHit = (m.worldwideGross || 0) > 50_000_000;
      if (!src.status) { // legacy save: old always-on royalties become a signed deal at current rate
        src.status = src.weeklyRoyaltyAmount > 0 ? 'ACTIVE' : 'AVAILABLE';
        if (src.status === 'ACTIVE') { src.buyer = src.buyer || 'Legacy licence'; src.dealEndAbsWeek = now + 52; src.demandPct = 100; }
        else makeOffer(src, now);
      }
      if (src.status === 'AVAILABLE' && (src.offerExpiresAbsWeek || 0) < now) makeOffer(src, now);
    }
  }
  return state.syndicationSources;
}

export function acceptSyndicationOffer(state: NetworkFullState, id: string, week: number, year: number):
  { success: boolean; cashDelta: number; message: string } {
  const now = absWeek(week, year);
  const src = (state.syndicationSources || []).find((s) => s.id === id);
  if (!src) return { success: false, cashDelta: 0, message: 'Title not found.' };
  if (src.status !== 'AVAILABLE') return { success: false, cashDelta: 0, message: `${src.title} is ${src.status?.toLowerCase()} — no open offer.` };
  if ((src.offerExpiresAbsWeek || 0) < now) { makeOffer(src, now); return { success: false, cashDelta: 0, message: 'That offer expired — a fresh one is on the table.' }; }
  src.status = 'ACTIVE'; src.dealStartAbsWeek = now;
  src.dealEndAbsWeek = now + (src.offerTermWeeks || 52);
  src.weeklyRoyaltyAmount = src.offerWeekly || 0; src.demandPct = 100;
  src.totalRoyaltiesEarned += src.offerUpfront || 0;
  return { success: true, cashDelta: src.offerUpfront || 0, message: `Signed with ${src.buyer}: $${(src.offerUpfront || 0).toLocaleString()} upfront + $${src.weeklyRoyaltyAmount.toLocaleString()}/wk for ${src.offerTermWeeks} weeks${src.exclusivity ? ' (exclusive window)' : ''}.` };
}

/** Sell library rights outright: big cash now, no more royalties ever. */
export function sellLibraryRights(state: NetworkFullState, id: string):
  { success: boolean; cashDelta: number; message: string } {
  const src = (state.syndicationSources || []).find((s) => s.id === id);
  if (!src || src.status === 'SOLD') return { success: false, cashDelta: 0, message: 'Rights already sold or title missing.' };
  const price = Math.round((src.libraryValue || 0) * (src.status === 'ACTIVE' ? 0.55 : 0.8));
  src.status = 'SOLD'; src.weeklyRoyaltyAmount = 0; src.totalRoyaltiesEarned += price;
  return { success: true, cashDelta: price, message: `Sold ${src.title} library rights for $${price.toLocaleString()}. No further royalties.` };
}

/* ---------------- SECURITY ---------------- */
const ROLE_COVERAGE: Record<string, string> = {
  Bodyguards: 'personal', Drivers: 'travel', 'Residence Guards': 'home', 'Travel Guards': 'travel',
  'Studio Guards': 'studio', 'Vault Guards': 'vault', 'Cyber Specialists': 'cyber',
  'Private Investigators': 'personal', 'Medical Response Team': 'personal', 'K9 Unit': 'home',
};
const PKG_COVERAGE: Record<string, string> = {
  Bodyguards: 'personal', 'Home Defense': 'home', 'Cyber Security': 'cyber',
  'Executive Protection': 'personal', 'Travel Security': 'travel', 'Property Security': 'home', 'Vault Security': 'vault',
};
const TRAINING_MULT: Record<string, number> = { Standard: 1, Tactical: 1.4, Elite: 1.9, 'Special Forces': 2.5 };

/** Coverage by area with diminishing returns — stacking one area leaves gaps. */
export function securityCoverage(state: NetworkFullState): { coverage: Record<string, number>; protection: number; weeklyCost: number } {
  const raw: Record<string, number> = { personal: 0, home: 0, cyber: 0, travel: 0, studio: 0, vault: 0 };
  let weeklyCost = 0;
  for (const p of state.securityPackages || []) if (p.isHired) {
    raw[PKG_COVERAGE[p.category] || 'personal'] += p.protectionRatingBonus; weeklyCost += p.weeklyCost;
  }
  for (const p of state.securityPersonnel || []) if (p.isHired) {
    raw[ROLE_COVERAGE[p.role] || 'personal'] += 7 * (TRAINING_MULT[p.trainingLevel] || 1); weeklyCost += p.weeklySalary;
  }
  const coverage: Record<string, number> = {};
  for (const k of Object.keys(raw)) coverage[k] = Math.round(100 * (1 - Math.exp(-raw[k] / 45)));
  const protection = Math.round(Object.values(coverage).reduce((a, b) => a + b, 0) / 6);
  return { coverage, protection, weeklyCost };
}

/** Threat scales with real fame/wealth/scandal. Unknowns are ignored. */
export function threatLevel(ctx: Pick<WealthContext, 'fans' | 'netWorth' | 'scandal'>): number {
  const fame = clamp(Math.log10(Math.max(1, ctx.fans)) * 11 - 22, 0, 55);
  const wealth = clamp(Math.log10(Math.max(1, ctx.netWorth)) * 6 - 30, 0, 25);
  const scandal = ctx.scandal === 'CRITICAL' ? 22 : ctx.scandal === 'MODERATE' ? 13 : ctx.scandal === 'MINOR' ? 6 : 0;
  return Math.round(clamp(fame + wealth + scandal, 0, 100));
}

/* ---------------- FINANCIAL REPUTATION ---------------- */
export function computeFinancialReputation(state: NetworkFullState, ctx: WealthContext) {
  const bank = state.bankAccount;
  const factors: { label: string; points: number }[] = [];
  const add = (label: string, points: number) => factors.push({ label, points: Math.round(points) });
  add('Credit score', ((bank?.creditScore || 320) - 300) / 550 * 38);
  const debt = (bank?.activeLoans || []).reduce((s, l) => s + l.balanceRemaining, 0)
    + Object.values(bank?.cardBalances || {}).reduce((a, b) => a + b, 0);
  const dti = ctx.weeklyIncome > 0 ? debt / (ctx.weeklyIncome * 52) : debt > 0 ? 2 : 0;
  add('Debt load', clamp(18 - dti * 14, -12, 18));
  add('Payment history', clamp((bank?.onTimePaymentsCount || 0) * 0.4 - (bank?.missedPaymentsCount || 0) * 3 - (bank?.loanDefaultsCount || 0) * 10, -20, 14));
  add('Liquidity', clamp(Math.log10(Math.max(1, ctx.cash + (bank?.savingsBalance || 0))) * 3 - 9, -6, 12));
  add('Tax compliance', ((bank?.taxComplianceScore ?? 70) - 50) / 5);
  if (bank?.bankruptcy) add('Bankruptcy on file', -22);
  if (state.hiredAdvisorId && !state.advisorPaused) add('Advisor retained', 4);
  if (state.estatePlan?.status === 'OFFICIALLY_REGISTERED') add('Estate registered', 3);
  const score = Math.round(clamp(28 + factors.reduce((s, f) => s + f.points, 0), 0, 100));
  const rating: FinancialReputationRating = score >= 92 ? 'AAA' : score >= 84 ? 'AA' : score >= 74 ? 'A' : score >= 62 ? 'BBB' : score >= 50 ? 'BB' : score >= 38 ? 'B' : 'CCC';
  return {
    score, rating, factors, updatedAbsWeek: absWeek(ctx.week, ctx.year),
    loanRateAdjustmentPct: Math.round((60 - score) / 12 * 10) / 10, // good rep = cheaper loans
    dealTrustPct: clamp(40 + score * 0.6, 40, 100),
  };
}

/* ---------------- ESTATE ---------------- */
export function estateAssessment(state: NetworkFullState, netWorth: number) {
  const plan = state.estatePlan;
  const heirs = plan?.heirAllocations || [];
  const allocated = heirs.reduce((s, h) => s + (h.percentage || 0), 0);
  const registered = plan?.status === 'OFFICIALLY_REGISTERED';
  const taxable = Math.max(0, netWorth - 13_000_000);
  const estateTaxEstimate = Math.round(taxable * 0.4 * (registered ? 0.55 : 1)); // planning shelters part
  const disputeRiskPct = Math.round(clamp(
    (registered ? 6 : 34) + Math.abs(100 - allocated) * 0.5 + Math.max(0, heirs.length - 3) * 4
    - (plan?.trustFundBalance ? 8 : 0), 2, 92));
  const probateRiskPct = Math.round(clamp((registered ? 8 : 55) - (plan?.trustFundBalance ? 6 : 0), 3, 90));
  const legacyScore = Math.round(clamp(
    (registered ? 30 : plan?.willCreated ? 12 : 0)
    + clamp(Math.log10(Math.max(1, plan?.foundationBalance || 0)) * 4 - 12, 0, 28)
    + clamp(Math.log10(Math.max(1, plan?.trustFundBalance || 0)) * 3 - 9, 0, 22)
    + (allocated >= 99 && allocated <= 101 ? 12 : 0)
    + clamp((plan?.foundationImpactScore || 0) / 4, 0, 8), 0, 100));
  return { allocated, estateTaxEstimate, disputeRiskPct, probateRiskPct, legacyScore };
}

export function contributeEstate(state: NetworkFullState, kind: 'trust' | 'foundation', amount: number, cash: number):
  { success: boolean; cashDelta: number; message: string } {
  if (amount <= 0 || amount > cash) return { success: false, cashDelta: 0, message: 'Amount exceeds available cash.' };
  const plan = state.estatePlan;
  if (kind === 'trust') plan.trustFundBalance = (plan.trustFundBalance || 0) + amount;
  else { plan.foundationBalance = (plan.foundationBalance || 0) + amount; plan.foundationImpactScore = clamp((plan.foundationImpactScore || 0) + amount / 250_000, 0, 100); }
  plan.totalContributed = (plan.totalContributed || 0) + amount;
  return { success: true, cashDelta: -amount, message: `$${amount.toLocaleString()} moved into the ${kind === 'trust' ? 'family trust' : plan.foundationName || 'foundation'}.` };
}

/* ---------------- WEEKLY TICK ---------------- */
export function processWealthWeek(
  state: NetworkFullState, ctx: WealthContext, advisors: FinancialAdvisor[],
): WealthTickResult {
  const rng = ctx.rng || Math.random;
  const now = absWeek(ctx.week, ctx.year);
  const out: WealthTickResult = { cashDelta: 0, logs: [], txs: [], fanDelta: 0, reputationDelta: 0 };
  if (state.lastWealthWeek === now) return out; // idempotent per week
  state.lastWealthWeek = now;
  const pay = (desc: string, amount: number, category: string) => {
    if (!amount) return; out.cashDelta += amount;
    out.txs.push({ description: desc, amount, category });
  };

  // Syndication: signed deals pay, demand decays, expiry -> fresh offer
  syncSyndication(state, ctx.releasedMovies, ctx.week, ctx.year);
  for (const src of state.syndicationSources || []) {
    if (src.status !== 'ACTIVE') continue;
    if (now > (src.dealEndAbsWeek || 0)) {
      src.status = 'AVAILABLE'; src.weeklyRoyaltyAmount = 0; makeOffer(src, now);
      out.logs.push(`📺 ${src.buyer} licence for ${src.title} expired — new offer on the table.`);
      continue;
    }
    src.demandPct = Math.max(35, (src.demandPct ?? 100) - 0.6);
    const amount = Math.round((src.offerWeekly || src.weeklyRoyaltyAmount) * (src.demandPct / 100));
    src.weeklyRoyaltyAmount = amount; src.totalRoyaltiesEarned += amount; src.lastPaidAbsWeek = now;
    pay(`Syndication royalty: ${src.title} (${src.buyer})`, amount, 'Syndication');
    if (amount > 0) out.logs.push(`📺 $${amount.toLocaleString()} syndication royalty — ${src.title} via ${src.buyer}.`);
  }

  // Security: incident only when threat is real; coverage decides outcome
  const { coverage, protection } = securityCoverage(state);
  const threat = threatLevel(ctx);
  state.securityThreat = { ...(state.securityThreat || { incidents: 0, breaches: 0 }), level: threat, protection, coverage, updatedAbsWeek: now };
  const incidentChance = clamp((threat - protection) / 220, 0, 0.4) + (threat > 55 ? 0.03 : 0);
  if (threat >= 18 && rng() < incidentChance) {
    const weakest = Object.entries(coverage).sort((a, b) => a[1] - b[1])[0];
    const kind = weakest[0] === 'cyber' ? 'Account hack attempt' : weakest[0] === 'home' ? 'Estate break-in attempt'
      : weakest[0] === 'vault' ? 'Vault burglary attempt' : weakest[0] === 'travel' ? 'Travel ambush by paparazzi'
      : weakest[0] === 'studio' ? 'Set intrusion / script leak' : 'Stalker confrontation';
    state.securityThreat.incidents++;
    if (rng() * 100 < weakest[1] + 18) {
      state.securityLogs = [{ week: ctx.week, incidentName: kind, status: 'THWARTED' as const, details: `${weakest[0]} coverage (${weakest[1]}%) stopped it. Threat ${threat}, protection ${protection}.` }, ...(state.securityLogs || [])].slice(0, 40);
      out.logs.push(`🛡️ Security thwarted: ${kind.toLowerCase()}.`);
    } else {
      state.securityThreat.breaches++;
      const loss = Math.round(clamp(ctx.netWorth * 0.004, 2_000, 400_000) * (state.securityThreat.insured ? 0.25 : 1));
      pay(`Security breach loss: ${kind}`, -loss, 'Security');
      out.fanDelta -= Math.round(ctx.fans * 0.004); out.reputationDelta -= 2;
      state.securityLogs = [{ week: ctx.week, incidentName: kind, status: 'BREACHED' as const, details: `${weakest[0]} coverage only ${weakest[1]}%. Lost $${loss.toLocaleString()}${state.securityThreat.insured ? ' (insurance covered 75%)' : ' — no kidnap/property insurance'}.` }, ...(state.securityLogs || [])].slice(0, 40);
      out.logs.push(`🚨 Security breach: ${kind} — lost $${loss.toLocaleString()}. Weakest coverage: ${weakest[0]}.`);
    }
  }
  if (state.securityThreat.insured) pay('Kidnap & property insurance premium', -(state.securityThreat.insuranceWeekly || 0), 'Security');

  // Financial advisor: fee, real advice, portfolio effect, fraud risk
  const adv = advisors.find((a) => a.id === state.hiredAdvisorId);
  if (adv) {
    const fee = adv.weeklyRetainer;
    if (ctx.cash + out.cashDelta < fee) {
      state.advisorPaused = true;
      out.logs.push(`📈 ${adv.name} paused — retainer $${fee.toLocaleString()}/wk unaffordable. No fee charged.`);
    } else {
      state.advisorPaused = false;
      pay(`Financial advisor retainer: ${adv.name}`, -fee, 'Advisor');
      const skill = adv.skill ?? 60; const integrity = adv.integrity ?? 85;
      const invested = (state.bankAccount?.investmentBalance || 0) + (state.bankAccount?.savingsBalance || 0);
      const gain = invested > 0 ? Math.round(invested * (skill - 55) / 100 * 0.0016) : 0;
      if (gain > 0) { state.bankAccount.investmentBalance = (state.bankAccount.investmentBalance || 0) + gain; }
      const taxSaved = Math.round(ctx.weeklyIncome * (adv.taxReductionPct / 100) * 0.08);
      if (taxSaved > 0) pay(`Advisor tax optimisation (${adv.firm})`, taxSaved, 'Advisor');
      let fraudLoss = 0;
      if (integrity < 70 && invested > 50_000 && rng() < (70 - integrity) / 900) {
        fraudLoss = Math.round(invested * 0.06);
        state.bankAccount.investmentBalance = Math.max(0, (state.bankAccount.investmentBalance || 0) - fraudLoss);
        out.logs.push(`⚠️ Advisor fraud suspected at ${adv.firm}: $${fraudLoss.toLocaleString()} missing from investments.`);
        out.reputationDelta -= 3;
      }
      const rep = computeFinancialReputation(state, ctx);
      const recs: string[] = [];
      if (rep.score < 55) recs.push('Rebuild financial reputation before taking new debt — rates are punitive.');
      if (ctx.cash > fee * 40 && invested < ctx.cash * 0.3) recs.push('Excess cash is idle — move part into investments/savings goals.');
      if (threat > protection + 15) recs.push(`Security gap: threat ${threat} vs protection ${protection}. Hire coverage or insurance.`);
      if (!(state.syndicationSources || []).some((s) => s.status === 'ACTIVE') && (state.syndicationSources || []).length)
        recs.push('Unsigned syndication offers are sitting idle — library rights earn nothing unsigned.');
      if (state.estatePlan?.status !== 'OFFICIALLY_REGISTERED' && ctx.netWorth > 1_000_000)
        recs.push('Estate plan is not registered — probate/dispute risk is eating legacy value.');
      if (!recs.length) recs.push('Position is balanced. Keep debt service under 30% of income.');
      state.advisorReports = [{
        week: ctx.week, summary: `${adv.name} (${adv.firm}) — ${adv.specialty || 'wealth strategy'}`,
        recommendations: recs.slice(0, 3), taxSaved, feeCharged: fee, portfolioGain: gain, fraudLoss,
        riskScore: rep.score,
      }, ...(state.advisorReports || [])].slice(0, 30);
      out.logs.push(`📈 Advisor ${adv.name}: fee $${fee.toLocaleString()}${taxSaved ? `, tax saved $${taxSaved.toLocaleString()}` : ''}${gain ? `, portfolio +$${gain.toLocaleString()}` : ''}.`);
    }
  }

  // Estate: weekly trust/foundation contributions move real cash
  const plan = state.estatePlan;
  if (plan) {
    for (const [kind, amt] of [['trust', plan.trustWeeklyContribution || 0], ['foundation', plan.foundationWeeklyContribution || 0]] as const) {
      if (amt > 0 && ctx.cash + out.cashDelta >= amt) {
        const r = contributeEstate(state, kind, amt, ctx.cash + out.cashDelta);
        if (r.success) { pay(`${kind === 'trust' ? 'Family trust' : 'Foundation'} contribution`, -amt, 'Estate'); out.logs.push(`🏛️ $${amt.toLocaleString()} into the ${kind}.`); }
      } else if (amt > 0) out.logs.push(`🏛️ ${kind} contribution skipped — insufficient cash.`);
    }
    // Roadmap 3 #14: family lawyer finishes reading (2-5 days) -> inbox letter
    const letter = processLawyerReview(plan, now, estateAssets(state, ctx.cash), Math.max(0, ctx.netWorth), ctx.childAges || {});
    if (letter) { (out.inbox = out.inbox || []).push(letter); out.logs.push(`📜 ${letter.sender} wrote to your inbox about your will.`); }
    const a = estateAssessment(state, ctx.netWorth);
    plan.estateTaxEstimate = a.estateTaxEstimate; plan.probateRiskPct = a.probateRiskPct;
    plan.disputeRiskPct = a.disputeRiskPct; plan.legacyScore = a.legacyScore; plan.lastEstateWeek = now;
    if (plan.contestedByFamily && rng() < 0.2) {
      const legal = Math.round(clamp(ctx.netWorth * 0.002, 5_000, 250_000));
      pay('Estate dispute legal costs', -legal, 'Estate');
      out.logs.push(`⚖️ Family estate dispute burned $${legal.toLocaleString()} in legal costs.`);
    }
  }

  // Financial reputation snapshot (feeds loan pricing / deal trust)
  state.financialReputation = computeFinancialReputation(state, ctx);
  if (state.bankAccount) {
    state.bankAccount.bankReputation = state.financialReputation.score;
    state.bankAccount.reputationRating = state.financialReputation.rating;
  }
  return out;
}
