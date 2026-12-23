/**
 * Roadmap 3 #5 Awards — trophy cabinet / EGOT / records tests.
 * Run: npx tsx scripts/test-roadmap3-5.ts
 * Honest only: boxes exist only for real recorded wins/noms/snubs.
 */
import {
  buildTrophyCabinet, buildNominationBoxes, buildSnubBoxes, buildEgot, buildAwardRecords,
} from '../src/services/awardsCabinet';
import { AWARD_MOMENT_CHOICES, emptyAwardsState } from '../src/services/awardsRealisticService';
import type { AwardRecord, TrophyItem } from '../src/types/game';

let passed = 0; let failed = 0;
const check = (name: string, cond: boolean, detail = '') => {
  if (cond) { passed++; console.log(`  ✓ ${name}`); }
  else { failed++; console.log(`  ✗ ${name} ${detail}`); }
};

console.log('— Fresh player: honest empty —');
{
  const cabinet = buildTrophyCabinet([], []);
  check('empty cabinet, no fake trophies', cabinet.length === 0);
  check('no nomination boxes', buildNominationBoxes([]).length === 0);
  check('no snub boxes', buildSnubBoxes(emptyAwardsState()).length === 0);
  const egot = buildEgot(cabinet);
  check('EGOT all unwon', egot.every((l) => !l.won));
  check('Grammy/Tony honestly locked', egot.filter((l) => l.locked).map((l) => l.letter).join('') === 'GT');
  const rec = buildAwardRecords(cabinet, [], []);
  check('records zero/null, nothing invented',
    rec.totalWins === 0 && rec.conversionPct === null && rec.mostDecoratedFilm === null);
}

const trophies: TrophyItem[] = [
  { id: 't1', awardType: 'Academy Award', category: 'Best Actor', year: 2028, movieTitle: 'Midnight City', speechStyle: 'Emotional' },
  { id: 't2', awardType: 'Golden Globe', category: 'Best Actor — Drama', year: 2028, movieTitle: 'Midnight City' },
  { id: 't3', awardType: 'Emmy', category: 'Best Actor — Drama Series', year: 2029, movieTitle: 'Harbor Lights' },
];
const history: AwardRecord[] = [
  { id: 'h1', year: 2028, eventName: 'Academy Awards (Oscars)', category: 'Best Actor', winnerTitle: 'Midnight City', winnerName: 'Peter Star', isPlayerWinner: true, isPlayerNominated: true, movieTitle: 'Midnight City' },
  { id: 'h2', year: 2027, eventName: 'BAFTA Film Awards', category: 'Best Actor', winnerTitle: 'Rival Film', winnerName: 'Rival One', isPlayerNominated: true, movieTitle: 'Early Days', nominees: [{ title: 'Early Days', name: 'Peter Star', isPlayer: true }] },
  { id: 'h3', year: 2028, eventName: 'SAG Awards', category: 'Outstanding Cast', winnerTitle: 'Midnight City', winnerName: 'Peter Star', isPlayerWinner: true, isPlayerNominated: true, movieTitle: 'Midnight City' },
  { id: 'h4', year: 2028, eventName: 'Golden Globe Awards', category: 'Best Actor — Drama', winnerTitle: 'Midnight City', winnerName: 'Peter Star', isPlayerWinner: true, isPlayerNominated: true, movieTitle: 'Midnight City' },
];

console.log('— Cabinet boxes: film/category/year, deduped —');
{
  const cabinet = buildTrophyCabinet(trophies, history);
  // 3 trophies + SAG history win; Oscar/Globe history rows are the SAME
  // wins as trophies under different labels — must not double-box.
  check('every win one box, aliases deduped', cabinet.length === 4, `got ${cabinet.length}`);
  check('boxes carry film/category/year',
    cabinet.every((b) => b.film && b.category && b.year > 0 && b.icon));
  check('speech story on Oscar box', cabinet.some((b) => b.story.includes('Speech: emotional')));
  check('major flags on Oscar/Globe/Emmy', cabinet.filter((b) => b.major).length >= 3);
  const dup = buildTrophyCabinet(trophies, [
    { id: 'd1', year: 2028, eventName: 'Golden Globe' as AwardRecord['eventName'], category: 'Best Actor — Drama', winnerTitle: 'Midnight City', winnerName: 'Peter Star', isPlayerWinner: true, movieTitle: 'Midnight City' },
  ]);
  check('exact duplicate win deduped', dup.length === 3, `got ${dup.length}`);
}

console.log('— Nomination & snub boxes —');
{
  const noms = buildNominationBoxes(history);
  check('only losing nominations boxed', noms.length === 1 && noms[0].winnerName === 'Rival One');
  check('nomination box knows player film', noms[0].film === 'Early Days');
  const state = emptyAwardsState();
  state.nominations['oscar:2029'] = {
    ceremonyId: 'oscar', ceremonyName: 'Academy Awards (Oscars)', year: 2029,
    eligibilityYear: 2028, week: 7, categories: [], playerNominations: 0,
    snubs: [
      { ceremonyId: 'oscar', ceremonyName: 'Academy Awards (Oscars)', year: 2029, categoryId: 'oscar_actor', categoryLabel: 'Best Actor', name: 'Peter Star', title: 'Harbor Lights', isPlayer: true, rank: 6, score: 81.2, lastNomineeScore: 82.0, headline: 'SNUBBED' },
      { ceremonyId: 'oscar', ceremonyName: 'Academy Awards (Oscars)', year: 2029, categoryId: 'oscar_actor', categoryLabel: 'Best Actor', name: 'NPC', title: 'Other', isPlayer: false, rank: 7, score: 80, lastNomineeScore: 82, headline: 'snub talk' },
    ],
  };
  const snubs = buildSnubBoxes(state);
  check('only player snub boxed with rank/score', snubs.length === 1 && snubs[0].rank === 6);
}

console.log('— EGOT & records from real wins —');
{
  const cabinet = buildTrophyCabinet(trophies, history);
  const egot = buildEgot(cabinet);
  check('Emmy leg won', egot.find((l) => l.letter === 'E')!.won);
  check('Oscar leg won', egot.find((l) => l.letter === 'O')!.won);
  check('Grammy/Tony never faked', !egot.find((l) => l.letter === 'G')!.won && !egot.find((l) => l.letter === 'T')!.won);
  const rec = buildAwardRecords(cabinet, history, [
    { ceremonyId: 'oscar', ceremonyName: 'Oscars', year: 2028, eligibilityYear: 2027, categoryId: 'a', categoryLabel: 'Best Actor', winnerName: 'Peter Star', winnerTitle: 'Midnight City', winnerIsPlayer: true, nominees: [], playerNominated: true, playerWon: true },
    { ceremonyId: 'bafta', ceremonyName: 'BAFTA', year: 2027, eligibilityYear: 2026, categoryId: 'a', categoryLabel: 'Best Actor', winnerName: 'Rival One', winnerTitle: 'Rival Film', winnerIsPlayer: false, nominees: [], playerNominated: true, playerWon: false },
  ]);
  check('most decorated film is Midnight City', rec.mostDecoratedFilm?.title === 'Midnight City');
  check('biggest year 2028', rec.biggestYear?.year === 2028);
  check('first nom 2027 → first win 2028 = 1yr', rec.yearsToFirstWin === 1);
  check('conversion computed from noms', rec.conversionPct != null && rec.conversionPct > 0);
  check('recorded-era top winner present', !!rec.recordedEraTopWinner);
}

console.log('— Speech & fashion choices —');
{
  const speech = AWARD_MOMENT_CHOICES.filter((c) => !c.id.startsWith('redcarpet'));
  const fashion = AWARD_MOMENT_CHOICES.filter((c) => c.id.startsWith('redcarpet'));
  check('5 speech choices incl. dedicate-to-family', speech.length === 5 && speech.some((c) => c.id === 'dedicate_family'));
  check('4 fashion choices incl. vintage/designer', fashion.length === 4);
  check('all choices have consequences', AWARD_MOMENT_CHOICES.every((c) => c.fameXp > 0 && c.text));
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
