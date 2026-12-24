/**
 * HOLLYWOOD RISING - Representation Service
 * Data Manager & Simulation Engine for Representation Scene
 */

import { Player, BookedProject, ReleasedMovie } from '../types/game';
import { AgentInfo, ManagerInfo } from '../types/game';
import { AGENT_POOL, MANAGER_POOL, NPC_FAN_NAMES, NPC_CELEBRITY_POOL, BLOGGER_HANDLES } from '../database/representationDatabase';
import { FanClubTierId } from '../types/representation';
import { publicistEffect, lawyerEffect, managerBrandBoost, normalizeManagerCommission, backendAudit } from './representationRealisticService';
import { processFanClubWeek, engageFanClub } from './fanClubEngine';
import { processRoadmap12Week, ensureRoadmap12 } from './roadmap12Engine';
import { processDealsWeek, migrateSponsorships, makeOffer, tierForPlayer, conflictCheck, absWeekOf } from './endorsementEngine';
import { websiteWeek, ensureWebsite } from './playerWebsiteEngine';
import { ensureLawFirm, processLawFirmWeek } from './lawFirmEngine';
import { ensureMediaHub, processMediaWeek } from './mediaCenterEngine';
import {
  RepresentationFullState,
  PRAgencyTier,
  LawFirmTier,
  PRCampaign,
  ScandalItem,
  BrandDealOffer,
  MajorSponsorship,
  MediaCenterItem,
  MerchProduct,
  ArchivedContract,
  RegionalAgency,
  GalleryPhoto,
  CharityCause,
} from '../types/representation';

const STORAGE_KEY = 'HOLLYWOOD_REPRESENTATION_STATE_V3';

const INITIAL_REGIONAL_AGENCIES: RegionalAgency[] = [
  {
    id: 'NORTH_AMERICA',
    regionName: 'North America',
    headquarters: 'Los Angeles & New York',
    minFameXpRequired: 0,
    isUnlocked: true,
    signedAgencyName: 'Lakeshore / Blackwood Talent Agency',
    commissionPercent: 10,
    perks: 'Direct access to Hollywood majors and premium streamers.',
  },
  {
    id: 'EUROPE',
    regionName: 'Europe',
    headquarters: 'London & Paris',
    minFameXpRequired: 150,
    isUnlocked: false,
    commissionPercent: 10, // agent cap
    perks: 'Unlocks BAFTA contendors, European luxury fashion galas, and BBC drama leads.',
  },
  {
    id: 'ASIA',
    regionName: 'Asia-Pacific',
    headquarters: 'Tokyo, Beijing & Seoul',
    minFameXpRequired: 300,
    isUnlocked: false,
    commissionPercent: 10, // agent cap
    perks: 'Unlocks East Asian blockbuster co-productions, anime voice leads, and tech ambassadorships.',
  },
  {
    id: 'SOUTH_AMERICA',
    regionName: 'South America',
    headquarters: 'São Paulo & Buenos Aires',
    minFameXpRequired: 450,
    isUnlocked: false,
    commissionPercent: 10, // agent cap
    perks: 'Unlocks Latin American festival circuits, telenovela guest spots, and streaming hits.',
  },
  {
    id: 'AFRICA',
    regionName: 'Africa',
    headquarters: 'Johannesburg & Lagos',
    minFameXpRequired: 600,
    isUnlocked: false,
    commissionPercent: 10,
    perks: 'Unlocks Nollywood cinema features and Pan-African cultural ambassadorships.',
  },
  {
    id: 'AUSTRALIA',
    regionName: 'Australia & Oceania',
    headquarters: 'Sydney & Melbourne',
    minFameXpRequired: 750,
    isUnlocked: false,
    commissionPercent: 10,
    perks: 'Unlocks Fox Studios Australia productions and Pacific oceania brand sponsorships.',
  },
];

export const INITIAL_REPRESENTATION_STATE: RepresentationFullState = {
  pr: {
    hiredAgencyTier: 'None',
    weeklyRetainerFee: 0,
    activeCampaigns: [],
    scandals: [],
    mediaTrainingLevel: 0,
    pressReleasesIssued: 0,
  },
  lawFirm: {
    hiredFirmTier: 'None',
    weeklyRetainerFee: 0,
    trademarks: [],
    lawsuits: [],
    contractsReviewedCount: 0,
    willsReviewed: false,
  },
  brandOffers: [],
  sponsorships: [],
  mediaCenter: [],
  fanClub: {
    isCreated: false,
    name: '',
    membersCount: 0,
    freeMembers: 0,
    silverMembers: 0,
    goldVipMembers: 0,
    weeklyDuesRevenue: 0,
    announcements: [],
    hostedEventsCount: 0,
    tierCounts: { backstage: 0, frontRow: 0, redCarpet: 0, directorSuite: 0, legendCircle: 0 },
    feed: [],
  },
  offersWeek: 0,
  weeklyAgentIds: [],
  weeklyManagerIds: [],
  pendingAgentPitches: [],
  pendingManagerPitches: [],
  merchandise: [],
  reputation: {
    publicReputation: 0,
    industryReputation: 0,
    professionalism: 0,
    publicTrust: 0,
    controversyIndex: 0,
    worldwidePopularity: 0,
  },
  contractsArchive: [],
  regionalAgencies: INITIAL_REGIONAL_AGENCIES,
  website: {
    isLaunched: false,
    domainName: '',
    designTier: 'Basic',
    weeklyVisitors: 0,
    hasBio: true,
    hasFilmography: true,
    hasAwards: true,
    hasUpcomingProjects: true,
    hasBusinessPortfolio: true,
  },
  mediaGallery: [],
  charities: [],
};

export class RepresentationService {
  private static cachedState: RepresentationFullState | null = null;

  public static getState(): RepresentationFullState {
    if (this.cachedState) return this.cachedState;

    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);

        // Deep merge: overwrite only the keys that exist in parsed,
        // but keep default structure for any missing section.
        const defaultState = { ...INITIAL_REPRESENTATION_STATE };

        const merged: RepresentationFullState = {
          ...defaultState,
          ...parsed,
          // Arrays and objects that need special handling to prevent missing sub-properties:
          pr: parsed.pr
            ? {
                ...defaultState.pr,
                ...parsed.pr,
                activeCampaigns: Array.isArray(parsed.pr.activeCampaigns) ? parsed.pr.activeCampaigns : defaultState.pr.activeCampaigns,
                scandals: Array.isArray(parsed.pr.scandals) ? parsed.pr.scandals : defaultState.pr.scandals,
              }
            : defaultState.pr,
          lawFirm: parsed.lawFirm
            ? {
                ...defaultState.lawFirm,
                ...parsed.lawFirm,
                trademarks: Array.isArray(parsed.lawFirm.trademarks) ? parsed.lawFirm.trademarks : defaultState.lawFirm.trademarks,
                lawsuits: Array.isArray(parsed.lawFirm.lawsuits) ? parsed.lawFirm.lawsuits : defaultState.lawFirm.lawsuits,
              }
            : defaultState.lawFirm,
          brandOffers: Array.isArray(parsed.brandOffers) ? parsed.brandOffers : defaultState.brandOffers,
          sponsorships: Array.isArray(parsed.sponsorships) ? parsed.sponsorships : defaultState.sponsorships,
          mediaCenter: Array.isArray(parsed.mediaCenter) ? parsed.mediaCenter : defaultState.mediaCenter,
          fanClub: parsed.fanClub
            ? {
                ...defaultState.fanClub,
                ...parsed.fanClub,
                announcements: Array.isArray(parsed.fanClub.announcements) ? parsed.fanClub.announcements : defaultState.fanClub.announcements,
                tierCounts: parsed.fanClub.tierCounts ? { ...defaultState.fanClub.tierCounts, ...parsed.fanClub.tierCounts } : defaultState.fanClub.tierCounts,
                feed: Array.isArray(parsed.fanClub.feed) ? parsed.fanClub.feed : defaultState.fanClub.feed,
              }
            : defaultState.fanClub,
          merchandise: Array.isArray(parsed.merchandise) ? parsed.merchandise : defaultState.merchandise,
          reputation: parsed.reputation
            ? { ...defaultState.reputation, ...parsed.reputation }
            : defaultState.reputation,
          contractsArchive: Array.isArray(parsed.contractsArchive) ? parsed.contractsArchive : defaultState.contractsArchive,
          regionalAgencies: Array.isArray(parsed.regionalAgencies) ? parsed.regionalAgencies : defaultState.regionalAgencies,
          website: parsed.website
            ? { ...defaultState.website, ...parsed.website }
            : defaultState.website,
          mediaGallery: Array.isArray(parsed.mediaGallery) ? parsed.mediaGallery : defaultState.mediaGallery,
          charities: Array.isArray(parsed.charities) ? parsed.charities : defaultState.charities,
        };

        // Roadmap 7: sponsorships merged into the one deals system.
        if (merged.sponsorships.length > 0) {
          migrateSponsorships(merged.brandOffers, merged.sponsorships);
          merged.sponsorships = [];
        }
        this.cachedState = merged;
        return merged;
      }
    } catch (e) {
      console.error('Error reading Representation state from storage:', e);
    }

    this.cachedState = { ...INITIAL_REPRESENTATION_STATE };
    this.saveState(this.cachedState);
    return this.cachedState;
  }

  public static saveState(state: RepresentationFullState): void {
    this.cachedState = state;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.error('Error saving Representation state:', e);
    }
  }

  /**
   * Called during End Week in GameContext
   */
  public static processEndWeek(
    player: Player,
    bookedProjects: BookedProject[] = [],
    releasedMovies: ReleasedMovie[] = []
  ): { weeklyEarnings: number; weeklyExpenses: number; notifications: string[]; prWeeklyCost?: number; lawWeeklyCost?: number; fanClubDues?: number; merchProfit?: number; newScandal?: ScandalItem | null; commissionLines?: Array<{ role: string; name: string; percent: number; amount: number }>; fanDelta?: number; legalCosts?: number } {
    const state = this.getState();
    let weeklyEarnings = 0;
    let weeklyExpenses = 0;
    const notifications: string[] = [];
    let newScandal: ScandalItem | null = null;
    const commissionLines: Array<{ role: string; name: string; percent: number; amount: number }> = [];
    const fansAtStart = player.fans || 0;
    let legalCosts = 0;
    let prCharged = 0; let lawCharged = 0;

    // 1+2. Retainers: combined affordability. Unaffordable = NOT charged
    // and service paused that week (old code charged anyway via return).
    {
      let budget = player.money || 0;
      if (state.pr.hiredAgencyTier !== 'None' && state.pr.weeklyRetainerFee > 0) {
        if (budget >= state.pr.weeklyRetainerFee) { prCharged = state.pr.weeklyRetainerFee; budget -= prCharged; weeklyExpenses += prCharged; }
        else notifications.push(`⚠️ Insufficient funds for PR Retainer ($${state.pr.weeklyRetainerFee.toLocaleString()}). Not charged; PR paused this week.`);
      }
      // Law payroll is charged once by the Law Firm engine tick below.
    }
    // LAW FIRM (Roadmap 4 #6): staff payroll, case files, investigations.
    let lawOffshoreDelta = 0; let lawComplianceDelta = 0;
    {
      ensureLawFirm(state.lawFirm);
      const lt = processLawFirmWeek(state.lawFirm, {
        absWeek: absWeekOf(player.dateWeek || 1, player.dateYear || 2026),
        fameXp: player.fameXp || 0, fans: player.fans || 0, money: player.money || 0,
        scandals: state.pr.scandals,
      });
      lawCharged = lt.payroll;
      weeklyEarnings += lt.earnings; weeklyExpenses += lt.expenses;
      notifications.push(...lt.notifications);
      if (lt.repDelta) state.reputation.publicReputation = Math.max(0, Math.min(100, state.reputation.publicReputation + lt.repDelta));
      if (lt.trustDelta) state.reputation.publicTrust = Math.max(0, Math.min(100, state.reputation.publicTrust + lt.trustDelta));
      if (lt.fanDelta) player.fans = Math.max(0, (player.fans || 0) + lt.fanDelta);
      lawOffshoreDelta = lt.offshoreRiskDelta; lawComplianceDelta = lt.taxComplianceDelta;
    }
    // Lawsuits resolve: lawyer defends (win chance by tier) or settles
    // discounted; no lawyer = full demanded amount eventually collected.
    state.lawFirm.lawsuits = state.lawFirm.lawsuits.map((suit) => {
      if (suit.status !== 'ACTIVE') return suit;
      const age = ((player.dateYear || 2026) * 52 + (player.dateWeek || 1)) - ((suit.yearFiled || 2026) * 52 + (suit.weekFiled || 1));
      if (age < 2) return suit;
      const eff = lawyerEffect(state.lawFirm.hiredFirmTier);
      if (Math.random() < eff.lawsuitWinChance) {
        notifications.push(`⚖️ Lawsuit won: "${suit.title}" dismissed by your legal team.`);
        return { ...suit, status: 'WON' as const, resolutionNote: 'Dismissed — legal team prevailed.' };
      }
      const settle = Math.floor(suit.demandedAmount * (state.lawFirm.hiredFirmTier === 'None' ? 1 : 0.55));
      legalCosts += settle; weeklyExpenses += settle;
      notifications.push(`⚖️ Lawsuit settled: "${suit.title}" for $${settle.toLocaleString()}${state.lawFirm.hiredFirmTier === 'None' ? ' (full amount — no lawyer to negotiate)' : ' (lawyer negotiated it down)'}. Bank line itemised.`);
      return { ...suit, status: 'SETTLED' as const, resolutionNote: `Settled for $${settle.toLocaleString()}.` };
    });

    // 3. Update Active PR Campaigns
    state.pr.activeCampaigns = state.pr.activeCampaigns.map((camp) => {
      if (camp.status === 'ACTIVE') {
        const rem = camp.weeksRemaining - 1;
        if (rem <= 0) {
          // Campaign completed -> boost reputation & trust
          state.reputation.publicReputation = Math.min(100, state.reputation.publicReputation + camp.reputationImpact);
          state.reputation.publicTrust = Math.min(100, state.reputation.publicTrust + camp.trustImpact);
          notifications.push(`📣 PR Campaign Completed: "${camp.title}"! Boosted Reputation & Trust.`);
          return { ...camp, weeksRemaining: 0, status: 'COMPLETED' };
        }
        return { ...camp, weeksRemaining: rem };
      }
      return camp;
    });

    // 4-6. ONE DEALS SYSTEM (roadmap 7): endorsements + sponsorships.
    // Category exclusivity, tiers, signing/fan bonuses, deliverables,
    // morals clause, renewal/poach, over-endorsement reputation.
    {
      const activeScandal = state.pr.scandals.find((sc) => !sc.resolved);
      const dealCtx = {
        fameXp: player.fameXp || 0, fans: player.fans || 0,
        reputation: state.reputation.publicReputation,
        absWeek: absWeekOf(player.dateWeek || 1, player.dateYear || 2026),
        scandalSeverity: activeScandal ? activeScandal.severity : null,
      };
      const tick = processDealsWeek(state.brandOffers, dealCtx);
      weeklyEarnings += tick.earnings;
      weeklyExpenses += tick.expenses;
      notifications.push(...tick.notifications);
      if (tick.reputationDelta !== 0) {
        state.reputation.publicReputation = Math.max(0, Math.min(100, state.reputation.publicReputation + tick.reputationDelta));
      }
      if (tick.newOffers.length) state.brandOffers.unshift(...tick.newOffers);
      if (tick.earnings > 0 && player.representation?.manager?.signed) {
        const pct = normalizeManagerCommission(player.representation.manager.commissionPercent, player.representation.manager.tier || 1);
        commissionLines.push({ role: 'Manager', name: player.representation.manager.name, percent: pct, amount: Math.floor(tick.earnings * pct / 100) });
      }

      // Offer generation: tier earned by fame/fans/rep, category not locked.
      const pendingActive = state.brandOffers.filter((b) => b.status === 'OFFER_PENDING' || b.status === 'ACTIVE').length;
      const brandBoost = managerBrandBoost(player.representation?.manager?.signed ? player.representation.manager : null);
      const earnedTier = tierForPlayer(dealCtx.fameXp, dealCtx.fans, dealCtx.reputation);
      if (earnedTier !== 'Local' && (player.moviesCompleted || 0) >= 2 && pendingActive < 3 && Math.random() < 0.20 * brandBoost.offerChanceMult) {
        const offer = this.generateBrandOfferForPlayer(player, state);
        if (offer) { state.brandOffers.unshift(offer); notifications.push(`📩 New ${offer.tier} ${offer.brandCategory} offer from ${offer.brandName}: $${offer.weeklyPayment.toLocaleString()}/wk + $${(offer.signingBonus || 0).toLocaleString()} signing bonus.`); }
      }
      // Major sponsorships: same system, kind SPONSORSHIP, manager-gated.
      const hasSponsorOffer = state.brandOffers.some((b) => b.kind === 'SPONSORSHIP' && (b.status === 'ACTIVE' || b.status === 'OFFER_PENDING'));
      if (!hasSponsorOffer && player.representation?.manager?.signed && dealCtx.fameXp >= 800
          && (player.moviesCompleted || 0) >= 5 && dealCtx.fans >= 10000 && player.isUnionMember && Math.random() < 0.15) {
        const offer = this.generateSponsorshipOfferForPlayer(player, state);
        if (offer) { state.brandOffers.unshift(offer); notifications.push(`🎯 Major sponsorship offer from ${offer.brandName} (via ${player.representation.manager.name}): $${offer.weeklyPayment.toLocaleString()}/wk, ${offer.brandCategory} exclusivity.`); }
      }
    }

    // 7. FAN CLUB (roadmap 11): loyalty/churn/president/projects/presale.
    if (state.fanClub.isCreated) {
      const freshRelease = !!(releasedMovies && releasedMovies[0] && (releasedMovies[0].weeksInCinemas || 99) <= 2);
      const activeScandal = state.pr.scandals.find((sc) => !sc.resolved);
      const tick = processFanClubWeek(state.fanClub, {
        fans: player.fans || 0, fameXp: player.fameXp || 0,
        absWeek: absWeekOf(player.dateWeek || 1, player.dateYear || 2026),
        freshRelease, latestTitle: releasedMovies?.[0]?.movieTitle,
        scandalSeverity: activeScandal ? activeScandal.severity : null,
        reputation: state.reputation.publicReputation,
      });
      weeklyEarnings += tick.dues + (tick.launchRevenue || 0);
      weeklyExpenses += tick.perkCosts;
      if (tick.fanDelta) player.fans = Math.max(0, (player.fans || 0) + tick.fanDelta);
      notifications.push(...tick.notifications);
      if (freshRelease && releasedMovies?.length) {
        const latest = releasedMovies[0];
        const templates = [
          `Just watched "${latest.movieTitle}" again — the member presale seats were worth it.`,
          `Presale for "${latest.movieTitle}" sold out in our chapter. Opening weekend is ours.`,
          `That ${latest.criticRating || 80}% critic score on "${latest.movieTitle}"? Deserved.`,
        ];
        const tierChoices: FanClubTierId[] = ['backstage', 'frontRow', 'redCarpet', 'directorSuite', 'legendCircle'];
        for (let i = 0; i < 2; i++) {
          const author = NPC_FAN_NAMES[Math.floor(Math.random() * NPC_FAN_NAMES.length)];
          const text = templates[Math.floor(Math.random() * templates.length)];
          if (!state.fanClub.feed.some((f) => f.author === author && f.text === text)) {
            state.fanClub.feed.unshift({ id: `fc_${Date.now()}_${i}`, author, tier: tierChoices[Math.floor(Math.random() * tierChoices.length)], text, likes: Math.floor(Math.random() * 400) + 5, week: player.dateWeek, year: player.dateYear });
          }
        }
        state.fanClub.feed = state.fanClub.feed.slice(0, 60);
      }
    }

    // 7a-2. ROADMAP 12: law matters / intl / VIP / tax reserve (real state)
    {
      const r12state = ensureRoadmap12(state);
      if (lawOffshoreDelta) r12state.offshoreRisk = Math.max(0, Math.min(100, r12state.offshoreRisk + lawOffshoreDelta));
      if (lawComplianceDelta) r12state.taxCompliance = Math.max(0, Math.min(100, r12state.taxCompliance + lawComplianceDelta));
      const t12 = processRoadmap12Week(state, {
        absWeek: absWeekOf(player.dateWeek || 1, player.dateYear || 2026),
        fameXp: player.fameXp || 0, fans: player.fans || 0, money: player.money || 0,
        weeklyIncome: weeklyEarnings,
        freshRelease: !!(releasedMovies && releasedMovies[0] && (releasedMovies[0].weeksInCinemas || 99) <= 2),
      });
      weeklyEarnings += t12.earnings; weeklyExpenses += t12.expenses;
      notifications.push(...t12.notifications);
      if (t12.repDelta) state.reputation.publicReputation = Math.max(0, Math.min(100, state.reputation.publicReputation + t12.repDelta));
      if (t12.fanDelta) player.fans = (player.fans || 0) + t12.fanDelta;
    }

    // 7b. SCANDAL ENGINE — fame-based frequency, real-event sources, NPC attacks
    const scandalGen = this.maybeGenerateScandal(state, player, bookedProjects, releasedMovies);
    if (scandalGen.scandal) {
      state.pr.scandals.unshift(scandalGen.scandal);
      notifications.push(`📰 SCANDAL: ${scandalGen.scandal.title}`);
      if (!scandalGen.scandal.resolved) newScandal = scandalGen.scandal;
      if (scandalGen.fansGained) {
        player.fans = (player.fans || 0) + scandalGen.fansGained;
        notifications.push(`💪 Smear campaign exposed — fans rallied: +${scandalGen.fansGained.toLocaleString()} fans!`);
      }
    }

    // 7b-2. SCANDALS FADE — unhandled coverage eventually dies down on its own
    // (MINOR 4w / MODERATE 5w / CRITICAL 6w) with a small lasting reputation scar
    const nowAbs = (player.dateYear || 2026) * 52 + (player.dateWeek || 1);
    state.pr.scandals.forEach((sc) => {
      if (sc.resolved) return;
      const ageWeeks = nowAbs - ((sc.yearOccurred || 2026) * 52 + (sc.weekOccurred || 1));
      const fadeAt = Math.max(2, (sc.severity === 'CRITICAL' ? 6 : sc.severity === 'MODERATE' ? 5 : 4) - publicistEffect(state.pr.hiredAgencyTier).fadeWeeksCut);
      if (ageWeeks >= fadeAt) {
        sc.resolved = true;
        sc.resolutionStrategy = 'FADED';
        sc.resolutionNote = 'The news cycle moved on — coverage died down without a formal response. Some reputation damage lingers.';
        state.reputation.publicReputation = Math.max(0, (state.reputation.publicReputation || 0) - 2);
        notifications.push(`🗞️ Coverage faded: "${sc.title}" left the headlines (lingering reputation scar).`);
      }
    });

    // SCANDAL CONSEQUENCES (weekly while unresolved) — NAME the scandal so the
    // player knows exactly what is bleeding fans and where to respond
    const unresolvedScandals = state.pr.scandals.filter((sc) => !sc.resolved);
    if (unresolvedScandals.length > 0) {
      const hasCritical = unresolvedScandals.some((sc) => sc.severity === 'CRITICAL');
      const bleedRate = (hasCritical ? 0.015 : 0.006) * publicistEffect(state.pr.hiredAgencyTier).scandalBleedFactor; // publicist retainer earns its keep
      const lost = Math.floor((player.fans || 0) * bleedRate);
      if (lost > 0) {
        player.fans = Math.max(0, (player.fans || 0) - lost);
        const names = unresolvedScandals.map((sc) => `"${sc.title}"`).join(', ');
        notifications.push(`📉 ${lost.toLocaleString()} fans unfollowed — active scandal${unresolvedScandals.length > 1 ? 's' : ''}: ${names}. Respond in Representation → Public Relations.`);
      }
      state.reputation.publicReputation = Math.max(0, (state.reputation.publicReputation || 0) - unresolvedScandals.length * 1.2);
      state.reputation.publicTrust = Math.max(0, (state.reputation.publicTrust || 0) - unresolvedScandals.length * 1.0);
      state.reputation.controversyIndex = Math.min(100, (state.reputation.controversyIndex || 0) + unresolvedScandals.length * 2);
    } else {
      state.reputation.controversyIndex = Math.max(0, (state.reputation.controversyIndex || 0) - 3);
    }

    // 7c. WEEKLY REPRESENTATION MARKETPLACE ROTATION (10 agents + 10 managers per week)
    this.rotateWeeklyOffers(player.dateWeek, player);

    // 7f. FOUNDATION PASSIVE GROWTH (only when a foundation exists — real, earned)
    const foundation = state.charities.find((c) => c.isFoundationEstablished);
    if (foundation && foundation.totalDonated > 0) {
      const weeklyGain = Math.min(2, Math.max(1, Math.floor(foundation.totalDonated / 10000000)));
      state.reputation.publicReputation = Math.min(100, (state.reputation.publicReputation || 0) + weeklyGain);
      state.reputation.publicTrust = Math.min(100, (state.reputation.publicTrust || 0) + weeklyGain);
      const weeklyFans = Math.min(5000, Math.floor(foundation.totalDonated / 200000));
      if (weeklyFans > 0) {
        player.fans = (player.fans || 0) + weeklyFans;
        notifications.push(`🌱 Your foundation's good work grew goodwill: +${weeklyFans.toLocaleString()} fans this week.`);
      }
    }

    // 8. Process Merchandise Weekly Sales
    if (state.merchandise.length > 0) {
      let totalMerchProfit = 0;
      state.merchandise = state.merchandise.map((item) => {
        if (item.inventory > 0) {
          // Demand scales with fans & popularity
          const baseDemand = Math.floor(Math.max(2, (player.fans || 10) * 0.05 + state.reputation.worldwidePopularity * 2));
          const salesThisWeek = Math.min(item.inventory, baseDemand);
          const revenue = salesThisWeek * item.sellingPrice;
          const cost = salesThisWeek * item.unitCost;
          const profit = revenue - cost;

          totalMerchProfit += profit;

          return {
            ...item,
            inventory: item.inventory - salesThisWeek,
            weeklySales: salesThisWeek,
            totalSold: item.totalSold + salesThisWeek,
            totalRevenue: item.totalRevenue + revenue,
            totalProfit: item.totalProfit + profit,
          };
        }
        return { ...item, weeklySales: 0 };
      });

      if (totalMerchProfit > 0) {
        weeklyEarnings += totalMerchProfit;
      }
    }

    // 9. PLAYER WEBSITE (Roadmap 4 #1): simulated visitors/traction,
    // posts, admin stats, brand ad pitches, booking inquiries.
    // Income goes to the player's bank via weeklyEarnings; hosting is an expense.
    if (state.website.isLaunched) {
      ensureWebsite(state.website);
      const tick = websiteWeek(state.website, {
        fans: player.fans || 0, fameXp: player.fameXp || 0,
        reputation: state.reputation.publicReputation,
        absWeek: absWeekOf(player.dateWeek || 1, player.dateYear || 2026),
        activeMovies: releasedMovies ? releasedMovies.filter((m) => m.inCinemas).length : 0,
        fanClubMembers: state.fanClub.isCreated ? state.fanClub.membersCount : 0,
        merchItems: state.merchandise.length,
        scandalActive: state.pr.scandals.some((sc) => !sc.resolved),
      });
      weeklyEarnings += tick.income.total;
      weeklyExpenses += tick.hosting;
      notifications.push(...tick.notifications);
    }

    // 9b. MEDIA CENTER (Roadmap 4 #7): bookings air (fees to bank),
    // staff payroll once, fresh offers earned by fame, gossip pressure,
    // headlines archived into mediaCenter.
    {
      const hub = ensureMediaHub(state);
      const tick = processMediaWeek(hub, {
        absWeek: absWeekOf(player.dateWeek || 1, player.dateYear || 2026),
        fameXp: player.fameXp || 0, fans: player.fans || 0, money: player.money || 0,
        reputation: state.reputation.publicReputation,
        scandals: state.pr.scandals,
        latestTitle: releasedMovies?.[0]?.movieTitle,
        freshRelease: !!(releasedMovies && releasedMovies[0] && (releasedMovies[0].weeksInCinemas || 99) <= 2),
      });
      weeklyEarnings += tick.earnings; weeklyExpenses += tick.expenses;
      notifications.push(...tick.notifications);
      if (tick.fanDelta) player.fans = Math.max(0, (player.fans || 0) + tick.fanDelta);
      if (tick.fameDelta) player.fameXp = (player.fameXp || 0) + tick.fameDelta;
      if (tick.repDelta) state.reputation.publicReputation = Math.max(0, Math.min(100, state.reputation.publicReputation + tick.repDelta));
      if (tick.headlines.length) {
        state.mediaCenter.unshift(...tick.headlines);
        state.mediaCenter = state.mediaCenter.slice(0, 80);
      }
    }

    // 10. Sync Contracts Archive with Booked Projects & Released Movies
    this.syncContractsArchive(state, player, bookedProjects, releasedMovies);

    // 11. Sync Media Gallery with Released Movies
    this.syncMediaGallery(state, player, releasedMovies);

    const prWeeklyCost = prCharged;
    const lawWeeklyCost = lawCharged;
    const fanClubDues = state.fanClub.isCreated ? state.fanClub.weeklyDuesRevenue : 0;
    const merchProfit = state.merchandise.reduce((sum, item) => sum + (item.weeklySales ? item.weeklySales * (item.sellingPrice - item.unitCost) : 0), 0);

    // Update regional agencies unlock status based on Fame
    state.regionalAgencies = state.regionalAgencies.map((agency) => {
      if (!agency.isUnlocked && player.fameXp >= agency.minFameXpRequired) {
        notifications.push(`🌍 Regional Representation Unlocked in ${agency.regionName}!`);
        return { ...agency, isUnlocked: true };
      }
      return agency;
    });

    this.saveState(state);

    return { weeklyEarnings, weeklyExpenses, prWeeklyCost, lawWeeklyCost, fanClubDues, merchProfit, notifications, newScandal, commissionLines, fanDelta: (player.fans || 0) - fansAtStart, legalCosts };
  }

  // Tier-earned brand offer; never for a category already locked exclusive.
  private static generateBrandOfferForPlayer(player: Player, state: RepresentationFullState): BrandDealOffer | null {
    const BRANDS: { name: string; category: BrandDealOffer['brandCategory']; deliverable: string }[] = [
      { name: 'Valenciaga', category: 'Fashion', deliverable: 'Red Carpet Gala Wardrobe & Billboard Campaign' },
      { name: 'Gucchi Milano', category: 'Fashion', deliverable: 'Milan Fashion Week Brand Ambassadorship' },
      { name: 'Chrono Royale', category: 'Luxury Watch', deliverable: 'Exclusive Oscar Night Timepiece Placement' },
      { name: 'Pear Vision', category: 'Tech', deliverable: 'Spatial Cinema Product Endorsement' },
      { name: 'Perla Springs', category: 'Beverage', deliverable: 'Cannes Film Festival Hospitality' },
      { name: 'Porscha', category: 'Automotive', deliverable: 'Malibu Driving Commercial & Social Spot' },
      { name: 'Sephira Beauty', category: 'Beauty', deliverable: 'Signature Fragrance & Makeup Line' },
      { name: 'Velocity Kicks', category: 'Athletics', deliverable: 'Commercial shoot + training content' },
    ];
    const ctx = { fameXp: player.fameXp || 0, fans: player.fans || 0, reputation: state.reputation.publicReputation, absWeek: absWeekOf(player.dateWeek || 1, player.dateYear || 2026) };
    const tier = tierForPlayer(ctx.fameXp, ctx.fans, ctx.reputation);
    const open = BRANDS.filter((b) => !conflictCheck(state.brandOffers, { brandName: b.name, brandCategory: b.category, tier }).blocked
      && !state.brandOffers.some((d) => d.brandName === b.name && d.status === 'OFFER_PENDING'));
    if (!open.length) return null;
    const chosen = open[Math.floor(Math.random() * open.length)];
    const boost = managerBrandBoost(player.representation?.manager?.signed ? player.representation.manager : null);
    return makeOffer({ brandName: chosen.name, brandCategory: chosen.category, tier, deliverables: chosen.deliverable, payMult: boost.valueMult }, ctx);
  }

  // Major sponsorship = same deals system, kind SPONSORSHIP, 52-week term.
  private static generateSponsorshipOfferForPlayer(player: Player, state: RepresentationFullState): BrandDealOffer | null {
    const SPONSORS: { name: string; category: BrandDealOffer['brandCategory']; perk: string }[] = [
      { name: 'Velocity Worldwide', category: 'Athletics', perk: 'Custom Signature Footwear Line & apparel allowance' },
      { name: 'Meridian-Maybach', category: 'Automotive', perk: 'Chauffeur Maybach for all Hollywood events' },
      { name: 'Leika Optics', category: 'Tech', perk: 'Custom camera & Cannes Festival Lounge access' },
      { name: 'Omegra Time', category: 'Luxury Watch', perk: 'Custom tourbillon timepiece & private jet hours' },
      { name: 'Shanel Haute', category: 'Fashion', perk: 'Met Gala wardrobe & Paris front-row seats' },
    ];
    const ctx = { fameXp: player.fameXp || 0, fans: player.fans || 0, reputation: state.reputation.publicReputation, absWeek: absWeekOf(player.dateWeek || 1, player.dateYear || 2026) };
    const tier = tierForPlayer(ctx.fameXp, ctx.fans, ctx.reputation);
    const open = SPONSORS.filter((b) => !conflictCheck(state.brandOffers, { brandName: b.name, brandCategory: b.category, tier }).blocked);
    if (!open.length) return null;
    const chosen = open[Math.floor(Math.random() * open.length)];
    return makeOffer({ brandName: chosen.name, brandCategory: chosen.category, tier, kind: 'SPONSORSHIP', termWeeks: 52, deliverables: chosen.perk, payMult: 1.5 }, ctx);
  }


  // Sync Contracts Archive
  private static syncContractsArchive(
    state: RepresentationFullState,
    player: Player,
    bookedProjects: BookedProject[],
    releasedMovies: ReleasedMovie[]
  ): void {
    const existingIds = new Set(state.contractsArchive.map((c) => c.id));

    // Booked projects contracts
    bookedProjects.forEach((bp) => {
      const id = `contract_movie_${bp.id}`;
      if (!existingIds.has(id)) {
        state.contractsArchive.unshift({
          id,
          title: `Film Production Agreement: "${bp.movieTitle}"`,
          contractType: 'MOVIE',
          counterparty: 'Hollywood Production Studio',
          valueText: `$${bp.salary.toLocaleString()}`,
          dateSigned: `Week ${player.dateWeek}, ${player.dateYear}`,
          status: 'ACTIVE',
          details: `Role: ${bp.roleType}. Duration: ${bp.totalFilmingWeeks} Filming Weeks. Includes SAG-AFTRA minimum rates and standard back-end residual terms.`,
        });
      }
    });

    // Released movies contracts
    releasedMovies.forEach((rm) => {
      const id = `contract_movie_released_${rm.id}`;
      if (!existingIds.has(id)) {
        state.contractsArchive.unshift({
          id,
          title: `Released Feature Contract: "${rm.movieTitle}"`,
          contractType: 'MOVIE',
          counterparty: 'Global Distribution Studio',
          valueText: `$${rm.playerEarnings.toLocaleString()} + Box Office Residuals`,
          dateSigned: `Week ${player.dateWeek}, ${player.dateYear}`,
          status: 'COMPLETED',
          details: `Role: ${rm.roleType}. Worldwide Box Office: $${rm.worldwideGross.toLocaleString()}. Rotten Tomatoes Audience: ${rm.audienceRating}%.`,
        });
      }
    });
  }

  // Sync Media Gallery
  private static syncMediaGallery(
    state: RepresentationFullState,
    player: Player,
    releasedMovies: ReleasedMovie[]
  ): void {
    const existingIds = new Set(state.mediaGallery.map((p) => p.id));

    releasedMovies.forEach((rm) => {
      const posterId = `gallery_poster_${rm.id}`;
      if (!existingIds.has(posterId)) {
        state.mediaGallery.unshift({
          id: posterId,
          title: `Official Film Poster: "${rm.movieTitle}"`,
          category: 'Movie Poster',
          imageUrl: rm.posterUrl,
          caption: `Official theatrical release poster for "${rm.movieTitle}". Worldwide Gross: $${rm.worldwideGross.toLocaleString()}.`,
          dateEarned: `Week ${player.dateWeek}, ${player.dateYear}`,
        });
      }
      // AWARD-WIN PHOTOS (real: only when the movie actually won awards)
      if ((rm.awardsWon || 0) > 0) {
        const awardId = `gallery_award_${rm.id}`;
        if (!existingIds.has(awardId)) {
          state.mediaGallery.unshift({
            id: awardId,
            title: `Award Win: "${rm.movieTitle}" (${rm.awardsWon} trophy)`,
            category: 'Award Photo',
            imageUrl: rm.posterUrl,
            caption: `Celebrating ${rm.awardsWon} award win(s) for "${rm.movieTitle}". A night to remember.`,
            dateEarned: `Week ${player.dateWeek}, ${player.dateYear}`,
          });
        }
      }
      // RED CARPET PREMIERE PHOTOS (real: when released)
      const carpetId = `gallery_carpet_${rm.id}`;
      if (!existingIds.has(carpetId) && rm.inCinemas) {
        state.mediaGallery.unshift({
          id: carpetId,
          title: `Red Carpet Premiere: "${rm.movieTitle}"`,
          category: 'Red Carpet',
          imageUrl: rm.posterUrl,
          caption: `The world premiere of "${rm.movieTitle}" — photographers everywhere.`,
          dateEarned: `Week ${player.dateWeek}, ${player.dateYear}`,
        });
      }
    });
  }

  // ============================================================
  // SCANDAL ENGINE
  // ============================================================
  public static hasActiveCriticalScandal(): boolean {
    try {
      const state = this.getState();
      return state.pr.scandals.some((sc) => !sc.resolved && sc.severity === 'CRITICAL');
    } catch {
      return false;
    }
  }

  public static getActiveScandals(): ScandalItem[] {
    try {
      return this.getState().pr.scandals.filter((sc) => !sc.resolved);
    } catch {
      return [];
    }
  }

  /** Interview soundbites clipped out of context become a REAL MINOR scandal */
  public static addInterviewScandal(player: Player, stationName: string): ScandalItem {
    const state = this.getState();
    const week = player.dateWeek || 1;
    const year = player.dateYear || 2026;
    const scandal: ScandalItem = {
      id: `scandal_int_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
      title: `Soundbite Taken Out of Context: ${stationName} Interview`,
      cause: `A controversial answer on ${stationName} was clipped by tabloid outlets`,
      severity: 'MINOR',
      reputationDamage: 8,
      weekOccurred: week,
      yearOccurred: year,
      resolved: false,
      story: `Your answer on ${stationName} was edited into a provocative headline clip. Tabloids are running it without context and fans are arguing about what you "really meant."`,
      source: 'INTERVIEW',
    };
    state.pr.scandals.unshift(scandal);
    this.saveState(state);
    return scandal;
  }

  private static maybeGenerateScandal(
    state: RepresentationFullState,
    player: Player,
    bookedProjects: BookedProject[],
    releasedMovies: ReleasedMovie[]
  ): { scandal: ScandalItem | null; fansGained: number } {
    const fame = player.fameXp || 0;
    // Fame-based frequency (realistic: bigger star = more scrutiny)
    let chance = 0;
    if (fame < 500) chance = 0.004;
    else if (fame < 5000) chance = 0.06;
    else if (fame < 25000) chance = 0.10;
    else chance = 0.15;
    if (Math.random() > chance) return { scandal: null, fansGained: 0 };

    const week = player.dateWeek || 1;
    const year = player.dateYear || 2026;
    const activeFilming = bookedProjects.find((b) => b.status === 'Filming');
    const latestMovie = releasedMovies && releasedMovies.length > 0 ? releasedMovies[0] : null;
    const isFlop = latestMovie && (latestMovie.worldwideGross || 0) < (latestMovie.budget || 1500000) * 1.1;
    const pendingDeal = bookedProjects.find((b) => b.status === 'Pending Negotiation');
    const isBigSpender = (player.money || 0) > 20000000;

    const eventOptions: { title: string; story: string; sev: ScandalItem['severity']; damage: number }[] = [];
    if (activeFilming) {
      eventOptions.push({
        title: `On-Set Drama: "${activeFilming.movieTitle}" Feud Rumors`,
        story: `Tabloids claim tension between you and a co-star on the set of "${activeFilming.movieTitle}". Anonymous crew members sold stories about icy silences between takes.`,
        sev: 'MINOR',
        damage: 8,
      });
    }
    if (isFlop && latestMovie) {
      eventOptions.push({
        title: `Box Office Flop Scrutiny: "${latestMovie.movieTitle}"`,
        story: `Critics are questioning whether the $${((latestMovie.budget || 1500000) / 1000000).toFixed(1)}M budget for "${latestMovie.movieTitle}" was justified after its soft $${((latestMovie.worldwideGross || 0) / 1000000).toFixed(1)}M run. Your name is in the headline.`,
        sev: 'MODERATE',
        damage: 18,
      });
    }
    if (pendingDeal) {
      eventOptions.push({
        title: `Contract Leak: "${pendingDeal.movieTitle}" Negotiations Exposed`,
        story: `A "studio insider" leaked your salary demands for "${pendingDeal.movieTitle}" to the trades. Executives are reportedly annoyed by the public negotiation.`,
        sev: 'MODERATE',
        damage: 15,
      });
    }
    if (isBigSpender) {
      eventOptions.push({
        title: 'Paparazzi: The $20M Lifestyle Under Fire',
        story: 'Candid photos show you dropping six figures on private jets and VIP tables. Commentators call it tone-deaf while your fans defend your right to spend.',
        sev: 'MINOR',
        damage: 10,
      });
    }

    // NPC ATTACK (competitive): rivals fund bloggers to defame you
    let npcAttack: { scandal: ScandalItem | null; fansGained: number } | null = null;
    if (fame >= 1500 && Math.random() < 0.45) {
      const npc = NPC_CELEBRITY_POOL[Math.floor(Math.random() * NPC_CELEBRITY_POOL.length)];
      const blogger = BLOGGER_HANDLES[Math.floor(Math.random() * BLOGGER_HANDLES.length)];
      const lawTier = state.lawFirm.hiredFirmTier;
      const baseWin = lawTier === 'Beverly Hills Elite Legal' ? 0.28 : lawTier === 'Entertainment Law Boutique' ? 0.4 : lawTier === 'Solo Attorney' ? 0.5 : 0.62;
      const smearLands = Math.random() < baseWin;
      if (smearLands) {
        npcAttack = {
          scandal: {
            id: `scandal_npc_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
            title: `Smear Campaign: ${npc.name} Funded Bloggers to Defame You`,
            cause: `Competitive attack from ${npc.name} (${blogger.name})`,
            severity: 'CRITICAL',
            reputationDamage: 30,
            weekOccurred: week,
            yearOccurred: year,
            resolved: false,
            story: `${blogger.name} published a series of anonymous hit pieces. Sources confirm ${npc.name} quietly paid for the campaign after your careers collided.`,
            source: 'NPC_ATTACK',
            instigator: npc.name,
          },
          fansGained: 0,
        };
      } else {
        // BACKFIRE: exposed smear = fans rally for you
        const rallied = Math.floor((player.fans || 0) * 0.01) + 500;
        state.reputation.publicReputation = Math.min(100, (state.reputation.publicReputation || 0) + 6);
        state.reputation.publicTrust = Math.min(100, (state.reputation.publicTrust || 0) + 5);
        npcAttack = {
          scandal: {
            id: `scandal_backfire_${Date.now()}`,
            title: `Smear Campaign EXPOSED: ${npc.name} Humiliated`,
            cause: `Backfired attack from ${npc.name}`,
            severity: 'MINOR',
            reputationDamage: 0,
            weekOccurred: week,
            yearOccurred: year,
            resolved: true,
            resolutionStrategy: 'EXPOSED',
            resolutionNote: `Forensic bloggers traced the smear back to ${npc.name}. Their reputation is damaged, yours is stronger.`,
            source: 'NPC_ATTACK',
            instigator: npc.name,
          },
          fansGained: rallied,
        };
      }
    }

    if (npcAttack && npcAttack.scandal) return npcAttack;

    if (eventOptions.length === 0) {
      // Generic paparazzi / noise — only for established stars
      if (fame < 1500) return { scandal: null, fansGained: 0 };
      eventOptions.push({
        title: 'Paparazzi Chase Outside a Sunset Blvd. Hotel',
        story: 'Photos surfaced of you leaving a private event looking exhausted. Commentators are reading too much into a tired face.',
        sev: 'MINOR',
        damage: 6,
      });
    }

    const picked = eventOptions[Math.floor(Math.random() * eventOptions.length)];
    return {
      scandal: {
        id: `scandal_${Date.now()}_${Math.random().toString(36).substr(2, 4)}`,
        title: picked.title,
        cause: picked.story,
        severity: picked.sev,
        reputationDamage: picked.damage,
        weekOccurred: week,
        yearOccurred: year,
        resolved: false,
        story: picked.story,
        source: 'EVENT',
      },
      fansGained: 0,
    };
  }

  // Resolve a scandal with one of 4 strategies — lawyers are wired in for defense
  public static resolveScandal(
    scandalId: string,
    strategy: 'LAWYER' | 'PR' | 'APOLOGIZE' | 'DENY',
    player: Player
  ): { success: boolean; message: string; reputationChange: number; fansChange: number; cashCost: number } {
    const state = this.getState();
    const scandal = state.pr.scandals.find((sc) => sc.id === scandalId);
    if (!scandal || scandal.resolved) {
      return { success: false, message: 'Scandal not found or already resolved.', reputationChange: 0, fansChange: 0, cashCost: 0 };
    }

    const severityMult = scandal.severity === 'CRITICAL' ? 1 : scandal.severity === 'MODERATE' ? 0.6 : 0.3;
    const lawTier = state.lawFirm.hiredFirmTier;
    const prTier = state.pr.hiredAgencyTier;
    let reputationChange = 0;
    let fansChange = 0;
    let cashCost = 0;
    let note = '';
    let pressStatement = '';

    if (strategy === 'LAWYER') {
      const baseWin = lawyerEffect(lawTier).lawsuitWinChance + 0.13; // defamation defense is lawyer's home turf
      cashCost = lawTier === 'None' ? 15000 + Math.floor(15000 * severityMult) : Math.floor(2500 + 5000 * severityMult);
      if (player.money < cashCost) {
        return { success: false, message: `Insufficient funds for legal defense ($${cashCost.toLocaleString()}).`, reputationChange: 0, fansChange: 0, cashCost };
      }
      const win = Math.random() < baseWin;
      if (win) {
        reputationChange = 6 + severityMult * 5;
        fansChange = Math.floor((player.fans || 0) * 0.008) + 200;
        note =
          scandal.source === 'NPC_ATTACK'
            ? `Your legal team exposed the smear campaign, filed a defamation countersuit and got the hit pieces retracted. ${scandal.instigator || 'The instigator'} issued a quiet apology.`
            : `${lawTier} issued cease-and-desist letters, secured retractions, and the coverage died down.`;
        pressStatement = `${lawTier} issued a legal statement on behalf of ${player.firstName} ${player.lastName}: "${note}"`;
        state.pr.pressReleasesIssued += 1;
      } else {
        reputationChange = -3 - severityMult * 3;
        fansChange = -Math.floor((player.fans || 0) * 0.006);
        note = 'The legal battle dragged on and coverage worsened before a quiet settlement.';
      }
    } else if (strategy === 'PR') {
      cashCost = prTier === 'None' ? 25000 + Math.floor(25000 * severityMult) : 5000; // retainer covers crisis work
      if (player.money < cashCost) {
        return { success: false, message: `Insufficient funds for a PR offensive ($${cashCost.toLocaleString()}).`, reputationChange: 0, fansChange: 0, cashCost };
      }
      const prPower = prTier === 'A-List PR Firm' ? 1.6 : prTier === 'Boutique Agency' ? 1.25 : prTier === 'Specialist' ? 1 : 0.7;
      reputationChange = (4 + severityMult * 3) * prPower;
      fansChange = Math.floor((player.fans || 0) * 0.005 * prPower);
      note = 'Your PR team blanketed the trades with friendly coverage, booked sympathetic interviews and steered the narrative.';
      pressStatement = `PR statement issued by ${prTier} on behalf of ${player.firstName} ${player.lastName}: official response to "${scandal.title}".`;
      state.pr.pressReleasesIssued += 1;
    } else if (strategy === 'APOLOGIZE') {
      reputationChange = -3 - severityMult * 3;
      fansChange = Math.floor((player.fans || 0) * 0.012) + 300;
      note = 'You owned it publicly. Many fans respect the honesty — memes continue regardless.';
    } else {
      // DENY & RIDE IT OUT
      reputationChange = -5 - severityMult * 5;
      fansChange = -Math.floor((player.fans || 0) * 0.02);
      note = 'You denied everything and stayed silent. The story kept running without your voice in it.';
    }

    if (cashCost > 0) player.money = Math.max(0, (player.money || 0) - cashCost);
    scandal.resolved = true;
    scandal.resolutionStrategy = strategy;
    scandal.resolutionNote = note;
    state.reputation.publicReputation = Math.max(0, Math.min(100, (state.reputation.publicReputation || 0) + reputationChange));
    state.reputation.publicTrust = Math.max(0, Math.min(100, (state.reputation.publicTrust || 0) + reputationChange * 0.8));
    state.reputation.controversyIndex = Math.max(0, (state.reputation.controversyIndex || 0) - 10);
    if (player) player.fans = Math.max(0, (player.fans || 0) + fansChange);
    this.saveState(state);

    return {
      success: true,
      message: note + (pressStatement ? `\n\n📰 ${pressStatement}` : ''),
      reputationChange,
      fansChange,
      cashCost,
    };
  }

  // Player hires bloggers to smear a rival — risky, can backfire into a slander lawsuit
  public static launchSmearCampaign(targetName: string, cost: number, player: Player): { success: boolean; message: string } {
    const state = this.getState();
    if (!player || (player.money || 0) < cost) {
      return { success: false, message: `Insufficient funds for a smear campaign ($${cost.toLocaleString()}).` };
    }
    player.money -= cost;
    const fame = player.fameXp || 0;
    const lawProtection = state.lawFirm.hiredFirmTier !== 'None' ? 0.15 : 0;
    const caughtChance = Math.max(0.15, Math.min(0.6, 0.45 - lawProtection));
    const caught = Math.random() < caughtChance;

    if (caught) {
      const demanded = 50000 + fame * 5;
      state.lawFirm.lawsuits.unshift({
        id: `lawsuit_smear_${Date.now()}`,
        title: `SLANDER/DEFAMATION: ${targetName} v. ${player.firstName} ${player.lastName}`,
        claimant: targetName,
        type: 'SLANDER_DEFAMATION',
        demandedAmount: demanded,
        status: 'ACTIVE',
        weekFiled: player.dateWeek,
        yearFiled: player.dateYear,
      });
      state.reputation.publicTrust = Math.max(0, (state.reputation.publicTrust || 0) - 12);
      this.saveState(state);
      return {
        success: false,
        message: `CAUGHT! ${targetName}'s team traced the bloggers back to you. You're being sued for slander ($${demanded.toLocaleString()}) and your public trust dropped.`,
      };
    }

    state.reputation.publicReputation = Math.min(100, (state.reputation.publicReputation || 0) + 3);
    this.saveState(state);
    return {
      success: true,
      message: `Smear campaign launched against ${targetName}. The bloggers are running with the story — and you got away clean. (+3 Public Reputation)`,
    };
  }

  // ============================================================
  // WEEKLY MARKETPLACE (10 agents + 10 managers rotate weekly)
  // ============================================================
  public static rotateWeeklyOffers(week: number, player: Player): void {
    const state = this.getState();
    if (state.offersWeek === week && state.weeklyAgentIds && state.weeklyManagerIds) return;

    const signedAgentId = player?.representation?.agent?.id;
    const signedManagerId = player?.representation?.manager?.id;
    const unsignedAgents = AGENT_POOL.filter((a) => a.id !== signedAgentId);
    const unsignedManagers = MANAGER_POOL.filter((m) => m.id !== signedManagerId);

    const shuffledA = [...unsignedAgents].sort(() => Math.random() - 0.5);
    const shuffledM = [...unsignedManagers].sort(() => Math.random() - 0.5);

    state.weeklyAgentIds = shuffledA.slice(0, 10).map((a) => a.id);
    state.weeklyManagerIds = shuffledM.slice(0, 10).map((m) => m.id);
    state.offersWeek = week;

    // AGENTS & MANAGERS PITCH THEMSELVES when the player is doing well
    const fame = player?.fameXp || 0;
    const pendingPitches = state.pendingAgentPitches || [];
    if (fame >= 800 && pendingPitches.length < 2 && Math.random() < 0.14) {
      const eligible = shuffledA.filter((a) => (a.minFameXp || 0) <= fame * 1.4);
      if (eligible.length > 0) {
        const pick = eligible[Math.floor(Math.random() * eligible.length)];
        state.pendingAgentPitches = [...pendingPitches, pick.id];
      }
    }
    const pendingMgrs = state.pendingManagerPitches || [];
    if (fame >= 1500 && pendingMgrs.length < 2 && Math.random() < 0.12) {
      const eligibleM = shuffledM.filter((m) => (m.tier || 1) <= (fame >= 8000 ? 4 : fame >= 3000 ? 3 : 2));
      if (eligibleM.length > 0) {
        const pick = eligibleM[Math.floor(Math.random() * eligibleM.length)];
        state.pendingManagerPitches = [...pendingMgrs, pick.id];
      }
    }

    this.saveState(state);
  }

  public static getWeeklyAgents(): AgentInfo[] {
    try {
      const state = this.getState();
      const ids = state.weeklyAgentIds || [];
      const list = ids.map((id) => AGENT_POOL.find((a) => a.id === id)).filter(Boolean) as AgentInfo[];
      if (list.length === 0) {
        const shuffled = [...AGENT_POOL].sort(() => Math.random() - 0.5);
        return shuffled.slice(0, 10);
      }
      return list;
    } catch {
      return AGENT_POOL.slice(0, 10);
    }
  }

  public static getWeeklyManagers(): ManagerInfo[] {
    try {
      const state = this.getState();
      const ids = state.weeklyManagerIds || [];
      const list = ids.map((id) => MANAGER_POOL.find((m) => m.id === id)).filter(Boolean) as ManagerInfo[];
      if (list.length === 0) {
        const shuffled = [...MANAGER_POOL].sort(() => Math.random() - 0.5);
        return shuffled.slice(0, 10);
      }
      return list;
    } catch {
      return MANAGER_POOL.slice(0, 10);
    }
  }

  // Player announcement to the fan club feed
  public static fanClubPresaleBoost(): number { const s=this.getState(); return s.fanClub.isCreated ? (s.fanClub.presaleBoostPct || 0) : 0; }
  public static postFanClubFeed(text: string, player: Player): { success: boolean; message: string } {
    const state = this.getState();
    if (!state.fanClub.isCreated) {
      return { success: false, message: 'Create your Fan Club first!' };
    }
    engageFanClub(state.fanClub, absWeekOf(player.dateWeek || 1, player.dateYear || 2026));
    state.fanClub.feed.unshift({
      id: `fc_player_${Date.now()}`,
      author: `${player.firstName} ${player.lastName}`,
      tier: 'Staff',
      text,
      likes: Math.floor(Math.random() * 900) + 100,
      week: player.dateWeek,
      year: player.dateYear,
      isPlayer: true,
    });
    state.fanClub.feed = state.fanClub.feed.slice(0, 60);
    this.saveState(state);
    return { success: true, message: 'Posted to your Fan Club feed!' };
  }

}
