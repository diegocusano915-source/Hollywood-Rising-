/**
 * INDUSTRY CYCLES — Roadmap 2, item 5.
 *
 * Hollywood itself breathes. Genre demand rises and cools (horror boom,
 * superhero fatigue…), and macro shocks roll through town in phases —
 * rumbling → active → cooling: a streaming war, an actors' strike, a
 * recession, the AI-actors panic. The player adapts or falls behind.
 *
 * Doctrine (Peter's rules):
 *  - The industry is REQUIRED and alive from Week 1: a nobody walks into
 *    a town where some genres are hot, some are cold, and a shock may be
 *    rumbling. That is the world, not fake player data.
 *  - "No fake data" protects the PLAYER: cycles never invent player fame,
 *    fans or money. They only bend real systems — casting fit/salary for
 *    a genre, box-office demand for films actually in cinemas, offer
 *    volume, streaming payouts. No film, no box-office effect.
 *  - Causes are real state where the player touches it: your released
 *    hits heat their genre, your flops cool it; shocks are town-wide and
 *    phased with warning, never instant punishment from nowhere.
 *  - Deterministic + idempotent per week, persisted, anti-repetition
 *    (headline variants, shock cooldowns, max two shocks at once).
 */

export const INDUSTRY_GENRES = [
  'Action', 'Comedy', 'Drama', 'Horror', 'Romance', 'Sci-Fi', 'Thriller', 'Indie',
] as const;
export type IndustryGenre = (typeof INDUSTRY_GENRES)[number];

export type ShockKind = 'streamingWar' | 'strike' | 'recession' | 'aiActors';
export type ShockPhase = 'rumbling' | 'active' | 'cooling';

export const SHOCK_META: Record<ShockKind, { label: string; icon: string; tag: string; blurb: string }> = {
  streamingWar: { label: 'Streaming War', icon: '📺', tag: '#StreamingWars', blurb: 'Platforms are bidding wars for content — series/streaming money up, theatrical oxygen down.' },
  strike: { label: 'Actors Strike', icon: '✊', tag: '#ActorsStrike', blurb: 'Picket lines up. New offers dry up, shoots stall — solidarity is noticed.' },
  recession: { label: 'Recession', icon: '📉', tag: '#BoxOffice', blurb: 'Audiences and studios tighten belts. Budgets, salaries and ticket sales all feel it.' },
  aiActors: { label: 'AI Actors Panic', icon: '🤖', tag: '#AIActors', blurb: 'Studios test digital performers. Unknowns get squeezed; proven names become priceless.' },
};

export interface ShockState {
  kind: ShockKind;
  phase: ShockPhase;
  /** 1..3 — how hard it bites while active. */
  intensity: number;
  weeksLeft: number;
  startedAbsWeek: number;
}

export interface IndustryEvent {
  id: string;
  kind: ShockKind | 'genreBoom' | 'genreBust';
  title: string;
  cause: string;
  consequence: string;
  week: number;
  year: number;
}

export interface IndustryState {
  version: 1;
  /** Demand index per genre, 40 (dead) .. 160 (on fire). 100 = normal. */
  genreDemand: Record<string, number>;
  /** Last week's demand, for trend arrows. */
  prevDemand: Record<string, number>;
  shocks: ShockState[];
  /** absWeek each shock last ended — cooldown before it can return. */
  shockCooldownUntil: Record<string, number>;
  events: IndustryEvent[];
  memory: Array<{ key: string; week: number; year: number; text: string }>;
  recentTexts: string[];
  lastProcessedKey: string;
  totalShifts: number;
}

export interface IndustrySnapshot {
  week: number;
  year: number;
  playerName: string;
  playerFameXp: number;
  /** Genres of player films currently in cinemas (real box-office exposure). */
  inCinemasGenres: string[];
  /** Player releases with verdicts — hits heat a genre, flops cool it. */
  released: Array<{ genre: string; gross: number; budget: number }>;
  bookedGenres: string[];
}

export interface IndustryWeekResult {
  state: IndustryState;
  events: IndustryEvent[];
  headlines: string[];
  inbox: Array<{ subject: string; body: string }>;
  /** Buzz for films actually in cinemas, from their genre's demand. */
  boxOfficeBuzzDelta: number;
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
export const industryAbsWeek = (week: number, year: number) => year * 52 + week;

export function seededIndustryRng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return ((h >>> 0) % 100000) / 100000; };
}

/** Map any project genre string onto a canonical demand genre. */
export function canonicalGenre(raw?: string | null): IndustryGenre {
  const g = (raw || '').toLowerCase();
  if (g.includes('horror')) return 'Horror';
  if (g.includes('sci') || g.includes('cyberpunk') || g.includes('fantasy') || g.includes('superhero')) return 'Sci-Fi';
  if (g.includes('romance') || g.includes('romantic')) return 'Romance';
  if (g.includes('comedy') || g.includes('musical') || g.includes('animation') || g.includes('family')) return 'Comedy';
  if (g.includes('action') || g.includes('adventure') || g.includes('western') || g.includes('war')) return 'Action';
  if (g.includes('thriller') || g.includes('mystery') || g.includes('crime')) return 'Thriller';
  if (g.includes('indie') || g.includes('biopic') || g.includes('historical')) return 'Indie';
  return 'Drama';
}

// ---- State / migration -------------------------------------------------------
export function emptyIndustryState(): IndustryState {
  const genreDemand: Record<string, number> = {};
  // A living town from Week 1: horror warm, superhero-adjacent Sci-Fi cool.
  const seed: Record<string, number> = {
    Action: 104, Comedy: 98, Drama: 100, Horror: 118,
    Romance: 92, 'Sci-Fi': 88, Thriller: 106, Indie: 96,
  };
  for (const g of INDUSTRY_GENRES) genreDemand[g] = seed[g] ?? 100;
  return {
    version: 1, genreDemand, prevDemand: { ...genreDemand },
    shocks: [], shockCooldownUntil: {}, events: [], memory: [],
    recentTexts: [], lastProcessedKey: '', totalShifts: 0,
  };
}

const SHOCKS: ShockKind[] = ['streamingWar', 'strike', 'recession', 'aiActors'];

export function ensureIndustryState(raw: any): IndustryState {
  const base = emptyIndustryState();
  if (!raw || typeof raw !== 'object') return base;
  const genreDemand = { ...base.genreDemand };
  const prevDemand = { ...base.prevDemand };
  for (const g of INDUSTRY_GENRES) {
    if (typeof raw.genreDemand?.[g] === 'number') genreDemand[g] = clamp(raw.genreDemand[g], 40, 160);
    if (typeof raw.prevDemand?.[g] === 'number') prevDemand[g] = clamp(raw.prevDemand[g], 40, 160);
    else prevDemand[g] = genreDemand[g];
  }
  const shocks: ShockState[] = (Array.isArray(raw.shocks) ? raw.shocks : [])
    .filter((s: any) => s && SHOCKS.includes(s.kind))
    .slice(0, 2)
    .map((s: any) => ({
      kind: s.kind,
      phase: (['rumbling', 'active', 'cooling'].includes(s.phase) ? s.phase : 'rumbling') as ShockPhase,
      intensity: clamp(Math.round(s.intensity || 1), 1, 3),
      weeksLeft: clamp(Math.round(s.weeksLeft || 2), 1, 14),
      startedAbsWeek: s.startedAbsWeek || 0,
    }));
  return {
    version: 1, genreDemand, prevDemand, shocks,
    shockCooldownUntil: (raw.shockCooldownUntil && typeof raw.shockCooldownUntil === 'object') ? raw.shockCooldownUntil : {},
    events: (Array.isArray(raw.events) ? raw.events : []).filter((e: any) => e && e.id && e.title).slice(0, 40),
    memory: (Array.isArray(raw.memory) ? raw.memory : []).slice(0, 40),
    recentTexts: (Array.isArray(raw.recentTexts) ? raw.recentTexts : []).slice(0, 40),
    lastProcessedKey: typeof raw.lastProcessedKey === 'string' ? raw.lastProcessedKey : '',
    totalShifts: Math.max(0, Math.round(raw.totalShifts || 0)),
  };
}

const KEY = 'hollywood_rising_industry_cycles_v1';
export function loadIndustryState(): IndustryState {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    return ensureIndustryState(raw ? JSON.parse(raw) : null);
  } catch { return emptyIndustryState(); }
}
export function saveIndustryState(state: IndustryState): void {
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* offline save best-effort */ }
}

// ---- Effects (the numbers real systems consume) ------------------------------
export function genreDemandIndex(state: IndustryState, genre?: string | null): number {
  return state.genreDemand[canonicalGenre(genre)] ?? 100;
}
export function activeShock(state: IndustryState, kind: ShockKind): ShockState | undefined {
  return state.shocks.find((s) => s.kind === kind && s.phase === 'active');
}
const shockBite = (state: IndustryState, kind: ShockKind) => {
  const s = state.shocks.find((x) => x.kind === kind);
  if (!s) return 0;
  return s.phase === 'active' ? s.intensity : s.phase === 'cooling' ? s.intensity * 0.4 : s.intensity * 0.15;
};

/** Casting score delta for a genre: hot genres want faces, cold ones don't. */
export function castingIndustryDelta(state: IndustryState, genre?: string | null, fameXp = 0): number {
  const demand = genreDemandIndex(state, genre);
  let delta = clamp(Math.round((demand - 100) / 7), -7, 8);
  // Strike: almost nobody is casting. AI panic squeezes unknowns only.
  delta -= Math.round(shockBite(state, 'strike') * 4);
  if (fameXp < 750) delta -= Math.round(shockBite(state, 'aiActors') * 2);
  else delta += Math.round(shockBite(state, 'aiActors')); // proven names priceless
  delta -= Math.round(shockBite(state, 'recession'));
  return clamp(delta, -14, 10);
}

/** Salary multiplier for new offers in a genre. */
export function salaryIndustryMultiplier(state: IndustryState, genre?: string | null): number {
  const demand = genreDemandIndex(state, genre);
  let m = 1 + (demand - 100) / 400; // 160 → 1.15, 40 → 0.85
  m -= shockBite(state, 'recession') * 0.05;
  m += shockBite(state, 'streamingWar') * 0.03;
  return clamp(Math.round(m * 1000) / 1000, 0.7, 1.3);
}

/** Box-office demand multiplier for a film's weekly gross. */
export function boxOfficeIndustryMultiplier(state: IndustryState, genres?: string[] | string | null): number {
  const list = Array.isArray(genres) ? genres : genres ? [genres] : [];
  const demand = list.length
    ? list.reduce((a, g) => a + genreDemandIndex(state, g), 0) / list.length
    : 100;
  let m = 1 + (demand - 100) / 250; // 160 → 1.24, 40 → 0.76
  m -= shockBite(state, 'recession') * 0.06;
  m -= shockBite(state, 'streamingWar') * 0.03; // theatrical oxygen down
  return clamp(Math.round(m * 1000) / 1000, 0.6, 1.4);
}

/** How many new offers the town generates (1 = normal). */
export function offerVolumeMultiplier(state: IndustryState): number {
  let m = 1;
  m -= shockBite(state, 'strike') * 0.3;
  m -= shockBite(state, 'recession') * 0.12;
  m += shockBite(state, 'streamingWar') * 0.15;
  return clamp(Math.round(m * 100) / 100, 0.1, 1.6);
}

/** Streaming payout multiplier (streaming war bids, recession cuts). */
export function streamingIndustryMultiplier(state: IndustryState): number {
  let m = 1 + shockBite(state, 'streamingWar') * 0.12 - shockBite(state, 'recession') * 0.05;
  return clamp(Math.round(m * 1000) / 1000, 0.75, 1.5);
}

export function hottestGenre(state: IndustryState): { genre: string; demand: number } {
  let best = { genre: 'Drama', demand: 0 };
  for (const g of INDUSTRY_GENRES) if ((state.genreDemand[g] ?? 0) > best.demand) best = { genre: g, demand: state.genreDemand[g] };
  return best;
}
export function coldestGenre(state: IndustryState): { genre: string; demand: number } {
  let best = { genre: 'Drama', demand: 999 };
  for (const g of INDUSTRY_GENRES) if ((state.genreDemand[g] ?? 999) < best.demand) best = { genre: g, demand: state.genreDemand[g] };
  return best;
}

// ---- Weekly tick -------------------------------------------------------------
const SHOCK_HEADLINES: Record<ShockKind, Record<ShockPhase, string[]>> = {
  streamingWar: {
    rumbling: ['Platforms quietly stockpiling scripts as streaming war brews', 'Streamers circling studios — content arms race loading'],
    active: ['STREAMING WAR: platforms bidding millions for anything with a pulse', 'Streaming giants at war — series money explodes, theaters nervous'],
    cooling: ['Streaming war cools as platforms count the cost', 'Content spending frenzy eases across town'],
  },
  strike: {
    rumbling: ['Union talks stall — strike chatter grows on sets', 'Actors weighing walkout as contract talks sour'],
    active: ['ACTORS ON STRIKE: picket lines outside every major studio', 'Strike shuts town down — shoots paused, offers frozen'],
    cooling: ['Strike deal reached — town exhales, cameras roll again', 'Picket signs down: productions scramble to restart'],
  },
  recession: {
    rumbling: ['Economists warn Hollywood: belt-tightening ahead', 'Studios trimming slates as recession fears grow'],
    active: ['RECESSION BITES: budgets slashed, audiences staying home', 'Box office winter — studios cut, salaries squeezed'],
    cooling: ['Green shoots: audiences trickling back to cinemas', 'Recession easing — studios cautiously reopening wallets'],
  },
  aiActors: {
    rumbling: ['Studios quietly testing digital performers', 'AI casting demos leak — actors alarmed'],
    active: ['AI ACTORS PANIC: digital faces auditioning against humans', 'Studios roll out AI performers — unknowns squeezed, stars priceless'],
    cooling: ['AI backlash wins rules — human faces back in demand', 'Digital performer experiment scaled back after fan revolt'],
  },
};

function pickFresh(rng: () => number, pool: string[], recent: string[]): string {
  const fresh = pool.filter((t) => !recent.includes(t));
  const list = fresh.length ? fresh : pool;
  return list[Math.floor(rng() * list.length) % list.length];
}

export function processIndustryWeek(prev: IndustryState, snap: IndustrySnapshot): IndustryWeekResult {
  const state = ensureIndustryState(JSON.parse(JSON.stringify(prev)));
  const key = `${snap.year}-${snap.week}`;
  if (state.lastProcessedKey === key) {
    return { state, events: [], headlines: [], inbox: [], boxOfficeBuzzDelta: 0 };
  }
  const abs = industryAbsWeek(snap.week, snap.year);
  const rng = seededIndustryRng(`industry:${snap.year}:${snap.week}`);
  const events: IndustryEvent[] = [];
  const headlines: string[] = [];
  const inbox: Array<{ subject: string; body: string }> = [];
  state.prevDemand = { ...state.genreDemand };

  // 1) Genre demand drift: seeded walk + mean reversion + player's real
  //    hits/flops heat/cool their genre. Booms eventually bust.
  const genreHeat: Record<string, number> = {};
  for (const r of snap.released.slice(-6)) {
    const g = canonicalGenre(r.genre);
    const ratio = r.budget > 0 ? r.gross / r.budget : 0;
    if (ratio >= 2.5) genreHeat[g] = (genreHeat[g] || 0) + 3;
    else if (ratio > 0 && ratio < 0.8) genreHeat[g] = (genreHeat[g] || 0) - 3;
  }
  for (const g of INDUSTRY_GENRES) {
    const cur = state.genreDemand[g] ?? 100;
    const walk = (rng() - 0.5) * 10;
    const reversion = (100 - cur) * 0.06;
    const fatigue = cur > 135 ? -4 : cur < 65 ? 3 : 0; // booms bust, dead genres revive
    state.genreDemand[g] = clamp(Math.round(cur + walk + reversion + fatigue + (genreHeat[g] || 0)), 40, 160);
  }
  const hot = hottestGenre(state);
  const cold = coldestGenre(state);
  if (hot.demand >= 132 && (state.prevDemand[hot.genre] ?? 100) < 132) {
    const title = pickFresh(rng, [
      `${hot.genre} BOOM: every studio in town wants a ${hot.genre} slate`,
      `${hot.genre} is printing money — casting calls triple overnight`,
    ], state.recentTexts);
    events.push({ id: `ind_boom_${abs}`, kind: 'genreBoom', title, cause: `${hot.genre} demand hit ${hot.demand}/160`, consequence: `${hot.genre} casting fit, salaries and box office all lifted while it lasts`, week: snap.week, year: snap.year });
    headlines.push(title);
  }
  if (cold.demand <= 68 && (state.prevDemand[cold.genre] ?? 100) > 68) {
    const title = pickFresh(rng, [
      `${cold.genre} fatigue: audiences have seen enough, studios shelving slates`,
      `${cold.genre} winter — demand craters, offers dry up`,
    ], state.recentTexts);
    events.push({ id: `ind_bust_${abs}`, kind: 'genreBust', title, cause: `${cold.genre} demand fell to ${cold.demand}/160`, consequence: `${cold.genre} casting, salaries and box office all dragged until it revives`, week: snap.week, year: snap.year });
    headlines.push(title);
  }

  // 2) Shocks advance phases; new ones rumble in with warning.
  const nextShocks: ShockState[] = [];
  for (const s of state.shocks) {
    s.weeksLeft -= 1;
    if (s.weeksLeft > 0) { nextShocks.push(s); continue; }
    if (s.phase === 'rumbling') {
      s.phase = 'active'; s.weeksLeft = 3 + Math.floor(rng() * 5); // 3-7 active weeks
      const title = pickFresh(rng, SHOCK_HEADLINES[s.kind].active, state.recentTexts);
      events.push({ id: `ind_${s.kind}_active_${abs}`, kind: s.kind, title, cause: `${SHOCK_META[s.kind].label} escalated from rumbling`, consequence: SHOCK_META[s.kind].blurb, week: snap.week, year: snap.year });
      headlines.push(title);
      inbox.push({ subject: `${SHOCK_META[s.kind].icon} ${SHOCK_META[s.kind].label} — it's here`, body: `${title}\n\n${SHOCK_META[s.kind].blurb}\n\nAdapt: check Industry Cycles on Home for what it does to casting, salaries and box office.` });
      nextShocks.push(s);
    } else if (s.phase === 'active') {
      s.phase = 'cooling'; s.weeksLeft = 2;
      const title = pickFresh(rng, SHOCK_HEADLINES[s.kind].cooling, state.recentTexts);
      events.push({ id: `ind_${s.kind}_cooling_${abs}`, kind: s.kind, title, cause: `${SHOCK_META[s.kind].label} ran its course`, consequence: 'Effects fade over the next two weeks', week: snap.week, year: snap.year });
      headlines.push(title);
      nextShocks.push(s);
    } else {
      state.shockCooldownUntil[s.kind] = abs + 16 + Math.floor(rng() * 16);
      state.memory.unshift({ key: `shock:${s.kind}:${abs}`, week: snap.week, year: snap.year, text: `The town survived the ${SHOCK_META[s.kind].label.toLowerCase()} (W${snap.week} ${snap.year}).` });
    }
  }
  state.shocks = nextShocks;

  // New shock rumbling? Rare, warned, never more than two at once, and
  // strike/recession never stack (town can only take so much).
  if (state.shocks.length < 2 && rng() < 0.10) {
    const candidates = SHOCKS.filter((k) =>
      !state.shocks.some((s) => s.kind === k)
      && abs >= (state.shockCooldownUntil[k] || 0)
      && !(k === 'strike' && state.shocks.some((s) => s.kind === 'recession'))
      && !(k === 'recession' && state.shocks.some((s) => s.kind === 'strike')));
    if (candidates.length) {
      const kind = candidates[Math.floor(rng() * candidates.length) % candidates.length];
      const intensity = 1 + Math.floor(rng() * 3);
      state.shocks.push({ kind, phase: 'rumbling', intensity, weeksLeft: 2, startedAbsWeek: abs });
      const title = pickFresh(rng, SHOCK_HEADLINES[kind].rumbling, state.recentTexts);
      events.push({ id: `ind_${kind}_rumbling_${abs}`, kind, title, cause: 'Trade papers are whispering', consequence: `Two weeks of warning before it bites — ${SHOCK_META[kind].blurb}`, week: snap.week, year: snap.year });
      headlines.push(title);
    }
  }

  // 3) Buzz only for films actually in cinemas, from their genre demand.
  let buzz = 0;
  if (snap.inCinemasGenres.length) {
    const avg = snap.inCinemasGenres.reduce((a, g) => a + genreDemandIndex(state, g), 0) / snap.inCinemasGenres.length;
    buzz = clamp(Math.round((avg - 100) / 25), -2, 2);
  }

  state.events = [...events, ...state.events].slice(0, 40);
  state.memory = state.memory.slice(0, 40);
  state.recentTexts = [...events.map((e) => e.title), ...state.recentTexts].slice(0, 40);
  state.totalShifts += events.length;
  state.lastProcessedKey = key;
  return { state, events, headlines, inbox, boxOfficeBuzzDelta: buzz };
}
