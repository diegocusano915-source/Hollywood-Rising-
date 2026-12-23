/**
 * HOLLYWOOD RISING — Roadmap 3 #5 Awards: Trophy Cabinet / EGOT / Records
 *
 * Pure derivation from REAL recorded state only:
 *  - trophy boxes come from trophies[] and awardHistory wins (deduped);
 *  - nomination boxes from awardHistory nominations that did not win;
 *  - snub boxes from recorded nomination-morning snubs (player only);
 *  - EGOT legs from real Emmy/Oscar wins. Grammy/Tony have no player
 *    path in the game yet (music/Broadway crossover is a parked extra),
 *    so those legs are honestly locked — never faked.
 *  - records are computed from recorded history/results, labelled as
 *    the recorded era. Nothing is invented for a fresh player.
 */

import type { AwardRecord, TrophyItem } from '../types/game';
import type { AwardsSeasonState, CeremonyResultRecord, Snub } from './awardsRealisticService';

export interface TrophyBox {
  id: string;
  eventName: string;
  category: string;
  film: string;
  year: number;
  icon: string;
  major: boolean;
  story: string;
}

export interface NominationBox {
  id: string;
  eventName: string;
  category: string;
  film: string;
  year: number;
  winnerName: string;
  story: string;
}

export interface SnubBox {
  id: string;
  ceremonyName: string;
  category: string;
  film: string;
  year: number;
  rank: number;
  score: number;
  lastNomineeScore: number;
  headline: string;
}

export interface EgotLeg {
  letter: 'E' | 'G' | 'O' | 'T';
  label: string;
  won: boolean;
  winCount: number;
  locked: boolean;
  note: string;
}

export interface AwardRecords {
  totalWins: number;
  totalNominations: number;
  conversionPct: number | null;
  majorWins: number;
  mostDecoratedFilm: { title: string; wins: number } | null;
  biggestYear: { year: number; wins: number } | null;
  sweep: { eventName: string; year: number; wins: number } | null;
  firstNominationYear: number | null;
  firstWinYear: number | null;
  yearsToFirstWin: number | null;
  longestWinDroughtYears: number | null;
  recordedEraTopWinner: { name: string; wins: number } | null;
}

const MAJOR_EVENTS = ['oscar', 'academy', 'bafta', 'golden globe', 'sag', 'emmy'];

export const isMajorEvent = (eventName: string): boolean =>
  MAJOR_EVENTS.some((m) => eventName.toLowerCase().includes(m));

export function trophyIcon(eventName: string): string {
  const e = eventName.toLowerCase();
  if (e.includes('oscar') || e.includes('academy')) return '🏆';
  if (e.includes('globe')) return '🌐';
  if (e.includes('bafta')) return '🎭';
  if (e.includes('sag')) return '🎬';
  if (e.includes('emmy')) return '📺';
  if (e.includes('critics')) return '📰';
  if (e.includes('spirit')) return '🕊️';
  if (e.includes('festival')) return '🌴';
  if (e.includes('people')) return '⭐';
  if (e.includes('mtv')) return '🍿';
  if (e.includes('breakthrough')) return '🌟';
  if (e.includes('lifetime')) return '👑';
  return '🏅';
}

// Trophy rows use trophyType labels ("Academy Award") while history rows
// use ceremony names ("Academy Awards (Oscars)") for the SAME win —
// canonicalise so one win never gets two boxes.
export function canonicalEvent(eventName: string): string {
  const e = eventName.toLowerCase();
  if (e.includes('oscar') || e.includes('academy')) return 'oscar';
  if (e.includes('globe')) return 'globe';
  if (e.includes('bafta')) return 'bafta';
  if (e.includes('sag')) return 'sag';
  if (e.includes('emmy')) return 'emmy';
  if (e.includes('critics')) return 'critics';
  if (e.includes('spirit')) return 'spirit';
  if (e.includes('festival')) return 'festival';
  if (e.includes('people')) return 'peoples';
  if (e.includes('mtv')) return 'mtv';
  if (e.includes('breakthrough')) return 'breakthrough';
  if (e.includes('lifetime')) return 'lifetime';
  return e;
}

const boxKey = (eventName: string, category: string, year: number, film: string) =>
  `${canonicalEvent(eventName)}|${category.toLowerCase()}|${year}|${film.toLowerCase()}`;

/** Every real win gets its own box. Trophies first, then history wins
 *  that have no trophy row yet (older saves), deduped. */
export function buildTrophyCabinet(
  trophies: TrophyItem[] | undefined,
  history: AwardRecord[] | undefined,
): TrophyBox[] {
  const boxes: TrophyBox[] = [];
  const seen = new Set<string>();
  for (const t of trophies || []) {
    const key = boxKey(t.awardType, t.category, t.year, t.movieTitle);
    if (seen.has(key)) continue;
    seen.add(key);
    boxes.push({
      id: t.id || key,
      eventName: t.awardType,
      category: t.category,
      film: t.movieTitle,
      year: t.year,
      icon: trophyIcon(t.awardType),
      major: isMajorEvent(t.awardType),
      story: t.speechQuote
        ? `"${t.speechQuote}"`
        : t.speechStyle
          ? `Won ${t.category} at the ${t.awardType} for "${t.movieTitle}" (${t.year}). Speech: ${t.speechStyle.toLowerCase()} and unforgettable.`
          : `Won ${t.category} at the ${t.awardType} for "${t.movieTitle}" (${t.year}).`,
    });
  }
  for (const r of history || []) {
    if (!r.isPlayerWinner) continue;
    const film = r.movieTitle || r.winnerTitle;
    const key = boxKey(r.eventName, r.category, r.year, film);
    if (seen.has(key)) continue;
    seen.add(key);
    boxes.push({
      id: r.id || key,
      eventName: r.eventName,
      category: r.category,
      film,
      year: r.year,
      icon: trophyIcon(r.eventName),
      major: isMajorEvent(r.eventName),
      story: `Won ${r.category} at the ${r.eventName} for "${film}" (${r.year}).`,
    });
  }
  return boxes.sort((a, b) => b.year - a.year || Number(b.major) - Number(a.major));
}

/** Nominations that did not become wins — their own boxes. */
export function buildNominationBoxes(history: AwardRecord[] | undefined): NominationBox[] {
  return (history || [])
    .filter((r) => r.isPlayerNominated && !r.isPlayerWinner)
    .map((r) => ({
      id: r.id || boxKey(r.eventName, r.category, r.year, r.winnerTitle),
      eventName: r.eventName,
      category: r.category,
      film: r.movieTitle || (r.nominees || []).find((n) => n.isPlayer)?.title || '—',
      year: r.year,
      winnerName: r.winnerName,
      story: `Nominated for ${r.category} at the ${r.eventName} (${r.year}). ${r.winnerName} took it home — the nomination still counts.`,
    }))
    .sort((a, b) => b.year - a.year);
}

/** Player snubs recorded on nomination mornings. */
export function buildSnubBoxes(state: AwardsSeasonState | undefined): SnubBox[] {
  if (!state?.nominations) return [];
  const snubs: Snub[] = Object.values(state.nominations).flatMap((m) => m.snubs || []);
  return snubs
    .filter((s) => s.isPlayer)
    .map((s) => ({
      id: `${s.ceremonyId}:${s.year}:${s.categoryId}`,
      ceremonyName: s.ceremonyName,
      category: s.categoryLabel,
      film: s.title,
      year: s.year,
      rank: s.rank,
      score: s.score,
      lastNomineeScore: s.lastNomineeScore,
      headline: s.headline,
    }))
    .sort((a, b) => b.year - a.year);
}

/** EGOT from real wins only. Grammy/Tony honestly locked until the
 *  music/Broadway crossover exists — no fake legs. */
export function buildEgot(cabinet: TrophyBox[]): EgotLeg[] {
  const count = (match: (e: string) => boolean) =>
    cabinet.filter((b) => match(b.eventName.toLowerCase())).length;
  const emmy = count((e) => e.includes('emmy'));
  const oscar = count((e) => e.includes('oscar') || e.includes('academy'));
  return [
    {
      letter: 'E', label: 'Emmy (TV)', won: emmy > 0, winCount: emmy, locked: false,
      note: emmy > 0 ? `${emmy} Emmy win(s) in the cabinet.` : 'Win a Primetime Emmy with a TV role.',
    },
    {
      letter: 'G', label: 'Grammy (Music)', won: false, winCount: 0, locked: true,
      note: 'Locked — no music career path in the game yet.',
    },
    {
      letter: 'O', label: 'Oscar (Film)', won: oscar > 0, winCount: oscar, locked: false,
      note: oscar > 0 ? `${oscar} Oscar win(s) in the cabinet.` : 'Win an Academy Award.',
    },
    {
      letter: 'T', label: 'Tony (Stage)', won: false, winCount: 0, locked: true,
      note: 'Locked — no Broadway/stage path in the game yet.',
    },
  ];
}

export function buildAwardRecords(
  cabinet: TrophyBox[],
  history: AwardRecord[] | undefined,
  results: CeremonyResultRecord[] | undefined,
): AwardRecords {
  const hist = history || [];
  const totalNominations = hist.filter((r) => r.isPlayerNominated).length;
  const totalWins = cabinet.length;

  const byFilm = new Map<string, number>();
  const byYear = new Map<number, number>();
  const byEventYear = new Map<string, { eventName: string; year: number; wins: number }>();
  for (const b of cabinet) {
    byFilm.set(b.film, (byFilm.get(b.film) || 0) + 1);
    byYear.set(b.year, (byYear.get(b.year) || 0) + 1);
    const k = `${b.eventName}|${b.year}`;
    const cur = byEventYear.get(k) || { eventName: b.eventName, year: b.year, wins: 0 };
    cur.wins += 1;
    byEventYear.set(k, cur);
  }
  const topOf = <T,>(entries: Array<[string, T]>, score: (v: T) => number): [string, T] | null =>
    entries.length ? entries.sort((a, b) => score(b[1]) - score(a[1]))[0] : null;

  const filmTop = topOf([...byFilm.entries()], (v) => v);
  const yearTop = [...byYear.entries()].sort((a, b) => b[1] - a[1])[0] || null;
  const sweepTop = [...byEventYear.values()].sort((a, b) => b.wins - a.wins)[0] || null;

  const nomYears = hist.filter((r) => r.isPlayerNominated).map((r) => r.year);
  const winYears = cabinet.map((b) => b.year).sort((a, b) => a - b);
  const firstNominationYear = nomYears.length ? Math.min(...nomYears) : null;
  const firstWinYear = winYears.length ? winYears[0] : null;

  let longestDrought: number | null = null;
  if (winYears.length > 1) {
    longestDrought = 0;
    for (let i = 1; i < winYears.length; i++) {
      longestDrought = Math.max(longestDrought, winYears[i] - winYears[i - 1]);
    }
  }

  // Recorded-era top winner across every recorded ceremony result.
  const winnerCounts = new Map<string, number>();
  for (const r of results || []) {
    if (!r.winnerName) continue;
    winnerCounts.set(r.winnerName, (winnerCounts.get(r.winnerName) || 0) + 1);
  }
  const eraTop = topOf([...winnerCounts.entries()], (v) => v);

  return {
    totalWins,
    totalNominations,
    conversionPct: totalNominations > 0 ? Math.round((totalWins / totalNominations) * 100) : null,
    majorWins: cabinet.filter((b) => b.major).length,
    mostDecoratedFilm: filmTop ? { title: filmTop[0], wins: filmTop[1] } : null,
    biggestYear: yearTop ? { year: yearTop[0], wins: yearTop[1] } : null,
    sweep: sweepTop && sweepTop.wins > 1 ? sweepTop : null,
    firstNominationYear,
    firstWinYear,
    yearsToFirstWin:
      firstNominationYear != null && firstWinYear != null
        ? Math.max(0, firstWinYear - firstNominationYear)
        : null,
    longestWinDroughtYears: longestDrought,
    recordedEraTopWinner: eraTop ? { name: eraTop[0], wins: eraTop[1] } : null,
  };
}
