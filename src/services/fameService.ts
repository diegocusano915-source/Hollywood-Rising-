/**
 * HOLLYWOOD RISING - Fame & Reputation Engine (Phase 6)
 * Calculates actor Fame Levels, XP progress bars, and career reputation.
 */

/**
 * GLOBAL SLOW-BURN: every fame XP source (releases, achievements, awards,
 * interviews, courses, signings, director/drama/chain/rivalry beats, ...)
 * pays this fraction of its raw value. Fame is hard: ~1,000 XP is roughly
 * two game years of good play (weekly director choice + challenges pay
 * ~12 XP/week at most for a nobody; releases/awards are the big jumps).
 *
 * CONVENTION: engines return PAID fame in their `fameXpDelta` fields —
 * they run raw values through scaleFameXp() at generation time, so any
 * headline/inbox/UI text quoting the delta quotes what is actually paid.
 * Callers must NOT scale a fameXpDelta again. The exceptions that are
 * already paid amounts (never re-scale): releaseFameXpPaid() below and
 * weekly-challenge rewards (stage-capped paid table).
 */
export const FAME_XP_MULTIPLIER = 0.2;

/**
 * Convert a RAW fame value to the PAID amount under the slow-burn rule.
 * Rounding: nearest integer, minimum magnitude 1 for any non-zero raw
 * value (a real beat always moves fame by at least 1). Negative deltas
 * (fame losses) scale by the same fraction: a raw -50 setback costs -10
 * paid — meaningful against ~10 XP/week of gains, never career-wiping.
 */
export function scaleFameXp(raw: number): number {
  if (!raw || !Number.isFinite(raw)) return 0;
  const scaled = Math.round(Math.abs(raw) * FAME_XP_MULTIPLIER);
  return Math.sign(raw) * Math.max(1, scaled);
}

// ---------------------------------------------------------------------------
// RELEASE FAME — paid amounts, by performance. Final gross is not known at
// release (the run earns week by week), so performance is judged on what IS
// real at debut: opening weekend vs production budget, opening scale, and
// critic/audience ratings. Lead base tiers:
//   flop 5 · indie/small 15-25 · solid hit 50-80 · blockbuster 120-180
// Role share: Lead 100%, Principal 60%, Support 35% (smaller parts less).
// Sequels/seasons divide by installment number (Part 2 pays half, ...).
// ---------------------------------------------------------------------------
export interface ReleaseFameInput {
  roleType?: string;
  budget?: number;
  /** Opening-weekend gross (preferred performance basis at release). */
  openingGross?: number;
  /** Fallback gross if no opening figure exists. */
  gross?: number;
  criticRating?: number;
  audienceRating?: number;
  /** 1 = original, 2 = Part 2 / Season 2, ... (diminishing returns). */
  installmentNo?: number;
}

const ROLE_FAME_SHARE: Record<string, number> = {
  Lead: 1,
  Principal: 0.6,
  Support: 0.35,
  Supporting: 0.35,
  Recurring: 0.25,
  'Guest Star': 0.2,
  Cameo: 0.12,
  Background: 0.05,
};

export function releaseRoleShare(roleType?: string): number {
  return ROLE_FAME_SHARE[roleType || ''] ?? 0.35;
}

/** Lead-equivalent base fame for a release performance (before role share). */
function releaseBaseFame(input: ReleaseFameInput): number {
  const budget = Math.max(0, input.budget || 0);
  const opening = Math.max(0, input.openingGross ?? input.gross ?? 0);
  const ratings = [input.criticRating, input.audienceRating]
    .filter((r): r is number => typeof r === 'number' && Number.isFinite(r));
  const avgRating = ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 60;
  if (opening <= 0) return 5; // no audience reached yet — flop floor
  const ratio = budget > 0 ? opening / budget : 0;
  const openingM = opening / 1_000_000;

  // Flop: the opening never found an audience relative to the spend.
  // Platform/indie budgets open on a handful of screens, so their ratio
  // floor is far lower — a well-reviewed platform debut is not a flop.
  const isFlop = budget > 0 && budget <= 8_000_000
    ? ratio < 0.025 || (avgRating < 40 && ratio < 0.06)
    : ratio < 0.10 || (avgRating < 42 && ratio < 0.20 && opening < 50_000_000);
  if (isFlop) return 5;

  // Blockbuster: tentpole-scale opening that also earns against its budget.
  if (opening >= 100_000_000 && ratio >= 0.4) {
    return Math.min(180, 120
      + Math.min(30, (openingM - 100) * 0.3)
      + Math.min(20, Math.max(0, ratio - 0.4) * 40)
      + Math.max(0, avgRating - 70) * 0.5);
  }
  // Solid hit: wide opening, healthy return on budget.
  if (opening >= 20_000_000 && ratio >= 0.35) {
    const base = 50
      + Math.min(15, (openingM - 20) * 0.25)
      + Math.min(12, Math.max(0, ratio - 0.35) * 20)
      + Math.max(0, avgRating - 65) * 0.3
      - (avgRating < 50 ? 8 : 0);
    return Math.max(50, Math.min(80, base));
  }
  // Indie / small release: modest spend, real audience for its size.
  if (budget <= 15_000_000 || opening < 5_000_000) {
    return Math.max(15, Math.min(25,
      15 + ratio * 6 + Math.max(0, avgRating - 60) * 0.15 + Math.min(3, openingM)));
  }
  // Mid-tier: between indie and solid hit (e.g. $30M film opening at $10M).
  return Math.max(26, Math.min(49,
    26 + openingM * 0.6 + ratio * 18 + Math.max(0, avgRating - 60) * 0.2));
}

/**
 * PAID fame XP for a theatrical release — do NOT slow-burn scale this.
 * e.g. Lead: flop 5, indie ~15-25, solid hit 50-80, blockbuster 120-180.
 */
export function releaseFameXpPaid(input: ReleaseFameInput): number {
  const installment = Math.max(1, Math.floor(input.installmentNo || 1));
  const paid = releaseBaseFame(input) * releaseRoleShare(input.roleType) / installment;
  return Math.max(1, Math.round(paid));
}

/**
 * Honest booking-time range for a role: flop floor to blockbuster ceiling,
 * from the same tiers releaseFameXpPaid pays. Performance is unknowable
 * at booking, so the UI shows the range, never a single promised number.
 */
export function releaseFameRange(roleType?: string, installmentNo = 1): { min: number; max: number } {
  return {
    min: releaseFameXpPaid({ roleType, budget: 100_000_000, openingGross: 5_000_000, criticRating: 35, audienceRating: 35, installmentNo }),
    max: releaseFameXpPaid({ roleType, budget: 150_000_000, openingGross: 250_000_000, criticRating: 95, audienceRating: 95, installmentNo }),
  };
}

export interface FameLevelInfo {
  level: number;
  title: string;
  currentXp: number;
  minXp: number;
  maxXp: number;
  progressPct: number;
  xpToNextLevel: number;
  badgeColor: string;
}

export interface LevelReward {
  cash: number;
  energy: number;
  unlocks: string[];
}

export interface FameLevelInfo {
  level: number;
  title: string;
  currentXp: number;
  minXp: number;
  maxXp: number;
  progressPct: number;
  xpToNextLevel: number;
  badgeColor: string;
  reward?: LevelReward;
}

export class FameService {
  /**
   * Calculates detailed level information from total Fame XP.
   */
  public static getFameLevelDetails(fameXp: number): FameLevelInfo {
    const xp = Math.max(0, fameXp || 0);

    if (xp < 250) {
      return {
        level: 1,
        title: 'Unknown',
        currentXp: xp,
        minXp: 0,
        maxXp: 250,
        progressPct: Math.min(100, Math.round((xp / 250) * 100)),
        xpToNextLevel: 250 - xp,
        badgeColor: 'border-gray-500/40 bg-gray-500/20 text-gray-300',
        reward: { cash: 1000, energy: 30, unlocks: ['Basic Auditions', 'Indie Feature Roles', 'Local PR'] },
      };
    } else if (xp < 750) {
      return {
        level: 2,
        title: 'Emerging Talent',
        currentXp: xp,
        minXp: 250,
        maxXp: 750,
        progressPct: Math.min(100, Math.round(((xp - 250) / 500) * 100)),
        xpToNextLevel: 750 - xp,
        badgeColor: 'border-sky-500/40 bg-sky-500/20 text-sky-300',
        reward: { cash: 5000, energy: 50, unlocks: ['TV Guest Stars', 'Talent Agent Representation', 'Principal Film Roles'] },
      };
    } else if (xp < 2000) {
      return {
        level: 3,
        title: 'Recognized Actor',
        currentXp: xp,
        minXp: 750,
        maxXp: 2000,
        progressPct: Math.min(100, Math.round(((xp - 750) / 1250) * 100)),
        xpToNextLevel: 2000 - xp,
        badgeColor: 'border-purple-500/40 bg-purple-500/20 text-purple-300',
        reward: { cash: 15000, energy: 50, unlocks: ['Studio Lead Roles', 'SAG-AFTRA Membership Eligibility', 'Red Carpet World Premieres'] },
      };
    } else if (xp < 5000) {
      return {
        level: 4,
        title: 'Hollywood Star',
        currentXp: xp,
        minXp: 2000,
        maxXp: 5000,
        progressPct: Math.min(100, Math.round(((xp - 2000) / 3000) * 100)),
        xpToNextLevel: 5000 - xp,
        badgeColor: 'border-amber-500/40 bg-amber-500/20 text-amber-300',
        reward: { cash: 50000, energy: 50, unlocks: ['A-List $100M Blockbusters', 'Executive Producer Credits', 'PR Agency Retainers'] },
      };
    } else if (xp < 12000) {
      return {
        level: 5,
        title: 'International Superstar',
        currentXp: xp,
        minXp: 5000,
        maxXp: 12000,
        progressPct: Math.min(100, Math.round(((xp - 5000) / 7000) * 100)),
        xpToNextLevel: 12000 - xp,
        badgeColor: 'border-rose-500/40 bg-rose-500/20 text-rose-300',
        reward: { cash: 200000, energy: 50, unlocks: ['Global Brand Sponsorships', 'Custom Production Studio Banner', 'Franchise Sequel Deals'] },
      };
    } else {
      const legendLevel = 6 + Math.floor((xp - 12000) / 10000);
      const minXp = 12000 + (legendLevel - 6) * 10000;
      const maxXp = minXp + 10000;
      const progressPct = Math.min(100, Math.round(((xp - minXp) / 10000) * 100));
      const xpToNextLevel = maxXp - xp;

      return {
        level: legendLevel,
        title: legendLevel === 6 ? 'Living Legend' : `Living Legend Tier ${legendLevel - 5}`,
        currentXp: xp,
        minXp,
        maxXp,
        progressPct,
        xpToNextLevel,
        badgeColor: 'border-amber-400 bg-amber-400/20 text-amber-300 shadow-lg shadow-amber-500/20',
        reward: { cash: 500000 * (legendLevel - 5), energy: 50, unlocks: ['Studio Mogul Privileges', 'Lifetime Achievement Trophy', 'Hall of Fame Honors'] },
      };
    }
  }

  /**
   * Returns exact XP values for specific career milestones.
   */
  public static getMilestoneXp(action: 'MOVIE_RELEASE' | 'GUEST_STAR' | 'LEAD_ROLE' | 'OSCAR_NOM' | 'OSCAR_WIN' | 'MAGAZINE' | 'INTERVIEW' | 'MAJOR_AWARD'): number {
    switch (action) {
      case 'MOVIE_RELEASE':
        return 250;
      case 'GUEST_STAR':
        return 80;
      case 'LEAD_ROLE':
        return 300;
      case 'OSCAR_NOM':
        return 500;
      case 'OSCAR_WIN':
        return 1000;
      case 'MAGAZINE':
        return 60;
      case 'INTERVIEW':
        return 40;
      case 'MAJOR_AWARD':
        return 250;
      default:
        return 50;
    }
  }
}
