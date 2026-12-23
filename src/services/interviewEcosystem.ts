/**
 * HOLLYWOOD RISING — INTERVIEW ECOSYSTEM (Radio / TV / Podcasts)
 *
 * An interview does not end when the cameras cut. This engine turns the REAL
 * result of a real interview (PR20 anchors/traps/memory) into the week that
 * follows it:
 *  - the anchor posts the clip on X / Instagram / Facebook / TikTok / YouTube
 *    with the player's @handle, hashtags and a caption teasing the best (or
 *    worst) answer — injected into the actual social feeds (PR31 living NPC
 *    world), each platform earning its OWN followers, separately;
 *  - fans vs haters vs rival fans vs neutrals comment — good, bad and funny —
 *    scaled by the player's real follower count (fan wars at 500K+);
 *  - a viral moment meter, meme / quote-posts / TikTok edits, and a Community
 *    Note when an answer dodged a scandal/drama question (the "lie" tell);
 *  - stations re-air the clip during the week to their own audiences;
 *  - anchor drama: shade on the next show, the rival answers, the anchor
 *    invites the rival to respond;
 *  - honest money: appearance fee (already paid by the interview), a clip
 *    bonus + brand offer when it lands, a scandal when it doesn't;
 *  - the player can reply / quote / apologize / clap back / ignore — once,
 *    with real consequences;
 *  - follow-up invites: bigger outlets after a hit, smaller after a flop;
 *  - aftermath week: trending tags, headlines, partner / rival / studio
 *    reactions, and box-office buzz when a film is actually in cinemas.
 *
 * Rules (Peter): nothing here sprouts from nothing — every record is caused
 * by a completed interview and names only people/films from the real save.
 * Weekly processing is idempotent per aftermath+stage and persisted, so an
 * End Week can never double-pay or double-post. Copy is seeded + history-
 * checked so captions/comments do not repeat week to week.
 */
import { INITIAL_TV_STATIONS, INITIAL_RADIO_STATIONS } from '../database/worldDatabase';
import {
  getAnchor, loadTvOffers, saveTvOffers, loadRadioOffers, saveRadioOffers,
} from './tvInterviewEngine';
import { NPC_TAGS, shuffled } from './livingNpcWorld';

export type ClipPlatform = 'X' | 'Instagram' | 'Facebook' | 'TikTok' | 'YouTube';
export type InterviewMedium = 'TV' | 'RADIO' | 'PODCAST';
export type CommentSide = 'FAN' | 'HATER' | 'RIVAL_FAN' | 'NEUTRAL';
export type PlayerResponseChoice = 'REPLY' | 'QUOTE' | 'APOLOGIZE' | 'CLAPBACK' | 'IGNORE';

export interface ClipComment {
  side: CommentSide;
  authorName: string;
  authorHandle: string;
  authorFollowers: number;
  text: string;
  likes: number;
  tone: 'good' | 'bad' | 'funny';
}

export interface ClipPost {
  platform: ClipPlatform;
  authorName: string;      // the anchor / outlet account
  authorHandle: string;
  caption: string;
  hashtags: string[];
  views: number;
  likes: number;
  comments: ClipComment[];
  followerGain: number;    // separate per platform — never pooled
  injected: boolean;       // already written into the real social feed
}

export interface InterviewAftermath {
  id: string;
  stationId: string;
  outlet: string;
  showName?: string;
  anchorName: string;
  anchorKind: string;
  medium: InterviewMedium;
  week: number;
  year: number;
  playerName: string;
  playerHandle: string;
  bestQuote: string;
  worstQuote: string;
  headline: string;
  /** 0-100. >=70 viral, 45-69 warm, <45 quiet (or infamous if sentiment bad). */
  viralMeter: number;
  sentiment: 'good' | 'mixed' | 'bad';
  walkedOut: boolean;
  fee: number;
  clipBonus: number;        // paid on the weekly tick, once
  brandOffer?: { brand: string; amount: number; reason: string };
  scandalNote?: string;
  communityNote?: string;   // only when an answer dodged the truth
  meme?: string;
  quotePosts: number;
  tiktokEdits: number;
  fanWar: boolean;
  clipPosts: ClipPost[];
  replays: Array<{ outlet: string; anchorName: string; audience: number; note: string }>;
  anchorDrama: string[];
  trending: string[];
  headlines: string[];
  reactions: string[];      // partner / rival / studio / box-office, real only
  followUp?: { stationId: string; outlet: string; anchorName: string; direction: 'BIGGER' | 'SMALLER' | 'SAME'; reason: string; booked: boolean };
  response?: { choice: PlayerResponseChoice; note: string; fansDelta: number; reputationDelta: number };
  /** stage keys already processed: 'replay' | 'drama' | 'followup' | 'payout' */
  processedStages: string[];
  history: string[];        // copy used, for anti-repetition across records
}

export interface EcosystemState { version: 1; records: InterviewAftermath[]; copyHistory: string[] }
const KEY = 'HR_INTERVIEW_ECOSYSTEM_V1';

export function loadEcosystemState(): EcosystemState {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && raw.version === 1 && Array.isArray(raw.records)) return raw;
  } catch {}
  return { version: 1, records: [], copyHistory: [] };
}
export function saveEcosystemState(s: EcosystemState) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}

// ------------------------------------------------------------------ helpers
export const absWeek = (week: number, year: number) => year * 52 + week;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export function seededFrom(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return ((h >>> 0) % 100000) / 100000; };
}
const pickFresh = (pool: string[], rng: () => number, history: string[]): string => {
  const fresh = pool.filter((p) => !history.includes(p));
  const chosen = (fresh.length ? fresh : pool)[Math.floor(rng() * (fresh.length ? fresh.length : pool.length))];
  history.push(chosen);
  return chosen;
};
export const fmtAudience = (n: number) =>
  n >= 1_000_000 ? `${(n / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`
  : n >= 1_000 ? `${(n / 1_000).toFixed(1).replace(/\.0$/, '')}K` : `${Math.round(n)}`;

export const stationAudience = (st: any) => st?.viewerBase || st?.listenerBase || 0;
export const stationMedium = (st: any, fallback: 'TV' | 'RADIO'): InterviewMedium =>
  (st?.stationType === 'Podcast' || st?.anchorKind === 'podcast') ? 'PODCAST' : fallback;
export const anchorHandle = (anchorName: string, outlet: string) =>
  '@' + `${anchorName} ${outlet}`.toLowerCase().replace(/[^a-z0-9 ]/g, '').split(' ').filter(Boolean).slice(0, 2).join('');

/** Fee/fans estimate shown on the invite hero — same math the interview pays. */
export function estimateInterviewRewards(player: any, station: any, medium: 'TV' | 'RADIO') {
  const fame = player?.fameXp || 0;
  const audience = stationAudience(station) || 1_000_000;
  const anchor = getAnchor(station, medium);
  const fee = Math.floor((audience * 0.0005 + Math.sqrt(fame) * 24) * anchor.feeMult);
  const fans = Math.floor((160 + Math.sqrt(fame) * 4) * 5 * 1.4);
  return { fee, fans };
}

// ------------------------------------------------------------- comment pools
const FAN_GOOD = [
  'this is exactly why we ride for {handle} 😭🔥', 'the composure?? the timing?? ICON behaviour',
  'day ones knew. the rest of you are catching up', 'clip of the week and it is not close',
  '{handle} ate that question alive, no crumbs', 'rewatching this until the next premiere, sorry not sorry',
  'the way {anchor} went quiet after that answer 💀', 'media training could never. this is just HIM/HER',
];
const FAN_FUNNY = [
  'the pause before the answer took me OUT 😂', 'somebody check on {anchor}, that smile was fighting for its life',
  'this clip is going in the family group chat immediately', 'the audience gasp in the background is sending me',
  'the producer in the back knew. THE PRODUCER KNEW 😭', 'rewound that three times and it gets funnier',
  '{anchor} blinking in Morse code for help', 'the way the whole studio inhaled at once 💀',
  'this answer needs its own theme music', 'someone put this on a t-shirt immediately',
];
const HATER_BAD = [
  'overrated and the clip proves it', 'PR team wrote that answer, be serious', 'imagine thinking this was a serve',
  'the ego on display here is actually embarrassing', 'mid actor, mid answer, mid clip',
  '{handle} fumbled that so bad {anchor} felt sorry for them',
  'the rehearsed laugh after the answer killed me', 'somebody take the mic away, please',
  'this is why they do not let {handle} do live shows', 'the PR statement is already being drafted, watch',
];
const HATER_FUNNY = [
  'the way the room went silent… crickets had a moment 😭', 'not {anchor} blinking like that. blink twice if you need help',
  'this is going on the cringe compilation, timestamp saved', 'the camera operator zoomed in for the embarrassment 😭',
  'even the applause sign gave up', 'that answer had a loading screen',
];
const RIVAL_FAN = [
  '{rival} would NEVER fumble a question like that', 'our fave clears and this clip is the receipt',
  'meanwhile {rival} is at home unbothered and booked', 'the difference in class is actually wild to watch',
  'tell {handle} {rival} says hi. from above.',
];
const NEUTRAL = [
  'came for the drama, stayed because that answer was actually good', 'no dog in this fight but that was a moment',
  'the algorithm brought me here and honestly? fair', 'who is this and why is my whole timeline talking about them',
  'context missing but the clip is clip-ing', 'that answer is going to follow them for a while, one way or another',
  'genuinely cannot tell if this was genius or a disaster', 'the comments are more entertaining than the clip',
  'saving this for when the documentary comes out', 'half the timeline says iconic, half says embarrassing',
];
const COMMENT_AUTHORS: Record<CommentSide, Array<[string, string, number]>> = {
  FAN: [['daily updates', '@dailyupdates', 48200], ['maya watches', '@maya.watches', 3120], ['stan central', '@stancentral', 128000], ['day one dana', '@dayonedana', 940], ['edit queen', '@maya.edits', 680000]],
  HATER: [['cinema truth', '@realcinematruth', 4100], ['ratio dept', '@ratiodept', 87000], ['no stan zone', '@nostanzone', 5600], ['film twitter menace', '@menacewatch', 22100]],
  RIVAL_FAN: [['rival nation', '@rivalnation', 96400], ['our fave clears', '@faveclears', 18700], ['team rival daily', '@teamrivaldaily', 54300]],
  NEUTRAL: [['timeline tourist', '@justscrolling', 1200], ['clip account', '@clipcentral', 910000], ['casual viewer', '@casualviewer', 640], ['news in 60', '@newsin60', 1150000]],
};

export interface AftermathInput {
  result: any;                 // TvInterviewResult from computeInterviewResult
  chosen: any[];               // TvAnswerChoice[]
  questions: any[];            // TvQuestion[]
  station: any;
  medium: 'TV' | 'RADIO';
  player: any;
  playerHandle: string;
  /** real per-platform followers: { Twitter, Instagram, Facebook, TikTok, YouTube } */
  platformFollowers: Record<string, number>;
  rivalName?: string;
  partnerName?: string;
  studioName?: string;
  filmInCinemas?: string;
}

/**
 * Build the aftermath record from a completed interview. Pure + seeded:
 * same interview in, same week out. No record exists without an interview.
 */
export function buildAftermath(input: AftermathInput, copyHistory: string[] = []): InterviewAftermath {
  const { result, chosen, questions, station, player } = input;
  const anchor = getAnchor(station, input.medium);
  const medium = stationMedium(station, input.medium);
  const week = player?.dateWeek || 1;
  const year = player?.dateYear || 2026;
  const playerName = `${player?.firstName || 'Star'} ${player?.lastName || ''}`.trim();
  const handle = input.playerHandle.startsWith('@') ? input.playerHandle : `@${input.playerHandle}`;
  const rng = seededFrom(`${station?.id}-${year}-${week}-${result?.headline || ''}-${chosen.map((c) => c.memoryTag || c.style).join(',')}`);
  const history = [...copyHistory];

  const byViral = [...chosen].sort((a, b) => (b.viralScore || 0) - (a.viralScore || 0));
  const best = byViral[0];
  const worst = [...chosen].sort((a, b) => (a.repChange || 0) - (b.repChange || 0))[0];
  const trimQuote = (t: string, n = 118) => t.length <= n ? t : t.slice(0, t.lastIndexOf(' ', n)).trim() + '…';
  const bestQuote = trimQuote(best?.text || result?.viralClip?.title || '');
  const worstQuote = trimQuote(worst && worst !== best ? worst.text : best?.text || '');
  const repTotal = result?.reputationChange || 0;
  const walkedOut = !!result?.walkedOut;
  const sentiment: InterviewAftermath['sentiment'] =
    walkedOut || repTotal <= -4 || result?.scandalTriggered ? 'bad' : repTotal >= 4 ? 'good' : 'mixed';

  const totalFollowers = Object.values(input.platformFollowers || {}).reduce((a, n) => a + (Number(n) || 0), 0);
  const fanWar = totalFollowers >= 500_000 && !!input.rivalName;
  const audience = stationAudience(station) || 1_000_000;
  const viralMeter = clamp(Math.round(
    (best?.viralScore || 40) * 0.72 + anchor.viralMult * 9 + (walkedOut ? 18 : 0) +
    Math.min(12, Math.log10(Math.max(10, totalFollowers)) * 1.6) + (rng() * 8 - 4),
  ), 4, 100);
  const viral = viralMeter >= 70;

  // The "lie" tell: deflecting/denying a scandal or drama trap earns a note.
  const dodged = questions.some((q, i) =>
    (q.topicKey === 'scandal' || q.topicKey === 'drama') &&
    (chosen[i]?.tone === 'deflect' || /denied|deflected/.test(chosen[i]?.memoryTag || '')));
  const communityNote = dodged
    ? `Readers added context: ${playerName}'s answer on ${anchor.name}'s show does not address the original reporting, which remains unretracted.`
    : undefined;

  const tagBase = ['#Hollywood', '#Interview', medium === 'PODCAST' ? '#Podcast' : medium === 'RADIO' ? '#Radio' : '#TV'];
  const nameTag = '#' + playerName.replace(/[^A-Za-z]/g, '');
  const outletTag = '#' + String(station?.name || 'Interview').replace(/[^A-Za-z0-9]/g, '');

  const captionPools: Record<ClipPlatform, string[]> = {
    X: [
      `"${bestQuote}" — ${handle} on ${station?.name}. ${anchor.name} was NOT ready. 🎬`,
      `${handle} really said "${bestQuote}" live on ${station?.name}. The timeline is about to have a day.`,
      `The moment everyone will be quoting tomorrow: ${handle} × ${anchor.name}. "${bestQuote}"`,
    ],
    Instagram: [
      `The answer. The pause. The look on ${anchor.name}'s face. ${handle} on ${station?.name} — full clip in bio ✨`,
      `${handle} understood the assignment on ${station?.name}. "${bestQuote}"`,
    ],
    Facebook: [
      `${playerName} (${handle}) joined ${anchor.name} on ${station?.name} and the moment everyone is sharing is this one: "${bestQuote}" — watch the full interview and tell us what you think.`,
      `You have to see ${handle}'s answer on ${station?.name}. "${bestQuote}"`,
    ],
    TikTok: [
      `POV: ${anchor.name} asks the question and ${handle} does THIS 😭 #fyp`,
      `the pause. THE PAUSE. ${handle} on ${station?.name} #interview #viral`,
    ],
    YouTube: [
      `${playerName} (${handle}) on ${station?.name}: "${bestQuote.slice(0, 60)}" | Full Interview Clip`,
      `${anchor.name} Asks ${playerName} (${handle}) the Question Everyone Wanted Answered`,
    ],
  };
  if (sentiment === 'bad') {
    captionPools.X = [
      `It went left. ${handle} on ${station?.name}: "${worstQuote}" — ${anchor.name}'s face says everything.`,
      `${handle} vs ${anchor.name} did not go how anyone planned. "${worstQuote}"`,
    ];
    captionPools.TikTok = [`not ${handle} saying THIS on live ${medium.toLowerCase()} 💀 #fyp #interview`];
  }

  const platformShare: Record<ClipPlatform, number> = { X: 0.34, Instagram: 0.26, Facebook: 0.18, TikTok: 0.42, YouTube: 0.22 };
  const followerKey: Record<ClipPlatform, string> = { X: 'Twitter', Instagram: 'Instagram', Facebook: 'Facebook', TikTok: 'TikTok', YouTube: 'YouTube' };
  const commentCount = totalFollowers >= 500_000 ? 12 : totalFollowers >= 100_000 ? 8 : totalFollowers >= 10_000 ? 6 : 4;

  const makeComments = (platform: ClipPlatform): ClipComment[] => {
    const sides: CommentSide[] = [];
    const weights: Array<[CommentSide, number]> = fanWar
      ? [['FAN', 0.34], ['RIVAL_FAN', 0.3], ['HATER', 0.18], ['NEUTRAL', 0.18]]
      : sentiment === 'bad'
        ? [['FAN', 0.24], ['HATER', 0.4], ['NEUTRAL', 0.36]]
        : [['FAN', 0.46], ['HATER', 0.18], ['NEUTRAL', 0.36]];
    for (let i = 0; i < commentCount; i++) {
      let r = rng(); let side: CommentSide = 'NEUTRAL';
      for (const [s, w] of weights) { if (r < w) { side = s; break; } r -= w; }
      sides.push(side);
    }
    if (!sides.includes('FAN')) sides[0] = 'FAN';
    if (!sides.includes('HATER')) sides[sides.length - 1] = 'HATER';
    if (fanWar && !sides.includes('RIVAL_FAN')) sides[1] = 'RIVAL_FAN';
    const usedAuthors = new Set<string>();
    return sides.map((side) => {
      const pool = side === 'FAN' ? (rng() < 0.3 ? FAN_FUNNY : FAN_GOOD)
        : side === 'HATER' ? (rng() < 0.3 ? HATER_FUNNY : HATER_BAD)
        : side === 'RIVAL_FAN' ? RIVAL_FAN : NEUTRAL;
      const text = pickFresh(pool, rng, history)
        .replaceAll('{handle}', handle).replaceAll('{anchor}', anchor.name)
        .replaceAll('{rival}', input.rivalName || 'their fave');
      const authorPool = COMMENT_AUTHORS[side].filter((a) => !usedAuthors.has(a[1]));
      const author = (authorPool.length ? authorPool : COMMENT_AUTHORS[side])[Math.floor(rng() * (authorPool.length || COMMENT_AUTHORS[side].length))];
      usedAuthors.add(author[1]);
      const likes = Math.floor((author[2] * (0.004 + rng() * 0.03)) * (0.4 + viralMeter / 60));
      return {
        side, authorName: author[0], authorHandle: author[1], authorFollowers: author[2],
        text, likes, tone: side === 'FAN' ? (FAN_FUNNY.some((f) => history.includes(f)) && rng() < 0.3 ? 'funny' : 'good')
          : side === 'NEUTRAL' ? 'funny' : 'bad',
      } as ClipComment;
    });
  };

  const clipPosts: ClipPost[] = (Object.keys(platformShare) as ClipPlatform[]).map((platform) => {
    const own = input.platformFollowers?.[followerKey[platform]] || 0;
    const views = Math.floor(audience * platformShare[platform] * (0.25 + viralMeter / 90) * anchor.viralMult * (0.7 + rng() * 0.6));
    // Separate followers per platform: conversion scales with the clip, and
    // a bad week converts haters instead — TikTok converts weakest, X strongest.
    const conv = platform === 'TikTok' ? 0.0016 : platform === 'YouTube' ? 0.0022 : platform === 'Facebook' ? 0.0026 : platform === 'Instagram' ? 0.0034 : 0.004;
    let gain = Math.floor(views * conv * (sentiment === 'bad' ? 0.35 : sentiment === 'good' ? 1.25 : 0.8));
    if (sentiment === 'bad' && own > 5000) gain = -Math.min(Math.floor(own * 0.01), Math.floor(views * 0.0006));
    return {
      platform,
      authorName: medium === 'TV' ? station?.name : anchor.name,
      authorHandle: anchorHandle(anchor.name, station?.name || ''),
      caption: pickFresh(captionPools[platform], rng, history),
      hashtags: [...tagBase, nameTag, outletTag, ...(viral ? ['#Viral'] : [])],
      views,
      likes: Math.floor(views * (sentiment === 'bad' ? 0.018 : 0.045) * (0.7 + rng() * 0.6)),
      comments: makeComments(platform),
      followerGain: gain,
      injected: false,
    };
  });

  const clipBonus = viral ? Math.floor(audience * 0.0012 * (viralMeter / 70)) : Math.floor(audience * 0.00025);
  const brandOffer = sentiment === 'good' && viralMeter >= 60
    ? { brand: pickFresh(['Apex Luxury', 'Lumiere Beauty', 'Orbit Fit', 'Velvet Skin'], rng, history),
        amount: Math.floor(4000 + audience * 0.0022 * (viralMeter / 70)),
        reason: `Your ${station?.name} clip is the week's most-shared interview moment — they want the face behind it.` }
    : undefined;
  const scandalNote = sentiment === 'bad'
    ? (walkedOut
        ? `The walkout is the story now. ${station?.name} ran the empty chair for a full segment.`
        : `Tabloids are running the worst answer on loop: "${worstQuote}"`)
    : undefined;

  const reactions: string[] = [];
  if (input.partnerName) reactions.push(sentiment === 'bad'
    ? `${input.partnerName} has seen the clip. The drive home was quiet.`
    : `${input.partnerName} reposted the clip with a heart. Fans noticed.`);
  if (input.rivalName) reactions.push(fanWar
    ? `${input.rivalName}'s fans and yours are at war in every comment section (500K+ club rules).`
    : `${input.rivalName} watched the clip twice, sources say. No comment — yet.`);
  if (input.studioName) reactions.push(sentiment === 'bad'
    ? `${input.studioName} PR called your manager before the segment even ended.`
    : `${input.studioName} clipped your answer for their own channels. Free press, earned.`);
  if (input.filmInCinemas) reactions.push(
    `Box-office buzz: "${input.filmInCinemas}" presales ticked ${sentiment === 'bad' ? 'down' : 'up'} the night the clip dropped.`);

  return {
    id: `after_${station?.id}_${year}_${week}_${Math.floor(rng() * 1e9).toString(36)}`,
    stationId: station?.id, outlet: station?.name, showName: station?.showName,
    anchorName: anchor.name, anchorKind: anchor.kind, medium,
    week, year, playerName, playerHandle: handle,
    bestQuote, worstQuote,
    headline: result?.headline || `${anchor.name} × ${playerName}`,
    viralMeter, sentiment, walkedOut,
    fee: result?.cashEarned || 0, clipBonus, brandOffer, scandalNote, communityNote,
    meme: viralMeter >= 62 ? pickFresh([
      `The pause before "${bestQuote.slice(0, 42)}…" is already a reaction GIF.`,
      `${anchor.name}'s blink is a meme format now. It has been one day.`,
      `"${bestQuote.slice(0, 36)}" over a dramatic zoom — the edit accounts are FEASTING.`,
    ], rng, history) : undefined,
    quotePosts: viral ? Math.floor(viralMeter * (14 + rng() * 30)) : Math.floor(viralMeter * rng() * 4),
    tiktokEdits: viralMeter >= 55 ? Math.floor(viralMeter * (0.6 + rng() * 1.8)) : Math.floor(rng() * 6),
    fanWar, clipPosts,
    replays: [], anchorDrama: [],
    trending: [nameTag, outletTag, ...(fanWar && input.rivalName ? ['#' + input.rivalName.replace(/[^A-Za-z]/g, '')] : []),
      pickFresh(NPC_TAGS, rng, history)],
    headlines: [
      result?.headline || `${playerName} on ${station?.name}`,
      sentiment === 'bad'
        ? `${playerName}'s ${station?.name} appearance is the week's most argued-about clip`
        : `${playerName} wins the week with one answer on ${station?.name}`,
    ],
    reactions,
    processedStages: [],
    history,
  };
}

/** Persist a finished interview's aftermath (deduped) and return the record. */
export function recordInterviewAftermath(input: AftermathInput): InterviewAftermath {
  const state = loadEcosystemState();
  const rec = buildAftermath(input, state.copyHistory);
  const dupe = state.records.find((r) => r.stationId === rec.stationId && r.week === rec.week && r.year === rec.year && r.bestQuote === rec.bestQuote);
  if (dupe) return dupe;
  state.records = [rec, ...state.records].slice(0, 24);
  state.copyHistory = [...state.copyHistory, ...rec.history].slice(-240);
  saveEcosystemState(state);
  return rec;
}

export const latestAftermath = (): InterviewAftermath | null => loadEcosystemState().records[0] || null;

/**
 * Write the anchor's clip posts into the REAL social feeds and credit each
 * platform's OWN follower count. Idempotent per record (injected flag).
 * `social` is SocialsService.getState(); caller saves it.
 */
export function applyAftermathToSocialState(social: any, rec: InterviewAftermath): Record<string, number> {
  const deltas: Record<string, number> = {};
  if (!social) return deltas;
  const followerKey: Record<ClipPlatform, string> = { X: 'Twitter', Instagram: 'Instagram', Facebook: 'Facebook', TikTok: 'TikTok', YouTube: 'YouTube' };
  social.followers = social.followers || {};
  for (const post of rec.clipPosts) {
    if (post.injected) continue;
    post.injected = true;
    const key = followerKey[post.platform];
    social.followers[key] = Math.max(0, (social.followers[key] || 0) + post.followerGain);
    if (post.platform === 'YouTube') social.youtubeSubscribers = Math.max(0, (social.youtubeSubscribers || 0) + post.followerGain);
    deltas[key] = (deltas[key] || 0) + post.followerGain;
    const pid = `${rec.id}_${post.platform}`;
    const text = `${post.caption} ${post.hashtags.join(' ')}`;
    try {
      if (post.platform === 'X' && social.twitterRealistic) {
        const st = social.twitterRealistic;
        if (!st.feed.some((p: any) => p.id === pid)) {
          st.feed.unshift({ id: pid, authorId: 'anchor', authorName: post.authorName, authorHandle: post.authorHandle,
            authorAvatar: '', authorFollowers: post.views, badge: 'BLUE', kind: 'REPORTER', text,
            week: rec.week, year: rec.year, views: post.views, likes: post.likes,
            comments: post.comments.length, reposts: Math.floor(post.likes * 0.22), eventType: 'PLAYER_POST',
            ...(rec.communityNote ? { communityNote: rec.communityNote } : {}) });
          st.comments[pid] = post.comments.map((c, i) => ({ id: `${pid}_c${i}`, postId: pid, authorId: c.authorHandle,
            authorName: c.authorName, authorHandle: c.authorHandle, authorFollowers: c.authorFollowers,
            badge: 'NONE', text: c.text, likes: c.likes, week: rec.week,
            ...(rec.fanWar ? { fanWarSide: c.side === 'RIVAL_FAN' ? 'RIVAL' : 'PLAYER' } : {}) }));
          st.trends = [{ tag: rec.trending[0], posts: post.views, week: rec.week }, ...(st.trends || [])].slice(0, 12);
          if (rec.fanWar) st.fanWar = { rivalName: 'Rival', rivalFollowers: 500000, intensity: rec.viralMeter, week: rec.week, winner: rec.sentiment === 'bad' ? 'RIVAL' : 'PLAYER' };
        }
      } else if (post.platform === 'Instagram' && social.instagramRealistic) {
        const st = social.instagramRealistic;
        if (!st.feed.some((p: any) => p.id === pid)) {
          st.feed.unshift({ id: pid, kind: 'REEL', authorId: 'anchor', authorName: post.authorName, authorHandle: post.authorHandle,
            authorAvatar: '', authorFollowers: post.views, badge: 'BLUE', image: '/assets/instagram/post-premiere.svg',
            caption: post.caption, hashtags: post.hashtags, week: rec.week, year: rec.year, reach: post.views,
            likes: post.likes, commentsCount: post.comments.length, saves: Math.floor(post.likes * 0.18),
            shares: Math.floor(post.likes * 0.12), views: post.views, explore: rec.viralMeter >= 60, eventType: 'PREMIERE' });
          st.comments[pid] = post.comments.map((c, i) => ({ id: `${pid}_c${i}`, postId: pid, authorId: c.authorHandle,
            authorName: c.authorName, authorHandle: c.authorHandle, authorAvatar: '', authorFollowers: c.authorFollowers,
            badge: 'NONE', text: c.text, likes: c.likes, pinned: i === 0, week: rec.week }));
        }
      } else if (post.platform === 'Facebook' && social.facebookRealistic) {
        const st = social.facebookRealistic;
        if (!st.feed.some((p: any) => p.id === pid)) {
          st.feed.unshift({ id: pid, kind: 'WATCH', authorId: 'anchor', authorName: post.authorName, authorAvatar: '',
            authorFollowers: post.views, badge: 'BLUE', image: '/assets/facebook/post-premiere.svg', text,
            week: rec.week, year: rec.year, reach: post.views, reactions: post.likes,
            love: Math.floor(post.likes * 0.4), haha: Math.floor(post.likes * 0.2), wow: Math.floor(post.likes * 0.15),
            sad: 0, angry: rec.sentiment === 'bad' ? Math.floor(post.likes * 0.3) : 0,
            commentsCount: post.comments.length, shares: Math.floor(post.likes * 0.35), views: post.views,
            watchMinutes: Math.floor(post.views * 1.8), shareExploded: rec.viralMeter >= 70, eventType: 'PREMIERE' });
          st.comments[pid] = post.comments.map((c, i) => ({ id: `${pid}_c${i}`, postId: pid, authorId: c.authorHandle,
            authorName: c.authorName, authorAvatar: '', authorFollowers: c.authorFollowers, badge: 'NONE',
            text: c.text, likes: c.likes, pinned: i === 0, week: rec.week }));
        }
      } else if (post.platform === 'TikTok' && social.tiktokRealistic) {
        const st = social.tiktokRealistic;
        if (!st.feed.some((p: any) => p.id === pid)) {
          st.feed.unshift({ id: pid, kind: 'EDIT', creatorId: 'anchor', creatorName: post.authorName, handle: post.authorHandle,
            avatar: '', caption: `${post.caption} ${post.hashtags.join(' ')}`, week: rec.week, year: rec.year,
            durationSec: 47, quality: rec.viralMeter, watchThrough: clamp(rec.viralMeter / 100, 0.2, 0.95),
            views: post.views, likes: post.likes, commentsCount: post.comments.length,
            shares: Math.floor(post.likes * 0.16), saves: Math.floor(post.likes * 0.2),
            waves: [post.views], isPlayer: false, eventType: 'PREMIERE', qualifiedViews: 0,
            comments: post.comments.map((c) => ({ id: `${pid}_${c.authorHandle}`, author: c.authorName,
              authorFollowers: c.authorFollowers, text: c.text, likes: c.likes,
              side: c.side === 'RIVAL_FAN' ? 'RIVAL' : c.side === 'FAN' ? 'YOURS' : 'NEUTRAL' })),
            controversial: rec.sentiment === 'bad' });
          if (rec.fanWar) st.fanWarActive = true;
        }
      } else if (post.platform === 'YouTube' && social.youtubeSlowBurn) {
        const st = social.youtubeSlowBurn;
        if (!st.feed.some((p: any) => p.id === pid)) {
          st.feed.unshift({ id: pid, channelId: 'anchor', channelName: post.authorName, handle: post.authorHandle,
            avatar: '/assets/youtube/npc-interviewer-m.svg', channelSubs: post.views, kind: 'INTERVIEW',
            title: post.caption, thumb: '/assets/youtube/thumb-qa.svg', views: post.views, likes: post.likes,
            commentsCount: post.comments.length, week: rec.week, year: rec.year, eventType: 'PREMIERE', aboutPlayer: true });
          st.comments[pid] = post.comments.map((c, i) => ({ id: `${pid}_c${i}`, videoId: pid, authorId: c.authorHandle,
            authorName: c.authorName, handle: c.authorHandle, avatar: '', authorSubs: c.authorFollowers,
            text: c.text, likes: c.likes, pinned: i === 0, hearted: false, week: rec.week }));
        }
      }
    } catch { /* a missing platform state never blocks the others */ }
  }
  // Persist injected flags on the stored record too.
  const state = loadEcosystemState();
  const stored = state.records.find((r) => r.id === rec.id);
  if (stored) { stored.clipPosts = rec.clipPosts; saveEcosystemState(state); }
  return deltas;
}

// ------------------------------------------------------------ player response
export function respondToClip(recordId: string, choice: PlayerResponseChoice):
  { ok: boolean; note: string; fansDelta: number; reputationDelta: number } {
  const state = loadEcosystemState();
  const rec = state.records.find((r) => r.id === recordId);
  if (!rec) return { ok: false, note: 'No clip to respond to.', fansDelta: 0, reputationDelta: 0 };
  if (rec.response) return { ok: false, note: `You already responded (${rec.response.choice.toLowerCase()}). The timeline has moved on.`, fansDelta: 0, reputationDelta: 0 };
  const v = rec.viralMeter;
  const table: Record<PlayerResponseChoice, { note: string; fans: number; rep: number }> = {
    REPLY: { note: rec.sentiment === 'bad'
        ? 'You replied under the clip and owned the moment. Half the quote-posts softened overnight.'
        : 'You replied under the clip and thanked the fans. The thread turned into a love-in.',
      fans: Math.floor(v * 14), rep: rec.sentiment === 'bad' ? 2 : 1 },
    QUOTE: { note: 'You quote-posted your own clip. Bold. It doubled the quote-posts and the meme accounts feasted.',
      fans: Math.floor(v * 22), rep: rec.sentiment === 'bad' ? -1 : 0 },
    APOLOGIZE: { note: rec.sentiment === 'bad'
        ? 'A clean apology, no excuses. Press coverage flipped from mockery to respect within a day.'
        : 'You apologized for a moment most people loved. Fans called it humble; haters called it soft.',
      fans: Math.floor(v * 8), rep: rec.sentiment === 'bad' ? 4 : 1 },
    CLAPBACK: { note: rec.fanWar
        ? 'You clapped back and the fan war went nuclear. Engagement exploded; so did the think-pieces.'
        : 'You clapped back at the haters. Your fans are feral with joy; the press is taking notes.',
      fans: Math.floor(v * 26), rep: -2 },
    IGNORE: { note: rec.sentiment === 'bad'
        ? 'Silence. The clip kept travelling without you, and the worst version became the official one.'
        : 'You let the clip speak for itself. It did — quietly, and then it faded.',
      fans: Math.floor(v * 3), rep: rec.sentiment === 'bad' ? -2 : 0 },
  };
  const t = table[choice];
  rec.response = { choice, note: t.note, fansDelta: t.fans, reputationDelta: t.rep };
  saveEcosystemState(state);
  return { ok: true, note: t.note, fansDelta: t.fans, reputationDelta: t.rep };
}

// --------------------------------------------------------------- weekly tick
export interface EcosystemWeekResult {
  moneyDelta: number; fansDelta: number; reputationDelta: number;
  messages: Array<{ subject: string; body: string }>;
  logs: string[];
}

/**
 * End Week processing for every aftermath from a PREVIOUS week.
 * Stages (each exactly once, persisted): payout (clip bonus + brand),
 * replay (other stations re-air to their own audiences), drama (anchor shade
 * / rival response / rival invite), followup (bigger or smaller invite
 * booked into the real offer lists). Calling twice in the same week is a
 * no-op — idempotent by stage key.
 */
export function processInterviewEcosystemWeek(player: any, newWeek: number, newYear: number): EcosystemWeekResult {
  const out: EcosystemWeekResult = { moneyDelta: 0, fansDelta: 0, reputationDelta: 0, messages: [], logs: [] };
  const state = loadEcosystemState();
  if (!state.records.length) return out;
  const now = absWeek(newWeek, newYear);
  let changed = false;

  for (const rec of state.records) {
    const age = now - absWeek(rec.week, rec.year);
    if (age < 1) continue;
    const rng = seededFrom(`${rec.id}-week-${now}`);
    const doStage = (stage: string) => {
      if (rec.processedStages.includes(stage)) return false;
      rec.processedStages.push(stage); changed = true; return true;
    };

    if (doStage('payout')) {
      const brand = rec.brandOffer?.amount || 0;
      out.moneyDelta += rec.clipBonus + brand;
      out.logs.push(`🎬 ${rec.outlet} clip bonus +$${rec.clipBonus.toLocaleString()}${brand ? ` · ${rec.brandOffer!.brand} brand deal +$${brand.toLocaleString()}` : ''} (viral meter ${rec.viralMeter}/100)`);
      if (brand) out.messages.push({
        subject: `🤝 BRAND DEAL: ${rec.brandOffer!.brand} signed you off the ${rec.outlet} clip`,
        body: `${rec.brandOffer!.reason}\n\n• Fee credited: $${brand.toLocaleString()}\n• Clip bonus credited: $${rec.clipBonus.toLocaleString()}\n• Viral meter: ${rec.viralMeter}/100`,
      });
      if (rec.scandalNote && !rec.response) {
        out.reputationDelta -= 2;
        out.logs.push(`📰 Unanswered: ${rec.scandalNote} (−2 reputation — respond on World → Radio & TV)`);
      }
    }

    if (age >= 1 && doStage('replay')) {
      const all = [...INITIAL_TV_STATIONS, ...INITIAL_RADIO_STATIONS]
        .filter((s: any) => s.id !== rec.stationId);
      const replayers = shuffled(all, rng).slice(0, rec.viralMeter >= 60 ? 3 : 2);
      rec.replays = replayers.map((s: any) => ({
        outlet: s.name, anchorName: s.host, audience: stationAudience(s),
        note: pickFresh([
          `${s.host} re-aired your ${rec.outlet} clip to ${fmtAudience(stationAudience(s))} ${s.viewerBase ? 'viewers' : 'listeners'} — "in case you missed the moment."`,
          `${s.name} opened with your clip. ${s.host}: "We have to talk about ${rec.playerName}."`,
          `Your clip ran again on ${s.name} (${fmtAudience(stationAudience(s))} audience) with fresh commentary from ${s.host}.`,
        ], rng, rec.history),
      }));
      const replayFans = Math.floor(rec.replays.reduce((a, r) => a + r.audience, 0) * 0.0004 * (rec.sentiment === 'bad' ? 0.4 : 1));
      out.fansDelta += replayFans;
      out.logs.push(`📡 Replays: ${rec.replays.map((r) => r.outlet).join(', ')} re-aired the clip (+${replayFans.toLocaleString()} fans)`);
      out.logs.push(`🔥 Trending: ${rec.trending.join(' ')} · ${rec.headlines[1]}`);
      rec.reactions.forEach((r) => out.logs.push(`• ${r}`));
    }

    if (age >= 1 && doStage('drama')) {
      rec.anchorDrama = [
        rec.sentiment === 'bad'
          ? `${rec.anchorName} opened the next show with the clip again: "Still no word from ${rec.playerHandle}." The shade is now a segment.`
          : `${rec.anchorName} name-dropped you on the next show: "That is how you do an interview." Other guests are being measured against you.`,
      ];
      if (rec.fanWar) rec.anchorDrama.push(
        `${rec.anchorName} invited your rival on to respond to the clip. The fan war now has a broadcast date.`);
      else if (rec.viralMeter >= 60) rec.anchorDrama.push(
        `Rival anchors are booking around you — two shows asked your manager for "the same energy, next week."`);
      rec.anchorDrama.forEach((d) => out.logs.push(`🎙️ ${d}`));
    }

    if (age >= 2 && doStage('followup')) {
      const current = [...INITIAL_TV_STATIONS, ...INITIAL_RADIO_STATIONS].find((s: any) => s.id === rec.stationId) as any;
      const currentAudience = stationAudience(current) || 1_000_000;
      const direction = rec.sentiment === 'good' && rec.viralMeter >= 55 ? 'BIGGER'
        : rec.sentiment === 'bad' ? 'SMALLER' : 'SAME';
      const fame = player?.fameXp || 0; const movies = player?.moviesCompleted || 0;
      const pool = [...INITIAL_TV_STATIONS.map((s) => ({ s, tv: true })), ...INITIAL_RADIO_STATIONS.map((s) => ({ s, tv: false }))]
        .filter(({ s }: any) => s.id !== rec.stationId)
        .filter(({ s }: any) => direction === 'BIGGER' ? stationAudience(s) > currentAudience
          : direction === 'SMALLER' ? stationAudience(s) < currentAudience : true)
        .sort((a: any, b: any) => direction === 'BIGGER'
          ? stationAudience(a.s) - stationAudience(b.s)
          : stationAudience(b.s) - stationAudience(a.s));
      const target: any = pool[0];
      if (target) {
        const locked = fame < target.s.minFame || movies < target.s.minMovies;
        const offer = {
          id: `follow_${rec.id}`, stationId: target.s.id,
          topic: direction === 'BIGGER' ? 'Follow-up: the clip everyone is talking about'
            : direction === 'SMALLER' ? 'A quieter room to reset the story' : 'Return visit',
          status: 'PENDING', scheduledInWeeks: 2, source: 'STATION', locked,
          bookedWeek: newWeek, bookedYear: newYear,
        };
        if (target.tv) {
          const offers = loadTvOffers();
          const idx = offers.findIndex((o) => o.stationId === target.s.id);
          if (idx >= 0) offers[idx] = { stationId: target.s.id, offer }; else offers.push({ stationId: target.s.id, offer });
          saveTvOffers(offers);
        } else {
          const offers = loadRadioOffers();
          const idx = offers.findIndex((o) => o.stationId === target.s.id);
          if (idx >= 0) offers[idx] = { stationId: target.s.id, offer }; else offers.push({ stationId: target.s.id, offer });
          saveRadioOffers(offers);
        }
        rec.followUp = {
          stationId: target.s.id, outlet: target.s.name, anchorName: target.s.host, direction, booked: true,
          reason: direction === 'BIGGER'
            ? `The ${rec.outlet} clip travelled — ${target.s.name} (${fmtAudience(stationAudience(target.s))} audience) wants the follow-up${locked ? ', held warm until you unlock it' : ''}.`
            : direction === 'SMALLER'
              ? `After the ${rec.outlet} fallout, the bigger rooms went quiet. ${target.s.name} offered a smaller, friendlier reset.`
              : `${target.s.name} booked a return visit off the ${rec.outlet} appearance.`,
        };
        out.messages.push({
          subject: direction === 'BIGGER' ? `📺 BIGGER INVITE: ${target.s.name} wants the follow-up` : `🎙️ Follow-up invite: ${target.s.name}`,
          body: `${rec.followUp.reason}\n\nOpen World → Radio & TV to track it. Airing in 2 weeks${locked ? ` (held warm — needs ${target.s.minFame.toLocaleString()} fame + ${target.s.minMovies} films)` : ''}.`,
        });
        out.logs.push(`✉️ ${rec.followUp.reason}`);
      }
    }
  }
  if (changed) saveEcosystemState(state);
  return out;
}
