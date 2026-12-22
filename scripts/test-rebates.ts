import {
  REBATE_JURISDICTIONS, jurisdictionForLocation, qualifyRebate, estimateClaims,
  complianceCost, fileClaims, bridgeQuote, takeBridgeLoan, processRebateWeek,
  pendingRebateTotal, cashbackForCharge, absWeek,
} from '../src/services/rebateEngine';
import {
  defaultStudioState, unlockStudio, buyScript, startDevelopment,
  setBudgetAndToProduction, toggleLocation, setRebateCompliance, bridgeRebateClaim,
  SCRIPT_POOL,
} from '../src/services/personalStudioEngine';
import { processBankWeek } from '../src/services/bankService';

const store: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } };
let pass = 0, fail = 0;
const ok = (c: boolean, n: string) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };

// Jurisdictions
ok(REBATE_JURISDICTIONS.length >= 12, 'jurisdiction table');
ok(jurisdictionForLocation('Atlanta, USA')?.id === 'georgia', 'Atlanta -> Georgia 30%');
ok(jurisdictionForLocation('London, UK')?.culturalPoints === 16, 'UK cultural test');
ok(jurisdictionForLocation('Lagos, Nigeria')?.ratePct === 15, 'Nigeria incentive');
ok(jurisdictionForLocation('Hawaii, USA') === null, 'no incentive place returns null');
ok(REBATE_JURISDICTIONS.every((j) => j.payoutDelayWeeks >= 12), 'all payouts delayed, none instant');

// Qualification rules
const ga = jurisdictionForLocation('Atlanta, USA')!;
const q1 = qualifyRebate(ga, 100_000_000, 100, 60, 0);
ok(q1.ok && q1.eligibleSpend === 80_000_000 && q1.estimated === 24_000_000, 'GA 30% of qualifying spend');
ok(!qualifyRebate(ga, 100_000_000, 100, 30, 0).ok, 'local crew below floor fails');
ok(!qualifyRebate(ga, 400_000, 100, 60, 0).ok, 'min spend fails');
const uk = jurisdictionForLocation('London, UK')!;
ok(!qualifyRebate(uk, 100_000_000, 100, 80, 5).ok, 'cultural test fails');
ok(qualifyRebate(uk, 100_000_000, 100, 80, 20).ok, 'cultural test passes');
const ca = jurisdictionForLocation('Los Angeles, USA')!;
ok(qualifyRebate(ca, 1_000_000_000, 100, 80, 0).estimated === ca.cap, 'cap applied');
ok(complianceCost(100_000_000, 90, 20) > complianceCost(100_000_000, 50, 0), 'compliance costs more when higher');
ok(complianceCost(100_000_000, 40, 0) === 0, 'baseline compliance free');

// Studio flow: estimate at budget, no upfront income
const st = defaultStudioState();
unlockStudio(st, 'Rebate Pictures', 'Shoot where it pays.', 1, 2027);
buyScript(st, SCRIPT_POOL[2].id, 900_000_000, 1, 2027);
const dev = startDevelopment(st, SCRIPT_POOL[2].id, 'Dir');
const proj: any = dev.project;
toggleLocation(proj, 'Atlanta, USA', 60);
toggleLocation(proj, 'Hawaii, USA', 40);
const before = st.financials.length;
const r = setBudgetAndToProduction(st, proj.id, 100_000_000, { principalCast: 25, distributionMarketing: 25, postProduction: 25, locationSet: 25 }, 2, 2027);
ok(r.success, 'budget set');
ok(!st.financials.slice(0, st.financials.length - before).some((f) => f.category === 'TaxIncentive'), 'no upfront incentive income (old fake removed)');
const claims = st.rebateClaims || [];
ok(claims.some((c) => c.jurisdictionId === 'georgia' && c.status === 'ESTIMATED'), 'GA claim estimated');
ok(claims.some((c) => c.status === 'INELIGIBLE' && c.jurisdictionName.includes('Hawaii')), 'no-incentive location ineligible with reason');

// Compliance raises estimate / fixes qualification
const st2 = defaultStudioState(); unlockStudio(st2, 'X', '', 1, 2027);
buyScript(st2, SCRIPT_POOL[0].id, 900_000_000, 1, 2027);
const p2: any = startDevelopment(st2, SCRIPT_POOL[0].id, 'D').project;
toggleLocation(p2, 'London, UK', 100);
setBudgetAndToProduction(st2, p2.id, 80_000_000, { principalCast: 25, distributionMarketing: 25, postProduction: 25, locationSet: 25 }, 2, 2027);
ok((st2.rebateClaims || []).some((c) => c.status === 'INELIGIBLE'), 'UK ineligible at default compliance');
const comp = setRebateCompliance(st2, p2.id, 80, 20, 500_000_000, 3, 2027);
ok(comp.success && comp.newMoney < 500_000_000, 'compliance charged real money');
ok((st2.rebateClaims || []).some((c) => c.jurisdictionId === 'uk' && c.status === 'ESTIMATED'), 'UK qualifies after compliance');
ok(!setRebateCompliance(st2, p2.id, 95, 31, 1, 3, 2027).success, 'cannot afford compliance blocked');

// File -> delayed payout -> bridge
const msgs = fileClaims(st, proj, 10, 2027);
ok(msgs.length > 0, 'filing messages');
const gaClaim = (st.rebateClaims || []).find((c) => c.jurisdictionId === 'georgia')!;
ok(gaClaim.status === 'FILED' && gaClaim.payoutAbsWeek === absWeek(10, 2027) + ga.payoutDelayWeeks, 'payout delayed by jurisdiction');
ok(pendingRebateTotal(st) > 0, 'pending total real');
const early = processRebateWeek(st, 11, 2027);
ok(early.moneyDelta === 0 && gaClaim.status === 'FILED', 'no early payout');
const quote = bridgeQuote(gaClaim);
ok(quote.advance === Math.round(gaClaim.estimatedAmount * 0.8), 'bridge advances 80% of estimate');
const debtBefore = st.debtOwed || 0;
const br = bridgeRebateClaim(st, gaClaim.id, 12, 2027);
ok(br.success && br.moneyDelta === quote.cashNow, 'bridge cash now minus fee');
ok((st.debtOwed || 0) === debtBefore + quote.advance, 'bridge adds studio debt');
ok(!takeBridgeLoan(st, gaClaim.id, 12, 2027).success, 'double bridge blocked');
// interest accrues, then payout repays bridge first
processRebateWeek(st, 13, 2027);
ok((gaClaim.bridge?.owed || 0) > quote.advance, 'bridge interest accrues weekly');
const payoutWeek = ((gaClaim.payoutAbsWeek! - 1) % 52) + 1;
const payoutYear = Math.floor((gaClaim.payoutAbsWeek! - 1) / 52);
const owedBefore = gaClaim.bridge!.owed;
const paid = processRebateWeek(st, payoutWeek, payoutYear);
ok(['PAID', 'PAID_REDUCED', 'DENIED'].includes(gaClaim.status), 'claim resolves at payout week');
if (gaClaim.status !== 'DENIED') {
  const owedWithInterest = owedBefore + Math.round(owedBefore * 11 / 100 / 52);
  ok(paid.moneyDelta === (gaClaim.approvedAmount || 0) - Math.min(owedWithInterest, gaClaim.approvedAmount || 0), 'payout net of bridge repayment');
  ok(gaClaim.paidAmount === gaClaim.approvedAmount, 'paid equals approved');
}
const again = processRebateWeek(st, payoutWeek, payoutYear);
ok(again.moneyDelta === 0, 'payout idempotent');

// Audit outcomes exist across many claims (denied/reduced possible, clean pays full)
let outcomes = new Set<string>();
for (let i = 0; i < 40; i++) {
  const s: any = defaultStudioState(); s.active = true; s.rebateClaims = [];
  const p: any = { id: `px${i}`, title: `Film ${i}`, totalBudget: 50_000_000, locations: [{ name: 'Cape Town, South Africa', allocationPct: 100 }], localCrewPct: 70, culturalPoints: 0 };
  fileClaims(s, p, 1, 2027);
  outcomes.add(s.rebateClaims[0].auditOutcome);
  if (s.rebateClaims[0].auditOutcome === 'APPROVED') ok(s.rebateClaims[0].approvedAmount === s.rebateClaims[0].estimatedAmount, 'clean audit pays full');
  if (s.rebateClaims[0].auditOutcome === 'DENIED') ok(s.rebateClaims[0].approvedAmount === 0, 'denied pays zero');
}
ok(outcomes.size >= 2, 'audit outcomes vary with strictness/compliance');

// Denied + bridged = shortfall stays owed
const sd: any = defaultStudioState(); sd.active = true; sd.debtOwed = 0;
sd.rebateClaims = [{ id: 'reb_denied', projectId: 'p', projectTitle: 'Doomed', jurisdictionId: 'georgia', jurisdictionName: 'Georgia, USA', locationNames: ['Atlanta, USA'], ratePct: 30, eligibleSpend: 10_000_000, estimatedAmount: 3_000_000, approvedAmount: 0, auditOutcome: 'DENIED', status: 'FILED', localCrewPct: 50, culturalPoints: 0, reasons: [], createdAbsWeek: absWeek(1, 2027), payoutAbsWeek: absWeek(2, 2027) }];
takeBridgeLoan(sd, 'reb_denied', 1, 2027);
const deniedRes = processRebateWeek(sd, 2, 2027);
ok(sd.rebateClaims[0].status === 'DENIED' && deniedRes.moneyDelta === 0, 'denied pays nothing');
ok((sd.rebateClaims[0].bridge?.owed || 0) > 0 && (sd.debtOwed || 0) > 0, 'bridge shortfall remains debt');

// Cashback
ok(cashbackForCharge('card_silver', 10000) === 100, 'silver 1% cashback');
ok(cashbackForCharge('card_gold', 10000) === 200, 'gold 2% cashback');
ok(cashbackForCharge('card_basic', 10000) === 0, 'basic no cashback');
const bank: any = {
  creditScore: 700, activeLoans: [], loanHistory: [], cardBalances: { card_gold: 10000 },
  cardLimits: { card_gold: 30000 }, cardCashbackPending: { card_gold: 200 },
  savingsGoals: [], bankAlerts: [], savingsBalance: 0,
};
const wk4 = processBankWeek(bank, 100000, 4);
ok(wk4.txs.some((t: any) => t.category === 'CASHBACK' && t.amount === 200), 'statement credit tx line');
ok(bank.cardCashbackEarned === 200 && bank.cardCashbackPending.card_gold === 0, 'cashback credited once');
const bank2: any = { ...bank, cardBalances: { card_gold: 5000 }, cardCashbackPending: { card_gold: 100 }, lastBankWeek: undefined, bankAlerts: [] };
processBankWeek(bank2, 100000, 5);
ok(bank2.cardCashbackPending.card_gold === 100, 'no credit off-cycle (every 4 wks)');

console.log(`\nrebates: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
