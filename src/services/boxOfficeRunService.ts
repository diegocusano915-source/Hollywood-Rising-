// boxOfficeRunService — realistic theatrical run simulation for Hollywood Rising.
//
// Pure, offline, deterministic: every random draw comes from seededRng(seed, week),
// so the same (input, seed, context sequence) always reproduces the same run.
// State is plain JSON-serializable data (no functions, no class instances).
//
// Model summary (all money in dollars, percents are 0-100 numbers unless noted):
//  - Screens are booked from budget / studio power / P&A, or a 4-50 screen
//    platform start that expands on high per-theater average (PTA).
//  - Week 1 domestic = screens x PTA. PTA is driven by awareness, first-choice,
//    critics and fan rush. Tracking / presales / previews are pre-release
//    estimates of that opening; actuals are only filled in once week 1 plays.
//  - Week 2 is the word-of-mouth verdict: fan-rush + low CinemaScore collapses
//    (-60..-70%), a high-CinemaScore sleeper holds (-25..-40%). Holds then
//    improve week over week. Holidays and awards multiply the current gross
//    (never a flat bonus); competition and PVOD cannibalize it.
//  - Exhibitors add screens on high PTA and dump screens on low PTA. A flop
//    whose PTA collapses is pulled around weeks 4-6; a hit can play 18-20
//    weeks. Hard cap: 20 weeks.
//  - International opens market-by-market on a stagger; only opened markets
//    earn. Genre sets the intl share (action/animation intl-heavy,
//    comedy/drama domestic-heavy). China can be blocked entirely.
//  - Cumulative gross is exactly the sum of the weekly log. Rentals are
//    ~50% domestic / ~40% international / ~25% China. Breakeven is
//    budget + P&A. Backend participation accrues only once rentals pass
//    breakeven, recomputed cumulatively each week so the crossing week
//    catches up in full (backendDue = accrued - paid).
//  - Rights move theatrical -> PVOD or streaming_sold exactly once; there is
//    no double/triple dip. PVOD (or a streaming sale) cannibalizes the
//    remaining theatrical gross.

import { seededRng } from './twitterRealisticService';

// ------------------------------------------------------------------ types

export interface RunFilmInput {
  id: string;
  title: string;
  budget: number;
  paSpend: number;
  genre: string;
  studioPower: number;   // 0-100
  awareness: number;     // 0-100
  firstChoice: number;   // 0-100
  cinemaScore: number;   // 0-100
  criticRating: number;  // 0-100 (0-10 also accepted, normalized)
  audienceRating: number;// 0-100 (0-10 also accepted, normalized)
  fanRush: number;       // 0-1: share of demand front-loaded into opening
  franchise?: boolean;
  releaseWeek: number;
  releaseYear: number;
  backendPercent?: number; // 0.05 or 5 both mean 5%
  platformRelease?: boolean;
  chinaApproved?: boolean; // default true; false = China never opens
}

export interface WeeklyLogEntry {
  week: number;
  domestic: number;
  international: number;
  worldwide: number;
  screens: number;
  pta: number;
  admissions: number;
  dropPct: number; // domestic drop vs prior week, percent (negative = grew)
  rank?: number;
}

export interface MarketState {
  name: string;
  openWeek: number;
  share: number; // share of international gross, shares sum to 1
  opened: boolean;
  cumulative: number;
}

export interface RunState extends RunFilmInput {
  seed: number;
  screens: number;
  pta: number;
  week: number; // weeks completed (0 = not yet released)
  cumulativeDomestic: number;
  cumulativeInternational: number;
  cumulativeWorldwide: number;
  weeklyLog: WeeklyLogEntry[];
  opening: {
    trackingLow: number;
    trackingHigh: number;
    presales: number;
    previews: number;
    estimate: number;
    actuals: number; // 0 until week 1 has played
    cinemaScore: number;
  };
  markets: MarketState[];
  rentals: number;
  breakeven: number;
  backendAccrued: number;
  backendPaid: number;
  backendDue: number;
  status: 'in_theaters' | 'pulled' | 'ended';
  pulledWeek?: number;
  rights: 'theatrical' | 'pvod' | 'streaming_sold';
  pvodRevenue: number;
  streamingBid: number;
  pvodActive: boolean; // cannibalization flag for advanceRunWeek
  events: string[];
}

export interface AdvanceContext {
  competition?: number;  // 0-1 strength of competing releases that week
  holiday?: boolean;
  awardBump?: boolean;
  pvodActive?: boolean;
  /** Industry Cycles (Roadmap 2.5): genre/macro demand multiplier. */
  demandMultiplier?: number;
}

export interface ChartEntryInput {
  id?: string;
  title?: string;
  weeklyGross?: number;
  previousRank?: number;
  // a RunState (or anything with a weeklyLog) is also accepted directly
  weeklyLog?: WeeklyLogEntry[];
  [key: string]: unknown;
}

export interface ChartEntry {
  id: string;
  title: string;
  weeklyGross: number;
  rank: number;
  previousRank?: number;
  movement: 'NEW' | 'UP' | 'DOWN' | 'STABLE';
}

export interface StreamingDecisionResult {
  ok: boolean;
  choice: 'pvod' | 'sell' | 'hold';
  revenue: number; // PVOD revenue or streaming bid; 0 on error / hold
  rights: RunState['rights'];
  error?: string;
}

export interface RunConsequences {
  verdict: 'hit' | 'profitable' | 'flop' | 'bomb';
  quoteChangePct: number;
  studioTrustDelta: number;
  offerDroughtWeeks: number;
  sequelGreenlit: boolean;
  breakevenPct: number; // rentals as % of breakeven (100 = breakeven)
}

// ---------------------------------------------------------------- helpers

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const round$ = (v: number) => Math.round(v);
/** Ratings may arrive 0-100 or 0-10; normalize to 0-100. */
const normRating = (v: number) => clamp(v <= 10 ? v * 10 : v, 0, 100);
const backendFraction = (v?: number) => (v == null ? 0 : v > 1 ? v / 100 : Math.max(0, v));

const MAX_WEEKS = 20;
const TICKET_PRICE = 12;

/** International share of worldwide gross by genre. */
function intlShareFor(input: RunFilmInput): number {
  const g = (input.genre || '').toLowerCase();
  let share = 0.45;
  if (/action|superhero|adventure/.test(g)) share = 0.62;
  else if (/animation|animated|family/.test(g)) share = 0.60;
  else if (/sci-?fi|science/.test(g)) share = 0.60;
  else if (/horror/.test(g)) share = 0.50;
  else if (/thriller|crime|mystery/.test(g)) share = 0.48;
  else if (/drama|biopic/.test(g)) share = 0.35;
  else if (/comedy/.test(g)) share = 0.28;
  else if (/romance|rom-?com/.test(g)) share = 0.32;
  if (input.franchise) share += 0.05;
  return clamp(share, 0.15, 0.72);
}

/** Staggered market rollout. Shares are of international and sum to 1. */
function buildMarkets(input: RunFilmInput): MarketState[] {
  const g = (input.genre || '').toLowerCase();
  const chinaHeavy = /action|animation|superhero|sci-?fi|adventure|family/.test(g);
  const raw: Array<[string, number, number]> = [
    // name, openWeek, share
    ['United Kingdom', 1, 0.10],
    ['Australia', 1, 0.05],
    ['Germany', 1, 0.08],
    ['France', 2, 0.07],
    ['South Korea', 2, 0.07],
    ['Brazil', 2, 0.06],
    ['Mexico', 2, 0.06],
    ['Japan', 3, 0.09],
    ['China', 3, chinaHeavy ? 0.30 : 0.14],
    ['India', 3, 0.05],
    ['Rest of World', 4, 0.15],
  ];
  const total = raw.reduce((s, [, , sh]) => s + sh, 0);
  return raw.map(([name, openWeek, sh]) => ({
    name,
    openWeek,
    share: sh / total,
    opened: false,
    cumulative: 0,
  }));
}

/** Opening screen count from budget / studio power / P&A (or platform start). */
function openingScreens(input: RunFilmInput): number {
  const studio = clamp(input.studioPower, 0, 100);
  const awareness = clamp(input.awareness, 0, 100);
  if (input.platformRelease) {
    return Math.round(clamp(4 + studio * 0.25 + awareness * 0.2, 4, 50));
  }
  const b = input.budget;
  let base: number;
  if (b >= 150_000_000) base = 3900;
  else if (b >= 100_000_000) base = 3500;
  else if (b >= 50_000_000) base = 3000;
  else if (b >= 20_000_000) base = 2300;
  else if (b >= 5_000_000) base = 1400;
  else if (b >= 1_000_000) base = 700;
  else base = 300;
  const paRatio = b > 0 ? input.paSpend / b : 0;
  const scaled = base * (0.75 + studio / 200) * (0.85 + clamp(paRatio, 0, 1) * 0.3);
  // A true wide release lives in 3,500-4,500; nothing exceeds 4,500.
  return Math.round(clamp(scaled, 50, 4500));
}

/** Expected opening per-theater average before weekly variance. */
function openingPta(input: RunFilmInput): number {
  const demand = 0.45 * clamp(input.awareness, 0, 100) + 0.55 * clamp(input.firstChoice, 0, 100);
  let pta = 1200 + demand * 220 + normRating(input.criticRating) * 30
    + clamp(input.fanRush, 0, 1) * 4000;
  if (input.franchise) pta *= 1.15;
  // Platform scarcity concentrates demand into very high PTAs.
  if (input.platformRelease) pta *= 2.0;
  return pta;
}

/** Week-2 domestic drop (fraction) implied by word of mouth. */
function week2Drop(input: RunFilmInput): number {
  const q = clamp(input.cinemaScore, 0, 100) / 100;
  const aud = normRating(input.audienceRating) / 100;
  const drop = 0.72 - 0.38 * q - 0.10 * aud + 0.18 * clamp(input.fanRush, 0, 1);
  return clamp(drop, 0.22, 0.72);
}

function refreshMoney(state: RunState): void {
  state.cumulativeDomestic = state.weeklyLog.reduce((s, w) => s + w.domestic, 0);
  state.cumulativeInternational = state.weeklyLog.reduce((s, w) => s + w.international, 0);
  state.cumulativeWorldwide = state.cumulativeDomestic + state.cumulativeInternational;
  const china = state.markets.find(m => m.name === 'China');
  const chinaGross = china ? china.cumulative : 0;
  state.rentals = round$(
    0.50 * state.cumulativeDomestic
    + 0.40 * Math.max(0, state.cumulativeInternational - chinaGross)
    + 0.25 * chinaGross,
  );
  const pct = backendFraction(state.backendPercent);
  // Backend accrues only on rentals above breakeven; recomputing from the
  // cumulative total each week means the breakeven-crossing week catches up.
  state.backendAccrued = pct > 0 && state.rentals > state.breakeven
    ? round$(pct * (state.rentals - state.breakeven))
    : 0;
  if (state.status !== 'in_theaters') state.backendPaid = state.backendAccrued;
  state.backendDue = Math.max(0, state.backendAccrued - state.backendPaid);
}

// ------------------------------------------------------------------- API

export function createRun(input: RunFilmInput, seed: number): RunState {
  const screens = openingScreens(input);
  const estimate = round$(screens * openingPta(input));
  const fan = clamp(input.fanRush, 0, 1);
  const uncertainty = clamp(0.30 - clamp(input.awareness, 0, 100) / 500, 0.12, 0.30);
  const state: RunState = {
    ...input,
    seed,
    screens,
    pta: 0,
    week: 0,
    // Cumulative gross is never preseeded: it is earned week by week.
    cumulativeDomestic: 0,
    cumulativeInternational: 0,
    cumulativeWorldwide: 0,
    weeklyLog: [],
    opening: {
      trackingLow: round$(estimate * (1 - uncertainty)),
      trackingHigh: round$(estimate * (1 + uncertainty)),
      presales: round$(estimate * (0.04 + 0.16 * fan)),
      previews: round$(estimate * (0.06 + 0.14 * fan)),
      estimate,
      actuals: 0,
      cinemaScore: input.cinemaScore,
    },
    markets: buildMarkets(input),
    rentals: 0,
    breakeven: input.budget + input.paSpend,
    backendAccrued: 0,
    backendPaid: 0,
    backendDue: 0,
    status: 'in_theaters',
    rights: 'theatrical',
    pvodRevenue: 0,
    streamingBid: 0,
    pvodActive: false,
    events: [
      input.platformRelease
        ? `Platform release booked in ${screens} theaters.`
        : `Booked in ${screens.toLocaleString()} theaters.`,
      ...(input.chinaApproved === false ? ['China release not approved.'] : []),
    ],
  };
  return state;
}

export function advanceRunWeek(state: RunState, ctx: AdvanceContext = {}): RunState {
  if (state.status !== 'in_theaters' || state.week >= MAX_WEEKS) return state;
  const week = state.week + 1;
  const rng = seededRng(state.seed + week * 7919 + state.releaseYear * 104729);
  const variance = 0.96 + rng() * 0.08; // seeded +/-4%
  const competition = clamp(ctx.competition ?? 0, 0, 1);
  const prev = state.weeklyLog[state.weeklyLog.length - 1];
  const wasAboveBreakeven = state.rentals > state.breakeven;

  let domestic: number;
  if (week === 1 || !prev) {
    let pta = openingPta(state) * variance;
    if (ctx.holiday) pta *= 1.15;
    pta *= 1 - 0.20 * competition;
    pta *= clamp(ctx.demandMultiplier ?? 1, 0.6, 1.4);
    state.pta = round$(pta);
    domestic = round$(state.screens * state.pta);
    state.opening.actuals = domestic;
    state.events.push(
      `Opened to $${(domestic / 1e6).toFixed(1)}M domestic `
      + `($${state.pta.toLocaleString()} PTA in ${state.screens.toLocaleString()} theaters).`,
    );
  } else {
    // Holds: week 2 is the WOM verdict, then drops ease week over week.
    const baseDrop = week2Drop(state);
    const ease = state.cinemaScore >= 80 ? 0.88 : state.cinemaScore >= 60 ? 0.85 : 0.82;
    let drop = Math.max(0.10, baseDrop * Math.pow(ease, week - 2));
    let retention = 1 - drop;
    retention *= variance;
    // Keep the signature week-2 bands exact despite variance.
    if (week === 2 && state.fanRush >= 0.7 && state.cinemaScore <= 55) {
      retention = clamp(retention, 0.30, 0.40); // -60..-70%
    } else if (week === 2 && state.cinemaScore >= 85 && state.fanRush <= 0.3) {
      retention = clamp(retention, 0.60, 0.75); // -25..-40%
    }
    retention *= 1 - 0.25 * competition;
    retention *= clamp(ctx.demandMultiplier ?? 1, 0.6, 1.4);
    if (ctx.holiday) retention *= 1.18;
    if (ctx.awardBump) {
      // Award bump scales with the gross it lands on, never a flat amount.
      retention *= 1.25;
      state.events.push(`Awards bump lifted week ${week} gross by ~25%.`);
    }
    if (ctx.pvodActive || state.pvodActive || state.rights === 'pvod') {
      retention *= 0.72; // PVOD cannibalization
    } else if (state.rights === 'streaming_sold') {
      retention *= 0.45;
    }

    domestic = prev.domestic * retention;

    // Platform expansion: high PTA earns many more screens, and gross grows
    // even as PTA dilutes toward a wide-release level.
    if (state.platformRelease && prev.pta > 6000 && state.screens < 2500) {
      const newScreens = Math.min(2500, Math.round(state.screens * 3.5));
      const expansionGross = prev.domestic * (newScreens / state.screens) * 0.55;
      if (expansionGross > domestic) {
        domestic = expansionGross * (ctx.holiday ? 1.1 : 1);
        state.events.push(
          `Platform expansion: ${state.screens} -> ${newScreens.toLocaleString()} theaters on $${prev.pta.toLocaleString()} PTA.`,
        );
      }
      state.screens = newScreens;
    }
    domestic = round$(Math.max(0, domestic));
    state.pta = state.screens > 0 ? round$(domestic / state.screens) : 0;
  }

  // International: only markets whose open week has arrived earn this week.
  for (const m of state.markets) {
    if (!m.opened && week >= m.openWeek) {
      if (m.name === 'China' && state.chinaApproved === false) continue;
      m.opened = true;
      if (week > 1) state.events.push(`${m.name} opened in week ${week}.`);
    }
  }
  const openedShare = state.markets.filter(m => m.opened).reduce((s, m) => s + m.share, 0);
  const share = intlShareFor(state);
  const intlRatio = share / (1 - share);
  const international = round$(domestic * intlRatio * openedShare);
  if (international > 0 && openedShare > 0) {
    // Allocate to opened markets; residual to the largest so market
    // cumulatives sum exactly to cumulative international.
    const opened = state.markets.filter(m => m.opened);
    let allocated = 0;
    for (const m of opened) {
      const amt = Math.floor(international * (m.share / openedShare));
      m.cumulative += amt;
      allocated += amt;
    }
    const largest = opened.reduce((a, b) => (b.share > a.share ? b : a), opened[0]);
    largest.cumulative += international - allocated;
  }

  const worldwide = domestic + international;
  state.week = week;
  state.weeklyLog.push({
    week,
    domestic,
    international,
    worldwide,
    screens: state.screens,
    pta: state.pta,
    admissions: Math.round(worldwide / TICKET_PRICE),
    dropPct: prev && prev.domestic > 0
      ? Math.round(((prev.domestic - domestic) / prev.domestic) * 1000) / 10
      : 0,
  });
  refreshMoney(state);
  if (!wasAboveBreakeven && state.rentals > state.breakeven) {
    state.events.push(`Rentals passed the $${(state.breakeven / 1e6).toFixed(1)}M breakeven in week ${week}.`);
  }

  // Exhibitor behavior for next week, driven by this week's PTA.
  const pta = state.pta;
  if (!state.platformRelease || state.screens >= 2500 || pta <= 6000) {
    if (pta > 10000) state.screens = Math.min(4500, Math.round(state.screens * 1.06));
    else if (pta > 6000) state.screens = Math.min(4500, Math.round(state.screens * 1.02));
    else if (pta > 2500) state.screens = Math.round(state.screens * 0.98); // healthy hold
    else if (pta > 1500) state.screens = Math.round(state.screens * 0.85);
    else if (pta > 700) state.screens = Math.round(state.screens * 0.65);
    else state.screens = Math.round(state.screens * 0.45);
  }

  // End of run: flop pulled on PTA/screen collapse, otherwise play out.
  if (week >= MAX_WEEKS) {
    state.status = 'ended';
    state.events.push(`Run ended after ${MAX_WEEKS} weeks.`);
  } else if (
    week >= 4 && week <= 7 && state.cinemaScore < 65
    && (pta < 1500 || state.screens < 350 || (week === 6 && pta < 2500))
  ) {
    state.status = 'pulled';
    state.pulledWeek = week;
    state.events.push(`Pulled in week ${week}: PTA collapsed to $${pta.toLocaleString()}.`);
  } else if (week >= 10 && pta < 350) {
    state.status = 'ended';
    state.events.push(`Run ended in week ${week} as screens wound down.`);
  }
  refreshMoney(state); // settle backendPaid if the run just finished
  return state;
}

export function simulateRun(
  input: RunFilmInput,
  seed: number,
  weeks = MAX_WEEKS,
  ctxFn?: (week: number, state: RunState) => AdvanceContext,
): RunState {
  const state = createRun(input, seed);
  const target = Math.min(weeks, MAX_WEEKS);
  while (state.status === 'in_theaters' && state.week < target) {
    advanceRunWeek(state, ctxFn ? ctxFn(state.week + 1, state) : {});
  }
  return state;
}

/**
 * Rank exactly the films given — no filler titles are invented to pad a chart.
 * Accepts RunStates or plain {id,title,weeklyGross,previousRank} entries.
 */
export function rankChart(entries: Array<RunState | ChartEntryInput>): ChartEntry[] {
  const normalized = entries.map(e => {
    const log = (e as RunState).weeklyLog;
    const weeklyGross = (e as ChartEntryInput).weeklyGross
      ?? (log && log.length ? log[log.length - 1].worldwide : 0);
    return {
      id: String(e.id ?? ''),
      title: String(e.title ?? ''),
      weeklyGross,
      previousRank: (e as ChartEntryInput).previousRank,
    };
  });
  normalized.sort((a, b) =>
    b.weeklyGross - a.weeklyGross || a.title.localeCompare(b.title) || a.id.localeCompare(b.id));
  return normalized.map((e, i) => {
    const rank = i + 1;
    const movement: ChartEntry['movement'] = e.previousRank == null ? 'NEW'
      : rank < e.previousRank ? 'UP'
      : rank > e.previousRank ? 'DOWN'
      : 'STABLE';
    return { ...e, rank, movement };
  });
}

export function streamingDecision(
  state: RunState,
  choice: 'pvod' | 'sell' | 'hold',
): StreamingDecisionResult {
  if (choice === 'hold') {
    return { ok: true, choice, revenue: 0, rights: state.rights };
  }
  // Rights move exactly once: no selling twice, no PVOD-then-sell triple dip.
  if (state.rights !== 'theatrical') {
    return {
      ok: false, choice, revenue: 0, rights: state.rights,
      error: `Rights already moved (${state.rights}); cannot ${choice === 'sell' ? 'sell again' : 'go PVOD'}.`,
    };
  }
  const aud = normRating(state.audienceRating) / 100;
  const quality = clamp(state.cinemaScore, 0, 100) / 100;
  if (choice === 'pvod') {
    // PVOD take scales with the audience the film actually found theatrically.
    const revenue = round$(
      Math.max(state.cumulativeWorldwide, state.opening.estimate * 0.5)
      * (0.05 + 0.10 * aud) * (0.5 + 0.5 * quality),
    );
    state.rights = 'pvod';
    state.pvodActive = true;
    state.pvodRevenue = revenue;
    state.events.push(`Moved to PVOD in week ${state.week} for $${(revenue / 1e6).toFixed(1)}M; theatrical gross will be cannibalized.`);
    return { ok: true, choice, revenue, rights: state.rights };
  }
  // sell: bid is priced off actual gross and ratings, not budget hopes.
  const bid = round$(
    state.cumulativeWorldwide * (0.10 + 0.14 * aud) * (0.5 + 0.5 * quality)
    + state.budget * 0.02 * aud,
  );
  state.rights = 'streaming_sold';
  state.streamingBid = bid;
  state.events.push(`Streaming rights sold in week ${state.week} for $${(bid / 1e6).toFixed(1)}M.`);
  return { ok: true, choice, revenue: bid, rights: state.rights };
}

export function runConsequences(state: RunState): RunConsequences {
  const breakevenPct = state.breakeven > 0
    ? Math.round((state.rentals / state.breakeven) * 1000) / 10
    : 0;
  const ratio = state.breakeven > 0 ? state.rentals / state.breakeven : 0;
  const verdict: RunConsequences['verdict'] =
    ratio >= 1.5 ? 'hit' : ratio >= 1 ? 'profitable' : ratio >= 0.5 ? 'flop' : 'bomb';
  const byVerdict = {
    hit: { quoteChangePct: 25, studioTrustDelta: 15, offerDroughtWeeks: 0 },
    profitable: { quoteChangePct: 10, studioTrustDelta: 8, offerDroughtWeeks: 0 },
    flop: { quoteChangePct: -15, studioTrustDelta: -10, offerDroughtWeeks: 6 },
    bomb: { quoteChangePct: -30, studioTrustDelta: -20, offerDroughtWeeks: 12 },
  }[verdict];
  return {
    verdict,
    ...byVerdict,
    sequelGreenlit: state.rentals > state.budget + state.paSpend,
    breakevenPct,
  };
}

/**
 * Weekly residual tail after the run: decaying, still positive long after
 * theaters, and exactly 0 before the film has released.
 */
export function residualsTail(state: RunState, weeksSinceEnd: number): number {
  if (state.week === 0 || weeksSinceEnd <= 0) return 0;
  const base = Math.max(state.cumulativeWorldwide * 0.003, state.budget * 0.0002, 1000);
  const aud = 0.5 + normRating(state.audienceRating) / 100;
  return Math.max(1, round$(base * aud * Math.exp(-0.18 * (weeksSinceEnd - 1))));
}
