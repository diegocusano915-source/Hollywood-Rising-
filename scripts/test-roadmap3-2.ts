import * as fs from 'fs';
// Roadmap 3 #2 — Home declutter placement (Peter approved mock)
let pass = 0, fail = 0;
const ok = (c: boolean, n: string) => { c ? pass++ : fail++; console.log(c ? 'PASS' : 'FAIL', n); };
const read = (p: string) => fs.readFileSync(p, 'utf8');
const home = read('src/components/screens/GameHomeScreen.tsx');
const world = read('src/components/screens/WorldScreen.tsx');
const rep = read('src/components/screens/RepresentationScreen.tsx');
const panels = read('src/components/common/LifePanels.tsx');

// Moved off Home
for (const gone of ['Event Chains', 'Industry Cycles', 'Fall / Comeback', 'Legacy Records', 'Unlock Ladder', 'Town Memory', 'INVISIBLE DIRECTOR']) {
  ok(!home.includes(gone), `Home no longer shows: ${gone}`);
}
// Weekly Challenges stays Home
ok(home.includes('Weekly Challenges'), 'Weekly Challenges stays on Home');
// World gets its five
for (const p of ['SeasonPanel', 'EventChainsPanel', 'IndustryCyclesPanel', 'PlacesPanel', 'TownMemoryPanel']) {
  ok(world.includes(`<${p} />`), `World renders ${p}`);
  ok(panels.includes(`export const ${p}`), `${p} defined`);
}
// Rep gets its three
for (const p of ['FallComebackPanel', 'LegacyRecordsPanel', 'UnlockLadderPanel']) {
  ok(rep.includes(`<${p} />`), `Rep renders ${p}`);
  ok(panels.includes(`export const ${p}`), `${p} defined`);
}
// No dud: panels keep live state + real choices
for (const live of ['chooseDirector', 'chooseChain', 'chooseFall', 'industryState', 'memoryState', 'legacySnapshot', 'ladderSnapshot']) {
  ok(panels.includes(live), `panel wired to live state: ${live}`);
}
ok(panels.includes("category === 'PLACES'"), 'Places panel reads real PLACES doors');
ok(!panels.includes('scroll for more'), 'no scroll-for-more filler');
console.log(`\n${pass}/${pass + fail} passed`);
if (fail) process.exit(1);
