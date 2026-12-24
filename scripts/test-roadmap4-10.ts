import * as fs from 'fs';
(globalThis as any).localStorage = { _m: {} as any, getItem(k: string) { return this._m[k] ?? null; }, setItem(k: string, v: string) { this._m[k] = v; }, removeItem(k: string) { delete this._m[k]; } };
import { MarketEngineService, nextListingWeek, LISTING_CADENCE_MIN, LISTING_CADENCE_MAX } from '../src/services/marketEngineService';
import { studioRankings, studioWarEvents, npcStudioNames, resolveStudioWar, poachCost, NPC_STUDIO_COUNT } from '../src/services/studioRankingsEngine';

let pass = 0, fail = 0;
const ok = (n: string, c: boolean) => { c ? pass++ : fail++; console.log(c ? 'PASS' : 'FAIL', n); };

// 10-15 week cadence, both bounds reachable
ok('cadence constants 10-15', LISTING_CADENCE_MIN === 10 && LISTING_CADENCE_MAX === 15);
ok('cadence min bound', nextListingWeek(1000, () => 0) === 1010);
ok('cadence max bound', nextListingWeek(1000, () => 0.999) === 1015);
const gaps = new Set(Array.from({ length: 200 }, () => nextListingWeek(0) ));
ok('cadence always inside 10-15', [...gaps].every((g) => g >= 10 && g <= 15));

// 50 NPC studios
ok('exactly 50 NPC studios', NPC_STUDIO_COUNT === 50 && npcStudioNames().length === 50);
ok('studio names unique', new Set(npcStudioNames()).size === 50);
const table = studioRankings(2026 * 52 + 20);
ok('league table has 50 ranked studios', table.length === 50 && table[0].rank === 1 && table[49].rank === 50);
ok('league sorted by score', table.every((s, i) => i === 0 || table[i - 1].score >= s.score));
ok('every studio has fame/slate/fans/awards', table.every((s) => s.fame > 0 && s.slateStrength > 0 && s.fansM > 0 && s.awards >= 0 && !!s.ceo && !!s.headline));
const later = studioRankings(2026 * 52 + 32);
ok('rankings move over weeks', table.some((s, i) => later[i].id !== s.id) || table.some((s) => s.movement !== 0));
ok('same week same table (deterministic)', JSON.stringify(studioRankings(500)) === JSON.stringify(studioRankings(500)));

// studio wars wire: all six kinds
const events = studioWarEvents(2026 * 52 + 20);
ok('war wire covers war/poach/boxoffice/awards/merger/bankruptcy',
  ['WAR', 'POACH', 'BOX_OFFICE', 'AWARDS', 'MERGER', 'BANKRUPTCY'].every((k) => events.some((e) => e.kind === k)));
ok('poach costs scale by tier', poachCost('MAJOR') > poachCost('MINI_MAJOR') && poachCost('MINI_MAJOR') > poachCost('INDIE') && poachCost('INDIE') > poachCost('MICRO'));
const nobodyWar = resolveStudioWar(0, table[0], 100);
const legendWar = resolveStudioWar(5000, table[49], 100);
ok('war outcome responds to player fame', legendWar.won === true && (nobodyWar.won === false || nobodyWar.fameDelta !== legendWar.fameDelta));

// market simulation: coins + equities go up AND down over a year
let state = MarketEngineService.getMarketState();
ok('twisted equity names (no real brands)', !state.stocks.some((s) => /Walt Disney|Netflix Inc|Warner Bros|Paramount Global|Sony Group|Nvidia|AMC Entertainment|Lionsgate|Blumhouse/.test(s.name)));
let coinUp = 0, coinDown = 0, stockUp = 0, stockDown = 0, listings = 0, delistNews = 0;
const startCoins = state.cryptoCoins.filter((c) => c.status === 'Active' || c.status === 'TopLeader').length;
for (let w = 2; w <= 53; w++) {
  const r = MarketEngineService.processEndWeek(w, 2026, 10_000_000);
  state = r.updatedState;
  for (const c of state.cryptoCoins) { if (c.change24h > 0) coinUp++; else if (c.change24h < 0) coinDown++; }
  for (const s of state.stocks) { if (s.changePct > 0) stockUp++; else if (s.changePct < 0) stockDown++; }
  listings += r.headlineNews.filter((h) => /NEW LISTING|NEW STUDIO LISTING/.test(h)).length;
  delistNews += r.headlineNews.filter((h) => /DELIST/.test(h)).length;
}
ok('coins go up and down', coinUp > 200 && coinDown > 200);
ok('equities go up and down', stockUp > 100 && stockDown > 100);
ok('new coin/studio listings happened in a year', listings >= 4);
ok('delist reviews/removals happened in a year', delistNews >= 2);
ok('coin market stays populated after rotation', state.cryptoCoins.filter((c) => c.status === 'Active' || c.status === 'TopLeader').length >= startCoins - 6);
ok('prices never negative/zero', state.cryptoCoins.every((c) => c.price > 0) && state.stocks.every((s) => s.sharePrice > 0));
ok('weekly moves clamped sane', state.stocks.every((s) => Math.abs(s.changePct) <= 25) && state.cryptoCoins.every((c) => c.change24h >= -85 && c.change24h <= 180));

// World duplicates removed, hubs relocated to Empire
const world = fs.readFileSync('src/components/screens/WorldScreen.tsx', 'utf8');
ok('World: endorsements card removed', !world.includes("id: 'ENDORSEMENTS'"));
ok('World: studios/acquisitions card removed', !world.includes("id: 'STUDIO_RELATIONSHIPS'"));
ok('World: rebates/locations card removed', !world.includes("id: 'FILMING_LOCATIONS'"));
ok('World: expansion dud removed', !world.includes('Empire Future Expansions') && !world.includes("id: 'MORE'"));
const empire = fs.readFileSync('src/components/screens/EmpireScreen.tsx', 'utf8');
ok('Empire: acquisitions hub lives there', empire.includes("'ACQUISITIONS'") && empire.includes('StudioRelationshipsView'));
ok('Empire: tax planner hub lives there', empire.includes("'TAX_PLANNER'") && empire.includes('FilmingLocationsView'));
const rep = fs.readFileSync('src/components/representation/BrandPartnershipsView.tsx', 'utf8');
ok('Endorsements still reachable via Representation', rep.includes('EndorsementsView'));

// character names untouched marker (file exists, not in diff checked at PR time)
ok('personGeneratorService present', fs.existsSync('src/services/personGeneratorService.ts'));

console.log(`\n${pass}/${pass + fail} passed`);
if (fail) process.exit(1);
