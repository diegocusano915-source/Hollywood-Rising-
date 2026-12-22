/**
 * Awards realistic simulation tests.
 * Run: npx tsx scripts/test-awards-realistic.ts
 * Pure engine only — no save, no network, no fake contenders.
 */
import {
  CEREMONY_DEFS, ceremonyById, emptyAwardsState, ensureAwardsState,
  registerWorks, rankCategory, tickAwards, validateCampaign, applyCampaign,
  campaignBoost, workEligible, preferentialCount, getRaceTracker,
  resolveAwardMoment,
} from '../src/services/awardsRealisticService';
import type { AwardWork, AwardPlayer } from '../src/services/awardsRealisticService';

let passed = 0; let failed = 0;
const check = (name: string, cond: boolean, detail = '') => {
  if (cond) { passed++; console.log(`  ✓ ${name}`); }
  else { failed++; console.log(`  ✗ ${name} ${detail}`); }
};

const player: AwardPlayer = {
  name: 'Peter Star', gender: 'Male', talent: 85, fans: 600000,
  fameXp: 5000, socialFollowers: 800000, careerFilms: 6,
};
let seq = 0;
const film = (over: Partial<AwardWork> = {}): AwardWork => ({
  id: `w${++seq}`, title: `Film ${seq}`, kind: 'film', releaseYear: 2026,
  releaseWeek: 30, genres: ['Drama'], critic: 85, audience: 85,
  gross: 80_000_000, budget: 40_000_000, studio: 'Major Studio',
  director: `Director ${seq}`,
  lead: { name: `Actor ${seq}`, gender: seq % 2 ? 'Male' : 'Female', talent: 85, careerFilms: 8 },
  supporting: [{ name: `Support ${seq}`, gender: seq % 2 ? 'Female' : 'Male', talent: 82, careerFilms: 9 }],
  ...over,
});
const playerFilm = (over: Partial<AwardWork> = {}): AwardWork => film({
  title: 'Player Film', isPlayerWork: true, playerRole: 'Lead',
  lead: { name: player.name, gender: 'Male', talent: 85, isPlayer: true, careerFilms: 6, fans: 600000, socialFollowers: 800000 },
  ...over,
});
const field = (n: number, critic = 85) => Array.from({ length: n }, () => film({ critic, audience: critic }));

console.log('— Nobody / no fake padding —');
{
  const state = emptyAwardsState();
  const tick = tickAwards(state, 9, 2027, [], player); // Oscar week, no works
  check('no works => no ceremony invented', tick.ceremonies.length === 0);
  const oscar = ceremonyById('oscar')!;
  const actor = oscar.categories.find((c) => c.id === 'oscar_actor')!;
  const race = rankCategory(state, oscar, actor, 2027, 9, 2027, player);
  check('empty field => zero nominees, never padded', race.nominees.length === 0);
  // Weak field below the bar: fewer nominees, not filled to five.
  const weak = registerWorks(emptyAwardsState(), field(8, 40));
  const weakRace = rankCategory(weak, oscar, actor, 2027, 9, 2027, player);
  check('below-bar field => fewer than 5 nominees', weakRace.nominees.length < 5, `got ${weakRace.nominees.length}`);
}

console.log('— Player not auto-nominated / snub —');
{
  // Six stronger male-led dramas + a decent player film => player ranks 7th.
  const strong = Array.from({ length: 6 }, (_, i) => film({
    title: `Strong ${i}`, critic: 96, audience: 94, gross: 300_000_000,
    lead: { name: `Rival ${i}`, gender: 'Male', talent: 95, careerFilms: 10 },
  }));
  const mine = playerFilm({ critic: 88, audience: 86, gross: 90_000_000 });
  const state = registerWorks(emptyAwardsState(), [...strong, mine]);
  const oscar = ceremonyById('oscar')!;
  const actor = oscar.categories.find((c) => c.id === 'oscar_actor')!;
  const race = rankCategory(state, oscar, actor, 2027, 7, 2027, player);
  check('player not in nominees when outscored', !race.nominees.some((n) => n.isPlayer),
    race.nominees.map((n) => `${n.name}:${n.score}`).join(','));
  check('exactly 5 acting nominees', race.nominees.length === 5);
  // Nomination morning at week 7 (Oscar week 9 - 2) produces a snub.
  const tick = tickAwards(state, 7, 2027, [], player);
  const morning = tick.nominationMornings.find((m) => m.ceremonyId === 'oscar');
  check('nomination morning fires 2 weeks out', !!morning);
  check('player snub recorded with rank/score', !!morning?.snubs.some((s) => s.isPlayer && s.rank > 5),
    JSON.stringify(morning?.snubs));
  // Idempotent: same week again does nothing twice.
  const tick2 = tickAwards(tick.state, 7, 2027, [], player);
  check('idempotent nomination morning', tick2.nominationMornings.length === 0);
  const cer = tickAwards(tick.state, 9, 2027, [], player);
  const cer2 = tickAwards(cer.state, 9, 2027, [], player);
  check('idempotent ceremony (no double award)', cer.ceremonies.length >= 1 && cer2.ceremonies.length === 0);
}

console.log('— Correct recipients / gender / dedupe —');
{
  const works = [
    ...Array.from({ length: 6 }, (_, i) => film({
      title: `F${i}`, critic: 90,
      lead: { name: `Man ${i}`, gender: 'Male', talent: 90, careerFilms: 8 },
      supporting: [{ name: `Woman Sup ${i}`, gender: 'Female', talent: 88, careerFilms: 8 }],
      director: `Dir ${i}`,
    })),
    ...Array.from({ length: 6 }, (_, i) => film({
      title: `G${i}`, critic: 90,
      lead: { name: `Woman ${i}`, gender: 'Female', talent: 90, careerFilms: 8 },
    })),
  ];
  const state = registerWorks(emptyAwardsState(), works);
  const oscar = ceremonyById('oscar')!;
  const actress = rankCategory(state, oscar, oscar.categories.find((c) => c.id === 'oscar_actress')!, 2027, 7, 2027, player);
  check('Best Actress nominees are all women', actress.nominees.every((n) => n.gender === 'Female'));
  const director = rankCategory(state, oscar, oscar.categories.find((c) => c.id === 'oscar_director')!, 2027, 7, 2027, player);
  check('Best Director nominees are directors, not actors', director.nominees.every((n) => n.name.startsWith('Dir')));
  const picture = rankCategory(state, oscar, oscar.categories.find((c) => c.id === 'oscar_picture')!, 2027, 7, 2027, player);
  check('Best Picture nominees are films (5-10)', picture.nominees.length >= 5 && picture.nominees.length <= 10 &&
    picture.nominees.every((n) => n.name === n.title));
  const supActress = rankCategory(state, oscar, oscar.categories.find((c) => c.id === 'oscar_supporting_actress')!, 2027, 7, 2027, player);
  check('Supporting Actress comes from supporting credits', supActress.nominees.every((n) => n.name.startsWith('Woman Sup')));
  const names = actress.nominees.map((n) => n.name);
  check('no duplicate person in a category', new Set(names).size === names.length);
}

console.log('— Vote split / category fraud —');
{
  const one = film({ title: 'Solo', critic: 90, lead: { name: 'Split Star', gender: 'Male', talent: 90, careerFilms: 8 } });
  const base = registerWorks(emptyAwardsState(), [one, ...field(5, 80)]);
  const oscar = ceremonyById('oscar')!;
  const actorCat = oscar.categories.find((c) => c.id === 'oscar_actor')!;
  const soloScore = rankCategory(base, oscar, actorCat, 2027, 7, 2027, player)
    .ranked.find((n) => n.name === 'Split Star')!.score;
  const two = film({ title: 'Second', critic: 89, lead: { name: 'Split Star', gender: 'Male', talent: 90, careerFilms: 8 } });
  const split = registerWorks(emptyAwardsState(), [one, two, ...field(5, 80)]);
  const splitRace = rankCategory(split, oscar, actorCat, 2027, 7, 2027, player);
  const splitScore = splitRace.ranked.find((n) => n.name === 'Split Star')!.score;
  check('two contending works split the vote', splitScore < soloScore, `${soloScore} -> ${splitScore}`);
  check('split explained in reasons', splitRace.ranked.find((n) => n.name === 'Split Star')!.reasons.some((r) => r.includes('Vote split')));
  // Category fraud
  const mine = playerFilm({ critic: 92 });
  let st = registerWorks(emptyAwardsState(), [mine, ...field(6, 85)]);
  st = applyCampaign(st, mine, 'placement_supporting', 40, 2026).state;
  const supCat = oscar.categories.find((c) => c.id === 'oscar_supporting_actor')!;
  const supRace = rankCategory(st, oscar, supCat, 2027, 7, 2027, player);
  const fraud = supRace.ranked.find((n) => n.isPlayer);
  check('lead-in-supporting flagged as category fraud', !!fraud?.categoryFraud);
  const leadRace = rankCategory(st, oscar, actorCat, 2027, 7, 2027, player);
  check('fraud placement removes lead entry', !leadRace.ranked.some((n) => n.isPlayer));
}

console.log('— Genre bias: Globe comedy vs Oscar —');
{
  const comedy = playerFilm({ title: 'Big Comedy', genres: ['Comedy'], critic: 90, audience: 92, gross: 250_000_000 });
  const dramas = Array.from({ length: 6 }, (_, i) => film({
    title: `Drama ${i}`, critic: 88, audience: 86,
    lead: { name: `Drama Man ${i}`, gender: 'Male', talent: 88, careerFilms: 8 },
  }));
  const state = registerWorks(emptyAwardsState(), [comedy, ...dramas]);
  const globe = ceremonyById('globe')!;
  const globeComedy = rankCategory(state, globe, globe.categories.find((c) => c.id === 'globe_actor_comedy')!, 2027, 52, 2026, player);
  check('comedy performance races in Globe Comedy', globeComedy.nominees.some((n) => n.isPlayer));
  const globeDrama = rankCategory(state, globe, globe.categories.find((c) => c.id === 'globe_actor_drama')!, 2027, 52, 2026, player);
  check('comedy performance excluded from Globe Drama', !globeDrama.ranked.some((n) => n.isPlayer));
  const oscar = ceremonyById('oscar')!;
  const oscarRace = rankCategory(state, oscar, oscar.categories.find((c) => c.id === 'oscar_actor')!, 2027, 7, 2027, player);
  const oscarScore = oscarRace.ranked.find((n) => n.isPlayer)?.score ?? 0;
  const globeScore = globeComedy.ranked.find((n) => n.isPlayer)?.score ?? 0;
  check('same comedy scores lower with Academy genre bias', oscarScore < globeScore, `oscar ${oscarScore} globe ${globeScore}`);
}

console.log('— Spirit budget cap / Emmy TV only / eligibility windows —');
{
  const spirit = ceremonyById('spirit')!;
  const big = film({ budget: 120_000_000 });
  const indie = film({ budget: 8_000_000 });
  const unknown = film({ budget: undefined });
  check('Spirit: big budget ineligible', !workEligible(spirit, 2027, big).eligible);
  check('Spirit: indie budget eligible', workEligible(spirit, 2027, indie).eligible);
  check('Spirit: unknown budget ineligible (never guessed)', !workEligible(spirit, 2027, unknown).eligible);
  const emmy = ceremonyById('emmy')!;
  check('Emmy: film ineligible', !workEligible(emmy, 2026, film({ releaseWeek: 20 })).eligible);
  check('Emmy: TV in season eligible', workEligible(emmy, 2026,
    film({ kind: 'tv', releaseWeek: 20, gross: 0, viewership: 50_000_000 })).eligible);
  check('Emmy: TV after ceremony waits for next season', !workEligible(emmy, 2026,
    film({ kind: 'tv', releaseWeek: 45, gross: 0, viewership: 50_000_000 })).eligible);
  const oscar = ceremonyById('oscar')!;
  check('Oscar: same film not eligible two years running',
    workEligible(oscar, 2027, film({ releaseYear: 2026 })).eligible &&
    !workEligible(oscar, 2028, film({ releaseYear: 2026 })).eligible);
}

console.log('— Fan vote (People\'s Choice) —');
{
  const beloved = playerFilm({ title: 'Beloved Hit', critic: 55, audience: 95, gross: 600_000_000 });
  const acclaimed = Array.from({ length: 5 }, (_, i) => film({
    title: `Acclaimed ${i}`, critic: 97, audience: 80, gross: 30_000_000,
    lead: { name: `Critics Darling ${i}`, gender: 'Male', talent: 95, careerFilms: 9 },
  }));
  const state = registerWorks(emptyAwardsState(), [beloved, ...acclaimed]);
  const pc = ceremonyById('peoples')!;
  const pcRace = rankCategory(state, pc, pc.categories.find((c) => c.id === 'pc_actor')!, 2026, 44, 2026, player);
  check('fan vote rewards gross/audience/social over critics', pcRace.nominees[0]?.isPlayer === true,
    pcRace.nominees.map((n) => `${n.name}:${n.score}`).join(','));
  const critics = ceremonyById('critics')!;
  const ccRace = rankCategory(state, critics, critics.categories.find((c) => c.id === 'cc_actor')!, 2026, 47, 2026, player);
  check('critics body does not crown the fan favourite', ccRace.nominees[0]?.isPlayer !== true);
}

console.log('— Overdue / precursor —');
{
  const mine = playerFilm({ critic: 90, audience: 88 });
  const rivals = Array.from({ length: 5 }, (_, i) => film({
    title: `R${i}`, critic: 90, audience: 88, gross: 80_000_000,
    lead: { name: `Peer ${i}`, gender: 'Male', talent: 85, careerFilms: 8 },
  }));
  const plain = registerWorks(emptyAwardsState(), [mine, ...rivals]);
  const oscar = ceremonyById('oscar')!;
  const actorCat = oscar.categories.find((c) => c.id === 'oscar_actor')!;
  const plainScore = rankCategory(plain, oscar, actorCat, 2027, 7, 2027, player)
    .ranked.find((n) => n.isPlayer)!.score;
  const overdueState = registerWorks(emptyAwardsState(), [mine, ...rivals]);
  overdueState.career[player.name] = { noms: 6, wins: 0, majorNoms: 5, majorWins: 0, lastNomYear: 2026, firstYear: 2022 };
  const overdueScore = rankCategory(overdueState, oscar, actorCat, 2027, 7, 2027, player)
    .ranked.find((n) => n.isPlayer)!.score;
  check('overdue narrative lifts the race', overdueScore > plainScore, `${plainScore} -> ${overdueScore}`);
  const precursorState = registerWorks(emptyAwardsState(), [mine, ...rivals]);
  precursorState.results.push({
    ceremonyId: 'globe', ceremonyName: 'Golden Globe Awards', year: 2027, eligibilityYear: 2026,
    categoryId: 'globe_actor_drama', categoryLabel: 'Best Actor — Drama',
    winnerName: player.name, winnerTitle: mine.title, winnerIsPlayer: true,
    nominees: [{ name: player.name, title: mine.title, isPlayer: true, score: 90, oddsPct: 40 }],
    playerNominated: true, playerWon: true,
  });
  const precursorScore = rankCategory(precursorState, oscar, actorCat, 2027, 7, 2027, player)
    .ranked.find((n) => n.isPlayer)!.score;
  check('precursor win moves Oscar odds', precursorScore > plainScore, `${plainScore} -> ${precursorScore}`);
}

console.log('— Campaign: diminishing, deadline, cannot buy —');
{
  const mine = playerFilm({ critic: 80, budget: 20_000_000 });
  let state = registerWorks(emptyAwardsState(), [mine]);
  const oscar = ceremonyById('oscar')!;
  const before = campaignBoost(state, mine, oscar, 'nominations', 40, 2026).points;
  state = applyCampaign(state, mine, 'ads', 40, 2026).state;
  const afterAds = campaignBoost(state, mine, oscar, 'nominations', 40, 2026).points;
  state = applyCampaign(state, mine, 'blitz', 41, 2026).state;
  const afterBlitz = campaignBoost(state, mine, oscar, 'nominations', 41, 2026).points;
  state = applyCampaign(state, mine, 'dinners', 42, 2026).state;
  state = applyCampaign(state, mine, 'screenings', 43, 2026).state;
  const afterAll = campaignBoost(state, mine, oscar, 'nominations', 43, 2026).points;
  check('campaign helps a little', afterAds > before);
  check('campaign is capped (cannot buy a win)', afterAll <= 6.01, `got ${afterAll}`);
  check('diminishing returns', (afterBlitz - afterAds) > (afterAll - afterBlitz),
    `${afterAds} ${afterBlitz} ${afterAll}`);
  const repeat = validateCampaign(state, mine, 'ads', 44, 2026);
  check('repeating same action soon is rejected', !repeat.ok);
  const stale = film({ releaseYear: 2020, isPlayerWork: true, playerRole: 'Lead' });
  const late = validateCampaign(state, stale, 'blitz', 40, 2026);
  check('no eligible ceremony => deadline rejection', !late.ok && /Deadlines are real/.test(late.reason));
  const fanWrong = validateCampaign(registerWorks(emptyAwardsState(), [playerFilm({ releaseWeek: 48 })]),
    playerFilm({ releaseWeek: 48 }), 'fanpush', 50, 2026);
  check('fan push rejected for non-fan body', !fanWrong.ok);
  // Backlash on a tiny film with a huge spend
  const tiny = playerFilm({ budget: 2_000_000, critic: 85 });
  let tinyState = registerWorks(emptyAwardsState(), [tiny]);
  tinyState = applyCampaign(tinyState, tiny, 'blitz', 40, 2026).state;
  check('over-campaigning a tiny film creates backlash', (tinyState.campaigns[tiny.id]?.backlash || 0) > 0);
}

console.log('— Breakthrough once / Lifetime once —');
{
  const rookie = film({
    title: 'Rookie Film', critic: 92,
    lead: { name: 'New Face', gender: 'Female', talent: 90, careerFilms: 1 },
  });
  const veteran = film({
    title: 'Veteran Film', critic: 95,
    lead: { name: 'Old Pro', gender: 'Female', talent: 95, careerFilms: 25 },
  });
  const state = registerWorks(emptyAwardsState(), [rookie, veteran, ...field(4, 85)]);
  const bt = ceremonyById('breakthrough')!;
  const race = rankCategory(state, bt, bt.categories[0], 2026, 48, 2026, player);
  check('breakthrough excludes veterans', !race.ranked.some((n) => n.name === 'Old Pro'));
  check('breakthrough includes early-career', race.ranked.some((n) => n.name === 'New Face'));
  state.breakthroughAwardedTo.push('New Face');
  const race2 = rankCategory(state, bt, bt.categories[0], 2026, 48, 2026, player);
  check('breakthrough can only be won once', !race2.ranked.some((n) => n.name === 'New Face'));

  const legend: AwardPlayer = { ...player, careerFilms: 30 };
  const lifeState = emptyAwardsState();
  lifeState.career[player.name] = { noms: 12, wins: 7, majorNoms: 8, majorWins: 4, firstYear: 2010, lastWinYear: 2024 };
  const tick = tickAwards(lifeState, 10, 2027, [], legend);
  const honour = tick.ceremonies.find((c) => c.ceremonyId === 'lifetime');
  check('lifetime honour awarded to qualified career', honour?.playerWins === 1);
  const tickAgain = tickAwards(tick.state, 10, 2028, [], legend);
  check('lifetime honour never repeats', !tickAgain.ceremonies.some((c) => c.ceremonyId === 'lifetime' && c.playerWins > 0));
  const nobody = tickAwards(emptyAwardsState(), 10, 2027, [], player);
  check('no qualified career => no lifetime honour invented',
    !nobody.ceremonies.some((c) => c.ceremonyId === 'lifetime'));
}

console.log('— Preferential Picture ballot —');
{
  // A leads first choices 40%, B is everyone's second choice and wins IRV.
  const ballots = [
    ...Array.from({ length: 40 }, () => ['A', 'C', 'B']),
    ...Array.from({ length: 35 }, () => ['B', 'C', 'A']),
    ...Array.from({ length: 25 }, () => ['C', 'B', 'A']),
  ];
  const count = preferentialCount(ballots);
  check('preferential ballot elects consensus film', count.winner === 'B', JSON.stringify(count.rounds));
}

console.log('— Consequences: quote, fans scaled, bump, fan war —');
{
  const mine = playerFilm({ critic: 97, audience: 95, gross: 400_000_000 });
  const rivals = Array.from({ length: 6 }, (_, i) => film({
    title: `Weak ${i}`, critic: 78, audience: 75, gross: 40_000_000,
    lead: { name: `Weak Man ${i}`, gender: 'Male', talent: 75, careerFilms: 8 },
  }));
  const state = registerWorks(emptyAwardsState(), [mine, ...rivals]);
  const noms = tickAwards(state, 7, 2027, [], player);
  const cer = tickAwards(noms.state, 9, 2027, [], player);
  const oscarCer = cer.ceremonies.find((c) => c.ceremonyId === 'oscar')!;
  check('player wins Oscar acting with best film', oscarCer.playerWins >= 1,
    oscarCer.categories.map((c) => `${c.label}:${c.winner?.name}`).join(' | '));
  check('quote raise wired from win', oscarCer.consequences.quoteDeltaPct >= 20,
    `got ${oscarCer.consequences.quoteDeltaPct}`);
  check('fans scaled, not random-huge', oscarCer.consequences.fans > 0 && oscarCer.consequences.fans <= 300000);
  check('theatrical bump weeks, not flat dollars', (oscarCer.consequences.bumpWeeksByWork[mine.id] || 0) >= 2);
  check('fan war fires at 500K+ audience', !!oscarCer.consequences.fanWar &&
    oscarCer.consequences.fanWar.magnitude >= 500000);
  check('studio offer generated from win', oscarCer.consequences.offers.length >= 1);
  check('all categories recorded incl. NPC winners', cer.state.results.length >= 5);
  // Speech choice resolves once.
  const moment = resolveAwardMoment(cer.state, 'emotional', player);
  check('speech choice pays fame/fans', !!moment && moment.fameXp > 0 && moment.fans > 0);
  check('speech choice cannot be farmed twice', resolveAwardMoment(moment!.state, 'funny', player) === null);
}

console.log('— Migration preserves legacy history —');
{
  const state = ensureAwardsState(null, {
    playerName: player.name,
    history: [{
      eventName: 'Hollywood Rising Awards', category: 'Best Newcomer / Breakthrough Performance',
      year: 2026, winnerName: player.name, winnerTitle: 'First Film',
      isPlayerWinner: true, isPlayerNominated: true,
      nominees: [{ title: 'First Film', name: player.name, isPlayer: true }],
    }],
    trophies: [{ awardType: 'Hollywood Rising Award', category: 'Best Actor', year: 2026, movieTitle: 'First Film' }],
  });
  check('legacy history seeds career ledger', (state.career[player.name]?.wins || 0) >= 1);
  check('legacy breakthrough win blocks repeat', state.breakthroughAwardedTo.includes(player.name));
  const again = ensureAwardsState(state, { playerName: player.name, history: [] });
  check('migration is idempotent', again.career[player.name]?.wins === state.career[player.name]?.wins);
}

console.log('— Race tracker / calendar —');
{
  check('12 ceremonies on the calendar', CEREMONY_DEFS.length === 12);
  const weeks = CEREMONY_DEFS.map((c) => c.week);
  check('no week-52 unified ceremony', !weeks.includes(52));
  const mine = playerFilm({ critic: 90 });
  const state = registerWorks(emptyAwardsState(), [mine, ...field(8, 85)]);
  const tracker = getRaceTracker(state, 40, 2026, player);
  check('tracker lists upcoming ceremonies in order',
    tracker.length >= 5 && tracker.every((t, i) => i === 0 || tracker[i - 1].weeksAway <= t.weeksAway));
  check('tracker shows player rank/odds somewhere',
    tracker.some((t) => t.categories.some((c) => c.playerRank != null)));
}

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
