/**
 * Representation realistic engine (pure, seeded, offline).
 * Real-world commission structure:
 *  - Talent agent: capped at 10% (guild-franchised agents cannot take more).
 *  - Personal manager: 10-15% commission, NO salary (they eat only when you eat).
 *  - Entertainment lawyer: 5% of deals they paper, OR hourly/retainer for advice.
 *  - Publicist: monthly retainer (weekly here), no commission.
 * The stack is the point: 10 + 15 + 5 = 30% of gross before tax. A nobody
 * with a full team is lighting money on fire; a star needs every seat filled.
 * No stat here is display-only: every number feeds a decision below.
 */

export const AGENT_COMMISSION_CAP = 10;
export const MANAGER_COMMISSION_MIN = 10;
export const MANAGER_COMMISSION_MAX = 15;
export const LAWYER_COMMISSION = 5;

export function seededRng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Legacy saves/seeds had agents at up to 22% — illegal under guild franchise. Cap it. */
export function normalizeAgentCommission(pct: number | undefined): number {
  return clamp(Math.round(pct ?? AGENT_COMMISSION_CAP), 5, AGENT_COMMISSION_CAP);
}
/** Managers: 10-15%. Legacy 5-12% seeds map up; salary is abolished separately. */
export function normalizeManagerCommission(pct: number | undefined, tier = 1): number {
  const base = pct === undefined ? 9 + tier : pct + 3;
  return clamp(Math.round(base), MANAGER_COMMISSION_MIN, MANAGER_COMMISSION_MAX);
}

export interface CommissionLine { role: 'Agent' | 'Manager' | 'Lawyer'; name: string; percent: number; amount: number }
export interface CommissionSplit { gross: number; lines: CommissionLine[]; totalCommission: number; totalPercent: number; net: number; stackWarning: string | null }

export function commissionSplit(
  gross: number,
  team: {
    agent?: { name: string; commissionPercent: number } | null;
    manager?: { name: string; commissionPercent: number } | null;
    lawyer?: { name: string } | null;
    /** Manager only commissions income they plausibly touch (acting/brand), not e.g. rent. */
    managerApplies?: boolean;
    /** Lawyer 5% applies to deals they paper (acting/backend/brand), not residuals checks. */
    lawyerApplies?: boolean;
  },
): CommissionSplit {
  const lines: CommissionLine[] = [];
  if (team.agent && gross > 0) {
    const percent = normalizeAgentCommission(team.agent.commissionPercent);
    lines.push({ role: 'Agent', name: team.agent.name, percent, amount: Math.floor(gross * percent / 100) });
  }
  if (team.manager && gross > 0 && team.managerApplies !== false) {
    const percent = normalizeManagerCommission(team.manager.commissionPercent);
    lines.push({ role: 'Manager', name: team.manager.name, percent, amount: Math.floor(gross * percent / 100) });
  }
  if (team.lawyer && gross > 0 && team.lawyerApplies !== false) {
    lines.push({ role: 'Lawyer', name: team.lawyer.name, percent: LAWYER_COMMISSION, amount: Math.floor(gross * LAWYER_COMMISSION / 100) });
  }
  const totalCommission = lines.reduce((s, l) => s + l.amount, 0);
  const totalPercent = lines.reduce((s, l) => s + l.percent, 0);
  return {
    gross, lines, totalCommission, totalPercent,
    net: gross - totalCommission,
    stackWarning: totalPercent >= 25
      ? `Your team takes ${totalPercent}% off the top before tax — every deal must clear that bar.`
      : null,
  };
}

// ---------------------------------------------------------------- agent
export interface PitchListing {
  id: string; title: string; roleType: string; salary: number;
  genre?: string; category?: string; budget?: number;
}

/** Specialty is a real filter, not flavour text. */
export function specialtyFit(specialty: string | undefined, listing: PitchListing): number {
  const s = (specialty || '').toLowerCase();
  const cat = `${listing.category || ''} ${listing.genre || ''}`.toLowerCase();
  let fit = 0.45;
  if (s.includes('tv') && (cat.includes('tv') || cat.includes('series'))) fit = 1;
  else if (s.includes('voice') && (cat.includes('animation') || cat.includes('voice'))) fit = 1;
  else if (s.includes('commercial') && cat.includes('commercial')) fit = 1;
  else if (s.includes('franchise') && (listing.budget || 0) >= 80000000) fit = 1;
  else if (s.includes('international') && (listing.budget || 0) >= 40000000) fit = 0.85;
  else if (s.includes('film') && !cat.includes('tv') && !cat.includes('series')) fit = 0.85;
  else if (s.includes('film') || s.includes('tv')) fit = 0.3; // wrong medium
  // A franchise/tentpole desk does not pitch background work; a boutique does.
  if ((s.includes('franchise') || s.includes('a-list') || s.includes('superstar') || s.includes('legendary'))
    && (listing.roleType === 'Background' || listing.roleType === 'Cameo')) fit *= 0.2;
  return fit;
}

export interface PitchPlan { due: boolean; picks: PitchListing[]; note: string }

/**
 * Audition flow by tier: cadence is the agent's real leadFlowWeeks (the old
 * engine hardcoded 2 pitches / 4 weeks for everyone), volume scales with
 * tier, and picks are ranked by specialty fit + salary within deal cap —
 * not simply the two biggest salaries on the board.
 */
export function agentPitchPlan(
  agent: { tier?: number; rating?: number; specialty?: string; leadFlowWeeks?: number; dealCap?: number; lastPitchWeek?: number },
  listings: PitchListing[],
  currentWeek: number,
  alreadyAppliedIds: Set<string> = new Set(),
): PitchPlan {
  const cadence = Math.max(1, agent.leadFlowWeeks || 5);
  const since = currentWeek - (agent.lastPitchWeek || 0);
  // Year rollover: lastPitchWeek is week-of-year; treat wrap as due.
  const due = since >= cadence || since < 0;
  if (!due) return { due: false, picks: [], note: `Next submission round in ${cadence - since} week(s).` };
  const tier = agent.tier || 1;
  const volume = tier >= 4 ? 3 : tier === 3 ? 3 : tier === 2 ? 2 : 1;
  const cap = agent.dealCap || 15000000;
  const scored = listings
    .filter((l) => !alreadyAppliedIds.has(l.id) && (l.salary || 0) <= cap * 4)
    .map((l) => ({ l, score: specialtyFit(agent.specialty, l) * 100 + Math.min(40, (l.salary || 0) / 250000) + (l.roleType === 'Lead' ? 12 : l.roleType === 'Principal' ? 8 : 0) }))
    .filter((x) => x.score >= 35)
    .sort((a, b) => b.score - a.score);
  const picks = scored.slice(0, volume).map((x) => x.l);
  return {
    due: true, picks,
    note: picks.length
      ? `Submitted to ${picks.length} role(s) matched to ${agent.specialty || 'their desk'}.`
      : 'Nothing on the board fits their desk this round — no submissions sent.',
  };
}

// ------------------------------------------------------------- team review
export interface TeamReviewInput {
  fameXp: number;
  /** Recent released films: gross vs budget (real). */
  recentFilms: { title: string; gross: number; budget: number }[];
  weeksSinceBooking: number;
  agentTier?: number; agentName?: string;
  managerName?: string; managerSpecialty?: string;
  agentSpecialty?: string;
  scandalSeverity?: 'NONE' | 'MINOR' | 'MODERATE' | 'CRITICAL';
  hasPublicist: boolean; hasLawyer: boolean;
  money: number; weeklyRetainers: number; weeklyIncome: number;
}
export interface TeamEvent { kind: 'DROP_RISK' | 'DROPPED' | 'POACH' | 'CONFLICT' | 'ADVICE' | 'AFFORDABILITY'; text: string }

/**
 * Weekly team dynamics from real career state. Deterministic given rng.
 * - Flops + no bookings: agent drops you (elite desks drop fastest).
 * - A hit: rival agencies poach (better desk wants you; breach penalty is the lock).
 * - Agent (volume/franchise) vs manager (prestige/brand) advice conflicts.
 * - Retainer stack vs income: affordability warning with runway.
 */
export function weeklyTeamReview(input: TeamReviewInput, rng: () => number): TeamEvent[] {
  const events: TeamEvent[] = [];
  const flops = input.recentFilms.filter((f) => f.budget > 0 && f.gross < f.budget * 1.1).length;
  const hits = input.recentFilms.filter((f) => f.budget > 0 && f.gross > f.budget * 3).length;
  const tier = input.agentTier || 1;

  if (input.agentName) {
    const dropPressure = flops * 0.16 + Math.max(0, input.weeksSinceBooking - 20) * 0.012 + (tier >= 3 ? 0.08 : 0) - hits * 0.2;
    if (flops >= 2 && input.weeksSinceBooking >= 26 && rng() < clamp(dropPressure, 0, 0.75)) {
      events.push({ kind: 'DROPPED', text: `${input.agentName} has dropped you from the roster after ${flops} flops and ${input.weeksSinceBooking} weeks without a booking. Elite desks protect their list — find a hungrier agent or book work fast.` });
    } else if (flops >= 2 || input.weeksSinceBooking >= 30) {
      events.push({ kind: 'DROP_RISK', text: `${input.agentName} is losing patience (${flops} recent flop(s), ${input.weeksSinceBooking} weeks since your last booking). One more miss and you may be dropped.` });
    }
    if (hits >= 1 && tier < 4 && rng() < 0.5) {
      events.push({ kind: 'POACH', text: `A bigger agency is circling after your hit — poaching is how careers jump desks. Breaking your current contract early costs the breach penalty; weigh it against the better desk.` });
    }
  }

  if (input.agentName && input.managerName) {
    const agentFranchise = /franchise|tentpole|a-list|superstar/i.test(input.agentSpecialty || '');
    const mgrBrand = /brand|sponsor|endorsement|corporate/i.test(input.managerSpecialty || '');
    if (agentFranchise && mgrBrand) {
      events.push({ kind: 'CONFLICT', text: `Team conflict: ${input.agentName} wants franchise volume, ${input.managerName} wants brand-safe prestige. Their advice will pull opposite ways on risky roles — you decide, they both still commission.` });
    } else if (input.scandalSeverity === 'CRITICAL' && !input.hasPublicist) {
      events.push({ kind: 'ADVICE', text: `${input.managerName}: "We have no publicist and a critical scandal. Hire crisis PR now or the brands walk."` });
    } else if (hits >= 1) {
      events.push({ kind: 'ADVICE', text: `${input.managerName}: "Strike while the hit is hot — raise your quote, take the brand meetings, and let ${input.agentName} start a bidding war on the next role."` });
    } else if (flops >= 1) {
      events.push({ kind: 'ADVICE', text: `${input.managerName}: "After a flop, prestige repairs the quote faster than another paycheck role. Consider the festival script."` });
    }
  } else if (input.agentName && !input.managerName && input.fameXp >= 1500) {
    events.push({ kind: 'ADVICE', text: 'You have an agent but no manager: nobody is running career strategy or brand deals. At your level that seat pays for itself — or costs 10-15% for nothing if you pick wrong.' });
  }

  const afford = affordability(input.money, input.weeklyRetainers, input.weeklyIncome);
  if (afford.warning) events.push({ kind: 'AFFORDABILITY', text: afford.warning });
  return events;
}

export function affordability(money: number, weeklyRetainers: number, weeklyIncome: number):
  { runwayWeeks: number; warning: string | null } {
  if (weeklyRetainers <= 0) return { runwayWeeks: Infinity, warning: null };
  const burn = weeklyRetainers - Math.max(0, weeklyIncome);
  const runwayWeeks = burn > 0 ? Math.floor(Math.max(0, money) / burn) : Infinity;
  return {
    runwayWeeks,
    warning: runwayWeeks < 12
      ? `Team retainers burn $${weeklyRetainers.toLocaleString()}/week against $${Math.max(0, weeklyIncome).toLocaleString()} income — about ${runwayWeeks} week(s) of runway. A full team you cannot afford is worse than a lean one.`
      : null,
  };
}

// -------------------------------------------------------------- publicist
export type PRTier = 'None' | 'Specialist' | 'Boutique Agency' | 'A-List PR Firm';
export function publicistEffect(tier: PRTier): {
  scandalBleedFactor: number; fadeWeeksCut: number; pressChanceBonus: number; crisisSpeed: string;
} {
  switch (tier) {
    case 'A-List PR Firm': return { scandalBleedFactor: 0.35, fadeWeeksCut: 2, pressChanceBonus: 0.25, crisisSpeed: 'same-day statement, friendly outlets briefed' };
    case 'Boutique Agency': return { scandalBleedFactor: 0.6, fadeWeeksCut: 1, pressChanceBonus: 0.14, crisisSpeed: 'statement within the week' };
    case 'Specialist': return { scandalBleedFactor: 0.8, fadeWeeksCut: 0, pressChanceBonus: 0.07, crisisSpeed: 'basic statement drafting' };
    default: return { scandalBleedFactor: 1, fadeWeeksCut: 0, pressChanceBonus: 0, crisisSpeed: 'you are your own press office' };
  }
}

// ----------------------------------------------------------------- lawyer
export type LawTier = 'None' | 'Solo Attorney' | 'Entertainment Law Boutique' | 'Beverly Hills Elite Legal';
export function lawyerEffect(tier: LawTier): {
  commissionPercent: number; contractClauseBonus: number; prenupProtection: number;
  lawsuitWinChance: number; backendAuditRecovery: number; note: string;
} {
  switch (tier) {
    case 'Beverly Hills Elite Legal': return { commissionPercent: 5, contractClauseBonus: 0.08, prenupProtection: 0.85, lawsuitWinChance: 0.72, backendAuditRecovery: 0.9, note: 'Papers every deal at 5%, audits studio backend statements, prenup nearly bulletproof.' };
    case 'Entertainment Law Boutique': return { commissionPercent: 5, contractClauseBonus: 0.05, prenupProtection: 0.7, lawsuitWinChance: 0.6, backendAuditRecovery: 0.7, note: 'Solid deal papering at 5%, catches most backend underpayments.' };
    case 'Solo Attorney': return { commissionPercent: 5, contractClauseBonus: 0.02, prenupProtection: 0.5, lawsuitWinChance: 0.48, backendAuditRecovery: 0.45, note: 'Basic contract review; backend audits are hit-or-miss.' };
    default: return { commissionPercent: 0, contractClauseBonus: 0, prenupProtection: 0, lawsuitWinChance: 0.3, backendAuditRecovery: 0, note: 'No lawyer: you sign what the studio sends, and nobody audits the backend.' };
  }
}

/**
 * Backend audit: studios under-report participations; a lawyer recovers a
 * share of the shortfall. Without one, the shortfall is simply lost.
 * underpaid = what the statement shorted you (derived from real gross).
 */
export function backendAudit(underpaid: number, tier: LawTier): { recovered: number; lost: number } {
  const eff = lawyerEffect(tier);
  const recovered = Math.floor(Math.max(0, underpaid) * eff.backendAuditRecovery);
  return { recovered, lost: Math.max(0, underpaid) - recovered };
}

/** Manager brand/strategy value: offer quality scales with rating+specialty, not a flat gate. */
export function managerBrandBoost(manager?: { rating?: number; specialty?: string } | null):
  { offerChanceMult: number; valueMult: number } {
  if (!manager) return { offerChanceMult: 0.35, valueMult: 0.8 }; // brands rarely come direct
  const rating = manager.rating || 40;
  const brandSpec = /brand|sponsor|endorsement|corporate|partnership/i.test(manager.specialty || '');
  return {
    offerChanceMult: clamp(0.7 + rating / 100 + (brandSpec ? 0.35 : 0), 0.7, 2.1),
    valueMult: clamp(0.85 + rating / 200 + (brandSpec ? 0.15 : 0), 0.85, 1.5),
  };
}

/** Breach penalty prorates with time served — it is not a flat ransom on week 51 of 52. */
export function proratedBreachPenalty(penalty: number, weeksRemaining: number, contractWeeks: number): number {
  if (weeksRemaining <= 0 || contractWeeks <= 0) return 0;
  return Math.floor(penalty * clamp(weeksRemaining / contractWeeks, 0, 1));
}
