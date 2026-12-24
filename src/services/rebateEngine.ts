/**
 * REBATES (roadmap 9) — production tax rebates + card cashback.
 * Real rules, no instant money: a rebate is estimated from where you shoot,
 * qualified against local-crew / minimum-spend / cultural-test rules, filed
 * at wrap, audited, and only paid weeks later. A bridge loan can advance
 * against it — at a fee + interest, repaid from the payout, shortfall owed.
 * Denied/reduced claims are real losses if you bridged against them.
 */
import { PersonalStudioState, StudioProject, StudioRebateClaim } from '../types/game';
import { politicsPolicyEffects } from './livingFeedWorld';

export interface RebateJurisdiction {
  id: string; name: string; match: string[];
  ratePct: number;            // % of qualifying local spend returned
  cap: number;                // per-project cap, 0 = uncapped
  minLocalSpend: number;      // qualifying spend floor to claim at all
  localCrewPct: number;       // required % local crew
  culturalPoints: number;     // required cultural-test points (0 = none)
  payoutDelayWeeks: number;   // wrap -> cash, the cashflow gap
  auditStrictness: number;    // 0-100, drives audit + reduction odds
  note: string;
}

export const REBATE_JURISDICTIONS: RebateJurisdiction[] = [
  { id: 'georgia', name: 'Georgia, USA', match: ['Atlanta'], ratePct: 30, cap: 0, minLocalSpend: 500000, localCrewPct: 50, culturalPoints: 0, payoutDelayWeeks: 26, auditStrictness: 45, note: '30% uncapped, logo in credits. Slow state payout.' },
  { id: 'california', name: 'California, USA', match: ['Los Angeles'], ratePct: 20, cap: 25000000, minLocalSpend: 1000000, localCrewPct: 60, culturalPoints: 0, payoutDelayWeeks: 30, auditStrictness: 70, note: 'Capped and competitive — allocation is not guaranteed.' },
  { id: 'newyork', name: 'New York, USA', match: ['New York'], ratePct: 25, cap: 15000000, minLocalSpend: 1000000, localCrewPct: 60, culturalPoints: 0, payoutDelayWeeks: 28, auditStrictness: 65, note: '25% on below-the-line local spend.' },
  { id: 'louisiana', name: 'Louisiana, USA', match: ['New Orleans'], ratePct: 25, cap: 0, minLocalSpend: 300000, localCrewPct: 50, culturalPoints: 0, payoutDelayWeeks: 24, auditStrictness: 55, note: 'Base 25%, locals push it higher.' },
  { id: 'uk', name: 'United Kingdom', match: ['London', 'Manchester', 'Edinburgh', ', UK'], ratePct: 25, cap: 0, minLocalSpend: 1000000, localCrewPct: 55, culturalPoints: 16, payoutDelayWeeks: 20, auditStrictness: 60, note: '25% (34% indie band in real life) — cultural test required.' },
  { id: 'canada', name: 'Canada', match: ['Toronto', 'Vancouver', 'Montreal', 'Canada'], ratePct: 30, cap: 0, minLocalSpend: 500000, localCrewPct: 65, culturalPoints: 0, payoutDelayWeeks: 22, auditStrictness: 50, note: 'Federal + provincial stack on local labour.' },
  { id: 'australia', name: 'Australia', match: ['Sydney', 'Melbourne', 'Australia'], ratePct: 30, cap: 0, minLocalSpend: 1000000, localCrewPct: 60, culturalPoints: 0, payoutDelayWeeks: 24, auditStrictness: 55, note: '30% location offset for big shoots.' },
  { id: 'nz', name: 'New Zealand', match: ['Auckland', 'Wellington', 'NZ'], ratePct: 20, cap: 0, minLocalSpend: 1000000, localCrewPct: 60, culturalPoints: 0, payoutDelayWeeks: 20, auditStrictness: 45, note: '20% + possible 5% uplift for local benefit.' },
  { id: 'southafrica', name: 'South Africa', match: ['Cape Town'], ratePct: 25, cap: 8000000, minLocalSpend: 500000, localCrewPct: 70, culturalPoints: 0, payoutDelayWeeks: 32, auditStrictness: 75, note: 'Generous rate, famously slow payment.' },
  { id: 'nigeria', name: 'Nigeria', match: ['Lagos'], ratePct: 15, cap: 3000000, minLocalSpend: 200000, localCrewPct: 75, culturalPoints: 10, payoutDelayWeeks: 36, auditStrictness: 80, note: 'Emerging incentive — local crew and story points matter.' },
  { id: 'spain', name: 'Spain', match: ['Madrid', 'Barcelona', 'Seville'], ratePct: 30, cap: 10000000, minLocalSpend: 1000000, localCrewPct: 55, culturalPoints: 12, payoutDelayWeeks: 26, auditStrictness: 60, note: '30% first million, then 25% — modelled flat with cap.' },
  { id: 'czechia', name: 'Czechia', match: ['Prague'], ratePct: 20, cap: 0, minLocalSpend: 500000, localCrewPct: 60, culturalPoints: 8, payoutDelayWeeks: 18, auditStrictness: 50, note: 'Prague stages + 20% back, faster payout.' },
  { id: 'morocco', name: 'Morocco', match: ['Marrakech'], ratePct: 20, cap: 5000000, minLocalSpend: 500000, localCrewPct: 65, culturalPoints: 0, payoutDelayWeeks: 30, auditStrictness: 70, note: 'Desert unit favourite, paperwork heavy.' },
  { id: 'thailand', name: 'Thailand', match: ['Bangkok'], ratePct: 15, cap: 5000000, minLocalSpend: 500000, localCrewPct: 60, culturalPoints: 0, payoutDelayWeeks: 24, auditStrictness: 60, note: '15-20% tiered by local spend.' },
  { id: 'uae', name: 'UAE (Abu Dhabi model)', match: ['Dubai', 'Doha', 'Abu Dhabi'], ratePct: 30, cap: 0, minLocalSpend: 2000000, localCrewPct: 40, culturalPoints: 0, payoutDelayWeeks: 16, auditStrictness: 40, note: 'High rate, fast cash, content review.' },
  { id: 'hungary-eu', name: 'EU Stage Hub', match: ['Berlin', 'Munich', 'Paris', 'Nice', 'Rome', 'Venice', 'Milan', 'Lisbon', 'Amsterdam', 'Brussels', 'Vienna', 'Warsaw', 'Athens'], ratePct: 25, cap: 12000000, minLocalSpend: 1000000, localCrewPct: 55, culturalPoints: 14, payoutDelayWeeks: 24, auditStrictness: 65, note: 'European cultural-test regimes, modelled as one hub.' },
];

export const jurisdictionForLocation = (locationName: string): RebateJurisdiction | null =>
  REBATE_JURISDICTIONS.find((j) => j.match.some((m) => locationName.includes(m))) || null;

export const absWeek = (week: number, year: number) => year * 52 + week;

/** Qualifying spend: location share of budget, above-the-line trimmed. */
export function qualifyingSpend(budget: number, allocationPct: number): number {
  return Math.round(budget * (allocationPct / 100) * 0.8);
}

export interface QualifyResult { ok: boolean; reasons: string[]; eligibleSpend: number; estimated: number; }

export function qualifyRebate(j: RebateJurisdiction, budget: number, allocationPct: number, localCrewPct: number, culturalPoints: number): QualifyResult {
  const eligibleSpend = qualifyingSpend(budget, allocationPct);
  const reasons: string[] = [];
  if (eligibleSpend < j.minLocalSpend) reasons.push(`Local spend $${eligibleSpend.toLocaleString()} below $${j.minLocalSpend.toLocaleString()} minimum`);
  if (localCrewPct < j.localCrewPct) reasons.push(`Local crew ${localCrewPct}% below ${j.localCrewPct}% required`);
  if (culturalPoints < j.culturalPoints) reasons.push(`Cultural test ${culturalPoints}/${j.culturalPoints} points`);
  let estimated = Math.round(eligibleSpend * j.ratePct / 100);
  if (j.cap > 0) estimated = Math.min(estimated, j.cap);
  return { ok: reasons.length === 0, reasons, eligibleSpend, estimated: reasons.length === 0 ? estimated : 0 };
}

/** Jurisdiction as it stands this week (politics can lift California). */
export function effectiveJurisdiction(j: RebateJurisdiction, week: number, year: number): RebateJurisdiction {
  const bonus = j.id === 'california' ? politicsPolicyEffects(week, year).californiaRebateBonusPct : 0;
  return bonus ? { ...j, ratePct: j.ratePct + bonus } : j;
}

/** Audit odds from compliance margin + strictness — same maths fileClaims rolls against. */
export function auditRisk(j: RebateJurisdiction, localCrewPct: number, culturalPoints: number) {
  const crewMargin = localCrewPct - j.localCrewPct;
  const cultureMargin = culturalPoints - j.culturalPoints;
  const risk = Math.max(0, (j.auditStrictness / 100) * 0.35 - Math.min(0.2, crewMargin * 0.01) - Math.min(0.1, cultureMargin * 0.01));
  return {
    deniedPct: risk * 0.35 * 100,
    reducedPct: risk * 0.65 * 100,
    cleanPct: (1 - risk) * 100,
  };
}

export interface RebatePlan {
  jurisdiction: RebateJurisdiction | null;
  ok: boolean; reasons: string[];
  eligibleSpend: number; uncappedAmount: number; capApplied: boolean;
  estimatedAmount: number; complianceCost: number; netAfterCompliance: number;
  audit: { deniedPct: number; reducedPct: number; cleanPct: number } | null;
  expectedPayout: number; payoutDelayWeeks: number;
  bridge: { advance: number; fee: number; cashNow: number; interestRatePct: number; estInterest: number } | null;
}

/**
 * Tax Incentive Planner: what a shoot in one place really nets — eligible
 * spend, cap, compliance cost, audit odds, payout delay and bridge terms.
 * Pure maths over the same rules claims are filed under; nothing is paid here.
 */
export function planRebate(locationName: string, budget: number, allocationPct: number, localCrewPct: number, culturalPoints: number, week = 1, year = 2026): RebatePlan {
  const base = jurisdictionForLocation(locationName);
  const cost = complianceCost(budget, localCrewPct, culturalPoints);
  if (!base) {
    return { jurisdiction: null, ok: false, reasons: ['No production incentive in this jurisdiction'], eligibleSpend: 0, uncappedAmount: 0, capApplied: false, estimatedAmount: 0, complianceCost: cost, netAfterCompliance: -cost, audit: null, expectedPayout: 0, payoutDelayWeeks: 0, bridge: null };
  }
  const j = effectiveJurisdiction(base, week, year);
  const q = qualifyRebate(j, budget, allocationPct, localCrewPct, culturalPoints);
  const uncappedAmount = Math.round(q.eligibleSpend * j.ratePct / 100);
  const audit = auditRisk(j, localCrewPct, culturalPoints);
  // Reduced claims lose 15-50% (avg ~32.5%); denied lose everything.
  const expectedPayout = Math.round(q.estimated * (1 - audit.deniedPct / 100 - (audit.reducedPct / 100) * 0.325));
  const advance = Math.round(q.estimated * 0.8);
  const fee = Math.round(advance * 0.02);
  return {
    jurisdiction: j, ok: q.ok, reasons: q.reasons,
    eligibleSpend: q.eligibleSpend, uncappedAmount,
    capApplied: j.cap > 0 && uncappedAmount > j.cap,
    estimatedAmount: q.estimated, complianceCost: cost,
    netAfterCompliance: q.estimated - cost, audit, expectedPayout,
    payoutDelayWeeks: j.payoutDelayWeeks,
    bridge: q.ok && q.estimated > 0 ? { advance, fee, cashNow: advance - fee, interestRatePct: 11, estInterest: Math.round(advance * 0.11 * j.payoutDelayWeeks / 52) } : null,
  };
}

/**
 * Estimate claims for a project from its real locations. One claim per
 * jurisdiction (allocations merged). Non-qualifying locations produce a
 * claim marked ineligible with reasons — visible, never paid.
 */
export function estimateClaims(proj: StudioProject, week: number, year: number): StudioRebateClaim[] {
  const byJur = new Map<string, { j: RebateJurisdiction; pct: number; locations: string[] }>();
  const ineligible: StudioRebateClaim[] = [];
  for (const loc of proj.locations || []) {
    const j = jurisdictionForLocation(loc.name);
    if (!j) {
      ineligible.push({
        id: `reb_${proj.id}_none_${loc.name.replace(/\W+/g, '')}`, projectId: proj.id, projectTitle: proj.title,
        jurisdictionId: 'none', jurisdictionName: loc.name, locationNames: [loc.name], ratePct: 0,
        eligibleSpend: 0, estimatedAmount: 0, status: 'INELIGIBLE',
        localCrewPct: proj.localCrewPct ?? 50, culturalPoints: proj.culturalPoints ?? 0,
        reasons: ['No production incentive in this jurisdiction'], createdAbsWeek: absWeek(week, year),
      });
      continue;
    }
    const cur = byJur.get(j.id) || { j, pct: 0, locations: [] };
    cur.pct += loc.allocationPct; cur.locations.push(loc.name);
    byJur.set(j.id, cur);
  }
  const claims: StudioRebateClaim[] = [...ineligible];
  for (const { j, pct, locations } of byJur.values()) {
    const effJ = effectiveJurisdiction(j, week, year);
    const q = qualifyRebate(effJ, proj.totalBudget, pct, proj.localCrewPct ?? 50, proj.culturalPoints ?? 0);
    claims.push({
      id: `reb_${proj.id}_${j.id}`, projectId: proj.id, projectTitle: proj.title,
      jurisdictionId: j.id, jurisdictionName: j.name, locationNames: locations, ratePct: effJ.ratePct,
      eligibleSpend: q.eligibleSpend, estimatedAmount: q.estimated,
      status: q.ok ? 'ESTIMATED' : 'INELIGIBLE',
      localCrewPct: proj.localCrewPct ?? 50, culturalPoints: proj.culturalPoints ?? 0,
      reasons: q.reasons, createdAbsWeek: absWeek(week, year),
    });
  }
  return claims;
}

/** Compliance choices cost money: local crew + cultural points aren't free. */
export function complianceCost(budget: number, localCrewPct: number, culturalPoints: number): number {
  // Hiring/training local crew above a 40% baseline + cultural consultants,
  // local writers, post house — priced off budget.
  const crew = Math.max(0, localCrewPct - 40) / 100 * budget * 0.04;
  const culture = culturalPoints * budget * 0.0006;
  return Math.round(crew + culture);
}

const seeded = (seed: string) => { let h = 2166136261; for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return ((h >>> 0) % 10000) / 10000; };

/**
 * File estimated claims at wrap. Audit outcome is decided from compliance
 * margin + jurisdiction strictness (deterministic per claim): clean margin
 * pays in full, borderline gets reduced, thin compliance can be denied.
 */
export function fileClaims(state: PersonalStudioState, proj: StudioProject, week: number, year: number): string[] {
  const msgs: string[] = [];
  state.rebateClaims = state.rebateClaims || [];
  // Refresh estimates from final locations/budget, keep any bridged claim.
  const fresh = estimateClaims(proj, week, year);
  for (const f of fresh) {
    const existing = state.rebateClaims.find((c) => c.id === f.id);
    if (existing && existing.status !== 'ESTIMATED' && existing.status !== 'INELIGIBLE') continue;
    if (existing) Object.assign(existing, f); else state.rebateClaims.unshift(f);
    const claim = state.rebateClaims.find((c) => c.id === f.id)!;
    if (claim.status === 'INELIGIBLE') {
      msgs.push(`🧾 Rebate ineligible in ${claim.jurisdictionName} for "${proj.title}": ${claim.reasons.join('; ')}.`);
      continue;
    }
    const j = REBATE_JURISDICTIONS.find((x) => x.id === claim.jurisdictionId)!;
    claim.status = 'FILED';
    claim.filedAbsWeek = absWeek(week, year);
    claim.payoutAbsWeek = absWeek(week, year) + j.payoutDelayWeeks;
    const roll = seeded(claim.id + 'audit');
    const risk = 1 - auditRisk(j, claim.localCrewPct, claim.culturalPoints).cleanPct / 100;
    if (roll < risk * 0.35) {
      claim.auditOutcome = 'DENIED';
      claim.approvedAmount = 0;
      claim.auditNote = 'Audit disallowed core spend — receipts/crew residency failed verification.';
    } else if (roll < risk) {
      const cut = 0.15 + seeded(claim.id + 'cut') * 0.35;
      claim.auditOutcome = 'REDUCED';
      claim.approvedAmount = Math.round(claim.estimatedAmount * (1 - cut));
      claim.auditNote = `Audit trimmed ${Math.round(cut * 100)}% of claimed spend.`;
    } else {
      claim.auditOutcome = 'APPROVED';
      claim.approvedAmount = claim.estimatedAmount;
      claim.auditNote = 'Audit clean.';
    }
    msgs.push(`🧾 Rebate filed: "${proj.title}" ${j.name} ${j.ratePct}% ≈ $${claim.estimatedAmount.toLocaleString()} — cash in ~${j.payoutDelayWeeks} weeks if audit passes.`);
  }
  return msgs;
}

export interface BridgeQuote { advance: number; fee: number; cashNow: number; interestRatePct: number; }
export function bridgeQuote(claim: StudioRebateClaim): BridgeQuote {
  const base = claim.estimatedAmount; // lender advances on estimate; audit outcome is the borrower's risk
  const advance = Math.round(base * 0.8);          // lenders advance 80%
  const fee = Math.round(advance * 0.02);          // 2% origination
  return { advance, fee, cashNow: advance - fee, interestRatePct: 11 };
}

/** Take a bridge loan against a filed claim. Cash now, repaid from payout. */
export function takeBridgeLoan(state: PersonalStudioState, claimId: string, week: number, year: number) {
  const claim = (state.rebateClaims || []).find((c) => c.id === claimId);
  if (!claim) return { success: false, message: 'Claim not found.', moneyDelta: 0 };
  if (claim.status !== 'FILED') return { success: false, message: 'Bridge loans need a filed claim awaiting payout.', moneyDelta: 0 };
  if (claim.bridge) return { success: false, message: 'Already bridged against this claim.', moneyDelta: 0 };
  const q = bridgeQuote(claim);
  claim.bridge = { principal: q.advance, fee: q.fee, interestRatePct: q.interestRatePct, owed: q.advance, takenAbsWeek: absWeek(week, year) };
  state.debtOwed = (state.debtOwed || 0) + q.advance;
  return {
    success: true, moneyDelta: q.cashNow,
    message: `🌉 Bridge loan: +$${q.cashNow.toLocaleString()} now (80% of expected rebate, $${q.fee.toLocaleString()} fee, ${q.interestRatePct}% interest). Repaid from the ${claim.jurisdictionName} payout — shortfall stays owed.`,
  };
}

/**
 * Weekly rebate tick: bridge interest accrues; at payout week the approved
 * amount lands, bridge is repaid first, any shortfall remains as debt.
 * Returns real money delta + messages. Idempotent per week via status.
 */
export function processRebateWeek(state: PersonalStudioState, week: number, year: number): { messages: string[]; moneyDelta: number } {
  const messages: string[] = []; let moneyDelta = 0;
  const now = absWeek(week, year);
  for (const claim of state.rebateClaims || []) {
    if (claim.status !== 'FILED') continue;
    if (claim.bridge && claim.bridge.owed > 0 && claim.lastInterestAbsWeek !== now) {
      const interest = Math.round(claim.bridge.owed * claim.bridge.interestRatePct / 100 / 52);
      claim.bridge.owed += interest;
      state.debtOwed = (state.debtOwed || 0) + interest;
      claim.lastInterestAbsWeek = now;
    }
    if (claim.payoutAbsWeek === undefined || now < claim.payoutAbsWeek) continue;
    const approved = claim.approvedAmount ?? 0;
    claim.paidAmount = approved;
    claim.paidAbsWeek = now;
    if (claim.auditOutcome === 'DENIED' || approved === 0) {
      claim.status = 'DENIED';
      messages.push(`🚫 Rebate DENIED: "${claim.projectTitle}" ${claim.jurisdictionName}. ${claim.auditNote || ''}${claim.bridge ? ` Bridge loan $${claim.bridge.owed.toLocaleString()} is now unsecured debt you still owe.` : ''}`);
    } else {
      claim.status = claim.auditOutcome === 'REDUCED' ? 'PAID_REDUCED' : 'PAID';
      let net = approved;
      if (claim.bridge && claim.bridge.owed > 0) {
        const repay = Math.min(claim.bridge.owed, approved);
        claim.bridge.owed -= repay;
        state.debtOwed = Math.max(0, (state.debtOwed || 0) - repay);
        net = approved - repay;
        messages.push(`🧾 Rebate paid: "${claim.projectTitle}" ${claim.jurisdictionName} $${approved.toLocaleString()}${claim.auditOutcome === 'REDUCED' ? ' (reduced on audit)' : ''} — bridge repaid $${repay.toLocaleString()}, net +$${net.toLocaleString()}.${claim.bridge.owed > 0 ? ` Shortfall $${claim.bridge.owed.toLocaleString()} still owed.` : ''}`);
      } else {
        messages.push(`🧾 Rebate paid: "${claim.projectTitle}" ${claim.jurisdictionName} +$${approved.toLocaleString()}${claim.auditOutcome === 'REDUCED' ? ' (reduced on audit)' : ''}.`);
      }
      moneyDelta += net;
    }
  }
  return { messages, moneyDelta };
}

export const pendingRebateTotal = (state: PersonalStudioState): number =>
  (state.rebateClaims || []).filter((c) => c.status === 'FILED').reduce((s, c) => s + (c.approvedAmount ?? c.estimatedAmount), 0);

/* ---------------- Card cashback ---------------- */
export const CARD_CASHBACK_PCT: Record<string, number> = {
  card_basic: 0, card_silver: 1, card_gold: 2, card_platinum: 3, card_black: 4,
};
export const cashbackForCharge = (cardId: string, amount: number): number =>
  Math.round(amount * (CARD_CASHBACK_PCT[cardId] || 0) / 100);
