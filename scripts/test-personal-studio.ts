import {
  defaultStudioState, unlockStudio, buyScript, startDevelopment, rewriteScript, greenlightProject,
  setBudgetAndToProduction, submitCastOffer, toggleLocation, startFilming, processStudioWeek,
  launchTrailer, releasePoster, spendPA, chooseReleaseDate, rivalClashFor, runTestScreening,
  resolveDecision, runStreamingAuction, acceptAuctionBid, franchiseEligibility, createFranchiseProject,
  staffCandidates, hireStaff, incubatorCandidates, signIncubator, attachIncubator, expandLot,
  computeStudioTier, studioHealth, scriptRivalInterest, setStudioIdentity, ensureStudioV3,
  ACTOR_POOL, SCRIPT_POOL,
} from '../src/services/personalStudioEngine';
import { INITIAL_STREAMING_PLATFORMS } from '../src/database/worldDatabase';

const store: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } };
let pass = 0, fail = 0;
const ok = (c: boolean, n: string) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };

const player: any = { firstName: 'Peter', lastName: 'Star', money: 900_000_000, energy: 100, dateWeek: 10, dateYear: 2027, principalRolesCount: 25, fameXp: 6000, moviesCompleted: 16 };
let money = player.money;
const st = defaultStudioState();
unlockStudio(st, 'Rising Pictures', 'Bold films.', 10, 2027);
ok(st.unlocked && (st.rivals || []).length === 5, 'rivals seeded on founding');
ok((st.rivals || []).every((r) => r.slate.length > 0), 'rival slate dated');
setStudioIdentity(st, { logoMark: 'comet', logoColor: '#38bdf8', motto: 'We open big.' });
ok(st.logoMark === 'comet' && st.motto === 'We open big.', 'identity/logo/motto');

// Quiet week: no projects/staff -> only lot overhead, no invented messages
const quiet = processStudioWeek(st, { ...player }, 11, 2027);
ok(quiet.messages.length === 0, 'quiet studio stays quiet');
ok(quiet.moneyDelta === -45000, 'indie lot overhead charged');

// Script + possible bidding war price is the price charged
const war = scriptRivalInterest(st, 'sc_3');
const before = money;
const bought = buyScript(st, 'sc_3', money, 11, 2027); money = bought.newMoney;
ok(bought.success && before - money === (war ? war.effectivePrice : SCRIPT_POOL[2].askingPrice), 'script price incl bidding war');
const dev = startDevelopment(st, 'sc_3', 'Lena Cross');
ok(dev.success && !!dev.project, 'development started');
const proj = dev.project!;
ok(proj.hiddenQuality !== undefined && proj.hiddenQuality >= 5 && proj.hiddenQuality <= 99, 'hidden quality rolled');
const hq0 = proj.hiddenQuality!;
const rw = rewriteScript(st, proj.id, money, 11, 2027); money = rw.newMoney;
ok(rw.success && proj.hiddenQuality! >= hq0 && !/\d+\/100/.test(rw.message), 'rewrite improves, exact quality not leaked');
ok(greenlightProject(st, proj.id, 'GAMBLE').success && proj.greenlightRisk === 'GAMBLE', 'greenlight gamble');
const budgetRes = setBudgetAndToProduction(st, proj.id, 60_000_000, { principalCast: 30, distributionMarketing: 25, postProduction: 25, locationSet: 20 }, 11, 2027);
ok(budgetRes.success && budgetRes.cashDueNow === 33_000_000, 'finance mix: 55% equity due');
money -= budgetRes.cashDueNow!;
ok((st.debtOwed || 0) === 15_000_000, 'debt on books');
ok(!st.financials.some((f) => f.category === 'TaxIncentive') && st.financials.some((f) => f.category === 'Presale'), 'presale banked; rebate NOT banked up front (roadmap 9)');

// Staff + incubator
const cand = staffCandidates(st).find((c) => c.role === 'MARKETING_CHIEF')!;
ok(hireStaff(st, cand.id, 11, 2027).success && (st.staff || []).length === 1, 'hire marketing chief');
const unknown = incubatorCandidates(st, 11, 2027)[0];
ok(signIncubator(st, unknown.id, 11, 2027).success, 'sign unknown cheap');
ok(attachIncubator(st, proj.id, unknown.id).success, 'attach incubator talent');

// Casting + locations + filming
const star = [...ACTOR_POOL].sort((a, b) => b.rating - a.rating)[0];
ok(submitCastOffer(st, proj.id, star.id, 'Lead', Math.min(120_000_000, Math.round(star.baseFee * 1.05)), 2).success, 'cast offer inside $5M-$120M scale');
toggleLocation(proj, 'Los Angeles, USA', 100);
for (let w = 12; w <= 14; w++) { const r = processStudioWeek(st, { ...player, money }, w, 2027); money += r.moneyDelta; }
ok(proj.cast[0].status === 'ACCEPTED', 'cast accepted and paid via weekly delta');
if (proj.pendingDecision) { const r = resolveDecision(st, proj.id, 'pay', money, 14, 2027); money = r.newMoney; ok(r.success, 'set drama decision resolved'); }
ok(startFilming(st, proj.id).success && proj.stage === 'Distribution', 'filming wraps to distribution');

// Marketing + date vs rival + test screening
const aw0 = proj.awareness || 0;
let r1 = launchTrailer(st, proj.id, 'MAIN', money, 14, 2027); money = r1.newMoney;
ok(r1.success && (proj.awareness || 0) > aw0, 'trailer raises awareness');
r1 = releasePoster(st, proj.id, 'ENSEMBLE', money, 14, 2027); money = r1.newMoney;
ok(r1.success && proj.posterStyle === 'ENSEMBLE', 'poster campaign');
r1 = spendPA(st, proj.id, 10_000_000, money, 14, 2027); money = r1.newMoney;
ok(r1.success && (proj.paSpend || 0) > 10_000_000, 'P&A spent for real');
const clashWeek = (st.rivals || [])[0].slate[0].weekOfYear;
const dated = chooseReleaseDate(st, proj.id, 'COUNTERPROGRAM', clashWeek, 2027);
ok(dated.success && !!proj.rivalClash && !!rivalClashFor(st, clashWeek, 2027), 'release date clash detected vs rival');
const ts = runTestScreening(st, proj.id, money, 14, 2027); money = ts.newMoney;
ok(ts.success && !!proj.testScreening, 'test screening scored');
if (proj.pendingDecision) { const rr = resolveDecision(st, proj.id, 'recut', money, 14, 2027); money = rr.newMoney; }

// Streaming auction: money vs prestige are different winners or a real tradeoff
const platforms = INITIAL_STREAMING_PLATFORMS.map((p: any) => ({ name: p.name, logoUrl: p.logoUrl, subscriberBase: p.subscriberBase, reputation: p.reputation, genrePrefs: p.genrePrefs }));
ok(runStreamingAuction(st, proj.id, platforms).success && (proj.auctionBids || []).length === platforms.length, 'auction bids from real platforms');
const bids = proj.auctionBids!;
ok(bids.every((b) => b.cash > 0 && b.prestige > 0 && b.termYears > 0), 'bids carry cash+prestige+term');
const prestigePick = [...bids].sort((a, b) => b.prestige - a.prestige)[0];
const accepted = acceptAuctionBid(st, proj.id, prestigePick.platform, 14, 2027);
money += accepted.moneyDelta;
ok(accepted.success && accepted.moneyDelta === prestigePick.cash && proj.streamingDeal?.platform === prestigePick.platform, 'auction accepted, cash banked');

// Distribution -> opening weekend ticker/reviews -> rentals -> completion
proj.distributionWeeks = 1;
let sawOpening = false, sawRentals = false;
for (let w = 15; w <= 40 && proj.status !== 'COMPLETED'; w++) {
  const r = processStudioWeek(st, { ...player, money }, w, 2027); money += r.moneyDelta;
  if (r.messages.some((m) => m.includes('OPENING WEEKEND'))) sawOpening = true;
  if (r.messages.some((m) => m.includes('rentals banked'))) sawRentals = true;
  if (proj.pendingDecision) { const rr = resolveDecision(st, proj.id, 'ignore', money, w, 2027); money = rr.newMoney; }
  if (st.pendingStudioDecision) { const rr = resolveDecision(st, null, 'match', money, w, 2027); money = rr.newMoney; }
}
ok(sawOpening && (proj.openingWeekend || 0) > 0, 'opening weekend happened');
ok((proj.openingTicker || []).length === 4, 'Thu-Sun ticker');
ok(!!proj.cinemaScore && (proj.criticScore || 0) > 0 && (proj.reviewQuotes || []).length === 3, 'reviews + CinemaScore');
ok(sawRentals && (proj.rentalsEarned || 0) > 0, 'weekly rentals banked');
ok(proj.status === 'COMPLETED' && (proj.worldwideGross || 0) >= (proj.openingWeekend || 0), 'run completed with WW gross');
ok(st.financials.some((f) => f.category === 'Rentals' && f.week >= 15), 'rentals in ledger with real week');

// Franchise only if it earned it; force-check the gate both ways
const elig = franchiseEligibility(st, proj.id);
if (elig.eligible) {
  const fr = createFranchiseProject(st, proj.id, 'SPINOFF', money, 41, 2027); money = fr.newMoney;
  ok(fr.success && fr.project?.franchiseKind === 'SPINOFF' && (fr.project?.awareness || 0) === 18, 'spin-off with built-in awareness');
} else {
  const fr = createFranchiseProject(st, proj.id, 'SEQUEL', money, 41, 2027);
  ok(!fr.success, 'franchise gate blocks unearned sequel');
}

// Levels/lot: unearned expansion blocked; health + bankruptcy path
ok(computeStudioTier(st) >= 1, 'tier computed from releases/prestige');
const exp = expandLot(st, money, 41, 2027);
ok(!exp.success || (st.lotTier || 1) === 2, 'lot expansion gated by earned tier or bought');
ok(['HEALTHY', 'WATCH', 'HIGH', 'INSOLVENT'].includes(studioHealth(st, money).risk), 'health meter');
const broke = defaultStudioState(); unlockStudio(broke, 'Doomed', '', 1, 2027);
broke.debtOwed = 50_000_000;
for (let w = 2; w <= 5; w++) processStudioWeek(broke, { ...player, money: -1000 }, w, 2027);
ok(broke.bankrupt === true && broke.active === false, 'bankruptcy after 4 insolvent weeks with debt');

// Old-save migration invents nothing
const legacy: any = { unlocked: true, active: true, name: 'Old', description: '', level: 1, studioValue: 1, scripts: [], projects: [], equipment: [], financials: [], sold: false };
ensureStudioV3(legacy, 2027);
ok(legacy.projects.length === 0 && (legacy.staff || []).length === 0 && (legacy.eventLog || []).length === 0, 'migration quiet, no fake activity');

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
