import { emptyDramaState, findTriggers, processDramaWeek, resolveDramaChoice, DramaSnapshot } from '../src/services/npcDramaService';

let pass = 0, fail = 0;
const ok = (cond: boolean, name: string) => { if (cond) { pass++; } else { fail++; console.log('FAIL', name); } };

const base: DramaSnapshot = {
  week: 10, year: 2027, playerName: 'Peter Star', fans: 500000, fameXp: 5000,
  publicReputation: 60, industryRespect: 55, moviesCompleted: 5, awardsWon: 1,
  rivals: [], partner: null, booked: [], released: [], activeScandals: [],
  agentName: null, managerName: null, socialFollowers: 800000,
};

// Quiet career: no cause = no drama, ever
ok(findTriggers({ ...base, awardsWon: 0, moviesCompleted: 0 }).length === 0, 'no triggers without real cause');
let quiet = emptyDramaState();
for (let w = 1; w <= 20; w++) quiet = processDramaWeek(quiet, { ...base, week: w, awardsWon: 0, moviesCompleted: 0 }).state;
ok(quiet.arcs.length === 0, 'quiet career stays quiet 20 weeks');

// Unknown player never gets drama even with a cause
const unknown = processDramaWeek(emptyDramaState(), { ...base, fameXp: 10, rivals: [{ name: 'Rex Vale', heatLevel: 'Feud', rivalryScore: 70 }] });
ok(!unknown.startedArc, 'fame gate: unknowns ignored');

// Each trigger kind from its real cause
const kinds = new Set(findTriggers({
  ...base,
  rivals: [{ name: 'Rex Vale', heatLevel: 'Feud', rivalryScore: 70 }],
  partner: { name: 'Maya Chen', stage: 'Exclusive', affection: 80 },
  booked: [{ title: 'Neon Harbor', studio: 'Silver Peak', coStars: ['Lena Cross'], hypeScore: 75 }],
  released: [{ title: 'Old Film', studio: 'NovaStream', worldwideGross: 5e7, inCinemas: true, awardsNominated: 3, awardsWon: 0 }],
  activeScandals: [{ title: ' leaked texts', severity: 'MODERATE' }],
  agentName: 'Dana Cole',
}).map((t) => t.kind));
for (const k of ['rival_feud', 'costar_rumor', 'studio_war', 'scandal_chain', 'npc_life', 'casting_snub', 'mentor', 'gala']) {
  ok(kinds.has(k as any), `trigger ${k}`);
}
// No partner = no co-star rumor / npc life
const noPartner = findTriggers({ ...base, booked: [{ title: 'X', studio: 'A', coStars: ['Lena Cross'] }] });
ok(!noPartner.some((t) => t.kind === 'costar_rumor' || t.kind === 'npc_life'), 'rumor/life need real partner');

// Arc lifecycle: starts, cliffhanger + choice, resolves in 2-4 weeks
let state = emptyDramaState();
let started: any = null;
for (let w = 10; w < 16 && !started; w++) {
  const r = processDramaWeek(state, { ...base, awardsWon: 0, week: w, rivals: [{ name: 'Rex Vale', heatLevel: 'Feud', rivalryScore: 70 }] });
  state = r.state; started = r.startedArc;
}
ok(!!started, 'arc starts from hot rival');
ok(started.totalWeeks >= 2 && started.totalWeeks <= 4, 'arc length 2-4 weeks');
ok(!!started.pendingChoice && started.pendingChoice.options.length === 3, 'choice with 3 options');
ok(started.cause.includes('Rex Vale'), 'cause names real rival');

// Idempotent same week
const again = processDramaWeek(state, { ...base, awardsWon: 0, week: started.startWeek, rivals: [{ name: 'Rex Vale', heatLevel: 'Feud', rivalryScore: 70 }] });
ok(again.headlines.length === 0 && again.state.arcs.length === state.arcs.length, 'same week idempotent');

// Choice consequences move meters/effects, clear pending
const before = { ...state.meters };
const choice = resolveDramaChoice(state, started.id, started.pendingChoice.options[0].id, { ...base, week: started.startWeek, released: [{ title: 'Old Film', studio: 'NovaStream', worldwideGross: 5e7, inCinemas: true, awardsWon: 0 }] });
ok(choice.message.length > 0, 'choice resolves with message');
ok(!choice.state.arcs[0].pendingChoice, 'pending cleared');
ok(JSON.stringify(choice.state.meters) !== JSON.stringify(before), 'meters move');
state = choice.state;

// Advance to resolution; effects land; cooldown blocks instant new arc
let resolved: any = null; let lastEffects: any = null;
for (let w = started.startWeek + 1; w < started.startWeek + 8 && !resolved; w++) {
  const r = processDramaWeek(state, { ...base, awardsWon: 0, week: w, rivals: [{ name: 'Rex Vale', heatLevel: 'Feud', rivalryScore: 70 }], released: [{ title: 'Old Film', studio: 'NovaStream', worldwideGross: 5e7, inCinemas: true, awardsWon: 0 }] });
  state = r.state; resolved = r.resolvedArc; lastEffects = r.effects;
}
ok(!!resolved && !!resolved.outcome, 'arc resolves with outcome');
ok(lastEffects.fameXpDelta > 0, 'resolution pays fame');
const cooled = processDramaWeek(state, { ...base, week: started.startWeek + started.totalWeeks + 1, rivals: [{ name: 'Other Rival', heatLevel: 'Feud', rivalryScore: 80 }] });
ok(!cooled.startedArc || cooled.state.cooldownUntilKey <= (2027 * 52 + started.startWeek + started.totalWeeks + 1), 'cooldown respected');

// Ignored choice past deadline hurts press
let s2 = emptyDramaState(); let arc2: any = null;
for (let w = 10; w < 16 && !arc2; w++) { const r = processDramaWeek(s2, { ...base, week: w, activeScandals: [{ title: 'leaked texts', severity: 'CRITICAL' }] }); s2 = r.state; arc2 = r.startedArc; }
ok(!!arc2, 'scandal arc starts');
const pressBefore = s2.meters.press;
const ignored = processDramaWeek(s2, { ...base, week: arc2.startWeek + 2, activeScandals: [{ title: 'leaked texts', severity: 'CRITICAL' }] });
ok(ignored.state.meters.press < pressBefore || ignored.state.arcs[0].resolved, 'ignored choice costs press');

// Meters always clamped
ok(Object.values(state.meters).every((m) => m >= 0 && m <= 100), 'meters clamped 0-100');

console.log(`npc-drama: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
