/**
 * Roadmap 3 #3 — Legacy engine (pure, testable).
 * Real retainer contracts, 60+ permanent achievements, honest career
 * stats, earned photo scenes and career-history helpers.
 * No fake defaults: nothing here invents money, fans, scores or hires.
 */
import type { Player, ReleasedMovie, BookedProject, TimelineEvent, TrophyItem, AwardRecord } from '../types/game';

export type RetainerCategory = 'LAWYER' | 'PUBLICIST' | 'ADVISOR' | 'SECURITY' | 'MARKETING';

export interface RetainerContract {
  category: RetainerCategory;
  providerName: string;
  tier: 1 | 2 | 3;
  tierLabel: string;
  weeklyCost: number;
  weeksRemaining: number;
  totalWeeks: number;
  signedWeek: number;
  signedYear: number;
  rating: number;
  totalPaid: number;
  paused: boolean;
  lastReport: string;
  renewals: number;
}

export interface RetainerOffer {
  category: RetainerCategory;
  title: string;
  providerName: string;
  tier: 1 | 2 | 3;
  tierLabel: string;
  weeklyCost: number;
  contractWeeks: number;
  rating: number;
  perks: string[];
  /** RepresentationService tier name synced for LAWYER / PUBLICIST. */
  repTier?: string;
}

/** Fictional lookalike firms only — no real brands (copyright). */
export const RETAINER_OFFERS: RetainerOffer[] = [
  { category: 'LAWYER', title: 'Defamation & Contract Law', providerName: 'Marlowe & Vance Entertainment Law', tier: 1, tierLabel: 'Solo Attorney', weeklyCost: 900, contractWeeks: 12, rating: 72, repTier: 'Solo Attorney', perks: ['Lawsuit settlements negotiated down', 'Contract breach protection'] },
  { category: 'LAWYER', title: 'Defamation & Contract Law', providerName: 'Sterling Crown Legal Group', tier: 2, tierLabel: 'Boutique Firm', weeklyCost: 2500, contractWeeks: 12, rating: 86, repTier: 'Boutique Firm', perks: ['Stronger lawsuit defence', 'IP & trademark registration', 'Studio exploitation penalties cut'] },
  { category: 'LAWYER', title: 'Defamation & Contract Law', providerName: 'Ashford Blackstone LLP', tier: 3, tierLabel: 'Powerhouse Firm', weeklyCost: 6000, contractWeeks: 12, rating: 96, repTier: 'Powerhouse Firm', perks: ['Maximum lawsuit defence', 'Injunctions & crisis litigation', 'Deal terms audited weekly'] },
  { category: 'PUBLICIST', title: 'Public Relations & Crisis PR', providerName: 'Velvet Rope PR', tier: 1, tierLabel: 'Boutique Agency', weeklyCost: 800, contractWeeks: 12, rating: 70, repTier: 'Boutique Agency', perks: ['Scandals fade faster', 'Trade interview pitching'] },
  { category: 'PUBLICIST', title: 'Public Relations & Crisis PR', providerName: 'Marquee House Publicity', tier: 2, tierLabel: 'Major Agency', weeklyCost: 2200, contractWeeks: 12, rating: 87, repTier: 'Major Agency', perks: ['Scandal fan-bleed cut', 'Magazine cover pitching', 'Trust repair campaigns'] },
  { category: 'PUBLICIST', title: 'Public Relations & Crisis PR', providerName: 'Crownline Crisis Partners', tier: 3, tierLabel: 'Elite Crisis Firm', weeklyCost: 5500, contractWeeks: 12, rating: 95, repTier: 'Elite Crisis Firm', perks: ['Critical scandals contained', 'Narrative control weekly', 'Fan loyalty protected'] },
  { category: 'ADVISOR', title: 'Financial Wealth Advisor', providerName: 'Harborline Private Wealth', tier: 1, tierLabel: 'Associate Advisor', weeklyCost: 600, contractWeeks: 12, rating: 71, perks: ['Weekly yield on cash (0.10%/wk, capped)', 'Spending review report'] },
  { category: 'ADVISOR', title: 'Financial Wealth Advisor', providerName: 'Northgate Capital Partners', tier: 2, tierLabel: 'Senior Advisor', weeklyCost: 1500, contractWeeks: 12, rating: 85, perks: ['Weekly yield on cash (0.20%/wk, capped)', 'Residual & royalty structuring'] },
  { category: 'ADVISOR', title: 'Financial Wealth Advisor', providerName: 'Vanderlyn Family Office', tier: 3, tierLabel: 'Family Office', weeklyCost: 4000, contractWeeks: 12, rating: 94, perks: ['Weekly yield on cash (0.35%/wk, capped)', 'Estate & holding coordination'] },
  { category: 'SECURITY', title: 'VIP Bodyguards & Estate Protection', providerName: 'Sentinel Close Protection', tier: 1, tierLabel: 'Single Detail', weeklyCost: 900, contractWeeks: 12, rating: 73, perks: ['Fan retention shield (+0.2% fans/wk)', 'Premiere escort'] },
  { category: 'SECURITY', title: 'VIP Bodyguards & Estate Protection', providerName: 'Aegis Executive Security', tier: 2, tierLabel: 'Full Detail', weeklyCost: 2200, contractWeeks: 12, rating: 88, perks: ['Fan retention shield (+0.4% fans/wk)', 'Paparazzi perimeter'] },
  { category: 'SECURITY', title: 'VIP Bodyguards & Estate Protection', providerName: 'Praetorian Global Protection', tier: 3, tierLabel: 'Elite Detail', weeklyCost: 5000, contractWeeks: 12, rating: 96, perks: ['Fan retention shield (+0.7% fans/wk)', 'Estate & travel protection'] },
  { category: 'MARKETING', title: 'Movie Marketing & Social Growth', providerName: 'Buzzline Digital', tier: 1, tierLabel: 'Growth Studio', weeklyCost: 1000, contractWeeks: 12, rating: 72, perks: ['Fan growth (+0.3% fans/wk, capped)', 'Trailer clip seeding'] },
  { category: 'MARKETING', title: 'Movie Marketing & Social Growth', providerName: 'Neon Reel Marketing', tier: 2, tierLabel: 'Campaign Agency', weeklyCost: 3000, contractWeeks: 12, rating: 88, perks: ['Fan growth (+0.6% fans/wk, capped)', 'Opening-weekend hype'] },
  { category: 'MARKETING', title: 'Movie Marketing & Social Growth', providerName: 'Blockbuster Bureau', tier: 3, tierLabel: 'Tentpole Agency', weeklyCost: 7500, contractWeeks: 12, rating: 95, perks: ['Fan growth (+1.0% fans/wk, capped)', 'Global premiere campaign'] },
];

export interface PhotoRecord {
  id: string;
  sceneId: string;
  sceneTitle: string;
  filter: string;
  caption: string;
  week: number;
  year: number;
  thumbDataUrl?: string;
  postedTo?: string[];
}

export interface WeekSnapshot {
  week: number; year: number; money: number; fans: number; fameXp: number; netWorth: number; movies: number;
}

export interface AchievementUnlock { week: number; year: number; rewardCash: number; rewardFame: number }

export interface LegacySaveState {
  retainers: Partial<Record<RetainerCategory, RetainerContract>>;
  achievements: Record<string, AchievementUnlock>;
  peak: Record<string, number>;
  photos: PhotoRecord[];
  snapshots: WeekSnapshot[];
  completionPeakPct: number;
}

export const emptyLegacy = (): LegacySaveState => ({
  retainers: {}, achievements: {}, peak: {}, photos: [], snapshots: [], completionPeakPct: 0,
});

export const normalizeLegacy = (raw: any): LegacySaveState => ({
  retainers: raw?.retainers && typeof raw.retainers === 'object' ? raw.retainers : {},
  achievements: raw?.achievements && typeof raw.achievements === 'object' ? raw.achievements : {},
  peak: raw?.peak && typeof raw.peak === 'object' ? raw.peak : {},
  photos: Array.isArray(raw?.photos) ? raw.photos.slice(0, 24) : [],
  snapshots: Array.isArray(raw?.snapshots) ? raw.snapshots.slice(-260) : [],
  completionPeakPct: typeof raw?.completionPeakPct === 'number' ? raw.completionPeakPct : 0,
});

export const cancellationPenalty = (c: RetainerContract) => c.weeklyCost * 2;

export const hireRetainer = (
  state: LegacySaveState, offer: RetainerOffer, week: number, year: number,
): { state: LegacySaveState; contract: RetainerContract } => {
  const contract: RetainerContract = {
    category: offer.category, providerName: offer.providerName, tier: offer.tier,
    tierLabel: offer.tierLabel, weeklyCost: offer.weeklyCost,
    weeksRemaining: offer.contractWeeks, totalWeeks: offer.contractWeeks,
    signedWeek: week, signedYear: year, rating: offer.rating,
    totalPaid: 0, paused: false, lastReport: 'Contract signed. First report lands after End Week.', renewals: 0,
  };
  return { state: { ...state, retainers: { ...state.retainers, [offer.category]: contract } }, contract };
};

export interface RetainerWeekResult {
  state: LegacySaveState;
  /** Weekly fees for ADVISOR/SECURITY/MARKETING only (lawyer/PR fees are
   *  already charged by RepresentationService — never double-charge). */
  extraWeeklyCost: number;
  moneyDelta: number;
  fansDelta: number;
  headlines: string[];
  expired: RetainerCategory[];
  pausedNow: RetainerCategory[];
}

/**
 * One End Week tick: contracts count down, advisor yield / security
 * retention / marketing growth pay out for real, unaffordable contracts
 * pause with a warning instead of silently draining or trapping money.
 * `availableMoney` is the player's cash before this tick's fees.
 */
export const processRetainerWeek = (
  input: LegacySaveState, player: Pick<Player, 'money' | 'fans'>, week: number, year: number,
): RetainerWeekResult => {
  const state = normalizeLegacy(JSON.parse(JSON.stringify(input || emptyLegacy())));
  let extraWeeklyCost = 0; let moneyDelta = 0; let fansDelta = 0;
  const headlines: string[] = []; const expired: RetainerCategory[] = []; const pausedNow: RetainerCategory[] = [];
  let cash = Math.max(0, player.money || 0);

  for (const cat of Object.keys(state.retainers) as RetainerCategory[]) {
    const c = state.retainers[cat]; if (!c) continue;
    const chargedByRepService = cat === 'LAWYER' || cat === 'PUBLICIST';
    if (!chargedByRepService) {
      if (cash >= c.weeklyCost) {
        cash -= c.weeklyCost; extraWeeklyCost += c.weeklyCost; c.totalPaid += c.weeklyCost; c.paused = false;
      } else {
        c.paused = true; pausedNow.push(cat);
        c.lastReport = `Paused — $${c.weeklyCost.toLocaleString()}/wk retainer unaffordable this week. No fee taken, no perks paid.`;
        headlines.push(`⚠️ ${c.providerName} paused: retainer unaffordable this week (no fee taken).`);
        continue;
      }
    } else {
      c.totalPaid += c.weeklyCost; c.paused = false;
    }
    // Real perks
    if (cat === 'ADVISOR') {
      const rate = [0, 0.001, 0.002, 0.0035][c.tier];
      const cap = [0, 2500, 7500, 20000][c.tier];
      const y = Math.min(cap, Math.floor(cash * rate));
      moneyDelta += y; cash += y;
      c.lastReport = y > 0
        ? `Portfolio yield credited +$${y.toLocaleString()} this week. Cash position reviewed.`
        : 'No yield this week — cash balance too low to earn. Build reserves.';
    } else if (cat === 'SECURITY') {
      const rate = [0, 0.002, 0.004, 0.007][c.tier];
      const kept = Math.floor((player.fans || 0) * rate);
      fansDelta += kept;
      c.lastReport = kept > 0
        ? `Perimeter held. Fan retention shield kept +${kept.toLocaleString()} fans close this week.`
        : 'Detail on post. No incidents; fan base still too small to measure retention.';
    } else if (cat === 'MARKETING') {
      const rate = [0, 0.003, 0.006, 0.01][c.tier];
      const cap = [0, 5000, 25000, 100000][c.tier];
      const gained = Math.min(cap, Math.floor((player.fans || 0) * rate));
      fansDelta += gained;
      c.lastReport = gained > 0
        ? `Campaign live: +${gained.toLocaleString()} fans this week from clips & seeding.`
        : 'Campaign warming up — release a film or grow fans for measurable lift.';
    } else if (cat === 'LAWYER') {
      c.lastReport = 'Contracts audited; lawsuit defence on standby. Settlements negotiate down while retained.';
    } else if (cat === 'PUBLICIST') {
      c.lastReport = 'Press cycle managed; scandal fade and trust repair active while retained.';
    }
    c.weeksRemaining -= 1;
    if (c.weeksRemaining <= 2 && c.weeksRemaining > 0) {
      headlines.push(`📋 ${c.providerName} contract ends in ${c.weeksRemaining} week(s) — renew in Retainer Hub.`);
    }
    if (c.weeksRemaining <= 0) {
      expired.push(cat);
      headlines.push(`📋 Contract complete: ${c.providerName} (${cat.toLowerCase()}) has ended. No penalty.`);
      delete state.retainers[cat];
    }
  }
  return { state, extraWeeklyCost, moneyDelta, fansDelta, headlines, expired, pausedNow };
};

// ---------------------------------------------------------------- stats
export interface CareerStats {
  released: number; avgCritic: number | null; avgAudience: number | null;
  biggestHit: ReleasedMovie | null; lowestGross: ReleasedMovie | null;
  highestSalary: number; lifetimeSalary: number; lifetimeRoyalties: number;
  totalGross: number; awardsWon: number; nominations: number;
  genreBreakdown: { genre: string; count: number; gross: number }[];
}

export const computeCareerStats = (
  released: ReleasedMovie[] = [], booked: BookedProject[] = [],
  trophies: TrophyItem[] = [], awardHistory: AwardRecord[] = [], playerAwardsWon = 0,
): CareerStats => {
  const gross = (m: ReleasedMovie) => m.worldwideGross || 0;
  const sorted = [...released].sort((a, b) => gross(b) - gross(a));
  const salaries = [
    ...booked.map((b) => b.salary || 0),
    ...released.map((m) => m.playerEarnings || 0),
  ].filter((s) => s > 0);
  const nomsFromHistory = awardHistory.reduce(
    (sum, r: any) => sum + (r.playerNominated ? 1 : 0) + (Array.isArray(r.nominees) ? r.nominees.filter((n: any) => n.isPlayer).length : 0), 0);
  const nomsFromMovies = released.reduce((s, m) => s + (m.awardsNominated || 0), 0);
  const genres = new Map<string, { genre: string; count: number; gross: number }>();
  for (const m of released) {
    const g = m.genre || 'Unlisted';
    const cur = genres.get(g) || { genre: g, count: 0, gross: 0 };
    cur.count += 1; cur.gross += gross(m); genres.set(g, cur);
  }
  return {
    released: released.length,
    avgCritic: released.length ? Math.round(released.reduce((s, m) => s + (m.criticRating || 0), 0) / released.length) : null,
    avgAudience: released.length ? Math.round(released.reduce((s, m) => s + (m.audienceRating || 0), 0) / released.length) : null,
    biggestHit: sorted[0] || null,
    lowestGross: sorted.length ? sorted[sorted.length - 1] : null,
    highestSalary: salaries.length ? Math.max(...salaries) : 0,
    lifetimeSalary: salaries.reduce((a, b) => a + b, 0),
    lifetimeRoyalties: released.reduce((s, m) => s + (m.lifetimeRoyalties || 0), 0),
    totalGross: released.reduce((s, m) => s + gross(m), 0),
    awardsWon: Math.max(playerAwardsWon || 0, trophies.length),
    nominations: Math.max(nomsFromHistory, nomsFromMovies, trophies.length),
    genreBreakdown: [...genres.values()].sort((a, b) => b.gross - a.gross),
  };
};

// ---------------------------------------------------------- achievements
export interface AchievementDef {
  id: string; category: string; title: string; description: string;
  metric: string; target: number; rewardCash: number; rewardFame: number;
  hidden?: boolean; hint?: string;
}
const A = (id: string, category: string, title: string, metric: string, target: number, rewardCash: number, rewardFame: number, extra?: Partial<AchievementDef>): AchievementDef => ({
  id, category, title, metric, target, rewardCash, rewardFame,
  description: `Reach ${target.toLocaleString()} ${metric}.`, ...extra,
});

export const ACHIEVEMENTS: AchievementDef[] = [
  // Career (12)
  A('first_release', 'Career', 'First Release', 'movies released', 1, 1000, 5),
  A('five_films', 'Career', 'Working Actor', 'movies released', 5, 5000, 10),
  A('ten_films', 'Career', 'Seasoned Pro', 'movies released', 10, 15000, 20),
  A('twenty_films', 'Career', 'Filmography Deep', 'movies released', 20, 50000, 40),
  A('fifty_films', 'Career', 'Living Legend', 'movies released', 50, 250000, 100),
  A('first_lead', 'Career', 'First Lead Role', 'lead roles', 1, 2000, 8),
  A('union', 'Career', 'Guild Member', 'guild membership', 1, 5000, 15),
  A('fame_100', 'Career', 'Known Name', 'fame XP', 100, 3000, 5),
  A('fame_500', 'Career', 'Star Power', 'fame XP', 500, 20000, 15),
  A('fame_1000', 'Career', 'A-List', 'fame XP', 1000, 100000, 30),
  A('fame_2500', 'Career', 'Icon', 'fame XP', 2500, 500000, 60),
  A('critic_darling', 'Career', 'Critics Darling', 'average critic score', 85, 25000, 25),
  // Fans & Social (10)
  A('fans_1k', 'Fans & Social', 'First Thousand', 'fans', 1000, 1000, 5),
  A('fans_10k', 'Fans & Social', 'Buzz Building', 'fans', 10000, 5000, 10),
  A('fans_100k', 'Fans & Social', 'Fan Favourite', 'fans', 100000, 25000, 20),
  A('fans_1m', 'Fans & Social', 'Million Strong', 'fans', 1000000, 150000, 40),
  A('fans_10m', 'Fans & Social', 'Global Phenomenon', 'fans', 10000000, 1000000, 80),
  A('social_10k', 'Fans & Social', 'Verified Energy', 'social followers', 10000, 3000, 8),
  A('social_100k', 'Fans & Social', 'Timeline Royalty', 'social followers', 100000, 15000, 18),
  A('social_1m', 'Fans & Social', 'Internet Famous', 'social followers', 1000000, 100000, 35),
  A('social_10m', 'Fans & Social', 'Platform Titan', 'social followers', 10000000, 750000, 70),
  A('photos_10', 'Fans & Social', 'Press Darling', 'press photos saved', 10, 5000, 10),
  // Awards (8)
  A('nom_1', 'Awards', 'First Nomination', 'award nominations', 1, 3000, 10),
  A('nom_5', 'Awards', 'Perennial Nominee', 'award nominations', 5, 15000, 20),
  A('win_1', 'Awards', 'Award Winner', 'awards won', 1, 10000, 20),
  A('win_3', 'Awards', 'Trophy Shelf', 'awards won', 3, 30000, 30),
  A('win_5', 'Awards', 'Decorated', 'awards won', 5, 75000, 45),
  A('win_10', 'Awards', 'Sweep Season', 'awards won', 10, 250000, 70),
  A('win_25', 'Awards', 'GOAT Conversation', 'awards won', 25, 1000000, 120),
  A('hidden_sweep', 'Awards', 'Secret Sweep', 'awards won in history', 3, 50000, 40, { hidden: true, hint: 'Win big in a single season…' }),
  // Money & Empire (12)
  A('money_10k', 'Money & Empire', 'Five Figures', 'cash held', 10000, 1000, 3),
  A('money_100k', 'Money & Empire', 'Six Figures', 'cash held', 100000, 5000, 8),
  A('money_1m', 'Money & Empire', 'Millionaire', 'cash held', 1000000, 50000, 25),
  A('money_10m', 'Money & Empire', 'Multi-Millionaire', 'cash held', 10000000, 250000, 50),
  A('money_100m', 'Money & Empire', 'Centimillionaire', 'cash held', 100000000, 2000000, 100),
  A('networth_1m', 'Money & Empire', 'Net Worth Million', 'net worth', 1000000, 40000, 20),
  A('networth_50m', 'Money & Empire', 'Empire Builder', 'net worth', 50000000, 500000, 60),
  A('salary_100k', 'Money & Empire', 'Big Payday', 'highest salary', 100000, 10000, 12),
  A('salary_1m', 'Money & Empire', 'Seven-Figure Quote', 'highest salary', 1000000, 100000, 35),
  A('gross_100m', 'Money & Empire', 'Blockbuster', 'lifetime box office', 100000000, 50000, 30),
  A('gross_1b', 'Money & Empire', 'Billion Dollar Club', 'lifetime box office', 1000000000, 500000, 70),
  A('studio_owner', 'Money & Empire', 'Studio Head', 'studios owned', 1, 100000, 40),
  // Team & Business (8)
  A('agent_signed', 'Team & Business', 'Represented', 'agent signed', 1, 2000, 5),
  A('manager_signed', 'Team & Business', 'Managed', 'manager signed', 1, 2000, 5),
  A('team_3', 'Team & Business', 'Building A Team', 'retainers active', 3, 8000, 10),
  A('team_5', 'Team & Business', 'Full Retinue', 'retainers active', 5, 25000, 20),
  A('team_7', 'Team & Business', 'Entourage Complete', 'team members active', 7, 75000, 35),
  A('properties_1', 'Team & Business', 'First Property', 'properties owned', 1, 5000, 8),
  A('properties_5', 'Team & Business', 'Property Portfolio', 'properties owned', 5, 40000, 25),
  A('properties_10', 'Team & Business', 'Landlord Era', 'properties owned', 10, 150000, 45),
  // Life & Love (8)
  A('rel_50', 'Life & Love', 'Close Bond', 'best relationship level', 50, 3000, 8),
  A('rel_80', 'Life & Love', 'Power Couple Energy', 'best relationship level', 80, 10000, 15),
  A('partner', 'Life & Love', 'Off The Market', 'active partner', 1, 5000, 10),
  A('married', 'Life & Love', 'Married', 'marriage', 1, 20000, 20),
  A('hidden_wedding', 'Life & Love', 'Secret Wedding', 'marriage', 1, 30000, 25, { hidden: true, hint: 'Say yes somewhere unforgettable…' }),
  A('child_1', 'Life & Love', 'Parent', 'children', 1, 10000, 15),
  A('child_3', 'Life & Love', 'Full House', 'children', 3, 30000, 25),
  A('age_30', 'Life & Love', 'Thirty & Thriving', 'age', 30, 10000, 10),
  // Longevity (8)
  A('weeks_26', 'Longevity', 'Half A Year In', 'weeks played', 26, 2000, 5),
  A('weeks_52', 'Longevity', 'One Year In Hollywood', 'weeks played', 52, 5000, 10),
  A('weeks_104', 'Longevity', 'Two Year Veteran', 'weeks played', 104, 15000, 18),
  A('weeks_260', 'Longevity', 'Five Year Run', 'weeks played', 260, 75000, 40),
  A('weeks_520', 'Longevity', 'Decade Of Stardom', 'weeks played', 520, 300000, 80),
  A('history_25', 'Longevity', 'Story So Far', 'history events', 25, 5000, 8),
  A('history_100', 'Longevity', 'Memoir Material', 'history events', 100, 25000, 20),
  A('completion_50', 'Longevity', 'Halfway To 100%', 'completion percent', 50, 50000, 30),
];

export interface AchievementMetrics { [metric: string]: number }

export const buildMetrics = (args: {
  player: Player; released: ReleasedMovie[]; booked: BookedProject[];
  trophies: TrophyItem[]; awardHistory: AwardRecord[];
  socialFollowers: number; relationships: { relationshipLevel: number; stage?: string }[];
  legacy: LegacySaveState; historyCount: number;
}): AchievementMetrics => {
  const { player: p, legacy } = args;
  const stats = computeCareerStats(args.released, args.booked, args.trophies, args.awardHistory, p.awardsWon || 0);
  const retainersActive = Object.keys(legacy.retainers).length;
  const teamActive = retainersActive + (p.representation?.agent ? 1 : 0) + (p.representation?.manager ? 1 : 0);
  const weeksPlayed = Math.max(0, ((p.dateYear || 2026) - 2026) * 52 + (p.dateWeek || 1) - 1);
  const married = args.relationships.some((r) => r.stage === 'Married') ? 1 : 0;
  return {
    'movies released': args.released.length,
    'lead roles': p.leadRolesCount || 0,
    'guild membership': p.isUnionMember ? 1 : 0,
    'fame XP': p.fameXp || 0,
    'average critic score': stats.avgCritic || 0,
    fans: p.fans || 0,
    'social followers': args.socialFollowers || 0,
    'press photos saved': legacy.photos.length,
    'award nominations': stats.nominations,
    'awards won': stats.awardsWon,
    'awards won in history': stats.awardsWon,
    'cash held': p.money || 0,
    'net worth': p.netWorth || p.money || 0,
    'highest salary': stats.highestSalary,
    'lifetime box office': stats.totalGross,
    'studios owned': p.empire?.indieStudioOwned ? 1 : 0,
    'agent signed': p.representation?.agent ? 1 : 0,
    'manager signed': p.representation?.manager ? 1 : 0,
    'retainers active': retainersActive,
    'team members active': teamActive,
    'properties owned': p.empire?.realEstateUnits || 0,
    'best relationship level': args.relationships.reduce((m, r) => Math.max(m, r.relationshipLevel || 0), 0),
    'active partner': p.activeRelationshipId ? 1 : 0,
    marriage: married,
    children: p.childrenCount || 0,
    age: p.age || 0,
    'weeks played': weeksPlayed,
    'history events': args.historyCount,
    'completion percent': 0, // filled by caller after first pass
  };
};

export interface AchievementProgress extends AchievementDef {
  current: number; unlocked: boolean; unlock?: AchievementUnlock; pct: number;
}

/** Permanent: once unlocked (or peak reached) it never re-locks, even if
 *  money/fans later drop. Peak metrics are recorded every evaluation. */
export const evaluateAchievements = (
  input: LegacySaveState, metrics: AchievementMetrics, week: number, year: number,
): { state: LegacySaveState; progress: AchievementProgress[]; newlyUnlocked: AchievementDef[]; pct: number } => {
  const state = normalizeLegacy(JSON.parse(JSON.stringify(input || emptyLegacy())));
  for (const [k, v] of Object.entries(metrics)) {
    if (typeof v === 'number' && v > (state.peak[k] || 0)) state.peak[k] = v;
  }
  const newlyUnlocked: AchievementDef[] = [];
  const progress: AchievementProgress[] = ACHIEVEMENTS.map((def) => {
    const current = Math.max(metrics[def.metric] || 0, state.peak[def.metric] || 0);
    const already = state.achievements[def.id];
    const unlocked = !!already || current >= def.target;
    if (unlocked && !already) {
      state.achievements[def.id] = { week, year, rewardCash: def.rewardCash, rewardFame: def.rewardFame };
      newlyUnlocked.push(def);
    }
    return { ...def, current: Math.min(current, def.target), unlocked, unlock: state.achievements[def.id], pct: Math.min(100, Math.round((current / def.target) * 100)) };
  });
  const pct = Math.round((progress.filter((a) => a.unlocked).length / ACHIEVEMENTS.length) * 100);
  state.completionPeakPct = Math.max(state.completionPeakPct || 0, pct);
  return { state, progress, newlyUnlocked, pct: state.completionPeakPct };
};

// ---------------------------------------------------------------- photo
export interface PhotoScene {
  id: string; label: string; title: string; gradient: [string, string, string];
  emoji: string; requirement: string; unlocked: boolean;
}
export const photoScenes = (args: {
  released: number; awardsWon: number; nominations: number;
  studioOwned: boolean; properties: number; fameXp: number; partner: boolean;
}): PhotoScene[] => [
  { id: 'STREET', label: 'Hollywood Boulevard', title: 'Hollywood Boulevard Walk', gradient: ['#1e1b4b', '#7c2d12', '#f59e0b'], emoji: '🌴', requirement: 'Always available', unlocked: true },
  { id: 'CASTING', label: 'Casting Office', title: 'Casting Office Headshot', gradient: ['#0f172a', '#164e63', '#38bdf8'], emoji: '🎭', requirement: 'Always available', unlocked: true },
  { id: 'PREMIERE', label: 'Red Carpet Premiere', title: 'World Premiere Night', gradient: ['#450a0a', '#991b1b', '#facc15'], emoji: '🎬', requirement: 'Release your first film', unlocked: args.released >= 1 },
  { id: 'AWARD', label: 'Awards Gala', title: 'Awards Gala Night', gradient: ['#292524', '#854d0e', '#fde68a'], emoji: '🏆', requirement: 'Earn an award nomination', unlocked: args.nominations >= 1 || args.awardsWon >= 1 },
  { id: 'STUDIO', label: 'Studio Lot', title: 'Studio Lot Executive', gradient: ['#082f49', '#155e75', '#a5f3fc'], emoji: '🎥', requirement: 'Own your own studio', unlocked: args.studioOwned },
  { id: 'MANSION', label: 'Private Estate', title: 'Private Estate Portrait', gradient: ['#2e1065', '#6d28d9', '#f0abfc'], emoji: '🏰', requirement: 'Own a property', unlocked: args.properties >= 1 },
  { id: 'COUPLE', label: 'Power Couple', title: 'Power Couple Moment', gradient: ['#500724', '#be185d', '#fda4af'], emoji: '💞', requirement: 'Have an active partner', unlocked: args.partner },
  { id: 'LEGEND', label: 'Walk Of Fame', title: 'Walk Of Fame Star', gradient: ['#111827', '#92400e', '#fef3c7'], emoji: '⭐', requirement: 'Reach 500 Fame XP', unlocked: args.fameXp >= 500 },
];

// -------------------------------------------------------------- history
export const HISTORY_FILTERS = ['ALL', 'ROLE', 'RELEASE', 'AWARD', 'EMPIRE', 'RELATIONSHIP', 'MONEY', 'POLITICS', 'SOCIAL', 'SCANDAL', 'MILESTONE'] as const;

export const dedupeTimeline = (events: TimelineEvent[]): TimelineEvent[] => {
  const seen = new Set<string>(); const out: TimelineEvent[] = [];
  for (const e of events || []) {
    const key = `${e.year}-${e.week}-${e.category}-${e.title}`;
    if (seen.has(key)) continue;
    seen.add(key); out.push(e);
  }
  return out.sort((a, b) => (b.year - a.year) || (b.week - a.week));
};

export const groupTimelineByYear = (events: TimelineEvent[]): { year: number; events: TimelineEvent[] }[] => {
  const map = new Map<number, TimelineEvent[]>();
  for (const e of dedupeTimeline(events)) {
    if (!map.has(e.year)) map.set(e.year, []);
    map.get(e.year)!.push(e);
  }
  return [...map.entries()].sort((a, b) => b[0] - a[0]).map(([year, evts]) => ({ year, events: evts }));
};

export const pushSnapshot = (state: LegacySaveState, snap: WeekSnapshot): LegacySaveState => {
  const rest = state.snapshots.filter((s) => !(s.week === snap.week && s.year === snap.year));
  return { ...state, snapshots: [...rest, snap].slice(-260) };
};
