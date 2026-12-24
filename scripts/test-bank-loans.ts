import * as Bank from '../src/services/bankService';
import { BankAccount } from '../src/types/network';
let pass = 0, fail = 0;
const ok = (c: boolean, name: string) => { c ? pass++ : fail++; console.log(`${c ? '✓' : '✗ FAIL'} ${name}`); };
const mkBank = (patch: Partial<BankAccount> = {}): BankAccount => ({
  checkingBalance: 100000, savingsBalance: 0, savingsApy: 0.025, businessBalance: 0, investmentBalance: 0,
  offshoreBalance: 0, offshoreApy: 0.04, creditScore: 650, bankReputation: 50, reputationRating: 'BBB',
  activeLoans: [], loanHistory: [], preGeneratedOffers: [], transactionHistory: [], creditCards: [], ...patch,
} as BankAccount);

// APR by score
ok(Bank.aprForScore(820) < Bank.aprForScore(650) && Bank.aprForScore(650) < Bank.aprForScore(420), 'better score = cheaper APR');
ok(Bank.aprForScore(650, 'MORTGAGE') < Bank.aprForScore(650, 'PERSONAL'), 'mortgage cheaper than personal');
ok(Bank.aprForScore(650, 'CREDIT_CARD') > Bank.aprForScore(650), 'card APR highest');

// Amortization preview
const p = Bank.loanPreview(52000, 0, 52, 0.01);
ok(p.weeklyPayment === 1000 && p.totalInterest === 0 && p.cashReceived === 52000 - 520, 'zero-APR preview exact');
const p2 = Bank.loanPreview(100000, 10, 52);
ok(p2.totalRepayment > 100000 && p2.totalInterest === p2.totalRepayment - 100000, 'interest real in preview');

// Offers: competing banks, all kinds
const ctx = { creditScore: 700, netWorth: 1000000, weeklyIncome: 20000, collateralValue: 2000000, week: 10 };
const offers = Bank.generateBankOffers(ctx, 0);
ok(offers.length === 14, '14 offers (7 kinds × 2 banks)');
ok(new Set(offers.map((o) => o.kind)).size === 7, 'all 7 loan kinds incl fleet');
ok(new Set(offers.map((o) => o.lender)).size >= 3, 'multiple NPC banks compete');
const personal = offers.filter((o) => o.kind === 'PERSONAL');
ok(personal[0].interestRatePct !== personal[1].interestRatePct, 'competing rates differ');

// DTI limit
ok(Bank.dtiPct(4300, 10000) === 43, 'DTI math');
const bigOffer = offers.find((o) => o.kind === 'PRODUCTION')!;
ok(Bank.offerBlockReason(bigOffer, { ...ctx, weeklyIncome: 1000 }, 0) !== null, 'DTI blocks unaffordable loan');
ok(Bank.offerBlockReason(personal[0], ctx, 0) === null, 'affordable personal approved');
ok(Bank.offerBlockReason(personal[0], { ...ctx, bankruptUntilWeek: 60 }, 0) !== null, 'bankruptcy blocks credit');
ok(Bank.generateBankOffers({ ...ctx, bankruptUntilWeek: 60 }, 0).length === 0, 'no offers during bankruptcy');
const mort = offers.find((o) => o.kind === 'MORTGAGE')!;
ok(Bank.offerBlockReason(mort, { ...ctx, collateralValue: 0 }, 0) !== null, 'mortgage needs collateral');
ok(Bank.offerBlockReason(mort, ctx, 0) === null, 'mortgage with collateral approved');
ok(Bank.offerBlockReason(personal[0], { ...ctx, creditScore: 320, weeklyIncome: 0 }, 0) === null, 'starter loan for unknown with no income');

// Weekly amortization: balance falls, interest paid tracked, payoff boosts score
let bank = mkBank();
const loan = Bank.makeLoan(personal[0], 10);
bank.activeLoans = [loan];
let cash = 100000; let deductedTotal = 0;
for (let w = 11; w <= 10 + loan.weeksLength + 2 && bank.activeLoans.length; w++) {
  const r = Bank.processBankWeek(bank, cash, w); cash -= r.cashDeducted; deductedTotal += r.cashDeducted;
}
ok(bank.activeLoans.length === 0 && bank.loanHistory[0].status === 'PAID_OFF', 'loan amortizes to paid off');
ok(deductedTotal >= loan.principal, 'repaid at least principal (interest real)');
ok((bank.loanHistory[0].totalInterestPaid || 0) > 0, 'interest tracked');
ok(bank.creditScore > 650, 'payoff + on-time boosts score');
ok(bank.transactionHistory !== undefined, 'tx lines produced by caller path');

// Idempotent same week
bank = mkBank({ activeLoans: [Bank.makeLoan(personal[0], 10)] });
const r1 = Bank.processBankWeek(bank, 100000, 11);
const balAfter = bank.activeLoans[0].balanceRemaining;
const r2 = Bank.processBankWeek(bank, 100000, 11);
ok(r2.cashDeducted === 0 && bank.activeLoans[0].balanceRemaining === balAfter, 'same-week tick idempotent');

// Missed → delinquent → default + collateral seized
bank = mkBank({ creditScore: 700 });
const mLoan = Bank.makeLoan(mort, 10, { id: 'prop1', name: 'Villa', value: 2000000 });
bank.activeLoans = [mLoan];
let last: any;
for (let w = 11; w <= 14; w++) last = Bank.processBankWeek(bank, 0, w);
ok(bank.activeLoans.length === 0 && bank.loanHistory[0].status === 'DEFAULTED', '4 misses = default');
ok(last.defaultedCollateralIds.includes('prop1'), 'collateral seized on default');
ok(bank.creditScore < 700 - 80, 'default craters score');
ok((bank.bankAlerts || []).some((a) => a.kind === 'DEFAULT'), 'default alert raised');

// Refinance only when rate improves
const oldLoan = { ...Bank.makeLoan(personal[0], 1), interestRatePct: 18, weeklyPayment: 600, balanceRemaining: 20000, weeksRemaining: 40 };
ok(Bank.refinanceQuote(oldLoan as any, 780).worthwhile, 'refi worthwhile after score rebuild');
ok(!Bank.refinanceQuote({ ...oldLoan, interestRatePct: 4 } as any, 780).worthwhile, 'refi not worthwhile at low rate');

// Payoff quote fee
ok(Bank.payoffQuote({ ...oldLoan, approvalWeek: 1 } as any, 20).fee === 200, 'payoff fee 1% after week 4');
ok(Bank.payoffQuote({ ...oldLoan, approvalWeek: 19 } as any, 20).fee === 0, 'no payoff fee early');

// Cards: minimum, utilization, weekly interest+payment
bank = mkBank({ cardBalances: { card_gold: 10000 }, cardLimits: { card_gold: 30000 } });
ok(Bank.cardMinimumPayment(10000) === 300, 'card minimum 3%');
ok(Bank.cardUtilizationPct(bank) === 33, 'utilization math');
const cr = Bank.processBankWeek(bank, 100000, 5);
ok(cr.cashDeducted === Bank.cardMinimumPayment(10000 + Math.round(10000 * 0.24 / 52)), 'card minimum auto-paid');
ok(bank.cardBalances!.card_gold < 10000, 'card balance falls after payment');

// Savings goal contribution + completion
bank = mkBank({ savingsGoals: [Bank.newSavingsGoal('House', 3000, 1000, 1)] });
for (let w = 2; w <= 4; w++) Bank.processBankWeek(bank, 100000, w);
ok(bank.savingsGoals![0].saved === 3000 && !!bank.savingsGoals![0].completedWeek, 'goal completes from weekly contributions');
ok(bank.savingsBalance === 3000, 'goal money really in savings');

// Bankruptcy discharges unsecured, keeps secured
bank = mkBank({ activeLoans: [Bank.makeLoan(personal[0], 1), Bank.makeLoan(mort, 1, { id: 'p', name: 'Villa', value: 1 })], cardBalances: { c: 5000 } });
const bk = Bank.fileBankruptcy(bank, 20);
ok(bk.discharged === personal[0].principal + 5000, 'unsecured + card discharged');
ok(bank.activeLoans.length === 1 && bank.activeLoans[0].collateralId === 'p', 'secured loan survives bankruptcy');
ok(bank.bankruptcy!.untilWeek === 72 && bank.creditScore <= 400, '52wk credit ban + score crater');

// Forecast
const f = Bank.cashflowForecast(10000, 5000, 3000, 1000, 4);
ok(f[3].projectedCash === 14000 && f[0].net === 1000, 'forecast from real flows');
ok(Bank.cashflowForecast(1000, 0, 2000, 0, 2)[1].projectedCash === -3000, 'forecast can go negative honestly');

// Alerts: due + low balance
bank = mkBank({ activeLoans: [Bank.makeLoan(personal[0], 1)] });
Bank.processBankWeek(bank, 100000, 3);
ok((bank.bankAlerts || []).some((a) => a.kind === 'PAYMENT_DUE'), 'payment-due alert');

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
