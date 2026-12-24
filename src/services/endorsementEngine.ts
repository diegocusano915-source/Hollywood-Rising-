/**
 * HOLLYWOOD RISING — Endorsement Engine (roadmap 7)
 * Endorsements and sponsorships are ONE deals system with real rules:
 *  - Category exclusivity: an active deal locks its category; a rival brand
 *    in the same category cannot be signed until it ends (different
 *    categories are fine). Conflict is checked BEFORE signing.
 *  - Brand tiers by fame/fans: Local -> Regional -> National -> Luxury ->
 *    Global. Pay scales with fans, fame and reputation.
 *  - Contract: signing bonus up front, weekly pay, fan-target bonus,
 *    monthly deliverables (posts/appearances) the player must actually do.
 *  - Morals clause: CRITICAL scandal pauses pay; 3 paused weeks and the
 *    brand terminates + claws back half the signing bonus.
 *  - Missed deliverables dock pay; 3 misses = breach termination + penalty.
 *  - Over-endorsing cheap brands while famous hurts reputation and blocks
 *    Luxury/Global offers.
 *  - Expiry spawns a renewal offer (same brand) AND a rival poach offer;
 *    exclusivity means you can only take one — a bidding choice.
 *  - Buyout: pay 60% of remaining value to exit early, category frees up.
 * Legacy MajorSponsorship records migrate into brandOffers (kind SPONSORSHIP).
 */
import { BrandCategory, BrandDealOffer, MajorSponsorship } from '../types/representation';

export type BrandTier = NonNullable<BrandDealOffer['tier']>;
export const TIER_ORDER: BrandTier[] = ['Local', 'Regional', 'National', 'Luxury', 'Global'];
export const TIER_GATES: Record<BrandTier, { fame: number; fans: number; rep: number; baseWeekly: number }> = {
  Local: { fame: 0, fans: 0, rep: 0, baseWeekly: 60 },
  Regional: { fame: 150, fans: 1000, rep: 30, baseWeekly: 220 },
  National: { fame: 500, fans: 10000, rep: 45, baseWeekly: 900 },
  Luxury: { fame: 1500, fans: 100000, rep: 60, baseWeekly: 3200 },
  Global: { fame: 4000, fans: 1000000, rep: 70, baseWeekly: 12000 },
};

export interface DealContext {
  fameXp: number; fans: number; reputation: number;
  absWeek: number;
  scandalSeverity?: 'MINOR' | 'MODERATE' | 'CRITICAL' | null;
  rng?: () => number;
}

export const absWeekOf = (week: number, year: number) => year * 52 + week;

export function tierForPlayer(fameXp: number, fans: number, reputation: number): BrandTier {
  let tier: BrandTier = 'Local';
  for (const t of TIER_ORDER) {
    const g = TIER_GATES[t];
    if (fameXp >= g.fame && fans >= g.fans && reputation >= g.rep) tier = t;
  }
  return tier;
}

/** Weekly pay from real audience: tier base scaled by fans/fame/rep. */
export function weeklyPayFor(tier: BrandTier, ctx: DealContext): number {
  const g = TIER_GATES[tier];
  const fanScale = 1 + Math.min(4, Math.log10(Math.max(10, ctx.fans)) - 1); // 10 fans x1 ... 100k+ ~x5 cap
  const fameScale = 1 + Math.min(2, ctx.fameXp / 4000);
  const repScale = 0.7 + (Math.max(0, Math.min(100, ctx.reputation)) / 100) * 0.6;
  return Math.max(25, Math.round(g.baseWeekly * fanScale * fameScale * repScale / 5) * 5);
}

export const activeDeals = (deals: BrandDealOffer[]) => deals.filter(d => d.status === 'ACTIVE');
export const cheapActiveCount = (deals: BrandDealOffer[]) =>
  activeDeals(deals).filter(d => d.tier === 'Local' || d.tier === 'Regional').length;

/** Conflict check BEFORE signing: same category + different brand = blocked. */
export function conflictCheck(deals: BrandDealOffer[], candidate: { brandName: string; brandCategory: BrandCategory; tier?: BrandTier }):
  { blocked: boolean; reason?: string; warning?: string } {
  const clash = activeDeals(deals).find(d => d.brandCategory === candidate.brandCategory && d.brandName !== candidate.brandName);
  if (clash) return { blocked: true, reason: `${clash.brandName} holds your ${candidate.brandCategory} exclusivity for ${clash.weeksRemaining} more week(s). A rival ${candidate.brandCategory} deal cannot be signed until it ends or is bought out.` };
  const same = activeDeals(deals).find(d => d.brandName === candidate.brandName);
  if (same) return { blocked: true, reason: `You already have an active ${candidate.brandName} deal (${same.weeksRemaining} weeks left). Renew when it expires.` };
  if ((candidate.tier === 'Luxury' || candidate.tier === 'Global') && cheapActiveCount(deals) > 2)
    return { blocked: true, reason: `${candidate.brandName} passed: ${cheapActiveCount(deals)} cheap Local/Regional deals on your roster cheapen a ${candidate.tier} image. Let some expire first.` };
  const warning = activeDeals(deals).length >= 4
    ? `You already carry ${activeDeals(deals).length} active deals — over-endorsing can hurt reputation and deliverables stack up.`
    : undefined;
  return { blocked: false, warning };
}

export function makeOffer(input: {
  brandName: string; brandCategory: BrandCategory; tier: BrandTier;
  kind?: 'ENDORSEMENT' | 'SPONSORSHIP'; termWeeks?: number; deliverables: string;
  logoUrl?: string; isRenewal?: boolean; isPoach?: boolean; payMult?: number;
}, ctx: DealContext): BrandDealOffer {
  const rng = ctx.rng || Math.random;
  const term = input.termWeeks || [12, 26, 26, 52][Math.floor(rng() * 4)];
  const weekly = Math.round(weeklyPayFor(input.tier, ctx) * (input.payMult || 1));
  const gate = TIER_GATES[input.tier];
  return {
    id: `deal_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    brandName: input.brandName, brandCategory: input.brandCategory,
    brandLogoUrl: input.logoUrl || '', contractLengthWeeks: term,
    weeklyPayment: weekly, totalValue: weekly * term,
    requiredFame: gate.fame, requiredReputation: gate.rep, requiredFans: gate.fans,
    status: 'OFFER_PENDING', weeksRemaining: term, deliverables: input.deliverables,
    kind: input.kind || 'ENDORSEMENT', tier: input.tier,
    signingBonus: Math.round(weekly * 2),
    bonusTargetFans: Math.ceil(Math.max(ctx.fans * 1.5, gate.fans * 2, 500) / 100) * 100,
    bonusAmount: Math.round(weekly * 4), bonusPaid: false,
    deliverablesPerMonth: input.tier === 'Local' ? 1 : input.tier === 'Global' ? 4 : 2,
    deliverablesDoneThisMonth: 0, missedDeliverables: 0,
    moralsClause: input.tier !== 'Local', pausedWeeks: 0, totalPaid: 0,
    isRenewal: !!input.isRenewal, isPoach: !!input.isPoach,
  };
}

export function signDeal(deals: BrandDealOffer[], offerId: string, ctx: DealContext):
  { success: boolean; message: string; signingBonusDue: number; warning?: string } {
  const deal = deals.find(d => d.id === offerId);
  if (!deal || deal.status !== 'OFFER_PENDING') return { success: false, message: 'Offer no longer available.', signingBonusDue: 0 };
  if (ctx.fameXp < deal.requiredFame) return { success: false, message: `${deal.brandName} requires ${deal.requiredFame} fame XP (you: ${ctx.fameXp}).`, signingBonusDue: 0 };
  if (ctx.fans < (deal.requiredFans || 0)) return { success: false, message: `${deal.brandName} requires ${(deal.requiredFans || 0).toLocaleString()} fans (you: ${ctx.fans.toLocaleString()}).`, signingBonusDue: 0 };
  if (ctx.reputation < deal.requiredReputation) return { success: false, message: `${deal.brandName} requires reputation ${deal.requiredReputation} (you: ${Math.round(ctx.reputation)}).`, signingBonusDue: 0 };
  const conflict = conflictCheck(deals, deal);
  if (conflict.blocked) return { success: false, message: `EXCLUSIVITY: ${conflict.reason}`, signingBonusDue: 0 };
  deal.status = 'ACTIVE';
  deal.weeksRemaining = deal.contractLengthWeeks;
  deal.signedAbsWeek = ctx.absWeek;
  deal.deliverableDueAbsWeek = ctx.absWeek + 4;
  deal.deliverablesDoneThisMonth = 0;
  const bonus = deal.signingBonus || 0;
  deal.totalPaid = (deal.totalPaid || 0) + bonus;
  return { success: true, signingBonusDue: bonus, warning: conflict.warning,
    message: `Signed ${deal.brandName} (${deal.tier || 'National'} ${deal.brandCategory}, ${deal.kind === 'SPONSORSHIP' ? 'sponsorship' : 'endorsement'}): $${bonus.toLocaleString()} signing bonus, $${deal.weeklyPayment.toLocaleString()}/wk for ${deal.contractLengthWeeks} weeks. ${deal.brandCategory} category is now exclusive to them.` };
}

/** Player does a monthly deliverable (post / appearance / shoot). */
export function doDeliverable(deals: BrandDealOffer[], dealId: string): { success: boolean; message: string } {
  const deal = deals.find(d => d.id === dealId && d.status === 'ACTIVE');
  if (!deal) return { success: false, message: 'No active deal.' };
  const need = deal.deliverablesPerMonth || 1;
  if ((deal.deliverablesDoneThisMonth || 0) >= need) return { success: false, message: `${deal.brandName}: this month's ${need} deliverable(s) already done.` };
  deal.deliverablesDoneThisMonth = (deal.deliverablesDoneThisMonth || 0) + 1;
  return { success: true, message: `${deal.brandName} deliverable done (${deal.deliverablesDoneThisMonth}/${need} this month): ${deal.deliverables}` };
}


/** Counter-offer negotiation (Roadmap 3 #8): up to 2 rounds. Success raises
 * weekly pay + signing bonus for real; a second refusal withdraws the offer. */
export function negotiateDeal(deals: BrandDealOffer[], offerId: string, ctx: DealContext & { hasRep?: boolean }):
  { success: boolean; withdrawn?: boolean; message: string } {
  const deal = deals.find(d => d.id === offerId && d.status === 'OFFER_PENDING');
  if (!deal) return { success: false, message: 'Offer no longer available to negotiate.' };
  const rounds = deal.negotiationRounds || 0;
  if (rounds >= 2) return { success: false, message: `${deal.brandName} will not move again — accept or decline.` };
  deal.negotiationRounds = rounds + 1;
  const rng = ctx.rng || Math.random;
  const chance = 0.55 + Math.min(0.2, Math.max(0, ctx.reputation - 50) / 250) + (ctx.hasRep ? 0.1 : 0) - rounds * 0.2;
  if (rng() < chance) {
    const bump = rounds === 0 ? 1.12 : 1.08;
    deal.weeklyPayment = Math.round(deal.weeklyPayment * bump / 5) * 5;
    deal.signingBonus = Math.round((deal.signingBonus || 0) * bump);
    deal.bonusAmount = Math.round((deal.bonusAmount || 0) * bump);
    deal.totalValue = deal.weeklyPayment * deal.contractLengthWeeks;
    return { success: true, message: `${deal.brandName} improved the offer: now $${deal.weeklyPayment.toLocaleString()}/wk + $${(deal.signingBonus || 0).toLocaleString()} signing bonus (round ${deal.negotiationRounds}/2).` };
  }
  if (deal.negotiationRounds >= 2) {
    deal.status = 'EXPIRED'; deal.endReason = 'Withdrawn after failed negotiation';
    return { success: false, withdrawn: true, message: `${deal.brandName} walked away after the second counter — offer withdrawn.` };
  }
  return { success: false, message: `${deal.brandName} held firm at $${deal.weeklyPayment.toLocaleString()}/wk. One more counter risks them walking away.` };
}

export const buyoutCost = (deal: BrandDealOffer) => Math.round(deal.weeklyPayment * deal.weeksRemaining * 0.6);

export function buyoutDeal(deals: BrandDealOffer[], dealId: string, money: number):
  { success: boolean; message: string; cost: number } {
  const deal = deals.find(d => d.id === dealId && d.status === 'ACTIVE');
  if (!deal) return { success: false, message: 'No active deal to buy out.', cost: 0 };
  const cost = buyoutCost(deal);
  if (money < cost) return { success: false, message: `Buyout costs $${cost.toLocaleString()} (60% of remaining $${(deal.weeklyPayment * deal.weeksRemaining).toLocaleString()}). You have $${money.toLocaleString()}.`, cost };
  deal.status = 'TERMINATED'; deal.weeksRemaining = 0; deal.endReason = 'Bought out early';
  return { success: true, cost, message: `Bought out ${deal.brandName} for $${cost.toLocaleString()}. Your ${deal.brandCategory} category is free again.` };
}

const RIVALS: Record<BrandCategory, string[]> = {
  Fashion: ['Gucchi Milano', 'Valenciaga', 'Shanel Haute', 'Calivibe Apparel'],
  Beauty: ['Sephira Beauty', "Lumière Paris", 'GlowLab'],
  Tech: ['Pear Vision', 'Samsong', 'NovaPhone'],
  Beverage: ['Perla Springs', 'Cola Crown', 'Pepzi', 'Beverly Bistro'],
  Automotive: ['Porscha', 'Meridian-Maybach', 'BMV Motors'],
  'Luxury Watch': ['Chrono Royale', 'Omegra Time', 'Leika Optics'],
  Athletics: ['Velocity Kicks', 'Adidaz', 'Velocity Worldwide'],
};

export interface DealTickResult {
  earnings: number; expenses: number; reputationDelta: number;
  notifications: string[]; newOffers: BrandDealOffer[];
}

/** One week of every active deal. Mutates deals; money flows are returned. */
export function processDealsWeek(deals: BrandDealOffer[], ctx: DealContext): DealTickResult {
  const rng = ctx.rng || Math.random;
  const out: DealTickResult = { earnings: 0, expenses: 0, reputationDelta: 0, notifications: [], newOffers: [] };

  for (const deal of deals) {
    if (deal.status !== 'ACTIVE') continue;

    // Morals clause
    if (deal.moralsClause && ctx.scandalSeverity === 'CRITICAL') {
      deal.pausedWeeks = (deal.pausedWeeks || 0) + 1;
      deal.weeksRemaining -= 1;
      if (deal.pausedWeeks >= 3) {
        const claw = Math.round((deal.signingBonus || 0) / 2);
        deal.status = 'TERMINATED'; deal.weeksRemaining = 0; deal.endReason = 'Morals clause termination';
        out.expenses += claw; out.reputationDelta -= 3;
        out.notifications.push(`🚫 ${deal.brandName} terminated your deal under the morals clause (3 weeks paused in CRITICAL scandal). Clawback $${claw.toLocaleString()}, reputation -3. ${deal.brandCategory} category freed.`);
      } else {
        out.notifications.push(`⏸️ ${deal.brandName} paused pay under the morals clause (CRITICAL scandal, week ${deal.pausedWeeks}/3 before termination).`);
      }
      continue;
    }
    deal.pausedWeeks = 0;

    // Deliverable month check
    if (deal.deliverableDueAbsWeek !== undefined && ctx.absWeek >= deal.deliverableDueAbsWeek) {
      const need = deal.deliverablesPerMonth || 1;
      const done = deal.deliverablesDoneThisMonth || 0;
      if (done < need) {
        deal.missedDeliverables = (deal.missedDeliverables || 0) + 1;
        const dock = Math.round(deal.weeklyPayment * 0.25);
        out.expenses += dock;
        out.notifications.push(`📉 ${deal.brandName}: missed deliverables (${done}/${need}). Pay docked $${dock.toLocaleString()} (miss ${deal.missedDeliverables}/3 before breach).`);
        if (deal.missedDeliverables >= 3) {
          const penalty = deal.weeklyPayment * 4;
          deal.status = 'TERMINATED'; deal.weeksRemaining = 0; deal.endReason = 'Breach: missed deliverables';
          out.expenses += penalty; out.reputationDelta -= 4;
          out.notifications.push(`🚫 ${deal.brandName} terminated for breach (3 missed deliverable months). Penalty $${penalty.toLocaleString()}, reputation -4.`);
          continue;
        }
      }
      deal.deliverablesDoneThisMonth = 0;
      deal.deliverableDueAbsWeek = ctx.absWeek + 4;
    }

    // Weekly pay (MODERATE scandal halves it under morals clause)
    let pay = deal.weeklyPayment;
    if (deal.moralsClause && ctx.scandalSeverity === 'MODERATE') {
      pay = Math.round(pay / 2);
      out.notifications.push(`⚠️ ${deal.brandName} halved this week's pay while your MODERATE scandal runs (morals clause).`);
    }
    out.earnings += pay;
    deal.totalPaid = (deal.totalPaid || 0) + pay;

    // Fan-target bonus, once
    if (!deal.bonusPaid && deal.bonusTargetFans && ctx.fans >= deal.bonusTargetFans) {
      deal.bonusPaid = true;
      out.earnings += deal.bonusAmount || 0;
      deal.totalPaid += deal.bonusAmount || 0;
      out.notifications.push(`🎯 ${deal.brandName} fan bonus: hit ${deal.bonusTargetFans.toLocaleString()} fans, +$${(deal.bonusAmount || 0).toLocaleString()}.`);
    }

    deal.weeksRemaining -= 1;
    if (deal.weeksRemaining <= 0) {
      deal.status = 'COMPLETED'; deal.weeksRemaining = 0; deal.endReason = 'Term completed';
      out.notifications.push(`✅ ${deal.brandName} deal completed — $${(deal.totalPaid || 0).toLocaleString()} paid over the term. ${deal.brandCategory} exclusivity lifted.`);
      // Renewal (same brand, better pay if reputation held) + rival poach.
      const renewal = makeOffer({ brandName: deal.brandName, brandCategory: deal.brandCategory, tier: deal.tier || 'National',
        kind: deal.kind, deliverables: deal.deliverables, isRenewal: true,
        payMult: ctx.reputation >= 60 ? 1.2 : 1.0 }, ctx);
      out.newOffers.push(renewal);
      out.notifications.push(`🔁 ${deal.brandName} offered renewal at $${renewal.weeklyPayment.toLocaleString()}/wk.`);
      const rival = (RIVALS[deal.brandCategory] || []).find(r => r !== deal.brandName);
      if (rival && rng() < 0.85) {
        const poach = makeOffer({ brandName: rival, brandCategory: deal.brandCategory, tier: deal.tier || 'National',
          kind: deal.kind, deliverables: deal.deliverables, isPoach: true, payMult: 1.35 }, ctx);
        out.newOffers.push(poach);
        out.notifications.push(`🦈 ${rival} is poaching you: $${poach.weeklyPayment.toLocaleString()}/wk for ${deal.brandCategory}. Exclusivity means renewal OR poach — not both.`);
      }
    }
  }

  // Over-endorsement: famous player carrying cheap brands / too many deals.
  const act = activeDeals(deals);
  if (ctx.fameXp >= 1500 && cheapActiveCount(deals) >= 3) {
    out.reputationDelta -= 1;
    out.notifications.push(`📉 Over-endorsement: ${cheapActiveCount(deals)} cheap Local/Regional deals while famous is hurting your image (reputation -1/wk).`);
  } else if (act.length >= 6) {
    out.reputationDelta -= 1;
    out.notifications.push(`📉 ${act.length} active deals reads as selling everything (reputation -1/wk).`);
  }
  return out;
}

/** Legacy sponsorships -> unified deals. Returns converted count. */
export function migrateSponsorships(brandOffers: BrandDealOffer[], sponsorships: MajorSponsorship[]): number {
  const MAP: Record<string, BrandCategory> = { 'Sports Brands': 'Athletics', 'Luxury Brands': 'Luxury Watch', 'Technology': 'Tech', 'Fashion': 'Fashion', 'Cars': 'Automotive', 'Streaming': 'Tech', 'Food': 'Beverage' };
  let n = 0;
  for (const sp of sponsorships || []) {
    if (brandOffers.some(d => d.id === sp.id)) continue;
    brandOffers.unshift({
      id: sp.id, brandName: sp.sponsorName, brandCategory: MAP[sp.category] || 'Fashion',
      brandLogoUrl: '', contractLengthWeeks: 52, weeklyPayment: sp.weeklyValue || Math.round((sp.annualValue || 0) / 52),
      totalValue: sp.annualValue || 0, requiredFame: sp.requiredFameXp || 0, requiredReputation: 0, requiredFans: 0,
      status: sp.status === 'ACTIVE' ? 'ACTIVE' : sp.status === 'OFFER' ? 'OFFER_PENDING' : 'EXPIRED',
      weeksRemaining: sp.weeksRemaining || 0, deliverables: sp.perksDescription || 'Sponsorship appearances',
      kind: 'SPONSORSHIP', tier: 'National', signingBonus: 0, bonusPaid: true,
      deliverablesPerMonth: 2, deliverablesDoneThisMonth: 0, missedDeliverables: 0,
      moralsClause: true, pausedWeeks: 0, totalPaid: 0,
    });
    n++;
  }
  return n;
}

/** Agent-portal catalog (EndorsementsView): tiered, category-true offers. */
export const ENDORSEMENT_CATALOG: Array<{ brandName: string; brandCategory: BrandCategory; tier: BrandTier; termWeeks: number; deliverables: string }> = [
  { brandName: 'Beverly Bistro', brandCategory: 'Beverage', tier: 'Local', termWeeks: 52, deliverables: '1 social media tag per month' },
  { brandName: 'Calivibe Apparel', brandCategory: 'Fashion', tier: 'Regional', termWeeks: 52, deliverables: 'Wear apparel during press interviews' },
  { brandName: 'GlowLab', brandCategory: 'Beauty', tier: 'Regional', termWeeks: 26, deliverables: 'Monthly skincare post' },
  { brandName: 'Perla Springs', brandCategory: 'Beverage', tier: 'National', termWeeks: 26, deliverables: 'Cannes hospitality + 2 posts/month' },
  { brandName: 'Velocity Kicks', brandCategory: 'Athletics', tier: 'National', termWeeks: 52, deliverables: 'Commercial shoot + 2 posts/month' },
  { brandName: 'Chrono Royale', brandCategory: 'Luxury Watch', tier: 'Luxury', termWeeks: 104, deliverables: 'Red carpet watch endorsement' },
  { brandName: 'Porscha', brandCategory: 'Automotive', tier: 'Luxury', termWeeks: 52, deliverables: 'Driving commercial + appearances' },
  { brandName: 'Pear Vision', brandCategory: 'Tech', tier: 'Global', termWeeks: 156, deliverables: 'Exclusive device usage + global campaign' },
];
