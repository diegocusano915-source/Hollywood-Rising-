/**
 * HOLLYWOOD RISING — Rivalry Engine ("War Room")
 *
 * Doctrine (same as every rebuilt system):
 *  - NO FAKE SIMULATION: rivals never act on render. They act when a real week
 *    advances (processRivalriesWeek) or when the player executes a real action.
 *  - EVERYTHING CONNECTED: rival power is generated relative to the player's
 *    REAL career (fame XP, fans, live social followers, best box office gross,
 *    awards won). Win odds are computed from those same numbers and shown to
 *    the player. Major events file real stories into the Hollywood Insider.
 *  - ENDLESS: 26x26 name banks x 6 role archetypes with tiered careers/causes.
 */

import { Player } from '../types/game';
import { EmpireFullState, RivalryNPC, RivalPower, RivalryLevel, RivalPersonality, RivalPersonalityKind, RivalRespectArc, RivalLegacyVerdict } from '../types/empire';
import { SocialsService } from './socialsService';
import { scaleFameXp } from './fameService';
import { HollywoodInsiderService } from './hollywoodInsiderService';
import { portraitForName } from './personGeneratorService';
import { ensureRace, processRivalRaceWeek, RivalRaceContext } from './rivalRaceService';

// ---------------------------------------------------------------------------
// POOLS — endless combinatorial rival generation
// ---------------------------------------------------------------------------

const FIRST_NAMES = [
  'Xavier', 'Sienna', 'Devon', 'Camila', 'Maximilian', 'Aurora', 'Lucian', 'Priya',
  'Roman', 'Isabella', 'Kai', 'Seraphina', 'Dominic', 'Elena', 'Jaxon', 'Margot',
  'Apollo', 'Francesca', 'Rex', 'Nadia', 'Cassius', 'Bianca', 'Orion', 'Valentina',
  'Dante', 'Simone',
];

const LAST_NAMES = [
  'Vance', 'Sterling', 'Kincaid', 'Laurent', 'Thorne', 'Mercer', 'Blackwood', 'Vega',
  'Ashford', 'Cruz', 'Devereux', 'Marchetti', 'Holloway', 'Sinclair', 'Draven', 'Okonkwo',
  'Fairbanks', 'Marlowe', 'Castellano', 'Whitmore', 'Nova', 'Bardot', 'St. James', 'Renault',
  'Kessler', 'Delacroix',
];

// Portraits: gender-matched via the ONE person generator (was random pick).

type RivalRole = RivalryNPC['role'];

interface RoleArchetype {
  careers: string[]; // index 0-1 early tier, 2-3 mid, 4-5 elite
  causes: string[];
  strikes: string[]; // what they do when they hit back on a real week
}

const ROLE_ARCHETYPES: Record<RivalRole, RoleArchetype> = {
  Actor: {
    careers: ['Indie Scene Regular', 'Working TV Actor', 'Streaming Series Lead', 'Franchise Star', 'A-List Leading Man', 'Oscar-Winning Legend'],
    causes: [
      'you beat them to a career-defining lead role',
      'their agent pitched you the same franchise reboot',
      'a magazine ranked you above them on the "Next Big Thing" list',
      'they blame you for a recast after a table-read blowup',
    ],
    strikes: [
      'took a pointed jab at your acting range on a late-night couch',
      'signed the supporting role you were circling, purely out of spite',
      'told a podcast your last performance was "ambitious"',
      'walked out of an interview when your name came up',
    ],
  },
  Director: {
    careers: ['Short Film Festival Darling', 'Music Video Auteur', 'Mid-Budget Craftsman', 'Festival Prize Winner', 'Blockhouse Tentpole Director', 'Palme d\u2019Or Winner'],
    causes: [
      'you passed on their passion project for a studio paycheck',
      'they auditioned you twice and cast someone else',
      'your improvised line made their final cut \u2014 and the trailers',
      'a critic compared your screen presence unfavorably to their muse',
    ],
    strikes: [
      'described your process as "factory work" in a directors\u2019 roundtable',
      'cut your best scene to protect their favorite take',
      'told a festival Q&A they would "never" work with you',
      'posted a behind-the-scenes photo cropping you out of frame',
    ],
  },
  Producer: {
    careers: ['B-Movie Hustler', 'Reality TV Producer', 'Mid-Studio Producer', 'Franchise Producer', 'Independent Powerhouse', 'Multi-Oscar Producing Legend'],
    causes: [
      'you killed their package deal by demanding a rewrite',
      'they lowballed your quote and you walked',
      'a shared project\u2019s credit arbitration went your way',
      'they spread a rumor you were "difficult on set"',
    ],
    strikes: [
      'quietly buried your film\u2019s marketing budget in a spreadsheet',
      'attached a rival star to a script written for you',
      'told two studios you blow up schedules',
      'leaked your salary ask to a trade blog',
    ],
  },
  'Studio Executive': {
    careers: ['Development Assistant', 'Creative Executive', 'VP of Production', 'Senior VP of Production', 'Studio Chief', 'Legendary Studio Chief'],
    causes: [
      'you escalated a dispute over their cut of your film',
      'they shelved your labor-of-love project for tax reasons',
      'a streaming-window fight went public',
      'they renegotiated your deal worse after your last opening',
    ],
    strikes: [
      'moved your release date against a guaranteed rival opener',
      'pulled your film from 800 screens mid-run',
      'froze your project in "development" out of spite',
      'greenlit a competing script the same week as yours',
    ],
  },
  'Tech Billionaire': {
    careers: ['Startup Founder', 'Streaming Platform Founder', 'AI Studio Backer', 'Media Conglomerate Owner', 'Streaming Empire Founder', 'Trillion-Dollar Visionary'],
    causes: [
      'a bidding war for a studio lot got personal',
      'their algorithm buried your content after a keynote joke',
      'they poached your creative partner with a mega-deal',
      'a leaked email called you "legacy media"',
    ],
    strikes: [
      'tweaked the recommendation algorithm to bury your title art',
      'outbid your production company on a prized IP package',
      'joked about "actors of the past" at a product launch',
      'bought the theater chain hosting your premiere',
    ],
  },
  'Pop Star': {
    careers: ['Viral Sensation', 'Charting Artist', 'Arena Tour Headliner', 'Global Stadium Act', 'Billboard #1 Artist', 'Century-Defining Icon'],
    causes: [
      'you both claimed the same red-carpet endorsement',
      'their fans brigaded your movie\u2019s review scores',
      'a leaked DM made a collaboration impossible',
      'you got the Super Bowl slot they campaigned for',
    ],
    strikes: [
      'released a diss lyric with your name beeped but obvious',
      'wore a parody of your film\u2019s costume to the Met Gala',
      'had their fan army review-bomb your trailer',
      'posted (and deleted) a meme at your expense',
    ],
  },
};

const STRIKE_HEADLINES = [
  'TMZ: {R} escalates the feud \u2014 {detail}',
  'Page Six: {R} turns up the heat \u2014 {detail}',
  'PopCrave: {R} stirs the pot again \u2014 {detail}',
  'Variety: Tension rises as {R} {detail}',
];

const WIN_HEADLINES = [
  'Hollywood Reporter: {P} scores a decisive win over {R}!',
  'Deadline: {P} just won the room \u2014 {R} silent after defeat',
  ' Variety Exclusive: {P} takes the round against {R}',
  'Entertainment Tonight: {P} humbles {R} in their long-running feud',
];

const LOSS_HEADLINES = [
  'TMZ: Ouch \u2014 {P} takes the L as {R} wins the round',
  'Page Six: {R} gets the last laugh against {P}',
  'PopCrave: {P} stumbles \u2014 {R} claims victory this round',
  'Deadline: {R} walks away victorious against {P}',
];

// ---------------------------------------------------------------------------
// CORE HELPERS
// ---------------------------------------------------------------------------

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Player's REAL power block, live from the save file. */
export function getPlayerPower(player: Player, bestGross: number): RivalPower {
  let followers = 0;
  try {
    const soc = SocialsService.getState();
    followers = Object.values(soc?.followers || {}).reduce((a, b) => a + (b || 0), 0);
  } catch {
    followers = 0;
  }
  return {
    fame: Math.max(0, player.fameXp || 0),
    fans: Math.max(0, player.fans || 0),
    followers,
    boxOffice: Math.max(0, bestGross || 0),
    awards: Math.max(0, player.awardsWon || 0),
  };
}

const HEAT_BANDS: Array<{ min: number; level: RivalryLevel }> = [
  { min: 90, level: 'Legendary Rival' },
  { min: 70, level: 'Arch Rival' },
  { min: 50, level: 'Feud' },
  { min: 30, level: 'Rival' },
  { min: 15, level: 'Tension' },
  { min: 0, level: 'Calm' },
];

export function scoreToHeat(score: number): RivalryLevel {
  const s = Math.min(100, Math.max(0, Math.round(score)));
  for (const b of HEAT_BANDS) if (s >= b.min) return b.level;
  return 'Calm';
}

export function heatIndex(level: RivalryLevel): number {
  return HEAT_BANDS.findIndex((b) => b.level === level);
}

function clampOdds(o: number, lo = 0.15, hi = 0.85): number {
  return Math.min(hi, Math.max(lo, o));
}

function fmtM(n: number): string {
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}K`;
  return `$${Math.round(n)}`;
}

function fmtN(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return `${Math.round(n)}`;
}

/** Career tier index (0-5) from the player's REAL fame XP. */
function careerTier(fameXp: number): number {
  if (fameXp >= 20000) return 5;
  if (fameXp >= 12000) return 4;
  if (fameXp >= 5000) return 3;
  if (fameXp >= 2000) return 2;
  if (fameXp >= 600) return 1;
  return 0;
}

// ---------------------------------------------------------------------------
// RIVAL SPAWNING — power locked relative to the player's real stats
// ---------------------------------------------------------------------------

function generateName(taken: Set<string>): { first: string; last: string } {
  for (let t = 0; t < 200; t++) {
    const first = pick(FIRST_NAMES);
    const last = pick(LAST_NAMES);
    if (!taken.has(`${first} ${last}`)) return { first, last };
  }
  return { first: pick(FIRST_NAMES), last: `${pick(LAST_NAMES)} ${romanize(1 + Math.floor(Math.random() * 50))}` };
}

function romanize(n: number): string {
  const map: Array<[number, string]> = [[50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']];
  let out = '';
  let v = n;
  for (const [val, sym] of map) while (v >= val) { out += sym; v -= val; }
  return out || 'I';
}

/**
 * Spawn a rival whose stats are locked to a competitive band around the
 * player's real numbers (0.6x - 1.5x). A nobody gets indie rivals; a legend
 * gets legends. The block is stored on the record and never re-rolled.
 */
export function spawnRival(player: Player, existing: RivalryNPC[], bestGross: number, provoked: boolean): RivalryNPC {
  const taken = new Set(existing.map((r) => r.name));
  const { first, last } = generateName(taken);
  const role = pick(Object.keys(ROLE_ARCHETYPES) as RivalRole[]);
  const arch = ROLE_ARCHETYPES[role];
  const tier = careerTier(player.fameXp || 0);
  // Career sits at the player's tier or one above — never a nobody fighting a god.
  const career = arch.careers[Math.min(arch.careers.length - 1, tier + (Math.random() < 0.35 ? 1 : 0))];

  const pp = getPlayerPower(player, bestGross);
  const scale = (v: number, lo: number, hi: number) => Math.max(1, Math.round(v * rand(lo, hi)));
  const power: RivalPower = {
    fame: scale(Math.max(pp.fame, 400), 0.6, 1.5),
    fans: scale(Math.max(pp.fans, 5000), 0.6, 1.5),
    followers: scale(Math.max(pp.followers, 3000), 0.6, 1.5),
    boxOffice: bestGross > 0 ? scale(bestGross, 0.6, 1.5) : Math.round(rand(2, 40) * 1_000_000),
    awards: Math.max(0, Math.round((pp.awards + (Math.random() < 0.5 ? 1 : 0)) * rand(0.5, 1.6))),
  };

  const startScore = provoked ? 40 : 35;
  const cause = pick(arch.causes);
  const hashtag = `#${first}${last.replace(/[^A-Za-z]/g, '')}Vs${(player.lastName || 'Player').replace(/[^A-Za-z]/g, '')}`;

  const rival: RivalryNPC = {
    id: `rival_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name: `${first} ${last}`,
    role,
    avatarUrl: portraitForName(`${first} ${last}`, `${first} ${last}`),
    relationshipLevel: 'Tension',
    heatLevel: 'Tension',
    rivalryScore: startScore,
    cause,
    weekStarted: player.dateWeek,
    yearStarted: player.dateYear,
    career,
    moviesTogether: [],
    awardsCompared: { playerWon: 0, rivalWon: 0 },
    socialMediaActivity: {
      followersCount: power.followers,
      sentiment: provoked ? 'Aggressive' : 'Passive-Aggressive',
      trendingHashtag: hashtag,
    },
    timeline: [
      {
        id: `tl_${Date.now()}_0`,
        week: player.dateWeek,
        year: player.dateYear,
        eventText: provoked
          ? `You publicly challenged ${first} ${last} \u2014 feud sparked over ${cause}.`
          : `Feud sparked: ${first} ${last} (${career}) resents that ${cause}.`,
        category: 'General',
      },
    ],
    fansCount: power.fans,
    legalHistory: [],
    businessHistory: [],
    lastEventDescription: provoked
      ? `${first} ${last} accepted your public challenge on a Variety cover story.`
      : `${first} ${last} made subtle jabs on a podcast about your recent work.`,
    mediaHeadlines: [
      provoked
        ? `Variety Exclusive: ${first} ${last} accepts ${player.firstName} ${player.lastName}'s public challenge!`
        : `Hollywood Reporter: Tension brewing between ${first} ${last} and ${player.firstName} ${player.lastName}!`,
    ],
    directorSupport: 'Divided studio executives',
    studioReaction: 'Monitoring public sentiment',
    power,
    playerWins: 0,
    rivalWins: 0,
    draws: 0,
    nextStrikeWeek: (player.dateWeek || 1) + 3 + Math.floor(Math.random() * 3),
    lastEventWeek: player.dateWeek,
    resolved: false,
    personality: makePersonality(pick(Object.keys(PERSONALITY_DEFS) as RivalPersonalityKind[])),
    respect: 0, // set by ensureRivalry14 below from personality
    trashTalkCount: 0, respectMoves: 0,
    stolenRolesByPlayer: 0, stolenBrandsByPlayer: 0,
    stolenRolesByRival: 0, stolenBrandsByRival: 0,
    showdown: null, showdownsWon: 0, showdownsLost: 0, saidLines: [],
  };
  ensureRivalry14(rival, player, bestGross);
  ensureRace(rival, player);
  return rival;
}

/** Old-save migration: rivals created before the rebuild get a power block
 *  snapshotted from the player's CURRENT real stats. Runs once, then saved. */
export function ensureRivalPower(rival: RivalryNPC, player: Player, bestGross: number): RivalPower {
  if (rival.power) return rival.power;
  const pp = getPlayerPower(player, bestGross);
  const scale = (v: number, lo: number, hi: number) => Math.max(1, Math.round(v * rand(lo, hi)));
  const power: RivalPower = {
    fame: scale(Math.max(pp.fame, 400), 0.7, 1.3),
    fans: Math.max(rival.fansCount || 0, scale(Math.max(pp.fans, 5000), 0.7, 1.3)),
    followers: Math.max(rival.socialMediaActivity?.followersCount || 0, scale(Math.max(pp.followers, 3000), 0.7, 1.3)),
    boxOffice: bestGross > 0 ? scale(bestGross, 0.7, 1.3) : Math.round(rand(2, 40) * 1_000_000),
    awards: Math.max(rival.awardsCompared?.rivalWon || 0, Math.round(pp.awards * rand(0.6, 1.4))),
  };
  rival.power = power;
  return power;
}


// ---------------------------------------------------------------------------
// ROADMAP 14 — personalities, respect arc, stealing, showdowns, simulated
// rival careers, legacy verdict. Rival careers only move on real weekly
// ticks; nothing here runs on render.
// ---------------------------------------------------------------------------

export const absWeekOf = (week: number, year: number) => (year || 0) * 52 + (week || 0);

interface PersonalityDef {
  tagline: string;
  ranges: Record<'aggression'|'ego'|'respectfulness'|'volatility'|'workEthic'|'mediaSavvy', [number, number]>;
  trashLines: string[];    // their comeback when you trash-talk
  respectLines: string[];  // their response when you show respect
  stealStyle: string;
}

export const PERSONALITY_DEFS: Record<RivalPersonalityKind, PersonalityDef> = {
  'Ruthless': { tagline: 'Wins first, apologises never', ranges: { aggression:[80,98], ego:[70,95], respectfulness:[5,30], volatility:[40,70], workEthic:[60,90], mediaSavvy:[50,80] },
    trashLines: ['"Cute. Now check the opening numbers."','"I don\'t feud with opening acts."','"Say it again when your quote matches mine."'],
    respectLines: ['"Respect is earned at the box office. See you there."','"Flattery noted. It changes nothing."','"Keep your flowers. I\'ll take your slot."'],
    stealStyle: 'goes straight for your role and your brand deal in the same week' },
  'Showman': { tagline: 'Every feud is a press tour', ranges: { aggression:[55,85], ego:[80,98], respectfulness:[30,60], volatility:[60,90], workEthic:[45,75], mediaSavvy:[85,99] },
    trashLines: ['"Darling, I invented this headline."','"You\'re trending because of ME. You\'re welcome."','"Encore? The crowd only chants one name."'],
    respectLines: ['"Class recognises class. Now let\'s sell some tickets."','"A worthy rival makes the show bigger."','"Respect returned — on camera, obviously."'],
    stealStyle: 'steals the spotlight first, the contract second' },
  'Method Purist': { tagline: 'Craft over clout, always', ranges: { aggression:[25,55], ego:[40,70], respectfulness:[55,85], volatility:[20,45], workEthic:[80,99], mediaSavvy:[20,50] },
    trashLines: ['"I was in character for eight months. Your tweet took eight seconds."','"The work speaks. Yours is mumbling."','"Come back when you\'ve suffered for a role."'],
    respectLines: ['"You respect the craft. That matters more than the feud."','"Perhaps we are not so different."','"One day we should do a scene together. Properly."'],
    stealStyle: 'takes the prestige role you wanted, on merit' },
  'Corporate Shark': { tagline: 'Feuds are just hostile takeovers', ranges: { aggression:[65,90], ego:[50,80], respectfulness:[20,45], volatility:[30,55], workEthic:[70,95], mediaSavvy:[55,85] },
    trashLines: ['"My team has already drafted the response. And the lawsuit."','"Sentiment is down. Mine is a stock, yours is a mood."','"I bought the building your premiere is in."'],
    respectLines: ['"Professional. I can work with professional."','"Respect is a currency. I accept."','"Truce terms are negotiable. Everything is."'],
    stealStyle: 'outbids you in the boardroom before you hear about it' },
  'Beloved Veteran': { tagline: 'Thirty years in, still the standard', ranges: { aggression:[15,40], ego:[25,55], respectfulness:[75,98], volatility:[10,35], workEthic:[55,85], mediaSavvy:[60,90] },
    trashLines: ['"Kid, I\'ve buried better feuds than this."','"When you\'ve done thirty years, then we\'ll talk."','"The audience remembers. That\'s the whole game."'],
    respectLines: ['"That\'s how it\'s done. You\'ll go far."','"Rivals keep each other sharp. Thank you."','"One day they\'ll compare the next kid to you."'],
    stealStyle: 'rarely steals — studios simply offer them your part first' },
  'Chaos Agent': { tagline: 'Unpredictable is the brand', ranges: { aggression:[70,99], ego:[60,95], respectfulness:[10,40], volatility:[85,99], workEthic:[25,60], mediaSavvy:[70,98] },
    trashLines: ['"LOL. Anyway, watch my story at midnight."','"You planned that post. I AM the post."','"Rules? Never met them."'],
    respectLines: ['"Wait, are we friends now? Boring. Kidding. Maybe."','"Respect?? Plot twist!"','"Fine. Truce until I get bored."'],
    stealStyle: 'steals whatever is shiny that week, role or brand' },
  'Quiet Assassin': { tagline: 'Says nothing, takes everything', ranges: { aggression:[50,80], ego:[30,60], respectfulness:[45,75], volatility:[15,40], workEthic:[75,98], mediaSavvy:[35,65] },
    trashLines: ['"…"','"Noted."','"See you at the premiere. Mine."'],
    respectLines: ['"Acknowledged. And returned."','"You fight clean. Rare."','"No words needed. We understand each other."'],
    stealStyle: 'quietly signs your target role before trades notice' },
  'Legacy Guardian': { tagline: 'Protecting a name built over decades', ranges: { aggression:[35,65], ego:[55,85], respectfulness:[60,90], volatility:[20,50], workEthic:[60,90], mediaSavvy:[50,80] },
    trashLines: ['"Legacies aren\'t built on posts."','"History will sort us out."','"My name is on a building. Yours is on a hashtag."'],
    respectLines: ['"You understand what lasts. Good."','"Respect between eras — that\'s the real story."','"When I step back, the stage is yours to earn."'],
    stealStyle: 'defends their legacy slots — awards roles and heritage brands' },
};

function hashStr(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return Math.abs(h);
}

export function makePersonality(kind: RivalPersonalityKind, seed?: number): RivalPersonality {
  const def = PERSONALITY_DEFS[kind];
  const trait = (key: keyof PersonalityDef['ranges'], salt: number) => {
    const [lo, hi] = def.ranges[key];
    const t = seed === undefined ? Math.random() : ((seed >> salt) % 1000) / 1000;
    return Math.round(lo + t * (hi - lo));
  };
  return {
    kind, tagline: def.tagline,
    aggression: trait('aggression', 0), ego: trait('ego', 3),
    respectfulness: trait('respectfulness', 6), volatility: trait('volatility', 9),
    workEthic: trait('workEthic', 12), mediaSavvy: trait('mediaSavvy', 15),
  };
}

export function respectArcFor(respect: number): RivalRespectArc {
  if (respect >= 85) return "Legends' Circle";
  if (respect >= 65) return 'Mutual Respect';
  if (respect >= 45) return 'Professional';
  if (respect >= 25) return 'Grudging';
  return 'Hostile';
}

/** Salary quote implied by a power block (same shape as casting's default). */
export function quoteForPower(power: RivalPower): number {
  const famePart = 3000 * Math.pow(4, Math.min(5, Math.log10(1 + Math.max(0, power.fame))));
  const grossPart = Math.min(12_000_000, Math.max(0, power.boxOffice) * 0.02);
  const awardPart = Math.max(0, power.awards) * 400_000;
  return Math.min(35_000_000, Math.max(5_000, Math.round(famePart + grossPart + awardPart)));
}

export function playerQuote(player: Player, bestGross: number): number {
  return player.quote && player.quote > 0 ? player.quote : quoteForPower(getPlayerPower(player, bestGross));
}

const FILM_ADJ = ['Velvet','Midnight','Scarlet','Hollow','Golden','Silent','Burning','Paper','Iron','Glass','Electric','Fallen','Hidden','Crimson','Lonely','Savage'];
const FILM_NOUN = ['Empire','Confession','Harbor','Witness','Crown','Signal','Garden','Ledger','Mirage','Verdict','Static','Orchard','Monsoon','Archive','Lantern','Requiem'];

/**
 * Lazy deterministic migration for roadmap-14 fields. Old saves get a stable
 * personality from their name hash — never re-rolled on render.
 */
export function ensureRivalry14(rival: RivalryNPC, player: Player, bestGross: number): RivalryNPC {
  const power = ensureRivalPower(rival, player, bestGross);
  if (!rival.personality) {
    const seed = hashStr(`${rival.id}:${rival.name}`);
    const kinds = Object.keys(PERSONALITY_DEFS) as RivalPersonalityKind[];
    rival.personality = makePersonality(kinds[seed % kinds.length], seed);
  }
  if (rival.respect === undefined || rival.respect === 0) {
    rival.respect = Math.round(10 + rival.personality.respectfulness * 0.45);
  }
  rival.respectArc = respectArcFor(rival.respect);
  rival.trashTalkCount = rival.trashTalkCount || 0;
  rival.respectMoves = rival.respectMoves || 0;
  rival.stolenRolesByPlayer = rival.stolenRolesByPlayer || 0;
  rival.stolenBrandsByPlayer = rival.stolenBrandsByPlayer || 0;
  rival.stolenRolesByRival = rival.stolenRolesByRival || 0;
  rival.stolenBrandsByRival = rival.stolenBrandsByRival || 0;
  rival.showdownsWon = rival.showdownsWon || 0;
  rival.showdownsLost = rival.showdownsLost || 0;
  rival.saidLines = rival.saidLines || [];
  const abs = absWeekOf(player.dateWeek || 1, player.dateYear || 2026);
  if (!rival.nextStealWeek) {
    rival.nextStealWeek = abs + Math.max(4, Math.round(14 - rival.personality.aggression / 10));
  }
  if (!rival.careerSim) {
    const films = Math.max(2, Math.min(30, Math.round(power.fame / 1200) + 3));
    rival.careerSim = {
      filmsReleased: films,
      hits: Math.round(films * 0.35),
      flops: Math.round(films * 0.25),
      totalGross: Math.round(power.boxOffice * (1 + films * 0.45)),
      quote: quoteForPower(power),
      momentum: Math.round((rival.personality.workEthic - 55) / 2),
      status: power.fame >= 5000 ? 'Peak' : 'Rising',
      nextReleaseWeek: abs + Math.max(6, Math.round(30 - rival.personality.workEthic / 4)),
    };
  }
  ensureRace(rival, player);
  return rival;
}

function pickFreshLine(rival: RivalryNPC, lines: string[]): string {
  const said = new Set(rival.saidLines || []);
  const fresh = lines.filter((l) => !said.has(l));
  const line = fresh.length ? pick(fresh) : pick(lines);
  rival.saidLines = [...(rival.saidLines || []), line].slice(-24);
  return line;
}

export interface HeadToHeadRow { label: string; you: number; them: number; leader: 'you' | 'them' | 'tied'; }
export interface HeadToHead { rows: HeadToHeadRow[]; youLead: number; themLead: number; overall: 'you' | 'them' | 'tied'; }

export function getHeadToHead(player: Player, rival: RivalryNPC, bestGross: number): HeadToHead {
  ensureRivalry14(rival, player, bestGross);
  const pp = getPlayerPower(player, bestGross);
  const rp = rival.power!;
  const raw: Array<[string, number, number]> = [
    ['Fame XP', pp.fame, rp.fame],
    ['Fans', pp.fans, rp.fans],
    ['Social Followers', pp.followers, rp.followers],
    ['Best Box Office', pp.boxOffice, rp.boxOffice],
    ['Awards Won', pp.awards, rp.awards],
    ['Salary Quote', playerQuote(player, bestGross), rival.careerSim!.quote],
    ['Films Released', player.moviesCompleted || 0, rival.careerSim!.filmsReleased],
    ['Head-to-Head Wins', rival.playerWins || 0, rival.rivalWins || 0],
  ];
  const rows = raw.map(([label, you, them]) => ({
    label, you, them,
    leader: (you === them ? 'tied' : you > them ? 'you' : 'them') as HeadToHeadRow['leader'],
  }));
  const youLead = rows.filter((r) => r.leader === 'you').length;
  const themLead = rows.filter((r) => r.leader === 'them').length;
  return { rows, youLead, themLead, overall: youLead === themLead ? 'tied' : youLead > themLead ? 'you' : 'them' };
}

/** Legacy points + verdict. Provisional live, finalized on resolution/retirement. */
export function computeLegacyVerdict(player: Player, rival: RivalryNPC, bestGross: number, finalized = false): RivalLegacyVerdict {
  ensureRivalry14(rival, player, bestGross);
  const pp = getPlayerPower(player, bestGross);
  const rp = rival.power!;
  const logPts = (v: number, w: number) => Math.log10(1 + Math.max(0, v)) * w;
  const respectBonus = (rival.respect || 0) >= 65 ? 6 : (rival.respect || 0) >= 45 ? 3 : 0;
  const playerPoints = Math.round(
    logPts(pp.fame, 6) + logPts(pp.fans, 4) + logPts(pp.followers, 3) + logPts(pp.boxOffice, 5)
    + pp.awards * 8 + (player.moviesCompleted || 0) * 1.5
    + (rival.playerWins || 0) * 4 - (rival.rivalWins || 0) * 2
    + ((rival.stolenRolesByPlayer || 0) + (rival.stolenBrandsByPlayer || 0)) * 3
    - ((rival.stolenRolesByRival || 0) + (rival.stolenBrandsByRival || 0)) * 2
    + ((rival.showdownsWon || 0) - (rival.showdownsLost || 0)) * 5 + respectBonus
  );
  const rivalPoints = Math.round(
    logPts(rp.fame, 6) + logPts(rp.fans, 4) + logPts(rp.followers, 3) + logPts(rp.boxOffice, 5)
    + rp.awards * 8 + rival.careerSim!.filmsReleased * 1.5 + logPts(rival.careerSim!.totalGross, 2)
    + (rival.rivalWins || 0) * 4 - (rival.playerWins || 0) * 2
    + ((rival.stolenRolesByRival || 0) + (rival.stolenBrandsByRival || 0)) * 3
    - ((rival.stolenRolesByPlayer || 0) + (rival.stolenBrandsByPlayer || 0)) * 2
    + ((rival.showdownsLost || 0) - (rival.showdownsWon || 0)) * 5 + respectBonus
  );
  const diff = playerPoints - rivalPoints;
  const arc = rival.respectArc || 'Hostile';
  const verdict =
    Math.abs(diff) <= 4
      ? (arc === 'Mutual Respect' || arc === "Legends' Circle" ? 'Dead Heat — Legends Both' : 'Dead Heat — Unfinished Business')
      : diff > 18 ? 'You Own This Era'
      : diff > 4 ? 'You Edge The Legacy'
      : diff < -18 ? `${rival.name} Owns This Era`
      : `${rival.name} Edges The Legacy`;
  const lines = [
    `Record ${rival.playerWins || 0}-${rival.rivalWins || 0}-${rival.draws || 0}, showdowns ${rival.showdownsWon || 0}-${rival.showdownsLost || 0}`,
    `Awards ${pp.awards} vs ${rp.awards} • Best gross ${fmtM(pp.boxOffice)} vs ${fmtM(rp.boxOffice)}`,
    `Quote ${fmtM(playerQuote(player, bestGross))} vs ${fmtM(rival.careerSim!.quote)} • Respect arc: ${arc} (${Math.round(rival.respect || 0)}/100)`,
    `Stolen — roles/brands you took ${(rival.stolenRolesByPlayer || 0) + (rival.stolenBrandsByPlayer || 0)}, they took ${(rival.stolenRolesByRival || 0) + (rival.stolenBrandsByRival || 0)}`,
  ];
  return { playerPoints, rivalPoints, verdict, lines, finalized, week: player.dateWeek, year: player.dateYear };
}

function finalizeLegacy(player: Player, rival: RivalryNPC, bestGross: number): void {
  rival.legacyVerdict = computeLegacyVerdict(player, rival, bestGross, true);
}

// ---------------------------------------------------------------------------
// ACTIONS — resolved against real stats, odds shown to the player
// ---------------------------------------------------------------------------

export type RivalryActionType =
  | 'TRUCE_SUMMIT'
  | 'SOCIAL_CLAPBACK'
  | 'LEAKED_SCOOP'
  | 'AWARD_LOBBY'
  | 'BOX_OFFICE_SHOWDOWN'
  | 'CEASE_DESIST'
  | 'TRASH_TALK'
  | 'SHOW_RESPECT'
  | 'STEAL_ROLE'
  | 'STEAL_BRAND'
  | 'SCHEDULE_SHOWDOWN';

export interface RivalryActionMeta {
  type: RivalryActionType;
  emoji: string;
  label: string;
  cost: number;
  blurb: string;
  category: 'Peace' | 'Social Media' | 'Business' | 'Award' | 'Legal';
  /** null = no roll (guaranteed), otherwise 0..1 win probability. */
  accent: string; // tailwind accent classes for the card
}

export const RIVALRY_ACTIONS: RivalryActionMeta[] = [
  {
    type: 'SOCIAL_CLAPBACK',
    emoji: '\u{1F4F1}',
    label: 'Viral Clapback',
    cost: 15000,
    blurb: 'Win the internet for a week. Odds scale with your REAL total social followers vs theirs.',
    category: 'Social Media',
    accent: 'sky',
  },
  {
    type: 'BOX_OFFICE_SHOWDOWN',
    emoji: '\u{1F37F}',
    label: 'Box Office Showdown',
    cost: 100000,
    blurb: 'Head-to-head opening battle. Uses your best REAL worldwide gross vs their star power.',
    category: 'Business',
    accent: 'red',
  },
  {
    type: 'AWARD_LOBBY',
    emoji: '\u{1F3C5}',
    label: 'Awards Season Lobby',
    cost: 40000,
    blurb: 'Campaign the voters. Requires at least 1 real award won; critic reputation tips the scale.',
    category: 'Award',
    accent: 'amber',
  },
  {
    type: 'LEAKED_SCOOP',
    emoji: '\u{1F4F0}',
    label: 'Leaked Studio Memo',
    cost: 30000,
    blurb: 'Feed a damaging memo to the trades. Industry respect raises your odds \u2014 but leaks can backfire.',
    category: 'Business',
    accent: 'orange',
  },
  {
    type: 'CEASE_DESIST',
    emoji: '\u2696\uFE0F',
    label: 'Cease & Desist',
    cost: 75000,
    blurb: 'Elite trial attorneys, LA Superior Court. Big win potential, big heat, no takebacks.',
    category: 'Legal',
    accent: 'purple',
  },
  {
    type: 'TRASH_TALK',
    emoji: '\u{1F5E3}\uFE0F',
    label: 'Trash Talk',
    cost: 5000,
    blurb: 'Public shots, personality vs personality. Their ego is the target \u2014 heat up, respect down.',
    category: 'Social Media',
    accent: 'orange',
  },
  {
    type: 'SHOW_RESPECT',
    emoji: '\u{1F91C}',
    label: 'Show Respect',
    cost: 5000,
    blurb: 'Praise them publicly / defend them in the press. Builds the respect arc toward Mutual Respect.',
    category: 'Peace',
    accent: 'emerald',
  },
  {
    type: 'STEAL_ROLE',
    emoji: '\u{1F3AD}',
    label: 'Steal Their Role',
    cost: 60000,
    blurb: 'Poach the lead role they are circling. Win a signing advance at your quote; lose and they book it.',
    category: 'Business',
    accent: 'red',
  },
  {
    type: 'STEAL_BRAND',
    emoji: '\u{1F4BC}',
    label: 'Steal Their Brand Deal',
    cost: 40000,
    blurb: 'Category exclusivity war: take their endorsement slot. Win the fee; lose and they sign instead.',
    category: 'Business',
    accent: 'sky',
  },
  {
    type: 'SCHEDULE_SHOWDOWN',
    emoji: '\u{1F3DF}\uFE0F',
    label: 'Call A Showdown',
    cost: 75000,
    blurb: 'Lock a dated head-to-head (opening / awards / social war) resolving in 3 weeks on real stats then.',
    category: 'Business',
    accent: 'purple',
  },
  {
    type: 'TRUCE_SUMMIT',
    emoji: '\u{1F91D}',
    label: 'Chateau Marmont Truce',
    cost: 50000,
    blurb: 'Confidential dinner to de-escalate. Only after the feud has simmered 4+ weeks. Always cools heat.',
    category: 'Peace',
    accent: 'emerald',
  },
];

export function getActionMeta(type: RivalryActionType): RivalryActionMeta {
  return RIVALRY_ACTIONS.find((a) => a.type === type) || RIVALRY_ACTIONS[0];
}

/**
 * Win odds (0..1) for every action, from the player's REAL stat block vs the
 * rival's locked power. Displayed live in the UI \u2014 nothing hidden.
 */
export function computeActionOdds(
  playerPower: RivalPower,
  rivalPower: RivalPower,
  type: RivalryActionType,
  extra: { criticRep?: number; industryRespect?: number; netWorth?: number; personality?: RivalPersonality; respect?: number }
): number {
  switch (type) {
    case 'SOCIAL_CLAPBACK':
      return clampOdds(playerPower.followers / (playerPower.followers + rivalPower.followers + 1));
    case 'BOX_OFFICE_SHOWDOWN':
      return clampOdds(playerPower.boxOffice / (playerPower.boxOffice + rivalPower.boxOffice + 1));
    case 'AWARD_LOBBY': {
      const awardEdge = 0.5 + 0.07 * (playerPower.awards - rivalPower.awards) + 0.003 * ((extra.criticRep ?? 50) - 50);
      return clampOdds(awardEdge);
    }
    case 'LEAKED_SCOOP':
      return clampOdds(0.52 + 0.004 * ((extra.industryRespect ?? 50) - 50), 0.25, 0.8);
    case 'CEASE_DESIST':
      return clampOdds(0.58 + 0.003 * ((extra.industryRespect ?? 50) - 50) + 0.00000002 * (extra.netWorth || 0), 0.4, 0.85);
    case 'TRUCE_SUMMIT':
      return 1; // guaranteed, gated by feud age instead
    case 'TRASH_TALK': {
      const ratio = playerPower.followers / (playerPower.followers + rivalPower.followers + 1);
      const egoEdge = ((extra.personality?.ego ?? 60) - 50) / 250; // big ego = easier to rattle
      return clampOdds(0.25 + 0.55 * ratio + egoEdge, 0.15, 0.9);
    }
    case 'SHOW_RESPECT':
      return clampOdds(0.3 + ((extra.personality?.respectfulness ?? 50) / 100) * 0.65, 0.25, 0.97);
    case 'STEAL_ROLE': {
      const you = playerPower.fame + playerPower.awards * 1500;
      const them = rivalPower.fame + rivalPower.awards * 1500;
      return clampOdds(you / (you + them + 1), 0.12, 0.88);
    }
    case 'STEAL_BRAND': {
      const you = playerPower.followers + playerPower.fans * 0.5;
      const them = rivalPower.followers + rivalPower.fans * 0.5;
      return clampOdds(you / (you + them + 1), 0.12, 0.88);
    }
    case 'SCHEDULE_SHOWDOWN':
      return 1; // scheduling is guaranteed; resolution rolls in 3 weeks
  }
}

/** Why an action can't run right now (cooldown / missing real prerequisites). */
export function getActionLock(
  rival: RivalryNPC,
  type: RivalryActionType,
  playerPower: RivalPower,
  currentWeek: number
): string | null {
  if (rival.resolved) return 'Feud resolved';
  if ((rival.cooldownUntilWeek || 0) > currentWeek) return `Cooling down until W${rival.cooldownUntilWeek}`;
  const age = currentWeek - (rival.weekStarted || currentWeek);
  if (type === 'TRUCE_SUMMIT') {
    if (age < 4) return `Needs feud age 4+ wks (now ${age})`;
    if ((rival.rivalryScore || 0) < 15) return 'Feud already cold';
  }
  if (type === 'BOX_OFFICE_SHOWDOWN' && playerPower.boxOffice <= 0) return 'Release a movie first';
  if (type === 'AWARD_LOBBY' && playerPower.awards < 1) return 'Win an award first';
  if (type === 'STEAL_ROLE' && playerPower.fame < 300) return 'Needs 300+ Fame XP to be castable';
  if (type === 'STEAL_BRAND' && playerPower.fans < 1000 && playerPower.followers < 1000) return 'Brands need 1K+ fans/followers';
  if (type === 'SCHEDULE_SHOWDOWN') {
    if (rival.showdown && !rival.showdown.resolved) return `Showdown already set (${rival.showdown.kind})`;
    if ((rival.rivalryScore || 0) < 15) return 'Feud too cold for a showdown';
  }
  if (type === 'SHOW_RESPECT' && (rival.respect || 0) >= 97) return "Already Legends' Circle";
  return null;
}

export interface RivalryActionResult {
  ok: boolean;
  message: string;
  state: EmpireFullState;
  fansDelta: number;
  fameXpDelta: number;
  repDelta: number;
  moneyDelta?: number; // signing/brand fees credited to the player by caller
}

function headline(template: string, player: Player, rival: RivalryNPC): string {
  return template.replace('{P}', `${player.firstName} ${player.lastName}`).replace('{R}', rival.name);
}

function fileInsiderStory(
  player: Player,
  rival: RivalryNPC,
  category: Parameters<typeof HollywoodInsiderService.fileStory>[0]['category'],
  headlineText: string,
  sub: string,
  source: string
): void {
  try {
    HollywoodInsiderService.fileStory({
      category,
      headline: headlineText,
      sub,
      source,
      entities: { actorName: rival.name, studioName: undefined, movieTitle: undefined, grossAmount: undefined },
      week: player.dateWeek,
      year: player.dateYear,
      breaking: true,
    });
  } catch {
    // Insider is a bonus layer \u2014 never break the rivalry action on it
  }
}

/** Fame XP reward, heat-weighted and slow-burn by design. */
function fameReward(action: RivalryActionType, rival: RivalryNPC): number {
  const base: Record<RivalryActionType, number> = {
    SOCIAL_CLAPBACK: 60,
    LEAKED_SCOOP: 90,
    AWARD_LOBBY: 130,
    BOX_OFFICE_SHOWDOWN: 220,
    CEASE_DESIST: 170,
    TRUCE_SUMMIT: 30,
    TRASH_TALK: 45,
    SHOW_RESPECT: 35,
    STEAL_ROLE: 160,
    STEAL_BRAND: 110,
    SCHEDULE_SHOWDOWN: 50,
  };
  const hi = heatIndex(rival.heatLevel);
  const mult = 0.6 + 0.2 * Math.max(0, hi); // Tension 0.6x \u2192 Legendary 1.6x
  // Slow-burn: returned value is PAID fame (labels quote it verbatim).
  return scaleFameXp(Math.round(base[action] * mult * rand(0.85, 1.2)));
}

function fanGain(player: Player, rival: RivalryNPC): number {
  const base = player.fans > 0 ? Math.round(player.fans * rand(0.015, 0.03)) : Math.round(rand(200, 600));
  const hi = heatIndex(rival.heatLevel);
  return Math.max(base, Math.round(base * (0.7 + 0.15 * Math.max(0, hi))));
}

/**
 * Execute a strategic action against a rival. All costs are real money, all
 * outcomes roll against odds computed from real stats, and every result writes
 * a permanent timeline event + trade headline.
 */
export function executeRivalryAction(
  state: EmpireFullState,
  player: Player,
  rivalId: string,
  type: RivalryActionType,
  bestGross: number
): RivalryActionResult {
  const rival = state.rivalries.find((r) => r.id === rivalId);
  if (!rival) return { ok: false, message: 'Rival not found.', state, fansDelta: 0, fameXpDelta: 0, repDelta: 0 };

  const meta = getActionMeta(type);
  const pp = getPlayerPower(player, bestGross);
  ensureRivalry14(rival, player, bestGross);
  const rp = rival.power!;

  if (player.money < meta.cost) {
    return { ok: false, message: `Insufficient funds \u2014 ${meta.label} costs ${fmtM(meta.cost)}.`, state, fansDelta: 0, fameXpDelta: 0, repDelta: 0 };
  }
  const lock = getActionLock(rival, type, pp, player.dateWeek);
  if (lock) {
    return { ok: false, message: `${meta.label} locked: ${lock}.`, state, fansDelta: 0, fameXpDelta: 0, repDelta: 0 };
  }

  player.money -= meta.cost;
  const next: EmpireFullState = { ...state, rivalries: state.rivalries.map((r) => (r.id === rivalId ? { ...r } : r)) };
  const rv = next.rivalries.find((r) => r.id === rivalId)!;

  let fansDelta = 0;
  let fameXpDelta = 0;
  let repDelta = 0;
  let moneyDelta = 0;
  let eventText = '';
  let headlineText = '';
  let resultLabel = '';

  if (type === 'TRUCE_SUMMIT') {
    const prev = rv.rivalryScore || 0;
    rv.rivalryScore = Math.max(0, prev - 20 - Math.floor(Math.random() * 8));
    rv.heatLevel = scoreToHeat(rv.rivalryScore);
    rv.relationshipLevel = rv.heatLevel;
    rv.peaceProposed = true;
    fameXpDelta = fameReward(type, rv);
    eventText = `Hosted a private peace summit at Chateau Marmont with ${rv.name}. Public truce declared.`;
    headlineText = headline('TMZ: {P} and {R} spotted sharing a peace toast at Chateau Marmont', player, rv);
    resultLabel = `\u{1F91D} TRUCE HOLDING \u2014 heat down ${prev - rv.rivalryScore} points. +${fameXpDelta} Fame XP for classing it up.`;
    if (rv.rivalryScore <= 5) {
      rv.resolved = true;
      rv.resolution = 'Peace brokered at Chateau Marmont.';
      rv.respect = Math.min(100, (rv.respect || 0) + 12);
      rv.respectArc = respectArcFor(rv.respect);
      finalizeLegacy(player, rv, bestGross);
      resultLabel += ' The feud is RESOLVED.';
    }
  } else if (['TRASH_TALK','SHOW_RESPECT','STEAL_ROLE','STEAL_BRAND','SCHEDULE_SHOWDOWN'].includes(type)) {
    ensureRivalry14(rv, player, bestGross);
    const pers = rv.personality!;
    const def = PERSONALITY_DEFS[pers.kind];
    const odds = computeActionOdds(pp, rp, type, {
      criticRep: player.criticReputation, industryRespect: player.industryRespect,
      netWorth: player.netWorth, personality: pers, respect: rv.respect,
    });
    const won = Math.random() < odds;
    const bumpHeat = (d: number) => {
      rv.rivalryScore = Math.min(100, Math.max(0, (rv.rivalryScore || 0) + d));
      rv.heatLevel = scoreToHeat(rv.rivalryScore);
      rv.relationshipLevel = rv.heatLevel;
    };
    const bumpRespect = (d: number) => {
      const before = rv.respectArc;
      rv.respect = Math.min(100, Math.max(0, (rv.respect || 0) + d));
      rv.respectArc = respectArcFor(rv.respect);
      return before !== rv.respectArc ? rv.respectArc : null;
    };

    if (type === 'TRASH_TALK') {
      rv.trashTalkCount = (rv.trashTalkCount || 0) + 1;
      const comeback = pickFreshLine(rv, def.trashLines);
      if (won) {
        rv.playerWins = (rv.playerWins || 0) + 1;
        fansDelta = Math.round(fanGain(player, rv) * 0.6);
        fameXpDelta = fameReward(type, rv);
        eventText = `Trash-talked ${rv.name} (${pers.kind}) and won the exchange. Their comeback: ${comeback}`;
        headlineText = headline('PopCrave: {P} cooks {R} in public — the timeline has chosen a side', player, rv);
        resultLabel = `🗣️ TRASH TALK LANDED — +${fmtN(fansDelta)} fans, +${fameXpDelta} XP. ${rv.name}: ${comeback}`;
      } else {
        rv.rivalWins = (rv.rivalWins || 0) + 1;
        repDelta = -1;
        eventText = `Trash-talked ${rv.name} (${pers.kind}) and got cooked back: ${comeback}`;
        headlineText = headline('PopCrave: {R} ends {P} with one line', player, rv);
        resultLabel = `😬 OUT-TALKED — reputation -1. ${rv.name}: ${comeback}`;
      }
      bumpHeat(8); bumpRespect(-6);
    } else if (type === 'SHOW_RESPECT') {
      rv.respectMoves = (rv.respectMoves || 0) + 1;
      const line = pickFreshLine(rv, def.respectLines);
      if (won) {
        const arcUp = bumpRespect(6 + Math.round(pers.respectfulness / 10));
        bumpHeat(-6);
        fameXpDelta = fameReward(type, rv);
        repDelta = arcUp ? 1 : 0;
        eventText = `Showed ${rv.name} public respect. Their response: ${line} Respect arc: ${rv.respectArc}.`;
        headlineText = headline('Hollywood Reporter: {P} praises {R} — feud thaws into respect', player, rv);
        resultLabel = `🤜 RESPECT GIVEN — arc now ${rv.respectArc} (${Math.round(rv.respect || 0)}/100), +${fameXpDelta} XP${arcUp ? ', +1 rep' : ''}. ${rv.name}: ${line}`;
      } else {
        bumpRespect(2); bumpHeat(3);
        eventText = `Showed ${rv.name} respect; the ${pers.kind} mocked it: ${line}`;
        headlineText = headline('Page Six: {R} mocks {P}\'s olive branch', player, rv);
        resultLabel = `🙄 RESPECT MOCKED — small respect gain anyway. ${rv.name}: ${line}`;
      }
    } else if (type === 'STEAL_ROLE') {
      if (won) {
        rv.playerWins = (rv.playerWins || 0) + 1;
        rv.stolenRolesByPlayer = (rv.stolenRolesByPlayer || 0) + 1;
        moneyDelta = Math.round(playerQuote(player, bestGross) * 0.25);
        fameXpDelta = fameReward(type, rv);
        rv.careerSim!.momentum = Math.max(-50, rv.careerSim!.momentum - 12);
        rv.careerSim!.quote = Math.round(rv.careerSim!.quote * 0.95);
        eventText = `Stole the lead role ${rv.name} was circling — signing advance ${fmtM(moneyDelta)} at your quote.`;
        headlineText = headline('Deadline: {P} snatches the role {R} was circling!', player, rv);
        resultLabel = `🎭 ROLE STOLEN — +${fmtM(moneyDelta)} advance, +${fameXpDelta} XP. Their momentum craters.`;
        fileInsiderStory(player, rv, 'Industry News', headlineText, `Casting insiders say ${rv.name}'s camp is furious.`, 'Rivalry action: Steal Role');
      } else {
        rv.rivalWins = (rv.rivalWins || 0) + 1;
        rv.stolenRolesByRival = (rv.stolenRolesByRival || 0) + 1;
        repDelta = -1;
        rv.careerSim!.momentum = Math.min(50, rv.careerSim!.momentum + 12);
        rv.careerSim!.quote = Math.round(rv.careerSim!.quote * 1.08);
        eventText = `Went for ${rv.name}'s target role and lost — they booked it, quote up to ${fmtM(rv.careerSim!.quote)}.`;
        headlineText = headline('Deadline: {R} books the role over {P}', player, rv);
        resultLabel = `🎭 ROLE LOST — ${rv.name} books it, momentum surging. Reputation -1.`;
      }
      bumpHeat(10); bumpRespect(-4);
    } else if (type === 'STEAL_BRAND') {
      if (won) {
        rv.playerWins = (rv.playerWins || 0) + 1;
        rv.stolenBrandsByPlayer = (rv.stolenBrandsByPlayer || 0) + 1;
        moneyDelta = Math.min(2_000_000, Math.max(25_000, Math.round(pp.fans * 1.5 + pp.followers * 0.8)));
        fameXpDelta = fameReward(type, rv);
        rp.followers = Math.round(rp.followers * 0.98);
        eventText = `Took ${rv.name}'s brand category slot — exclusivity fee ${fmtM(moneyDelta)}.`;
        headlineText = headline('Adweek: {P} takes the endorsement slot from {R}', player, rv);
        resultLabel = `💼 BRAND STOLEN — +${fmtM(moneyDelta)} fee, +${fameXpDelta} XP. Category locked to you.`;
      } else {
        rv.rivalWins = (rv.rivalWins || 0) + 1;
        rv.stolenBrandsByRival = (rv.stolenBrandsByRival || 0) + 1;
        repDelta = -1;
        rv.careerSim!.momentum = Math.min(50, rv.careerSim!.momentum + 6);
        eventText = `Brand war lost — ${rv.name} signed the category deal instead.`;
        headlineText = headline('Adweek: {R} signs the deal {P} chased', player, rv);
        resultLabel = `💼 BRAND LOST — ${rv.name} signs, category locked against you. Reputation -1.`;
      }
      bumpHeat(8); bumpRespect(-3);
    } else { // SCHEDULE_SHOWDOWN
      const kinds: Array<NonNullable<RivalryNPC['showdown']>['kind']> = pp.boxOffice > 0
        ? ['Opening Weekend', 'Premiere Clash', 'Social War', ...(pp.awards > 0 ? ['Awards Night' as const] : [])]
        : ['Social War', 'Premiere Clash'];
      const kind = kinds[((rv.showdownsWon || 0) + (rv.showdownsLost || 0)) % kinds.length];
      const abs = absWeekOf(player.dateWeek || 1, player.dateYear || 2026);
      rv.showdown = { kind, scheduledWeek: abs, resolveWeek: abs + 3, hype: Math.round((rv.rivalryScore || 0) / 2) };
      fameXpDelta = fameReward(type, rv);
      eventText = `Called a ${kind} showdown with ${rv.name} — resolves in 3 weeks on the real numbers then.`;
      headlineText = headline(`Variety: IT'S ON — {P} vs {R}, ${kind} showdown set`, player, rv);
      resultLabel = `🏟️ SHOWDOWN SET — ${kind} in 3 weeks. Build your numbers; hype is already ${rv.showdown.hype}.`;
      fileInsiderStory(player, rv, 'Industry News', headlineText, `Three weeks of build-up. Winner takes the era narrative.`, 'Rivalry action: Showdown');
      bumpHeat(5);
    }
  } else {
    const odds = computeActionOdds(pp, rp, type, {
      criticRep: player.criticReputation,
      industryRespect: player.industryRespect,
      netWorth: player.netWorth,
    });
    const roll = Math.random();
    const isDraw = (type === 'BOX_OFFICE_SHOWDOWN' || type === 'SOCIAL_CLAPBACK') && Math.abs(odds - 0.5) < 0.04 && roll < 0.3;
    const won = !isDraw && roll < odds;

    if (type === 'SOCIAL_CLAPBACK') {
      if (isDraw) {
        rv.draws = (rv.draws || 0) + 1;
        eventText = `Clapback war with ${rv.name} ended in a draw \u2014 both posts trended, nobody blinked.`;
        headlineText = headline('PopCrave: {P} vs {R} \u2014 the internet calls it a draw', player, rv);
        resultLabel = '\u{1F937} DRAW \u2014 trended together, no winner. Heat holds.';
      } else if (won) {
        rv.playerWins = (rv.playerWins || 0) + 1;
        fansDelta = fanGain(player, rv);
        fameXpDelta = fameReward(type, rv);
        eventText = `Posted a viral clapback that flattened ${rv.name} \u2014 ${fmtN(fansDelta)} new fans poured in.`;
        headlineText = headline(pick(WIN_HEADLINES), player, rv);
        resultLabel = `\u{1F525} YOU WON THE INTERNET \u2014 +${fmtN(fansDelta)} fans, +${fameXpDelta} Fame XP.`;
        fileInsiderStory(player, rv, 'Social Media', headlineText, `${player.firstName} ${player.lastName}'s post out-performed ${rv.name}'s across every platform metric.`, 'Rivalry action: Viral Clapback');
      } else {
        rv.rivalWins = (rv.rivalWins || 0) + 1;
        repDelta = -1;
        eventText = `Your clapback against ${rv.name} flopped \u2014 ratio\u2019d within the hour.`;
        headlineText = headline(pick(LOSS_HEADLINES), player, rv);
        resultLabel = '\u{1F62A} OUT-CLAPPED \u2014 ratio\u2019d hard. Reputation -1.';
      }
    } else if (type === 'BOX_OFFICE_SHOWDOWN') {
      const yourGross = pp.boxOffice;
      const theirGross = Math.round(rp.boxOffice * rand(0.85, 1.15));
      if (isDraw) {
        rv.draws = (rv.draws || 0) + 1;
        eventText = `Showdown with ${rv.name} ended in a photo finish: ${fmtM(yourGross)} vs ${fmtM(theirGross)}.`;
        headlineText = headline('Box Office: Photo finish \u2014 {P} and {R} split the weekend', player, rv);
        resultLabel = `\u{1F396}\uFE0F DEAD HEAT \u2014 ${fmtM(yourGross)} vs ${fmtM(theirGross)}. Both camps claim victory.`;
      } else if (won) {
        rv.playerWins = (rv.playerWins || 0) + 1;
        fansDelta = fanGain(player, rv);
        fameXpDelta = fameReward(type, rv);
        repDelta = 1;
        eventText = `Box office showdown WON: your ${fmtM(yourGross)} beat ${rv.name}'s ${fmtM(theirGross)} opening.`;
        headlineText = headline('Hollywood Reporter: BOX OFFICE WAR \u2014 {P} destroys {R} head-to-head!', player, rv);
        resultLabel = `\u{1F3AF} SHOWDOWN WON \u2014 ${fmtM(yourGross)} vs ${fmtM(theirGross)}. +${fmtN(fansDelta)} fans, +${fameXpDelta} XP, +1 rep.`;
        fileInsiderStory(player, rv, 'Box Office', headlineText, `${fmtM(yourGross)} against ${fmtM(theirGross)} \u2014 analysts call it a career-defining weekend for ${player.lastName}.`, 'Rivalry action: Box Office Showdown');
      } else {
        rv.rivalWins = (rv.rivalWins || 0) + 1;
        repDelta = -2;
        eventText = `Box office showdown LOST: ${rv.name}'s ${fmtM(theirGross)} out-grossed your ${fmtM(yourGross)}.`;
        headlineText = headline('Box Office: {R} wins the weekend war against {P}', player, rv);
        resultLabel = `\u{1F480} SHOWDOWN LOST \u2014 ${fmtM(theirGross)} vs ${fmtM(yourGross)}. Reputation -2. Fans are asking questions.`;
        fileInsiderStory(player, rv, 'Box Office', headlineText, `${rv.name}'s ${fmtM(theirGross)} opening dwarfed ${player.lastName}'s ${fmtM(yourGross)} in the head-to-head.`, 'Rivalry action: Box Office Showdown');
      }
    } else if (type === 'AWARD_LOBBY') {
      if (won) {
        rv.playerWins = (rv.playerWins || 0) + 1;
        fameXpDelta = fameReward(type, rv);
        repDelta = 1;
        eventText = `Awards season lobby paid off \u2014 voters sided with you over ${rv.name} at the reception circuit.`;
        headlineText = headline('Variety: Awards voters side with {P} as {R} campaign crumbles', player, rv);
        resultLabel = `\u{1F3C6} LOBBY WON \u2014 +${fameXpDelta} Fame XP, +1 reputation.`;
        fileInsiderStory(player, rv, 'Awards', headlineText, `The reception circuit whispered, and the whispering favored ${player.lastName}.`, 'Rivalry action: Awards Season Lobby');
      } else {
        rv.rivalWins = (rv.rivalWins || 0) + 1;
        repDelta = -1;
        eventText = `Awards lobby backfired \u2014 ${rv.name} charmed the voters\u2019 brunch circuit instead.`;
        headlineText = headline('Variety: {R} sweeps the voters\u2019 brunch as {P} lobby stalls', player, rv);
        resultLabel = '\u{1F3C5}\u200D\u{1F3AB} OUT-LOBBIED \u2014 reputation -1.';
      }
    } else if (type === 'LEAKED_SCOOP') {
      if (won) {
        rv.playerWins = (rv.playerWins || 0) + 1;
        fameXpDelta = fameReward(type, rv);
        eventText = `Leaked a studio memo exposing ${rv.name}'s on-set friction \u2014 trades ran it front page.`;
        headlineText = headline('Deadline Exclusive: Leaked memo reveals studio friction involving {R}!', player, rv);
        resultLabel = `\u{1F4F0} SCOOP LANDED \u2014 +${fameXpDelta} Fame XP. ${rv.name} is furious.`;
        fileInsiderStory(player, rv, 'Scandals', headlineText, `A memo nobody was supposed to see \u2014 and now everyone has.`, 'Rivalry action: Leaked Studio Memo');
      } else {
        rv.rivalWins = (rv.rivalWins || 0) + 1;
        repDelta = -2;
        eventText = `The "leak" traced back to your publicist \u2014 ${rv.name} played the victim brilliantly.`;
        headlineText = headline('Page Six: Traced leak embarrasses {P} \u2014 {R} plays the victim', player, rv);
        resultLabel = '\u{1F4A5} LEAK TRACED \u2014 reputation -2. Sloppy.';
      }
    } else if (type === 'CEASE_DESIST') {
      if (won) {
        rv.playerWins = (rv.playerWins || 0) + 1;
        fansDelta = fanGain(player, rv);
        fameXpDelta = fameReward(type, rv);
        eventText = `Cease & desist upheld \u2014 ${rv.name} forced into a public correction and legal fees.`;
        headlineText = headline('Variety: {P} wins cease & desist order against {R}!', player, rv);
        resultLabel = `\u2696\uFE0F LEGAL VICTORY \u2014 +${fmtN(fansDelta)} fans, +${fameXpDelta} XP. ${rv.name} issues public correction.`;
        fileInsiderStory(player, rv, 'Legal News', headlineText, `LA Superior Court filings confirm the order; ${rv.name}'s camp declines comment.`, 'Rivalry action: Cease & Desist');
      } else {
        rv.rivalWins = (rv.rivalWins || 0) + 1;
        repDelta = -2;
        rv.legalHistory = [...(rv.legalHistory || []), `W${player.dateWeek} Y${player.dateYear}: your C&D dismissed \u2014 nuisance filing`];
        eventText = `Your cease & desist was dismissed as a nuisance filing \u2014 ${rv.name}'s lawyers humiliated yours.`;
        headlineText = headline('Legal News: {P}\u2019s lawsuit against {R} tossed by LA Superior Court', player, rv);
        resultLabel = '\u2696\uFE0F CASE DISMISSED \u2014 reputation -2, legal fees gone.';
      }
    }

    // Competitive actions push the score toward heat (win = press war, loss = grudge)
    const push = type === 'CEASE_DESIST' ? 18 : type === 'BOX_OFFICE_SHOWDOWN' ? 15 : 10;
    rv.rivalryScore = Math.min(100, Math.max(0, (rv.rivalryScore || 0) + push));
    rv.heatLevel = scoreToHeat(rv.rivalryScore);
    rv.relationshipLevel = rv.heatLevel;

    if (rv.heatLevel === 'Arch Rival' || rv.heatLevel === 'Legendary Rival') {
      fileInsiderStory(
        player, rv, 'Industry News',
        headline('Industry News: {P} vs {R} is now officially Hollywood\u2019s nastiest feud', player, rv),
        `Insiders brace for fallout as the rivalry reaches ${rv.heatLevel} status.`,
        'Rivalry escalation'
      );
    }
  }

  rv.timeline = [
    { id: `tl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, week: player.dateWeek, year: player.dateYear, eventText, category: meta.category },
    ...(rv.timeline || []),
  ].slice(0, 60);
  rv.mediaHeadlines = [headlineText, ...(rv.mediaHeadlines || [])].slice(0, 8);
  rv.lastEventDescription = eventText;
  rv.lastEventWeek = player.dateWeek;
  rv.cooldownUntilWeek = (player.dateWeek || 1) + (['STEAL_ROLE','STEAL_BRAND','SCHEDULE_SHOWDOWN'].includes(type) ? 4 : 2);
  rv.nextStrikeWeek = Math.max(rv.nextStrikeWeek || 0, (player.dateWeek || 1) + 2); // they retaliate after cooling
  if (fansDelta !== 0) rv.fansCount = Math.max(0, (rv.fansCount || 0) - Math.round(fansDelta * 0.5));
  if (type === 'AWARD_LOBBY' || type === 'BOX_OFFICE_SHOWDOWN') {
    rv.awardsCompared = {
      playerWon: (rv.playerWins || 0),
      rivalWon: (rv.rivalWins || 0),
    };
  }

  if (!rv.resolved) rv.legacyVerdict = computeLegacyVerdict(player, rv, bestGross, false);
  return { ok: true, message: resultLabel, state: next, fansDelta, fameXpDelta, repDelta, moneyDelta };
}

// ---------------------------------------------------------------------------
// WEEKLY TICK — feuds live between weeks (rivals strike, heat decays, resolves)
// ---------------------------------------------------------------------------

export interface RivalryWeekResult {
  logMessages: string[];
  fansDelta: number;
  fameXpDelta: number;
  repDelta: number;
  spawned: boolean;
}

/**
 * Real-time weekly processing. Called ONCE per advanceWeek from
 * EmpireService.processEndWeek \u2014 never from a render.
 */

/** One week of a rival's simulated career. Idempotent per absolute week. */
function simulateRivalCareerWeek(
  rival: RivalryNPC, player: Player, bestGross: number, week: number, year: number,
  res: RivalryWeekResult
): void {
  ensureRivalry14(rival, player, bestGross);
  const sim = rival.careerSim!;
  const pers = rival.personality!;
  const power = rival.power!;
  const abs = absWeekOf(week, year);
  if (sim.lastCareerWeek === abs || sim.status === 'Retired') return;
  sim.lastCareerWeek = abs;

  // Between releases: slow drift from work ethic + momentum (never fake jumps)
  const drift = 1 + ((pers.workEthic - 55) / 100) * 0.002 + (sim.momentum / 100) * 0.0015;
  power.followers = Math.max(0, Math.round(power.followers * drift));
  power.fans = Math.max(0, Math.round(power.fans * drift));
  rival.fansCount = power.fans;
  if (rival.socialMediaActivity) rival.socialMediaActivity.followersCount = power.followers;
  sim.momentum = Math.max(-50, Math.min(50, sim.momentum + (pers.workEthic >= 75 ? 1 : pers.workEthic <= 35 ? -1 : 0)));

  // Release week: a real simulated film with hit/flop consequences
  if (abs >= sim.nextReleaseWeek) {
    let title = `${pick(FILM_ADJ)} ${pick(FILM_NOUN)}`;
    if (title === sim.lastFilmTitle) title = `${pick(FILM_ADJ)} ${pick(FILM_NOUN)}`;
    const swing = rand(0.25, 1.6) * (1 + sim.momentum / 200) * (1 + (pers.volatility - 50) / 400);
    const gross = Math.max(500_000, Math.round(Math.max(power.boxOffice, 5_000_000) * swing));
    sim.filmsReleased += 1;
    sim.totalGross += gross;
    sim.lastFilmTitle = title;
    sim.lastFilmGross = gross;
    sim.lastReleaseWeek = abs;
    sim.nextReleaseWeek = abs + Math.max(8, Math.round(32 - pers.workEthic / 4 + rand(-3, 3)));
    const ratio = gross / Math.max(1, power.boxOffice);
    if (ratio >= 0.9) {
      sim.hits += 1;
      sim.momentum = Math.min(50, sim.momentum + 14);
      power.fame = Math.round(power.fame * 1.04);
      power.fans = Math.round(power.fans * 1.03);
      if (gross > power.boxOffice) power.boxOffice = gross;
      sim.quote = Math.round(sim.quote * 0.6 + quoteForPower(power) * 0.4) ;
      sim.quote = Math.round(sim.quote * 1.08);
      let awardNote = '';
      if (Math.random() < 0.16 + pers.workEthic / 500) {
        power.awards += 1;
        awardNote = ` and took home an award (now ${power.awards})`;
      }
      sim.status = sim.momentum >= 25 ? 'Peak' : sim.momentum >= 5 ? 'Comeback' : 'Steady';
      const eventText = `${rival.name}'s "${title}" opened big — ${fmtM(gross)}${awardNote}. Quote now ${fmtM(sim.quote)}.`;
      rival.timeline = [{ id: `tl_${Date.now()}_${Math.random().toString(36).slice(2,6)}`, week, year, eventText, category: 'Business' as const }, ...(rival.timeline || [])].slice(0, 60);
      rival.mediaHeadlines = [`Box Office: ${rival.name}'s "${title}" storms to ${fmtM(gross)}`, ...(rival.mediaHeadlines || [])].slice(0, 8);
      res.logMessages.push(`🎬 ${rival.name} HIT: "${title}" ${fmtM(gross)}${awardNote}.`);
    } else if (ratio < 0.45) {
      sim.flops += 1;
      sim.momentum = Math.max(-50, sim.momentum - 16);
      power.fame = Math.round(power.fame * 0.99);
      power.fans = Math.round(power.fans * 0.98);
      sim.quote = Math.round(sim.quote * 0.88);
      sim.status = sim.momentum <= -25 ? 'Fading' : 'Steady';
      const eventText = `${rival.name}'s "${title}" flopped at ${fmtM(gross)} — quote cut to ${fmtM(sim.quote)}.`;
      rival.timeline = [{ id: `tl_${Date.now()}_${Math.random().toString(36).slice(2,6)}`, week, year, eventText, category: 'Business' as const }, ...(rival.timeline || [])].slice(0, 60);
      rival.mediaHeadlines = [`Box Office: ${rival.name}'s "${title}" bombs at ${fmtM(gross)}`, ...(rival.mediaHeadlines || [])].slice(0, 8);
      res.logMessages.push(`📉 ${rival.name} FLOP: "${title}" ${fmtM(gross)}.`);
    } else {
      sim.status = 'Steady';
      sim.quote = Math.round(sim.quote * 0.8 + quoteForPower(power) * 0.2);
    }
    rival.fansCount = power.fans;

    // Retirement: long career + fading momentum, or a very long career
    const retireChance = sim.filmsReleased >= 40 ? 0.05 : (sim.filmsReleased >= 25 && sim.momentum <= -25) ? 0.04 : 0;
    if (retireChance > 0 && Math.random() < retireChance) {
      sim.status = 'Retired';
      if (!rival.resolved) {
        rival.resolved = true;
        rival.resolution = `${rival.name} retired after ${sim.filmsReleased} films.`;
        rival.heatLevel = 'Calm';
        rival.relationshipLevel = 'Calm';
      }
      finalizeLegacy(player, rival, bestGross);
      res.logMessages.push(`🏁 ${rival.name} RETIRED after ${sim.filmsReleased} films — legacy verdict: ${rival.legacyVerdict?.verdict} (${rival.legacyVerdict?.playerPoints}-${rival.legacyVerdict?.rivalPoints}).`);
      fileInsiderStory(player, rival, 'Industry News',
        `Industry News: ${rival.name} retires — the ${player.lastName} feud enters the history books`,
        `Legacy verdict: ${rival.legacyVerdict?.verdict}.`,
        'Rivalry retirement');
    }
  }
}

/** Resolve a scheduled showdown on the real numbers at resolution week. */
function resolveShowdownWeek(
  rival: RivalryNPC, player: Player, bestGross: number, week: number, year: number,
  res: RivalryWeekResult
): void {
  const sd = rival.showdown;
  if (!sd || sd.resolved || rival.resolved) return;
  const abs = absWeekOf(week, year);
  sd.hype = Math.min(100, sd.hype + Math.round((rival.rivalryScore || 0) / 10));
  if (abs < sd.resolveWeek) return;
  ensureRivalry14(rival, player, bestGross);
  const pp = getPlayerPower(player, bestGross);
  const rp = rival.power!;
  const pers = rival.personality!;
  const statFor = (kind: string, you: boolean) => {
    switch (kind) {
      case 'Opening Weekend': return you ? pp.boxOffice : rp.boxOffice;
      case 'Awards Night': return (you ? pp.awards : rp.awards) * 10_000_000 + (you ? pp.fame : rp.fame) * 1000;
      case 'Social War': return (you ? pp.followers + pp.fans : rp.followers + rp.fans);
      default: return (you ? pp.fame * 1000 + pp.fans : rp.fame * 1000 + rp.fans); // Premiere Clash
    }
  };
  const youStat = Math.max(1, statFor(sd.kind, true));
  const themStat = Math.max(1, statFor(sd.kind, false));
  const playerScore = Math.round(100 * youStat / (youStat + themStat) + sd.hype / 10 + rand(-4, 4));
  const rivalScore = Math.round(100 * themStat / (youStat + themStat) + pers.mediaSavvy / 10 + rand(-4, 4));
  sd.playerScore = playerScore;
  sd.rivalScore = rivalScore;
  sd.resolved = true;
  const close = Math.abs(playerScore - rivalScore) <= 6;
  let eventText = '';
  if (close) {
    sd.winner = 'draw';
    rival.draws = (rival.draws || 0) + 1;
    rival.respect = Math.min(100, (rival.respect || 0) + 6);
    res.fameXpDelta += scaleFameXp(80); // showdown draw, paid 16
    eventText = `${sd.kind} showdown with ${rival.name} ended ${playerScore}-${rivalScore} — a classic. Respect grows.`;
    res.logMessages.push(`🏟️ SHOWDOWN DRAW vs ${rival.name} (${playerScore}-${rivalScore}) — respect arc up.`);
  } else if (playerScore > rivalScore) {
    sd.winner = 'player';
    rival.playerWins = (rival.playerWins || 0) + 1;
    rival.showdownsWon = (rival.showdownsWon || 0) + 1;
    const fans = fanGain(player, rival);
    res.fansDelta += fans;
    res.fameXpDelta += scaleFameXp(200); // showdown won, paid 40
    res.repDelta += 1;
    rival.careerSim!.momentum = Math.max(-50, rival.careerSim!.momentum - 10);
    eventText = `${sd.kind} showdown WON ${playerScore}-${rivalScore} against ${rival.name} — +${fmtN(fans)} fans.`;
    res.logMessages.push(`🏟️ SHOWDOWN WON vs ${rival.name} (${playerScore}-${rivalScore}) +${fmtN(fans)} fans.`);
  } else {
    sd.winner = 'rival';
    rival.rivalWins = (rival.rivalWins || 0) + 1;
    rival.showdownsLost = (rival.showdownsLost || 0) + 1;
    const fansHit = player.fans > 500 ? Math.round(player.fans * 0.01) : 0;
    res.fansDelta -= fansHit;
    res.repDelta -= 1;
    rival.careerSim!.momentum = Math.min(50, rival.careerSim!.momentum + 10);
    eventText = `${sd.kind} showdown LOST ${playerScore}-${rivalScore} to ${rival.name}.`;
    res.logMessages.push(`🏟️ SHOWDOWN LOST vs ${rival.name} (${playerScore}-${rivalScore}).`);
  }
  rival.respectArc = respectArcFor(rival.respect || 0);
  rival.timeline = [{ id: `tl_${Date.now()}_${Math.random().toString(36).slice(2,6)}`, week, year, eventText, category: 'Business' as const }, ...(rival.timeline || [])].slice(0, 60);
  rival.mediaHeadlines = [`${sd.kind}: ${player.firstName} ${player.lastName} ${playerScore}-${rivalScore} ${rival.name}`, ...(rival.mediaHeadlines || [])].slice(0, 8);
  rival.lastEventDescription = eventText;
  rival.lastEventWeek = week;
  rival.legacyVerdict = computeLegacyVerdict(player, rival, bestGross, false);
  fileInsiderStory(player, rival, 'Industry News',
    `Industry News: ${sd.kind} showdown — ${player.lastName} ${playerScore}-${rivalScore} ${rival.name}`,
    eventText, 'Rivalry showdown');
}

/** Aggressive rivals try to steal your role/brand on their own schedule. */
function rivalStealAttemptWeek(
  rival: RivalryNPC, player: Player, bestGross: number, week: number, year: number,
  res: RivalryWeekResult
): void {
  if (rival.resolved) return;
  ensureRivalry14(rival, player, bestGross);
  const pers = rival.personality!;
  const abs = absWeekOf(week, year);
  if (abs < (rival.nextStealWeek || Infinity)) return;
  rival.nextStealWeek = abs + Math.max(6, Math.round(16 - pers.aggression / 8 + rand(0, 4)));
  if ((rival.rivalryScore || 0) < 50 || pers.aggression < 55) return; // only hot, aggressive rivals steal
  const pp = getPlayerPower(player, bestGross);
  const rp = rival.power!;
  const stealRole = ((rival.stolenRolesByRival || 0) + (rival.stolenBrandsByRival || 0)) % 2 === 0;
  const you = stealRole ? pp.fame + pp.awards * 1500 : pp.followers + pp.fans * 0.5;
  const them = stealRole ? rp.fame + rp.awards * 1500 : rp.followers + rp.fans * 0.5;
  const rivalOdds = clampOdds(them / (you + them + 1), 0.12, 0.85);
  const label = stealRole ? 'lead role' : 'brand category';
  let eventText = '';
  if (Math.random() < rivalOdds) {
    if (stealRole) rival.stolenRolesByRival = (rival.stolenRolesByRival || 0) + 1;
    else rival.stolenBrandsByRival = (rival.stolenBrandsByRival || 0) + 1;
    const fansHit = player.fans > 500 ? Math.round(player.fans * rand(0.004, 0.01)) : 0;
    res.fansDelta -= fansHit;
    res.repDelta -= 1;
    rival.careerSim!.momentum = Math.min(50, rival.careerSim!.momentum + 8);
    eventText = `${rival.name} (${pers.kind}) stole your ${label} — ${PERSONALITY_DEFS[pers.kind].stealStyle}.`;
    res.logMessages.push(`🥷 ${rival.name} STOLE your ${label}${fansHit ? ` (-${fmtN(fansHit)} fans)` : ''}.`);
  } else {
    const fans = Math.round(fanGain(player, rival) * 0.3);
    res.fansDelta += fans;
    rival.respect = Math.min(100, (rival.respect || 0) + 2);
    rival.respectArc = respectArcFor(rival.respect);
    eventText = `${rival.name} tried to steal your ${label} and failed — your camp held the line.`;
    res.logMessages.push(`🛡️ Held off ${rival.name}'s ${label} steal (+${fmtN(fans)} fans).`);
  }
  rival.timeline = [{ id: `tl_${Date.now()}_${Math.random().toString(36).slice(2,6)}`, week, year, eventText, category: 'Business' as const }, ...(rival.timeline || [])].slice(0, 60);
  rival.mediaHeadlines = [eventText, ...(rival.mediaHeadlines || [])].slice(0, 8);
  rival.lastEventDescription = eventText;
  rival.lastEventWeek = week;
}

export function processRivalriesWeek(
  state: EmpireFullState,
  player: Player,
  bestGross: number,
  week: number,
  year: number,
  raceCtx: RivalRaceContext = {}
): RivalryWeekResult {
  const res: RivalryWeekResult = { logMessages: [], fansDelta: 0, fameXpDelta: 0, repDelta: 0, spawned: false };
  if (!Array.isArray(state.rivalries)) state.rivalries = [];

  for (const rival of state.rivalries) {
    // Simulated career runs even after a feud resolves (they still work);
    // strikes/steals/showdowns only while the feud is live.
    simulateRivalCareerWeek(rival, player, bestGross, week, year, res);
    if (rival.resolved) continue;
    ensureRivalry14(rival, player, bestGross);
    // ROADMAP 2.2 RIVAL RACE — always-on lanes + rotating/same-weekend clashes,
    // scored after their career moved this week, from real state only.
    try {
      const race = processRivalRaceWeek(rival, player, week, year, raceCtx);
      for (const m of race.logMessages) res.logMessages.push(m);
      res.fansDelta += race.fansDelta;
      res.fameXpDelta += race.fameXpDelta;
      res.repDelta += race.repDelta;
    } catch (e) { console.warn('Rival race tick error:', e); }
    resolveShowdownWeek(rival, player, bestGross, week, year, res);
    rivalStealAttemptWeek(rival, player, bestGross, week, year, res);
    // Quiet respect growth: classy rivals thaw when nothing is burning
    if ((rival.rivalryScore || 0) < 30 && (rival.personality?.respectfulness || 0) >= 70 && absWeekOf(week, year) % 4 === 0) {
      rival.respect = Math.min(100, (rival.respect || 0) + 1);
      rival.respectArc = respectArcFor(rival.respect);
    }

    // 1. RIVAL STRIKES BACK (only at Feud+ heat, on their scheduled real week)
    const strikeWeek = rival.nextStrikeWeek ?? (rival.weekStarted + 4);
    const hot = ['Feud', 'Arch Rival', 'Legendary Rival'].includes(rival.heatLevel);
    if (week >= strikeWeek && hot) {
      const arch = ROLE_ARCHETYPES[rival.role] || ROLE_ARCHETYPES.Actor;
      const detail = pick(arch.strikes);
      const fansHit = player.fans > 500 ? Math.round(player.fans * rand(0.004, 0.012)) : 0;
      const repHit = Math.random() < 0.5 ? -1 : 0;

      res.fansDelta -= fansHit;
      res.repDelta += repHit;
      rival.rivalryScore = Math.min(100, (rival.rivalryScore || 0) + Math.floor(rand(3, 7)));
      rival.heatLevel = scoreToHeat(rival.rivalryScore);
      rival.relationshipLevel = rival.heatLevel;
      rival.socialMediaActivity = {
        ...rival.socialMediaActivity,
        followersCount: Math.round((rival.socialMediaActivity?.followersCount || rival.power?.followers || 100000) * rand(1.0, 1.01)),
        sentiment: pick(['Aggressive', 'Mocking', 'Passive-Aggressive'] as const),
      };

      const eventText = `${rival.name} ${detail}${fansHit > 0 ? ` \u2014 you shed ${fmtN(fansHit)} fans in the fallout` : ''}.`;
      rival.timeline = [
        { id: `tl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, week, year, eventText, category: pick(['Interview', 'Social Media', 'General'] as const) },
        ...(rival.timeline || []),
      ].slice(0, 60);
      rival.mediaHeadlines = [
        pick(STRIKE_HEADLINES).replace('{R}', rival.name).replace('{detail}', detail),
        ...(rival.mediaHeadlines || []),
      ].slice(0, 8);
      rival.lastEventDescription = eventText;
      rival.lastEventWeek = week;
      rival.nextStrikeWeek = week + 3 + Math.floor(Math.random() * 3);

      res.logMessages.push(`\u2694\uFE0F ${rival.name} struck: ${detail}${fansHit > 0 ? ` (-${fmtN(fansHit)} fans)` : ''}.`);
    }

    // 2. HEAT DECAY when a feud goes quiet for 6+ real weeks
    const quietWeeks = week - (rival.lastEventWeek ?? rival.weekStarted);
    if (quietWeeks >= 6) {
      rival.rivalryScore = Math.max(0, (rival.rivalryScore || 0) - 3);
      rival.heatLevel = scoreToHeat(rival.rivalryScore);
      rival.relationshipLevel = rival.heatLevel;
      rival.lastEventWeek = week;
      if (rival.rivalryScore <= 5) {
        rival.resolved = true;
        rival.resolution = 'Faded out \u2014 the press moved on.';
        finalizeLegacy(player, rival, bestGross);
        rival.heatLevel = 'Calm';
        rival.relationshipLevel = 'Calm';
        res.fameXpDelta += scaleFameXp(40); // faded feud, paid 8
        res.logMessages.push(`\u{1F3F0} Feud with ${rival.name} faded peacefully (+${scaleFameXp(40)} Fame XP).`);
      }
    }

    // 3. Head-to-head dominance check: 3+ win lead while cold = rivalry ends
    const lead = (rival.playerWins || 0) - (rival.rivalWins || 0);
    if (!rival.resolved && lead >= 3 && (rival.rivalryScore || 0) < 30) {
      rival.resolved = true;
      rival.resolution = `You won the war ${rival.playerWins}-${rival.rivalWins}.`;
      finalizeLegacy(player, rival, bestGross);
      rival.heatLevel = 'Calm';
      rival.relationshipLevel = 'Calm';
      rival.socialMediaActivity = { ...rival.socialMediaActivity, sentiment: 'Respectful' };
      res.fameXpDelta += scaleFameXp(150); // rivalry won, paid 30
      res.logMessages.push(`\u{1F3C6} RIVALRY WON: ${rival.name} conceded ${rival.playerWins}-${rival.rivalWins} (+${scaleFameXp(150)} Fame XP).`);
      fileInsiderStory(player, rival, 'Industry News',
        `Industry News: ${rival.name} concedes the long feud to ${player.firstName} ${player.lastName}`,
        `A ${rival.playerWins}-${rival.rivalWins} head-to-head record ended the war of attrition.`,
        'Rivalry resolution \u2014 dominance');
    }
  }

  // 4. NATURAL SPAWN \u2014 fame-gated, endless pool (same doctrine as before)
  const activeCount = state.rivalries.filter((r) => !r.resolved).length;
  if ((player.fameXp || 0) > 300 && Math.random() < 0.12 && activeCount < 25) {
    const fresh = spawnRival(player, state.rivalries, bestGross, false);
    state.rivalries.push(fresh);
    res.spawned = true;
    res.logMessages.push(`\u2694\uFE0F NEW RIVALRY: ${fresh.name} (${fresh.career}) \u2014 ${fresh.cause}.`);
  }

  return res;
}
