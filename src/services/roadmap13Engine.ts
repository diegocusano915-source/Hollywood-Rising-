/** Roadmap 13: financial reports (quarterly filings + income mix), corporate
 * boards & M&A voting, career analytics & legacy center, global foundation,
 * global team expansion. Everything is caused by real save state: filings
 * aggregate recorded weekly statements, board confidence/votes derive from
 * trailing P&L and member loyalty (no random unanimous votes), legacy points
 * itemise real career numbers, foundation grants disburse real endowment,
 * hub staff/managers change real weekly expense and revenue capacity. */
import type { EmpireFullState, Roadmap13State, QuarterlyFiling, GlobalOffice } from '../types/empire';

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export interface R13Ctx {
  absWeek: number; week: number; year: number; money: number;
  fameXp: number; fans: number; awardsWon: number; moviesCompleted: number;
  lifetimeGross: number; scandal: 'NONE' | 'MODERATE' | 'CRITICAL'; publicReputation: number;
}

export function ensureRoadmap13(s: EmpireFullState): Roadmap13State {
  if (!s.roadmap13) s.roadmap13 = {
    lastAbsWeek: -1, filings: [], boardConfidence: 55, activistPressure: 0,
    boardMeetingsHeld: 0, dividendsPaidTotal: 0, careerHistory: [],
    legacyBreakdown: [], milestonesUnlocked: [],
  };
  return s.roadmap13;
}

/** Real net worth: cash + business/property/hub asset value − debts.
 * Foundation endowment is NOT personal wealth and is excluded. */
export function empireNetWorth(s: EmpireFullState, cash: number): number {
  const biz = (s.businesses || []).filter(b => b.status !== 'Bankrupt' && b.status !== 'Sold')
    .reduce((a, b) => a + (b.totalValuation || 0) - (b.debt || 0), 0);
  const re = (s.realEstate || []).reduce((a, r) => a + (r.currentValuation || 0) - (r.mortgageBalance || 0), 0);
  const hubs = (s.globalHubs || []).reduce((a, h) => a + Math.floor((h.establishmentCost || 0) * 0.6), 0);
  return Math.floor(cash + biz + re + hubs);
}

/** Income mix % from recorded weekly statements (positive segments only). */
export function incomeMix(s: EmpireFullState, weeks = 13) {
  const rows = (s.reports?.reportsHistory || []).slice(0, weeks);
  const seg = rows.reduce((a, r) => ({
    business: a.business + Math.max(0, r.segments?.business ?? 0),
    realEstate: a.realEstate + Math.max(0, r.segments?.realEstate ?? 0),
    hubs: a.hubs + Math.max(0, r.segments?.hubs ?? 0),
    academy: a.academy + Math.max(0, r.segments?.academy ?? 0),
  }), { business: 0, realEstate: 0, hubs: 0, academy: 0 });
  const total = seg.business + seg.realEstate + seg.hubs + seg.academy;
  const pct = (n: number) => total > 0 ? Math.round((n / total) * 1000) / 10 : 0;
  return { ...seg, total, weeksCovered: rows.length,
    pct: { business: pct(seg.business), realEstate: pct(seg.realEstate), hubs: pct(seg.hubs), academy: pct(seg.academy) } };
}

export function trailingNet(s: EmpireFullState, weeks = 13): number {
  return (s.reports?.reportsHistory || []).slice(0, weeks).reduce((a, r) => a + (r.netProfit || 0), 0);
}

/** Board confidence from trailing real P&L, scandal and distressed assets. */
export function boardConfidence(s: EmpireFullState, scandal: R13Ctx['scandal']): number {
  const rows = (s.reports?.reportsHistory || []).slice(0, 13);
  if (rows.length === 0 && (s.businesses || []).length === 0) return 55; // no books yet, neutral
  const net = rows.reduce((a, r) => a + (r.netProfit || 0), 0);
  const rev = rows.reduce((a, r) => a + (r.totalRevenue || 0), 0);
  const margin = rev > 0 ? net / rev : (net > 0 ? 0.2 : net < 0 ? -0.2 : 0);
  let c = 55 + clamp(margin * 90, -35, 35);
  c -= (s.businesses || []).filter(b => b.status === 'Distressed').length * 6;
  c -= scandal === 'CRITICAL' ? 18 : scandal === 'MODERATE' ? 8 : 0;
  const members = s.corporateBoard?.boardMembers || [];
  if (members.length) c += (members.reduce((a, m) => a + (m.loyalty ?? 50), 0) / members.length - 50) * 0.2;
  return Math.round(clamp(c, 2, 98));
}

/** Deterministic M&A board vote — replaces the old random unanimous vote.
 * Each director votes from loyalty + confidence − price premium − risk. */
export function boardVoteForAcquisition(s: EmpireFullState, target: { companyName: string; askingPrice: number; valuation: number; debtLevel: number }, ctx: { money: number; scandal: R13Ctx['scandal'] }) {
  const conf = boardConfidence(s, ctx.scandal);
  const premium = target.valuation > 0 ? target.askingPrice / target.valuation : 2;
  const leverage = ctx.money > 0 ? target.askingPrice / ctx.money : 9;
  const members = (s.corporateBoard?.boardMembers || []).length
    ? s.corporateBoard.boardMembers
    : Array.from({ length: 7 }, (_, i) => ({ loyalty: 45 + i * 5 } as any));
  let votesFor = 0;
  for (const m of members) {
    const score = conf * 0.55 + (m.loyalty ?? 50) * 0.45
      - Math.max(0, (premium - 1) * 55) - Math.max(0, (leverage - 0.5) * 30)
      - clamp((target.debtLevel || 0) / 10, 0, 15);
    if (score >= 52) votesFor++;
  }
  const votesAgainst = members.length - votesFor;
  const reasons: string[] = [
    `Board confidence ${conf}/100 from trailing books`,
    premium <= 1 ? 'Price at/below valuation' : `Paying ${Math.round((premium - 1) * 100)}% over valuation`,
    leverage > 0.8 ? 'Deal would drain most liquid cash' : 'Cash cover is comfortable',
  ];
  return { votesFor, votesAgainst, passed: votesFor > votesAgainst, confidence: conf, reasons };
}

/** Itemised legacy score from real career numbers only. */
export function legacyBreakdown(s: EmpireFullState, ctx: R13Ctx) {
  const nw = empireNetWorth(s, ctx.money);
  const parts = [
    { label: 'Lifetime box office', points: Math.floor(Math.max(s.legacy?.lifetimeBoxOffice || 0, ctx.lifetimeGross) / 100000) },
    { label: 'Awards won', points: Math.max(s.legacy?.awardsWonCount || 0, ctx.awardsWon) * 500 },
    { label: 'Films completed', points: Math.max(s.legacy?.totalMoviesActed || 0, ctx.moviesCompleted) * 100 },
    { label: 'Fame', points: Math.floor(ctx.fameXp / 2) },
    { label: 'Fans', points: Math.floor(ctx.fans / 100000) },
    { label: 'Net worth', points: Math.floor(Math.max(0, nw) / 1000000) },
    { label: 'Philanthropy granted', points: Math.floor((s.foundation?.totalDonated || 0) / 50000) },
    { label: 'Businesses built', points: (s.businesses || []).filter(b => b.status !== 'Bankrupt' && b.status !== 'Sold').length * 250 },
    { label: 'Global offices', points: (s.globalHubs || []).length * 1000 },
    { label: 'Walk of Fame star', points: s.legacy?.walkOfFameStar ? 5000 : 0 },
    { label: 'Published memoir', points: s.legacy?.autobiographyPublished ? 2500 : 0 },
  ].filter(p => p.points > 0);
  const score = parts.reduce((a, p) => a + p.points, 0);
  const rank = score >= 50000 ? 'All-Time Immortal Legend' : score >= 20000 ? 'Hollywood Icon'
    : score >= 10000 ? 'Billionaire Titan' : score >= 5000 ? 'Hollywood Mogul'
    : score >= 2000 ? 'A-List Power Player' : score >= 500 ? 'Rising Multi-Millionaire' : 'Upcoming Talent';
  return { parts, score, rank, netWorth: nw };
}

const MILESTONES: Array<[string, string, (s: EmpireFullState, c: R13Ctx, score: number) => boolean]> = [
  ['first_filing', 'First quarterly filing on record', s => (s.roadmap13?.filings.length || 0) >= 1],
  ['board_trust', 'Board confidence above 80', s => (s.roadmap13?.boardConfidence || 0) >= 80],
  ['global_3', 'Three global offices open', s => (s.globalHubs || []).length >= 3],
  ['granted_1m', '$1M granted through the foundation', s => (s.foundation?.totalDonated || 0) >= 1000000],
  ['legacy_5k', '5,000 legacy points', (_s, _c, score) => score >= 5000],
  ['legacy_20k', '20,000 legacy points', (_s, _c, score) => score >= 20000],
  ['gross_1b', '$1B lifetime box office', (s, c) => Math.max(s.legacy?.lifetimeBoxOffice || 0, c.lifetimeGross) >= 1e9],
];

// ---------- Foundation actions ----------
export const PAYOUT_RATES = [0, 3, 5, 8];
export function setPayoutRate(s: EmpireFullState, pct: number) {
  if (!s.foundation?.isEstablished) return { ok: false, reason: 'Charter the foundation first.' };
  if (!PAYOUT_RATES.includes(pct)) return { ok: false, reason: 'Payout rate must be 0, 3, 5 or 8%.' };
  s.foundation.payoutRatePct = pct;
  return { ok: true };
}
/** Grant from player cash to a cause: totalDonated really increments
 * (old view only grew the endowment and double-counted it as donated). */
export function awardGrant(s: EmpireFullState, cause: { name: string; category: string; goodwillBoost: number }, amount: number) {
  if (!s.foundation?.isEstablished) return { ok: false, reason: 'Charter the foundation first.', cost: 0 };
  if (amount <= 0) return { ok: false, reason: 'Grant must be positive.', cost: 0 };
  const f = s.foundation;
  f.endowmentPool += amount;
  f.totalDonated = (f.totalDonated || 0) + amount;
  f.goodwillScore = clamp((f.goodwillScore || 0) + cause.goodwillBoost, 0, 100);
  f.taxDeductionsClaimed = (f.taxDeductionsClaimed || 0) + Math.floor(amount * 0.4);
  const existing = (f.causes || []).find(c => c.name === cause.name);
  if (existing) { existing.totalDonated += amount; existing.impactRating = clamp(existing.impactRating + 4, 0, 100); }
  else f.causes = [...(f.causes || []), { id: `cause_${cause.name}`, name: cause.name, category: cause.category, totalDonated: amount, impactRating: 10, publicGoodwillBonus: cause.goodwillBoost }];
  return { ok: true, cost: amount };
}
/** Annual gala: cost up front, proceeds from real fame/goodwill/audience.
 * Unknowns lose money on galas — donors come for the name. */
export function holdGala(s: EmpireFullState, ctx: R13Ctx) {
  const f = s.foundation;
  if (!f?.isEstablished) return { ok: false, reason: 'Charter the foundation first.', cost: 0, proceeds: 0, net: 0 };
  if (f.lastGalaAbsWeek !== undefined && ctx.absWeek - f.lastGalaAbsWeek < 26)
    return { ok: false, reason: 'Galas run at most twice a year — donors fatigue.', cost: 0, proceeds: 0, net: 0 };
  const cost = Math.floor(50000 + ctx.fameXp * 25);
  if (ctx.money < cost) return { ok: false, reason: `Gala needs $${cost.toLocaleString()} up front.`, cost, proceeds: 0, net: 0 };
  const draw = clamp(ctx.fameXp / 4000, 0, 1.6) * clamp((f.goodwillScore || 0) / 70, 0.3, 1.4)
    * (ctx.scandal === 'CRITICAL' ? 0.35 : ctx.scandal === 'MODERATE' ? 0.7 : 1);
  const proceeds = Math.floor(cost * (0.35 + draw) + Math.min(2000000, ctx.fans * 0.02 * draw));
  f.lastGalaAbsWeek = ctx.absWeek;
  f.galaCount = (f.galaCount || 0) + 1;
  f.endowmentPool += proceeds;
  f.totalDonated = (f.totalDonated || 0) + proceeds;
  f.goodwillScore = clamp((f.goodwillScore || 0) + (proceeds > cost ? 5 : 1), 0, 100);
  return { ok: true, cost, proceeds, net: proceeds - cost };
}

// ---------- Global team actions ----------
export const STAFF_TIERS = [
  { tier: 0, label: 'Skeleton crew', staff: 4, expenseMult: 0.55, revenueFactor: 0.55 },
  { tier: 1, label: 'Standard office', staff: 12, expenseMult: 1, revenueFactor: 1 },
  { tier: 2, label: 'Expanded team', staff: 28, expenseMult: 1.7, revenueFactor: 1.45 },
  { tier: 3, label: 'Flagship HQ', staff: 60, expenseMult: 2.8, revenueFactor: 2.1 },
];
export function hubStaffFactor(h: GlobalOffice): number {
  const t = STAFF_TIERS[clamp(h.staffTier ?? 1, 0, 3)];
  return t.revenueFactor * (1 + (h.managerLevel || 0) * 0.08) * clamp((h.morale ?? 70) / 70, 0.6, 1.15);
}
function hubBaseExpense(h: GlobalOffice): number {
  const t = STAFF_TIERS[clamp(h.staffTier ?? 1, 0, 3)];
  return Math.round((h.weeklyOperatingExpense - (h.managerLevel || 0) * 4000) / t.expenseMult);
}
export function setHubStaffTier(s: EmpireFullState, hubId: string, tier: number) {
  const h = (s.globalHubs || []).find(x => x.id === hubId);
  if (!h) return { ok: false, reason: 'Office not found.', cost: 0 };
  tier = clamp(Math.floor(tier), 0, 3);
  const base = hubBaseExpense(h);
  const hiring = tier > (h.staffTier ?? 1);
  const cost = hiring ? Math.floor(base * 2 * (tier - (h.staffTier ?? 1))) : Math.floor(base * 0.8); // severance on cuts
  h.staffTier = tier;
  h.localStaffCount = STAFF_TIERS[tier].staff;
  h.weeklyOperatingExpense = Math.round(base * STAFF_TIERS[tier].expenseMult) + (h.managerLevel || 0) * 4000;
  h.morale = clamp((h.morale ?? 70) + (hiring ? 6 : -14), 5, 100);
  return { ok: true, cost, hub: h };
}
export function appointHubManager(s: EmpireFullState, hubId: string) {
  const h = (s.globalHubs || []).find(x => x.id === hubId);
  if (!h) return { ok: false, reason: 'Office not found.', cost: 0 };
  if ((h.managerLevel || 0) >= 3) return { ok: false, reason: 'Regional director already at top level.', cost: 0 };
  h.managerLevel = (h.managerLevel || 0) + 1;
  h.weeklyOperatingExpense += 4000;
  h.morale = clamp((h.morale ?? 70) + 5, 5, 100);
  return { ok: true, cost: 25000 * h.managerLevel, hub: h };
}
export function closeHub(s: EmpireFullState, hubId: string) {
  const h = (s.globalHubs || []).find(x => x.id === hubId);
  if (!h) return { ok: false, reason: 'Office not found.', cost: 0, salvage: 0 };
  const severance = Math.floor(h.weeklyOperatingExpense * 4);
  const salvage = Math.floor((h.establishmentCost || 0) * 0.25);
  s.globalHubs = s.globalHubs.filter(x => x.id !== hubId);
  return { ok: true, cost: severance, salvage, net: salvage - severance, hub: h };
}

// ---------- Weekly tick ----------
export function processRoadmap13Week(s: EmpireFullState, ctx: R13Ctx):
  { cashDelta: number; repDelta: number; logMessages: string[] } {
  const r = ensureRoadmap13(s);
  const out = { cashDelta: 0, repDelta: 0, logMessages: [] as string[] };
  if (r.lastAbsWeek === ctx.absWeek) return out;
  r.lastAbsWeek = ctx.absWeek;

  // Career analytics snapshot (real numbers, 2 years kept)
  const leg = legacyBreakdown(s, ctx);
  r.legacyBreakdown = leg.parts;
  r.careerHistory = [...r.careerHistory, {
    absWeek: ctx.absWeek, week: ctx.week, year: ctx.year,
    fameXp: ctx.fameXp, fans: ctx.fans, netWorth: leg.netWorth, legacyScore: leg.score,
  }].slice(-104);
  if (s.legacy) {
    s.legacy.hallOfFameScore = Math.max(s.legacy.hallOfFameScore || 0, leg.score);
    s.legacy.hallOfFameRank = leg.rank;
    s.legacy.peakNetWorth = Math.max(s.legacy.peakNetWorth || 0, leg.netWorth);
    s.legacy.philanthropyDonatedTotal = s.foundation?.totalDonated || 0;
  }
  for (const [id, label, test] of MILESTONES) {
    if (!r.milestonesUnlocked.includes(id) && test(s, ctx, leg.score)) {
      r.milestonesUnlocked.push(id);
      out.logMessages.push(`🏛️ LEGACY MILESTONE: ${label}.`);
      if (s.legacy) s.legacy.milestones = [...(s.legacy.milestones || []), {
        id: `r13_${id}`, title: label, category: 'Empire' as const, week: ctx.week, year: ctx.year,
        dateText: `Week ${ctx.week}, ${ctx.year}`, description: label,
      }];
    }
  }

  // Foundation: weekly grant disbursement from endowment at payout rate.
  const f = s.foundation;
  if (f?.isEstablished && f.endowmentPool > 0) {
    const rate = f.payoutRatePct ?? 5;
    const grants = Math.floor(f.endowmentPool * (rate / 100) / 52);
    if (grants > 0) {
      f.endowmentPool -= grants;
      f.totalDonated = (f.totalDonated || 0) + grants;
      f.grantsDisbursedTotal = (f.grantsDisbursedTotal || 0) + grants;
      for (const c of f.causes || []) c.impactRating = clamp(c.impactRating + 0.2, 0, 100);
      f.goodwillScore = clamp((f.goodwillScore || 0) + 0.15, 0, 100);
      f.hoardingRisk = Math.max(0, (f.hoardingRisk || 0) - 2);
    } else if (rate === 0) {
      // Sitting on an endowment while granting nothing draws scrutiny.
      f.hoardingRisk = (f.hoardingRisk || 0) + 3;
      if ((f.hoardingRisk || 0) >= 30) {
        f.hoardingRisk = 0;
        f.goodwillScore = clamp((f.goodwillScore || 0) - 8, 0, 100);
        out.repDelta -= 1;
        out.logMessages.push('📰 FOUNDATION SCRUTINY: press asks why the endowment grants nothing. Goodwill −8. Raise the payout rate.');
      }
    }
    if (ctx.scandal === 'CRITICAL') f.goodwillScore = clamp((f.goodwillScore || 0) - 1, 0, 100);
  }

  // Global team: managers lift demand, skeleton crews in hot markets burn out.
  for (const h of s.globalHubs || []) {
    if (h.staffTier === undefined) { h.staffTier = 1; h.managerLevel = h.managerLevel || 0; h.morale = h.morale ?? 70; }
    if ((h.managerLevel || 0) > 0) h.regionDemandPct = clamp((h.regionDemandPct || 100) + (h.managerLevel || 0) * 0.4, 40, 160);
    if ((h.staffTier ?? 1) === 0 && (h.regionDemandPct || 100) > 110) h.morale = clamp((h.morale ?? 70) - 3, 5, 100);
    else h.morale = clamp((h.morale ?? 70) + 0.5, 5, 100);
  }

  // Quarterly: filing + board meeting (only with real books / real empire)
  r.boardConfidence = boardConfidence(s, ctx.scandal);
  if (ctx.week % 13 === 0) {
    const rows = (s.reports?.reportsHistory || []).slice(0, 13);
    if (rows.length > 0) {
      const revenue = rows.reduce((a, x) => a + (x.totalRevenue || 0), 0);
      const expenses = rows.reduce((a, x) => a + (x.totalExpenses || 0), 0);
      const net = revenue - expenses;
      const mix = incomeMix(s, 13);
      const prev = r.filings[0];
      const filing: QuarterlyFiling = {
        id: `filing_${ctx.year}_w${ctx.week}`, week: ctx.week, year: ctx.year,
        weeksCovered: rows.length, revenue, expenses, net,
        marginPct: revenue > 0 ? Math.round((net / revenue) * 1000) / 10 : 0,
        netWorth: leg.netWorth, netWorthDelta: prev ? leg.netWorth - prev.netWorth : 0,
        mix: { business: mix.pct.business, realEstate: mix.pct.realEstate, hubs: mix.pct.hubs, academy: mix.pct.academy },
        headline: net > 0 ? `Profitable quarter: +$${net.toLocaleString()} on $${revenue.toLocaleString()} revenue.`
          : net < 0 ? `Loss-making quarter: −$${Math.abs(net).toLocaleString()}. Board wants answers.`
          : 'Flat quarter — revenue matched costs.',
      };
      if (!r.filings.some(x => x.id === filing.id)) {
        r.filings = [filing, ...r.filings].slice(0, 20);
        out.logMessages.push(`📊 QUARTERLY FILING (W${ctx.week} ${ctx.year}): ${filing.headline}`);
      }
    }

    const hasBoard = (s.businesses || []).length > 0 || (s.boardSeats || []).some(x => x.status === 'Active') || !!s.holdingCompany?.isFormed;
    if (hasBoard) {
      r.boardMeetingsHeld += 1;
      const conf = r.boardConfidence;
      const qNet = trailingNet(s, 13);
      const members = (s.corporateBoard?.boardMembers || []).length || 7;
      let title: string; let passed: boolean;
      if (conf < 30) {
        title = 'Shareholder revolt: activist bloc demands leadership review';
        passed = true;
        r.activistPressure = clamp(r.activistPressure + 35, 0, 100);
        out.repDelta -= 2;
        out.logMessages.push(`⚖️ BOARD REVOLT: confidence ${conf}/100 — activists force a leadership review. Reputation −2.`);
        r.boardConfidence = 42; // shake-up resets the room, at a price
      } else if (qNet > 0 && conf >= 60) {
        title = 'Quarterly dividend declared';
        passed = true;
        const dividend = Math.floor(qNet * 0.2);
        out.cashDelta += dividend;
        r.dividendsPaidTotal += dividend;
        r.activistPressure = Math.max(0, r.activistPressure - 15);
        out.logMessages.push(`💰 BOARD: dividend of $${dividend.toLocaleString()} declared from real quarterly profit (confidence ${conf}/100).`);
      } else if (qNet < 0) {
        title = 'Cost-cutting programme mandated';
        passed = conf >= 45;
        r.activistPressure = clamp(r.activistPressure + (passed ? 8 : 20), 0, 100);
        out.logMessages.push(passed
          ? `✂️ BOARD: losses force a cost-cutting programme (confidence ${conf}/100).`
          : `⚖️ BOARD: cost-cutting vote fails amid infighting (confidence ${conf}/100). Activist pressure rising.`);
      } else {
        title = 'Quarterly review: steady course approved';
        passed = conf >= 50;
        r.activistPressure = Math.max(0, r.activistPressure - 5);
        out.logMessages.push(`👔 BOARD MEETING: steady course ${passed ? 'approved' : 'questioned'} (confidence ${conf}/100).`);
      }
      const votesFor = passed ? Math.ceil(members * clamp(conf / 100, 0.51, 0.95)) : Math.floor(members * clamp(conf / 100, 0.05, 0.49));
      if (s.corporateBoard) {
        s.corporateBoard.quarterlyApprovalRate = conf;
        s.corporateBoard.recentResolutions = [
          { week: ctx.week, year: ctx.year, title, passed, votesFor, votesAgainst: members - votesFor },
          ...(s.corporateBoard.recentResolutions || []),
        ].slice(0, 12);
      }
    }
  }
  return out;
}
