/**
 * HOLLYWOOD RISING — Fan Club engine (roadmap 11, high upgrade).
 * Members are separate from homepage fans and social followers. Loyalty,
 * churn, president drama, fan projects, perk costs, presale boost and
 * conventions all run off real save state — quiet/ignored clubs decay,
 * scandals bleed members, engagement retains them. No fake members:
 * the club can never exceed a share of the player's real fan base.
 */
import type { FanClubState, FanClubTierId } from '../types/representation';
import { generatePerson } from './personGeneratorService';

export const TIER_YEARLY: Record<FanClubTierId, number> = {
  backstage: 100, frontRow: 350, redCarpet: 1000, directorSuite: 5000, legendCircle: 8000,
};
export const TIER_SHARE: Record<FanClubTierId, number> = {
  backstage: 0.50, frontRow: 0.26, redCarpet: 0.14, directorSuite: 0.07, legendCircle: 0.03,
};

export interface FanClubContext {
  fans: number; fameXp: number; absWeek: number;
  freshRelease: boolean; latestTitle?: string;
  scandalSeverity: 'MINOR' | 'MODERATE' | 'CRITICAL' | null;
  reputation: number;
}

export interface FanClubTick {
  dues: number; perkCosts: number; notifications: string[];
  joined: number; churned: number; loyaltyDelta: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export function ensureFanClub(state: FanClubState): FanClubState {
  if (state.loyalty === undefined) state.loyalty = 55;
  if (state.churnRate === undefined) state.churnRate = 0;
  if (state.lastEngagedAbsWeek === undefined) state.lastEngagedAbsWeek = 0;
  if (state.projects === undefined) state.projects = [];
  if (state.conventions === undefined) state.conventions = [];
  if (state.presaleBoostPct === undefined) state.presaleBoostPct = 0;
  if (state.totalDuesEarned === undefined) state.totalDuesEarned = 0;
  if (state.totalPerkCosts === undefined) state.totalPerkCosts = 0;
  return state;
}

/** President NPC: elected from members once club is real; matched name/gender/portrait. */
export function ensurePresident(state: FanClubState, absWeek: number): void {
  ensureFanClub(state);
  if (!state.isCreated || state.president || state.membersCount < 25) return;
  const p = generatePerson();
  state.president = {
    name: p.name, gender: p.gender, portrait: p.avatar,
    sinceAbsWeek: absWeek, approval: 60, termWeeks: 26, drama: null,
  };
}

/** Presale boost: loyal members buy opening weekend. Capped, earned. */
export function presaleBoostPct(members: number, loyalty: number): number {
  if (members <= 0) return 0;
  return Math.round(clamp(Math.log10(members + 1) * (loyalty / 100) * 4, 0, 18) * 10) / 10;
}

export function splitTiers(members: number): Record<FanClubTierId, number> {
  const backstage = Math.floor(members * TIER_SHARE.backstage);
  const frontRow = Math.floor(members * TIER_SHARE.frontRow);
  const redCarpet = Math.floor(members * TIER_SHARE.redCarpet);
  const directorSuite = Math.floor(members * TIER_SHARE.directorSuite);
  const legendCircle = Math.max(0, members - backstage - frontRow - redCarpet - directorSuite);
  return { backstage, frontRow, redCarpet, directorSuite, legendCircle };
}

export function weeklyDues(tierCounts: Record<FanClubTierId, number>): number {
  return Math.floor((Object.keys(TIER_YEARLY) as FanClubTierId[])
    .reduce((s, t) => s + tierCounts[t] * TIER_YEARLY[t], 0) / 52);
}

/** Perk delivery cost: signed merch, early access, meet-greets scale with top tiers. */
export function weeklyPerkCosts(tierCounts: Record<FanClubTierId, number>): number {
  return Math.floor(
    tierCounts.redCarpet * 2 + tierCounts.directorSuite * 18 + tierCounts.legendCircle * 55,
  );
}

export function processFanClubWeek(state: FanClubState, ctx: FanClubContext): FanClubTick {
  ensureFanClub(state);
  const out: FanClubTick = { dues: 0, perkCosts: 0, notifications: [], joined: 0, churned: 0, loyaltyDelta: 0 };
  if (!state.isCreated) return out;
  ensurePresident(state, ctx.absWeek);

  const weeksIgnored = state.lastEngagedAbsWeek ? ctx.absWeek - state.lastEngagedAbsWeek : 0;
  // Loyalty: engagement + fresh work + reputation build it; neglect/scandal erode it.
  let loyaltyDelta = 0;
  if (ctx.freshRelease) loyaltyDelta += 3;
  if (weeksIgnored >= 3) loyaltyDelta -= Math.min(6, weeksIgnored - 1);
  if (ctx.scandalSeverity === 'CRITICAL') loyaltyDelta -= 8;
  else if (ctx.scandalSeverity === 'MODERATE') loyaltyDelta -= 3;
  loyaltyDelta += ctx.reputation >= 70 ? 1 : ctx.reputation < 35 ? -2 : 0;
  state.loyalty = clamp((state.loyalty || 55) + loyaltyDelta, 0, 100);
  out.loyaltyDelta = loyaltyDelta;

  // Churn: disloyal + ignored + scandal members cancel. Loyal clubs retain.
  const churnRate = clamp(
    0.008 + (100 - state.loyalty) / 100 * 0.05
    + (weeksIgnored >= 4 ? 0.02 : 0)
    + (ctx.scandalSeverity === 'CRITICAL' ? 0.07 : ctx.scandalSeverity === 'MODERATE' ? 0.025 : 0),
    0.003, 0.22,
  );
  state.churnRate = Math.round(churnRate * 1000) / 10; // percent
  const churned = Math.floor(state.membersCount * churnRate);
  state.membersCount = Math.max(0, state.membersCount - churned);
  out.churned = churned;

  // Joins: capped share of real fans; loyalty + fresh release convert better.
  const ceiling = Math.floor(Math.max(0, ctx.fans) * 0.25);
  if (state.membersCount < ceiling) {
    const pull = 0.04 + (state.loyalty / 100) * 0.08 + (ctx.freshRelease ? 0.06 : 0);
    const joined = Math.max(0, Math.floor((ceiling - state.membersCount) * pull));
    state.membersCount += joined;
    out.joined = joined;
  }
  state.membersCount = Math.min(state.membersCount, Math.max(ceiling, state.membersCount - out.joined));

  state.tierCounts = splitTiers(state.membersCount);
  state.freeMembers = state.tierCounts.backstage + state.tierCounts.frontRow;
  state.silverMembers = state.tierCounts.redCarpet;
  state.goldVipMembers = state.tierCounts.directorSuite + state.tierCounts.legendCircle;

  out.dues = weeklyDues(state.tierCounts);
  out.perkCosts = weeklyPerkCosts(state.tierCounts);
  state.weeklyDuesRevenue = out.dues;
  state.totalDuesEarned = (state.totalDuesEarned || 0) + out.dues;
  state.totalPerkCosts = (state.totalPerkCosts || 0) + out.perkCosts;
  state.presaleBoostPct = presaleBoostPct(state.membersCount, state.loyalty);

  // Fan projects progress; completion pays out in loyalty/reputation, cost was real.
  for (const proj of state.projects || []) {
    if (proj.status !== 'ACTIVE') continue;
    proj.weeksLeft -= 1;
    proj.raised = Math.min(proj.goal, proj.raised + Math.floor(proj.goal / Math.max(1, proj.totalWeeks) * (0.6 + state.loyalty / 125)));
    if (proj.weeksLeft <= 0) {
      proj.status = proj.raised >= proj.goal * 0.8 ? 'COMPLETED' : 'FAILED';
      if (proj.status === 'COMPLETED') {
        state.loyalty = clamp(state.loyalty + 5, 0, 100);
        out.notifications.push(`🎉 Fan project completed: "${proj.title}" raised $${proj.raised.toLocaleString()}. Loyalty up.`);
      } else {
        state.loyalty = clamp(state.loyalty - 3, 0, 100);
        out.notifications.push(`💔 Fan project "${proj.title}" fell short ($${proj.raised.toLocaleString()} of $${proj.goal.toLocaleString()}). Members disappointed.`);
      }
    }
  }

  // President drama: only from real conditions (neglect, scandal, low approval).
  const pres = state.president;
  if (pres) {
    pres.approval = clamp(pres.approval + (state.loyalty >= 65 ? 2 : state.loyalty < 40 ? -4 : 0)
      + (weeksIgnored >= 4 ? -3 : 0), 0, 100);
    if (!pres.drama && pres.approval < 35) {
      pres.drama = weeksIgnored >= 4
        ? `${pres.name} posted an open letter: members feel ignored.`
        : `${pres.name} is facing a recall vote from unhappy members.`;
      out.notifications.push(`🗳️ Fan club drama: ${pres.drama}`);
    } else if (pres.drama && pres.approval >= 55) {
      pres.drama = null;
      out.notifications.push(`🤝 ${pres.name} settled the fan club unrest. Approval recovering.`);
    }
    if (ctx.absWeek - pres.sinceAbsWeek >= pres.termWeeks) {
      const p = generatePerson();
      state.president = { name: p.name, gender: p.gender, portrait: p.avatar, sinceAbsWeek: ctx.absWeek, approval: 60, termWeeks: 26, drama: null };
      out.notifications.push(`🗳️ New fan club president elected: ${p.name}.`);
    }
  }

  if (churned > 0 && ctx.scandalSeverity === 'CRITICAL') {
    out.notifications.push(`📉 ${churned.toLocaleString()} fan club members cancelled amid the scandal.`);
  } else if (weeksIgnored >= 6 && churned > 0) {
    out.notifications.push(`📉 ${churned.toLocaleString()} members left — the club has been ignored for ${weeksIgnored} weeks.`);
  }
  return out;
}

/** Player engagement action (post/event/perk): resets neglect clock, lifts loyalty. */
export function engageFanClub(state: FanClubState, absWeek: number, loyaltyBoost = 2): void {
  ensureFanClub(state);
  state.lastEngagedAbsWeek = absWeek;
  state.loyalty = clamp((state.loyalty || 55) + loyaltyBoost, 0, 100);
}

export interface ConventionOffer { name: string; cost: number; capacity: number; ticketPrice: number; minMembers: number }
export const CONVENTIONS: ConventionOffer[] = [
  { name: 'Fan Meet & Greet', cost: 2500, capacity: 200, ticketPrice: 25, minMembers: 50 },
  { name: 'Official Fan Convention', cost: 25000, capacity: 2000, ticketPrice: 60, minMembers: 1000 },
  { name: 'Legend Circle Gala Weekend', cost: 120000, capacity: 5000, ticketPrice: 150, minMembers: 10000 },
];

/** Convention outcome from real members/loyalty: attendance capped by both. */
export function runConvention(state: FanClubState, offer: ConventionOffer, absWeek: number) {
  ensureFanClub(state);
  const demand = Math.floor(state.membersCount * ((state.loyalty || 55) / 100) * 0.35);
  const attendance = Math.min(offer.capacity, demand);
  const revenue = attendance * offer.ticketPrice;
  const profit = revenue - offer.cost;
  const record = { name: offer.name, absWeek, attendance, revenue, cost: offer.cost, profit };
  state.conventions = [record, ...(state.conventions || [])].slice(0, 12);
  state.hostedEventsCount += 1;
  state.loyalty = clamp((state.loyalty || 55) + (attendance >= offer.capacity * 0.7 ? 6 : attendance > 0 ? 2 : -4), 0, 100);
  engageFanClub(state, absWeek, 0);
  return record;
}

export function startFanProject(state: FanClubState, kind: 'CHARITY' | 'BILLBOARD' | 'SCREENING', absWeek: number) {
  ensureFanClub(state);
  const titles = {
    CHARITY: 'Charity fundraiser in your name',
    BILLBOARD: 'Times Square billboard for your next release',
    SCREENING: 'Fan-funded premiere screening tour',
  };
  const goal = Math.max(1000, Math.floor(state.membersCount * (kind === 'BILLBOARD' ? 6 : kind === 'SCREENING' ? 4 : 3)));
  const proj = {
    id: `fp_${absWeek}_${kind}`, kind, title: titles[kind], goal, raised: 0,
    weeksLeft: 4, totalWeeks: 4, status: 'ACTIVE' as const, startedAbsWeek: absWeek,
  };
  state.projects = [proj, ...(state.projects || [])].slice(0, 8);
  engageFanClub(state, absWeek, 1);
  return proj;
}
