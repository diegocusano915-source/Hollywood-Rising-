import * as Bank from '../src/services/bankService';
import { BankAccount } from '../src/types/network';
let pass = 0, fail = 0;
const ok = (c: boolean, name: string) => { c ? pass++ : fail++; console.log(`${c ? '✓' : '✗ FAIL'} ${name}`); };
const mkBank = (patch: Partial<BankAccount> = {}): BankAccount => ({
  checkingBalance: 100000, savingsBalance: 0, savingsApy: 0.025, businessBalance: 0, investmentBalance: 0,
  offshoreBalance: 0, offshoreApy: 0.04, creditScore: 700, bankReputation: 50, reputationRating: 'A',
  activeLoans: [], loanHistory: [], preGeneratedOffers: [], transactionHistory: [], creditCards: [], ...patch,
} as BankAccount);

// Private tiers
ok(Bank.privateTierFor(0) === 'Standard' && Bank.privateTierFor(100000) === 'Gold' && Bank.privateTierFor(1000000) === 'Platinum'
  && Bank.privateTierFor(10000000) === 'Private' && Bank.privateTierFor(50000000) === 'Diamond', 'private tiers by relationship');
ok(Bank.privateTierInfo('Diamond').savingsApy > Bank.privateTierInfo('Standard').savingsApy, 'diamond savings APY higher');

// Fleet + studio loans, officer + tier effects
const ctx = { creditScore: 720, netWorth: 2000000, weeklyIncome: 30000, collateralValue: 2000000, fleetCollateralValue: 1000000, week: 10 };
const offers = Bank.generateBankOffers(ctx, 0);
ok(offers.some((o) => o.kind === 'FLEET'), 'fleet loan offered');
ok(offers.some((o) => o.kind === 'PRODUCTION' && /Studio/.test(o.title)), 'studio loan offered');
const fleet = offers.find((o) => o.kind === 'FLEET')!;
ok(Bank.offerBlockReason(fleet, { ...ctx, fleetCollateralValue: 0 }, 0) !== null, 'fleet loan needs fleet collateral');
ok(Bank.offerBlockReason(fleet, { ...ctx, collateralValue: 0 }, 0) === null, 'fleet collateral satisfies fleet loan (property not needed)');
const withOfficer = Bank.generateBankOffers({ ...ctx, officerQuality: 3 }, 0);
ok(withOfficer[0].interestRatePct < offers[0].interestRatePct, 'loan officer cuts APR');
ok((withOfficer[0].maxDtiPct || 0) > (offers[0].maxDtiPct || 0), 'loan officer adds DTI room');
const rich = Bank.generateBankOffers({ ...ctx, netWorth: 60000000 }, 0);
ok(rich[0].originationFee! < offers[0].originationFee!, 'diamond tier discounts origination fee');

// Staff hire gates + weekly retainer + resignation
let bank = mkBank({ savingsBalance: 200000 });
ok(!Bank.hireBankStaff(bank, 'mgr3', 1, 50000).success, 'top manager gated by relationship');
ok(Bank.hireBankStaff(bank, 'mgr1', 1, 200000).success && bank.bankStaff?.MANAGER?.name === 'Evelyn Cross', 'manager hired');
ok(Bank.hireBankStaff(bank, 'adv2', 1, 200000).success, 'advisor hired');
let r = Bank.processBankWeek(bank, 100000, 2, { weeklyIncome: 0 });
ok(r.cashDeducted >= 400 + 1500, 'staff retainers deducted weekly');
ok((bank.bankStaff?.MANAGER?.weeksServed || 0) === 1, 'weeks served tracked');
bank = mkBank(); Bank.hireBankStaff(bank, 'off1', 1, 0);
r = Bank.processBankWeek(bank, 0, 2, {});
ok(!bank.bankStaff?.OFFICER, 'unpaid staff resigns (no debt spiral)');

// Manager halves late fee + boosts savings APY/tier in tick
bank = mkBank({ savingsBalance: 2000000 });
Bank.hireBankStaff(bank, 'mgr2', 1, 2000000);
Bank.processBankWeek(bank, 50000, 2, {});
ok(bank.privateTier === 'Platinum', 'tier computed in weekly tick');
ok(Math.abs(bank.savingsApy - (0.035 + 0.002)) < 1e-9, 'manager boosts savings APY');

// CD lock, accrual, maturity with tax, early break penalty
bank = mkBank();
const cd = Bank.openCertificate(bank, 100000, 13, 1, 0);
ok(cd.apyPct === 4 && cd.maturesWeek === 14, 'CD opened at term APY');
for (let w = 2; w <= 14; w++) Bank.processBankWeek(bank, 0, w, {});
ok(bank.certificates![0].status === 'MATURED', 'CD matures');
ok(bank.savingsBalance > 100000 && bank.savingsBalance < 101100, 'CD payout = principal + interest − 15% tax');
ok((bank.taxWithheldLifetime || 0) > 0, 'CD tax withheld tracked');
bank = mkBank(); const cd2 = Bank.openCertificate(bank, 50000, 52, 1, 0);
Bank.processBankWeek(bank, 0, 2, {});
const br = Bank.breakCertificate(bank, cd2.id, 3);
ok(br.success && br.payout === 49500 && bank.savingsBalance === 49500, 'early break: principal −1%, interest forfeited');

// Investments: buy/sell, gains tax only, deterministic returns, can fall
bank = mkBank();
ok(!Bank.buyInvestment(bank, 'eq_index', 100, 1).success, 'investment minimum enforced');
ok(Bank.buyInvestment(bank, 'bond_ladder', 20000, 1).success && Bank.investmentsTotal(bank) === 20000, 'bond position bought');
const posId = bank.investments![0].id;
bank.investments![0].value = 24000; // simulate gain
const sell = Bank.sellInvestment(bank, posId, 24000, 5);
ok(sell.gain === 4000 && sell.tax === 600 && sell.netCash === 23400, '15% tax on gain only');
ok(bank.investments!.length === 0 && bank.investmentBalance === 0, 'position closed cleanly');
const item = Bank.INVESTMENT_CATALOG.find((i) => i.id === 'eq_growth')!;
ok(Bank.investmentWeeklyReturnPct(item, 'p1', 7, 0) === Bank.investmentWeeklyReturnPct(item, 'p1', 7, 0), 'weekly return deterministic (no reopen farm)');
let downWeeks = 0, upWeeks = 0;
for (let w = 1; w <= 104; w++) { const v = Bank.investmentWeeklyReturnPct(item, 'p1', w, 0); if (v < 0) downWeeks++; else upWeeks++; }
ok(downWeeks > 10 && upWeeks > 10, 'equities rise and fall');
bank = mkBank({ investmentBalance: 30000 });
Bank.buyInvestment(bank, 'eq_index', 10000, 1);
ok(Bank.investmentsTotal(bank) === 40000 && bank.investments!.length === 2, 'legacy investment balance converts, not double-counted');

// Offshore interest taxed, autosave real transfer, audit risk
bank = mkBank({ offshoreBalance: 520000, autoSaveEnabled: true });
r = Bank.processBankWeek(bank, 100000, 2, { weeklyIncome: 20000 });
ok(bank.offshoreBalance > 520000 && bank.offshoreBalance < 520400, 'offshore interest net of 20% withholding');
ok(bank.savingsBalance === 2000, 'auto-save moved 10% of income to savings');
ok((bank.auditRiskPct || 0) > 0 && (bank.taxComplianceScore || 100) < 100, 'offshore raises audit risk, lowers compliance');

// Tax statement from ledger
bank.transactionHistory = [
  Bank.tx('Savings interest', 500, 'INCOME', 'INTEREST', 2),
  Bank.tx('Capital gains tax withheld (15%)', -600, 'EXPENSE', 'TAX', 2),
  Bank.tx('old', 9999, 'INCOME', 'INTEREST', -100),
];
const stmt = Bank.taxStatement(bank, 3);
ok(stmt.interestEarned === 500 && stmt.taxWithheld === 600, 'tax statement sums last 52w ledger only');

// No farm: same-week tick idempotent for private systems too
bank = mkBank({ offshoreBalance: 520000 }); Bank.openCertificate(bank, 10000, 13, 1, 0);
Bank.processBankWeek(bank, 10000, 2, {});
const snap = JSON.stringify([bank.offshoreBalance, bank.certificates![0].accruedInterest]);
Bank.processBankWeek(bank, 10000, 2, {});
ok(JSON.stringify([bank.offshoreBalance, bank.certificates![0].accruedInterest]) === snap, 'private tick idempotent same week');

console.log(`\n${pass}/${pass + fail} passed`);
if (fail) process.exit(1);
