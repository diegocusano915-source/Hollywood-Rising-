/**
 * BANK ENGINE (roadmap 3) — pure, testable money logic.
 * Real amortization: weekly payment from principal/APR/term; interest accrues
 * on the remaining balance each week, principal is what's left. No invented
 * money: disbursement adds principal minus origination fee, payments deduct,
 * payoff/refinance/default/bankruptcy all move real balances and are logged
 * as transaction lines by the caller.
 */
import { BankAccount, BankAlert, BankLoan, GeneratedLoanOffer, LoanKind, SavingsGoal, TransactionRecord } from '../types/network';
import { cashbackForCharge, CARD_CASHBACK_PCT } from './rebateEngine';
export { CARD_CASHBACK_PCT, cashbackForCharge };

export const NPC_BANKS = [
  { name: 'Century Trust Bank', tagline: 'Old money, strict underwriting', rateAdj: -0.4, feePct: 0.01, maxDtiPct: 36 },
  { name: 'Rodeo Drive Private', tagline: 'Private banking for stars', rateAdj: 0.6, feePct: 0.015, maxDtiPct: 43 },
  { name: 'Nova Financial', tagline: 'Fast approvals, higher rates', rateAdj: 1.8, feePct: 0.02, maxDtiPct: 50 },
  { name: 'Silver Peak Capital', tagline: 'Production & studio finance', rateAdj: -0.2, feePct: 0.012, maxDtiPct: 40 },
] as const;

export const clampScore = (s: number) => Math.max(300, Math.min(850, Math.round(s)));
export const ratingForScore = (s: number) => s >= 800 ? 'AAA' : s >= 760 ? 'AA' : s >= 700 ? 'A' : s >= 650 ? 'BBB' : s >= 600 ? 'BB' : s >= 550 ? 'B' : 'CCC';
export const scoreBand = (s: number) => s >= 800 ? 'Elite' : s >= 720 ? 'Excellent' : s >= 650 ? 'Good' : s >= 580 ? 'Fair' : s >= 500 ? 'Poor' : 'Terrible';

/** APR by credit score — better score, cheaper money. */
export function aprForScore(score: number, kind: LoanKind = 'PERSONAL'): number {
  const base = score >= 800 ? 4.2 : score >= 740 ? 5.6 : score >= 680 ? 7.4 : score >= 620 ? 9.8 : score >= 560 ? 13.5 : score >= 500 ? 18 : 24;
  const adj = kind === 'MORTGAGE' ? -1.2 : kind === 'PRODUCTION' ? 0.8 : kind === 'BUSINESS' ? 0.5 : kind === 'CREDIT_CARD' ? 9 : kind === 'ACQUISITION' ? 1.4 : 0;
  return Math.max(2.5, Math.round((base + adj) * 10) / 10);
}

/** Amortizing weekly payment. */
export function weeklyPaymentFor(principal: number, aprPct: number, weeks: number): number {
  if (principal <= 0 || weeks <= 0) return 0;
  const r = aprPct / 100 / 52;
  if (r === 0) return Math.round(principal / weeks);
  return Math.round((principal * r) / (1 - Math.pow(1 + r, -weeks)));
}
export function loanPreview(principal: number, aprPct: number, weeks: number, feePct = 0.01) {
  const weekly = weeklyPaymentFor(principal, aprPct, weeks);
  const total = weekly * weeks;
  const fee = Math.round(principal * feePct);
  return { weeklyPayment: weekly, totalRepayment: total, totalInterest: Math.max(0, total - principal), originationFee: fee, cashReceived: principal - fee };
}

/** Debt-to-income: weekly debt payments / weekly income. Income floor avoids div0. */
export function dtiPct(weeklyDebtPayments: number, weeklyIncome: number): number {
  if (weeklyDebtPayments <= 0) return 0;
  return Math.round((weeklyDebtPayments / Math.max(1, weeklyIncome)) * 100);
}
export const weeklyDebtPayments = (bank: BankAccount): number =>
  (bank.activeLoans || []).reduce((s, l) => s + (l.weeklyPayment || 0), 0) +
  Object.values(bank.cardBalances || {}).reduce((s, b) => s + cardMinimumPayment(b), 0);

export const cardMinimumPayment = (balance: number) => balance <= 0 ? 0 : Math.max(25, Math.round(balance * 0.03));
export const cardUtilizationPct = (bank: BankAccount): number => {
  const bal = Object.values(bank.cardBalances || {}).reduce((a, b) => a + b, 0);
  const lim = Object.values(bank.cardLimits || {}).reduce((a, b) => a + b, 0);
  return lim > 0 ? Math.round((bal / lim) * 100) : 0;
};

export interface OfferContext { creditScore: number; netWorth: number; weeklyIncome: number; fameXp?: number; collateralValue?: number; bankruptUntilWeek?: number; week: number; }

/** Competing NPC-bank offers across loan kinds, sized to real standing. */
export function generateBankOffers(ctx: OfferContext, existingWeeklyDebt: number): GeneratedLoanOffer[] {
  if (ctx.bankruptUntilWeek && ctx.week < ctx.bankruptUntilWeek) return [];
  const kinds: { kind: LoanKind; type: GeneratedLoanOffer['type']; title: string; principal: number; weeks: number; minCredit: number; minNW: number; collateral: boolean; desc: string }[] = [
    { kind: 'PERSONAL', type: 'Personal Loan', title: 'Personal Loan', principal: 25000, weeks: 52, minCredit: 300, minNW: 0, collateral: false, desc: 'Unsecured cash for living costs, training, or a gap between jobs.' },
    { kind: 'CREDIT_CARD', type: 'Emergency Credit', title: 'Credit Line', principal: 10000, weeks: 52, minCredit: 500, minNW: 0, collateral: false, desc: 'Revolving line — draw only what you need, interest on balance.' },
    { kind: 'BUSINESS', type: 'Business Line', title: 'Business Loan', principal: 250000, weeks: 104, minCredit: 580, minNW: 50000, collateral: false, desc: 'Staff, branches and expansion for your empire businesses.' },
    { kind: 'MORTGAGE', type: 'Mortgage', title: 'Mortgage', principal: 1000000, weeks: 260, minCredit: 620, minNW: 200000, collateral: true, desc: 'Secured against property — lower rate, asset at risk on default.' },
    { kind: 'PRODUCTION', type: 'Studio Growth', title: 'Production Loan', principal: 2000000, weeks: 104, minCredit: 640, minNW: 300000, collateral: false, desc: 'Finance a film slate; repay from backend and rentals.' },
    { kind: 'ACQUISITION', type: 'Acquisition', title: 'Acquisition Facility', principal: 25000000, weeks: 208, minCredit: 740, minNW: 5000000, collateral: true, desc: 'Syndicated facility for studio/company takeovers.' },
  ];
  const offers: GeneratedLoanOffer[] = [];
  kinds.forEach((k, i) => {
    // Two competing banks per kind so the player can shop rate vs DTI room.
    [NPC_BANKS[i % NPC_BANKS.length], NPC_BANKS[(i + 2) % NPC_BANKS.length]].forEach((bank, j) => {
      const apr = Math.max(2.5, Math.round((aprForScore(ctx.creditScore, k.kind) + bank.rateAdj) * 10) / 10);
      const p = loanPreview(k.principal, apr, k.weeks, bank.feePct);
      offers.push({
        id: `offer_${k.kind.toLowerCase()}_${j}`, kind: k.kind, lender: bank.name, lenderTagline: bank.tagline,
        title: `${k.title} — ${bank.name}`, type: k.type, principal: k.principal, interestRatePct: apr,
        weeklyPayment: p.weeklyPayment, weeksLength: k.weeks, totalRepayment: p.totalRepayment,
        originationFee: p.originationFee, collateralRequired: k.collateral, maxDtiPct: bank.maxDtiPct,
        riskRating: k.principal >= 10000000 ? 'Extreme' : k.principal >= 1000000 ? 'High' : k.principal >= 100000 ? 'Moderate' : 'Low',
        requirements: { minCreditScore: k.minCredit, minNetWorth: k.minNW, minWeeklyIncome: 0 },
        description: k.desc,
      });
    });
  });
  return offers;
}

/** Why an offer can't be taken (null = approved). DTI is the hard limit. */
export function offerBlockReason(offer: GeneratedLoanOffer, ctx: OfferContext, existingWeeklyDebt: number): string | null {
  if (ctx.bankruptUntilWeek && ctx.week < ctx.bankruptUntilWeek) return `Bankruptcy on file until week ${ctx.bankruptUntilWeek} — no new credit.`;
  if (ctx.creditScore < offer.requirements.minCreditScore) return `Credit score ${ctx.creditScore} below ${offer.requirements.minCreditScore} required.`;
  if (ctx.netWorth < offer.requirements.minNetWorth) return `Net worth below $${offer.requirements.minNetWorth.toLocaleString()} required.`;
  if (offer.collateralRequired && (ctx.collateralValue || 0) < offer.principal * 0.5) return `Needs collateral worth at least $${Math.round(offer.principal * 0.5).toLocaleString()} (owned property).`;
  const dti = dtiPct(existingWeeklyDebt + offer.weeklyPayment, ctx.weeklyIncome);
  if (ctx.weeklyIncome > 0 && dti > (offer.maxDtiPct || 43)) return `Debt-to-income would be ${dti}% — ${offer.lender} caps at ${offer.maxDtiPct}%. Earn more or clear debt first.`;
  if (ctx.weeklyIncome <= 0 && existingWeeklyDebt + offer.weeklyPayment > 0 && offer.principal > 25000) return 'No weekly income on record — only the starter personal loan is available.';
  return null;
}

let seq = 0;
const uid = (p: string) => `${p}_${Date.now()}_${(++seq).toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const tx = (description: string, amount: number, type: TransactionRecord['type'], category: string, week: number): TransactionRecord =>
  ({ id: uid('tx'), description, title: description, amount: Math.round(amount), type, category, week });
export const alert = (week: number, kind: BankAlert['kind'], title: string, detail: string): BankAlert =>
  ({ id: uid('alert'), week, kind, title, detail });

export function makeLoan(offer: GeneratedLoanOffer, week: number, collateral?: { id: string; name: string; value: number }): BankLoan {
  return {
    id: uid('loan'), kind: offer.kind, lender: offer.lender, type: offer.type, title: offer.title,
    principal: offer.principal, principalOriginal: offer.principal, balanceRemaining: offer.principal,
    weeklyPayment: offer.weeklyPayment, interestRatePct: offer.interestRatePct,
    weeksRemaining: offer.weeksLength, weeksLength: offer.weeksLength, approvalWeek: week,
    originationFee: offer.originationFee || 0, status: 'ACTIVE', missedStreak: 0, lateFeesAccrued: 0,
    totalPaid: 0, totalInterestPaid: 0,
    collateralId: collateral?.id, collateralName: collateral?.name, collateralValue: collateral?.value,
  };
}

/** Early payoff quote: balance + small prepayment fee after week 4. */
export const payoffQuote = (loan: BankLoan, week: number) => {
  const fee = week - (loan.approvalWeek || week) > 4 ? Math.round(loan.balanceRemaining * 0.01) : 0;
  return { amount: loan.balanceRemaining + fee, fee };
};

/** Refinance quote: new APR from current score; only worth it if rate drops. */
export function refinanceQuote(loan: BankLoan, creditScore: number) {
  const apr = aprForScore(creditScore, loan.kind || 'PERSONAL');
  const weeks = Math.max(13, loan.weeksRemaining);
  const p = loanPreview(loan.balanceRemaining, apr, weeks, 0.01);
  return { apr, weeks, weeklyPayment: p.weeklyPayment, fee: p.originationFee, savesWeekly: loan.weeklyPayment - p.weeklyPayment, worthwhile: apr < loan.interestRatePct - 0.4 };
}

export interface WeekResult { cashDeducted: number; logs: string[]; txs: TransactionRecord[]; alerts: BankAlert[]; defaultedCollateralIds: string[]; }

/**
 * Weekly bank tick: amortize loans, card minimums + interest, savings-goal
 * contributions, missed/default escalation, bankruptcy discharge check,
 * low-balance + due alerts. Mutates a cloned bank; caller applies cash.
 */
export function processBankWeek(bank: BankAccount, cashAvailable: number, week: number): WeekResult {
  const logs: string[] = []; const txs: TransactionRecord[] = []; const alerts: BankAlert[] = [];
  const defaultedCollateralIds: string[] = [];
  let cash = cashAvailable; let deducted = 0;
  if (bank.lastBankWeek === week) return { cashDeducted: 0, logs, txs, alerts, defaultedCollateralIds };
  bank.lastBankWeek = week;
  bank.activeLoans = bank.activeLoans || []; bank.loanHistory = bank.loanHistory || [];
  bank.cardBalances = bank.cardBalances || {}; bank.savingsGoals = bank.savingsGoals || [];

  const remaining: BankLoan[] = [];
  for (const loan of bank.activeLoans) {
    if (loan.balanceRemaining <= 0) { loan.status = 'PAID_OFF'; bank.loanHistory.unshift(loan); continue; }
    const interest = Math.round(loan.balanceRemaining * (loan.interestRatePct / 100 / 52));
    const due = Math.min(loan.balanceRemaining + interest, loan.weeklyPayment);
    if (cash >= due) {
      cash -= due; deducted += due;
      loan.totalPaid = (loan.totalPaid || 0) + due; loan.totalInterestPaid = (loan.totalInterestPaid || 0) + interest;
      loan.balanceRemaining = Math.max(0, loan.balanceRemaining + interest - due);
      loan.weeksRemaining = Math.max(0, loan.weeksRemaining - 1); loan.missedStreak = 0;
      if (loan.status === 'DELINQUENT') loan.status = 'ACTIVE';
      bank.onTimePaymentsCount = (bank.onTimePaymentsCount || 0) + 1;
      bank.creditAgeWeeks = (bank.creditAgeWeeks || 0) + 1;
      txs.push(tx(`${loan.lender || 'Bank'} loan payment — ${loan.title || loan.type}`, -due, 'EXPENSE', 'LOAN', week));
      logs.push(`🏦 Loan payment -$${due.toLocaleString()} (${loan.title || loan.type}, $${loan.balanceRemaining.toLocaleString()} left)`);
      if (loan.balanceRemaining === 0) {
        loan.status = 'PAID_OFF'; bank.loanHistory.unshift(loan);
        bank.loansRepaidCount = (bank.loansRepaidCount || 0) + 1;
        bank.creditScore = clampScore(bank.creditScore + 10);
        alerts.push(alert(week, 'CREDIT', 'Loan paid off', `${loan.title} cleared. Credit score +10 → ${bank.creditScore}.`));
        logs.push(`🎉 Loan "${loan.title || loan.type}" fully repaid! Credit +10.`);
      } else remaining.push(loan);
    } else {
      loan.missedStreak = (loan.missedStreak || 0) + 1;
      const lateFee = Math.max(25, Math.round(loan.weeklyPayment * 0.05));
      loan.lateFeesAccrued = (loan.lateFeesAccrued || 0) + lateFee;
      loan.balanceRemaining += interest + lateFee;
      bank.missedPaymentsCount = (bank.missedPaymentsCount || 0) + 1;
      const drop = loan.missedStreak >= 3 ? 45 : 20;
      bank.creditScore = clampScore(bank.creditScore - drop);
      txs.push(tx(`Late fee — ${loan.title || loan.type}`, -lateFee, 'EXPENSE', 'LOAN_FEES', week));
      if (loan.missedStreak >= 4) {
        loan.status = 'DEFAULTED'; bank.loanHistory.unshift(loan);
        bank.loanDefaultsCount = (bank.loanDefaultsCount || 0) + 1;
        if (loan.collateralId) defaultedCollateralIds.push(loan.collateralId);
        alerts.push(alert(week, 'DEFAULT', 'Loan defaulted', `${loan.title} defaulted after 4 missed payments.${loan.collateralName ? ` Collateral seized: ${loan.collateralName}.` : ''} Credit ${bank.creditScore}.`));
        logs.push(`🚨 DEFAULT: "${loan.title || loan.type}" — ${loan.collateralName ? `collateral ${loan.collateralName} seized.` : 'sent to collections.'}`);
      } else {
        loan.status = 'DELINQUENT'; remaining.push(loan);
        alerts.push(alert(week, 'MISSED', 'Missed loan payment', `${loan.title}: missed ${loan.missedStreak}×, late fee $${lateFee}. ${4 - loan.missedStreak} more misses = default.`));
        logs.push(`⚠️ Missed loan payment (${loan.title || loan.type}) — late fee $${lateFee}, credit -${drop}.`);
      }
    }
  }
  bank.activeLoans = remaining;

  // Credit cards: interest + minimum payment
  for (const [cardId, bal] of Object.entries(bank.cardBalances)) {
    if (bal <= 0) continue;
    const interest = Math.round(bal * 0.24 / 52);
    let balance = bal + interest;
    const min = Math.min(balance, cardMinimumPayment(balance));
    if (cash >= min) {
      cash -= min; deducted += min; balance -= min;
      bank.cardOnTimeCount = (bank.cardOnTimeCount || 0) + 1;
      txs.push(tx(`Credit card minimum payment`, -min, 'EXPENSE', 'CREDIT_CARD', week));
    } else {
      bank.creditScore = clampScore(bank.creditScore - 15);
      alerts.push(alert(week, 'MISSED', 'Missed card payment', `Card minimum $${min.toLocaleString()} missed. Credit -15.`));
    }
    bank.cardBalances[cardId] = Math.max(0, balance);
  }
  // Cashback (roadmap 9): accrued on charges, paid as statement credit
  // every 4 weeks — reduces the card balance, never invented cash.
  bank.cardCashbackPending = bank.cardCashbackPending || {};
  if (week % 4 === 0) {
    for (const [cardId, pending] of Object.entries(bank.cardCashbackPending)) {
      if (!pending || pending <= 0) continue;
      const bal = bank.cardBalances[cardId] || 0;
      const credit = Math.min(pending, bal);
      if (credit > 0) {
        bank.cardBalances[cardId] = bal - credit;
        bank.cardCashbackPending[cardId] = pending - credit;
        bank.cardCashbackEarned = (bank.cardCashbackEarned || 0) + credit;
        txs.push(tx(`Cashback statement credit (${CARD_CASHBACK_PCT[cardId] || 0}%)`, credit, 'INCOME', 'CASHBACK', week));
        logs.push(`💳 Cashback statement credit +$${credit.toLocaleString()} applied to card balance.`);
      }
    }
  }
  const util = cardUtilizationPct(bank);
  if (util > 80) { bank.creditScore = clampScore(bank.creditScore - 3); }
  else if (util > 0 && util < 30 && Object.keys(bank.cardBalances).length) { bank.creditScore = clampScore(bank.creditScore + 1); }

  // Savings goals: weekly contribution from cash into goal (real transfer)
  for (const goal of bank.savingsGoals) {
    if (goal.completedWeek || goal.weeklyContribution <= 0 || goal.saved >= goal.target) continue;
    const amt = Math.min(goal.weeklyContribution, goal.target - goal.saved, Math.max(0, cash));
    if (amt > 0) {
      cash -= amt; deducted += amt; goal.saved += amt; bank.savingsBalance = (bank.savingsBalance || 0) + amt;
      txs.push(tx(`Savings goal: ${goal.name}`, -amt, 'TRANSFER', 'SAVINGS', week));
      if (goal.saved >= goal.target) {
        goal.completedWeek = week;
        alerts.push(alert(week, 'GOAL', 'Savings goal reached', `${goal.name}: $${goal.target.toLocaleString()} saved.`));
        logs.push(`🎯 Savings goal "${goal.name}" reached ($${goal.target.toLocaleString()}).`);
      }
    }
  }

  // Alerts: due next week + low balance
  const dueNext = weeklyDebtPayments(bank);
  if (dueNext > 0) alerts.push(alert(week, 'PAYMENT_DUE', 'Payments due next week', `$${dueNext.toLocaleString()} in loan/card payments due. Cash $${Math.max(0, cash).toLocaleString()}.`));
  if (cash < 1000 && dueNext > cash) alerts.push(alert(week, 'LOW_BALANCE', 'Low balance warning', `Cash $${Math.max(0, cash).toLocaleString()} won't cover $${dueNext.toLocaleString()} due.`));
  if (bank.bankruptcy && week >= bank.bankruptcy.untilWeek) {
    alerts.push(alert(week, 'INFO', 'Bankruptcy discharged', 'Credit access restored — expect high rates until score rebuilds.'));
    bank.bankruptcy = null;
  }
  bank.reputationRating = ratingForScore(bank.creditScore) as BankAccount['reputationRating'];
  bank.bankAlerts = [...alerts, ...(bank.bankAlerts || [])].slice(0, 40);
  return { cashDeducted: deducted, logs, txs, alerts, defaultedCollateralIds };
}

/** Bankruptcy: discharge unsecured debt, seize nothing, score crater, 52wk no credit. */
export function fileBankruptcy(bank: BankAccount, week: number): { discharged: number; securedRemaining: number } {
  let discharged = 0; const keep: BankLoan[] = [];
  for (const loan of bank.activeLoans || []) {
    if (loan.collateralId) { keep.push(loan); }
    else { discharged += loan.balanceRemaining; loan.status = 'DISCHARGED'; bank.loanHistory = [loan, ...(bank.loanHistory || [])]; }
  }
  const cardDebt = Object.values(bank.cardBalances || {}).reduce((a, b) => a + b, 0);
  discharged += cardDebt; bank.cardBalances = {}; bank.cardCashbackPending = {};
  bank.activeLoans = keep;
  bank.creditScore = clampScore(Math.min(bank.creditScore, 400) - 60);
  bank.bankruptcy = { filedWeek: week, dischargedDebt: discharged, untilWeek: week + 52 };
  bank.reputationRating = ratingForScore(bank.creditScore) as BankAccount['reputationRating'];
  return { discharged, securedRemaining: keep.reduce((s, l) => s + l.balanceRemaining, 0) };
}

/** Cashflow forecast from real weekly income/expenses + debt due. */
export function cashflowForecast(cash: number, weeklyIncome: number, weeklyExpenses: number, weeklyDebt: number, weeks = 8) {
  const net = weeklyIncome - weeklyExpenses - weeklyDebt;
  return Array.from({ length: weeks }, (_, i) => ({ weekOffset: i + 1, projectedCash: Math.round(cash + net * (i + 1)), net }));
}

export function newSavingsGoal(name: string, target: number, weeklyContribution: number, week: number): SavingsGoal {
  return { id: uid('goal'), name, target, saved: 0, weeklyContribution, createdWeek: week };
}
export const accountNumberFor = (seed: string) => {
  let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return `•••• ${String(h % 10000).padStart(4, '0')}`;
};
