import * as fs from 'fs';
(globalThis as any).localStorage = { _m: {} as any, getItem(k: string) { return this._m[k] ?? null; }, setItem(k: string, v: string) { this._m[k] = v; } };
import {
  bankrollCeiling, investInDeal, processBankrollWeek, generateBankrollDeal,
  bankrollOutcomeOdds, overOfferRejection, BankrollState,
} from '../src/services/bankrollEngine';

let pass = 0, fail = 0;
const ok = (n: string, c: boolean) => { c ? pass++ : fail++; console.log(c ? 'PASS' : 'FAIL', n); };
const seq = (vals: number[]) => { let i = 0; return () => vals[Math.min(i++, vals.length - 1)]; };
const mgrPlayer: any = { money: 900_000_000, dateWeek: 10, dateYear: 2026, representation: { manager: { signed: true, name: 'Katherine Stone', company: 'Stone Capital', tier: 3, dealCap: 200_000_000 } } };
const fresh = (): BankrollState => ({ version: 1, trust: 60, deals: [], investments: [], history: [], nextSourceWeek: 40, nextSourceYear: 2026, lifetimeInvested: 0, lifetimeReturned: 0, rejections: 0 });
const deal = (ask = 100_000_000, extra: any = {}): any => ({
  id: 'bk_test', title: 'Neon City Heist', type: 'Movie', kind: 'STANDALONE', ask,
  stopperLimit: 999, expectedReturnPct: 50, risk: 'Medium', productionWeeks: 3,
  producer: 'Diana Okafor', genre: 'Action', director: 'Elena Voss', directorHits: 5, directorFlops: 1,
  scriptBuzz: 70, presalesPct: 30, coInvestors: 3, taxRebatePct: 15,
  sourceWeek: 10, sourceYear: 2026, weeksLeft: 6, status: 'PENDING', ...extra,
});

// Invisible ceiling: exactly at it works, above it is rejected with a real reason
ok('ceiling is 150% of ask (internal)', bankrollCeiling(100_000_000) === 150_000_000);
let s = fresh(); s.deals = [deal()];
let r = investInDeal(s, 'bk_test', 150_000_000, 900_000_000);
ok('invest at ceiling succeeds', r.success && s.investments.length === 1 && r.newMoney === 750_000_000);
s = fresh(); s.deals = [deal()];
r = investInDeal(s, 'bk_test', 250_000_000, 900_000_000);
ok('over-ceiling rejected, no money taken', !r.success && r.rejected === true && s.investments.length === 0);
ok('deal stays open to resubmit inside structure', s.deals.length === 1 && s.deals[0].status === 'PENDING');
ok('rejection explains financing structure', /co-investor|presales|rebate|syndicate|completion bond/i.test(r.message));
ok('rejection never reveals ceiling/multiplier', !/1\.5|150%|multiplier|2x|×/i.test(r.message));
ok('rejection reasons vary by deal', new Set([1, 2, 3, 4, 5, 6, 7, 8].map((i) => overOfferRejection(deal(100_000_000, { id: 'bk_' + i }), 200_000_000 + i * 7_000_000))).size > 1);
r = investInDeal(s, 'bk_test', 100_000_000, 900_000_000);
ok('resubmit inside structure succeeds after rejection', r.success);

// Franchise generation
const fd = generateBankrollDeal(fresh(), mgrPlayer, seq([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]), 'FRANCHISE');
ok('franchise deal has installment/merch/fatigue', fd.kind === 'FRANCHISE' && !!fd.franchise && fd.franchise.installment >= 2 && fd.franchise.merchSharePct > 0 && fd.franchise.fatigue >= 0);
ok('deal carries genre/director/buzz/presales', !!fd.genre && !!fd.director && fd.scriptBuzz! >= 25 && fd.presalesPct! >= 0);
const tired: any = { underfunded: false, scriptBuzz: 55, presalesPct: 0, franchise: { fatigue: 90 } };
const freshF: any = { underfunded: false, scriptBuzz: 55, presalesPct: 0, franchise: { fatigue: 0 } };
ok('audience fatigue raises flop odds', bankrollOutcomeOdds(tired, 50).Flop > bankrollOutcomeOdds(freshF, 50).Flop);

// Manager sources deal into inbox
s = fresh(); s.nextSourceWeek = 10;
let w = processBankrollWeek(s, mgrPlayer, 10, 2026, seq([0.9, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
ok('manager sources deal + inbox message', s.deals.length === 1 && w.messages.some((m) => /BANKROLL/.test(m.subject) && m.sender === 'Katherine Stone'));
ok('inbox hides return/multiplier/ceiling', w.messages.every((m) => !/expected return|multiplier|1\.5|150%/i.test(m.body + m.subject)));
const again = processBankrollWeek(s, mgrPlayer, 10, 2026);
ok('no double tick same week', again.moneyDelta === 0 && again.messages.length === 0 && s.deals.length === 1);

// Wait weeks -> hit -> settlement + merch + sequel rights
s = fresh();
s.deals = [deal(50_000_000, { id: 'bk_fr', title: 'Steel Tempest II', type: 'Franchise Sequel', kind: 'FRANCHISE', franchise: { seriesTitle: 'Steel Tempest', installment: 2, fatigue: 10, merchSharePct: 10, sequelRights: true } })];
r = investInDeal(s, 'bk_fr', 50_000_000, 900_000_000);
ok('franchise invest succeeds', r.success);
s.investments[0].weeksRemaining = 1;
w = processBankrollWeek(s, mgrPlayer, 11, 2026, seq([0.01, 0.1])); // blockbuster roll
ok('releases after production wait as hit/blockbuster', s.investments[0].phase === 'RELEASED' && ['Hit', 'Blockbuster'].includes(s.investments[0].outcome!));
ok('release inbox hides multiplier', w.messages.every((m) => !/multiplier|\dx return/i.test(m.body)));
s.investments[0].payoutInWeeks = 1;
w = processBankrollWeek(s, mgrPlayer, 12, 2026, seq([0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]));
ok('settlement + merch land in bank above stake', w.moneyDelta > 50_000_000 && (s.investments[0].merchAmount || 0) > 0);
ok('sequel rights offer next installment first', s.deals.some((d) => d.franchise?.installment === 3) && w.messages.some((m) => /SEQUEL RIGHTS/.test(m.subject)));
ok('sequel fatigue rises', (s.deals.find((d) => d.franchise?.installment === 3)?.franchise?.fatigue || 0) > 10);

// Flop loses real money; insurance cushions; payout runs without a manager
const flopRun = (insured: boolean) => {
  const st = fresh(); st.deals = [deal(50_000_000)];
  investInDeal(st, 'bk_test', 50_000_000, 900_000_000, { insured });
  st.investments[0].weeksRemaining = 1;
  processBankrollWeek(st, { representation: {} }, 11, 2026, seq([0.99, 0.1]));
  st.investments[0].payoutInWeeks = 1;
  const res = processBankrollWeek(st, { representation: {} }, 12, 2026, seq([0.5]));
  return { st, res };
};
const flop = flopRun(false), insuredFlop = flopRun(true);
ok('flop settles below stake (real loss)', flop.st.investments[0].outcome === 'Flop' && flop.res.moneyDelta < 50_000_000 && flop.res.moneyDelta > 0);
ok('payout runs even without manager', flop.st.investments[0].phase === 'PAID');
ok('insurance cushions flop', insuredFlop.res.moneyDelta > flop.res.moneyDelta);

// UI surface: flashy, tabs, and nothing that leaks the ceiling or a multiplier
const view = fs.readFileSync('src/components/world/BankrollView.tsx', 'utf8');
ok('view has Offers/Franchise/Slate/History tabs', ['OFFERS', 'FRANCHISE', 'SLATE', 'HISTORY'].every((t) => view.includes(t)));
ok('view shows fatigue/merch/insurance/inbox', /fatigue/i.test(view) && /merch/i.test(view) && /insurance/i.test(view) && /inbox/i.test(view));
ok('view leaks no ceiling/multiplier/expected return', !/multiplier|expectedReturn|stopper|1\.5x|150%|\b2x\b/i.test(view));
const world = fs.readFileSync('src/components/screens/WorldScreen.tsx', 'utf8');
ok('world card renamed Bankroll & Franchise', world.includes('BANKROLL & FRANCHISE'));
const ctx = fs.readFileSync('src/context/GameContext.tsx', 'utf8');
ok('EndWeek processes bankroll into inbox', ctx.includes('processBankrollWeek') && ctx.includes('Bankroll & Financing'));

console.log(`\n${pass}/${pass + fail}`);
if (fail) process.exit(1);
