/**
 * HOLLYWOOD RISING - RELATIONSHIP SYSTEM OVERHAUL V1
 * Core relationship engine (realistic rebuild): identity comes from the ONE
 * person generator; compatibility is explained, matches can decline, stages
 * are gated, public/secret life has consequences, family costs real money,
 * divorce honours the prenup. Love, Dating, Compatibility, Match System, Activities,
 * Dynamic Conversations, Events, Arguments, Breakups, Engagement, Prenup, Marriage, Family & History.
 */

import { NpcProfile, NpcTrait, RelationshipStage, RelationshipHistoryEvent, PrenupTerms, ChildRecord, Player, WeddingPlan, DynastyState } from '../types/game';
import { Rng, seededRng, repairNpcIdentity, preferenceAllows } from './personGeneratorService';
import { scaleFameXp } from './fameService';

export const ALL_NPC_TRAITS: NpcTrait[] = [
  'Romantic',
  'Ambitious',
  'Funny',
  'Private',
  'Family-Oriented',
  'Career-Focused',
  'Introverted',
  'Extroverted',
  'Confident',
  'Jealous',
  'Kind',
  'Serious',
  'Independent',
];

export const RELATIONSHIP_STAGES_ORDER: RelationshipStage[] = [
  'Stranger',
  'Acquaintance',
  'Friend',
  'Close Friend',
  'Dating',
  'Exclusive',
  'Partner',
  'Engaged',
  'Married',
  'Family',
];

export interface RelationshipActivityDef {
  id: string;
  name: string;
  category: 'CASUAL' | 'ROMANTIC' | 'LUXURY' | 'FAMILY';
  cost: number;
  energyCost: number;
  affinityGain: number;
  trustGain: number;
  timeHours: number;
  description: string;
}

export const RELATIONSHIP_ACTIVITIES: RelationshipActivityDef[] = [
  { id: 'coffee', name: 'Coffee Date', category: 'CASUAL', cost: 25, energyCost: 5, affinityGain: 5, trustGain: 3, timeHours: 1, description: 'Relaxed artisan coffee chat at a quiet West Hollywood café.' },
  { id: 'dinner', name: 'Dinner at Chateau Marmont', category: 'ROMANTIC', cost: 250, energyCost: 10, affinityGain: 12, trustGain: 6, timeHours: 2, description: 'Candlelight fine dining under the Beverly Hills stars.' },
  { id: 'movie', name: 'Movie Night Premiere', category: 'CASUAL', cost: 150, energyCost: 10, affinityGain: 9, trustGain: 4, timeHours: 2, description: 'Private screening room movie date with gourmet popcorn.' },
  { id: 'beach', name: 'Malibu Beach Day', category: 'CASUAL', cost: 50, energyCost: 15, affinityGain: 12, trustGain: 7, timeHours: 3, description: 'Sunbathing, ocean walks, and seaside tacos in Malibu.' },
  { id: 'concert', name: 'Hollywood Bowl Concert', category: 'ROMANTIC', cost: 400, energyCost: 15, affinityGain: 16, trustGain: 9, timeHours: 3, description: 'VIP box seats for live orchestra performance under moonlight.' },
  { id: 'museum', name: 'Getty Museum Tour', category: 'CASUAL', cost: 80, energyCost: 10, affinityGain: 8, trustGain: 6, timeHours: 2, description: 'Strolling scenic art gardens and classical galleries.' },
  { id: 'themepark', name: 'Universal Theme Park', category: 'CASUAL', cost: 300, energyCost: 20, affinityGain: 15, trustGain: 8, timeHours: 4, description: 'VIP fast-pass thrill rides and behind-the-scenes movie studio tour.' },
  { id: 'vacation', name: 'Cabo San Lucas Vacation', category: 'LUXURY', cost: 3500, energyCost: 30, affinityGain: 28, trustGain: 20, timeHours: 12, description: 'Weekend luxury yacht getaway with private ocean villa.' },
  { id: 'party', name: 'Bel-Air Private Party', category: 'LUXURY', cost: 1000, energyCost: 15, affinityGain: 18, trustGain: 10, timeHours: 4, description: 'Exclusive celebrity mansion mixer with top Hollywood stars.' },
  { id: 'gala', name: 'Charity Gala', category: 'LUXURY', cost: 2000, energyCost: 15, affinityGain: 22, trustGain: 15, timeHours: 4, description: 'Red carpet black-tie benefit event boosting mutual prestige.' },
  { id: 'birthday', name: 'Birthday Celebration', category: 'ROMANTIC', cost: 800, energyCost: 15, affinityGain: 25, trustGain: 18, timeHours: 3, description: 'Special customized birthday feast with champagne and gifts.' },
  { id: 'shopping', name: 'Rodeo Drive Shopping', category: 'LUXURY', cost: 2500, energyCost: 15, affinityGain: 20, trustGain: 10, timeHours: 3, description: 'Haute couture fashion spree through designer boutiques.' },
  { id: 'walk', name: 'Runyon Canyon Walk', category: 'CASUAL', cost: 0, energyCost: 10, affinityGain: 7, trustGain: 5, timeHours: 1, description: 'Scenic morning hike over looking panoramic views of Los Angeles.' },
  { id: 'cooking', name: 'Cooking Together', category: 'CASUAL', cost: 60, energyCost: 10, affinityGain: 11, trustGain: 12, timeHours: 2, description: 'Preparing homemade pasta and dessert in cozy kitchen.' },
  { id: 'workout', name: 'Workout Together', category: 'CASUAL', cost: 100, energyCost: 15, affinityGain: 8, trustGain: 6, timeHours: 1.5, description: 'Private partner personal training session at Equinox.' },
];

export interface ConversationTopic {
  id: string;
  topic: string;
  options: {
    text: string;
    traitPreference: NpcTrait[];
    affinityDelta: number;
    trustDelta: number;
    npcReaction: string;
  }[];
}

export const CONVERSATION_TOPICS: ConversationTopic[] = [
  {
    id: 'career',
    topic: 'Career & Ambition',
    options: [
      {
        text: 'Discuss your upcoming movie projects and long-term Hollywood directorial vision.',
        traitPreference: ['Ambitious', 'Career-Focused', 'Confident'],
        affinityDelta: 8,
        trustDelta: 6,
        npcReaction: '"I love seeing someone who knows exactly what they want in this industry. Drive is so attractive."',
      },
      {
        text: 'Ask about their passion projects and artistic inspirations.',
        traitPreference: ['Kind', 'Romantic', 'Introverted'],
        affinityDelta: 10,
        trustDelta: 8,
        npcReaction: '"Thank you for asking! Most people here only care about box office numbers, not true art."',
      },
      {
        text: 'Make a witty joke about studio executives and Hollywood bureaucracy.',
        traitPreference: ['Funny', 'Independent', 'Extroverted'],
        affinityDelta: 7,
        trustDelta: 5,
        npcReaction: '"Haha, that is painfully accurate! Studio notes are the bane of my existence."',
      },
    ],
  },
  {
    id: 'family',
    topic: 'Family & Childhood',
    options: [
      {
        text: 'Share fond memories of growing up and the importance of family support.',
        traitPreference: ['Family-Oriented', 'Kind', 'Romantic'],
        affinityDelta: 12,
        trustDelta: 10,
        npcReaction: '"It means so much that you value family. In Hollywood, it\'s hard to find grounded people."',
      },
      {
        text: 'Keep it light and mention keeping personal life private from tabloids.',
        traitPreference: ['Private', 'Serious', 'Independent'],
        affinityDelta: 9,
        trustDelta: 8,
        npcReaction: '"I completely agree. Protecting private boundaries is essential when living in the spotlight."',
      },
    ],
  },
  {
    id: 'goals',
    topic: 'Life Goals & Values',
    options: [
      {
        text: 'Talk about building an empire, launching studios, and accumulating assets.',
        traitPreference: ['Ambitious', 'Career-Focused', 'Independent'],
        affinityDelta: 8,
        trustDelta: 5,
        npcReaction: '"Building something lasting is the true dream. You think big!"',
      },
      {
        text: 'Talk about finding peace, authentic love, and meaningful human connection.',
        traitPreference: ['Romantic', 'Kind', 'Family-Oriented'],
        affinityDelta: 12,
        trustDelta: 10,
        npcReaction: '"That\'s beautiful. Genuine connection is rare here, and I treasure it above fame."',
      },
    ],
  },
  {
    id: 'travel',
    topic: 'Travel & Escapes',
    options: [
      {
        text: 'Propose an exotic getaway to the Amalfi Coast or Tokyo.',
        traitPreference: ['Extroverted', 'Romantic', 'Independent'],
        affinityDelta: 10,
        trustDelta: 6,
        npcReaction: '"Count me in! I\'ve been dreaming of escaping the Los Angeles hustle for weeks."',
      },
      {
        text: 'Talk about cozy cabin retreats away from crowd noise.',
        traitPreference: ['Introverted', 'Private', 'Kind'],
        affinityDelta: 9,
        trustDelta: 8,
        npcReaction: '"A quiet sanctuary in nature sounds absolutely heaven to me right now."',
      },
    ],
  },
];

export const absWeek = (player: Player) => (player.dateYear || 2026) * 52 + (player.dateWeek || 1);
const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(n)));
const stamp = (player: Player) => `Week ${player.dateWeek || 1}, Year ${player.dateYear || 2026}`;
let histSeq = 0;
const hist = (player: Player, type: RelationshipHistoryEvent['type'], title: string, description: string, impact?: string): RelationshipHistoryEvent =>
  ({ id: `hist_${Date.now().toString(36)}_${(++histSeq).toString(36)}`, type, title, description, timestamp: stamp(player), impact });

export const WEDDING_VENUES = {
  Church: { cost: 10000, buzz: 0.4 },
  Beach: { cost: 25000, buzz: 0.7 },
  'Luxury Hotel': { cost: 50000, buzz: 1 },
  'Private Estate': { cost: 100000, buzz: 1.4 },
} as const;
export type WeddingVenue = keyof typeof WEDDING_VENUES;

/** Roadmap 3 #4 wedding planner — hall, reception, rings, dress, registry. */
export const WEDDING_HALLS: Record<string, { cost: number; capacity: number; buzz: number }> = {
  'Garden Chapel': { cost: 8000, capacity: 80, buzz: 0.4 },
  'Beverly Ballroom': { cost: 35000, capacity: 250, buzz: 0.9 },
  'Malibu Cliff Estate': { cost: 75000, capacity: 400, buzz: 1.3 },
  'Studio Backlot Premiere Hall': { cost: 120000, capacity: 800, buzz: 1.7 },
};
export const WEDDING_RECEPTIONS: Record<string, { perGuest: number; buzz: number }> = {
  'Intimate Dinner': { perGuest: 120, buzz: 0.3 },
  'Classic Banquet': { perGuest: 280, buzz: 0.7 },
  'Hollywood Gala Reception': { perGuest: 650, buzz: 1.2 },
};
export const RING_STYLES: Record<string, number> = {
  'Classic Gold Band': 10000, 'Diamond Solitaire': 50000, 'Vintage Emerald': 85000, 'Red-Carpet Statement': 200000,
};
export const DRESS_STYLES: Record<string, number> = {
  'Elegant Classic': 5000, 'Designer Couture': 40000, 'Custom Atelier Gown': 110000, 'Sharp Tailored Suit': 15000,
};
export const GIFT_REGISTRIES = ['Home & Living', 'Luxury Travel Fund', 'Charity Gala Fund', 'Studio Equipment Fund'] as const;
export const MAX_CHILDREN = 5;
export const ENGAGEMENT_WEEKS = 52;   // ~1 year together before engagement
export const MARRIAGE_WEEKS = 104;    // ~2 years together before marriage
export const KIDS_AFTER_MARRIAGE_WEEKS = 52; // kids after ~1 year married

export const SCHOOL_WEEKLY_COST: Record<ChildRecord['schoolType'], number> = {
  'Public School': 60, 'Private School': 650, 'Boarding School': 1400, University: 1100,
};
export const SCHOOL_EFFECT: Record<ChildRecord['schoolType'], { actingPerYear: number; nepoPerYear: number; label: string }> = {
  'Public School': { actingPerYear: 2, nepoPerYear: 1, label: 'Grounded, local friends' },
  'Private School': { actingPerYear: 5, nepoPerYear: 4, label: 'Drama program + industry parents network' },
  'Boarding School': { actingPerYear: 4, nepoPerYear: 6, label: 'Elite network, less family time' },
  University: { actingPerYear: 7, nepoPerYear: 5, label: 'Film school training (18+)' },
};

export interface CompatibilityBreakdown { score: number; reasons: string[]; chemistry: number; }
export interface RelationshipEvent { kind: string; title: string; description: string; moneyDelta: number; fansDelta: number; fameDelta: number; }
export interface WeeklyTickResult {
  npc: NpcProfile; events: RelationshipEvent[];
  moneyDelta: number; fansDelta: number; fameDelta: number; energyDelta: number;
}

const PLAYER_VALUES: Record<string, string[]> = {
  Confident: ['Career ambition', 'Fame', 'Independence'],
  Funny: ['Adventure', 'Honesty', 'Generosity'],
  Calm: ['Stability', 'Privacy', 'Family first'],
  Aggressive: ['Career ambition', 'Independence', 'Fame'],
  Charming: ['Generosity', 'Adventure', 'Loyalty'],
  Mysterious: ['Privacy', 'Art over money', 'Independence'],
};

export class RelationshipEngine {
  /** Backfill identity/traits deterministically; repairs mismatched portraits. */
  public static ensureNpcTraits(npc: NpcProfile): NpcProfile {
    return repairNpcIdentity(npc);
  }

  /** Seeded per-pair chemistry — same pair, same spark, every render. */
  public static chemistry(player: Player, npc: NpcProfile): number {
    const rng = seededRng(`chem:${player.id || player.firstName}:${npc.id}:${npc.name}`);
    return clamp(15 + rng() * 80);
  }

  /** Weeks together from match date; legacy saves fall back to history/stage. */
  public static weeksTogether(player: Player, npc: NpcProfile): number {
    const now = absWeek(player);
    if (npc.togetherSinceAbsWeek !== undefined) return Math.max(0, now - npc.togetherSinceAbsWeek);
    const first = (npc.history || [])[0]?.timestamp?.match(/Week (\d+), Year (\d+)/);
    if (first) return Math.max(0, now - (Number(first[2]) * 52 + Number(first[1])));
    return npc.weeksInCurrentStage || 0;
  }

  /** Player-facing stage label — Exclusive/Partner read boyfriend/girlfriend. */
  public static stageLabel(npc: NpcProfile): string {
    if (npc.stage === 'Exclusive' || npc.stage === 'Partner') {
      return npc.gender === 'Female' ? 'Girlfriend' : npc.gender === 'Male' ? 'Boyfriend' : 'Partner';
    }
    if (npc.stage === 'Family') return 'Married · Family';
    return npc.stage;
  }

  public static compatibilityBreakdown(player: Player, rawNpc: NpcProfile): CompatibilityBreakdown {
    const npc = this.ensureNpcTraits(rawNpc);
    const reasons: string[] = [];
    let score = 38;
    const chemistry = this.chemistry(player, npc);
    score += (chemistry - 50) * 0.28;
    reasons.push(chemistry >= 65 ? `Strong chemistry (${chemistry})` : chemistry <= 35 ? `Weak chemistry (${chemistry})` : `Moderate chemistry (${chemistry})`);

    const playerValues = PLAYER_VALUES[player.personality] || ['Honesty'];
    const shared = (npc.values || []).filter((v) => playerValues.includes(v));
    if (shared.length) { score += shared.length * 7; reasons.push(`Shared values: ${shared.join(', ')}`); }
    else { score -= 4; reasons.push('Different values'); }

    const traits = npc.personalityTraits || [];
    if (traits.includes('Romantic')) { score += 5; reasons.push('Romantic streak'); }
    if (traits.includes('Family-Oriented')) { score += 4; reasons.push('Family-oriented'); }
    if (traits.includes('Career-Focused')) { score -= 3; reasons.push('Career comes first for them'); }
    if (traits.includes('Jealous') && (player.fameXp || 0) > 2000) { score -= 7; reasons.push('Jealous of a famous partner'); }
    if (traits.includes('Private') && (player.fans || 0) > 500000) { score -= 5; reasons.push('Private person, public life'); }
    if ((traits.includes('Ambitious') || traits.includes('Career-Focused')) && (player.fameXp || 0) > 1000) {
      score += 6; reasons.push('Respects your career level');
    }

    // Career overlap: industry people understand set life.
    if (/Director|Producer|Actor|Screenwriter|Cinematographer|Casting|Agent/.test(npc.occupation)) {
      score += 5; reasons.push(`Industry insider (${npc.occupation}) — understands filming schedules`);
    }
    const fameGap = Math.abs(Math.log10((player.fameXp || 0) + 10) - Math.log10((npc.fameXp || 0) + 10));
    if (fameGap > 1.6) { score -= 9; reasons.push(`Big fame gap (${npc.fameTier} vs you)`); }
    else if (fameGap < 0.6) { score += 4; reasons.push('Similar fame level'); }

    const ageDiff = Math.abs((player.age || 26) - npc.age);
    if (ageDiff <= 4) { score += 4; reasons.push('Close in age'); }
    else if (ageDiff > 12) { score -= 10; reasons.push(`${ageDiff}-year age gap`); }
    else if (ageDiff > 8) { score -= 4; reasons.push(`${ageDiff}-year age gap`); }

    return { score: clamp(score, 5, 98), reasons, chemistry };
  }

  public static calculateCompatibility(player: Player, npc: NpcProfile): number {
    return this.compatibilityBreakdown(player, npc).score;
  }

  /**
   * Match attempt — never guaranteed. Respects BOTH preferences, existing
   * partner/spouse, career focus, availability and compatibility.
   */
  public static processMatchAttempt(
    player: Player, rawNpc: NpcProfile,
    opts: { rng?: Rng; hasPartner?: boolean; hasSpouse?: boolean; superLike?: boolean } = {},
  ): { updatedNpc: NpcProfile; status: NonNullable<NpcProfile['matchStatus']>; message: string } {
    const rng = opts.rng || Math.random;
    const npc = this.ensureNpcTraits(rawNpc);
    const { score, reasons, chemistry } = this.compatibilityBreakdown(player, npc);
    let status: NonNullable<NpcProfile['matchStatus']>;
    let message: string;

    if (opts.hasSpouse) {
      status = 'ALREADY_DATING'; message = `You are married — ${npc.name} is not an option. Divorce first if you mean it.`;
    } else if (!preferenceAllows(player.datingProfile?.preference, npc.gender)) {
      status = 'NOT_INTERESTED'; message = `${npc.name} is outside your dating preference and was filtered from your pool.`;
    } else if (!preferenceAllows(npc.orientation, player.gender)) {
      status = 'NOT_INTERESTED'; message = `${npc.name} politely passed — you are not who they are looking for.`;
    } else if (npc.isEx && (npc.exMemory?.hostility || 0) >= 70) {
      status = 'NOT_INTERESTED'; message = `${npc.name} is your ex and wants nothing to do with you (${npc.exMemory?.reason}).`;
    } else if (score < 35) {
      status = 'LOW_COMPATIBILITY'; message = `${npc.name} passed: "${reasons.slice(0, 2).join('; ')}."`;
    } else {
      const roll = rng() * 100;
      const acceptChance = clamp(18 + score * 0.75 + (chemistry - 50) * 0.2 - (opts.hasPartner ? 45 : 0) + (opts.superLike ? 25 : 0), 3, 96);
      if ((npc.personalityTraits || []).includes('Career-Focused') && roll < 26) {
        status = 'CAREER_FOCUSED'; message = `${npc.name} is deep in a project as a ${npc.occupation.toLowerCase()} and not dating right now.`;
      } else if (roll < 34 && roll >= 26) {
        status = 'BUSY'; message = `${npc.name} is on location for weeks and unavailable to meet.`;
      } else if (roll < 42 && roll >= 34) {
        status = 'ALREADY_DATING'; message = `${npc.name} is seeing someone exclusively.`;
      } else if (roll < acceptChance) {
        status = 'ACCEPTED'; message = opts.superLike ? `⭐ Super Like worked — ${npc.name} noticed you first. It's a match! ${reasons[0]}.` : `It's a match! ${npc.name} accepted. ${reasons[0]}.`;
      } else if ((npc.personalityTraits || []).includes('Private') && roll > 88) {
        status = 'IGNORED'; message = `${npc.name} never replied.`;
      } else {
        status = 'DECLINED'; message = `${npc.name} politely passed. No spark on their side.`;
      }
    }

    const accepted = status === 'ACCEPTED';
    const updatedNpc: NpcProfile = {
      ...npc,
      matchStatus: status,
      matchDeclineReason: accepted ? undefined : message,
      compatibilityScore: score,
      compatibilityReasons: reasons,
      chemistry,
      stage: accepted ? (npc.isEx ? 'Acquaintance' : 'Acquaintance') : npc.stage,
      isEx: accepted ? false : npc.isEx,
      relationshipLevel: accepted ? Math.max(25, Math.round(score * 0.4)) : npc.relationshipLevel,
      trustLevel: accepted ? 30 : npc.trustLevel,
      weeksInCurrentStage: accepted ? 0 : npc.weeksInCurrentStage,
      togetherSinceAbsWeek: accepted ? absWeek(player) : npc.togetherSinceAbsWeek,
      superLiked: opts.superLike ? true : npc.superLiked,
      messages: accepted ? [{ id: `msg_match_${Date.now().toString(36)}`, from: 'npc' as const, text: opts.superLike ? `Okay, the Super Like got my attention 😏 I'm ${npc.name.split(' ')[0]}. Tell me something real.` : `Hi! I'm ${npc.name.split(' ')[0]}. Your profile stood out — what are you working on?`, absWeek: absWeek(player) }] : npc.messages,
      lastInteractionAbsWeek: absWeek(player),
      history: accepted
        ? [...(npc.history || []), hist(player, 'MEETING', npc.exMemory ? 'Rekindled contact' : 'Matched & Met', `Matched (${score}% fit). ${reasons.join('; ')}.`)]
        : npc.history,
    };
    return { updatedNpc, status, message };
  }

  /** Activity with diminishing repeats, schedule conflict and public exposure. */
  public static performActivity(
    player: Player, rawNpc: NpcProfile, activity: RelationshipActivityDef,
    opts: { rng?: Rng; filming?: boolean; socialFollowers?: number } = {},
  ): { success: boolean; message: string; updatedPlayer?: Player; updatedNpc?: NpcProfile; fansDelta?: number; fameDelta?: number } {
    const rng = opts.rng || Math.random;
    const npc = this.ensureNpcTraits(rawNpc);
    const energyCost = activity.energyCost + (opts.filming ? 8 : 0);
    if (player.money < activity.cost) return { success: false, message: `Insufficient cash! Need $${activity.cost.toLocaleString()}.` };
    if ((player.energy || 100) < energyCost) {
      return { success: false, message: opts.filming
        ? `Filming all week — you need ${energyCost} energy for this date (schedule conflict).`
        : `Not enough energy! Need ${energyCost} energy.` };
    }
    const now = absWeek(player);
    const repeat = npc.lastActivityId === activity.id && now - (npc.lastActivityAbsWeek ?? -99) <= 1;
    const streak = repeat ? (npc.activityStreak || 1) + 1 : 1;
    const diminishing = repeat ? Math.max(0.25, 1 - streak * 0.25) : 1;
    const chemFactor = 0.7 + (this.chemistry(player, npc) / 100) * 0.6;
    const affinityGain = Math.max(1, Math.round(activity.affinityGain * diminishing * chemFactor));
    const trustGain = Math.max(0, Math.round(activity.trustGain * diminishing));

    let fansDelta = 0; let fameDelta = 0; let exposure = '';
    const isPublicDate = activity.category === 'LUXURY' || activity.id === 'party' || activity.id === 'gala';
    if (isPublicDate && npc.publicStatus === 'secret' && rng() < 0.45) {
      const spotted = this.paparazziSpot(player, npc, opts.socialFollowers || 0, rng);
      fansDelta += spotted.fansDelta; fameDelta += spotted.fameDelta;
      exposure = ` 📸 Paparazzi spotted you — the secret is out (${spotted.fansDelta >= 0 ? '+' : ''}${spotted.fansDelta.toLocaleString()} fans).`;
      npc.publicStatus = 'public';
    } else if (isPublicDate && npc.publicStatus === 'public') {
      const buzz = this.shippingBuzz(player, npc, opts.socialFollowers || 0, 0.5);
      fansDelta += buzz.fansDelta; fameDelta += buzz.fameDelta;
      exposure = buzz.fansDelta ? ` Fans of ${npc.shipName || 'you two'} loved the photos (+${buzz.fansDelta.toLocaleString()} fans).` : '';
    }

    const updatedNpc: NpcProfile = {
      ...npc,
      relationshipLevel: clamp((npc.relationshipLevel || 0) + affinityGain),
      trustLevel: clamp((npc.trustLevel || 50) + trustGain),
      lastInteractionWeek: player.dateWeek, lastInteractionAbsWeek: now,
      lastActivityId: activity.id, lastActivityAbsWeek: now, activityStreak: streak,
      history: [...(npc.history || []), hist(player, 'ACTIVITY', activity.name,
        `${activity.description}${repeat ? ' (same date again — novelty fading)' : ''}${opts.filming ? ' Squeezed in around filming.' : ''}`,
        `+${affinityGain} Affinity, +${trustGain} Trust`)],
    };
    return {
      success: true,
      message: `${activity.name} with ${npc.name} (+${affinityGain} affinity, +${trustGain} trust${repeat ? ', repeat date — diminishing' : ''}).${exposure}`,
      updatedPlayer: { ...player, money: player.money - activity.cost, energy: Math.max(0, (player.energy || 100) - energyCost), fans: Math.max(0, (player.fans || 0) + fansDelta), fameXp: Math.max(0, (player.fameXp || 0) + fameDelta) },
      updatedNpc, fansDelta, fameDelta,
    };
  }

  public static handleConversationOption(
    player: Player, rawNpc: NpcProfile, option: ConversationTopic['options'][0] & { topicId?: string },
  ): { updatedNpc: NpcProfile; message: string } {
    const npc = this.ensureNpcTraits(rawNpc);
    const matching = option.traitPreference.filter((t) => (npc.personalityTraits || []).includes(t));
    const repeat = !!option.topicId && npc.lastTopicId === option.topicId;
    const factor = repeat ? 0.4 : 1;
    const affinityDelta = Math.round((option.affinityDelta + matching.length * 4) * factor);
    const trustDelta = Math.round((option.trustDelta + matching.length * 3) * factor);
    return {
      updatedNpc: {
        ...npc,
        relationshipLevel: clamp((npc.relationshipLevel || 0) + affinityDelta),
        trustLevel: clamp((npc.trustLevel || 50) + trustDelta),
        messages: [...(npc.messages || []),
          { id: `msg_p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`, from: 'player' as const, text: option.text, absWeek: absWeek(player) },
          { id: `msg_n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`, from: 'npc' as const, text: option.npcReaction.replace(/^"|"$/g, ''), absWeek: absWeek(player) }].slice(-60),
        lastInteractionAbsWeek: absWeek(player), lastTopicId: option.topicId || npc.lastTopicId,
        history: [...(npc.history || []), hist(player, 'DATE', 'Conversation', option.text, option.npcReaction)],
      },
      message: repeat ? `${option.npcReaction} (You have had this exact talk before — it lands flatter.)` : option.npcReaction,
    };
  }

  /** Free-text / quick message with a trait-aware reply. Real chat thread. */
  public static sendMessage(player: Player, rawNpc: NpcProfile, text: string): { updatedNpc: NpcProfile; reply: string } {
    const npc = this.ensureNpcTraits(rawNpc);
    const clean = text.trim().slice(0, 240);
    const traits = npc.personalityTraits || [];
    const first = npc.name.split(' ')[0];
    let reply: string;
    if (/date|dinner|coffee|meet/i.test(clean)) reply = traits.includes('Private') ? `Somewhere quiet, please. I like you — I just don't like cameras.` : `Yes. Pick a place and a day — I'm in.`;
    else if (/movie|film|set|shoot/i.test(clean)) reply = `Tell me everything. Set stories are my weakness.`;
    else if (/love|beautiful|gorgeous|handsome/i.test(clean)) reply = traits.includes('Romantic') ? `Okay… that landed. Keep talking like that.` : `Smooth. Careful, I might start believing you.`;
    else if (/sorry|busy|filming/i.test(clean)) reply = `I get it, this town eats schedules. Just don't disappear on me.`;
    else reply = traits.includes('Funny') ? `Ha! Okay ${player.firstName}, you have my attention.` : `I like hearing from you. What else is going on in your world?`;
    const now = absWeek(player);
    return {
      reply,
      updatedNpc: {
        ...npc,
        relationshipLevel: clamp((npc.relationshipLevel || 0) + 2),
        trustLevel: clamp((npc.trustLevel || 50) + 1),
        lastInteractionAbsWeek: now,
        messages: [...(npc.messages || []),
          { id: `msg_p_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`, from: 'player' as const, text: clean, absWeek: now },
          { id: `msg_n_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`, from: 'npc' as const, text: reply, absWeek: now }].slice(-60),
      },
    };
    void first;
  }

  /** Total wedding cost from planner choices (hall+reception+dress; ring paid at proposal). */
  public static weddingPlanCost(plan: WeddingPlan): number {
    const hall = WEDDING_HALLS[plan.hall] || WEDDING_HALLS['Garden Chapel'];
    const reception = WEDDING_RECEPTIONS[plan.reception] || WEDDING_RECEPTIONS['Intimate Dinner'];
    const dress = DRESS_STYLES[plan.dressStyle] || 5000;
    return hall.cost + reception.perGuest * Math.max(0, plan.guestsInvited) + dress;
  }

  /** Invisible lifespan: seeded 80-95, stable per player+generation, never displayed. */
  public static ensureDynasty(player: Player): DynastyState {
    if (player.dynasty?.deathAge) return player.dynasty;
    const rng = seededRng(`dynasty:${player.id || player.firstName}:${player.dynasty?.generation || 1}`);
    return { generation: player.dynasty?.generation || 1, deathAge: 80 + Math.floor(rng() * 16), ...player.dynasty };
  }

  public static finalizeWill(player: Player, heirChildId: string, shares: Record<string, number>): { success: boolean; message: string; updatedPlayer?: Player } {
    const total = Object.values(shares).reduce((a, b) => a + b, 0);
    if (!heirChildId) return { success: false, message: 'Choose an heir first.' };
    if (Math.abs(total - 100) > 1) return { success: false, message: `Shares must total 100% (now ${Math.round(total)}%).` };
    const fee = 5000;
    if (player.money < fee) return { success: false, message: `Lawyer fee to finalize the will is $${fee.toLocaleString()}.` };
    return {
      success: true,
      message: '📜 Will finalized with your lawyer. Your heir and shares are locked — no probate fight.',
      updatedPlayer: { ...player, money: player.money - fee, dynasty: { ...this.ensureDynasty(player), willFinalized: true, willFinalizedWeek: player.dateWeek, willFinalizedYear: player.dateYear, heirChildId, shares } },
    };
  }

  /**
   * Succession when the invisible lifespan ends: heir takes over the family
   * tree. Unfinalized will + multiple kids = property fight (legal costs).
   * Returns null while the player is alive.
   */
  public static checkSuccession(player: Player, relationships: NpcProfile[]): {
    updatedPlayer: Player; updatedRelationships: NpcProfile[]; message: string; heirName: string;
  } | null {
    const dynasty = this.ensureDynasty(player);
    if (dynasty.ended || (player.age || 0) < dynasty.deathAge) return null;
    const allKids = relationships.flatMap((r) => (r.children || []).map((c) => ({ child: c, parent: r })));
    if (!allKids.length) {
      return {
        heirName: '',
        message: `🕊️ ${player.firstName} ${player.lastName} passed away at ${player.age} with no heir. The dynasty ends — the legacy is the films.`,
        updatedPlayer: { ...player, dynasty: { ...dynasty, ended: true } },
        updatedRelationships: relationships,
      };
    }
    const chosen = allKids.find((k) => k.child.id === dynasty.heirChildId)
      || [...allKids].sort((a, b) => this.childAge(b.child, player) - this.childAge(a.child, player))[0];
    const heir = chosen.child;
    const heirAge = this.childAge(heir, player);
    const yearsSkipped = Math.max(0, 18 - heirAge);
    const fight = allKids.length > 1 && !dynasty.willFinalized;
    const disputeCost = fight ? Math.round(player.money * 0.15) : 0;
    const estateTax = Math.round(player.money * (dynasty.willFinalized ? 0.03 : 0.1));
    const inherited = Math.max(0, player.money - disputeCost - estateTax);
    const heirShare = dynasty.shares?.[heir.id] ?? Math.round(100 / allKids.length);
    const heirMoney = Math.round(inherited * (heirShare / 100)) + Math.round(inherited * 0.25); // heir controls estate + own share
    const generation = (dynasty.generation || 1) + 1;
    const rng = seededRng(`dynasty:${player.id || player.firstName}:${generation}`);
    const updatedPlayer: Player = {
      ...player,
      firstName: heir.name.split(' ')[0],
      gender: heir.gender,
      age: Math.max(18, heirAge),
      dateYear: (player.dateYear || 2026) + yearsSkipped,
      money: Math.max(heirMoney, 2500),
      fans: Math.round((player.fans || 0) * 0.5),
      fameXp: Math.round((player.fameXp || 0) * (0.3 + Math.min(0.3, (heir.nepoAdvantage || 0) / 200))),
      energy: player.maxEnergy || 100,
      activeRelationshipId: undefined,
      hasPrenup: false,
      childrenCount: 0,
      dynasty: {
        generation,
        deathAge: 80 + Math.floor(rng() * 16),
        ancestors: [...(dynasty.ancestors || []), { name: `${player.firstName} ${player.lastName}`, generation: dynasty.generation || 1, ageAtDeath: player.age, year: player.dateYear }],
        siblings: allKids.filter((k) => k.child.id !== heir.id).map((k) => k.child.name),
      },
    };
    const updatedRelationships = relationships.map((r) => ({
      ...r,
      stage: (['Married', 'Family', 'Engaged', 'Partner', 'Exclusive'].includes(r.stage) ? 'Close Friend' : r.stage) as NpcProfile['stage'],
      publicStatus: 'private' as const,
      children: [],
      pregnancy: undefined,
      history: [...(r.history || []), hist(player, 'EVENT', 'Succession', `${player.firstName} passed at ${player.age}. ${heir.name} inherited the family name${fight ? ' after a property fight among the kids' : ' under the finalized will'}.`)],
    }));
    return {
      heirName: heir.name,
      message: `🕊️ ${player.firstName} ${player.lastName} passed away at ${player.age}. ${fight ? `With no finalized will, the kids fought over the property (-$${disputeCost.toLocaleString()} legal costs). ` : 'The finalized will was honoured. '}${heir.name} (generation ${generation}) now carries the family tree${yearsSkipped ? ` — time jumps ${yearsSkipped} year(s) until they come of age` : ''}. Inherited $${updatedPlayer.money.toLocaleString()} after estate tax.`,
      updatedPlayer,
      updatedRelationships,
    };
  }

  public static advanceStage(player: Player, rawNpc: NpcProfile): { success: boolean; message: string; updatedNpc?: NpcProfile } {
    const npc = this.ensureNpcTraits(rawNpc);
    const level = npc.relationshipLevel || 0; const trust = npc.trustLevel || 0;
    const weeks = npc.weeksInCurrentStage || 0;
    const comp = npc.compatibilityScore ?? this.calculateCompatibility(player, npc);
    const gates: Partial<Record<RelationshipStage, { next: RelationshipStage; aff: number; tru: number; wks: number; comp?: number }>> = {
      Acquaintance: { next: 'Friend', aff: 30, tru: 25, wks: 2 },
      Friend: { next: 'Close Friend', aff: 50, tru: 40, wks: 4 },
      'Close Friend': { next: 'Dating', aff: 65, tru: 55, wks: 4, comp: 45 },
      Dating: { next: 'Exclusive', aff: 75, tru: 70, wks: 6 },
      Exclusive: { next: 'Partner', aff: 85, tru: 80, wks: 8 },
    };
    if (npc.stage === 'Stranger') return { success: false, message: 'You must first match with this person.' };
    if (npc.stage === 'Partner') return { success: false, message: 'Propose in the Marriage tab (prenup decision + weeks gate).' };
    if (npc.stage === 'Engaged') return { success: false, message: 'Host the wedding in the Marriage tab (4+ weeks engaged).' };
    if (npc.stage === 'Married' || npc.stage === 'Family') return { success: false, message: 'Already married — family options are open.' };
    const gate = gates[npc.stage];
    if (!gate) return { success: false, message: `Stage "${npc.stage}" is not on the ladder.` };
    const missing: string[] = [];
    if (level < gate.aff) missing.push(`affinity ${level}/${gate.aff}`);
    if (trust < gate.tru) missing.push(`trust ${trust}/${gate.tru}`);
    if (weeks < gate.wks) missing.push(`weeks ${weeks}/${gate.wks}`);
    if (gate.comp && comp < gate.comp) missing.push(`compatibility ${comp}/${gate.comp}`);
    if (missing.length) return { success: false, message: `Cannot advance yet — needs ${missing.join(', ')}.` };
    return {
      success: true,
      message: `Relationship with ${npc.name} advanced to ${gate.next}!${gate.next === 'Exclusive' ? ' Decide together: go public or keep it secret.' : ''}`,
      updatedNpc: {
        ...npc, stage: gate.next, weeksInCurrentStage: 0,
        publicStatus: gate.next === 'Exclusive' && npc.publicStatus === 'private' ? 'secret' : npc.publicStatus,
        history: [...(npc.history || []), hist(player, 'STAGE_CHANGE', `Stage: ${gate.next}`, `Advanced from ${npc.stage} to ${gate.next} after ${weeks} weeks.`)],
      },
    };
  }

  public static shipNameFor(player: Player, npc: NpcProfile): string {
    const a = (player.firstName || 'You').slice(0, Math.ceil((player.firstName || 'You').length / 2));
    const b = npc.name.split(' ')[0].slice(Math.floor(npc.name.split(' ')[0].length / 2));
    return `${a}${b}`.replace(/^./, (c) => c.toUpperCase());
  }

  /** Fan shipping buzz, honestly scaled to real followers/fans. */
  public static shippingBuzz(player: Player, npc: NpcProfile, socialFollowers: number, intensity = 1): { fansDelta: number; fameDelta: number; shipName: string } {
    const audience = Math.max(player.fans || 0, socialFollowers || 0);
    const shipName = npc.shipName || this.shipNameFor(player, npc);
    if (audience < 1000 || npc.publicStatus !== 'public') return { fansDelta: 0, fameDelta: 0, shipName };
    const fansDelta = Math.round(audience * 0.004 * intensity * ((npc.relationshipLevel || 50) / 100));
    return { fansDelta, fameDelta: scaleFameXp(Math.round(fansDelta / 4000)), shipName }; // paid
  }

  public static paparazziSpot(player: Player, npc: NpcProfile, socialFollowers: number, rng: Rng = Math.random): { fansDelta: number; fameDelta: number; scandal: boolean } {
    const audience = Math.max(player.fans || 0, socialFollowers || 0);
    const scandal = (npc.jealousy || 0) > 60 || rng() < 0.35;
    const base = Math.round(audience * 0.01);
    return scandal
      ? { fansDelta: -Math.round(base * 0.6), fameDelta: scaleFameXp(Math.round(base / 3000)), scandal: true }
      : { fansDelta: base, fameDelta: scaleFameXp(Math.round(base / 2500)), scandal: false }; // paid
  }

  /** Announce (public) or keep secret. Public = shipping buzz; secret = paparazzi risk. */
  public static setPublicStatus(
    player: Player, rawNpc: NpcProfile, status: 'secret' | 'public', socialFollowers = 0,
  ): { success: boolean; message: string; updatedNpc?: NpcProfile; fansDelta: number; fameDelta: number } {
    const npc = this.ensureNpcTraits(rawNpc);
    if (!['Exclusive', 'Partner', 'Engaged', 'Married', 'Dating'].includes(npc.stage)) {
      return { success: false, message: 'Public/secret applies once you are dating exclusively.', fansDelta: 0, fameDelta: 0 };
    }
    if (status === 'public') {
      const withShip = { ...npc, publicStatus: 'public' as const, shipName: npc.shipName || this.shipNameFor(player, npc) };
      const buzz = this.shippingBuzz(player, withShip, socialFollowers, 2.5);
      return {
        success: true, fansDelta: buzz.fansDelta, fameDelta: buzz.fameDelta,
        message: `📣 Official! Fans christened you "${buzz.shipName}"${buzz.fansDelta ? ` (+${buzz.fansDelta.toLocaleString()} fans from the announcement)` : ' (small audience — little buzz yet)'}.`,
        updatedNpc: { ...withShip, history: [...(npc.history || []), hist(player, 'PUBLIC', 'Went public', `Announced the relationship. Ship name: ${buzz.shipName}.`, `+${buzz.fansDelta} fans`)] },
      };
    }
    return {
      success: true, fansDelta: 0, fameDelta: 0,
      message: `🤫 Keeping it secret with ${npc.name}. Paparazzi may still spot you on public dates.`,
      updatedNpc: { ...npc, publicStatus: 'secret', history: [...(npc.history || []), hist(player, 'PUBLIC', 'Kept secret', 'Chose privacy over publicity.')] },
    };
  }

  public static evaluatePrenupReaction(npcRaw: NpcProfile, terms: PrenupTerms): {
    status: 'AGREED' | 'REJECTED' | 'LAWYER_REVIEW' | 'DRAFTED'; npcFeedback: string; trustChange: number; updatedTerms: PrenupTerms;
  } {
    const npc = this.ensureNpcTraits(npcRaw);
    const traits = npc.personalityTraits || [];
    const protectedCount = [terms.protectCash, terms.protectSavings, terms.protectBusinesses, terms.protectRealEstate,
      terms.protectInvestments, terms.protectRoyalties, terms.protectLuxuryAssets, terms.protectFutureEarnings,
      terms.protectInheritance, terms.protectDebtResponsibility].filter(Boolean).length;
    let status: 'AGREED' | 'LAWYER_REVIEW' = 'AGREED'; let npcFeedback: string; let trustChange = 0;
    if (traits.includes('Ambitious') || traits.includes('Independent') || traits.includes('Serious')) {
      npcFeedback = '"Professional and wise. Protecting both futures makes sense."'; trustChange = 5;
    } else if ((traits.includes('Romantic') || traits.includes('Kind')) && protectedCount > 7 && !terms.lawyerReviewed) {
      status = 'LAWYER_REVIEW'; npcFeedback = '"This is very restrictive — my lawyer reviews it first."'; trustChange = -5;
    } else if ((traits.includes('Jealous') || traits.includes('Private')) && !terms.lawyerReviewed) {
      status = 'LAWYER_REVIEW'; npcFeedback = '"My legal team examines every clause."'; trustChange = -2;
    } else {
      npcFeedback = '"Reasonable. I will sign."'; trustChange = 2;
    }
    return { status, npcFeedback, trustChange, updatedTerms: { ...terms, status, npcNotes: npcFeedback, lawyerReviewed: terms.lawyerReviewed || status === 'LAWYER_REVIEW' } };
  }

  public static evaluateProposal(player: Player, rawNpc: NpcProfile, ringCost: number, opts: { hasSpouse?: boolean } = {}): {
    accepted: boolean; status: 'ACCEPTED' | 'DELAYED' | 'REJECTED'; message: string;
  } {
    const npc = this.ensureNpcTraits(rawNpc);
    if (opts.hasSpouse) return { accepted: false, status: 'REJECTED', message: 'You already have a spouse. One marriage at a time.' };
    if (npc.stage !== 'Partner' && npc.stage !== 'Exclusive') {
      return { accepted: false, status: 'REJECTED', message: `${npc.name}: "We need to be long-term partners first."` };
    }
    const prenupStatus = npc.prenupTerms?.status || 'NOT_STARTED';
    if (prenupStatus !== 'AGREED' && prenupStatus !== 'SKIPPED') {
      return { accepted: false, status: 'DELAYED', message: 'Decide the prenup first — agree terms or explicitly skip (skipping risks half your assets in a divorce).' };
    }
    const together = this.weeksTogether(player, npc);
    if (together < ENGAGEMENT_WEEKS) {
      return { accepted: false, status: 'DELAYED', message: `${npc.name}: "We've been together ${together} weeks — engagement comes after about a year (${ENGAGEMENT_WEEKS} weeks)."` };
    }
    const weeksNeeded = npc.stage === 'Partner' ? 8 : 12;
    if ((npc.weeksInCurrentStage || 0) < weeksNeeded) {
      return { accepted: false, status: 'DELAYED', message: `${npc.name}: "Only ${npc.weeksInCurrentStage || 0} weeks as ${npc.stage.toLowerCase()} — I need ${weeksNeeded}+ before forever."` };
    }
    if ((npc.relationshipLevel || 0) < 80 || (npc.trustLevel || 0) < 75) {
      return { accepted: false, status: 'DELAYED', message: `${npc.name}: "I need deeper trust and time first."` };
    }
    if (ringCost < 25000 && (npc.personalityTraits || []).includes('Ambitious')) {
      return { accepted: false, status: 'DELAYED', message: `${npc.name} hesitated at the ring — an ambitious partner expects a serious symbol.` };
    }
    return { accepted: true, status: 'ACCEPTED', message: `${npc.name} said YES!` };
  }

  /** Wedding: engaged 4+ weeks, venue costs real money, one spouse, public buzz. */
  public static hostWedding(player: Player, rawNpc: NpcProfile, venue: WeddingVenue, opts: { hasSpouse?: boolean; socialFollowers?: number; plan?: WeddingPlan; rng?: Rng } = {}): {
    success: boolean; message: string; updatedPlayer?: Player; updatedNpc?: NpcProfile; fansDelta: number;
  } {
    const npc = this.ensureNpcTraits(rawNpc);
    if (opts.hasSpouse) return { success: false, message: 'You already have a spouse.', fansDelta: 0 };
    if (npc.stage !== 'Engaged') return { success: false, message: 'Propose first — wedding follows engagement.', fansDelta: 0 };
    if ((npc.weeksInCurrentStage || 0) < 4) return { success: false, message: `Weddings need planning — ${4 - (npc.weeksInCurrentStage || 0)} more week(s) engaged.`, fansDelta: 0 };
    const together = this.weeksTogether(player, npc);
    if (together < MARRIAGE_WEEKS) return { success: false, message: `Marriage comes after about two years together — you are at ${together}/${MARRIAGE_WEEKS} weeks. Enjoy the engagement.`, fansDelta: 0 };
    const plan = opts.plan;
    const venueCost = WEDDING_VENUES[venue];
    const cost = plan ? this.weddingPlanCost(plan) : venueCost.cost;
    const buzz = plan ? (WEDDING_HALLS[plan.hall]?.buzz || 0.5) + (WEDDING_RECEPTIONS[plan.reception]?.buzz || 0.3) : venueCost.buzz;
    if (player.money < cost) return { success: false, message: `This wedding plan costs $${cost.toLocaleString()} (hall + reception + dress).`, fansDelta: 0 };
    const audience = Math.max(player.fans || 0, opts.socialFollowers || 0);
    const fansDelta = npc.publicStatus === 'secret' ? 0 : Math.round(audience * 0.008 * buzz);
    const rng = opts.rng || Math.random;
    const guestsAttended = plan ? Math.min(plan.guestsInvited, Math.round(plan.guestsInvited * (0.65 + rng() * 0.35))) : 0;
    const giftsReceived = plan ? Math.round(guestsAttended * (80 + rng() * 220) * (plan.giftRegistry === 'Charity Gala Fund' ? 0.2 : 1)) : 0;
    const updatedNpc: NpcProfile = {
      ...npc, stage: 'Married', weeksInCurrentStage: 0, marriedAbsWeek: absWeek(player),
      weddingPlan: plan ? { ...plan, guestsAttended, giftsReceived, totalCost: cost } : npc.weddingPlan,
      relationshipLevel: clamp((npc.relationshipLevel || 0) + 5),
      publicStatus: npc.publicStatus === 'secret' ? 'secret' : 'public',
      shipName: npc.shipName || this.shipNameFor(player, npc),
      history: [...(npc.history || []), hist(player, 'WEDDING', 'Wedding', plan ? `Married at ${plan.hall} — ${guestsAttended}/${plan.guestsInvited} guests, ${plan.reception}, ${plan.ringStyle}, ${plan.dressStyle}, gifts $${giftsReceived.toLocaleString()} (${plan.giftRegistry}). Total $${cost.toLocaleString()}.` : `Married at ${venue} ($${cost.toLocaleString()}).`, fansDelta ? `+${fansDelta} fans` : undefined)],
    };
    return {
      success: true, fansDelta,
      message: `💒 Married to ${npc.name}${plan ? ` at ${plan.hall} — ${guestsAttended} guests celebrated, $${giftsReceived.toLocaleString()} in gifts` : ` at ${venue}`} (-$${cost.toLocaleString()}${fansDelta ? `, +${fansDelta.toLocaleString()} fans` : ''}).`,
      updatedPlayer: { ...player, money: player.money - cost + giftsReceived, fans: (player.fans || 0) + fansDelta, activeRelationshipId: npc.id, weddingVenue: venue, hasPrenup: npc.prenupTerms?.status === 'AGREED' },
      updatedNpc,
    };
  }

  public static tryConceive(player: Player, rawNpc: NpcProfile, childName: string, childGender: ChildRecord['gender'], opts: { rng?: Rng } = {}): {
    success: boolean; message: string; updatedNpc?: NpcProfile;
  } {
    const rng = opts.rng || Math.random;
    const npc = this.ensureNpcTraits(rawNpc);
    if (npc.stage !== 'Married' && npc.stage !== 'Family') return { success: false, message: 'Children follow marriage in this story — tie the knot first.' };
    if ((npc.children || []).length >= MAX_CHILDREN) return { success: false, message: `Your family is complete — ${MAX_CHILDREN} children is the maximum.` };
    if (npc.marriedAbsWeek !== undefined && absWeek(player) - npc.marriedAbsWeek < KIDS_AFTER_MARRIAGE_WEEKS) {
      return { success: false, message: `Kids come after about a year of marriage — ${KIDS_AFTER_MARRIAGE_WEEKS - (absWeek(player) - npc.marriedAbsWeek)} week(s) to go. Enjoy being newlyweds.` };
    }
    if (npc.pregnancy) return { success: false, message: `${npc.name} is already expecting (${npc.pregnancy.weeksUntilBirth} weeks to go).` };
    const chance = 0.3 + Math.min(0.35, (npc.relationshipLevel || 0) / 220);
    if (rng() > chance) return { success: false, message: `Not this time — try again next week. (Higher affinity improves odds.)` };
    const totalWeeks = 36 + Math.floor(rng() * 5);
    return {
      success: true,
      message: `🎉 ${npc.name} is pregnant! Due in ${totalWeeks} weeks.`,
      updatedNpc: { ...npc, pregnancy: { weeksUntilBirth: totalWeeks, totalWeeks, childName: childName.trim() || (childGender === 'Male' ? 'Leo' : childGender === 'Female' ? 'Aria' : 'Taylor'), childGender, conceivedWeek: player.dateWeek || 1, conceivedYear: player.dateYear || 2026 } },
    };
  }

  public static advancePregnancy(player: Player, npc: NpcProfile): { updatedNpc: NpcProfile; bornChild: ChildRecord | null } {
    if (!npc.pregnancy) return { updatedNpc: npc, bornChild: null };
    const weeksLeft = npc.pregnancy.weeksUntilBirth - 1;
    if (weeksLeft > 0) return { updatedNpc: { ...npc, pregnancy: { ...npc.pregnancy, weeksUntilBirth: weeksLeft } }, bornChild: null };
    const child: ChildRecord = {
      id: `child_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      name: npc.pregnancy.childName, gender: npc.pregnancy.childGender, age: 0,
      schoolType: 'Public School', personality: 'Creative & Energetic',
      birthYear: player.dateYear || 2026, birthWeek: player.dateWeek || 1,
      actingInterest: 10, nepoAdvantage: Math.min(30, Math.round((player.fameXp || 0) / 200)), custody: 'shared',
    };
    return {
      bornChild: child,
      updatedNpc: {
        ...npc, pregnancy: undefined, children: [...(npc.children || []), child],
        relationshipLevel: clamp((npc.relationshipLevel || 0) + 5),
        history: [...(npc.history || []), hist(player, 'CHILD', `Welcome baby ${child.name}!`, `${npc.name} gave birth to ${child.name} after ${npc.pregnancy.totalWeeks} weeks.`)],
      },
    };
  }

  /** Child age from birth date — never stale. */
  public static childAge(child: ChildRecord, player: Player): number {
    const years = (player.dateYear || 2026) - child.birthYear;
    return Math.max(0, years - ((player.dateWeek || 1) < child.birthWeek ? 1 : 0));
  }

  public static setChildSchool(child: ChildRecord, schoolType: ChildRecord['schoolType']): { success: boolean; message: string; child?: ChildRecord } {
    const age = child.age;
    if (schoolType === 'University' && age < 18) return { success: false, message: `${child.name} is ${age} — university starts at 18.` };
    if (schoolType === 'Boarding School' && age < 6) return { success: false, message: `${child.name} is ${age} — boarding school starts at 6.` };
    return { success: true, message: `${child.name} enrolled in ${schoolType} ($${SCHOOL_WEEKLY_COST[schoolType].toLocaleString()}/week). ${SCHOOL_EFFECT[schoolType].label}.`, child: { ...child, schoolType } };
  }

  /** Weekly family economics: school + living costs, spouse career income, child support. */
  public static familyWeeklyEconomics(npc: NpcProfile): { moneyDelta: number; breakdown: string[] } {
    const breakdown: string[] = [];
    let delta = 0;
    if (npc.stage === 'Married' || npc.stage === 'Family') {
      const spouseIncome = Math.round((npc.weeklyIncome || 0) * 0.5); // shared household contribution
      if (spouseIncome) { delta += spouseIncome; breakdown.push(`${npc.name}'s ${npc.occupation} income +$${spouseIncome.toLocaleString()}`); }
      const household = 350;
      delta -= household; breakdown.push(`Household -$${household}`);
    }
    for (const child of npc.children || []) {
      if (child.age < 5) { delta -= 220; breakdown.push(`${child.name} childcare -$220`); }
      else if (child.age <= 22) {
        const cost = SCHOOL_WEEKLY_COST[child.schoolType];
        delta -= cost; breakdown.push(`${child.name} ${child.schoolType} -$${cost.toLocaleString()}`);
      }
    }
    if (npc.isEx && npc.childSupportWeekly) {
      delta -= npc.childSupportWeekly;
      breakdown.push(`Child support to ${npc.name} -$${npc.childSupportWeekly.toLocaleString()}`);
    }
    return { moneyDelta: delta, breakdown };
  }

  /**
   * Divorce with settlement honouring the prenup. No prenup ≈ half of
   * marital assets; agreed prenup protects clauses (each protected clause
   * shields a share). Custody + weekly child support when kids exist.
   */
  public static processDivorce(player: Player, rawNpc: NpcProfile, opts: { assets?: number; socialFollowers?: number } = {}): {
    success: boolean; message: string; updatedPlayer?: Player; updatedNpc?: NpcProfile;
    settlement: number; childSupportWeekly: number; fansDelta: number; fameDelta: number;
  } {
    const npc = this.ensureNpcTraits(rawNpc);
    if (npc.stage !== 'Married' && npc.stage !== 'Family') {
      return { success: false, message: 'You are not married to this person.', settlement: 0, childSupportWeekly: 0, fansDelta: 0, fameDelta: 0 };
    }
    const assets = Math.max(0, opts.assets ?? player.money);
    const terms = npc.prenupTerms;
    let share = 0.5;
    if (terms?.status === 'AGREED') {
      const protectedCount = [terms.protectCash, terms.protectSavings, terms.protectBusinesses, terms.protectRealEstate,
        terms.protectInvestments, terms.protectRoyalties, terms.protectLuxuryAssets, terms.protectFutureEarnings,
        terms.protectInheritance, terms.protectDebtResponsibility].filter(Boolean).length;
      share = Math.max(0.05, 0.5 - protectedCount * 0.045);
    }
    const settlement = Math.min(player.money, Math.round(assets * share));
    const kids = (npc.children || []).filter((c) => c.age < 18);
    const childSupportWeekly = kids.length ? Math.round(250 + kids.length * 180 + Math.min(1200, player.money * 0.001)) : 0;
    const audience = Math.max(player.fans || 0, opts.socialFollowers || 0);
    const fansDelta = npc.publicStatus === 'public' ? -Math.round(audience * 0.006) : 0;
    const fameDelta = npc.publicStatus === 'public' ? scaleFameXp(Math.round(audience / 20000)) : 0; // paid
    const children = (npc.children || []).map((c) => ({ ...c, custody: 'shared' as const }));
    const updatedNpc: NpcProfile = {
      ...npc, stage: 'Stranger', isEx: true, publicStatus: 'private', pregnancy: undefined,
      relationshipLevel: 8, trustLevel: 8, weeksInCurrentStage: 0, children,
      childSupportWeekly, divorceSettlementPaid: settlement,
      exMemory: { hostility: clamp(45 + (terms?.status === 'AGREED' ? 10 : 0) + kids.length * 5), canRekindle: false, reason: 'Divorce', breakupWeek: player.dateWeek || 1, breakupYear: player.dateYear || 2026, wasMarried: true },
      history: [...(npc.history || []), hist(player, 'DIVORCE', 'Divorce finalized',
        `Settlement $${settlement.toLocaleString()} (${terms?.status === 'AGREED' ? 'prenup honoured' : 'no prenup — half the marital assets'}).${kids.length ? ` Shared custody of ${kids.length} child(ren); support $${childSupportWeekly.toLocaleString()}/week.` : ''}`,
        `-$${settlement.toLocaleString()}`)],
    };
    return {
      success: true, settlement, childSupportWeekly, fansDelta, fameDelta,
      message: `Divorce from ${npc.name} finalized. Settlement $${settlement.toLocaleString()}${terms?.status === 'AGREED' ? ' (prenup protected you)' : ' (no prenup — half)'}${kids.length ? `, child support $${childSupportWeekly.toLocaleString()}/week, shared custody` : ''}.`,
      updatedPlayer: { ...player, money: player.money - settlement, fans: Math.max(0, (player.fans || 0) + fansDelta), fameXp: (player.fameXp || 0) + fameDelta, activeRelationshipId: undefined, hasPrenup: false },
      updatedNpc,
    };
  }

  /** Breakup → ex with memory. Married partners must divorce instead. */
  public static processBreakup(player: Player, rawNpc: NpcProfile, reason: string): { updatedNpc: NpcProfile; message: string } {
    const npc = this.ensureNpcTraits(rawNpc);
    if (npc.stage === 'Married' || npc.stage === 'Family') {
      return { updatedNpc: npc, message: 'You are married — ending this means divorce (settlement, custody). Use Divorce.' };
    }
    const hostile = /cheat|betray|lie/i.test(reason);
    return {
      message: `You and ${npc.name} broke up (${reason}). They remember this.`,
      updatedNpc: {
        ...npc, stage: 'Stranger', isEx: true, publicStatus: 'private',
        relationshipLevel: hostile ? 0 : 12, trustLevel: hostile ? 0 : 15, weeksInCurrentStage: 0,
        exMemory: { hostility: hostile ? 90 : 40, canRekindle: !hostile, reason, breakupWeek: player.dateWeek || 1, breakupYear: player.dateYear || 2026 },
        history: [...(npc.history || []), hist(player, 'BREAKUP', 'Relationship Ended', `Broke up: ${reason}.`)],
      },
    };
  }

  public static rekindle(player: Player, rawNpc: NpcProfile, opts: { rng?: Rng } = {}): { success: boolean; message: string; updatedNpc?: NpcProfile } {
    const rng = opts.rng || Math.random;
    const npc = this.ensureNpcTraits(rawNpc);
    if (!npc.isEx || !npc.exMemory) return { success: false, message: `${npc.name} is not an ex.` };
    if (!npc.exMemory.canRekindle || npc.exMemory.hostility >= 70) {
      return { success: false, message: `${npc.name} refuses — "${npc.exMemory.reason}" still stings.` };
    }
    if (rng() > 0.55) return { success: false, message: `${npc.name} is not ready to try again.` };
    return {
      success: true, message: `You and ${npc.name} are talking again — slowly.`,
      updatedNpc: { ...npc, isEx: false, stage: 'Acquaintance', relationshipLevel: 30, trustLevel: 25, weeksInCurrentStage: 0, lastInteractionAbsWeek: absWeek(player),
        history: [...(npc.history || []), hist(player, 'MEETING', 'Rekindled', 'Exes trying again, with history.')] },
    };
  }

  /**
   * Co-star romance on set: chemistry builds during filming, buzz helps the
   * movie a little, drama risk if you already have a partner.
   */
  public static coStarTick(
    player: Player, rawNpc: NpcProfile, projectTitle: string,
    opts: { rng?: Rng; hasPartner?: boolean; socialFollowers?: number } = {},
  ): { npc: NpcProfile; buzzDelta: number; event?: RelationshipEvent } {
    const rng = opts.rng || Math.random;
    const npc = this.ensureNpcTraits(rawNpc);
    const chem = this.chemistry(player, npc);
    const gain = chem >= 65 ? 4 : chem >= 45 ? 2 : 0;
    let next: NpcProfile = {
      ...npc, coStarProjectTitle: projectTitle,
      stage: npc.stage === 'Stranger' ? 'Acquaintance' : npc.stage,
      relationshipLevel: clamp((npc.relationshipLevel || 0) + gain),
      trustLevel: clamp((npc.trustLevel || 30) + (gain ? 2 : 0)),
      lastInteractionAbsWeek: absWeek(player),
    };
    let buzzDelta = gain ? Math.round(gain * 0.8) : 0; // hype points, small + honest
    let event: RelationshipEvent | undefined;
    if (gain && opts.hasPartner && rng() < 0.3) {
      buzzDelta = -2;
      event = { kind: 'COSTAR_DRAMA', title: 'On-set drama', description: `Whispers about you and co-star ${npc.name} on "${projectTitle}" reached your partner. Jealousy is brewing.`, moneyDelta: 0, fansDelta: 0, fameDelta: 1 };
      next = { ...next, jealousy: clamp((next.jealousy || 0) + 15),
        history: [...(next.history || []), hist(player, 'COSTAR', 'On-set whispers', event.description)] };
    } else if (gain >= 4 && rng() < 0.35) {
      const audience = Math.max(player.fans || 0, opts.socialFollowers || 0);
      const fansDelta = Math.round(audience * 0.003);
      event = { kind: 'COSTAR_CHEMISTRY', title: 'Co-star chemistry', description: `Your chemistry with ${npc.name} on "${projectTitle}" is electric — set photos are buzzing (+${fansDelta.toLocaleString()} fans, movie hype up).`, moneyDelta: 0, fansDelta, fameDelta: scaleFameXp(Math.round(fansDelta / 4000)) }; // paid
      next = { ...next, history: [...(next.history || []), hist(player, 'COSTAR', 'Co-star chemistry', event.description)] };
    }
    return { npc: next, buzzDelta, event };
  }

  /**
   * One week of a relationship: neglect decay, arguments, jealousy, cheating
   * temptation, secret paparazzi, shipping, family economics, kids aging,
   * spouse career, child support. Pure — caller applies deltas.
   */
  public static tickWeek(
    player: Player, rawNpc: NpcProfile,
    opts: { rng?: Rng; filming?: boolean; socialFollowers?: number; yearRolled?: boolean } = {},
  ): WeeklyTickResult {
    const rng = opts.rng || Math.random;
    let npc = this.ensureNpcTraits(rawNpc);
    const events: RelationshipEvent[] = [];
    let moneyDelta = 0; let fansDelta = 0; let fameDelta = 0; let energyDelta = 0;
    const now = absWeek(player);
    const active = npc.stage !== 'Stranger';
    if (active) npc = { ...npc, weeksInCurrentStage: (npc.weeksInCurrentStage || 0) + 1 };

    // Kids age from real birth dates; school effects accrue yearly.
    if (npc.children?.length) {
      const children = npc.children.map((child) => {
        const age = this.childAge(child, player);
        const aged = age !== child.age;
        const effect = SCHOOL_EFFECT[child.schoolType];
        return {
          ...child, age,
          actingInterest: clamp((child.actingInterest ?? 10) + (aged && age >= 5 ? effect.actingPerYear : 0)),
          nepoAdvantage: clamp((child.nepoAdvantage ?? 0) + (aged && age >= 5 ? effect.nepoPerYear : 0)),
        };
      });
      const birthday = children.find((c, i) => c.age !== npc.children![i].age);
      npc = { ...npc, children };
      if (birthday) {
        events.push({ kind: 'CHILD_BIRTHDAY', title: `${birthday.name} turned ${birthday.age}`,
          description: birthday.age >= 16
            ? `${birthday.name} is ${birthday.age} — acting interest ${birthday.actingInterest}, nepo head-start ${birthday.nepoAdvantage}. The industry notices famous kids.`
            : `${birthday.name} turned ${birthday.age} (${birthday.schoolType}).`,
          moneyDelta: 0, fansDelta: 0, fameDelta: 0 });
      }
    }

    // Family money (also for exes paying/receiving support).
    const econ = this.familyWeeklyEconomics(npc);
    if (econ.moneyDelta !== 0) {
      moneyDelta += econ.moneyDelta;
      if (Math.abs(econ.moneyDelta) >= 500) {
        events.push({ kind: 'FAMILY_ECONOMICS', title: 'Family finances', description: econ.breakdown.join('; ') + '.', moneyDelta: econ.moneyDelta, fansDelta: 0, fameDelta: 0 });
      }
    }

    if (!active) return { npc, events, moneyDelta, fansDelta, fameDelta, energyDelta };

    const weeksSince = npc.lastInteractionAbsWeek !== undefined ? now - npc.lastInteractionAbsWeek : 0;
    const romantic = ['Dating', 'Exclusive', 'Partner', 'Engaged', 'Married', 'Family'].includes(npc.stage);

    // Neglect decay — filming explains absence a little, not forever.
    if (weeksSince >= 3) {
      const decay = Math.min(8, (weeksSince - 2) * 2) - (opts.filming ? 1 : 0);
      if (decay > 0) {
        npc = { ...npc, relationshipLevel: clamp((npc.relationshipLevel || 0) - decay), trustLevel: clamp((npc.trustLevel || 0) - Math.ceil(decay / 2)) };
        events.push({ kind: 'NEGLECT', title: 'Neglect', description: `${npc.name} feels ignored — ${weeksSince} weeks without real time together${opts.filming ? ' (filming is no excuse forever)' : ''}. Affinity -${decay}.`, moneyDelta: 0, fansDelta: 0, fameDelta: 0 });
      }
    }
    // Schedule conflict: filming + family costs energy.
    if (opts.filming && (npc.children?.length || npc.stage === 'Married')) energyDelta -= 5;

    // Arguments: low trust / jealousy / neglect.
    const argumentRisk = ((npc.trustLevel || 50) < 40 ? 0.22 : 0.05) + ((npc.jealousy || 0) > 65 ? 0.15 : 0) + (weeksSince >= 4 ? 0.12 : 0);
    if (romantic && rng() < argumentRisk) {
      const topics = ['your filming schedule', 'a tabloid photo', 'money', 'never being home', 'an ex texting'];
      const topic = topics[Math.floor(rng() * topics.length)];
      npc = { ...npc, relationshipLevel: clamp((npc.relationshipLevel || 0) - 6), trustLevel: clamp((npc.trustLevel || 0) - 5),
        history: [...(npc.history || []), hist(player, 'ARGUMENT', 'Argument', `Fought about ${topic}.`)] };
      events.push({ kind: 'ARGUMENT', title: `Argument with ${npc.name}`, description: `You fought about ${topic}. Affinity -6, trust -5. A date or honest talk repairs it.`, moneyDelta: 0, fansDelta: 0, fameDelta: 0 });
    }

    // Cheating temptation → discovered only when trust/neglect are dire.
    if (romantic && npc.stage !== 'Married' && (npc.trustLevel || 50) < 30 && weeksSince >= 5 && rng() < 0.18) {
      const broken = this.processBreakup(player, npc, 'Cheating discovered');
      npc = broken.updatedNpc;
      events.push({ kind: 'CHEATING', title: 'Cheating discovered', description: `${npc.name} found out. It is over — and they will not rekindle.`, moneyDelta: 0, fansDelta: npc.publicStatus === 'public' ? -Math.round((player.fans || 0) * 0.01) : 0, fameDelta: scaleFameXp(2) }); // paid 1
      fansDelta += events[events.length - 1].fansDelta; fameDelta += scaleFameXp(2);
      return { npc, events, moneyDelta, fansDelta, fameDelta, energyDelta };
    }
    if ((npc.stage === 'Married' || npc.stage === 'Family') && (npc.trustLevel || 50) < 25 && weeksSince >= 6 && rng() < 0.12) {
      events.push({ kind: 'CHEATING_TEMPTATION', title: 'Marriage in trouble', description: `${npc.name} is distant and trust is collapsing. Neglect this and divorce lawyers get involved.`, moneyDelta: 0, fansDelta: 0, fameDelta: 0 });
      npc = { ...npc, trustLevel: clamp((npc.trustLevel || 0) - 8) };
    }

    // Secret relationship paparazzi risk scales with fame.
    if (romantic && npc.publicStatus === 'secret' && (player.fans || 0) > 10000 && rng() < 0.16) {
      const spot = this.paparazziSpot(player, npc, opts.socialFollowers || 0, rng);
      fansDelta += spot.fansDelta; fameDelta += spot.fameDelta;
      npc = { ...npc, publicStatus: 'public', shipName: npc.shipName || this.shipNameFor(player, npc),
        trustLevel: clamp((npc.trustLevel || 0) - (spot.scandal ? 8 : 2)),
        history: [...(npc.history || []), hist(player, 'PAPARAZZI', 'Spotted by paparazzi', spot.scandal ? 'Secret romance exposed as a scandal.' : 'Secret romance photographed — fans are thrilled.', `${spot.fansDelta} fans`)] };
      events.push({ kind: 'PAPARAZZI', title: '📸 Paparazzi spotted you', description: spot.scandal
        ? `Your secret with ${npc.name} leaked as a scandal (${spot.fansDelta.toLocaleString()} fans). You are public now.`
        : `Photos of you and ${npc.name} went viral (+${spot.fansDelta.toLocaleString()} fans). Ship "${npc.shipName}" is sailing — you are public now.`,
        moneyDelta: 0, fansDelta: spot.fansDelta, fameDelta: spot.fameDelta });
    }

    // Public shipping buzz (small, weekly, real audience).
    if (romantic && npc.publicStatus === 'public') {
      const buzz = this.shippingBuzz(player, npc, opts.socialFollowers || 0, 0.35);
      if (buzz.fansDelta > 0) {
        fansDelta += buzz.fansDelta; fameDelta += buzz.fameDelta;
        npc = { ...npc, shipName: buzz.shipName };
      }
    }

    // Partner career lives weekly: level/income drift, occasional headline.
    if (romantic || npc.stage === 'Close Friend') {
      const careerDelta = rng() < 0.3 ? (rng() < 0.7 ? 1 : -1) : 0;
      if (careerDelta !== 0) {
        const careerLevel = clamp((npc.careerLevel ?? 40) + careerDelta);
        const weeklyIncome = Math.max(200, Math.round((400 + careerLevel * careerLevel * 1.6) / 10) * 10);
        const headline = careerDelta > 0
          ? `${npc.name} booked a bigger ${npc.occupation.toLowerCase()} gig — career rising.`
          : `${npc.name} had a quiet week as a ${npc.occupation.toLowerCase()} — work slowed.`;
        npc = { ...npc, careerLevel, weeklyIncome, careerHeadline: headline };
        if (rng() < 0.5) events.push({ kind: 'PARTNER_CAREER', title: `${npc.name}'s career`, description: headline, moneyDelta: 0, fansDelta: 0, fameDelta: 0 });
      }
      // Jealousy breathes with fame + neglect; tended partners calm down.
      const jealousyDrift = weeksSince >= 3 ? 3 : weeksSince <= 1 ? -2 : 0;
      if (jealousyDrift !== 0) npc = { ...npc, jealousy: clamp((npc.jealousy || 0) + jealousyDrift) };
      // Power-couple brand: both famous + public = endorsement-grade buzz.
      if (npc.publicStatus === 'public' && (player.fameXp || 0) > 1500 && (npc.fameXp || 0) > 800 && rng() < 0.25) {
        const audience = Math.max(player.fans || 0, opts.socialFollowers || 0);
        const pcFans = Math.round(audience * 0.002);
        if (pcFans > 0) {
          fansDelta += pcFans; fameDelta += scaleFameXp(Math.round(pcFans / 5000));
          events.push({ kind: 'POWER_COUPLE', title: 'Power couple', description: `Brands want you and ${npc.name} together — "${npc.shipName || this.shipNameFor(player, npc)}" is a marketable pair (+${pcFans.toLocaleString()} fans).`, moneyDelta: 0, fansDelta: pcFans, fameDelta: scaleFameXp(Math.round(pcFans / 5000)) });
        }
      }
    }

    // Slow natural drift toward compatibility when tended.
    if (weeksSince <= 1 && romantic) {
      npc = { ...npc, relationshipLevel: clamp((npc.relationshipLevel || 0) + 1) };
    }
    return { npc, events, moneyDelta, fansDelta, fameDelta, energyDelta };
  }
}
