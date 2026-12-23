/**
 * AWARDS REALISTIC ENGINE (Hollywood Rising)
 *
 * Peter's rules, encoded:
 *  - NO FAKE DATA. Only works that actually released in this save can be
 *    nominated. If a category has fewer than five real contenders above the
 *    bar, it has fewer nominees. If it has fewer than two, it is not
 *    awarded. Nothing is ever padded with an invented film or actor.
 *  - THE PLAYER IS NOT AUTO-NOMINATED. The player enters the same race as
 *    every NPC, can be snubbed on nomination morning, and can lose.
 *  - EVERY BODY VOTES DIFFERENTLY. Critics, the international press, actors,
 *    BAFTA, the Academy branches, indie voters and fans each weight critic /
 *    audience / gross / star / indie / international / genre differently.
 *    A comedy can sweep the Globes and still miss at the Oscars.
 *  - CAMPAIGNS HELP, THEY DO NOT BUY. FYC spend has hard deadlines,
 *    diminishing returns and a low cap; over-campaigning creates backlash.
 *    NPC studios campaign too.
 *  - CONSEQUENCES ARE REAL. Wins/nominations/snubs move the player's quote
 *    (the casting engine reads it), billing, studio trust, fame, fans
 *    (scaled by prestige and the audience the player actually has), the
 *    theatrical bump (retention-scaled in the box-office run engine, never
 *    a flat dollar amount), streaming value, sequel leverage, offers and
 *    rivalries. Fan wars only happen when the player really has 500K+.
 *
 * Pure + offline + deterministic (seeded by ceremony/year/category/name)
 * so simulation tests can prove snubs, overdue wins, vote splits, genre
 * bias, budget caps, TV-only Emmys, fan votes and once-only honours.
 * No imports: the adapter in awardsService.ts maps save data in and out.
 */

// ------------------------------------------------------------------ types
export type AwardGender = 'Male' | 'Female' | 'Non-Binary' | string;

export interface AwardCredit {
  name: string;
  gender?: AwardGender;
  /** 0-100 acting talent, when the save actually knows it. */
  talent?: number;
  isPlayer?: boolean;
  avatarUrl?: string;
  /** Released works on record for this person, when known. */
  careerFilms?: number;
  fans?: number;
  socialFollowers?: number;
}

export interface AwardWork {
  id: string;
  title: string;
  kind: 'film' | 'tv';
  releaseYear: number;
  releaseWeek?: number;
  genres: string[];
  critic: number; // 0-100, real rating from the save
  audience: number; // 0-100
  gross: number; // worldwide theatrical gross (0 for TV)
  viewership?: number; // TV only
  budget?: number; // undefined = unknown, never guessed
  screens?: number;
  studio?: string;
  director?: string;
  internationalShare?: number; // 0-1 when domestic/intl split is known
  lead?: AwardCredit;
  supporting?: AwardCredit[];
  ensemble?: AwardCredit[];
  isPlayerWork?: boolean;
  /** Player's actual role in this work: Lead | Principal | Support | ... */
  playerRole?: string;
  streamingRevenue?: number;
}

export interface AwardPlayer {
  name: string;
  gender: AwardGender;
  talent: number;
  fans: number;
  fameXp: number;
  socialFollowers?: number;
  careerFilms: number;
  age?: number;
}

export type RecipientType =
  | 'actor' | 'actress' | 'supportingActor' | 'supportingActress'
  | 'performance' | 'supportingPerformance' | 'director' | 'picture'
  | 'ensemble' | 'tvActor' | 'tvActress' | 'tvSeries' | 'fanActor'
  | 'breakthrough' | 'lifetime';

export interface AwardCategoryDef {
  id: string;
  label: string;
  recipient: RecipientType;
  /** Globe-style split: only drama or only comedy/musical works enter. */
  genreGroup?: 'drama' | 'comedyMusical';
  tvGenreGroup?: 'drama' | 'comedy';
  maxNominees: number;
  /** Oscar Best Picture: 5-10 nominees above the bar, preferential ballot. */
  preferential?: boolean;
  minNominees?: number;
}

export interface VoterTaste {
  critic: number;
  audience: number;
  gross: number;
  star: number;
  indie: number;
  international: number;
  /** Genre -> score points (can be negative: genre bias is real). */
  genreBias: Record<string, number>;
}

export type EligibilityKind =
  | 'prevYearFilm' | 'currentYearFilm' | 'tvSeason' | 'fanYear' | 'career';

export interface CeremonyDef {
  id: string;
  name: string;
  shortName: string;
  trophyType: string;
  week: number; // week of the ceremony in its calendar year
  eligibility: EligibilityKind;
  /** 0-100. Drives fame/fans/quote consequences. */
  prestige: number;
  venue: string;
  voters: string;
  taste: VoterTaste;
  /** Minimum contender score to be nominated at all. */
  nominationBar: number;
  /** Independent Spirit-style budget cap; unknown budget = ineligible. */
  budgetCap?: number;
  /** How much earlier-ceremony results move this body's race. */
  precursorWeight: number;
  categories: AwardCategoryDef[];
}

export interface Contender {
  key: string;
  name: string;
  title: string;
  workId: string;
  isPlayer: boolean;
  recipientType: RecipientType;
  score: number;
  oddsPct: number;
  reasons: string[];
  gender?: string;
  avatarUrl?: string;
  studio?: string;
  genre?: string;
  director?: string;
  /** Lead performance campaigned in supporting (category fraud). */
  categoryFraud?: boolean;
}

export interface Snub {
  ceremonyId: string;
  ceremonyName: string;
  year: number;
  categoryId: string;
  categoryLabel: string;
  name: string;
  title: string;
  isPlayer: boolean;
  rank: number;
  score: number;
  lastNomineeScore: number;
  headline: string;
}

export interface Headline {
  id: string;
  week: number;
  year: number;
  kind: 'nominations' | 'snub' | 'win' | 'loss' | 'fanwar' | 'campaign' | 'offer' | 'ceremony';
  text: string;
}

export interface CareerLedger {
  noms: number;
  wins: number;
  majorNoms: number;
  majorWins: number;
  lastNomYear?: number;
  lastWinYear?: number;
  firstYear?: number;
}

export interface CampaignRecord {
  spend: number;
  actions: Array<{ id: string; week: number; year: number; cost: number }>;
  placement?: 'lead' | 'supporting';
  backlash: number;
}

export interface CategoryNomination {
  categoryId: string;
  label: string;
  nominees: Contender[];
  /** Top contenders who missed (for snub headlines / race tracker). */
  missed: Contender[];
}

export interface NominationMorning {
  ceremonyId: string;
  ceremonyName: string;
  year: number;
  eligibilityYear: number;
  week: number;
  categories: CategoryNomination[];
  snubs: Snub[];
  playerNominations: number;
}

export interface CategoryOutcome {
  categoryId: string;
  label: string;
  recipientType: RecipientType;
  nominees: Contender[];
  winner: Contender | null; // null = not awarded (fewer than 2 real nominees)
  playerNominated: boolean;
  playerWon: boolean;
  preferentialRounds?: string[];
}

export interface AwardConsequences {
  fameXp: number;
  fans: number;
  quoteDeltaPct: number;
  trustDelta: number;
  billing?: string;
  bumpWeeksByWork: Record<string, number>;
  streamingPctByWork: Record<string, number>;
  sequelLeverage: number;
  offers: Array<{ studio: string; title: string; reason: string; expiresWeek: number; expiresYear: number }>;
  fanWar?: { magnitude: number; fanDelta: number; text: string };
  rivalry?: { name: string; heat: number; text: string };
  notes: string[];
}

export interface CeremonyOutcome {
  ceremonyId: string;
  ceremonyName: string;
  shortName: string;
  trophyType: string;
  venue: string;
  voters: string;
  prestige: number;
  week: number;
  year: number;
  eligibilityYear: number;
  categories: CategoryOutcome[];
  snubs: Snub[];
  playerWins: number;
  playerNominations: number;
  playerSnubbed: boolean;
  consequences: AwardConsequences;
  headlines: Headline[];
}

export interface CeremonyResultRecord {
  ceremonyId: string;
  ceremonyName: string;
  year: number;
  eligibilityYear: number;
  categoryId: string;
  categoryLabel: string;
  winnerName: string;
  winnerTitle: string;
  winnerIsPlayer: boolean;
  nominees: Array<{ name: string; title: string; isPlayer: boolean; score: number; oddsPct: number }>;
  playerNominated: boolean;
  playerWon: boolean;
}

export interface AwardsSeasonState {
  version: 2;
  /** Snapshot ledger of real released works (box-office items vanish after
   *  their theatrical run, so contenders are registered weekly). */
  works: AwardWork[];
  campaigns: Record<string, CampaignRecord>;
  staff: { publicistUntilAbsWeek?: number; managerUntilAbsWeek?: number };
  /** Idempotency keys: `${ceremonyId}:${year}:noms|ceremony`. */
  processed: string[];
  nominations: Record<string, NominationMorning>;
  results: CeremonyResultRecord[];
  career: Record<string, CareerLedger>;
  headlines: Headline[];
  rivalries: Record<string, { heat: number; lastYear: number; note: string }>;
  offers: AwardConsequences['offers'];
  lifetimeAwardedTo: string[];
  breakthroughAwardedTo: string[];
  pendingChoice?: {
    ceremonyId: string; ceremonyName: string; year: number;
    kind: 'speech' | 'redCarpet' | 'reaction';
    resolved?: string;
  };
  lastTickAbsWeek?: number;
}

export interface AwardsTickResult {
  state: AwardsSeasonState;
  nominationMornings: NominationMorning[];
  ceremonies: CeremonyOutcome[];
  headlines: Headline[];
}

// ---------------------------------------------------------------- helpers
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const round1 = (v: number) => Math.round(v * 10) / 10;
const absWeek = (week: number, year: number) => year * 52 + week;

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
/** Deterministic voter noise in [-1, 1] for one contender in one race. */
function voterNoise(seed: string): number {
  return (hashStr(seed) % 2001) / 1000 - 1;
}

const DRAMA_GENRES = ['drama', 'biographical', 'biography', 'historical', 'history', 'romance', 'thriller', 'mystery', 'crime', 'war', 'western', 'horror'];
const COMEDY_GENRES = ['comedy', 'musical', 'music', 'romantic comedy', 'animation', 'family'];
const genreHas = (work: AwardWork, list: string[]) =>
  (work.genres || []).some((g) => list.some((a) => (g || '').toLowerCase().includes(a)));

export function genreGroupOf(work: AwardWork): 'drama' | 'comedyMusical' {
  // A comedy-drama with real laughs campaigns as comedy at the Globes;
  // pure drama/thriller/crime stays drama.
  if (genreHas(work, ['comedy', 'musical', 'music'])) return 'comedyMusical';
  return 'drama';
}

const MAJOR_BODIES = new Set(['oscar', 'globe', 'sag', 'bafta', 'emmy']);
const ACTING_RECIPIENTS = new Set<RecipientType>([
  'actor', 'actress', 'supportingActor', 'supportingActress', 'performance',
  'supportingPerformance', 'tvActor', 'tvActress', 'fanActor', 'breakthrough',
]);

// ------------------------------------------------------------- ceremonies
const cat = (
  id: string, label: string, recipient: RecipientType,
  extra: Partial<AwardCategoryDef> = {},
): AwardCategoryDef => ({ id, label, recipient, maxNominees: 5, ...extra });

export const CEREMONY_DEFS: CeremonyDef[] = [
  {
    id: 'mtv', name: 'MTV Movie & TV Awards', shortName: 'MTV Awards',
    trophyType: 'MTV Award', week: 24, eligibility: 'fanYear', prestige: 38,
    venue: 'Barker Hangar, Santa Monica', voters: 'Fan vote (youth / social)',
    taste: { critic: 0.05, audience: 0.35, gross: 0.25, star: 0.35, indie: 0, international: 0,
      genreBias: { Action: 6, Comedy: 5, Horror: 5, Superhero: 6, Drama: -4, Historical: -6 } },
    nominationBar: 42, precursorWeight: 0,
    categories: [
      cat('mtv_performance', 'Best Performance', 'fanActor'),
      cat('mtv_movie', 'Best Movie', 'picture'),
      cat('mtv_breakthrough', 'Breakthrough Performance', 'breakthrough'),
    ],
  },
  {
    id: 'festival', name: 'Hollywood Rising Film Festival', shortName: 'Festival',
    trophyType: 'Festival Award', week: 36, eligibility: 'currentYearFilm', prestige: 52,
    venue: 'TCL Chinese Theatre, Hollywood', voters: 'Festival jury',
    taste: { critic: 0.45, audience: 0.15, gross: 0.02, star: 0.08, indie: 0.3, international: 0.2,
      genreBias: { Drama: 4, Historical: 3, Action: -5, Superhero: -7, Comedy: -1 } },
    nominationBar: 55, precursorWeight: 0,
    categories: [
      cat('fest_film', 'Best Film (Jury Prize)', 'picture'),
      cat('fest_performance', 'Best Performance', 'performance'),
      cat('fest_director', 'Best Director', 'director'),
    ],
  },
  {
    id: 'emmy', name: 'Primetime Emmy Awards', shortName: 'Emmys',
    trophyType: 'Emmy', week: 38, eligibility: 'tvSeason', prestige: 78,
    venue: 'Peacock Theater, Los Angeles', voters: 'Television Academy',
    taste: { critic: 0.4, audience: 0.3, gross: 0.05, star: 0.2, indie: 0.05, international: 0.05,
      genreBias: { Drama: 4, Comedy: 2, Crime: 3 } },
    nominationBar: 52, precursorWeight: 0.2,
    categories: [
      cat('emmy_drama_series', 'Outstanding Drama Series', 'tvSeries', { tvGenreGroup: 'drama' }),
      cat('emmy_comedy_series', 'Outstanding Comedy Series', 'tvSeries', { tvGenreGroup: 'comedy' }),
      cat('emmy_actor', 'Outstanding Lead Actor in a Series', 'tvActor'),
      cat('emmy_actress', 'Outstanding Lead Actress in a Series', 'tvActress'),
    ],
  },
  {
    id: 'peoples', name: "People's Choice Awards", shortName: "People's Choice",
    trophyType: "People's Choice Award", week: 46, eligibility: 'fanYear', prestige: 42,
    venue: 'Barker Hangar, Santa Monica', voters: 'Fan vote (audience size + social following)',
    taste: { critic: 0.02, audience: 0.33, gross: 0.3, star: 0.35, indie: 0, international: 0,
      genreBias: { Action: 4, Comedy: 4, Superhero: 5, Drama: -2 } },
    nominationBar: 42, precursorWeight: 0,
    categories: [
      cat('pc_movie', 'Favorite Movie', 'picture'),
      cat('pc_actor', 'Favorite Movie Actor', 'actor'),
      cat('pc_actress', 'Favorite Movie Actress', 'actress'),
    ],
  },
  {
    id: 'critics', name: 'Critics Choice Awards', shortName: 'Critics Choice',
    trophyType: 'Critics Choice', week: 49, eligibility: 'currentYearFilm', prestige: 62,
    venue: 'Barker Hangar, Santa Monica', voters: 'Film critics',
    taste: { critic: 0.6, audience: 0.15, gross: 0.05, star: 0.1, indie: 0.15, international: 0.1,
      genreBias: { Drama: 3, Horror: 2, Comedy: 1, Action: -2, Superhero: -4 } },
    nominationBar: 56, precursorWeight: 0.3,
    categories: [
      cat('cc_picture', 'Best Picture', 'picture'),
      cat('cc_actor', 'Best Actor', 'actor'),
      cat('cc_actress', 'Best Actress', 'actress'),
      cat('cc_supporting_actor', 'Best Supporting Actor', 'supportingActor'),
      cat('cc_supporting_actress', 'Best Supporting Actress', 'supportingActress'),
      cat('cc_director', 'Best Director', 'director'),
      cat('cc_ensemble', 'Best Ensemble Cast', 'ensemble'),
    ],
  },
  {
    id: 'breakthrough', name: 'Breakthrough Awards', shortName: 'Breakthrough',
    trophyType: 'Breakthrough Award', week: 50, eligibility: 'currentYearFilm', prestige: 45,
    venue: 'The Wiltern, Los Angeles', voters: 'Industry + critics panel',
    taste: { critic: 0.4, audience: 0.25, gross: 0.1, star: 0.1, indie: 0.2, international: 0.05,
      genreBias: { Drama: 3, Comedy: 2 } },
    nominationBar: 50, precursorWeight: 0.2,
    categories: [cat('bt_performance', 'Breakthrough Performance', 'breakthrough')],
  },
  {
    id: 'globe', name: 'Golden Globe Awards', shortName: 'Golden Globes',
    trophyType: 'Golden Globe', week: 2, eligibility: 'prevYearFilm', prestige: 80,
    venue: 'The Beverly Hilton, Beverly Hills', voters: 'International press (HFPA-style)',
    taste: { critic: 0.3, audience: 0.2, gross: 0.15, star: 0.3, indie: 0.05, international: 0.25,
      genreBias: { Drama: 3, Comedy: 2, Musical: 4, Historical: 2, Horror: -5, Action: -3 } },
    nominationBar: 54, precursorWeight: 0.5,
    categories: [
      cat('globe_drama_picture', 'Best Motion Picture — Drama', 'picture', { genreGroup: 'drama' }),
      cat('globe_comedy_picture', 'Best Motion Picture — Comedy or Musical', 'picture', { genreGroup: 'comedyMusical' }),
      cat('globe_actor_drama', 'Best Actor — Drama', 'actor', { genreGroup: 'drama' }),
      cat('globe_actress_drama', 'Best Actress — Drama', 'actress', { genreGroup: 'drama' }),
      cat('globe_actor_comedy', 'Best Actor — Comedy or Musical', 'actor', { genreGroup: 'comedyMusical' }),
      cat('globe_actress_comedy', 'Best Actress — Comedy or Musical', 'actress', { genreGroup: 'comedyMusical' }),
      cat('globe_supporting_actor', 'Best Supporting Actor', 'supportingActor'),
      cat('globe_supporting_actress', 'Best Supporting Actress', 'supportingActress'),
      cat('globe_director', 'Best Director', 'director'),
    ],
  },
  {
    id: 'sag', name: 'SAG Awards', shortName: 'SAG Awards',
    trophyType: 'SAG Award', week: 4, eligibility: 'prevYearFilm', prestige: 76,
    venue: 'Shrine Auditorium, Los Angeles', voters: 'Actors branch (SAG-AFTRA members)',
    taste: { critic: 0.25, audience: 0.2, gross: 0.08, star: 0.35, indie: 0.08, international: 0.02,
      genreBias: { Drama: 3, Comedy: 1, Action: -3, Horror: -3 } },
    nominationBar: 54, precursorWeight: 0.6,
    categories: [
      cat('sag_actor', 'Outstanding Actor in a Leading Role', 'actor'),
      cat('sag_actress', 'Outstanding Actress in a Leading Role', 'actress'),
      cat('sag_supporting_actor', 'Outstanding Actor in a Supporting Role', 'supportingActor'),
      cat('sag_supporting_actress', 'Outstanding Actress in a Supporting Role', 'supportingActress'),
      cat('sag_ensemble', 'Outstanding Cast in a Motion Picture', 'ensemble'),
    ],
  },
  {
    id: 'bafta', name: 'BAFTA Film Awards', shortName: 'BAFTA',
    trophyType: 'BAFTA', week: 6, eligibility: 'prevYearFilm', prestige: 82,
    venue: 'Royal Festival Hall, London', voters: 'British Academy (international taste)',
    taste: { critic: 0.42, audience: 0.15, gross: 0.06, star: 0.15, indie: 0.18, international: 0.35,
      genreBias: { Drama: 4, Historical: 5, Biography: 4, Comedy: -2, Action: -5, Superhero: -8, Horror: -4 } },
    nominationBar: 56, precursorWeight: 0.7,
    categories: [
      cat('bafta_film', 'Best Film', 'picture'),
      cat('bafta_actor', 'Leading Actor', 'actor'),
      cat('bafta_actress', 'Leading Actress', 'actress'),
      cat('bafta_supporting_actor', 'Supporting Actor', 'supportingActor'),
      cat('bafta_supporting_actress', 'Supporting Actress', 'supportingActress'),
      cat('bafta_director', 'Best Direction', 'director'),
    ],
  },
  {
    id: 'spirit', name: 'Independent Spirit Awards', shortName: 'Spirit Awards',
    trophyType: 'Independent Spirit', week: 7, eligibility: 'prevYearFilm', prestige: 55,
    venue: 'Santa Monica Beach', voters: 'Independent film community',
    taste: { critic: 0.5, audience: 0.15, gross: 0, star: 0.05, indie: 0.4, international: 0.1,
      genreBias: { Drama: 4, Comedy: 2, Action: -6, Superhero: -10 } },
    nominationBar: 52, budgetCap: 30000000, precursorWeight: 0.3,
    categories: [
      cat('spirit_feature', 'Best Feature', 'picture'),
      cat('spirit_lead', 'Best Lead Performance', 'performance'),
      cat('spirit_supporting', 'Best Supporting Performance', 'supportingPerformance'),
      cat('spirit_director', 'Best Director', 'director'),
    ],
  },
  {
    id: 'oscar', name: 'Academy Awards (Oscars)', shortName: 'Oscars',
    trophyType: 'Academy Award', week: 9, eligibility: 'prevYearFilm', prestige: 100,
    venue: 'The Dolby Theatre, Hollywood', voters: 'Academy branches (actors vote acting, directors vote directing, all vote Picture)',
    taste: { critic: 0.38, audience: 0.15, gross: 0.1, star: 0.2, indie: 0.08, international: 0.12,
      genreBias: { Drama: 5, Biography: 5, Historical: 4, Comedy: -6, Horror: -7, Action: -5, Superhero: -8, Musical: -1 } },
    nominationBar: 57, precursorWeight: 1,
    categories: [
      cat('oscar_picture', 'Best Picture', 'picture', { maxNominees: 10, minNominees: 5, preferential: true }),
      cat('oscar_director', 'Best Director', 'director'),
      cat('oscar_actor', 'Best Actor in a Leading Role', 'actor'),
      cat('oscar_actress', 'Best Actress in a Leading Role', 'actress'),
      cat('oscar_supporting_actor', 'Best Actor in a Supporting Role', 'supportingActor'),
      cat('oscar_supporting_actress', 'Best Actress in a Supporting Role', 'supportingActress'),
    ],
  },
  {
    id: 'lifetime', name: 'Lifetime Achievement Honour', shortName: 'Lifetime Honour',
    trophyType: 'Lifetime Achievement', week: 10, eligibility: 'career', prestige: 90,
    venue: 'The Dolby Theatre, Hollywood', voters: 'Academy Board of Governors',
    taste: { critic: 0.3, audience: 0.2, gross: 0.1, star: 0.3, indie: 0.1, international: 0.1, genreBias: {} },
    nominationBar: 60, precursorWeight: 0,
    categories: [cat('lifetime_honour', 'Lifetime Achievement', 'lifetime', { maxNominees: 1 })],
  },
];

export const ceremonyById = (id: string) => CEREMONY_DEFS.find((c) => c.id === id);

export function eligibilityYearFor(def: CeremonyDef, ceremonyYear: number): number {
  return def.eligibility === 'prevYearFilm' ? ceremonyYear - 1 : ceremonyYear;
}

/** Is this work eligible for this ceremony occurrence at all? */
export function workEligible(
  def: CeremonyDef, ceremonyYear: number, work: AwardWork,
): { eligible: boolean; reason?: string } {
  const ey = eligibilityYearFor(def, ceremonyYear);
  if (def.eligibility === 'career') return { eligible: false, reason: 'Career honour, not a single work' };
  if (def.eligibility === 'tvSeason') {
    if (work.kind !== 'tv') return { eligible: false, reason: 'Emmys are television only' };
    // Season window: previous autumn through this ceremony (week 38).
    const inSeason =
      (work.releaseYear === ceremonyYear && (work.releaseWeek ?? 1) <= def.week) ||
      (work.releaseYear === ceremonyYear - 1 && (work.releaseWeek ?? 52) > def.week);
    return inSeason ? { eligible: true } : { eligible: false, reason: 'Outside the TV season window' };
  }
  if (work.kind !== 'film') return { eligible: false, reason: 'Film ceremony' };
  if (work.releaseYear !== ey) {
    return { eligible: false, reason: `Released ${work.releaseYear}, eligibility year is ${ey}` };
  }
  if (def.id === 'festival' && (work.releaseWeek ?? 1) > def.week) {
    return { eligible: false, reason: 'Released after the festival' };
  }
  if ((def.id === 'mtv' && (work.releaseWeek ?? 1) > def.week) ||
      (def.id === 'peoples' && (work.releaseWeek ?? 1) > def.week)) {
    return { eligible: false, reason: 'Released after voting closed' };
  }
  if (def.budgetCap != null) {
    if (work.budget == null) return { eligible: false, reason: 'Budget unknown — indie cap cannot be verified' };
    if (work.budget > def.budgetCap) {
      return { eligible: false, reason: `Budget $${Math.round(work.budget / 1e6)}M over the $${Math.round(def.budgetCap / 1e6)}M indie cap` };
    }
  }
  return { eligible: true };
}

// ---------------------------------------------------------------- campaign
export interface CampaignActionDef {
  id: string;
  label: string;
  cost: number;
  kind: 'spend' | 'staff' | 'placement' | 'fan';
  description: string;
  /** Score points this action can ever contribute (before diminishing). */
  cap: number;
}

export const CAMPAIGN_ACTIONS: CampaignActionDef[] = [
  { id: 'ads', label: 'Trade FYC Ads', cost: 25000, kind: 'spend', cap: 2,
    description: 'For-your-consideration ads in the trades. Visibility, nothing more.' },
  { id: 'screenings', label: 'Voter Screenings + Q&A', cost: 60000, kind: 'spend', cap: 3,
    description: 'Screenings with a live Q&A. Voters who actually see the film vote for it.' },
  { id: 'press', label: 'Press & Podcast Circuit', cost: 45000, kind: 'spend', cap: 2.5,
    description: 'Interviews and podcasts. Helps star-driven bodies most.' },
  { id: 'dinners', label: 'Academy Receptions', cost: 150000, kind: 'spend', cap: 3.5,
    description: 'Receptions for voting-branch members. Expensive, and people notice.' },
  { id: 'blitz', label: 'Full Campaign Blitz', cost: 400000, kind: 'spend', cap: 5,
    description: 'Everything at once. Diminishing returns bite hard and over-campaigning backlash is real.' },
  { id: 'fanpush', label: 'Fan Vote Push', cost: 30000, kind: 'fan', cap: 6,
    description: 'Get-out-the-vote for fan-voted bodies only. Useless with the Academy.' },
  { id: 'publicist', label: 'Hire Awards Publicist (season)', cost: 120000, kind: 'staff', cap: 0,
    description: 'A publicist makes press/fan actions land harder and softens backlash for 20 weeks.' },
  { id: 'manager', label: 'Hire Campaign Manager (season)', cost: 200000, kind: 'staff', cap: 0,
    description: 'A campaign manager targets the right branches: voter actions land harder for 20 weeks.' },
  { id: 'placement_lead', label: 'Declare Lead Placement', cost: 0, kind: 'placement', cap: 0,
    description: 'Campaign in the lead category, where a lead performance belongs.' },
  { id: 'placement_supporting', label: 'Declare Supporting Placement', cost: 0, kind: 'placement', cap: 0,
    description: 'Campaign a lead-sized role in supporting. Easier field — voters and press call it category fraud.' },
];

export const campaignActionById = (id: string) => CAMPAIGN_ACTIONS.find((a) => a.id === id);

/** Next ceremony occurrence (absWeek) a work can still campaign for. */
export function campaignWindow(
  work: AwardWork, week: number, year: number,
): { def: CeremonyDef; ceremonyYear: number; nominationAbsWeek: number; ceremonyAbsWeek: number; phase: 'nominations' | 'final' } | null {
  const now = absWeek(week, year);
  let best: ReturnType<typeof campaignWindow> = null;
  for (const def of CEREMONY_DEFS) {
    if (def.eligibility === 'career') continue;
    for (const cy of [year, year + 1]) {
      if (!workEligible(def, cy, work).eligible) continue;
      const cAbs = absWeek(def.week, cy);
      if (cAbs <= now) continue; // ceremony already happened / this week
      const candidate = {
        def, ceremonyYear: cy, nominationAbsWeek: cAbs - 2, ceremonyAbsWeek: cAbs,
        phase: (now < cAbs - 2 ? 'nominations' : 'final') as 'nominations' | 'final',
      };
      if (!best || cAbs < best.ceremonyAbsWeek) best = candidate;
    }
  }
  return best;
}

export function validateCampaign(
  state: AwardsSeasonState, work: AwardWork, actionId: string, week: number, year: number,
): { ok: boolean; reason: string; cost: number } {
  const action = campaignActionById(actionId);
  if (!action) return { ok: false, reason: 'Unknown campaign action.', cost: 0 };
  const win = campaignWindow(work, week, year);
  if (!win) {
    return { ok: false, cost: action.cost,
      reason: `"${work.title}" has no upcoming ceremony it is eligible for — campaigning now would buy nothing. Deadlines are real.` };
  }
  if (action.kind === 'fan' && win.def.id !== 'peoples' && win.def.id !== 'mtv') {
    return { ok: false, cost: action.cost,
      reason: `The next ceremony for "${work.title}" is the ${win.def.shortName}, which is not fan-voted. A fan push cannot move those voters.` };
  }
  if (action.kind === 'placement' && !work.isPlayerWork) {
    return { ok: false, reason: 'Placement can only be declared for your own performance.', cost: 0 };
  }
  const rec = state.campaigns[work.id];
  if (action.kind === 'spend' && rec && rec.actions.some((a) => a.id === actionId && absWeek(a.week, a.year) > absWeek(week, year) - 8)) {
    return { ok: false, cost: action.cost,
      reason: `You already ran ${action.label} for "${work.title}" this season stretch — repeating it buys almost nothing (diminishing returns).` };
  }
  return { ok: true, cost: action.cost,
    reason: win.phase === 'nominations'
      ? `Campaigning for the ${win.def.shortName} — nominations close in ${Math.max(0, win.nominationAbsWeek - absWeek(week, year))} week(s).`
      : `Final-voting campaign for the ${win.def.shortName} — smaller effect now nominations are set.` };
}

export function applyCampaign(
  state: AwardsSeasonState, work: AwardWork, actionId: string, week: number, year: number,
): { state: AwardsSeasonState; message: string } {
  const action = campaignActionById(actionId);
  const next: AwardsSeasonState = JSON.parse(JSON.stringify(state));
  if (!action) return { state: next, message: 'Unknown campaign action.' };
  const rec: CampaignRecord = next.campaigns[work.id] || { spend: 0, actions: [], backlash: 0 };
  if (action.kind === 'placement') {
    rec.placement = actionId === 'placement_supporting' ? 'supporting' : 'lead';
  } else if (action.kind === 'staff') {
    const until = absWeek(week, year) + 20;
    if (actionId === 'publicist') next.staff.publicistUntilAbsWeek = until;
    else next.staff.managerUntilAbsWeek = until;
    rec.spend += action.cost;
    rec.actions.push({ id: actionId, week, year, cost: action.cost });
  } else {
    rec.spend += action.cost;
    rec.actions.push({ id: actionId, week, year, cost: action.cost });
    // Over-campaigning: spend wildly out of proportion to the film reads
    // as buying the award, and voters punish it.
    const proportion = rec.spend / Math.max(50_000, (work.budget || 10_000_000) * 0.02);
    if (proportion > 2) rec.backlash = round1(Math.min(5, (proportion - 2) * 1.2));
    if (actionId === 'blitz' && rec.actions.filter((a) => a.id === 'blitz').length > 1) {
      rec.backlash = round1(Math.min(6, rec.backlash + 2));
    }
  }
  next.campaigns[work.id] = rec;
  const backlashNote = rec.backlash > 0
    ? ` Press is calling it over-campaigning (backlash −${rec.backlash} with voters).` : '';
  return { state: next, message: `${action.label} launched for "${work.title}" ($${action.cost.toLocaleString()}).${backlashNote}` };
}

/**
 * Campaign score contribution: diminishing returns, hard cap, phase-aware.
 * A blitz can never buy a win — the cap is a few points against real scores.
 */
export function campaignBoost(
  state: AwardsSeasonState, work: AwardWork, def: CeremonyDef,
  phase: 'nominations' | 'final', week: number, year: number,
): { points: number; reasons: string[] } {
  const reasons: string[] = [];
  let points = 0;
  const isFanBody = def.id === 'peoples' || def.id === 'mtv';
  const rec = state.campaigns[work.id];
  if (work.isPlayerWork && rec) {
    const staffMult =
      (state.staff.managerUntilAbsWeek && state.staff.managerUntilAbsWeek >= absWeek(week, year) ? 1.25 : 1) *
      (state.staff.publicistUntilAbsWeek && state.staff.publicistUntilAbsWeek >= absWeek(week, year) && isFanBody ? 1.3 : 1);
    let raw = 0;
    for (const a of rec.actions) {
      const act = campaignActionById(a.id);
      if (!act || act.kind === 'staff' || act.kind === 'placement') continue;
      if (act.kind === 'fan' && !isFanBody) continue;
      if (act.kind === 'spend' && isFanBody) raw += act.cap * 0.3;
      else raw += act.cap;
    }
    // Diminishing: each further point is harder than the last.
    const cap = isFanBody ? 7 : phase === 'nominations' ? 6 : 3.5;
    points = cap * (1 - Math.exp(-raw / cap)) * staffMult;
    points = Math.min(cap, points);
    if (points > 0.2) reasons.push(`FYC campaign $${rec.spend.toLocaleString()} spent: +${round1(points)} (diminishing, capped — it cannot buy the award)`);
    if (rec.backlash > 0) {
      points -= rec.backlash;
      reasons.push(`Over-campaigning backlash: −${rec.backlash}`);
    }
  } else if (!work.isPlayerWork) {
    // NPC studios campaign with real money scaled to the film.
    const studioPower = clamp(Math.log10(Math.max(1, work.budget || 5_000_000)) - 6, 0, 2.3); // 0..2.3
    const grossHeat = clamp(Math.log10(Math.max(1, work.gross || work.viewership || 1)) - 6, 0, 3);
    points = Math.min(3.5, studioPower * 1.1 + grossHeat * 0.4) * (isFanBody ? 0.4 : 1);
    if (points > 0.5) reasons.push(`${work.studio || 'Studio'} campaign behind it: +${round1(points)}`);
  }
  return { points: round1(points), reasons };
}

// ----------------------------------------------------------------- scoring
function grossScore(work: AwardWork): number {
  const money = work.kind === 'tv' ? (work.viewership || 0) / 10 : work.gross;
  if (!money) return 20;
  // $1M -> ~30, $10M -> 45, $100M -> 62, $1B -> 80
  return clamp(30 + (Math.log10(money) - 6) * 17, 5, 92);
}
function indieScore(work: AwardWork): number {
  if (work.budget == null) return 35;
  if (work.budget <= 5_000_000) return 92;
  if (work.budget <= 15_000_000) return 80;
  if (work.budget <= 30_000_000) return 66;
  if (work.budget <= 80_000_000) return 45;
  return 25;
}
function starScore(credit: AwardCredit | undefined, work: AwardWork): number {
  if (!credit) return 40;
  const talent = credit.talent ?? 70;
  const audience = Math.max(credit.fans || 0, credit.socialFollowers || 0);
  const fame = audience > 0 ? clamp(Math.log10(audience) * 11, 0, 100) : 35;
  return clamp(talent * 0.65 + fame * 0.35, 0, 100);
}

interface ScoreContext {
  state: AwardsSeasonState;
  def: CeremonyDef;
  ceremonyYear: number;
  week: number;
  year: number;
  player: AwardPlayer;
  phase: 'nominations' | 'final';
}

function precursorPoints(ctx: ScoreContext, name: string, work: AwardWork): { points: number; reasons: string[] } {
  if (!ctx.def.precursorWeight) return { points: 0, reasons: [] };
  const ey = eligibilityYearFor(ctx.def, ctx.ceremonyYear);
  let wins = 0; let noms = 0;
  for (const r of ctx.state.results) {
    if (r.ceremonyId === ctx.def.id) continue;
    const sameCycle = r.eligibilityYear === ey || r.year === ey;
    if (!sameCycle) continue;
    if (r.winnerName === name && r.winnerTitle === work.title) wins++;
    else if (r.nominees.some((n) => n.name === name && n.title === work.title)) noms++;
  }
  const points = Math.min(6, wins * 2.2 + noms * 0.7) * ctx.def.precursorWeight;
  const reasons = points > 0.3
    ? [`Precursor season: ${wins} win(s), ${noms} nomination(s) already this cycle (+${round1(points)})`] : [];
  return { points: round1(points), reasons };
}

function narrativePoints(
  ctx: ScoreContext, name: string,
): { points: number; reasons: string[] } {
  const led = ctx.state.career[name];
  if (!led) return { points: 0, reasons: [] };
  const reasons: string[] = [];
  let points = 0;
  // Overdue: repeatedly nominated at major bodies, never won.
  const overdue = Math.max(0, led.majorNoms - led.majorWins * 3);
  if (overdue >= 2 && MAJOR_BODIES.has(ctx.def.id)) {
    points += Math.min(5, overdue * 0.9);
    reasons.push(`Overdue narrative: ${led.majorNoms} major nomination(s), ${led.majorWins} win(s) (+${round1(Math.min(5, overdue * 0.9))})`);
  }
  // Comeback: a past winner returning after years away.
  if (led.majorWins > 0 && led.lastWinYear && ctx.ceremonyYear - led.lastWinYear >= 4) {
    points += 2;
    reasons.push(`Comeback story: last major win ${ctx.ceremonyYear - led.lastWinYear} years ago (+2)`);
  }
  return { points: round1(points), reasons };
}

function scoreWork(
  ctx: ScoreContext, work: AwardWork, credit: AwardCredit | undefined,
  recipient: RecipientType,
): { score: number; reasons: string[] } {
  const t = { ...ctx.def.taste };
  // Branch voting: actors weigh performance, directors weigh craft,
  // Picture is everybody. Simplified but real.
  if (ACTING_RECIPIENTS.has(recipient)) { t.star += 0.18; t.critic -= 0.05; }
  if (recipient === 'director') { t.critic += 0.15; t.star -= 0.1; }
  if (recipient === 'ensemble') { t.star += 0.12; t.audience += 0.08; }
  const total = t.critic + t.audience + t.gross + t.star + t.indie + t.international || 1;
  const intl = work.internationalShare != null ? work.internationalShare * 100 : 45;
  let score =
    (work.critic * t.critic + work.audience * t.audience + grossScore(work) * t.gross +
      starScore(credit, work) * t.star + indieScore(work) * t.indie + intl * t.international) / total;
  const reasons: string[] = [
    `Critics ${Math.round(work.critic)} · audience ${Math.round(work.audience)}${work.kind === 'film' ? ` · gross $${Math.round(work.gross / 1e6)}M` : ` · viewership ${Math.round((work.viewership || 0) / 1e6)}M`}`,
  ];
  // Genre bias for this body.
  // Strongest matching genre signal wins (a drama with a comedy subplot
  // is not double-counted in both directions).
  let bias = 0;
  for (const g of work.genres || []) {
    for (const [key, pts] of Object.entries(ctx.def.taste.genreBias)) {
      if (g.toLowerCase().includes(key.toLowerCase()) && Math.abs(pts) > Math.abs(bias)) bias = pts;
    }
  }
  if (bias !== 0) {
    score += bias;
    reasons.push(`${ctx.def.shortName} genre taste (${(work.genres || []).join('/') || 'genre unknown'}): ${bias > 0 ? '+' : ''}${bias}`);
  }
  // Visibility: a film nobody could see struggles with big bodies.
  if (ctx.def.prestige >= 75 && work.kind === 'film' && work.gross > 0 && work.gross < 2_000_000) {
    score -= 4;
    reasons.push('Tiny release — many voters never saw it (−4)');
  }
  const camp = campaignBoost(ctx.state, work, ctx.def, ctx.phase, ctx.week, ctx.year);
  score += camp.points;
  reasons.push(...camp.reasons);
  return { score, reasons };
}

// -------------------------------------------------------------- contenders
function genderFits(credit: AwardCredit, recipient: RecipientType): boolean {
  const g = credit.gender;
  if (!g) return false; // unknown gender is never guessed into a gendered category
  if (recipient === 'actor' || recipient === 'supportingActor' || recipient === 'tvActor') {
    return g === 'Male' || g === 'Non-Binary';
  }
  if (recipient === 'actress' || recipient === 'supportingActress' || recipient === 'tvActress') {
    return g === 'Female' || g === 'Non-Binary';
  }
  return true;
}

function careerFilmsOf(state: AwardsSeasonState, credit: AwardCredit): number {
  if (credit.careerFilms != null) return credit.careerFilms;
  const titles = new Set<string>();
  for (const w of state.works) {
    if (w.lead?.name === credit.name) titles.add(w.id);
    if ((w.supporting || []).some((s) => s.name === credit.name)) titles.add(w.id);
  }
  return titles.size;
}

function isBreakthroughEligible(state: AwardsSeasonState, credit: AwardCredit): boolean {
  if (state.breakthroughAwardedTo.includes(credit.name)) return false;
  return careerFilmsOf(state, credit) <= 3;
}

interface RawContender { contender: Contender; work: AwardWork; credit?: AwardCredit }

function rawContenders(
  ctx: ScoreContext, category: AwardCategoryDef,
): RawContender[] {
  const { def, ceremonyYear, state } = ctx;
  const works = state.works.filter((w) => workEligible(def, ceremonyYear, w).eligible);
  const out: RawContender[] = [];
  const push = (
    work: AwardWork, name: string, credit: AwardCredit | undefined,
    extra: Partial<Contender> = {}, scoreAdjust = 0, extraReasons: string[] = [],
  ) => {
    const scored = scoreWork(ctx, work, credit, category.recipient);
    const pre = precursorPoints(ctx, name, work);
    const nar = ACTING_RECIPIENTS.has(category.recipient) || category.recipient === 'director'
      ? narrativePoints(ctx, name) : { points: 0, reasons: [] as string[] };
    const score = round1(clamp(scored.score + pre.points + nar.points + scoreAdjust, 0, 100));
    out.push({
      work, credit,
      contender: {
        key: `${category.id}:${name}:${work.id}`,
        name, title: work.title, workId: work.id,
        isPlayer: !!credit?.isPlayer || (!!work.isPlayerWork &&
          (category.recipient === 'picture' || category.recipient === 'ensemble' || category.recipient === 'tvSeries')),
        recipientType: category.recipient, score, oddsPct: 0,
        reasons: [...scored.reasons, ...pre.reasons, ...nar.reasons, ...extraReasons],
        gender: credit?.gender, avatarUrl: credit?.avatarUrl,
        studio: work.studio, genre: (work.genres || [])[0], director: work.director,
        ...extra,
      },
    });
  };

  for (const work of works) {
    if (category.genreGroup && genreGroupOf(work) !== category.genreGroup) continue;
    if (category.tvGenreGroup) {
      const isComedy = genreHas(work, COMEDY_GENRES) && !genreHas(work, ['drama', 'crime', 'thriller']);
      if (category.tvGenreGroup === 'comedy' && !isComedy) continue;
      if (category.tvGenreGroup === 'drama' && isComedy) continue;
    }
    const placement = state.campaigns[work.id]?.placement;
    const playerLeadFraud = !!work.isPlayerWork && work.playerRole === 'Lead' && placement === 'supporting';

    switch (category.recipient) {
      case 'picture':
      case 'tvSeries':
        push(work, work.title, work.lead);
        break;
      case 'ensemble': {
        const cast = work.ensemble && work.ensemble.length >= 2
          ? work.ensemble
          : [work.lead, ...(work.supporting || [])].filter(Boolean) as AwardCredit[];
        if (cast.length < 2) break; // no real cast on record, no ensemble entry
        push(work, `Cast of ${work.title}`, work.lead, {},
          0, [`Ensemble on record: ${cast.map((c) => c.name).join(', ')}`]);
        break;
      }
      case 'director':
        if (!work.director) break;
        push(work, work.director, undefined);
        break;
      case 'actor': case 'actress': case 'tvActor': case 'tvActress': {
        const lead = work.lead;
        if (!lead || !genderFits(lead, category.recipient)) break;
        if (lead.isPlayer && placement === 'supporting') break; // campaigned elsewhere
        push(work, lead.name, lead);
        break;
      }
      case 'performance': case 'fanActor': {
        if (!work.lead) break;
        if (work.lead.isPlayer && placement === 'supporting' && category.recipient === 'performance') break;
        push(work, work.lead.name, work.lead);
        break;
      }
      case 'supportingActor': case 'supportingActress': case 'supportingPerformance': {
        for (const sup of work.supporting || []) {
          if (category.recipient !== 'supportingPerformance' && !genderFits(sup, category.recipient)) continue;
          push(work, sup.name, sup);
        }
        // Category fraud: a lead-sized player role campaigned in supporting.
        if (playerLeadFraud && work.lead &&
            (category.recipient === 'supportingPerformance' || genderFits(work.lead, category.recipient))) {
          const fraudPenalty = def.id === 'oscar' || def.id === 'sag' ? 5 : def.id === 'globe' ? 2 : 3;
          push(work, work.lead.name, work.lead, { categoryFraud: true }, -fraudPenalty,
            [`Category fraud: a lead role campaigned in supporting — press and voters push back (−${fraudPenalty})`]);
        }
        break;
      }
      case 'breakthrough': {
        const credits = [work.lead, ...(work.supporting || [])].filter(Boolean) as AwardCredit[];
        for (const credit of credits) {
          if (!isBreakthroughEligible(state, credit)) continue;
          push(work, credit.name, credit, {}, 0,
            [`Early career: ${careerFilmsOf(state, credit)} released work(s) on record — breakthrough-eligible, once only`]);
        }
        break;
      }
      case 'lifetime':
        break; // handled separately from the career ledger
    }
  }
  return out;
}

/**
 * Ranked race for one category: dedupe per person/film, vote-split
 * penalties, nomination bar, odds from the actual scores.
 */
export function rankCategory(
  state: AwardsSeasonState, def: CeremonyDef, category: AwardCategoryDef,
  ceremonyYear: number, week: number, year: number, player: AwardPlayer,
  phase: 'nominations' | 'final' = 'nominations',
): { ranked: Contender[]; nominees: Contender[]; missed: Contender[] } {
  const ctx: ScoreContext = { state, def, ceremonyYear, week, year, player, phase };
  const raw = rawContenders(ctx, category);

  // Vote split: the same person with two contending works, or two
  // supporting contenders from the same film, split their own vote.
  const byPerson = new Map<string, number>();
  const byWork = new Map<string, number>();
  for (const r of raw) {
    byPerson.set(r.contender.name, (byPerson.get(r.contender.name) || 0) + 1);
    byWork.set(r.work.id, (byWork.get(r.work.id) || 0) + 1);
  }
  for (const r of raw) {
    let penalty = 0;
    const personCount = byPerson.get(r.contender.name) || 1;
    if (personCount > 1 && ACTING_RECIPIENTS.has(category.recipient)) {
      penalty += Math.min(6, (personCount - 1) * 2.5);
      r.contender.reasons.push(`Vote split: ${personCount} contending works this year (−${round1(Math.min(6, (personCount - 1) * 2.5))})`);
    }
    const workCount = byWork.get(r.work.id) || 1;
    if (workCount > 1 && (category.recipient.startsWith('supporting'))) {
      penalty += Math.min(4, (workCount - 1) * 1.5);
      r.contender.reasons.push(`Vote split inside "${r.work.title}": ${workCount} supporting contenders (−${round1(Math.min(4, (workCount - 1) * 1.5))})`);
    }
    r.contender.score = round1(clamp(r.contender.score - penalty, 0, 100));
  }

  // One nomination per person (their best work) / per film in Picture.
  const bestByKey = new Map<string, Contender>();
  for (const r of raw) {
    const dedupeKey = category.recipient === 'picture' || category.recipient === 'tvSeries' || category.recipient === 'ensemble'
      ? r.work.id : r.contender.name;
    const existing = bestByKey.get(dedupeKey);
    if (!existing || r.contender.score > existing.score) bestByKey.set(dedupeKey, r.contender);
  }
  const ranked = [...bestByKey.values()].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));

  // Nomination bar + field size. Picture at the Oscars: 5-10 above the bar.
  let nomineeCount: number;
  if (category.preferential) {
    const aboveBar = ranked.filter((c) => c.score >= def.nominationBar).length;
    nomineeCount = clamp(Math.max(category.minNominees || 5, aboveBar), 0, category.maxNominees);
    nomineeCount = Math.min(nomineeCount, ranked.length);
    // Never nominate a film far below the bar just to fill the field.
    while (nomineeCount > 0 && ranked[nomineeCount - 1].score < def.nominationBar - 6) nomineeCount--;
  } else {
    nomineeCount = Math.min(
      category.maxNominees,
      ranked.filter((c) => c.score >= def.nominationBar).length,
    );
  }
  const nominees = ranked.slice(0, nomineeCount);
  const missed = ranked.slice(nomineeCount, nomineeCount + 5);

  // Odds: softmax over nominee scores (temperature 4). Derived, not invented.
  if (nominees.length) {
    const max = Math.max(...nominees.map((n) => n.score));
    const weights = nominees.map((n) => Math.exp((n.score - max) / 4));
    const sum = weights.reduce((a, b) => a + b, 0);
    nominees.forEach((n, i) => { n.oddsPct = round1((weights[i] / sum) * 100); });
  }
  return { ranked, nominees, missed };
}

function detectSnubs(
  def: CeremonyDef, ceremonyYear: number, category: AwardCategoryDef,
  nominees: Contender[], missed: Contender[], playerName: string,
): Snub[] {
  if (!nominees.length || !missed.length) return [];
  const lastScore = nominees[nominees.length - 1].score;
  const snubs: Snub[] = [];
  missed.forEach((m, i) => {
    const rank = nominees.length + i + 1;
    const close = lastScore - m.score <= 4;
    const precursorWinner = m.reasons.some((r) => r.startsWith('Precursor season'));
    if (!close && !precursorWinner && !m.isPlayer) return;
    if (!m.isPlayer && i > 0) return; // headline snub is the first miss, plus the player
    snubs.push({
      ceremonyId: def.id, ceremonyName: def.name, year: ceremonyYear,
      categoryId: category.id, categoryLabel: category.label,
      name: m.name, title: m.title, isPlayer: m.isPlayer,
      rank, score: m.score, lastNomineeScore: lastScore,
      headline: m.isPlayer
        ? `SNUBBED: ${playerName} misses ${category.label} at the ${def.shortName} — ranked #${rank} (${m.score}) behind the last nominee (${lastScore}) for "${m.title}". Fans are furious.`
        : `Snub talk: ${m.name} ("${m.title}") misses ${category.label} at the ${def.shortName}, ranked #${rank} (${m.score} vs last nominee ${lastScore}).`,
    });
  });
  return snubs;
}

// ------------------------------------------------------- preferential vote
/** Instant-runoff count for Oscar Best Picture. Ballots are ranked lists. */
export function preferentialCount(ballots: string[][]): { winner: string | null; rounds: string[] } {
  const rounds: string[] = [];
  let remaining = new Set(ballots.flat());
  if (!remaining.size) return { winner: null, rounds };
  while (remaining.size > 1) {
    const counts = new Map<string, number>();
    for (const name of remaining) counts.set(name, 0);
    let valid = 0;
    for (const ballot of ballots) {
      const first = ballot.find((b) => remaining.has(b));
      if (first) { counts.set(first, (counts.get(first) || 0) + 1); valid++; }
    }
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    rounds.push(sorted.map(([n, c]) => `${n} ${valid ? Math.round((c / valid) * 100) : 0}%`).join(' · '));
    if (sorted[0][1] > valid / 2) return { winner: sorted[0][0], rounds };
    remaining.delete(sorted[sorted.length - 1][0]);
  }
  return { winner: [...remaining][0] || null, rounds };
}

function preferentialBallots(
  def: CeremonyDef, ceremonyYear: number, nominees: Contender[],
): string[][] {
  // Five voter blocs with different taste jitter rank the same real field.
  const ballots: string[][] = [];
  for (let bloc = 0; bloc < 5; bloc++) {
    const ranked = [...nominees]
      .map((n) => ({
        name: n.name,
        s: n.score + voterNoise(`${def.id}:${ceremonyYear}:bloc${bloc}:${n.name}`) * (bloc === 0 ? 1 : 5),
      }))
      .sort((a, b) => b.s - a.s)
      .map((x) => x.name);
    // Bloc sizes differ; repeat ballots to weight them.
    const weight = [30, 25, 20, 15, 10][bloc];
    for (let i = 0; i < weight; i++) ballots.push(ranked);
  }
  return ballots;
}

// ------------------------------------------------------------ consequences
function emptyConsequences(): AwardConsequences {
  return {
    fameXp: 0, fans: 0, quoteDeltaPct: 0, trustDelta: 0,
    bumpWeeksByWork: {}, streamingPctByWork: {}, sequelLeverage: 0,
    offers: [], notes: [],
  };
}

function computeConsequences(
  def: CeremonyDef, outcome: CategoryOutcome[], snubs: Snub[],
  player: AwardPlayer, week: number, year: number,
): AwardConsequences {
  const c = emptyConsequences();
  const prestigeF = def.prestige / 100;
  const audience = Math.max(player.fans || 0, player.socialFollowers || 0);
  let rivalName: string | null = null;

  for (const catOut of outcome) {
    const mine = catOut.nominees.find((n) => n.isPlayer);
    if (catOut.playerWon && mine) {
      c.fameXp += Math.round(120 + def.prestige * 6);
      // Fans scale with prestige AND the audience the player really has.
      c.fans += Math.round(def.prestige * 45 + audience * 0.02 * prestigeF);
      c.quoteDeltaPct += round1(4 + def.prestige * 0.21); // Oscar win ≈ +25%
      c.trustDelta += round1(1 + def.prestige * 0.05);
      c.sequelLeverage += round1(def.prestige * 0.12);
      if (def.prestige >= 70) c.billing = 'Above-the-title billing';
      else if (!c.billing) c.billing = 'Name above title on posters';
      const bump = def.prestige >= 90 ? 3 : def.prestige >= 65 ? 2 : def.prestige >= 45 ? 1 : 0;
      if (bump > 0) c.bumpWeeksByWork[mine.workId] = Math.max(c.bumpWeeksByWork[mine.workId] || 0, bump);
      c.streamingPctByWork[mine.workId] = Math.max(
        c.streamingPctByWork[mine.workId] || 0, round1(def.prestige * 0.25));
      c.notes.push(`Won ${catOut.label} (${def.shortName}): quote +${round1(4 + def.prestige * 0.21)}%, studio trust +${round1(1 + def.prestige * 0.05)}${bump ? `, ${bump}-week awards bump for "${mine.title}" (retention-scaled, not flat cash)` : ''}.`);
      if (def.prestige >= 60 && mine.studio) {
        c.offers.push({
          studio: mine.studio, title: mine.title,
          reason: `${mine.studio} wants a first-look meeting after the ${def.shortName} win for "${mine.title}".`,
          expiresWeek: week + 8 > 52 ? week + 8 - 52 : week + 8,
          expiresYear: week + 8 > 52 ? year + 1 : year,
        });
      }
    } else if (catOut.playerNominated && mine) {
      c.fameXp += Math.round(40 + def.prestige * 2);
      c.fans += Math.round(def.prestige * 15 + audience * 0.006 * prestigeF);
      c.quoteDeltaPct += round1(1 + def.prestige * 0.04);
      c.trustDelta += round1(def.prestige * 0.02);
      if (catOut.winner && !catOut.winner.isPlayer) rivalName = catOut.winner.name;
      c.notes.push(`Nominated for ${catOut.label} (${def.shortName}): quote +${round1(1 + def.prestige * 0.04)}%. ${catOut.winner ? `${catOut.winner.name} won for "${catOut.winner.title}".` : ''}`);
    }
  }

  const playerSnub = snubs.find((s) => s.isPlayer);
  if (playerSnub) {
    c.fameXp += 25;
    c.trustDelta -= 0.5;
    c.notes.push(`Snubbed in ${playerSnub.categoryLabel}: sympathy press, but your team takes a small trust hit for the failed push.`);
  }
  c.quoteDeltaPct = round1(clamp(c.quoteDeltaPct, -5, 40));
  c.fans = Math.min(300000, c.fans);

  // Fan war: only with a real 500K+ audience, and the size is that audience.
  if (audience >= 500000 && (playerSnub || rivalName || outcome.some((o) => o.playerWon))) {
    const won = outcome.some((o) => o.playerWon);
    const fanDelta = Math.round(audience * (won ? 0.004 : 0.002));
    c.fans += fanDelta;
    c.fanWar = {
      magnitude: audience, fanDelta,
      text: won
        ? `Fan war: ${audience.toLocaleString()} followers flood every platform celebrating the ${def.shortName} win — rival fandoms are ratio'd into silence (+${fanDelta.toLocaleString()} fans).`
        : `Fan war: ${audience.toLocaleString()} followers declare war over the ${def.shortName} result${rivalName ? ` — ${rivalName}'s fandom is trending against yours` : ''} (+${fanDelta.toLocaleString()} sympathy fans).`,
    };
  }
  if (rivalName) {
    c.rivalry = {
      name: rivalName, heat: def.prestige >= 75 ? 3 : 2,
      text: `Rivalry heats up: ${rivalName} beat you at the ${def.shortName}. Every future race between you is now a storyline.`,
    };
  }
  return c;
}

// ------------------------------------------------------------- season state
export function emptyAwardsState(): AwardsSeasonState {
  return {
    version: 2, works: [], campaigns: {}, staff: {}, processed: [],
    nominations: {}, results: [], career: {}, headlines: [], rivalries: {},
    offers: [], lifetimeAwardedTo: [], breakthroughAwardedTo: [],
  };
}

export interface LegacySeed {
  playerName: string;
  history?: Array<{
    eventName: string; category: string; year: number;
    winnerName: string; winnerTitle: string;
    isPlayerWinner?: boolean; isPlayerNominated?: boolean;
    nominees?: Array<{ title: string; name: string; isPlayer: boolean }>;
  }>;
  trophies?: Array<{ awardType: string; category: string; year: number; movieTitle: string }>;
  works?: AwardWork[];
}

/**
 * Migration: old saves keep every trophy and record (the adapter never
 * deletes them); the season state is seeded from that real history so
 * overdue/lifetime/breakthrough-once logic knows the past.
 */
export function ensureAwardsState(
  raw: Partial<AwardsSeasonState> | null | undefined, seed?: LegacySeed,
): AwardsSeasonState {
  const state: AwardsSeasonState = {
    ...emptyAwardsState(),
    ...(raw && raw.version === 2 ? raw : {}),
  } as AwardsSeasonState;
  state.works = state.works || [];
  state.campaigns = state.campaigns || {};
  state.staff = state.staff || {};
  state.processed = state.processed || [];
  state.nominations = state.nominations || {};
  state.results = state.results || [];
  state.career = state.career || {};
  state.headlines = state.headlines || [];
  state.rivalries = state.rivalries || {};
  state.offers = state.offers || [];
  state.lifetimeAwardedTo = state.lifetimeAwardedTo || [];
  state.breakthroughAwardedTo = state.breakthroughAwardedTo || [];

  if (seed && !raw?.version) {
    const led = (name: string): CareerLedger =>
      (state.career[name] = state.career[name] || { noms: 0, wins: 0, majorNoms: 0, majorWins: 0 });
    for (const rec of seed.history || []) {
      const major = /Oscar|Globe|BAFTA|SAG|Emmy/i.test(rec.eventName);
      for (const n of rec.nominees || []) {
        const l = led(n.name);
        l.noms++; if (major) l.majorNoms++;
        l.lastNomYear = Math.max(l.lastNomYear || 0, rec.year);
        l.firstYear = l.firstYear ? Math.min(l.firstYear, rec.year) : rec.year;
      }
      if (rec.winnerName) {
        const l = led(rec.winnerName);
        l.wins++; if (major) l.majorWins++;
        l.lastWinYear = Math.max(l.lastWinYear || 0, rec.year);
        if (/Lifetime/i.test(rec.category) && !state.lifetimeAwardedTo.includes(rec.winnerName)) {
          state.lifetimeAwardedTo.push(rec.winnerName);
        }
        if (/Breakthrough|Newcomer/i.test(rec.category) && !state.breakthroughAwardedTo.includes(rec.winnerName)) {
          state.breakthroughAwardedTo.push(rec.winnerName);
        }
      }
      if ((rec.isPlayerNominated || rec.isPlayerWinner) && !(rec.nominees || []).length) {
        const l = led(seed.playerName);
        l.noms++; if (major) l.majorNoms++;
        l.lastNomYear = Math.max(l.lastNomYear || 0, rec.year);
      }
    }
    for (const t of seed.trophies || []) {
      if (/Lifetime/i.test(t.awardType) && !state.lifetimeAwardedTo.includes(seed.playerName)) {
        state.lifetimeAwardedTo.push(seed.playerName);
      }
      if (/Breakthrough/i.test(t.awardType) && !state.breakthroughAwardedTo.includes(seed.playerName)) {
        state.breakthroughAwardedTo.push(seed.playerName);
      }
    }
    if (seed.works) registerWorks(state, seed.works);
  }
  return state;
}

/** Snapshot real released works into the ledger; update live gross/ratings. */
export function registerWorks(state: AwardsSeasonState, works: AwardWork[]): AwardsSeasonState {
  const byId = new Map(state.works.map((w) => [w.id, w]));
  for (const work of works) {
    if (!work.id || !work.title || !work.releaseYear) continue;
    const existing = byId.get(work.id);
    if (existing) {
      // Gross/ratings only ever move to the newest real values.
      existing.gross = Math.max(existing.gross || 0, work.gross || 0);
      existing.viewership = Math.max(existing.viewership || 0, work.viewership || 0) || undefined;
      existing.critic = work.critic || existing.critic;
      existing.audience = work.audience || existing.audience;
      existing.screens = work.screens ?? existing.screens;
      existing.budget = work.budget ?? existing.budget;
      existing.internationalShare = work.internationalShare ?? existing.internationalShare;
      existing.lead = existing.lead || work.lead;
      existing.supporting = (existing.supporting && existing.supporting.length) ? existing.supporting : work.supporting;
      existing.ensemble = (existing.ensemble && existing.ensemble.length) ? existing.ensemble : work.ensemble;
      existing.director = existing.director || work.director;
      existing.playerRole = existing.playerRole || work.playerRole;
      existing.isPlayerWork = existing.isPlayerWork || work.isPlayerWork;
    } else {
      byId.set(work.id, JSON.parse(JSON.stringify(work)));
    }
  }
  state.works = [...byId.values()];
  return state;
}

function pruneState(state: AwardsSeasonState, year: number) {
  // Keep the current and previous eligibility cycles; older works have had
  // every ceremony they will ever get.
  state.works = state.works.filter((w) => w.releaseYear >= year - 2);
  state.headlines = state.headlines.slice(-80);
  state.results = state.results.slice(-400);
  state.processed = state.processed.slice(-200);
  const keepNoms = Object.keys(state.nominations).filter((k) => {
    const y = Number(k.split(':')[1]);
    return y >= year - 1;
  });
  state.nominations = Object.fromEntries(keepNoms.map((k) => [k, state.nominations[k]]));
}

function ledgerFor(state: AwardsSeasonState, name: string): CareerLedger {
  return (state.career[name] = state.career[name] || { noms: 0, wins: 0, majorNoms: 0, majorWins: 0 });
}

function recordResults(
  state: AwardsSeasonState, def: CeremonyDef, ceremonyYear: number, outcome: CategoryOutcome[],
) {
  const major = MAJOR_BODIES.has(def.id);
  for (const catOut of outcome) {
    if (!catOut.winner) continue;
    state.results.push({
      ceremonyId: def.id, ceremonyName: def.name, year: ceremonyYear,
      eligibilityYear: eligibilityYearFor(def, ceremonyYear),
      categoryId: catOut.categoryId, categoryLabel: catOut.label,
      winnerName: catOut.winner.name, winnerTitle: catOut.winner.title,
      winnerIsPlayer: catOut.winner.isPlayer,
      nominees: catOut.nominees.map((n) => ({
        name: n.name, title: n.title, isPlayer: n.isPlayer, score: n.score, oddsPct: n.oddsPct,
      })),
      playerNominated: catOut.playerNominated, playerWon: catOut.playerWon,
    });
    for (const n of catOut.nominees) {
      if (catOut.recipientType === 'picture' || catOut.recipientType === 'ensemble' || catOut.recipientType === 'tvSeries') continue;
      const led = ledgerFor(state, n.name);
      led.noms++; if (major) led.majorNoms++;
      led.lastNomYear = Math.max(led.lastNomYear || 0, ceremonyYear);
      led.firstYear = led.firstYear ? Math.min(led.firstYear, ceremonyYear) : ceremonyYear;
    }
    const winner = catOut.winner;
    if (!(catOut.recipientType === 'picture' || catOut.recipientType === 'ensemble' || catOut.recipientType === 'tvSeries')) {
      const led = ledgerFor(state, winner.name);
      led.wins++; if (major) led.majorWins++;
      led.lastWinYear = Math.max(led.lastWinYear || 0, ceremonyYear);
    }
    if (catOut.recipientType === 'breakthrough' && !state.breakthroughAwardedTo.includes(winner.name)) {
      state.breakthroughAwardedTo.push(winner.name);
    }
    if (catOut.recipientType === 'lifetime' && !state.lifetimeAwardedTo.includes(winner.name)) {
      state.lifetimeAwardedTo.push(winner.name);
    }
  }
}

// ---------------------------------------------------------- lifetime honour
function lifetimeOutcome(
  state: AwardsSeasonState, def: CeremonyDef, ceremonyYear: number, player: AwardPlayer,
): CategoryOutcome {
  const candidates: Contender[] = [];
  const names = new Set([...Object.keys(state.career), player.name]);
  for (const name of names) {
    if (state.lifetimeAwardedTo.includes(name)) continue; // once, ever
    const led = state.career[name] || { noms: 0, wins: 0, majorNoms: 0, majorWins: 0 };
    const isPlayer = name === player.name;
    const films = isPlayer ? player.careerFilms : careerFilmsOf(state, { name });
    const years = led.firstYear ? ceremonyYear - led.firstYear : 0;
    const qualifies = led.majorWins >= 3 || led.wins >= 6 || films >= 20 || (films >= 12 && led.wins >= 3);
    if (!qualifies) continue;
    const score = round1(clamp(45 + led.majorWins * 7 + led.wins * 3 + Math.min(15, films) + Math.min(10, years), 0, 100));
    candidates.push({
      key: `lifetime:${name}`, name, title: 'Career honour', workId: '',
      isPlayer, recipientType: 'lifetime', score, oddsPct: 100,
      reasons: [`Career on record: ${films} released work(s), ${led.wins} award win(s), ${led.majorWins} major win(s)${years ? `, ${years} years since first nomination` : ''}. Lifetime honours are given once.`],
    });
  }
  candidates.sort((a, b) => b.score - a.score);
  const winner = candidates[0] || null;
  return {
    categoryId: 'lifetime_honour', label: 'Lifetime Achievement',
    recipientType: 'lifetime', nominees: winner ? [winner] : [],
    winner, playerNominated: !!winner?.isPlayer, playerWon: !!winner?.isPlayer,
  };
}

// -------------------------------------------------------------------- tick
export function tickAwards(
  inputState: AwardsSeasonState, week: number, year: number,
  works: AwardWork[], player: AwardPlayer,
): AwardsTickResult {
  const state: AwardsSeasonState = JSON.parse(JSON.stringify(inputState));
  registerWorks(state, works);
  const now = absWeek(week, year);
  const headlines: Headline[] = [];
  const nominationMornings: NominationMorning[] = [];
  const ceremonies: CeremonyOutcome[] = [];
  const addHeadline = (kind: Headline['kind'], text: string) => {
    const h = { id: `hl_${now}_${headlines.length}_${hashStr(text) % 100000}`, week, year, kind, text };
    headlines.push(h);
    state.headlines.push(h);
  };

  for (const def of CEREMONY_DEFS) {
    for (const ceremonyYear of [year, year + 1]) {
      const cAbs = absWeek(def.week, ceremonyYear);
      // Nomination morning: two weeks before the ceremony.
      if (cAbs - 2 === now && def.id !== 'lifetime') {
        const key = `${def.id}:${ceremonyYear}:noms`;
        if (!state.processed.includes(key)) {
          state.processed.push(key);
          const categories: CategoryNomination[] = [];
          const snubs: Snub[] = [];
          let playerNominations = 0;
          for (const category of def.categories) {
            const { nominees, missed } = rankCategory(state, def, category, ceremonyYear, week, year, player, 'nominations');
            categories.push({ categoryId: category.id, label: category.label, nominees, missed });
            snubs.push(...detectSnubs(def, ceremonyYear, category, nominees, missed, player.name));
            playerNominations += nominees.filter((n) => n.isPlayer).length;
          }
          const morning: NominationMorning = {
            ceremonyId: def.id, ceremonyName: def.name, year: ceremonyYear,
            eligibilityYear: eligibilityYearFor(def, ceremonyYear),
            week, categories, snubs, playerNominations,
          };
          state.nominations[`${def.id}:${ceremonyYear}`] = morning;
          nominationMornings.push(morning);
          const totalNoms = categories.reduce((s, c) => s + c.nominees.length, 0);
          if (totalNoms > 0) {
            addHeadline('nominations',
              `${def.shortName} nominations announced (${totalNoms} nominees across ${categories.filter((c) => c.nominees.length).length} categories). ${playerNominations ? `You earned ${playerNominations} nomination(s).` : 'You were not nominated.'}`);
          }
          for (const snub of snubs) addHeadline('snub', snub.headline);
        }
      }
      // Ceremony night.
      if (cAbs === now) {
        const key = `${def.id}:${ceremonyYear}:ceremony`;
        if (state.processed.includes(key)) continue;
        state.processed.push(key);
        const morning = state.nominations[`${def.id}:${ceremonyYear}`];
        const outcome: CategoryOutcome[] = [];
        const snubs: Snub[] = morning ? morning.snubs : [];

        if (def.id === 'lifetime') {
          outcome.push(lifetimeOutcome(state, def, ceremonyYear, player));
        } else {
          for (const category of def.categories) {
            // Use the announced nominees when we have them (race state);
            // final-voting campaign can still move the winner.
            let nominees: Contender[];
            if (morning) {
              const announced = morning.categories.find((c) => c.categoryId === category.id);
              nominees = announced ? JSON.parse(JSON.stringify(announced.nominees)) : [];
              // Refresh scores with final-phase campaign effect.
              const fresh = rankCategory(state, def, category, ceremonyYear, week, year, player, 'final');
              for (const n of nominees) {
                const f = fresh.ranked.find((r) => r.key === n.key);
                if (f) { n.score = f.score; n.reasons = f.reasons; }
              }
              if (nominees.length) {
                const max = Math.max(...nominees.map((n) => n.score));
                const weights = nominees.map((n) => Math.exp((n.score - max) / 4));
                const sum = weights.reduce((a, b) => a + b, 0);
                nominees.forEach((n, i) => { n.oddsPct = round1((weights[i] / sum) * 100); });
              }
            } else {
              nominees = rankCategory(state, def, category, ceremonyYear, week, year, player, 'final').nominees;
            }
            let winner: Contender | null = null;
            let preferentialRounds: string[] | undefined;
            if (nominees.length >= 2) {
              if (category.preferential) {
                const count = preferentialCount(preferentialBallots(def, ceremonyYear, nominees));
                preferentialRounds = count.rounds;
                winner = nominees.find((n) => n.name === count.winner) || nominees[0];
              } else {
                // Voters are not a spreadsheet: seeded noise can upset a
                // close race, never a runaway.
                winner = [...nominees].sort((a, b) =>
                  (b.score + voterNoise(`${def.id}:${ceremonyYear}:${category.id}:${b.name}`) * 2.5) -
                  (a.score + voterNoise(`${def.id}:${ceremonyYear}:${category.id}:${a.name}`) * 2.5))[0];
              }
            }
            outcome.push({
              categoryId: category.id, label: category.label,
              recipientType: category.recipient, nominees, winner,
              playerNominated: nominees.some((n) => n.isPlayer),
              playerWon: !!winner?.isPlayer, preferentialRounds,
            });
          }
        }

        const awarded = outcome.filter((o) => o.winner);
        if (!awarded.length && def.id !== 'lifetime') {
          // No real field this year: the ceremony does not invent one.
          continue;
        }
        if (def.id === 'lifetime' && !awarded.length) continue;
        const consequences = computeConsequences(def, outcome, snubs, player, week, year);
        const ceremony: CeremonyOutcome = {
          ceremonyId: def.id, ceremonyName: def.name, shortName: def.shortName,
          trophyType: def.trophyType, venue: def.venue, voters: def.voters,
          prestige: def.prestige, week, year: ceremonyYear,
          eligibilityYear: eligibilityYearFor(def, ceremonyYear),
          categories: outcome, snubs,
          playerWins: outcome.filter((o) => o.playerWon).length,
          playerNominations: outcome.filter((o) => o.playerNominated).length,
          playerSnubbed: snubs.some((s) => s.isPlayer),
          consequences, headlines: [],
        };
        recordResults(state, def, ceremonyYear, outcome);
        for (const offer of consequences.offers) state.offers.push(offer);
        if (consequences.rivalry) {
          const prev = state.rivalries[consequences.rivalry.name] || { heat: 0, lastYear: year, note: '' };
          state.rivalries[consequences.rivalry.name] = {
            heat: prev.heat + consequences.rivalry.heat, lastYear: year, note: consequences.rivalry.text,
          };
        }
        for (const catOut of outcome) {
          if (!catOut.winner) continue;
          const text = catOut.playerWon
            ? `🏆 You win ${catOut.label} at the ${def.shortName} for "${catOut.winner.title}" (odds were ${catOut.winner.oddsPct}%).`
            : `${def.shortName} ${catOut.label}: ${catOut.winner.name} wins for "${catOut.winner.title}" (odds ${catOut.winner.oddsPct}%).`;
          addHeadline(catOut.playerWon ? 'win' : catOut.playerNominated ? 'loss' : 'ceremony', text);
          ceremony.headlines.push(headlines[headlines.length - 1]);
        }
        if (consequences.fanWar) addHeadline('fanwar', consequences.fanWar.text);
        if (ceremony.playerWins > 0 || ceremony.playerNominations > 0) {
          state.pendingChoice = {
            ceremonyId: def.id, ceremonyName: def.name, year: ceremonyYear,
            kind: ceremony.playerWins > 0 ? 'speech' : 'redCarpet',
          };
        }
        ceremonies.push(ceremony);
      }
    }
  }

  state.lastTickAbsWeek = now;
  pruneState(state, year);
  return { state, nominationMornings, ceremonies, headlines };
}

// ------------------------------------------------------------- race tracker
export interface RaceTrackerEntry {
  def: CeremonyDef;
  ceremonyYear: number;
  ceremonyWeek: number;
  weeksAway: number;
  nominationWeekAbs: number;
  phase: 'campaigning' | 'nominations-announced' | 'ceremony-week';
  categories: Array<{
    category: AwardCategoryDef;
    nominees: Contender[];
    missed: Contender[];
    playerRank: number | null;
    playerOddsPct: number | null;
  }>;
  snubs: Snub[];
}

export function getRaceTracker(
  state: AwardsSeasonState, week: number, year: number, player: AwardPlayer,
): RaceTrackerEntry[] {
  const now = absWeek(week, year);
  const entries: RaceTrackerEntry[] = [];
  for (const def of CEREMONY_DEFS) {
    for (const ceremonyYear of [year, year + 1]) {
      const cAbs = absWeek(def.week, ceremonyYear);
      if (cAbs < now || cAbs > now + 52) continue;
      const morning = state.nominations[`${def.id}:${ceremonyYear}`];
      const categories = def.categories.map((category) => {
        if (morning) {
          const announced = morning.categories.find((c) => c.categoryId === category.id);
          const nominees = announced?.nominees || [];
          const missed = announced?.missed || [];
          const pIdx = nominees.findIndex((n) => n.isPlayer);
          const mIdx = missed.findIndex((n) => n.isPlayer);
          return {
            category, nominees, missed,
            playerRank: pIdx >= 0 ? pIdx + 1 : mIdx >= 0 ? nominees.length + mIdx + 1 : null,
            playerOddsPct: pIdx >= 0 ? nominees[pIdx].oddsPct : null,
          };
        }
        const { ranked, nominees, missed } = rankCategory(state, def, category, ceremonyYear, week, year, player, 'nominations');
        const pIdx = ranked.findIndex((n) => n.isPlayer);
        return {
          category, nominees, missed,
          playerRank: pIdx >= 0 ? pIdx + 1 : null,
          playerOddsPct: pIdx >= 0 && pIdx < nominees.length ? nominees[pIdx].oddsPct : null,
        };
      });
      entries.push({
        def, ceremonyYear, ceremonyWeek: def.week, weeksAway: cAbs - now,
        nominationWeekAbs: cAbs - 2,
        phase: cAbs === now ? 'ceremony-week' : morning ? 'nominations-announced' : 'campaigning',
        categories, snubs: morning?.snubs || [],
      });
      break; // next occurrence only
    }
  }
  return entries.sort((a, b) => a.weeksAway - b.weeksAway);
}

// ------------------------------------------------------- speech / red carpet
export const AWARD_MOMENT_CHOICES = [
  { id: 'emotional', label: 'Emotional & grateful', fameXp: 60, fansPct: 0.004, trust: 1,
    text: 'You thank the crew by name and cry a little. The clip travels everywhere.' },
  { id: 'funny', label: 'Funny & self-deprecating', fameXp: 45, fansPct: 0.006, trust: 0,
    text: 'Your joke lands. Memes by midnight, goodwill by morning.' },
  { id: 'political', label: 'Make a statement', fameXp: 80, fansPct: 0.002, trust: -2,
    text: 'Your statement dominates the coverage — praise and backlash in equal measure.' },
  { id: 'short', label: 'Short & classy', fameXp: 30, fansPct: 0.002, trust: 2,
    text: 'Thirty seconds, pure class. Studios notice how easy you are to work with.' },
  { id: 'redcarpet_bold', label: 'Bold red-carpet look', fameXp: 50, fansPct: 0.005, trust: 0,
    text: 'Best-dressed lists everywhere. The look is the story.' },
  { id: 'redcarpet_classic', label: 'Classic red-carpet look', fameXp: 30, fansPct: 0.002, trust: 1,
    text: 'Timeless. Fashion press approves, nobody is offended.' },
  { id: 'dedicate_family', label: 'Dedicate it to family', fameXp: 55, fansPct: 0.005, trust: 2,
    text: 'You point at your family in the third row. The whole room feels it.' },
  { id: 'redcarpet_vintage', label: 'Vintage archive look', fameXp: 45, fansPct: 0.004, trust: 1,
    text: 'Archive couture, worn better than the original. Fashion historians approve.' },
  { id: 'redcarpet_designer', label: 'Designer collab look', fameXp: 65, fansPct: 0.006, trust: 0,
    text: 'A custom collab that breaks fashion Twitter — and starts a bidding war for your next look.' },
];

export function resolveAwardMoment(
  state: AwardsSeasonState, choiceId: string, player: AwardPlayer,
): { state: AwardsSeasonState; fameXp: number; fans: number; trustDelta: number; text: string } | null {
  if (!state.pendingChoice || state.pendingChoice.resolved) return null;
  const choice = AWARD_MOMENT_CHOICES.find((c) => c.id === choiceId);
  if (!choice) return null;
  const next: AwardsSeasonState = JSON.parse(JSON.stringify(state));
  next.pendingChoice = { ...next.pendingChoice!, resolved: choiceId };
  const audience = Math.max(player.fans || 0, player.socialFollowers || 0);
  return {
    state: next, fameXp: choice.fameXp,
    fans: Math.round(200 + audience * choice.fansPct),
    trustDelta: choice.trust, text: choice.text,
  };
}
