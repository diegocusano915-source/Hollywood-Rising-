/**
 * BANK ENGINE (roadmap 3) — pure, testable money logic.
 * Real amortization: weekly payment from principal/APR/term; interest accrues
 * on the remaining balance each week, principal is what's left. No invented
 * money: disbursement adds principal minus origination fee, payments deduct,
 * payoff/refinance/default/bankruptcy all move real balances and are logged
 * as transaction lines by the caller.
 */
import { BankAccount, BankAlert, BankCertificate, BankInvestment, BankInvestmentKind, BankLoan, BankPrivateTier, BankStaffMember, BankStaffRole, GeneratedLoanOffer, LoanKind, SavingsGoal, TransactionRecord } from '../types/network';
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
  const adj = kind === 'MORTGAGE' ? -1.2 : kind === 'FLEET' ? -0.6 : kind === 'PRODUCTION' ? 0.8 : kind === 'BUSINESS' ? 0.5 : kind === 'CREDIT_CARD' ? 9 : kind === 'ACQUISITION' ? 1.4 : 0;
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

export interface OfferContext { creditScore: number; netWorth: number; weeklyIncome: number; fameXp?: number; collateralValue?: number; fleetCollateralValue?: number; officerQuality?: number; bankruptUntilWeek?: number; week: number; }

/** Competing NPC-bank offers across loan kinds, sized to real standing. */
export function generateBankOffers(ctx: OfferContext, existingWeeklyDebt: number): GeneratedLoanOffer[] {
  if (ctx.bankruptUntilWeek && ctx.week < ctx.bankruptUntilWeek) return [];
  const kinds: { kind: LoanKind; type: GeneratedLoanOffer['type']; title: string; principal: number; weeks: number; minCredit: number; minNW: number; collateral: boolean; desc: string }[] = [
    { kind: 'PERSONAL', type: 'Personal Loan', title: 'Personal Loan', principal: 25000, weeks: 52, minCredit: 300, minNW: 0, collateral: false, desc: 'Unsecured cash for living costs, training, or a gap between jobs.' },
    { kind: 'CREDIT_CARD', type: 'Emergency Credit', title: 'Credit Line', principal: 10000, weeks: 52, minCredit: 500, minNW: 0, collateral: false, desc: 'Revolving line — draw only what you need, interest on balance.' },
    { kind: 'BUSINESS', type: 'Business Line', title: 'Business Loan', principal: 250000, weeks: 104, minCredit: 580, minNW: 50000, collateral: false, desc: 'Staff, branches and expansion for your empire businesses.' },
    { kind: 'MORTGAGE', type: 'Mortgage', title: 'Mortgage', principal: 1000000, weeks: 260, minCredit: 620, minNW: 200000, collateral: true, desc: 'Secured against property — lower rate, asset at risk on default.' },
    { kind: 'FLEET', type: 'Fleet Loan', title: 'Fleet Loan', principal: 750000, weeks: 156, minCredit: 640, minNW: 250000, collateral: true, desc: 'Secured against an owned car, yacht, plane or ship — asset seized on default.' },
    { kind: 'PRODUCTION', type: 'Studio Growth', title: 'Studio Loan', principal: 2000000, weeks: 104, minCredit: 640, minNW: 300000, collateral: false, desc: 'Finance a film slate; repay from backend and rentals.' },
    { kind: 'ACQUISITION', type: 'Acquisition', title: 'Acquisition Facility', principal: 25000000, weeks: 208, minCredit: 740, minNW: 5000000, collateral: true, desc: 'Syndicated facility for studio/company takeovers.' },
  ];
  const offers: GeneratedLoanOffer[] = [];
  kinds.forEach((k, i) => {
    // Two competing banks per kind so the player can shop rate vs DTI room.
    [NPC_BANKS[i % NPC_BANKS.length], NPC_BANKS[(i + 2) % NPC_BANKS.length]].forEach((bank, j) => {
      const officerAdj = -0.2 * (ctx.officerQuality || 0);
      const apr = Math.max(2.5, Math.round((aprForScore(ctx.creditScore, k.kind) + bank.rateAdj + officerAdj) * 10) / 10);
      const feePct = bank.feePct * (1 - privateTierInfo(privateTierFor(ctx.netWorth)).feeDiscount);
      const p = loanPreview(k.principal, apr, k.weeks, feePct);
      offers.push({
        id: `offer_${k.kind.toLowerCase()}_${j}`, kind: k.kind, lender: bank.name, lenderTagline: bank.tagline,
        title: `${k.title} — ${bank.name}`, type: k.type, principal: k.principal, interestRatePct: apr,
        weeklyPayment: p.weeklyPayment, weeksLength: k.weeks, totalRepayment: p.totalRepayment,
        originationFee: p.originationFee, collateralRequired: k.collateral, maxDtiPct: bank.maxDtiPct + (ctx.officerQuality || 0) * 2,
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
  if (offer.collateralRequired) {
    const coll = offer.kind === 'FLEET' ? (ctx.fleetCollateralValue || 0) : (ctx.collateralValue || 0);
    if (coll < offer.principal * 0.5) return `Needs collateral worth at least $${Math.round(offer.principal * 0.5).toLocaleString()} (${offer.kind === 'FLEET' ? 'owned fleet asset' : 'owned property'}).`;
  }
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
export function processBankWeek(bank: BankAccount, cashAvailable: number, week: number, opts: { weeklyIncome?: number } = {}): WeekResult {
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
      const lateFee = Math.max(25, Math.round(loan.weeklyPayment * 0.05 * (bank.bankStaff?.MANAGER ? 0.5 : 1))); // bank manager negotiates late fees down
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

  // ---- Crown Private Bank weekly: staff, CDs, investments, offshore, autosave, tier/tax ----
  const priv = processPrivateBankWeek(bank, cash, week, opts.weeklyIncome || 0);
  cash = priv.cashLeft; deducted += priv.cashDeducted;
  logs.push(...priv.logs); txs.push(...priv.txs); alerts.push(...priv.alerts);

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

// ================= ROADMAP 3 #13 — CROWN PRIVATE BANK =================
// Staff (manager/advisor/officer), CDs, managed investments
// (equities/bonds/funds), private tiers, transfers, tax. Honest money:
// every gain is interest/market return on money actually locked in,
// taxes withheld on gains, staff paid weekly or they quit. No farm:
// CDs lock cash, investments can fall, cash advances cost a fee.

export const PRIVATE_TIERS: { tier: BankPrivateTier; minRelationship: number; savingsApy: number; feeDiscount: number; cdBonusPct: number; perk: string }[] = [
  { tier: 'Standard', minRelationship: 0, savingsApy: 0.025, feeDiscount: 0, cdBonusPct: 0, perk: 'Everyday banking' },
  { tier: 'Gold', minRelationship: 100000, savingsApy: 0.03, feeDiscount: 0.1, cdBonusPct: 0.25, perk: '3.0% savings · 10% loan-fee discount' },
  { tier: 'Platinum', minRelationship: 1000000, savingsApy: 0.035, feeDiscount: 0.2, cdBonusPct: 0.5, perk: '3.5% savings · 20% loan-fee discount' },
  { tier: 'Private', minRelationship: 10000000, savingsApy: 0.04, feeDiscount: 0.35, cdBonusPct: 0.75, perk: '4.0% savings · 35% loan-fee discount' },
  { tier: 'Diamond', minRelationship: 50000000, savingsApy: 0.045, feeDiscount: 0.5, cdBonusPct: 1, perk: '4.5% savings · 50% loan-fee discount · 💎' },
];
export function privateTierFor(relationship: number): BankPrivateTier {
  let t: BankPrivateTier = 'Standard';
  for (const row of PRIVATE_TIERS) if (relationship >= row.minRelationship) t = row.tier;
  return t;
}
export const privateTierInfo = (tier: BankPrivateTier) => PRIVATE_TIERS.find((r) => r.tier === tier) || PRIVATE_TIERS[0];
export const cdTotal = (bank: BankAccount) => (bank.certificates || []).filter((c) => c.status === 'ACTIVE').reduce((s, c) => s + c.principal + c.accruedInterest, 0);
export const investmentsTotal = (bank: BankAccount) => (bank.investments || []).reduce((s, i) => s + i.value, 0);
/** Total money held with the bank (checking cash passed in by caller). */
export const relationshipBalance = (bank: BankAccount, checkingCash = 0) =>
  Math.max(0, checkingCash) + (bank.savingsBalance || 0) + (bank.businessBalance || 0) + (bank.offshoreBalance || 0)
  + cdTotal(bank) + Math.max(investmentsTotal(bank), bank.investments?.length ? 0 : (bank.investmentBalance || 0));

// ---- Bank staff: manager / wealth advisor / loan officer ----
export interface BankStaffCandidate { id: string; name: string; role: BankStaffRole; quality: number; weeklyFee: number; minRelationship: number; duty: string; }
export const BANK_STAFF_CATALOG: BankStaffCandidate[] = [
  { id: 'mgr1', name: 'Evelyn Cross', role: 'MANAGER', quality: 1, weeklyFee: 400, minRelationship: 0, duty: 'Halves late fees · +0.1% savings APY' },
  { id: 'mgr2', name: 'Marcus Vale', role: 'MANAGER', quality: 2, weeklyFee: 1200, minRelationship: 100000, duty: 'Halves late fees · +0.2% savings APY' },
  { id: 'mgr3', name: 'Vivienne Crown', role: 'MANAGER', quality: 3, weeklyFee: 3500, minRelationship: 1000000, duty: 'Halves late fees · +0.3% savings APY · private desk' },
  { id: 'adv1', name: 'Noah Reid', role: 'ADVISOR', quality: 1, weeklyFee: 500, minRelationship: 0, duty: '+0.5%/yr investment drift · +0.25% CD APY' },
  { id: 'adv2', name: 'Priya Anand', role: 'ADVISOR', quality: 2, weeklyFee: 1500, minRelationship: 100000, duty: '+1.0%/yr drift, calmer swings · +0.5% CD APY' },
  { id: 'adv3', name: 'Julian Sterling', role: 'ADVISOR', quality: 3, weeklyFee: 4000, minRelationship: 1000000, duty: '+1.5%/yr drift, calmer swings · +0.75% CD APY' },
  { id: 'off1', name: 'Grace Mendez', role: 'OFFICER', quality: 1, weeklyFee: 350, minRelationship: 0, duty: '−0.2% loan APR · +2% DTI room' },
  { id: 'off2', name: 'Owen Hartley', role: 'OFFICER', quality: 2, weeklyFee: 1000, minRelationship: 100000, duty: '−0.4% loan APR · +4% DTI room' },
  { id: 'off3', name: 'Isabella Romano', role: 'OFFICER', quality: 3, weeklyFee: 3000, minRelationship: 1000000, duty: '−0.6% loan APR · +6% DTI room' },
];
export const staffQuality = (bank: BankAccount, role: BankStaffRole) => bank.bankStaff?.[role]?.quality || 0;
export function hireBankStaff(bank: BankAccount, candidateId: string, week: number, relationship: number): { success: boolean; message: string } {
  const c = BANK_STAFF_CATALOG.find((x) => x.id === candidateId);
  if (!c) return { success: false, message: 'Candidate not found.' };
  if (relationship < c.minRelationship) return { success: false, message: `${c.name} serves clients with $${c.minRelationship.toLocaleString()}+ at the bank (yours $${Math.round(relationship).toLocaleString()}).` };
  bank.bankStaff = { ...(bank.bankStaff || {}), [c.role]: { candidateId: c.id, name: c.name, role: c.role, quality: c.quality, weeklyFee: c.weeklyFee, hiredWeek: week, weeksServed: 0 } as BankStaffMember };
  return { success: true, message: `${c.name} hired as your ${c.role.toLowerCase()} — $${c.weeklyFee.toLocaleString()}/wk retainer. ${c.duty}.` };
}
export function fireBankStaff(bank: BankAccount, role: BankStaffRole): string {
  const m = bank.bankStaff?.[role];
  if (!m) return 'Nobody in that seat.';
  bank.bankStaff = { ...(bank.bankStaff || {}) }; delete bank.bankStaff[role];
  return `${m.name} released. Their perks stop this week.`;
}

// ---- Certificates of deposit ----
export const CD_TERMS = [
  { termWeeks: 13, baseApyPct: 4.0, label: '13 weeks' },
  { termWeeks: 26, baseApyPct: 4.75, label: '26 weeks' },
  { termWeeks: 52, baseApyPct: 5.5, label: '52 weeks' },
] as const;
export const cdApyPct = (bank: BankAccount, termWeeks: number, relationship: number) => {
  const base = CD_TERMS.find((t) => t.termWeeks === termWeeks)?.baseApyPct || 4;
  return Math.round((base + privateTierInfo(privateTierFor(relationship)).cdBonusPct + staffQuality(bank, 'ADVISOR') * 0.25) * 100) / 100;
};
/** Caller deducts `amount` from checking cash. Money is locked until maturity. */
export function openCertificate(bank: BankAccount, amount: number, termWeeks: number, week: number, relationship: number): BankCertificate {
  const cd: BankCertificate = {
    id: uid('cd'), principal: Math.round(amount), apyPct: cdApyPct(bank, termWeeks, relationship),
    termWeeks, openedWeek: week, maturesWeek: week + termWeeks, accruedInterest: 0, status: 'ACTIVE',
  };
  bank.certificates = [cd, ...(bank.certificates || [])];
  return cd;
}
/** Early break: forfeit accrued interest + 1% fee, principal back to savings. */
export function breakCertificate(bank: BankAccount, cdId: string, week: number): { success: boolean; payout: number; message: string; txs: TransactionRecord[] } {
  const cd = (bank.certificates || []).find((c) => c.id === cdId && c.status === 'ACTIVE');
  if (!cd) return { success: false, payout: 0, message: 'No active CD found.', txs: [] };
  const fee = Math.round(cd.principal * 0.01);
  const payout = cd.principal - fee;
  cd.status = 'BROKEN';
  bank.savingsBalance = (bank.savingsBalance || 0) + payout;
  const txs = [tx(`CD broken early — $${cd.principal.toLocaleString()} back to savings (forfeited $${Math.round(cd.accruedInterest).toLocaleString()} interest + $${fee.toLocaleString()} fee)`, payout, 'TRANSFER', 'CD', week)];
  return { success: true, payout, message: `CD broken: $${payout.toLocaleString()} to savings. Accrued interest forfeited, $${fee.toLocaleString()} fee.`, txs };
}

// ---- Managed investments: equities / bonds / funds ----
export interface InvestmentCatalogItem { id: string; kind: BankInvestmentKind; name: string; driftPct: number; volPct: number; blurb: string; }
export const INVESTMENT_CATALOG: InvestmentCatalogItem[] = [
  { id: 'eq_index', kind: 'EQUITY', name: 'Crown Equity Index', driftPct: 9, volPct: 16, blurb: 'Broad stock market. Growth with real swings.' },
  { id: 'eq_growth', kind: 'EQUITY', name: 'Star Growth Equities', driftPct: 12, volPct: 26, blurb: 'Aggressive growth stocks. Highest risk.' },
  { id: 'bond_ladder', kind: 'BOND', name: 'Crown Bond Ladder', driftPct: 4.5, volPct: 3, blurb: 'Government + studio bonds. Steady, low risk.' },
  { id: 'fund_balanced', kind: 'FUND', name: 'Balanced Star Fund', driftPct: 6.5, volPct: 8, blurb: 'Mixed stocks + bonds, advisor-managed.' },
];
export const CAPITAL_GAINS_TAX_PCT = 15;
export const OFFSHORE_WITHHOLDING_PCT = 20;
export const CD_INTEREST_TAX_PCT = 15;
/** Caller deducts `amount` from checking. Legacy investmentBalance converts to the balanced fund once. */
export function buyInvestment(bank: BankAccount, catalogId: string, amount: number, week: number): { success: boolean; message: string } {
  const item = INVESTMENT_CATALOG.find((i) => i.id === catalogId);
  if (!item || amount < 500) return { success: false, message: 'Minimum investment is $500.' };
  bank.investments = bank.investments || [];
  if (!bank.investments.length && (bank.investmentBalance || 0) > 0) {
    const legacy = Math.round(bank.investmentBalance);
    bank.investments.push({ id: uid('inv'), kind: 'FUND', catalogId: 'fund_balanced', name: 'Balanced Star Fund', invested: legacy, value: legacy, openedWeek: week, totalReturn: 0 });
  }
  const existing = bank.investments.find((i) => i.catalogId === catalogId);
  if (existing) { existing.invested += Math.round(amount); existing.value += Math.round(amount); }
  else bank.investments.push({ id: uid('inv'), kind: item.kind, catalogId, name: item.name, invested: Math.round(amount), value: Math.round(amount), openedWeek: week, totalReturn: 0 });
  bank.investmentBalance = investmentsTotal(bank);
  return { success: true, message: `Invested $${Math.round(amount).toLocaleString()} in ${item.name}. Value moves weekly — it can fall.` };
}
/** Sell `amount` of current value; 15% tax withheld on the gain portion. Caller adds net cash. */
export function sellInvestment(bank: BankAccount, positionId: string, amount: number, week: number): { success: boolean; netCash: number; tax: number; gain: number; message: string; txs: TransactionRecord[] } {
  const pos = (bank.investments || []).find((i) => i.id === positionId);
  if (!pos || pos.value <= 0) return { success: false, netCash: 0, tax: 0, gain: 0, message: 'Position not found.', txs: [] };
  const sellValue = Math.min(Math.round(amount), Math.round(pos.value));
  if (sellValue <= 0) return { success: false, netCash: 0, tax: 0, gain: 0, message: 'Enter an amount to sell.', txs: [] };
  const basisSold = pos.value > 0 ? pos.invested * (sellValue / pos.value) : sellValue;
  const gain = Math.round(sellValue - basisSold);
  const tax = gain > 0 ? Math.round(gain * CAPITAL_GAINS_TAX_PCT / 100) : 0;
  const netCash = sellValue - tax;
  pos.value = Math.max(0, Math.round(pos.value) - sellValue);
  pos.invested = Math.max(0, Math.round(pos.invested - basisSold));
  if (pos.value <= 0) bank.investments = (bank.investments || []).filter((i) => i.id !== pos.id);
  bank.investmentBalance = investmentsTotal(bank);
  bank.taxWithheldLifetime = (bank.taxWithheldLifetime || 0) + tax;
  bank.capitalGainsLifetime = (bank.capitalGainsLifetime || 0) + gain;
  const txs = [tx(`Sold ${pos.name} — $${sellValue.toLocaleString()}${gain !== 0 ? ` (gain ${gain >= 0 ? '+' : '−'}$${Math.abs(gain).toLocaleString()})` : ''}`, netCash, 'INCOME', 'INVESTMENT', week)];
  if (tax > 0) txs.push(tx(`Capital gains tax withheld (${CAPITAL_GAINS_TAX_PCT}%)`, -tax, 'EXPENSE', 'TAX', week));
  return { success: true, netCash, tax, gain, message: `Sold $${sellValue.toLocaleString()} of ${pos.name} — $${netCash.toLocaleString()} to checking${tax ? ` after $${tax.toLocaleString()} gains tax` : ''}.`, txs };
}
/** Deterministic weekly return — same week+position always same result (no reopen farming). */
export function investmentWeeklyReturnPct(item: InvestmentCatalogItem, positionId: string, week: number, advisorQuality: number): number {
  let h = 2166136261;
  const seed = `${positionId}:${item.id}:${week}`;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  const rand = ((h >>> 0) % 10000) / 10000; // 0..1
  const drift = (item.driftPct + advisorQuality * 0.5) / 100 / 52;
  const volWeekly = (item.volPct / 100 / Math.sqrt(52)) * (1 - advisorQuality * 0.08);
  // Triangular-ish shock in [-1,1] from one uniform
  const shock = rand < 0.5 ? (Math.sqrt(2 * rand) - 1) : (1 - Math.sqrt(2 * (1 - rand)));
  return drift + shock * volWeekly;
}

// ---- Tax statement from the real ledger (last 52 weeks) ----
export function taxStatement(bank: BankAccount, week: number) {
  const recent = (bank.transactionHistory || []).filter((t) => t.week > week - 52);
  const sumCat = (cats: string[], positiveOnly = false) => recent.filter((t) => cats.includes(t.category) && (!positiveOnly || t.amount > 0)).reduce((s, t) => s + t.amount, 0);
  return {
    interestEarned: Math.round(sumCat(['INTEREST', 'CD', 'OFFSHORE'], true)),
    taxWithheld: Math.round(-sumCat(['TAX'])),
    investmentNet: Math.round(sumCat(['INVESTMENT'])),
    loanInterestPaidLifetime: Math.round([...(bank.activeLoans || []), ...(bank.loanHistory || [])].reduce((s, l) => s + (l.totalInterestPaid || 0), 0)),
    taxWithheldLifetime: Math.round(bank.taxWithheldLifetime || 0),
    capitalGainsLifetime: Math.round(bank.capitalGainsLifetime || 0),
    complianceScore: bank.taxComplianceScore ?? 100,
    auditRiskPct: bank.auditRiskPct ?? 0,
  };
}

// ---- Weekly private-bank tick (called from processBankWeek) ----
function processPrivateBankWeek(bank: BankAccount, cashIn: number, week: number, weeklyIncome: number) {
  const logs: string[] = []; const txs: TransactionRecord[] = []; const alerts: BankAlert[] = [];
  let cash = cashIn; let deducted = 0;
  bank.certificates = bank.certificates || []; bank.investments = bank.investments || []; bank.bankStaff = bank.bankStaff || {};

  // Staff retainers — paid weekly or they quit (no debt spiral)
  for (const role of ['MANAGER', 'ADVISOR', 'OFFICER'] as BankStaffRole[]) {
    const m = bank.bankStaff[role]; if (!m) continue;
    if (cash >= m.weeklyFee) {
      cash -= m.weeklyFee; deducted += m.weeklyFee; m.weeksServed = (m.weeksServed || 0) + 1;
      txs.push(tx(`${m.name} (${role.toLowerCase()} retainer)`, -m.weeklyFee, 'EXPENSE', 'BANK_STAFF', week));
    } else {
      delete bank.bankStaff[role];
      alerts.push(alert(week, 'INFO', 'Bank staff resigned', `${m.name} quit — retainer $${m.weeklyFee.toLocaleString()}/wk couldn't be paid.`));
      logs.push(`👔 ${m.name} resigned (retainer unpaid).`);
    }
  }

  // CDs accrue; maturity pays principal + interest (tax withheld) to savings
  for (const cd of bank.certificates) {
    if (cd.status !== 'ACTIVE') continue;
    cd.accruedInterest += cd.principal * (cd.apyPct / 100 / 52);
    if (week >= cd.maturesWeek) {
      const interest = Math.round(cd.accruedInterest);
      const tax = Math.round(interest * CD_INTEREST_TAX_PCT / 100);
      const payout = cd.principal + interest - tax;
      cd.status = 'MATURED'; cd.accruedInterest = interest;
      bank.savingsBalance = (bank.savingsBalance || 0) + payout;
      bank.lifetimeInterestEarned = (bank.lifetimeInterestEarned || 0) + interest;
      bank.taxWithheldLifetime = (bank.taxWithheldLifetime || 0) + tax;
      txs.push(tx(`CD matured — $${cd.principal.toLocaleString()} + $${interest.toLocaleString()} interest to savings`, payout, 'INCOME', 'CD', week));
      if (tax > 0) txs.push(tx(`CD interest tax withheld (${CD_INTEREST_TAX_PCT}%)`, -tax, 'EXPENSE', 'TAX', week));
      alerts.push(alert(week, 'GOAL', 'CD matured', `$${payout.toLocaleString()} landed in savings (interest $${interest.toLocaleString()}, tax $${tax.toLocaleString()}).`));
      logs.push(`🏦 CD matured: +$${payout.toLocaleString()} to savings.`);
    }
  }
  bank.certificates = [...bank.certificates.filter((c) => c.status === 'ACTIVE'), ...bank.certificates.filter((c) => c.status !== 'ACTIVE').slice(0, 6)];

  // Investments move with the market (deterministic per week)
  const advQ = staffQuality(bank, 'ADVISOR');
  for (const pos of bank.investments) {
    const item = INVESTMENT_CATALOG.find((i) => i.id === pos.catalogId); if (!item || pos.value <= 0) continue;
    const delta = Math.round(pos.value * investmentWeeklyReturnPct(item, pos.id, week, advQ));
    pos.value = Math.max(0, pos.value + delta); pos.totalReturn = (pos.totalReturn || 0) + delta;
  }
  if (bank.investments.length) bank.investmentBalance = investmentsTotal(bank);

  // Offshore interest with withholding tax (real, not a free lunch)
  if ((bank.offshoreBalance || 0) > 0) {
    const gross = Math.round(bank.offshoreBalance * ((bank.offshoreApy || 0.04) / 52));
    if (gross > 0) {
      const tax = Math.round(gross * OFFSHORE_WITHHOLDING_PCT / 100);
      bank.offshoreBalance += gross - tax;
      bank.lifetimeInterestEarned = (bank.lifetimeInterestEarned || 0) + gross;
      bank.taxWithheldLifetime = (bank.taxWithheldLifetime || 0) + tax;
      txs.push(tx(`Offshore interest (gross $${gross.toLocaleString()}, ${OFFSHORE_WITHHOLDING_PCT}% withheld)`, gross - tax, 'INCOME', 'OFFSHORE', week));
      if (tax > 0) txs.push(tx(`Offshore withholding tax`, -tax, 'EXPENSE', 'TAX', week));
    }
  }

  // Auto-save 10% of weekly income into savings (real transfer, capped by cash)
  if (bank.autoSaveEnabled && weeklyIncome > 0 && cash > 0) {
    const amt = Math.min(Math.round(weeklyIncome * 0.10), cash);
    if (amt > 0) {
      cash -= amt; deducted += amt; bank.savingsBalance = (bank.savingsBalance || 0) + amt;
      txs.push(tx(`Auto-save 10% of income`, -amt, 'TRANSFER', 'SAVINGS', week));
      logs.push(`💾 Auto-saved $${amt.toLocaleString()} to savings.`);
    }
  }

  // Private tier + savings APY (manager bonus) + tax compliance / audit risk
  const rel = relationshipBalance(bank, cash);
  const tier = privateTierFor(rel);
  if (bank.privateTier && bank.privateTier !== tier) {
    alerts.push(alert(week, 'INFO', `Bank tier: ${tier}`, privateTierInfo(tier).perk));
    logs.push(`💎 Crown Private Bank tier is now ${tier}.`);
  }
  bank.privateTier = tier;
  bank.savingsApy = privateTierInfo(tier).savingsApy + staffQuality(bank, 'MANAGER') * 0.001;
  bank.taxComplianceScore = Math.max(5, Math.min(100, 100 - (bank.missedPaymentsCount || 0) * 2 - (bank.loanDefaultsCount || 0) * 15 - ((bank.offshoreBalance || 0) > 0 ? 5 : 0)));
  const offshoreShare = rel > 0 ? (bank.offshoreBalance || 0) / rel : 0;
  bank.auditRiskPct = Math.max(0, Math.min(85, Math.round(offshoreShare * 40 + (bank.loanDefaultsCount || 0) * 10)));

  return { cashLeft: cash, cashDeducted: deducted, logs, txs, alerts };
}
