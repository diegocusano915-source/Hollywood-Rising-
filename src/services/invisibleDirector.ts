/**
 * INVISIBLE DIRECTOR — Roadmap 2, Item 1.
 *
 * The storyline that never runs dry, without inventing anything:
 * - SEASONS: your career is told in seasons (Nobody → Breakout → Star →
 *   Empire → Legend), derived from real fame XP. Crossing into a new
 *   season is a finale: recorded, headlined, rewarded. Each season has a
 *   real goal (the next threshold) and an episode counter.
 * - WEEKLY CLIFFHANGER: every End Week, the Director reads the save —
 *   rival heat, scandal, partner, booked film, film in cinemas, money,
 *   auditions, season progress, old memories — and stages ONE cliffhanger
 *   caused by that real state. A Week-1 nobody gets a nobody's cliffhanger
 *   ("no role yet"), never fake fame. Kinds rotate with anti-repetition
 *   history so the same beat does not repeat week after week.
 * - PAUSE DECISION: each cliffhanger stops time on Home with 3 choices.
 *   Every choice wins something and risks something across the pressure
 *   meters. Ending the week without choosing is itself a choice: the
 *   deadline passes, the press/family/money feel it, and it is remembered.
 * - PRESSURE METERS: Fans / Industry / Press / Family / Money, computed
 *   from real numbers every week (reputation, respect, scandal, partner
 *   affection, cash vs debt). You cannot keep all five happy.
 * - MEMORY: real milestones and your decisions are written to a ledger
 *   (season entered, choice made/ignored, hit/flop, award, partner stage,
 *   scandal, hot rival). Old memories are thrown back as callbacks in
 *   later cliffhangers — the town remembers.
 * - Deterministic + idempotent per week, persisted in localStorage.
 */
import { scaleFameXp } from './fameService';

export type PressureKey = 'fans' | 'industry' | 'press' | 'family' | 'money';
export type PressureMeters = Record<PressureKey, number>;

export type CliffhangerKind =
  | 'season_finale' | 'scandal' | 'rival' | 'partner' | 'booked_film'
  | 'in_cinemas' | 'money' | 'audition' | 'memory_callback' | 'grind';

export interface DirectorChoice { id: string; label: string; hint: string; }

export interface Cliffhanger {
  id: string;
  kind: CliffhangerKind;
  title: string;
  /** The real save-state fact that caused this. */
  cause: string;
  stakes: string;
  deadlineWeek: number;
  deadlineYear: number;
  options: DirectorChoice[];
  memoryRef?: string;
}

export interface MemoryEntry {
  key: string;
  week: number;
  year: number;
  text: string;
  kind: 'season' | 'choice' | 'ignored' | 'film' | 'award' | 'partner' | 'scandal' | 'rival';
}

export interface SeasonRecord {
  season: number;
  title: string;
  enteredWeek: number;
  enteredYear: number;
  finaleText?: string;
}

export interface DirectorState {
  season: number;
  seasonStartAbsWeek: number;
  seasonHistory: SeasonRecord[];
  pressure: PressureMeters;
  cliffhanger: Cliffhanger | null;
  memory: MemoryEntry[];
  /** Anti-repetition: recent cliffhanger signatures, newest last. */
  recentBeats: string[];
  lastProcessedKey: string;
  decisionsMade: number;
  decisionsIgnored: number;
}

export interface DirectorSnapshot {
  week: number;
  year: number;
  playerName: string;
  fameXp: number;
  fans: number;
  money: number;
  debt: number;
  publicReputation: number;
  industryRespect: number;
  moviesCompleted: number;
  awardsWon: number;
  auditionsPending: number;
  rivals: Array<{ name: string; heatLevel?: string; rivalryScore?: number; resolved?: boolean }>;
  partner?: { name: string; stage: string; affection: number } | null;
  childrenCount: number;
  booked: Array<{ title: string; studio?: string; hypeScore?: number }>;
  released: Array<{ title: string; worldwideGross: number; budget?: number; inCinemas: boolean; awardsWon: number }>;
  activeScandals: Array<{ title: string; severity: string }>;
  socialFollowers: number;
}

export interface DirectorEffects {
  fansDelta: number;
  fameXpDelta: number;
  moneyDelta: number;
  publicRepDelta: number;
  industryDelta: number;
  partnerAffectionDelta: number;
}

export interface DirectorWeekResult {
  state: DirectorState;
  headlines: string[];
  inbox: Array<{ subject: string; body: string }>;
  effects: DirectorEffects;
  seasonChanged: boolean;
  ignoredDecision: boolean;
}

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const absWeek = (week: number, year: number) => year * 52 + week;
const zeroEffects = (): DirectorEffects => ({
  fansDelta: 0, fameXpDelta: 0, moneyDelta: 0, publicRepDelta: 0, industryDelta: 0, partnerAffectionDelta: 0,
});

// ---- Seasons -------------------------------------------------------------
export interface SeasonDef { season: number; title: string; minFame: number; nextFame: number | null; goal: string; }
export const SEASONS: SeasonDef[] = [
  { season: 1, title: 'Nobody', minFame: 0, nextFame: 750, goal: 'Get cast, get seen, reach 750 fame XP — become a Recognized Actor' },
  { season: 2, title: 'Breakout', minFame: 750, nextFame: 2000, goal: 'Turn recognition into a hit — reach 2,000 fame XP' },
  { season: 3, title: 'Star', minFame: 2000, nextFame: 5000, goal: 'Carry a film on your name — reach 5,000 fame XP' },
  { season: 4, title: 'Empire', minFame: 5000, nextFame: 12000, goal: 'Build beyond acting — reach 12,000 fame XP' },
  { season: 5, title: 'Legend', minFame: 12000, nextFame: null, goal: 'Protect the legacy. Every season now is about how it ends' },
];

export function seasonForFame(fameXp: number): SeasonDef {
  let def = SEASONS[0];
  for (const s of SEASONS) if (fameXp >= s.minFame) def = s;
  return def;
}

export function seasonProgress(s: DirectorSnapshot): { def: SeasonDef; pct: number; finaleNear: boolean } {
  const def = seasonForFame(s.fameXp);
  if (def.nextFame === null) return { def, pct: 100, finaleNear: false };
  const pct = clamp(((s.fameXp - def.minFame) / (def.nextFame - def.minFame)) * 100);
  return { def, pct, finaleNear: pct >= 85 };
}

// ---- Pressure meters: computed from real numbers, never invented --------
export function computePressure(s: DirectorSnapshot): PressureMeters {
  const scandalHit = s.activeScandals.reduce(
    (sum, sc) => sum + (sc.severity === 'CRITICAL' ? 30 : sc.severity === 'MODERATE' ? 18 : 8), 0);
  const hotRival = s.rivals.some((r) => !r.resolved && (r.rivalryScore || 0) >= 40);
  const fans = clamp(
    (s.publicReputation ?? 50) * 0.7
    + Math.min(25, Math.log10(Math.max(1, s.fans + s.socialFollowers)) * 4)
    - scandalHit * 0.5);
  const industry = clamp((s.industryRespect ?? 50) + Math.min(15, s.moviesCompleted * 2) + s.awardsWon * 4 - scandalHit * 0.4);
  const press = clamp(45 + Math.min(30, s.fameXp / 200) + (hotRival ? 10 : 0) - scandalHit);
  const family = s.partner
    ? clamp(s.partner.affection * 0.85 + (s.childrenCount > 0 ? 8 : 0) - (s.booked.length > 0 ? 6 : 0))
    : clamp(55 + (s.childrenCount > 0 ? 5 : 0));
  const net = s.money - s.debt;
  const money = net <= 0
    ? clamp(18 + net / 5000)
    : clamp(20 + Math.min(60, Math.log10(net + 1) * 9) - (s.debt > s.money * 0.5 ? 15 : 0));
  return { fans, industry, press, family, money };
}

// ---- State ---------------------------------------------------------------
export function emptyDirectorState(): DirectorState {
  return {
    season: 1, seasonStartAbsWeek: 0, seasonHistory: [],
    pressure: { fans: 50, industry: 50, press: 50, family: 50, money: 50 },
    cliffhanger: null, memory: [], recentBeats: [],
    lastProcessedKey: '', decisionsMade: 0, decisionsIgnored: 0,
  };
}

export function ensureDirectorState(raw: any): DirectorState {
  const base = emptyDirectorState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    season: raw.season || 1,
    seasonStartAbsWeek: raw.seasonStartAbsWeek || 0,
    seasonHistory: Array.isArray(raw.seasonHistory) ? raw.seasonHistory.slice(-10) : [],
    pressure: {
      fans: clamp(raw.pressure?.fans ?? 50), industry: clamp(raw.pressure?.industry ?? 50),
      press: clamp(raw.pressure?.press ?? 50), family: clamp(raw.pressure?.family ?? 50),
      money: clamp(raw.pressure?.money ?? 50),
    },
    cliffhanger: raw.cliffhanger || null,
    memory: Array.isArray(raw.memory) ? raw.memory.slice(-60) : [],
    recentBeats: Array.isArray(raw.recentBeats) ? raw.recentBeats.slice(-12) : [],
    lastProcessedKey: raw.lastProcessedKey || '',
    decisionsMade: raw.decisionsMade || 0,
    decisionsIgnored: raw.decisionsIgnored || 0,
  };
}

function remember(state: DirectorState, entry: MemoryEntry) {
  if (state.memory.some((m) => m.key === entry.key)) return;
  state.memory = [...state.memory, entry].slice(-60);
}

/** Write real milestones into the ledger (deduped by key). */
function recordMilestones(state: DirectorState, s: DirectorSnapshot) {
  for (const film of s.released) {
    const hit = film.budget && film.worldwideGross >= film.budget * 2;
    const flop = film.budget && film.worldwideGross < film.budget * 0.5 && !film.inCinemas;
    if (hit) remember(state, { key: `hit:${film.title}`, week: s.week, year: s.year, kind: 'film', text: `"${film.title}" was a hit — $${Math.round(film.worldwideGross / 1e6)}M worldwide` });
    if (flop) remember(state, { key: `flop:${film.title}`, week: s.week, year: s.year, kind: 'film', text: `"${film.title}" flopped and the town noticed` });
    if (film.awardsWon > 0) remember(state, { key: `award:${film.title}`, week: s.week, year: s.year, kind: 'award', text: `"${film.title}" won ${film.awardsWon} award(s)` });
  }
  if (s.partner && ['Exclusive', 'Engaged', 'Married'].includes(s.partner.stage)) {
    remember(state, { key: `partner:${s.partner.name}:${s.partner.stage}`, week: s.week, year: s.year, kind: 'partner', text: `You and ${s.partner.name} became ${s.partner.stage.toLowerCase()}` });
  }
  for (const sc of s.activeScandals) {
    remember(state, { key: `scandal:${sc.title}`, week: s.week, year: s.year, kind: 'scandal', text: `The ${sc.title} scandal (${sc.severity.toLowerCase()})` });
  }
  const hot = s.rivals.find((r) => !r.resolved && (r.rivalryScore || 0) >= 60);
  if (hot) remember(state, { key: `rival:${hot.name}`, week: s.week, year: s.year, kind: 'rival', text: `Your feud with ${hot.name} turned serious` });
}

// ---- Cliffhanger staging ---------------------------------------------------
interface Beat {
  kind: CliffhangerKind;
  signature: string;
  title: string;
  cause: string;
  stakes: string;
  options: DirectorChoice[];
  memoryRef?: string;
  weight: number;
}

const opt = (id: string, label: string, hint: string): DirectorChoice => ({ id, label, hint });

/** Every beat is caused by a real fact in the snapshot — or it does not exist. */
export function findBeats(state: DirectorState, s: DirectorSnapshot): Beat[] {
  const beats: Beat[] = [];
  const { def, pct, finaleNear } = seasonProgress(s);

  if (finaleNear) beats.push({
    kind: 'season_finale', signature: `finale:${def.season}`, weight: 90,
    title: `Season ${def.season} finale: ${def.title} is almost over`,
    cause: `You are ${pct}% through Season ${def.season} (${s.fameXp} fame XP, goal ${def.nextFame})`,
    stakes: 'How this season ends is how the town will introduce you next season.',
    options: [
      opt('finale_push', 'Push for the big finish', 'Spend energy and money chasing the moment.'),
      opt('finale_steady', 'Finish steady', 'Protect what you built. Slower, safer.'),
      opt('finale_gamble', 'Take the risky role/move', 'Could define the season — either way.'),
    ],
  });

  const scandal = s.activeScandals[0];
  if (scandal) beats.push({
    kind: 'scandal', signature: `scandal:${scandal.title}`, weight: scandal.severity === 'CRITICAL' ? 95 : 75,
    title: `The ${scandal.title} story needs an answer`,
    cause: `Active scandal: ${scandal.title} (${scandal.severity})`,
    stakes: 'Press and sponsors are deciding who you are this week.',
    options: [
      opt('own_it', 'Own it on camera', 'Fans forgive honesty. Pride pays.'),
      opt('fight_it', 'Fight it with lawyers', 'Costs real money. Might kill it.'),
      opt('starve_it', 'Starve it with silence', 'The cycle may move on. Or dig.'),
    ],
  });

  const rival = s.rivals.find((r) => !r.resolved && ((r.rivalryScore || 0) >= 40 || ['Feud', 'Arch Rival', 'Legendary Rival'].includes(r.heatLevel || '')));
  if (rival) beats.push({
    kind: 'rival', signature: `rival:${rival.name}`, weight: 70,
    title: `${rival.name} is moving on your territory`,
    cause: `Your feud with ${rival.name} is at ${rival.heatLevel || 'Feud'} heat (${rival.rivalryScore || 0})`,
    stakes: 'Roles, headlines and fans are being split between you two.',
    options: [
      opt('outwork', 'Outwork them quietly', 'Industry respects it. Fans want blood.'),
      opt('call_out', 'Call them out', 'Fans rally. Industry winces.'),
      opt('make_peace', 'Offer peace', 'Might end it — or look weak.'),
    ],
  });

  if (s.partner && s.partner.affection < 45) beats.push({
    kind: 'partner', signature: `partner_low:${s.partner.name}`, weight: 80,
    title: `${s.partner.name} is pulling away`,
    cause: `${s.partner.name}'s affection is at ${Math.round(s.partner.affection)} while you are ${s.partner.stage.toLowerCase()}`,
    stakes: 'Career pressure is being felt at home. Family meter is falling.',
    options: [
      opt('choose_home', 'Choose home this week', 'Family first. A career door may close.'),
      opt('grand_gesture', 'Grand gesture', 'Costs money. Says a lot.'),
      opt('career_first', 'Career first, fix it later', 'Later may not come.'),
    ],
  });
  else if (s.partner && ['Engaged', 'Married'].includes(s.partner.stage)) beats.push({
    kind: 'partner', signature: `partner_public:${s.partner.name}`, weight: 45,
    title: `The town wants a piece of you and ${s.partner.name}`,
    cause: `You and ${s.partner.name} are ${s.partner.stage.toLowerCase()} and the public knows`,
    stakes: 'Power-couple money is real. So is the pressure.',
    options: [
      opt('protect_home', 'Shield your privacy', 'Family first, press second.'),
      opt('share_a_little', 'Share a little, on your terms', 'Fans feel close. Boundaries blur.'),
      opt('power_couple', 'Build the power-couple brand', 'Money and attention, real pressure.'),
    ],
  });

  const booked = s.booked[0];
  if (booked) beats.push({
    kind: 'booked_film', signature: `booked:${booked.title}`, weight: 60,
    title: `"${booked.title}" needs your best week`,
    cause: `You are booked on "${booked.title}"${booked.studio ? ` for ${booked.studio}` : ''}${booked.hypeScore ? ` (hype ${Math.round(booked.hypeScore)})` : ''}`,
    stakes: 'Sets remember who showed up. So do directors.',
    options: [
      opt('method', 'Go method, all in', 'Performance up. Home feels it.'),
      opt('professional', 'Be the professional', 'Steady respect, steady life.'),
      opt('network_set', 'Work the set socially', 'Contacts now, focus split.'),
    ],
  });

  const inCinemas = s.released.find((r) => r.inCinemas);
  if (inCinemas) beats.push({
    kind: 'in_cinemas', signature: `cinemas:${inCinemas.title}`, weight: 65,
    title: `"${inCinemas.title}" is fighting for its legs`,
    cause: `"${inCinemas.title}" is in cinemas at $${Math.round(inCinemas.worldwideGross / 1e6)}M worldwide`,
    stakes: 'This week decides if it is remembered as a hit or a footnote.',
    options: [
      opt('press_tour', 'Hit the press tour hard', 'Fans and box office up. You are exhausted.'),
      opt('fan_push', 'Rally the fans directly', 'Socials loud, press unimpressed.'),
      opt('let_it_run', 'Let the film speak', 'Classy. Legs may shorten.'),
    ],
  });

  if (s.money - s.debt < 1500 || s.debt > s.money) beats.push({
    kind: 'money', signature: 'money_low', weight: 85,
    title: 'The money is getting thin',
    cause: `Cash $${Math.round(s.money).toLocaleString()} against $${Math.round(s.debt).toLocaleString()} debt`,
    stakes: 'Broke actors take bad roles. The town can smell it.',
    options: [
      opt('take_the_check', 'Take the paying gig', 'Money now, prestige later.'),
      opt('hold_out', 'Hold out for the right role', 'Respect up, runway down.'),
      opt('cut_costs', 'Cut your lifestyle hard', 'Painful. Honest. Effective.'),
    ],
  });

  if (s.auditionsPending > 0 && !booked) beats.push({
    kind: 'audition', signature: 'audition_pending', weight: 55,
    title: 'Casting is deciding on you',
    cause: `${s.auditionsPending} audition(s) pending and no role booked yet`,
    stakes: 'This is the door. How you walk through matters.',
    options: [
      opt('prep_hard', 'Prep like your life depends on it', 'It kind of does.'),
      opt('bold_choice', 'Make the bold choice in the room', 'Memorable — or too much.'),
      opt('play_safe', 'Play it safe and clean', 'Bookable. Forgettable?'),
    ],
  });

  // Memory callback: an old decision/milestone returns. Needs a real ledger.
  const callback = [...state.memory].reverse().find((m) =>
    (m.kind === 'choice' || m.kind === 'ignored' || m.kind === 'film' || m.kind === 'rival')
    && absWeek(s.week, s.year) - absWeek(m.week, m.year) >= 3);
  if (callback && s.fameXp >= 250) beats.push({
    kind: 'memory_callback', signature: `memory:${callback.key}`, weight: 50,
    title: 'The town remembers',
    cause: callback.text,
    stakes: 'An old chapter just walked back into this season.',
    memoryRef: callback.text,
    options: [
      opt('face_it', 'Face it head-on', 'Closure, whatever it costs.'),
      opt('use_it', 'Use it as fuel', 'Turn the story into momentum.'),
      opt('bury_it', 'Bury it again', 'Some doors stay closed for a reason.'),
    ],
  });

  // The grind: always available, always honest — even a nobody has a week.
  // Rotates through variants so quiet weeks never read as copy-paste.
  const grindVariants = [
    {
      title: s.moviesCompleted === 0 && !booked ? 'No role yet. The clock is loud.' : `Season ${def.season} is asking what you want`,
      stakes: 'Quiet weeks are where careers are actually built — or lost.',
      options: [
        opt('train', 'Train like a nobody with something to prove', 'Skill and fame creep up.'),
        opt('hustle', 'Hustle for meetings and rooms', 'Industry sees your face.'),
        opt('rest', 'Rest and reset', 'Family and health recover. Momentum cools.'),
      ],
    },
    {
      title: 'The callboard is watching who shows up',
      stakes: 'Casting assistants remember faces that keep appearing prepared.',
      options: [
        opt('prep_hard', 'Prep every script you can get', 'Ready before the room asks.'),
        opt('hustle', 'Work the rooms and introductions', 'Industry sees your face.'),
        opt('fan_push', 'Post like you already matter', 'Fans first, permission later.'),
      ],
    },
    {
      title: 'A quiet week is still a week on the clock',
      stakes: 'Rivals are not resting. But burned-out actors book nothing.',
      options: [
        opt('train', 'Sharpen the craft in class', 'Skill and fame creep up.'),
        opt('rest', 'Protect your energy and home', 'Family and health recover.'),
        opt('hustle', 'Chase one more meeting', 'Industry sees your face.'),
      ],
    },
  ];
  const gv = grindVariants[absWeek(s.week, s.year) % grindVariants.length];
  beats.push({
    kind: 'grind', signature: `grind:${def.season}:${absWeek(s.week, s.year) % grindVariants.length}`, weight: 20,
    title: gv.title,
    cause: s.moviesCompleted === 0 && !booked
      ? `${s.playerName} has no film booked and ${s.fameXp} fame XP — Season ${def.season}: ${def.title}`
      : `Season ${def.season} (${def.title}) at ${pct}% — goal: ${def.goal}`,
    stakes: gv.stakes,
    options: gv.options,
  });

  return beats;
}

function pickBeat(state: DirectorState, s: DirectorSnapshot): Beat {
  const beats = findBeats(state, s);
  // Anti-repetition: a beat staged in the last 3 weeks is benched unless
  // it is the only real thing happening (grind is always the floor).
  const recent = state.recentBeats.slice(-3);
  const fresh = beats.filter((b) => !recent.includes(b.signature));
  const pool = fresh.length > 0 ? fresh : beats;
  return [...pool].sort((a, b) => b.weight - a.weight)[0];
}

// ---- Choice resolution -----------------------------------------------------
export function resolveDirectorChoice(
  stateIn: DirectorState, choiceId: string, s: DirectorSnapshot,
): { state: DirectorState; effects: DirectorEffects; message: string } {
  const state = ensureDirectorState(JSON.parse(JSON.stringify(stateIn)));
  const effects = zeroEffects();
  const cliff = state.cliffhanger;
  if (!cliff) return { state, effects, message: 'No decision is waiting.' };
  const choice = cliff.options.find((o) => o.id === choiceId);
  if (!choice) return { state, effects, message: 'Unknown choice.' };

  const fanBase = Math.max(0, s.fans);
  let message = '';
  const bold = ['finale_gamble', 'call_out', 'method', 'press_tour', 'bold_choice', 'power_couple', 'use_it', 'hustle'];
  const steady = ['finale_steady', 'outwork', 'professional', 'play_safe', 'let_it_run', 'protect_home', 'hold_out', 'bury_it'];
  const home = ['choose_home', 'rest', 'grand_gesture'];
  const moneyMoves: Record<string, number> = {
    fight_it: -Math.min(30000, Math.max(2000, Math.round(fanBase * 0.02))),
    grand_gesture: -Math.min(20000, Math.max(500, Math.round(s.money * 0.05))),
    power_couple: Math.round(Math.min(80000, fanBase * 0.04)),
    take_the_check: Math.round(Math.max(2000, Math.min(60000, 3000 + s.fameXp * 4))),
    cut_costs: Math.round(Math.max(500, Math.min(15000, s.money * 0.03))),
    finale_push: -Math.min(25000, Math.max(1000, Math.round(s.money * 0.04))),
  };

  if (bold.includes(choiceId)) {
    effects.fansDelta = Math.round(fanBase * 0.006) + 25;
    effects.fameXpDelta = scaleFameXp(45); // paid 9
    effects.publicRepDelta = choiceId === 'call_out' ? -2 : 1;
    effects.industryDelta = choiceId === 'call_out' || choiceId === 'method' ? -2 : 1;
    if (choiceId === 'method' || choiceId === 'press_tour') effects.partnerAffectionDelta = -4;
    message = 'Bold. The timeline noticed, and so did the town.';
  } else if (steady.includes(choiceId)) {
    effects.industryDelta = 3;
    effects.publicRepDelta = 2;
    effects.fameXpDelta = scaleFameXp(20); // paid 4
    if (choiceId === 'protect_home') effects.partnerAffectionDelta = 4;
    if (choiceId === 'hold_out') effects.moneyDelta = -Math.min(3000, Math.round(s.money * 0.02));
    message = 'Steady. Not loud — but the right people saw it.';
  } else if (home.includes(choiceId)) {
    effects.partnerAffectionDelta = choiceId === 'grand_gesture' ? 8 : 6;
    effects.fameXpDelta = scaleFameXp(5); // paid 1
    effects.industryDelta = choiceId === 'choose_home' ? -2 : 0;
    message = 'Home felt chosen. That compounds.';
  } else if (choiceId === 'own_it' || choiceId === 'face_it') {
    effects.publicRepDelta = 3;
    effects.fansDelta = Math.round(fanBase * 0.004);
    effects.fameXpDelta = scaleFameXp(30); // paid 6
    message = 'Honesty read as strength. Forgiveness is real currency.';
  } else if (choiceId === 'train' || choiceId === 'prep_hard') {
    effects.fameXpDelta = scaleFameXp(35); // paid 7
    effects.industryDelta = 1;
    message = 'Quiet work. It shows up later, in rooms that matter.';
  } else if (choiceId === 'fan_push' || choiceId === 'share_a_little') {
    effects.fansDelta = Math.round(fanBase * 0.008) + 40;
    effects.fameXpDelta = scaleFameXp(25); // paid 5
    if (choiceId === 'share_a_little') effects.partnerAffectionDelta = -2;
    message = 'Your fans showed up loud. The press took notes.';
  } else {
    effects.fameXpDelta = scaleFameXp(15); // paid 3
    message = 'A choice was made. The season moved.';
  }
  if (moneyMoves[choiceId]) effects.moneyDelta += moneyMoves[choiceId];
  // Never spend money the player does not have.
  if (effects.moneyDelta < 0) effects.moneyDelta = -Math.min(s.money, Math.abs(effects.moneyDelta));

  remember(state, {
    key: `choice:${cliff.id}:${choiceId}`, week: s.week, year: s.year, kind: 'choice',
    text: `Week ${s.week}: you chose "${choice.label}" — ${cliff.title.toLowerCase()}`,
  });
  state.decisionsMade += 1;
  state.cliffhanger = null;
  state.pressure = computePressure(s);
  return { state, effects, message };
}

// ---- Weekly tick -------------------------------------------------------------
export function processDirectorWeek(stateIn: DirectorState, s: DirectorSnapshot): DirectorWeekResult {
  const state = ensureDirectorState(JSON.parse(JSON.stringify(stateIn)));
  const effects = zeroEffects();
  const headlines: string[] = [];
  const inbox: DirectorWeekResult['inbox'] = [];
  const key = `${s.year}-${s.week}`;
  if (state.lastProcessedKey === key) {
    return { state, headlines, inbox, effects, seasonChanged: false, ignoredDecision: false };
  }
  const firstRun = state.lastProcessedKey === '';
  state.lastProcessedKey = key;

  recordMilestones(state, s);
  state.pressure = computePressure(s);

  // Ignored pause decision: deadline passed while it sat on Home.
  let ignoredDecision = false;
  if (state.cliffhanger && absWeek(s.week, s.year) > absWeek(state.cliffhanger.deadlineWeek, state.cliffhanger.deadlineYear)) {
    ignoredDecision = true;
    const old = state.cliffhanger;
    state.decisionsIgnored += 1;
    remember(state, {
      key: `ignored:${old.id}`, week: s.week, year: s.year, kind: 'ignored',
      text: `Week ${s.week}: you let "${old.title}" decide itself`,
    });
    effects.publicRepDelta -= 2;
    effects.fansDelta -= Math.round(Math.max(0, s.fans) * 0.003);
    if (old.kind === 'partner') effects.partnerAffectionDelta -= 5;
    headlines.push(`⏳ Deadline passed: ${old.title} — silence decided it`);
    state.cliffhanger = null;
  }

  // Season crossing = finale.
  let seasonChanged = false;
  const def = seasonForFame(s.fameXp);
  if (firstRun) {
    state.season = def.season;
    state.seasonStartAbsWeek = absWeek(s.week, s.year);
    if (!state.seasonHistory.some((r) => r.season === def.season)) {
      state.seasonHistory.push({ season: def.season, title: def.title, enteredWeek: s.week, enteredYear: s.year });
    }
    remember(state, { key: `season:${def.season}`, week: s.week, year: s.year, kind: 'season', text: `Season ${def.season} began: ${def.title}` });
  } else if (def.season > state.season) {
    seasonChanged = true;
    const prev = SEASONS[state.season - 1];
    const finaleText = `Season ${prev.season} (${prev.title}) ended at ${s.fameXp} fame XP, ${s.moviesCompleted} film(s), ${s.fans.toLocaleString()} fans.`;
    const rec = state.seasonHistory.find((r) => r.season === prev.season);
    if (rec) rec.finaleText = finaleText;
    state.season = def.season;
    state.seasonStartAbsWeek = absWeek(s.week, s.year);
    state.seasonHistory.push({ season: def.season, title: def.title, enteredWeek: s.week, enteredYear: s.year });
    state.seasonHistory = state.seasonHistory.slice(-10);
    remember(state, { key: `season:${def.season}`, week: s.week, year: s.year, kind: 'season', text: `Season ${def.season} began: ${def.title} — ${finaleText}` });
    effects.fansDelta += Math.round(Math.max(0, s.fans) * 0.02) + 100;
    effects.fameXpDelta += scaleFameXp(50); // season finale, paid 10
    headlines.push(`🎬 SEASON ${def.season}: ${def.title} — ${s.playerName} levels up the story`);
    inbox.push({
      subject: `🎬 Season ${def.season}: ${def.title}`,
      body: `${finaleText}\n\nNew season goal: ${def.goal}.\nPressure now — Fans ${state.pressure.fans} · Industry ${state.pressure.industry} · Press ${state.pressure.press} · Family ${state.pressure.family} · Money ${state.pressure.money}.`,
    });
  }

  // Stage this week's cliffhanger (if none is already waiting).
  if (!state.cliffhanger) {
    const beat = pickBeat(state, s);
    const deadlineAbs = absWeek(s.week, s.year) + 1;
    state.cliffhanger = {
      id: `director_${s.year}_${s.week}_${beat.kind}`,
      kind: beat.kind, title: beat.title, cause: beat.cause, stakes: beat.stakes,
      deadlineWeek: ((deadlineAbs - 1) % 52) + 1,
      deadlineYear: Math.floor((deadlineAbs - 1) / 52),
      options: beat.options, memoryRef: beat.memoryRef,
    };
    state.recentBeats = [...state.recentBeats, beat.signature].slice(-12);
    headlines.push(`🎭 ${beat.title} — decision waiting on Home`);
  }

  return { state, headlines, inbox, effects, seasonChanged, ignoredDecision };
}

/** Episode = weeks spent in the current season (1-based). */
export function episodeNumber(state: DirectorState, s: { week: number; year: number }): number {
  if (!state.seasonStartAbsWeek) return 1;
  return Math.max(1, absWeek(s.week, s.year) - state.seasonStartAbsWeek + 1);
}

// ---- Persistence -------------------------------------------------------------
const KEY = 'hollywood_rising_invisible_director_v1';
export function loadDirectorState(): DirectorState {
  try { return ensureDirectorState(JSON.parse(localStorage.getItem(KEY) || 'null')); }
  catch { return emptyDirectorState(); }
}
export function saveDirectorState(state: DirectorState): void {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* best-effort */ }
}
