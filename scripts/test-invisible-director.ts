import {
  emptyDirectorState, ensureDirectorState, processDirectorWeek, resolveDirectorChoice,
  computePressure, seasonForFame, seasonProgress, findBeats, episodeNumber,
  DirectorSnapshot,
} from '../src/services/invisibleDirector';

let pass = 0, fail = 0;
const ok = (cond: boolean, name: string) => { if (cond) { pass++; } else { fail++; console.log('FAIL', name); } };

const nobody: DirectorSnapshot = {
  week: 1, year: 2027, playerName: 'Peter Star', fameXp: 0, fans: 0, money: 3000, debt: 0,
  publicReputation: 50, industryRespect: 50, moviesCompleted: 0, awardsWon: 0,
  auditionsPending: 0, rivals: [], partner: null, childrenCount: 0,
  booked: [], released: [], activeScandals: [], socialFollowers: 0,
};
const star: DirectorSnapshot = {
  ...nobody, week: 20, fameXp: 2600, fans: 800000, money: 900000, moviesCompleted: 6,
  awardsWon: 2, socialFollowers: 1200000, publicReputation: 68, industryRespect: 64,
};

// Seasons from real fame
ok(seasonForFame(0).title === 'Nobody', 'season1 nobody');
ok(seasonForFame(750).title === 'Breakout', 'season2 breakout');
ok(seasonForFame(2000).title === 'Star', 'season3 star');
ok(seasonForFame(5000).title === 'Empire', 'season4 empire');
ok(seasonForFame(12000).title === 'Legend', 'season5 legend');
ok(seasonProgress({ ...nobody, fameXp: 375 }).pct === 50, 'season progress 50%');
ok(seasonProgress({ ...nobody, fameXp: 700 }).finaleNear, 'finale near at 93%');

// Week-1 nobody: honest cliffhanger, no fake fame/fans/money invented
const w1 = processDirectorWeek(emptyDirectorState(), nobody);
ok(!!w1.state.cliffhanger, 'week1 cliffhanger staged');
ok(w1.state.cliffhanger!.cause.includes('no film booked'), 'week1 cause is real (no role)');
ok(w1.effects.fansDelta === 0 && w1.effects.moneyDelta === 0, 'no fake fans/money week1');
ok(w1.state.season === 1 && w1.state.seasonHistory.length === 1, 'season1 recorded');
ok(w1.state.memory.some((m) => m.kind === 'season'), 'memory: season entered');
ok(episodeNumber(w1.state, nobody) === 1, 'episode 1');

// Idempotent same week
const again = processDirectorWeek(w1.state, nobody);
ok(again.headlines.length === 0 && again.state.cliffhanger!.id === w1.state.cliffhanger!.id, 'same week idempotent');

// Pressure from real numbers
const broke = computePressure({ ...nobody, money: 100, debt: 40000 });
const rich = computePressure({ ...star, money: 5000000, debt: 0 });
ok(broke.money < 25, 'broke money meter low');
ok(rich.money > 75, 'rich money meter high');
const scandalP = computePressure({ ...star, activeScandals: [{ title: 'leaked texts', severity: 'CRITICAL' }] });
ok(scandalP.press < computePressure(star).press - 15, 'critical scandal crushes press');
const loved = computePressure({ ...star, partner: { name: 'Maya Chen', stage: 'Married', affection: 92 }, childrenCount: 1 });
const strained = computePressure({ ...star, partner: { name: 'Maya Chen', stage: 'Married', affection: 25 }, booked: [{ title: 'X' }] });
ok(loved.family > strained.family + 30, 'family meter tracks affection');
for (const v of Object.values(rich)) ok(v >= 0 && v <= 100, 'pressure clamped');

// Beats only from real causes
ok(!findBeats(emptyDirectorState(), nobody).some((b) => b.kind === 'scandal' || b.kind === 'rival' || b.kind === 'partner'), 'no invented scandal/rival/partner beats');
const loaded = findBeats(emptyDirectorState(), {
  ...star,
  rivals: [{ name: 'Rex Vale', heatLevel: 'Feud', rivalryScore: 70 }],
  activeScandals: [{ title: 'leaked texts', severity: 'CRITICAL' }],
  partner: { name: 'Maya Chen', stage: 'Married', affection: 30 },
  booked: [{ title: 'Neon Harbor', studio: 'Silver Peak', hypeScore: 80 }],
  released: [{ title: 'Old Film', worldwideGross: 8e7, budget: 2e7, inCinemas: true, awardsWon: 1 }],
});
for (const k of ['scandal', 'rival', 'partner', 'booked_film', 'in_cinemas']) {
  ok(loaded.some((b) => b.kind === k), `beat ${k} from real cause`);
}
ok(loaded.find((b) => b.kind === 'rival')!.cause.includes('Rex Vale'), 'rival beat names real rival');

// Weekly rotation / anti-repetition: resolve each week, beats should vary
let state = emptyDirectorState();
const kinds: string[] = [];
const snap = { ...star, rivals: [{ name: 'Rex Vale', heatLevel: 'Feud', rivalryScore: 70 }], booked: [{ title: 'Neon Harbor' }] };
for (let w = 20; w < 28; w++) {
  const r = processDirectorWeek(state, { ...snap, week: w });
  state = r.state;
  kinds.push(state.cliffhanger!.kind);
  const c = resolveDirectorChoice(state, state.cliffhanger!.options[0].id, { ...snap, week: w });
  state = c.state;
}
ok(new Set(kinds).size >= 3, `beats rotate (${kinds.join(',')})`);
ok(state.decisionsMade === 8, 'decisions counted');
ok(state.memory.filter((m) => m.kind === 'choice').length === 8, 'choices remembered');

// Choice consequences + cannot overspend
const poor = processDirectorWeek(emptyDirectorState(), { ...nobody, money: 100, activeScandals: [{ title: 'x', severity: 'CRITICAL' }], fameXp: 3000 });
const fight = resolveDirectorChoice(poor.state, 'fight_it', { ...nobody, money: 100, fameXp: 3000 });
ok(fight.effects.moneyDelta >= -100, 'lawyer cost capped at cash');
ok(fight.state.cliffhanger === null, 'choice clears pause decision');
const bold = resolveDirectorChoice(w1.state, 'hustle', nobody);
ok(bold.effects.fameXpDelta > 0 && bold.message.length > 0, 'bold choice pays fame + message');

// Ignored deadline: press/fans feel it, remembered
let ig = processDirectorWeek(emptyDirectorState(), { ...star, week: 30 }).state;
const ignored = processDirectorWeek(ig, { ...star, week: 32 });
ok(ignored.ignoredDecision, 'ignored deadline detected');
ok(ignored.effects.publicRepDelta < 0, 'ignored hurts reputation');
ok(ignored.state.memory.some((m) => m.kind === 'ignored'), 'ignored remembered');
ok(ignored.state.decisionsIgnored === 1, 'ignored counted');
ok(!!ignored.state.cliffhanger, 'new cliffhanger staged after ignore');

// Season finale crossing: history, headline, reward, episode resets
let cross = processDirectorWeek(emptyDirectorState(), { ...nobody, week: 40, fameXp: 700 }).state;
cross = resolveDirectorChoice(cross, cross.cliffhanger!.options[1].id, { ...nobody, week: 40, fameXp: 700 }).state;
const finale = processDirectorWeek(cross, { ...nobody, week: 41, fameXp: 820, fans: 5000 });
ok(finale.seasonChanged && finale.state.season === 2, 'season crossing to Breakout');
ok(finale.headlines.some((h) => h.includes('SEASON 2')), 'finale headline');
ok(finale.inbox.length === 1, 'finale inbox');
ok(finale.state.seasonHistory[0].finaleText!.includes('Season 1'), 'season1 finale recorded');
ok(finale.effects.fansDelta > 0, 'finale rewards fans');
ok(episodeNumber(finale.state, { week: 41, year: 2027 }) === 1, 'episode resets new season');

// Memory milestones + callback beat needs old ledger
let mem = processDirectorWeek(emptyDirectorState(), {
  ...star, week: 10,
  released: [{ title: 'Neon Harbor', worldwideGross: 2e8, budget: 3e7, inCinemas: false, awardsWon: 2 }],
  partner: { name: 'Maya Chen', stage: 'Married', affection: 80 },
}).state;
ok(mem.memory.some((m) => m.key === 'hit:Neon Harbor'), 'hit remembered');
ok(mem.memory.some((m) => m.key === 'award:Neon Harbor'), 'award remembered');
ok(mem.memory.some((m) => m.key.startsWith('partner:Maya Chen')), 'partner stage remembered');
const cb = findBeats(mem, { ...star, week: 16 });
ok(cb.some((b) => b.kind === 'memory_callback'), 'memory callback beat after 3+ weeks');
ok(!findBeats(emptyDirectorState(), { ...star, week: 16 }).some((b) => b.kind === 'memory_callback'), 'no callback without memory');

// Migration / ensure
ok(ensureDirectorState(null).season === 1, 'ensure null');
ok(ensureDirectorState({ season: 3, pressure: { fans: 500 } }).pressure.fans === 100, 'ensure clamps');
ok(ensureDirectorState({ memory: new Array(200).fill({ key: 'x' }) }).memory.length === 60, 'memory capped');

// Quiet nobody weeks rotate grind variants, never copy-paste
let quietState = emptyDirectorState(); const grindTitles: string[] = [];
for (let w = 1; w <= 4; w++) {
  const r = processDirectorWeek(quietState, { ...nobody, week: w, money: 2500 });
  quietState = r.state; grindTitles.push(quietState.cliffhanger!.title);
  quietState = resolveDirectorChoice(quietState, quietState.cliffhanger!.options[0].id, { ...nobody, week: w, money: 2500 }).state;
}
ok(new Set(grindTitles).size >= 3, `grind rotates (${grindTitles.join(' / ')})`);

console.log(`\ninvisible-director: ${pass} passed, ${fail} failed`);
if (fail > 0) process.exit(1);
