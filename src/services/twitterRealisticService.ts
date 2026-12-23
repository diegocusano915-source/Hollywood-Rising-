/**
 * TWITTER/X REALISTIC ENGINE (Hollywood Rising)
 *
 * Peter's rules, encoded:
 *  - NO FAKE DATA ABOUT THE PLAYER: player posts/reactions exist only from
 *    real in-game events. NPC studios/actors/trades live their own careers
 *    and post every week regardless — feeds are never empty (as originally).
 *  - BIG ACCOUNT = BIG ENGAGEMENT. Likes/comments/reposts are a function of
 *    the author's real follower count x relevance x event magnitude. A tiny
 *    blogger and a 40M studio never roll the same numbers, and big accounts
 *    ignore unknowns until there is a real reason to notice them.
 *  - X followers are their OWN number, separate from homepage fans. They
 *    grow from X activity and DROP from scandal / silence / boring posts.
 *  - Fan wars unlock small-small at 500K-1M X followers and scale with
 *    BOTH sides. Below that your fans are too few to fight anyone.
 *  - Hired writers: reach is the player's followers + NPC pickup, never a
 *    tier floor. Quality, voice, streaks and risk are what you pay for.
 *
 * Pure + deterministic (seeded RNG) so simulation tests can prove
 * nobody-week vs viral-week vs fan-war vs payout-to-bank.
 */

import { livingText, livingComment, shuffled } from './livingNpcWorld';

export type XNpcKind =
  | 'STUDIO' | 'TRADE' | 'CRITIC' | 'REPORTER' | 'ACTOR' | 'DIRECTOR'
  | 'STAN' | 'FAN' | 'HATER' | 'MEME' | 'AWARD_BODY' | 'FESTIVAL'
  | 'BRAND' | 'GOSSIP';

export interface XNpcAccount {
  id: string;
  name: string;
  handle: string;
  avatar: string;
  badge: 'NONE' | 'BLUE' | 'GOLD';
  kind: XNpcKind;
  followers: number;
  /** -100 (hostile) .. +100 (devoted). Moves with real events, remembered. */
  loyalty: number;
  /** Genre/taste this account actually cares about. */
  taste: string;
  /** Short memories of real things that happened ("panned Night Harbor"). */
  memory: string[];
  followingPlayer: boolean;
  lastActiveWeek: number;
  /** Stan-economy state. */
  stanState?: 'LOYAL' | 'FOLLOWED_BACK' | 'NEGLECTED' | 'FLIPPED';
  weeksIgnored?: number;
}

export type XEventType =
  | 'NPC_LIFE' | 'CASTING' | 'TRAILER' | 'PREMIERE' | 'BOX_OFFICE' | 'REVIEW'
  | 'AWARD_NOMINATION' | 'AWARD_WIN' | 'AWARD_LOSS' | 'AWARD_SNUB'
  | 'SCANDAL' | 'RELATIONSHIP' | 'PLAYER_POST' | 'FLOP' | 'HIT'
  | 'DM_LEAK' | 'RIVAL_CASTING' | 'MILESTONE';

export interface XEvent {
  type: XEventType;
  /** Real context slots only — every field must come from the save. */
  movieTitle?: string;
  gross?: number;          // real worldwide gross
  opening?: number;        // real opening weekend
  criticScore?: number;    // real critic %
  audienceScore?: number;
  awardName?: string;
  rivalName?: string;
  rivalFollowers?: number;
  detail?: string;         // real detail, e.g. scandal headline from game
  /** 0 quiet .. 3 career-defining. Derived from real numbers by caller. */
  magnitude: number;
  positive: boolean;
}

export interface XFeedPost {
  id: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorAvatar: string;
  authorFollowers: number;
  badge: 'NONE' | 'BLUE' | 'GOLD';
  kind: XNpcKind | 'PLAYER';
  text: string;
  week: number;
  year: number;
  views: number;
  likes: number;
  comments: number;
  reposts: number;
  eventType: XEventType;
  quoteOfId?: string;
  quoteText?: string;
  communityNote?: string;
  fanWarSide?: 'PLAYER' | 'RIVAL';
  deleted?: boolean;
}

export interface XComment {
  id: string;
  postId: string;
  authorId: string;
  authorName: string;
  authorHandle: string;
  authorFollowers: number;
  badge: 'NONE' | 'BLUE' | 'GOLD';
  text: string;
  likes: number;
  week: number;
  fanWarSide?: 'PLAYER' | 'RIVAL';
}

export interface XNotification {
  id: string;
  week: number;
  year: number;
  kind: 'BIG_ACCOUNT' | 'RATIO' | 'TRENDING' | 'FAN_WAR' | 'MILESTONE'
    | 'SCREENSHOT' | 'COMMUNITY_NOTE' | 'DM_LEAK' | 'STAN' | 'WRITER'
    | 'VERIFIED' | 'MEME' | 'SPACES' | 'FOLLOWERS';
  text: string;
  read: boolean;
}

export type WriterPersonality = 'MEME' | 'PRESTIGE' | 'CONTROVERSY' | 'SAFE';
export type WriterSpecialization = 'MEMES' | 'THREADS' | 'CONTROVERSY' | 'PRESTIGE' | 'NONE';

export interface XWriterState {
  writerId: string;
  personality: WriterPersonality;
  tier: number;               // 1 cheap .. 4 elite (quality, NOT reach)
  xp: number;
  specialization: WriterSpecialization;
  /** 0..100 — how much the writer sounds like the player yet. */
  voiceLevel: number;
  streak: number;             // consecutive bangers (negative = flop streak)
  fameFollowers: number;      // the writer's own following
  insideJoke?: string;
  insideJokeUses: number;
  /** Normalized hashes of everything this writer has posted (anti-repeat). */
  history: string[];
  formatsUsed: string[];
  satisfaction: number;       // 0..100 — low + famous player = poach risk
  drafts: XWriterDraft[];
  beefWith?: string;
}

export interface XWriterDraft {
  id: string;
  tone: 'SAFE' | 'FUNNY' | 'SPICY';
  format: string;
  text: string;
  quality: number;            // 0..100 hook quality
  risk: number;               // 0..100 ratio/scandal risk
  trendJack?: string;
  clapback?: boolean;
}

export interface XRealisticState {
  version: 1;
  npcs: XNpcAccount[];
  feed: XFeedPost[];                       // persisted, newest first
  comments: Record<string, XComment[]>;    // persisted per post
  notifications: XNotification[];
  trends: Array<{ tag: string; posts: number; week: number }>;
  fanWar?: { rivalName: string; rivalFollowers: number; intensity: number; week: number; winner: 'PLAYER' | 'RIVAL' | 'DRAW' };
  milestonesHit: number[];
  deletedScreenshots: Array<{ text: string; week: number; resurfaced: boolean }>;
  meme?: { movieTitle: string; stage: 'PAINFUL' | 'ICONIC' | 'CULT'; sinceWeek: number };
  replyLimit: 'OPEN' | 'FOLLOWERS' | 'VERIFIED';
  spaces?: { week: number; listeners: number; outcome: 'VIRAL' | 'SOLID' | 'AWKWARD' };
  writers: Record<string, XWriterState>;
  lastPostWeek: number;        // last week player/writer posted on X
  lastAwardsWon: number;
  lastMovieKey: string;        // title+weeksInCinemas last reacted to
  followerHistory: Array<{ week: number; year: number; followers: number; delta: number; reason: string }>;
  seed: number;
}

// ---------------------------------------------------------------- RNG
export function seededRng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const fmtNum = (n: number): string =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  : n >= 1_000 ? `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K`
  : `${Math.round(n)}`;
const fmtMoney = (n: number): string =>
  n >= 1_000_000 ? `$${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M` : `$${Math.round(n).toLocaleString()}`;

// ------------------------------------------------------- anti-repetition
export function normalizeText(t: string): string {
  return t.toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
}
export function jaccard(a: string, b: string): number {
  const A = new Set(normalizeText(a).split(' ').filter(Boolean));
  const B = new Set(normalizeText(b).split(' ').filter(Boolean));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  A.forEach((w) => { if (B.has(w)) inter++; });
  return inter / (A.size + B.size - inter);
}
/** Pick a candidate that is not a near-duplicate of anything in history. */
export function pickNonRepetitive(candidates: string[], history: string[], rng: () => number): string {
  const shuffled = [...candidates].sort(() => rng() - 0.5);
  for (const c of shuffled) {
    if (history.every((h) => jaccard(c, h) < 0.7)) return c;
  }
  // Uniqueness wins over count: return the least-similar, caller may drop it.
  let best = shuffled[0] || '';
  let bestScore = Infinity;
  for (const c of shuffled) {
    const worst = Math.max(0, ...history.map((h) => jaccard(c, h)));
    if (worst < bestScore) { bestScore = worst; best = c; }
  }
  return best;
}
export const isTooSimilar = (text: string, history: string[]): boolean =>
  history.some((h) => jaccard(text, h) >= 0.7);

// ------------------------------------------------------------- NPC seed
const AV = (id: string) => `https://images.unsplash.com/${id}?w=100&auto=format&fit=crop`;
export function seedNpcs(): XNpcAccount[] {
  const base: Array<Partial<XNpcAccount> & Pick<XNpcAccount, 'id' | 'name' | 'handle' | 'kind' | 'followers' | 'taste'>> = [
    { id: 'studio_silverpeak', name: 'Silver Peak Studios', handle: '@silverpeakstudios', kind: 'STUDIO', followers: 18_400_000, taste: 'blockbusters', badge: 'GOLD' },
    { id: 'studio_warner', name: 'Warner Bros Studios', handle: '@warnerbros', kind: 'STUDIO', followers: 12_900_000, taste: 'franchises', badge: 'GOLD' },
    { id: 'studio_universal', name: 'Universal Pictures', handle: '@universalpics', kind: 'STUDIO', followers: 11_600_000, taste: 'franchises', badge: 'GOLD' },
    { id: 'studio_disney', name: 'Walt Disney Studios', handle: '@disney_studios', kind: 'STUDIO', followers: 21_300_000, taste: 'family blockbusters', badge: 'GOLD' },
    { id: 'stream_novastream', name: 'NovaStream Originals', handle: '@novastream_app', kind: 'STUDIO', followers: 24_800_000, taste: 'streaming premieres', badge: 'GOLD' },
    { id: 'trade_varietywire', name: 'Variety Wire', handle: '@varietywire', kind: 'TRADE', followers: 4_200_000, taste: 'box office', badge: 'BLUE' },
    { id: 'trade_hollywoodpulse', name: 'Hollywood Pulse', handle: '@hollywoodpulse', kind: 'TRADE', followers: 2_800_000, taste: 'casting news', badge: 'BLUE' },
    { id: 'reporter_velvet', name: 'The Velvet Rope', handle: '@velvetrope', kind: 'REPORTER', followers: 1_600_000, taste: 'scandals', badge: 'BLUE' },
    { id: 'gossip_fameinsider', name: 'Fame Insider', handle: '@fameinsider', kind: 'GOSSIP', followers: 2_200_000, taste: 'relationships', badge: 'BLUE' },
    { id: 'critic_marcus', name: 'Marcus Hayes', handle: '@marcushayes_official', kind: 'CRITIC', followers: 850_000, taste: 'prestige drama', badge: 'BLUE' },
    { id: 'director_sofia', name: 'Sofia Fischer', handle: '@sofia_fischer_dir', kind: 'DIRECTOR', followers: 920_000, taste: 'auteur film', badge: 'BLUE' },
    { id: 'actor_seraphina', name: 'Seraphina Sterling', handle: '@seraphina_s', kind: 'ACTOR', followers: 8_100_000, taste: 'red carpets', badge: 'BLUE' },
    { id: 'award_academy', name: 'The Academy', handle: '@theacademy', kind: 'AWARD_BODY', followers: 6_300_000, taste: 'awards', badge: 'GOLD' },
    { id: 'festival_cannes', name: 'Festival de Cannes', handle: '@festival_cannes', kind: 'FESTIVAL', followers: 1_100_000, taste: 'festival film', badge: 'GOLD' },
    { id: 'brand_apex', name: 'Apex Luxury Apparel', handle: '@apexluxury', kind: 'BRAND', followers: 5_000_000, taste: 'fashion', badge: 'GOLD' },
    { id: 'meme_screenwire', name: 'ScreenWire', handle: '@screenwire', kind: 'MEME', followers: 3_400_000, taste: 'memes', badge: 'BLUE' },
    { id: 'stan_main', name: 'your #1 stan', handle: '@dailyupdateshq', kind: 'STAN', followers: 184, taste: 'you', badge: 'NONE', stanState: 'LOYAL', weeksIgnored: 0 },
    { id: 'fan_early', name: 'Maya (day one)', handle: '@maya_watches', kind: 'FAN', followers: 96, taste: 'indie film', badge: 'NONE' },
    { id: 'hater_anon', name: 'cinema truth', handle: '@realcinematruth', kind: 'HATER', followers: 2_400, taste: 'hating', badge: 'NONE' },
  ];
  return base.map((b, i) => ({
    avatar: AV(['photo-1534528741775-53994a69daeb', 'photo-1507003211169-0a1dd7228f2d', 'photo-1517841905240-472988babdf9', 'photo-1522071820081-009f0129c71c'][i % 4]),
    badge: 'NONE', loyalty: b.kind === 'STAN' ? 90 : b.kind === 'HATER' ? -70 : 0,
    memory: [], followingPlayer: b.kind === 'STAN' || b.kind === 'FAN', lastActiveWeek: 0,
    ...b,
  } as XNpcAccount));
}

export function createXRealisticState(seed = 20261222): XRealisticState {
  const state: XRealisticState = {
    version: 1, npcs: seedNpcs(), feed: [], comments: {}, notifications: [],
    trends: [], milestonesHit: [], deletedScreenshots: [], replyLimit: 'OPEN',
    writers: {}, lastPostWeek: 0, lastAwardsWon: 0, lastMovieKey: '',
    followerHistory: [], seed,
  };
  seedLivingXFeed(state, 1, 2026);
  return state;
}
/** Save-compat migration: restore any missing NPC studios/accounts and
 *  seed the living feed if an old save's timeline is empty. */
export function migrateXRealisticState(raw: any): XRealisticState {
  if (!raw || raw.version !== 1 || !Array.isArray(raw.npcs)) return createXRealisticState();
  const fresh = createXRealisticState(raw.seed || 20261222);
  const npcs = raw.npcs.length ? [...raw.npcs] : fresh.npcs;
  for (const n of fresh.npcs) if (!npcs.some((x: any) => x.id === n.id)) npcs.push(n);
  const state = { ...fresh, ...raw, npcs };
  if (!Array.isArray(state.feed) || state.feed.length === 0) { state.feed = []; state.comments = state.comments || {}; seedLivingXFeed(state, 1, 2026); }
  return state;
}
/** NPCs posting about their OWN careers — studios, trades, actors, brands.
 *  Runs every week and at creation, even when the player is a nobody. */
export function seedLivingXFeed(state: XRealisticState, week: number, year: number, count = 10): XFeedPost[] {
  const rng = seededRng(state.seed + year * 104729 + week * 31337 + state.feed.length * 97);
  const history = state.feed.map((p) => p.text);
  const authors = shuffled(state.npcs.filter((n) => n.kind !== 'STAN'), rng).slice(0, count);
  const posts: XFeedPost[] = authors.map((npc, i) => {
    const other = pickOther(state.npcs, npc.id, rng);
    const text = livingText(npc.kind, other.handle, rng, history);
    history.push(text);
    const eng = engagementFor(npc.followers, npc.kind, 0.85, 1.4, rng);
    const post: XFeedPost = {
      id: `xlive_${year}_${week}_${npc.id}_${state.feed.length + i}`,
      authorId: npc.id, authorName: npc.name, authorHandle: npc.handle,
      authorAvatar: npc.avatar, authorFollowers: npc.followers, badge: npc.badge,
      kind: npc.kind, text, week, year, ...eng, eventType: 'NPC_LIFE',
    };
    npc.lastActiveWeek = week;
    npc.followers = Math.max(12, npc.followers + Math.floor(eng.views * 0.0008 * (rng() - 0.3)));
    state.comments[post.id] = shuffled(state.npcs.filter((n) => n.id !== npc.id), rng)
      .slice(0, Math.max(2, Math.min(8, Math.floor(Math.log10(Math.max(10, npc.followers))))))
      .map((c, j) => ({ id: `xlc_${post.id}_${j}`, postId: post.id, authorId: c.id, authorName: c.name,
        authorHandle: c.handle, authorFollowers: c.followers, badge: c.badge,
        text: livingComment(rng), likes: Math.floor(c.followers * 0.004 * rng()), week }));
    return post;
  });
  state.feed = [...posts.filter((p) => !state.feed.some((x) => x.id === p.id)), ...state.feed].slice(0, 120);
  const tags = posts.flatMap((p) => p.text.match(/#\w+/g) || []);
  if (tags.length) state.trends = [...new Set(tags)].slice(0, 5).map((tag) => ({
    tag, posts: posts.filter((p) => p.text.includes(tag)).reduce((a, p) => a + p.comments + p.reposts, 0), week }));
  return posts;
}
function pickOther<T extends { id: string }>(arr: T[], excludeId: string, rng: () => number): T {
  const pool = arr.filter((x) => x.id !== excludeId);
  return pool[Math.floor(rng() * pool.length)] || arr[0];
}

// ---------------------------------------------------------- engagement
const REACH_RATE: Record<XNpcKind, number> = {
  STUDIO: 0.16, TRADE: 0.22, CRITIC: 0.28, REPORTER: 0.25, ACTOR: 0.20,
  DIRECTOR: 0.18, STAN: 0.55, FAN: 0.45, HATER: 0.35, MEME: 0.30,
  AWARD_BODY: 0.14, FESTIVAL: 0.15, BRAND: 0.10, GOSSIP: 0.27,
};
export interface Engagement { views: number; likes: number; comments: number; reposts: number }
/**
 * THE core rule: engagement = f(author followers, relevance, event).
 * A 184-follower stan gets single-digit likes. An 18M studio gets hundreds
 * of thousands. Same event, same relevance — size decides.
 */
export function engagementFor(authorFollowers: number, kind: XNpcKind, relevance: number, magnitude: number, rng: () => number): Engagement {
  const reach = REACH_RATE[kind] ?? 0.2;
  const views = Math.max(0, Math.floor(authorFollowers * reach * clamp(relevance, 0.05, 2) * (0.35 + magnitude * 0.45) * (0.75 + rng() * 0.5)));
  const likeRate = kind === 'STAN' || kind === 'FAN' ? 0.09 : kind === 'HATER' ? 0.05 : 0.035;
  const likes = Math.floor(views * likeRate * (0.8 + rng() * 0.4));
  const comments = Math.floor(views * (kind === 'HATER' || kind === 'GOSSIP' ? 0.008 : 0.0035) * (0.7 + rng() * 0.6));
  const reposts = Math.floor(views * 0.006 * (0.7 + rng() * 0.6));
  return { views, likes, comments, reposts };
}
/** Big accounts ignore unknowns. Notice chance grows with player size + event size. */
export function noticeProbability(npc: XNpcAccount, playerFollowers: number, magnitude: number): number {
  if (npc.kind === 'STAN' || npc.kind === 'FAN') return 0.95;
  if (npc.followingPlayer) return 0.8;
  const ratio = playerFollowers / Math.max(1, npc.followers);
  const base = npc.followers >= 5_000_000 ? 0.01 : npc.followers >= 1_000_000 ? 0.05 : npc.followers >= 100_000 ? 0.18 : 0.45;
  return clamp(base + ratio * 0.6 + magnitude * 0.16, 0, 0.97);
}

// ------------------------------------------------------------- writing
interface Ctx { playerName: string; handle: string; xFollowers: number; homepageFans: number; fameXp: number; premium: boolean; week: number; year: number }
const title = (e: XEvent) => e.movieTitle ? `"${e.movieTitle}"` : 'the film';
function voiceLines(npc: XNpcAccount, e: XEvent, ctx: Ctx): string[] {
  const t = title(e);
  const gross = e.gross ? fmtMoney(e.gross) : '';
  const opening = e.opening ? fmtMoney(e.opening) : '';
  const critic = e.criticScore != null ? `${Math.round(e.criticScore)}%` : '';
  switch (npc.kind) {
    case 'TRADE': return [
      e.type === 'BOX_OFFICE' && gross ? `BOX OFFICE: ${t} reaches ${gross} worldwide${opening ? ` after a ${opening} opening` : ''}. ${ctx.playerName} is having a moment.` : '',
      e.type === 'CASTING' ? `CASTING: ${ctx.playerName} joins ${t}. Official announcement expected this week.` : '',
      e.type === 'AWARD_WIN' ? `${ctx.playerName} wins ${e.awardName || 'the award'} for ${t}. Full winners list inside.` : '',
      e.type === 'AWARD_SNUB' ? `The biggest snub of the morning: ${ctx.playerName} (${t}) left off the list.` : '',
      `JUST IN: ${ctx.playerName} and ${t} — ${e.detail || 'developing story'}.`,
    ].filter(Boolean);
    case 'CRITIC': return [
      critic ? `${t}: ${critic} on the board, and honestly? ${e.positive ? 'The performance earns it. Career-best work from ' + ctx.playerName + '.' : 'Generous. ' + ctx.playerName + ' is better than this material.'}` : '',
      e.positive ? `Whatever you think of ${t}, ${ctx.playerName} commits completely. That matters.` : `${t} wastes ${ctx.playerName}. I said what I said.`,
      npc.memory.length ? `I ${npc.memory[npc.memory.length - 1]}. ${e.positive ? 'This one changes the conversation.' : 'Same problem, new poster.'}` : '',
    ].filter(Boolean);
    case 'STUDIO': return [
      `${t} ${e.type === 'BOX_OFFICE' && gross ? `crosses ${gross} worldwide. ` : ''}Thank you to everyone who showed up. 🎬`,
      `Official: ${ctx.playerName} leads ${t}. In theaters soon.`,
    ];
    case 'STAN': return [
      e.positive ? `MOTHER/FATHER IS MOTHERING/FATHERING. ${ctx.playerName} supremacy is REAL 😭🔥` : `they can NEVER make me hate ${ctx.playerName}. NEVER.`,
      `${t} era is upon us and I am NOT normal about it`,
      `day one. DAY ONE. I was here before the ${fmtNum(ctx.xFollowers)} followers.`,
    ];
    case 'HATER': return [
      e.positive ? `${t} doing numbers does not make it good. embarrassing timeline.` : `${t}. told you. nobody listened.`,
      `ratio incoming for anyone defending this btw`,
    ];
    case 'GOSSIP': return [
      e.type === 'SCANDAL' || e.type === 'DM_LEAK' ? `🚨 ${e.detail || `Sources are talking about ${ctx.playerName} tonight.`} Developing…` : '',
      e.type === 'RELATIONSHIP' ? `👀 ${ctx.playerName} spotted out again. The streets are talking.` : '',
      `The timeline has thoughts about ${ctx.playerName} and ${t}.`,
    ].filter(Boolean);
    case 'MEME': return [
      e.type === 'FLOP' ? `the ${t} scene is already a meme format. it's been one day.` : '',
      `${t} walked so the timeline could run`,
    ].filter(Boolean);
    case 'AWARD_BODY': return [
      e.type === 'AWARD_WIN' ? `Congratulations to ${ctx.playerName}, winner for ${t}. 🏆` : '',
      e.type === 'AWARD_NOMINATION' ? `Nominee: ${ctx.playerName} — ${t}.` : '',
    ].filter(Boolean);
    case 'ACTOR': return [
      e.positive ? `Proud of you, ${ctx.playerName.split(' ')[0]}. ${t} is the one. 🙌` : `Chin up. We have all had a ${t}. Next one.`,
    ];
    case 'DIRECTOR': return [
      `Watch what ${ctx.playerName} does in ${t} with no dialogue. That is the craft.`,
    ];
    case 'REPORTER': return [
      e.type === 'SCANDAL' ? `NEW: ${e.detail || `Questions are mounting for ${ctx.playerName}.`} We reached out for comment.` : '',
      `Sources confirm the ${t} story is bigger than the headline. Thread below.`,
    ].filter(Boolean);
    default: return [
      e.positive ? `${ctx.playerName} in ${t}?? instant watch.` : `${t} discourse is going to be insufferable this week.`,
    ];
  }
}

const EVENT_KINDS: Record<XEventType, XNpcKind[]> = {
  NPC_LIFE: ['STUDIO', 'TRADE', 'ACTOR', 'BRAND'],
  CASTING: ['TRADE', 'STUDIO', 'STAN', 'FAN'],
  TRAILER: ['STUDIO', 'MEME', 'STAN', 'TRADE'],
  PREMIERE: ['REPORTER', 'ACTOR', 'STAN', 'BRAND'],
  BOX_OFFICE: ['TRADE', 'STUDIO', 'STAN', 'HATER'],
  REVIEW: ['CRITIC', 'TRADE', 'STAN', 'HATER'],
  AWARD_NOMINATION: ['AWARD_BODY', 'TRADE', 'STAN', 'ACTOR'],
  AWARD_WIN: ['AWARD_BODY', 'TRADE', 'STAN', 'ACTOR', 'MEME'],
  AWARD_LOSS: ['TRADE', 'STAN', 'HATER'],
  AWARD_SNUB: ['TRADE', 'CRITIC', 'STAN', 'HATER'],
  SCANDAL: ['REPORTER', 'GOSSIP', 'HATER', 'STAN'],
  RELATIONSHIP: ['GOSSIP', 'STAN', 'FAN'],
  PLAYER_POST: ['STAN', 'FAN', 'HATER'],
  FLOP: ['CRITIC', 'HATER', 'MEME', 'TRADE'],
  HIT: ['TRADE', 'STUDIO', 'STAN', 'CRITIC'],
  DM_LEAK: ['GOSSIP', 'REPORTER', 'HATER', 'STAN'],
  RIVAL_CASTING: ['TRADE', 'STAN', 'HATER'],
  MILESTONE: ['STAN', 'TRADE', 'FAN'],
};

// ------------------------------------------------------------- fan wars
export const FAN_WAR_UNLOCK = 500_000;
export const FAN_WAR_FULL = 1_000_000;
export function fanWarIntensity(playerFollowers: number, rivalFollowers: number, magnitude: number): number {
  if (playerFollowers < FAN_WAR_UNLOCK) return 0; // too few fans to fight
  const scale = clamp((playerFollowers - FAN_WAR_UNLOCK) / (FAN_WAR_FULL - FAN_WAR_UNLOCK), 0, 1);
  const balance = 1 - Math.abs(Math.log10(Math.max(1, playerFollowers)) - Math.log10(Math.max(1, rivalFollowers))) / 3;
  return clamp((0.25 + scale * 0.75) * clamp(balance, 0.15, 1) * (0.5 + magnitude * 0.3), 0, 1);
}

// ------------------------------------------------------------- milestones
export const X_MILESTONES = [1_000, 10_000, 50_000, 100_000, 500_000, 1_000_000, 5_000_000, 10_000_000, 25_000_000, 50_000_000];
export function leaderboard(state: XRealisticState, playerName: string, playerFollowers: number, rivals: Array<{ name: string; followers: number }> = []) {
  const rows = [
    { name: playerName, followers: playerFollowers, isPlayer: true },
    ...rivals.map((r) => ({ name: r.name, followers: r.followers, isPlayer: false })),
    ...state.npcs.filter((n) => n.kind === 'ACTOR').map((n) => ({ name: n.name, followers: n.followers, isPlayer: false })),
  ].sort((a, b) => b.followers - a.followers);
  return rows.map((r, i) => ({ rank: i + 1, ...r }));
}

// ------------------------------------------------------------- payout
export const X_PAYOUT_TAX_PCT = 0.2;
export const X_PAYOUT_FOLLOWER_GATE = 5_000;
/**
 * Honest payout math. NO fake floor, NO artificial cap: revenue is
 * impressions x RPM, gated by Premium + 5,000 followers (both shown in UI),
 * 20% creator tax withheld — the same number the UI must display.
 */
export function calcXPayout(input: { impressions: number; rpm: number; premium: boolean; followers: number }) {
  const gateReasons: string[] = [];
  if (!input.premium) gateReasons.push('Premium required — posts earn $0 without an active Premium subscription.');
  if (input.followers < X_PAYOUT_FOLLOWER_GATE) gateReasons.push(`Needs ${X_PAYOUT_FOLLOWER_GATE.toLocaleString()} X followers (you have ${input.followers.toLocaleString()}).`);
  const gross = gateReasons.length ? 0 : Math.floor((input.impressions / 1000) * input.rpm);
  const tax = Math.round(gross * X_PAYOUT_TAX_PCT);
  return { gross, tax, net: gross - tax, gateReasons, taxPct: X_PAYOUT_TAX_PCT };
}

// ------------------------------------------------- community notes etc.
/** A false claim about real numbers gets a Community Note. Truth does not. */
export function communityNoteFor(claim: { grossClaim?: number; awardClaim?: boolean }, real: { gross?: number; awardsWon?: number }): string | null {
  if (claim.grossClaim != null && real.gross != null && claim.grossClaim > real.gross * 1.15) {
    return `Readers added context: the film has grossed ${fmtMoney(real.gross)} worldwide, not ${fmtMoney(claim.grossClaim)}.`;
  }
  if (claim.awardClaim && !(real.awardsWon && real.awardsWon > 0)) {
    return 'Readers added context: no such award has been won yet.';
  }
  return null;
}
export function deletePlayerPost(state: XRealisticState, text: string, week: number): void {
  // Deleted != gone. Somebody screenshot it.
  state.deletedScreenshots.push({ text, week, resurfaced: false });
  state.deletedScreenshots = state.deletedScreenshots.slice(-20);
}
export function setReplyLimit(state: XRealisticState, mode: XRealisticState['replyLimit']): string {
  state.replyLimit = mode;
  return mode === 'OPEN' ? 'Replies open. Chaos, but engagement.'
    : 'Replies limited. Safer — fans will call it cowardice and engagement dips.';
}
export function followBackStan(state: XRealisticState): string {
  const stan = state.npcs.find((n) => n.kind === 'STAN');
  if (!stan) return 'No stan account yet.';
  stan.stanState = 'FOLLOWED_BACK';
  stan.weeksIgnored = 0;
  stan.loyalty = 100;
  stan.followers = Math.max(stan.followers, Math.floor(stan.followers * 8) + 1200); // follow-back explodes them
  return `You followed back ${stan.handle}. Their followers exploded to ${fmtNum(stan.followers)} — loyalty locked in.`;
}
export function hostSpaces(state: XRealisticState, ctx: Ctx, quality: number, rng: () => number) {
  const listeners = Math.floor(ctx.xFollowers * (0.01 + quality / 4000) * (0.7 + rng() * 0.6));
  const outcome = quality >= 75 && rng() > 0.35 ? 'VIRAL' : quality < 35 ? 'AWKWARD' : 'SOLID';
  state.spaces = { week: ctx.week, listeners, outcome };
  const questions = [
    `stan: "when is the next ${'film'} announcement??"`,
    `critic: "How do you answer people who say the last role was safe?"`,
    `fan: "What scene took the most takes?"`,
  ];
  return { listeners, outcome, questions, followerDelta: outcome === 'VIRAL' ? Math.floor(listeners * 0.06) : outcome === 'AWKWARD' ? -Math.floor(ctx.xFollowers * 0.002) : Math.floor(listeners * 0.02) };
}

// ------------------------------------------------------------- writers
export function writerPersonalityFor(specialty: string, tier: number): WriterPersonality {
  const s = specialty.toLowerCase();
  if (s.includes('gossip')) return 'CONTROVERSY';
  if (s.includes('awards') || s.includes('film review') || s.includes('business')) return 'PRESTIGE';
  if (s.includes('lifestyle') || s.includes('pr')) return tier >= 3 ? 'SAFE' : 'MEME';
  return 'MEME';
}
export function ensureWriter(state: XRealisticState, writerId: string, specialty: string, tier: number): XWriterState {
  if (!state.writers[writerId]) {
    state.writers[writerId] = {
      writerId, personality: writerPersonalityFor(specialty, tier), tier,
      xp: 0, specialization: 'NONE', voiceLevel: 15, streak: 0,
      fameFollowers: 200 + tier * 400, insideJokeUses: 0,
      history: [], formatsUsed: [], satisfaction: 75, drafts: [],
    };
  }
  return state.writers[writerId];
}
const WRITER_FORMATS = ['one-liner', 'thread', 'poll', 'behind-scenes', 'clapback', 'gratitude', 'hot-take', 'photo-caption'];
export function generateWriterDrafts(
  w: XWriterState,
  ctx: Ctx & { movieTitle?: string; gross?: number; criticScore?: number; trend?: string; draggedBy?: string },
  rng: () => number,
): XWriterDraft[] {
  const t = ctx.movieTitle ? `"${ctx.movieTitle}"` : 'the work';
  const gross = ctx.gross ? fmtMoney(ctx.gross) : '';
  const joke = w.insideJoke ? ` ${w.insideJoke}` : '';
  const pool: Record<XWriterDraft['tone'], string[]> = {
    SAFE: [
      `Grateful for everyone who showed up for ${t}.${gross ? ` ${gross} and counting — because of you.` : ''}`,
      `Back to work. Thank you for believing in this one.`,
      `Week ${ctx.week}. Still learning, still hungry.`,
    ],
    FUNNY: [
      `nobody: …\nme at 3am thinking about ${t} discourse:${joke}`,
      `the ${t} group chat is UNHINGED today and I started it`,
      `posting this before my publicist wakes up`,
    ],
    SPICY: [
      ctx.draggedBy ? `${ctx.draggedBy} had a lot to say. ${gross ? `The ${gross} said more.` : 'The work will say more.'}` : `unpopular opinion: ${t} discourse proved my point`,
      `say it with your chest or not at all. ${t} season.`,
      ctx.trend ? `${ctx.trend} and somehow I'm still the main character. interesting.` : `they counted me out at ${fmtNum(ctx.xFollowers)} followers. count again.`,
    ],
  };
  const tones: XWriterDraft['tone'][] = ['SAFE', 'FUNNY', 'SPICY'];
  w.drafts = tones.map((tone, i) => {
    let format = WRITER_FORMATS[Math.floor(rng() * WRITER_FORMATS.length)];
    if (format === w.formatsUsed[w.formatsUsed.length - 1]) format = WRITER_FORMATS[(WRITER_FORMATS.indexOf(format) + 1) % WRITER_FORMATS.length];
    const text = pickNonRepetitive(pool[tone], w.history, rng);
    const persBoost = (w.personality === 'MEME' && tone === 'FUNNY') || (w.personality === 'CONTROVERSY' && tone === 'SPICY') || (w.personality === 'SAFE' && tone === 'SAFE') || (w.personality === 'PRESTIGE' && tone === 'SAFE') ? 14 : 0;
    const specBoost = (w.specialization === 'MEMES' && tone === 'FUNNY') || (w.specialization === 'CONTROVERSY' && tone === 'SPICY') || (w.specialization === 'PRESTIGE' && tone === 'SAFE') ? 10 : 0;
    const quality = clamp(Math.round(38 + w.tier * 9 + w.voiceLevel * 0.18 + persBoost + specBoost + rng() * 16 - (w.tier === 1 ? 8 : 0)), 5, 99);
    const risk = clamp(Math.round((tone === 'SPICY' ? 55 : tone === 'FUNNY' ? 25 : 6) + (w.personality === 'CONTROVERSY' ? 15 : 0) - w.tier * 4 + rng() * 12), 1, 95);
    return {
      id: `draft_${ctx.week}_${i}_${Math.floor(rng() * 1e6)}`, tone, format, text, quality, risk,
      trendJack: ctx.trend && tone !== 'SAFE' ? ctx.trend : undefined,
      clapback: !!ctx.draggedBy && tone === 'SPICY',
    };
  });
  return w.drafts;
}
/**
 * Publish a chosen draft. REACH = player followers + NPC pickup — never a
 * writer-tier floor. A nobody with an elite writer is still a nobody;
 * the writer only makes the post land harder with the audience that exists.
 */
export function publishWriterDraft(
  state: XRealisticState, w: XWriterState, draft: XWriterDraft,
  ctx: Ctx, rng: () => number,
): { views: number; likes: number; comments: number; reposts: number; followersGained: number; outcome: 'BANGER' | 'SOLID' | 'FLOP' | 'RATIO'; note: string } {
  const typo = w.tier === 1 && rng() < 0.18;
  const managed = w.tier >= 4 && draft.tone === 'SAFE' && rng() < 0.3;
  const quality = clamp(draft.quality - (typo ? 22 : 0) - (managed ? 8 : 0), 3, 99);
  // NPC pickup: big accounts amplify only if they notice (size + quality).
  let pickupViews = 0;
  for (const npc of state.npcs) {
    if (npc.followers >= 1_000_000 && rng() < noticeProbability(npc, ctx.xFollowers, quality / 60)) {
      // Pickup scales with how noticeable the player already is: a nobody
      // does not get 800K views because their writer is elite.
      const noticeScale = clamp(ctx.xFollowers / 250_000, 0.002, 1);
      pickupViews += Math.floor(npc.followers * REACH_RATE[npc.kind] * 0.25 * (quality / 100) * noticeScale);
    }
  }
  const ownViews = Math.floor(ctx.xFollowers * (0.18 + quality / 220) * (0.8 + rng() * 0.4));
  const views = ownViews + pickupViews;
  const ratio = draft.risk > 60 && rng() * 100 < draft.risk - 35;
  const likeRate = ratio ? 0.012 : 0.025 + quality / 1600;
  const likes = Math.floor(views * likeRate);
  const comments = Math.floor(views * (ratio ? 0.014 : 0.004));
  const reposts = Math.floor(views * (ratio ? 0.002 : 0.007));
  const followersGained = ratio
    ? -Math.floor(ctx.xFollowers * 0.004)
    : Math.floor(views * (0.002 + quality / 9000));
  const outcome = ratio ? 'RATIO' : quality >= 78 ? 'BANGER' : quality < 38 ? 'FLOP' : 'SOLID';
  w.streak = outcome === 'BANGER' ? Math.max(1, w.streak + 1) : outcome === 'FLOP' || outcome === 'RATIO' ? Math.min(-1, w.streak - 1) : w.streak;
  w.xp += outcome === 'BANGER' ? 22 : 9;
  w.voiceLevel = clamp(w.voiceLevel + 4, 0, 100); // learns your voice weekly
  w.fameFollowers += Math.floor(views * 0.0004) + (outcome === 'BANGER' ? 800 : 40);
  w.history = [...w.history, normalizeText(draft.text)].slice(-120);
  w.formatsUsed = [...w.formatsUsed, draft.format].slice(-20);
  if (!w.insideJoke && outcome === 'BANGER' && draft.tone === 'FUNNY') w.insideJoke = '(the bit lives on)';
  if (w.insideJoke && draft.tone === 'FUNNY') w.insideJokeUses++;
  w.drafts = [];
  const note = typo ? 'Cheap writer typo — fans noticed. "who wrote this??"'
    : managed ? 'Too polished. Fans are calling the account "managed".'
    : outcome === 'BANGER' ? `Banger. Streak: ${w.streak}. Writer fame growing (${fmtNum(w.fameFollowers)}).`
    : outcome === 'RATIO' ? 'Ratio’d. The spicy pick backfired.'
    : 'Solid post.';
  return { views, likes, comments, reposts, followersGained, outcome, note };
}
export function chooseSpecialization(w: XWriterState, spec: WriterSpecialization): string {
  if (w.xp < 100) return `Writer needs 100 XP to specialize (has ${w.xp}).`;
  w.specialization = spec;
  return `Writer specialized in ${spec.toLowerCase()}.`;
}
/** Underpaid writer + exploding player fame = quit / poached by a rival. */
export function writerPoachRisk(w: XWriterState, ctx: Ctx, weeklyCost: number): number {
  const famePressure = clamp(ctx.xFollowers / 2_000_000, 0, 1);
  const underpaid = weeklyCost < 800 && ctx.xFollowers > 500_000 ? 0.35 : weeklyCost < 2000 && ctx.xFollowers > 2_000_000 ? 0.25 : 0;
  return clamp(famePressure * 0.3 + underpaid + (100 - w.satisfaction) / 300, 0, 0.9);
}

// ------------------------------------------------------------- weekly tick
export interface XWeekResult {
  posts: XFeedPost[];
  notifications: XNotification[];
  followerDelta: number;
  followerReason: string;
  trends: string[];
  fanWar?: XRealisticState['fanWar'];
  lines: string[];
}
/**
 * One week of real X. Living NPC posts always; player events add reactions.
 * No player activity = silence decay for the player, never an empty feed.
 */
export function processXWeek(
  state: XRealisticState,
  ctx: Ctx & { events: XEvent[]; playerPosted: boolean; postQuality?: number; rival?: { name: string; followers: number } },
): XWeekResult {
  const rng = seededRng(state.seed + ctx.week * 7919 + ctx.year * 104729);
  const posts: XFeedPost[] = [];
  const notifications: XNotification[] = [];
  const lines: string[] = [];
  const historyTexts = state.feed.map((p) => p.text);
  let followerDelta = 0;
  const reasons: string[] = [];

  // Living world first: NPC studios/actors/trades post about their own
  // careers every week, player nobody or not. Timeline is never empty.
  posts.push(...seedLivingXFeed(state, ctx.week, ctx.year, 8));
  historyTexts.push(...posts.map((p) => p.text));
  const notify = (kind: XNotification['kind'], text: string) => {
    const n = { id: `ntf_${ctx.year}_${ctx.week}_${notifications.length}_${Math.floor(rng() * 1e6)}`, week: ctx.week, year: ctx.year, kind, text, read: false };
    notifications.push(n);
    state.notifications = [n, ...state.notifications].slice(0, 60);
  };

  // Verified drama: blue check + tiny following = judged. Later = respected.
  if (ctx.premium && ctx.xFollowers < 5000 && ctx.events.length && rng() < 0.4) {
    notify('VERIFIED', 'People are quote-tweeting your blue check: "who is this??" Early Premium drama.');
  }

  for (const e of ctx.events) {
    const kinds = EVENT_KINDS[e.type] || ['STAN', 'TRADE'];
    for (const npc of state.npcs) {
      if (!kinds.includes(npc.kind)) continue;
      if (rng() > noticeProbability(npc, ctx.xFollowers, e.magnitude)) continue; // big accounts ignore unknowns
      const relevance = npc.kind === 'STAN' || npc.kind === 'FAN' ? 1.2
        : e.movieTitle && npc.taste && e.movieTitle.toLowerCase().includes(npc.taste.split(' ')[0]) ? 1.3
        : 0.8 + Math.abs(npc.loyalty) / 250;
      const eng = engagementFor(npc.followers, npc.kind, relevance, e.magnitude, rng);
      const candidates = voiceLines(npc, e, ctx);
      if (!candidates.length) continue;
      const text = pickNonRepetitive(candidates, historyTexts, rng);
      if (historyTexts.includes(text)) continue; // exact duplicate never posts twice
      if (isTooSimilar(text, historyTexts) && posts.length > 2) continue; // uniqueness over count
      const post: XFeedPost = {
        id: `x_${ctx.year}_${ctx.week}_${npc.id}_${Math.floor(rng() * 1e6)}`,
        authorId: npc.id, authorName: npc.name, authorHandle: npc.handle,
        authorAvatar: npc.avatar, authorFollowers: npc.followers, badge: npc.badge,
        kind: npc.kind, text, week: ctx.week, year: ctx.year,
        ...eng, eventType: e.type,
      };
      // Quote-tweet dynamics on controversy / big moments.
      if ((e.type === 'SCANDAL' || e.type === 'AWARD_SNUB' || e.type === 'FLOP') && npc.followers >= 1_000_000) {
        post.quoteText = `${ctx.playerName} — ${e.movieTitle ? `"${e.movieTitle}"` : 'this week'}`;
      }
      posts.push(post);
      historyTexts.push(text);
      npc.lastActiveWeek = ctx.week;
      // NPC memory + loyalty move with real events.
      if (e.movieTitle) {
        npc.memory = [...npc.memory, `${e.positive ? 'praised' : 'panned'} "${e.movieTitle}" (W${ctx.week} ${ctx.year})`].slice(-6);
      }
      npc.loyalty = clamp(npc.loyalty + (e.positive ? 4 : -5) * (npc.kind === 'HATER' ? -0.4 : 1), -100, 100);
      // NPC accounts grow/shrink from their own engagement.
      const npcDelta = Math.floor(eng.views * (e.positive ? 0.0012 : 0.0006) * (rng() - 0.35));
      npc.followers = Math.max(12, npc.followers + npcDelta);
      if (npc.followers >= 1_000_000) {
        notify('BIG_ACCOUNT', `${npc.name} (${fmtNum(npc.followers)} followers) posted about you: "${text.slice(0, 90)}"`);
        followerDelta += Math.floor(eng.views * 0.004 * (e.positive ? 1 : -0.35));
        reasons.push(`${npc.name} pickup`);
      }
      // Persisted comments, scaled by author size — never forced 20-100.
      state.comments[post.id] = generateComments(state, post, ctx, rng, e);
    }

    // Fan war: only real triggers, only once the fanbase exists.
    const warTrigger = ['AWARD_SNUB', 'REVIEW', 'SCANDAL', 'CASTING', 'RIVAL_CASTING', 'AWARD_LOSS'].includes(e.type);
    const rivalFollowers = e.rivalFollowers ?? ctx.rival?.followers ?? 0;
    const rivalName = e.rivalName ?? ctx.rival?.name;
    if (warTrigger && rivalName && rivalFollowers > 0) {
      const intensity = fanWarIntensity(ctx.xFollowers, rivalFollowers, e.magnitude);
      if (intensity > 0) {
        const playerPower = ctx.xFollowers * (0.8 + rng() * 0.5);
        const rivalPower = rivalFollowers * (0.8 + rng() * 0.5);
        const winner = Math.abs(playerPower - rivalPower) / Math.max(playerPower, rivalPower) < 0.12 ? 'DRAW'
          : playerPower > rivalPower ? 'PLAYER' : 'RIVAL';
        state.fanWar = { rivalName, rivalFollowers, intensity, week: ctx.week, winner };
        const warPosts = Math.max(2, Math.round(intensity * 6));
        for (let i = 0; i < warPosts; i++) {
          const side: 'PLAYER' | 'RIVAL' = i % 2 === 0 ? 'PLAYER' : 'RIVAL';
          const base = side === 'PLAYER' ? ctx.xFollowers : rivalFollowers;
          const eng = engagementFor(Math.floor(base * 0.02), 'STAN', 1.1, e.magnitude, rng);
          const text = side === 'PLAYER'
            ? pickNonRepetitive([
                `${rivalName} fans in the quotes again… ${ctx.playerName} clears and it's not close`,
                `dragging ${ctx.playerName} won't give your fave a career btw`,
                `our fanbase showed up. ${fmtNum(ctx.xFollowers)} strong. remember that.`,
              ], historyTexts, rng)
            : pickNonRepetitive([
                `${ctx.playerName} stans are delusional, ${rivalName} clears`,
                `ratio. ${rivalName} fans run this app`,
                `your fave could never. sit down.`,
              ], historyTexts, rng);
          posts.push({
            id: `xwar_${ctx.year}_${ctx.week}_${i}_${Math.floor(rng() * 1e6)}`,
            authorId: `fanwar_${side.toLowerCase()}`, authorName: side === 'PLAYER' ? `${ctx.playerName} stans` : `${rivalName} stans`,
            authorHandle: side === 'PLAYER' ? '@dailyupdateshq' : '@rivalhq', authorAvatar: AV('photo-1534528741775-53994a69daeb'),
            authorFollowers: Math.floor(base * 0.02), badge: 'NONE', kind: 'STAN', text,
            week: ctx.week, year: ctx.year, ...eng, eventType: e.type, fanWarSide: side,
          });
          historyTexts.push(text);
        }
        notify('FAN_WAR', `Fan war vs ${rivalName}'s fans (${fmtNum(rivalFollowers)}). ${winner === 'PLAYER' ? 'Your stans won the timeline.' : winner === 'RIVAL' ? 'You got ratio’d — their fanbase is bigger.' : 'Stalemate. Both sides claiming victory.'}`);
        followerDelta += winner === 'PLAYER' ? Math.floor(ctx.xFollowers * 0.01 * intensity)
          : winner === 'RIVAL' ? -Math.floor(ctx.xFollowers * 0.006 * intensity) : 0;
        reasons.push('fan war');
      }
    }

    // Meme cycle from a real flop.
    if (e.type === 'FLOP' && e.movieTitle) {
      state.meme = { movieTitle: e.movieTitle, stage: 'PAINFUL', sinceWeek: ctx.week };
      notify('MEME', `A scene from "${e.movieTitle}" is becoming a meme. Painful now — cult later, maybe.`);
    }
    // Screenshot resurfacing during scandal.
    if (e.type === 'SCANDAL') {
      const shot = state.deletedScreenshots.find((s) => !s.resurfaced);
      if (shot) {
        shot.resurfaced = true;
        notify('SCREENSHOT', `Your deleted post resurfaced: "${shot.text.slice(0, 80)}" — screenshots are forever.`);
        followerDelta -= Math.floor(ctx.xFollowers * 0.008);
        reasons.push('deleted post resurfaced');
      }
      followerDelta -= Math.floor(ctx.xFollowers * (0.01 + e.magnitude * 0.012));
      reasons.push('scandal unfollows');
    }
    if (e.type === 'DM_LEAK') {
      notify('DM_LEAK', `DMs leaked. ${e.detail || 'Private messages are on the timeline.'}`);
      followerDelta -= Math.floor(ctx.xFollowers * 0.006);
      reasons.push('DM leak');
    }
    // Award-night live feed is just the event posts above, sequenced by kind;
    // flag it so the UI can present it as live.
    if (e.type.startsWith('AWARD_')) lines.push(`🏆 Award night on X: ${posts.length} posts reacting live.`);
  }

  // Player activity / silence / boring — X followers are alive.
  if (ctx.playerPosted) {
    state.lastPostWeek = ctx.week;
    const q = ctx.postQuality ?? 55;
    if (q < 30 && ctx.xFollowers > 1000) {
      followerDelta -= Math.floor(ctx.xFollowers * 0.003);
      reasons.push('boring posts');
    }
  } else if (ctx.xFollowers > 500 && state.lastPostWeek > 0 && ctx.week - state.lastPostWeek >= 2) {
    followerDelta -= Math.floor(ctx.xFollowers * 0.004);
    reasons.push('silence decay');
  }

  // Stan neglect -> flip.
  const stan = state.npcs.find((n) => n.kind === 'STAN');
  if (stan && stan.stanState !== 'FOLLOWED_BACK') {
    stan.weeksIgnored = (stan.weeksIgnored || 0) + (ctx.events.length || ctx.playerPosted ? 0 : 1);
    if ((stan.weeksIgnored || 0) >= 10 && stan.stanState !== 'FLIPPED') {
      stan.stanState = 'FLIPPED';
      stan.loyalty = -60;
      stan.name = 'ex-stan (flipped)';
      notify('STAN', 'Your biggest stan flipped to a hater account after being ignored. Follow-backs matter.');
    }
  }

  // Meme aging: painful -> iconic -> cult (boosts the movie years later).
  if (state.meme) {
    const age = ctx.week - state.meme.sinceWeek;
    if (age >= 26 && state.meme.stage === 'PAINFUL') state.meme.stage = 'ICONIC';
    if (age >= 104 && state.meme.stage === 'ICONIC') {
      state.meme.stage = 'CULT';
      followerDelta += Math.floor(ctx.xFollowers * 0.02);
      reasons.push('cult meme revival');
      notify('MEME', `"${state.meme.movieTitle}" is cult now. The meme aged into love.`);
    }
  }

  // Real trending: only if real engagement clears a real bar.
  const totalViews = posts.reduce((a, p) => a + p.views, 0);
  const trendEvent = ctx.events.find((e) => e.movieTitle);
  if (trendEvent?.movieTitle && totalViews > Math.max(50_000, ctx.xFollowers * 0.5)) {
    const tag = `#${trendEvent.movieTitle.replace(/[^a-zA-Z0-9]/g, '')}`;
    state.trends = [{ tag, posts: posts.reduce((a, p) => a + p.comments + p.reposts, 0), week: ctx.week }];
    notify('TRENDING', `${tag} is trending — real engagement, real numbers.`);
  }

  // Milestones.
  const newFollowers = Math.max(0, ctx.xFollowers + followerDelta);
  for (const m of X_MILESTONES) {
    if (ctx.xFollowers < m && newFollowers >= m && !state.milestonesHit.includes(m)) {
      state.milestonesHit.push(m);
      notify('MILESTONE', `${fmtNum(m)} X followers. Milestone unlocked — brand deals and talk shows notice numbers like this.`);
      lines.push(`🎉 X milestone: ${fmtNum(m)} followers.`);
    }
  }

  state.feed = [...posts.filter((p) => !state.feed.some((x) => x.id === p.id)), ...state.feed].slice(0, 120);
  state.followerHistory = [...state.followerHistory, {
    week: ctx.week, year: ctx.year, followers: newFollowers, delta: followerDelta,
    reason: reasons.join(', ') || (ctx.events.length ? 'event week' : 'quiet week'),
  }].slice(-52);
  if (followerDelta !== 0) lines.push(`𝕏 X followers ${followerDelta > 0 ? '+' : ''}${followerDelta.toLocaleString()} (${reasons.join(', ') || 'activity'}). Homepage fans unchanged — separate numbers.`);

  return {
    posts, notifications, followerDelta,
    followerReason: reasons.join(', ') || 'activity',
    trends: state.trends.map((t) => t.tag),
    fanWar: state.fanWar, lines,
  };
}

function generateComments(state: XRealisticState, post: XFeedPost, ctx: Ctx, rng: () => number, e: XEvent): XComment[] {
  // Comment count scales with the author's size + reply-limit choice.
  // A nobody's post gets 0-2. Never a forced 20-100.
  const replyFactor = state.replyLimit === 'OPEN' ? 1 : state.replyLimit === 'FOLLOWERS' ? 0.55 : 0.3;
  const count = clamp(Math.floor(Math.log10(Math.max(10, post.authorFollowers)) * 2.2 * replyFactor * (0.5 + e.magnitude * 0.4)), 0, 14);
  const commenters = state.npcs.filter((n) => n.id !== post.authorId);
  const out: XComment[] = [];
  const used: string[] = [];
  for (let i = 0; i < count; i++) {
    const npc = commenters[Math.floor(rng() * commenters.length)];
    const pool = npc.kind === 'STAN' || npc.kind === 'FAN'
      ? [`${ctx.playerName} supremacy, I fear`, 'day one energy only', 'this is the post. THIS is the post.']
      : npc.kind === 'HATER'
        ? ['embarrassing.', 'ratio', 'nobody asked btw']
        : e.positive
          ? ['Big week.', 'Numbers don’t lie.', 'Deserved.']
          : ['Rough week.', 'Timeline is brutal today.', 'PR team earning their money.'];
    const text = pickNonRepetitive(pool, used, rng);
    used.push(text);
    const eng = engagementFor(npc.followers, npc.kind, 0.5, e.magnitude, rng);
    out.push({
      id: `xc_${post.id}_${i}`, postId: post.id, authorId: npc.id,
      authorName: npc.name, authorHandle: npc.handle, authorFollowers: npc.followers,
      badge: npc.badge, text, likes: Math.floor(eng.likes * 0.4), week: ctx.week,
    });
  }
  return out;
}
