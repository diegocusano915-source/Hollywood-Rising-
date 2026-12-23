/**
 * MAIN MENU MODEL — premium menu, honest numbers.
 * Everything shown on the Continue card comes from the real save:
 * name, avatar, week/year, fans, fame XP, cash, films, awards and the
 * latest actually-released film. No save (or the untouched default
 * character) means no Continue card and no invented stats.
 * Character creation and every name pool are untouched by this file.
 */
import { seasonForFame } from './invisibleDirector';

export interface MainMenuPlayerLike {
  firstName?: string;
  lastName?: string;
  avatarUrl?: string;
  age?: number;
  dateWeek?: number;
  dateYear?: number;
  money?: number;
  fans?: number;
  fameXp?: number;
  moviesCompleted?: number;
  awardsWon?: number;
}

export interface MainMenuMovieLike {
  movieTitle?: string;
  releaseWeek?: number;
  releaseYear?: number;
  worldwideGross?: number;
  inCinemas?: boolean;
}

export interface ContinueCard {
  name: string;
  avatarUrl: string;
  seasonTitle: string;
  seasonNumber: number;
  week: number;
  year: number;
  age: number | null;
  fans: number;
  fameXp: number;
  money: number;
  films: number;
  awards: number;
  latestFilm: string | null;
  latestFilmInCinemas: boolean;
}

/** A real save exists only once the player created their own character. */
export function hasSavedCharacter(player: MainMenuPlayerLike | null | undefined): boolean {
  return Boolean(
    player &&
    typeof player.firstName === 'string' &&
    player.firstName.trim().length > 0 &&
    player.firstName !== 'Jordan'
  );
}

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);

/** Latest film by real release date; undated films keep save order (last wins). */
export function latestReleasedFilm(movies: MainMenuMovieLike[] | null | undefined): MainMenuMovieLike | null {
  if (!movies || movies.length === 0) return null;
  let best: MainMenuMovieLike | null = null;
  let bestKey = -Infinity;
  movies.forEach((m, i) => {
    if (!m || !m.movieTitle) return;
    const dated = typeof m.releaseYear === 'number' && typeof m.releaseWeek === 'number';
    const key = dated ? (m.releaseYear as number) * 52 + (m.releaseWeek as number) : i;
    if (key >= bestKey) { bestKey = key; best = m; }
  });
  return best;
}

export function buildContinueCard(
  player: MainMenuPlayerLike | null | undefined,
  releasedMovies: MainMenuMovieLike[] | null | undefined
): ContinueCard | null {
  if (!hasSavedCharacter(player)) return null;
  const p = player as MainMenuPlayerLike;
  const fameXp = Math.max(0, num(p.fameXp));
  const season = seasonForFame(fameXp);
  const latest = latestReleasedFilm(releasedMovies);
  return {
    name: `${(p.firstName || '').trim()} ${(p.lastName || '').trim()}`.trim(),
    avatarUrl: typeof p.avatarUrl === 'string' ? p.avatarUrl : '',
    seasonTitle: season.title,
    seasonNumber: season.season,
    week: Math.max(1, num(p.dateWeek) || 1),
    year: num(p.dateYear) || 2026,
    age: typeof p.age === 'number' && p.age > 0 ? p.age : null,
    fans: Math.max(0, num(p.fans)),
    fameXp,
    money: num(p.money),
    films: Math.max(0, num(p.moviesCompleted)),
    awards: Math.max(0, num(p.awardsWon)),
    latestFilm: latest?.movieTitle || null,
    latestFilmInCinemas: Boolean(latest?.inCinemas),
  };
}

/** Compact honest formatting: 950, 12.4K, 3.2M, 1.1B. Negatives keep their sign. */
export function formatCompact(n: number): string {
  const v = num(n);
  const sign = v < 0 ? '-' : '';
  const a = Math.abs(v);
  if (a < 1000) return `${sign}${Math.round(a)}`;
  if (a < 1_000_000) return `${sign}${trimZero(a / 1_000)}K`;
  if (a < 1_000_000_000) return `${sign}${trimZero(a / 1_000_000)}M`;
  return `${sign}${trimZero(a / 1_000_000_000)}B`;
}

function trimZero(v: number): string {
  return v >= 100 ? String(Math.round(v)) : v.toFixed(1).replace(/\.0$/, '');
}

export function formatMoney(n: number): string {
  const v = num(n);
  return `${v < 0 ? '-' : ''}$${formatCompact(Math.abs(v))}`;
}
