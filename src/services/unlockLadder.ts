/**
 * UNLOCK LADDER — Roadmap 2, item 10.
 * Doors open as you rise: stations, studios, places, VIP.
 * Every requirement reads the real save (fame XP, films completed,
 * fans + platform followers, cash, principal roles) and mirrors the
 * gates already in the game (station minFame/minMovies, VIP tiers
 * 300/1000/3000, personal-studio gate 5000 fame / 15 films / $50M /
 * 20 principal roles, Director seasons 750/2000/5000/12000).
 * A locked door shows exactly what it needs and your progress.
 * Once a door opens it stays open — losing fans or cash later does
 * not slam it shut. Doors already open when the ladder first sees
 * your save are recorded silently: no retroactive rewards, no spam.
 * Week-1 nobody: starter doors open, everything else honestly locked
 * at 0 — nothing sprouts up.
 */
import { scaleFameXp } from './fameService';
export type DoorCategory = 'STATIONS' | 'STUDIOS' | 'PLACES' | 'VIP';
export type DoorMetric = 'fameXp' | 'films' | 'fans' | 'money' | 'principalRoles';
export interface DoorReq { metric: DoorMetric; need: number }
export interface DoorDef {
  id: string; category: DoorCategory; icon: string; name: string;
  tier: string; // Nobody / Breakout / Star / Empire / Legend
  blurb: string; reqs: DoorReq[];
}
export const DOOR_DEFS: DoorDef[] = [
  // STATIONS — mirrors INITIAL_TV_STATIONS minFame/minMovies
  { id: 'morning-shows', category: 'STATIONS', icon: '🌅', name: 'Morning Shows', tier: 'Nobody', blurb: 'GMA, Today, CBS Mornings — daytime couches that book unknowns with a story.', reqs: [] },
  { id: 'access-et', category: 'STATIONS', icon: '🎤', name: 'Access & ET', tier: 'Nobody', blurb: 'Access Hollywood and Entertainment Tonight start returning your calls.', reqs: [{ metric: 'fameXp', need: 300 }, { metric: 'films', need: 1 }] },
  { id: 'late-night', category: 'STATIONS', icon: '🌙', name: 'Late-Night Desks', tier: 'Breakout', blurb: 'Kimmel, The Tonight Show — the clip-hunter chairs.', reqs: [{ metric: 'fameXp', need: 1000 }, { metric: 'films', need: 3 }] },
  { id: 'prestige-press', category: 'STATIONS', icon: '📰', name: 'Prestige Press', tier: 'Star', blurb: '60 Minutes, BBC World, Sky News — serious chairs, serious questions.', reqs: [{ metric: 'fameXp', need: 2500 }, { metric: 'films', need: 5 }] },
  { id: 'global-press-tour', category: 'STATIONS', icon: '🌍', name: 'Global Press Tour', tier: 'Empire', blurb: 'Every capital wants the interview. The tour is built around your name.', reqs: [{ metric: 'fameXp', need: 5000 }, { metric: 'films', need: 8 }, { metric: 'fans', need: 5_000_000 }] },
  // STUDIOS
  { id: 'indie-casting', category: 'STUDIOS', icon: '🎬', name: 'Indie Casting Rooms', tier: 'Nobody', blurb: 'Callboard roles, short films, first credits. Where everybody starts.', reqs: [] },
  { id: 'mid-budget-lots', category: 'STUDIOS', icon: '🎥', name: 'Mid-Budget Studio Lots', tier: 'Breakout', blurb: 'Real budgets, real trailers with your name on the door.', reqs: [{ metric: 'fameXp', need: 750 }, { metric: 'films', need: 2 }] },
  { id: 'major-studio-leads', category: 'STUDIOS', icon: '🏢', name: 'Major Studio Leads', tier: 'Star', blurb: 'Warner, Universal, Silver Peak and friends cast you to carry the film.', reqs: [{ metric: 'fameXp', need: 2000 }, { metric: 'films', need: 5 }, { metric: 'fans', need: 1_000_000 }] },
  { id: 'franchise-tentpole', category: 'STUDIOS', icon: '🦸', name: 'Franchise Tentpoles', tier: 'Empire', blurb: 'Sequels are greenlit on your face. The poster is just you.', reqs: [{ metric: 'fameXp', need: 5000 }, { metric: 'films', need: 10 }, { metric: 'fans', need: 10_000_000 }] },
  { id: 'personal-studio', category: 'STUDIOS', icon: '👑', name: 'Your Own Studio', tier: 'Empire', blurb: 'Found your personal studio — lot, slate, staff, bidding wars.', reqs: [{ metric: 'fameXp', need: 5000 }, { metric: 'films', need: 15 }, { metric: 'money', need: 50_000_000 }, { metric: 'principalRoles', need: 20 }] },
  { id: 'studio-boardroom', category: 'STUDIOS', icon: '♟️', name: 'Studio Boardrooms', tier: 'Legend', blurb: 'Takeovers, mergers, hostile bids — you sit where the money decides.', reqs: [{ metric: 'fameXp', need: 12000 }, { metric: 'money', need: 250_000_000 }] },
  // PLACES
  { id: 'acting-class', category: 'PLACES', icon: '🎭', name: 'Acting Class & Cafés', tier: 'Nobody', blurb: 'Training, auditions, networking over coffee. Open to everyone.', reqs: [] },
  { id: 'red-carpet', category: 'PLACES', icon: '📸', name: 'Red-Carpet Premieres', tier: 'Breakout', blurb: 'Photographers shout your name. Fashion pages judge the fit.', reqs: [{ metric: 'fameXp', need: 750 }, { metric: 'fans', need: 100_000 }] },
  { id: 'festival-circuit', category: 'PLACES', icon: '🎞️', name: 'Festival Circuit', tier: 'Star', blurb: 'Cannes-style premieres, jury rooms, standing ovations or walkouts.', reqs: [{ metric: 'fameXp', need: 2000 }, { metric: 'films', need: 4 }] },
  { id: 'gala-circuit', category: 'PLACES', icon: '🥂', name: 'Gala Circuit', tier: 'Empire', blurb: 'Charity galas and auctions where tables cost more than houses.', reqs: [{ metric: 'fameXp', need: 5000 }, { metric: 'fans', need: 5_000_000 }, { metric: 'money', need: 5_000_000 }] },
  { id: 'walk-of-fame', category: 'PLACES', icon: '⭐', name: 'Walk of Fame', tier: 'Legend', blurb: 'Your name in the pavement. Tourists take photos with your star.', reqs: [{ metric: 'fameXp', need: 12000 }, { metric: 'fans', need: 50_000_000 }, { metric: 'films', need: 20 }] },
  // VIP — mirrors VIP_TIERS fame gates (300 / 1000 / 3000)
  { id: 'vip-insider', category: 'VIP', icon: '🎟️', name: 'VIP Insider', tier: 'Nobody', blurb: 'Insider membership: early rooms, quiet lists, first invites.', reqs: [{ metric: 'fameXp', need: 300 }] },
  { id: 'vip-black-card', category: 'VIP', icon: '💳', name: 'VIP Black Card', tier: 'Breakout', blurb: 'Black Card rooms — no queues, no lists, doors just open.', reqs: [{ metric: 'fameXp', need: 1000 }, { metric: 'money', need: 1_000_000 }] },
  { id: 'vip-legend', category: 'VIP', icon: '🏆', name: 'VIP Legend', tier: 'Star', blurb: 'Legend membership. The room rearranges itself when you arrive.', reqs: [{ metric: 'fameXp', need: 3000 }, { metric: 'fans', need: 2_000_000 }] },
];
export const DOOR_CATEGORIES: Array<{ id: DoorCategory; label: string; icon: string }> = [
  { id: 'STATIONS', label: 'Stations', icon: '📺' },
  { id: 'STUDIOS', label: 'Studios', icon: '🏢' },
  { id: 'PLACES', label: 'Places', icon: '📍' },
  { id: 'VIP', label: 'VIP', icon: '🥂' },
];

export interface LadderSnapshot {
  week: number; year: number; playerName: string;
  fameXp: number; films: number; fans: number; money: number; principalRoles: number;
}
export interface LadderState {
  version: 1;
  unlocked: Record<string, { week: number; year: number }>;
  history: Array<{ id: string; week: number; year: number; text: string }>;
  lastProcessedKey: string;
  baselined: boolean;
}
export const emptyLadderState = (): LadderState => ({ version: 1, unlocked: {}, history: [], lastProcessedKey: '', baselined: false });
const KEY = 'hollywood_rising_unlock_ladder_v1';
export function loadLadderState(): LadderState {
  try { const r = localStorage.getItem(KEY); if (r) return { ...emptyLadderState(), ...JSON.parse(r) }; } catch { /* fresh */ }
  return emptyLadderState();
}
export function saveLadderState(s: LadderState) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } }

export const fmtLadderNum = (n: number) => n >= 1e9 ? `${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : `${Math.round(n)}`;
const METRIC_LABEL: Record<DoorMetric, string> = { fameXp: 'fame XP', films: 'films', fans: 'fans', money: 'cash', principalRoles: 'principal roles' };
export function metricValue(m: DoorMetric, s: LadderSnapshot): number {
  switch (m) {
    case 'fameXp': return s.fameXp || 0;
    case 'films': return s.films || 0;
    case 'fans': return s.fans || 0;
    case 'money': return s.money || 0;
    case 'principalRoles': return s.principalRoles || 0;
  }
}
function fmtMetric(m: DoorMetric, v: number) { return m === 'money' ? `$${fmtLadderNum(v)}` : fmtLadderNum(v); }

export interface ReqProgress { metric: DoorMetric; have: number; need: number; met: boolean; pct: number; text: string }
export interface DoorProgress {
  def: DoorDef; open: boolean; recordedOpen: boolean; pct: number;
  reqs: ReqProgress[]; missingText: string;
}
export function doorProgress(def: DoorDef, s: LadderSnapshot, state?: LadderState): DoorProgress {
  const reqs: ReqProgress[] = def.reqs.map((r) => {
    const have = metricValue(r.metric, s);
    const met = have >= r.need;
    return {
      metric: r.metric, have, need: r.need, met,
      pct: r.need <= 0 ? 100 : Math.min(100, Math.floor((have / r.need) * 100)),
      text: `${fmtMetric(r.metric, have)}/${fmtMetric(r.metric, r.need)} ${METRIC_LABEL[r.metric]}`,
    };
  });
  const recordedOpen = !!state?.unlocked[def.id];
  const earned = reqs.every((r) => r.met);
  const open = recordedOpen || earned;
  // Bottleneck progress: the requirement furthest behind decides how
  // close the door really is — no averaging away a missing $50M.
  const pct = open ? 100 : reqs.length ? Math.min(...reqs.map((r) => r.pct)) : 100;
  const missing = reqs.filter((r) => !r.met)
    .map((r) => `${fmtMetric(r.metric, r.need - r.have)} more ${METRIC_LABEL[r.metric]}`);
  return { def, open, recordedOpen, pct, reqs, missingText: open ? 'OPEN' : missing.join(' · ') };
}
export function ladderProgress(s: LadderSnapshot, state?: LadderState): DoorProgress[] {
  return DOOR_DEFS.map((d) => doorProgress(d, s, state));
}
export function isDoorOpen(id: string, s: LadderSnapshot, state?: LadderState): boolean {
  const def = DOOR_DEFS.find((d) => d.id === id);
  return def ? doorProgress(def, s, state).open : false;
}
/** The locked door you are closest to opening (bottleneck progress). */
export function nextDoor(s: LadderSnapshot, state?: LadderState): DoorProgress | null {
  const locked = ladderProgress(s, state).filter((d) => !d.open);
  return locked.sort((a, b) => b.pct - a.pct)[0] || null;
}

export interface LadderResult {
  state: LadderState; headlines: string[];
  inbox: Array<{ subject: string; body: string }>;
  fameXpDelta: number; newlyOpened: string[];
}
/**
 * Weekly tick. First time the ladder sees a save it baselines: every
 * door already earned is recorded silently (no rewards/headlines for
 * progress made before the ladder existed). After that, a door whose
 * requirements are newly met opens with a headline + inbox + modest
 * fame XP, and stays open forever.
 */
export function processLadderWeek(prev: LadderState, s: LadderSnapshot): LadderResult {
  const key = `${s.year}-${s.week}`;
  const state: LadderState = JSON.parse(JSON.stringify(prev || emptyLadderState()));
  if (state.lastProcessedKey === key) return { state, headlines: [], inbox: [], fameXpDelta: 0, newlyOpened: [] };
  state.lastProcessedKey = key;
  const headlines: string[] = [], inbox: LadderResult['inbox'] = [], newlyOpened: string[] = [];
  let fameXpDelta = 0;
  const firstSight = !state.baselined;
  for (const d of ladderProgress(s, state)) {
    if (!d.open || state.unlocked[d.def.id]) continue;
    state.unlocked[d.def.id] = { week: s.week, year: s.year };
    if (firstSight) continue; // baseline: silent, no retroactive credit
    newlyOpened.push(d.def.id);
    const text = `${s.playerName} just unlocked ${d.def.name} (${d.def.tier} door). ${d.def.blurb}`;
    state.history.unshift({ id: d.def.id, week: s.week, year: s.year, text });
    headlines.push(`🔓 DOOR OPEN: ${d.def.icon} ${d.def.name} — ${s.playerName} is in. #Unlocked`);
    inbox.push({
      subject: `🔓 Unlocked: ${d.def.name}`,
      body: `${text}\n\nRequirements met: ${d.reqs.map((r) => r.text).join(' · ') || 'open to everyone'}.\nThis door stays open — it will not close if your fans or cash dip.`,
    });
    // Modest, tier-scaled: the door itself is the reward.
    fameXpDelta += scaleFameXp(d.def.tier === 'Legend' ? 60 : d.def.tier === 'Empire' ? 40 : d.def.tier === 'Star' ? 25 : d.def.tier === 'Breakout' ? 15 : 8); // paid 12/8/5/3/2
  }
  state.baselined = true;
  state.history = state.history.slice(0, 40);
  return { state, headlines, inbox, fameXpDelta, newlyOpened };
}
