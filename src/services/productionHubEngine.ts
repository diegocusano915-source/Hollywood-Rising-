/**
 * Roadmap 4 #12 — Callboard / Production Hub rules (Peter, 2026-12-24)
 * Max 3 active productions (movies, series AND sequels all count).
 * Extra signed work WAITS in a queue; the player may abandon to free a slot.
 * Sequel/renewal calls are an INVISIBLE box-office tracker: the studio
 * watches 12–20 weeks, then decides. Films cap at Part 5, series Season 10.
 * Fan demand is public; the tracker numbers (target / decision week) are not.
 */
import type { BookedProject, ReleasedMovie } from '../types/game';

export const MAX_ACTIVE_PRODUCTIONS = 3;
export const MAX_QUEUE = 5;
export const MAX_FRANCHISE_PART = 5;
export const MAX_TV_SEASON = 10;
export const SEQUEL_WATCH_MIN = 12;
export const SEQUEL_WATCH_MAX = 20;

export const isQueued = (b: BookedProject) => (b.status as string) === 'Queued';
export const isPendingOffer = (b: BookedProject) => b.status === 'Pending Negotiation';
/** Actively occupying one of the 3 hub slots. Offers and queue do not. */
export const isActiveProduction = (b: BookedProject) =>
  !b.isFilmingComplete && !isPendingOffer(b) && !isQueued(b) &&
  b.status !== 'Completed' && b.status !== 'Released';
export const isSeries = (b: { isTvSeries?: boolean; category?: string }) =>
  !!b.isTvSeries || b.category === 'TV Series';

export const activeProductions = (list: BookedProject[]) => list.filter(isActiveProduction);
export const queuedProductions = (list: BookedProject[]) => list.filter(isQueued);

/** Can this project start filming now without breaking Peter's max-3 rule? */
export function canStartNow(list: BookedProject[], candidate: BookedProject): { ok: boolean; reason?: string } {
  const active = activeProductions(list).filter((b) => b.id !== candidate.id);
  if (active.length >= MAX_ACTIVE_PRODUCTIONS)
    return { ok: false, reason: `Production Hub full (${active.length}/${MAX_ACTIVE_PRODUCTIONS}) — it will wait in the queue until a slot frees.` };
  if (isSeries(candidate) && active.some(isSeries))
    return { ok: false, reason: 'A series is already filming — only one series at a time. It will wait in the queue.' };
  return { ok: true };
}

/**
 * Promote queued work into free slots (earliest first, series rule kept).
 * Returns a new list + titles promoted this week. Never exceeds 3 active.
 */
export function promoteQueue(list: BookedProject[]): { list: BookedProject[]; promoted: string[] } {
  const promoted: string[] = [];
  let out = [...list];
  for (const q of queuedProductions(out)) {
    if (!canStartNow(out, q).ok) continue;
    out = out.map((b) => b.id === q.id
      ? { ...b, status: 'Pre-Production' as const, stageWeeksRemaining: 1, totalStageWeeks: 1,
          productionLog: [...(b.productionLog || []), { week: 0, year: 0, stage: 'Pre-Production', eventText: '🎬 A hub slot freed — queued production officially starts pre-production!', type: 'milestone' as const }] }
      : b);
    promoted.push(q.movieTitle);
  }
  return { list: out, promoted };
}

/** Queue a signed project instead of losing it when the hub is full. */
export function queueOrStart(list: BookedProject[], proj: BookedProject): { list: BookedProject[]; queued: boolean; reason?: string } {
  const check = canStartNow(list, proj);
  if (check.ok) return { list: [...list, { ...proj, status: proj.status === 'Pending Negotiation' ? proj.status : 'Pre-Production' }], queued: false };
  if (queuedProductions(list).length >= MAX_QUEUE)
    return { list, queued: false, reason: `Queue is full too (${MAX_QUEUE} waiting) — abandon something first.` };
  return { list: [...list, { ...proj, status: 'Queued' as any }], queued: true, reason: check.reason };
}

export interface AbandonResult { list: BookedProject[]; ok: boolean; cost: number; fanHit: number; message: string; promoted: string[] }
/**
 * Walk away from a production. Queued/offers: free. Filming: contract buyout
 * (10% of salary) + fan disappointment. Frees the slot for the queue.
 */
export function abandonProduction(list: BookedProject[], id: string): AbandonResult {
  const target = list.find((b) => b.id === id);
  if (!target) return { list, ok: false, cost: 0, fanHit: 0, message: 'Project not found.', promoted: [] };
  const filming = isActiveProduction(target) && target.status === 'Filming';
  const cost = filming ? Math.floor((target.salary || 0) * 0.10) : isActiveProduction(target) ? Math.floor((target.salary || 0) * 0.03) : 0;
  const fanHit = filming ? 0.02 : 0; // 2% of fans disappointed when you quit mid-shoot
  const rest = list.filter((b) => b.id !== id);
  const { list: promotedList, promoted } = promoteQueue(rest);
  return {
    list: promotedList, ok: true, cost, fanHit, promoted,
    message: cost > 0
      ? `Walked away from "${target.movieTitle}" — $${cost.toLocaleString()} contract buyout paid.${promoted.length ? ` "${promoted[0]}" takes the freed slot.` : ''}`
      : `Dropped "${target.movieTitle}" — no penalty.${promoted.length ? ` "${promoted[0]}" takes the freed slot.` : ''}`,
  };
}

/** Public fan-demand meter 0–100 from real audience score + money heat. */
export function fanDemand(movie: Pick<ReleasedMovie, 'audienceRating' | 'worldwideGross' | 'budget' | 'weeksInCinemas'>): number {
  const ratio = (movie.worldwideGross || 0) / Math.max(1, movie.budget || 1);
  const heat = Math.min(45, ratio * 12);
  const love = Math.max(0, ((movie.audienceRating || 0) - 40)) * 0.8; // 40→0, 90→40
  const staying = Math.min(15, (movie.weeksInCinemas || 0) * 1.2);
  return Math.max(0, Math.min(100, Math.round(heat + love + staying)));
}
export const fanDemandLabel = (d: number) =>
  d >= 85 ? '🔥 Fans are DEMANDING more' : d >= 65 ? '📣 Strong fan demand' : d >= 45 ? '👀 Fans are watching' : d >= 25 ? '😐 Quiet fanbase' : '🧊 Fans have moved on';

/** Deterministic cast-return roll from the title (stable, no re-roll farming). */
export function castReturn(movie: { movieTitle: string; coStarNames?: string[]; cast?: string[] }): { returning: string[]; leaving: string[] } {
  const names = (movie.coStarNames && movie.coStarNames.length ? movie.coStarNames : movie.cast || []).slice(0, 4);
  const returning: string[] = []; const leaving: string[] = [];
  names.forEach((n, i) => {
    const h = [...`${movie.movieTitle}:${n}`].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7 + i);
    (h % 100 < 68 ? returning : leaving).push(n);
  });
  return { returning, leaving };
}

export interface SequelVerdict {
  kind: 'SEQUEL' | 'RENEWAL' | 'SPINOFF' | 'NONE';
  nextInstallment: number; demand: number; salaryMultiplier: number;
  trilogyBonus: boolean; reason: string;
}
/**
 * The invisible tracker decision. Caller supplies weeks watched + the secret
 * eligibleAfter (12–20). Nothing here is shown to the player except demand.
 * Part 5 / Season 10 are hard caps; a Part-5 phenomenon can earn a spin-off.
 */
export function sequelVerdict(movie: ReleasedMovie, weeksWatched: number): SequelVerdict {
  const tv = isSeries(movie as any);
  const part = movie.franchisePart || 1;
  const season = movie.tvSeason || 1;
  const demand = fanDemand(movie);
  const none = (reason: string): SequelVerdict => ({ kind: 'NONE', nextInstallment: 0, demand, salaryMultiplier: 1, trilogyBonus: false, reason });
  const eligibleAfter = Math.min(SEQUEL_WATCH_MAX, Math.max(SEQUEL_WATCH_MIN, movie.sequelEligibleAfter || 16));
  if (weeksWatched < eligibleAfter) return none('studio still watching the run');
  const budget = movie.budget || 1500000;
  const target = (budget + ((movie as any).paSpend || Math.floor(budget * 0.5))) * (demand >= 85 ? 0.9 : 1);
  const rentals = (movie.worldwideGross || 0) * 0.45;
  const moneyOk = rentals > target;
  if (tv) {
    if (season >= MAX_TV_SEASON) return none(`Season ${MAX_TV_SEASON} is the final season`);
    if (!moneyOk || (movie.audienceRating || 0) < 60) return none('renewal target missed');
    return { kind: 'RENEWAL', nextInstallment: season + 1, demand, salaryMultiplier: 1 + demand / 500, trilogyBonus: false, reason: 'renewal target met' };
  }
  if (part >= MAX_FRANCHISE_PART) {
    if (moneyOk && demand >= 80)
      return { kind: 'SPINOFF', nextInstallment: 1, demand, salaryMultiplier: 1.15 + demand / 400, trilogyBonus: false, reason: 'franchise complete — spin-off greenlit' };
    return none(`Part ${MAX_FRANCHISE_PART} ends the franchise`);
  }
  if (!moneyOk) return none('greenlight target missed');
  const next = part + 1;
  const trilogyBonus = next === 3; // completing a trilogy pays a premium
  return {
    kind: 'SEQUEL', nextInstallment: next, demand, trilogyBonus,
    salaryMultiplier: (trilogyBonus ? 1.2 : 1) * (1 + demand / 500),
    reason: trilogyBonus ? 'trilogy finale greenlit' : 'greenlight target met',
  };
}
