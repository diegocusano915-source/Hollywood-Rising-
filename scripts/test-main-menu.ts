import { hasSavedCharacter, buildContinueCard, latestReleasedFilm, formatCompact, formatMoney } from '../src/services/mainMenuModel';
let pass = 0, fail = 0; const ok = (c: boolean, m: string) => { c ? pass++ : fail++; if (!c) console.log('FAIL', m); };

// no save / untouched default: no card, nothing invented
ok(!hasSavedCharacter(null) && !hasSavedCharacter(undefined), 'no player = no save');
ok(!hasSavedCharacter({ firstName: '' }), 'empty name = no save');
ok(!hasSavedCharacter({ firstName: 'Jordan', lastName: 'Default' }), 'default Jordan = no save');
ok(buildContinueCard(null, []) === null, 'no save = no continue card');
ok(buildContinueCard({ firstName: 'Jordan' }, [{ movieTitle: 'Fake' }]) === null, 'default + movies still no card');

// fresh real character: honest zeroes, no film yet
const fresh = buildContinueCard(
  { firstName: 'Peter', lastName: 'Star', age: 21, dateWeek: 1, dateYear: 2026, money: 2500, fans: 0, fameXp: 0, moviesCompleted: 0, awardsWon: 0 },
  []
)!;
ok(fresh.name === 'Peter Star' && fresh.week === 1 && fresh.year === 2026, 'fresh name/week/year real');
ok(fresh.fans === 0 && fresh.fameXp === 0 && fresh.films === 0 && fresh.awards === 0 && fresh.money === 2500, 'fresh stats honest');
ok(fresh.latestFilm === null && !fresh.latestFilmInCinemas, 'fresh: no invented latest film');
ok(fresh.seasonNumber === 1 && fresh.seasonTitle === 'Nobody', 'fresh season Nobody');

// established save: real numbers, season from fame, latest by release date
const star = buildContinueCard(
  { firstName: 'Peter', lastName: 'Star', avatarUrl: 'a.png', age: 29, dateWeek: 30, dateYear: 2031, money: -4000, fans: 12500000, fameXp: 2600, moviesCompleted: 7, awardsWon: 3 },
  [
    { movieTitle: 'Newer Listed First', releaseWeek: 2, releaseYear: 2031, inCinemas: true },
    { movieTitle: 'Older Film', releaseWeek: 40, releaseYear: 2029 },
    { movieTitle: 'Undated', },
  ]
)!;
ok(star.seasonTitle === 'Star' && star.seasonNumber === 3, 'season from real fameXp');
ok(star.latestFilm === 'Newer Listed First' && star.latestFilmInCinemas, 'latest film by release date, in cinemas flag');
ok(star.money === -4000, 'negative cash shown honestly, not floored');
ok(latestReleasedFilm([]) === null && latestReleasedFilm(undefined) === null, 'no movies = null');
ok(latestReleasedFilm([{ movieTitle: 'A' }, { movieTitle: 'B' }])!.movieTitle === 'B', 'undated: last in save wins');
ok(latestReleasedFilm([{}, { movieTitle: 'Real' }])!.movieTitle === 'Real', 'title-less entries skipped');

// formatting
ok(formatCompact(0) === '0' && formatCompact(950) === '950', 'small numbers plain');
ok(formatCompact(12400) === '12.4K' && formatCompact(1000) === '1K', 'K formatting');
ok(formatCompact(3200000) === '3.2M' && formatCompact(1100000000) === '1.1B', 'M/B formatting');
ok(formatCompact(-2500) === '-2.5K', 'negative keeps sign');
ok(formatMoney(2500) === '$2.5K' && formatMoney(-4000) === '-$4K' && formatMoney(0) === '$0', 'money formatting');
ok(formatCompact(NaN as any) === '0', 'NaN safe');

console.log(`main-menu: ${pass} pass, ${fail} fail`);
if (fail) process.exit(1);
