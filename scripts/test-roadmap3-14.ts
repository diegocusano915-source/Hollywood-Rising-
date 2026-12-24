import * as E from '../src/services/estateEngine';
import type { EstatePlan, HeirItem } from '../src/types/network';
let pass = 0, fail = 0;
const ok = (c: boolean, name: string) => { c ? pass++ : fail++; console.log(`${c ? '✓' : '✗ FAIL'} ${name}`); };
const kid = (id: string, pct: number): HeirItem => ({ id, name: id, relation: 'Child', percentage: pct, condition: 'None' });
const plan = (patch: Partial<EstatePlan> = {}): EstatePlan => ({
  willCreated: false, status: 'WRITTEN_DRAFT', spousePct: 0, childrenPct: 0, charityPct: 0,
  trustFundBalance: 0, foundationName: 'F', foundationBalance: 0, foundationImpactScore: 0,
  heirAllocations: [], willHistory: [], ...patch,
});

// Huge wealth formatting
ok(E.formatHugeMoney(86_400_000) === '$86.4M', 'formats millions');
ok(E.formatHugeMoney(800_000_000_000) === '$800B', 'formats 800 billion');
ok(E.formatHugeMoney(1_500_000_000_000) === '$1.5T', 'formats trillions');
ok(E.formatHugeMoney(2_300_000_000_000_000) === '$2.3Qa', 'formats quadrillions');
ok(E.formatHugeMoney(5000) === '$5K' && E.formatHugeMoney(250) === '$250', 'small money plain');

// Auto-Share exact 100, any count
for (const n of [1, 2, 3, 4, 5]) {
  const ids = Array.from({ length: n }, (_, i) => `k${i}`);
  const s = E.autoShare(ids);
  ok(Math.abs(Object.values(s).reduce((a, b) => a + b, 0) - 100) < 0.001, `auto-share ${n} kids totals exactly 100`);
}
ok(E.autoShare(['a', 'b', 'c']).a === 33.33 && E.autoShare(['a', 'b', 'c']).c === 33.34, 'remainder goes to last, no mistake');

// Typed % validation + split sums back, even at trillion scale
const heirs = [kid('a', 50), kid('b', 25), kid('c', 25)];
ok(E.sharesValid(heirs) && !E.sharesValid([kid('a', 50), kid('b', 40)]), 'typed % must total 100');
const split = E.splitEstate(1_000_000_000_000, heirs);
ok(split.reduce((s, x) => s + x.amount, 0) === 1_000_000_000_000 && split[0].amount === 500_000_000_000, 'trillion split exact');
const odd = E.splitEstate(999_999_999, [kid('a', 33.33), kid('b', 33.33), kid('c', 33.34)]);
ok(odd.reduce((s, x) => s + x.amount, 0) === 999_999_999, 'odd split sums back exactly');

// Assets + assignment equalization
const state: any = {
  properties: [{ id: 'p1', name: 'Villa', price: 10_000_000, isOwned: true, isMortgaged: true, mortgageRemaining: 2_000_000 }],
  vehicles: [{ id: 'v1', name: 'Yacht', brand: 'Azimara', kind: 'Boat', price: 5_000_000, isOwned: true }],
  bankAccount: { savingsBalance: 3_000_000, businessBalance: 0, offshoreBalance: 0, investmentBalance: 4_000_000 },
};
const assets = E.estateAssets(state, 1_000_000, [{ id: 'stock_X', name: 'X shares', kind: 'Stocks', value: 2_000_000 }]);
ok(assets.length === 6 && assets.find((a) => a.id === 'prop_p1')!.value === 8_000_000, 'houses net of mortgage, fleet, bank, investments, stocks');
const p1 = plan({ heirAllocations: [kid('a', 50), kid('b', 50)], assetAssignments: { prop_p1: 'a' } });
const rep = E.assignmentReport(p1, assets, 20_000_000);
ok(rep[0].assignedValue === 8_000_000 && rep[0].equalization === 2_000_000, 'equalization cash tops up assigned heir');

// Lawyer: submit gates, 2-5 days, inbox letter, discrepancies, ignore/fix, accept
let p = plan({ heirAllocations: [kid('a', 80), kid('b', 20)] });
ok(!E.submitToLawyer(plan({ heirAllocations: [kid('a', 90)] }), 'fam1', 100, 1e9).success, 'lawyer refuses non-100 shares');
ok(!E.submitToLawyer(p, 'fam1', 100, 100).success, 'lawyer fee enforced');
const sub = E.submitToLawyer(p, 'fam1', 100, 1_000_000);
ok(sub.success && sub.cashDelta === -15000 && p.status === 'SENT_TO_LAWYER', 'submitted to family lawyer, fee paid');
ok((p.lawyerReviewDays || 0) >= 2 && (p.lawyerReviewDays || 0) <= 5, 'review takes 2-5 days');
ok(E.processLawyerReview(p, 100, assets, 20_000_000, { a: 30, b: 12 }) === null, 'no letter same week');
const letter = E.processLawyerReview(p, 101, assets, 20_000_000, { a: 30, b: 12 });
ok(!!letter && /discrepanc/i.test(letter.subject + letter.body) && p.status === 'CORRECTIONS_PENDING', 'inbox letter with discrepancies');
ok((p.lawyerDiscrepancies || []).some((d) => /Unequal/.test(d)), 'unequal kids flagged');
ok((p.lawyerDiscrepancies || []).some((d) => /minor/.test(d)), 'minor without trust flagged');
ok((p.lawyerDiscrepancies || []).some((d) => /No heir/.test(d)), 'missing heir flagged');
ok(!E.acceptWill(p).success, 'cannot accept before resolving');
const fix = E.resolveDiscrepancies(p, 'fix', { a: 30, b: 12 });
ok(fix.success && p.status === 'LAWYER_REVIEWED', 'lawyer fix approved');
ok(E.sharesValid(p.heirAllocations!) && p.heirAllocations![0].percentage === 50, 'fix equalizes kids, still 100');
ok(p.heirAllocations![1].condition === 'Reach Age 25' && p.heirChildId === 'a', 'fix trust-conditions minor + names eldest heir');
ok(E.acceptWill(p).success && p.status === 'OFFICIALLY_REGISTERED' && p.willFinalized === true, 'Accept Will = finalized & sealed');

// Ignore path + clean will path
let p2 = plan({ heirAllocations: [kid('a', 80), kid('b', 20)], heirChildId: 'a', trustFundBalance: 1000 });
E.submitToLawyer(p2, 'fam2', 100, 1_000_000);
E.processLawyerReview(p2, 101, [], 10_000_000, { a: 30, b: 28 });
ok(p2.status === 'CORRECTIONS_PENDING' && E.resolveDiscrepancies(p2, 'ignore').success && p2.discrepanciesIgnored === true, 'player can ignore lawyer');
ok(E.acceptWill(p2).success, 'ignored will still finalizes');
let p3 = plan({ heirAllocations: [kid('a', 50), kid('b', 50)], heirChildId: 'a', trustFundBalance: 1000 });
E.submitToLawyer(p3, 'fam3', 100, 1_000_000);
const clean = E.processLawyerReview(p3, 101, [], 10_000_000, { a: 30, b: 28 });
ok(!!clean && /approved/i.test(clean.subject) && p3.status === 'LAWYER_REVIEWED', 'clean will approved, letter sent');

// Probate outlook
const noWill = E.probateOutlook(plan(), 100_000_000);
const sealed = E.probateOutlook(plan({ status: 'OFFICIALLY_REGISTERED', trustFundBalance: 5_000_000 }), 100_000_000);
ok(noWill.weeks === 26 && noWill.cost === 10_000_000, 'no will = slow dear probate');
ok(sealed.weeks === 2 && sealed.cost === 1_000_000, 'finalized + trust = fast cheap probate');

console.log(`\n${pass}/${pass + fail} passed`);
if (fail) process.exit(1);
