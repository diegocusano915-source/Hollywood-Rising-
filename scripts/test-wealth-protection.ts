import {
  libraryValue, syncSyndication, acceptSyndicationOffer, sellLibraryRights,
  securityCoverage, threatLevel, computeFinancialReputation, estateAssessment,
  contributeEstate, processWealthWeek,
} from '../src/services/wealthProtectionEngine';
import { FINANCIAL_ADVISORS } from '../src/services/networkService';

const store: Record<string, string> = {};
(globalThis as any).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } };
let pass = 0, fail = 0;
const ok = (c: boolean, n: string) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };

const movie = (id: string, gross: number, extra: any = {}) => ({
  id, movieTitle: `Film ${id}`, posterUrl: '', roleType: 'Lead', playerEarnings: 0,
  openingWeekendGross: gross / 5, domesticGross: gross / 2, worldwideGross: gross,
  audienceRating: 80, criticRating: 75, boxOfficePosition: 1, weeksInCinemas: 12,
  awardsWon: 1, inCinemas: false, releaseYear: 2026, ...extra,
});
const baseState = (): any => ({
  lastProcessedWeek: 1, lastProcessedYear: 2026, activeJobs: [], healthState: {}, properties: [], vehicles: [],
  bankAccount: {
    checkingBalance: 0, savingsBalance: 500000, savingsApy: 0.025, businessBalance: 0,
    investmentBalance: 1000000, offshoreBalance: 0, offshoreApy: 0.04, creditScore: 720,
    bankReputation: 50, reputationRating: 'A', activeLoans: [], loanHistory: [], preGeneratedOffers: [],
    transactionHistory: [], onTimePaymentsCount: 20, missedPaymentsCount: 0, loanDefaultsCount: 0,
    taxComplianceScore: 90, cardBalances: {},
  },
  vaultItems: [], auctionLots: [], securityPackages: [], securityPersonnel: [], securityLogs: [],
  syndicationSources: [], hiredAdvisorId: null, advisorReports: [],
  estatePlan: { willCreated: true, status: 'OFFICIALLY_REGISTERED', spousePct: 50, childrenPct: 40, charityPct: 10, trustFundBalance: 0, foundationName: 'F Foundation', foundationBalance: 0, foundationImpactScore: 0, heirAllocations: [{ id: 'h1', name: 'Spouse', relation: 'Spouse', percentage: 60 }, { id: 'h2', name: 'Kid', relation: 'Child', percentage: 40 }] },
  watchlist: [],
});
const ctx = (over: any = {}) => ({
  week: 10, year: 2026, cash: 5_000_000, fans: 2_000_000, scandal: 'NONE' as const,
  netWorth: 20_000_000, weeklyIncome: 200_000, releasedMovies: [movie('a', 200_000_000)], rng: () => 0.99, ...over,
});

// Syndication value from real gross
ok(libraryValue(movie('x', 200_000_000)) > libraryValue(movie('y', 2_000_000)) * 20, 'hit library >> flop library');
ok(libraryValue(movie('z', 0)) === 0, 'no gross no value');
const st = baseState();
syncSyndication(st, [movie('a', 200_000_000), movie('b', 50_000_000, { inCinemas: true })], 10, 2026);
ok(st.syndicationSources.length === 1, 'in-cinemas film earns no syndication');
ok(st.syndicationSources[0].status === 'AVAILABLE' && st.syndicationSources[0].offerWeekly > 0, 'offer on table, unsigned earns nothing');
const unsigned = processWealthWeek(st, ctx(), FINANCIAL_ADVISORS);
ok(!unsigned.txs.some((t) => t.category === 'Syndication'), 'unsigned deal pays zero');
const sign = acceptSyndicationOffer(st, 'syn_a', 10, 2026);
ok(sign.success && sign.cashDelta > 0, 'signing pays upfront');
ok(!acceptSyndicationOffer(st, 'syn_a', 10, 2026).success, 'cannot sign twice');
const paid = processWealthWeek(st, ctx({ week: 11 }), FINANCIAL_ADVISORS);
ok(paid.txs.some((t) => t.category === 'Syndication' && t.amount > 0), 'active deal pays weekly');
const again = processWealthWeek(st, ctx({ week: 11 }), FINANCIAL_ADVISORS);
ok(again.cashDelta === 0 && again.txs.length === 0, 'same week idempotent');
const demandBefore = st.syndicationSources[0].demandPct;
processWealthWeek(st, ctx({ week: 12 }), FINANCIAL_ADVISORS);
ok(st.syndicationSources[0].demandPct < demandBefore, 'demand decays');
const sell = sellLibraryRights(st, 'syn_a');
ok(sell.success && sell.cashDelta > 0 && st.syndicationSources[0].status === 'SOLD', 'sell rights outright');
const afterSell = processWealthWeek(st, ctx({ week: 13 }), FINANCIAL_ADVISORS);
ok(!afterSell.txs.some((t) => t.category === 'Syndication'), 'sold rights pay nothing ever');

// Security coverage/threat
const st2 = baseState();
ok(securityCoverage(st2).protection === 0, 'no hires no protection');
st2.securityPackages = [{ id: 's1', name: 'Cyber', category: 'Cyber Security', weeklyCost: 600, protectionRatingBonus: 40, description: '', isHired: true }];
const cov = securityCoverage(st2);
ok(cov.coverage.cyber > 40 && cov.coverage.home === 0, 'coverage is per-area with gaps');
ok(cov.weeklyCost === 600, 'weekly cost real');
ok(threatLevel({ fans: 0, netWorth: 0, scandal: 'NONE' }) === 0, 'unknown ignored');
ok(threatLevel({ fans: 50_000_000, netWorth: 500_000_000, scandal: 'CRITICAL' }) > 80, 'famous+rich+scandal = high threat');
const st3 = baseState();
const breach = processWealthWeek(st3, ctx({ fans: 50_000_000, netWorth: 500_000_000, scandal: 'CRITICAL', rng: (() => { let i=0; return () => i++===0?0:0.99; })() }), FINANCIAL_ADVISORS);
ok(st3.securityLogs[0]?.status === 'BREACHED' && breach.txs.some((t) => t.category === 'Security' && t.amount < 0), 'unprotected star gets breached, real loss');
const st4 = baseState();
st4.securityThreat = { level: 90, protection: 0, coverage: {}, updatedAbsWeek: 0, incidents: 0, breaches: 0, insured: true, insuranceWeekly: 1000 };
const insured = processWealthWeek(st4, ctx({ fans: 50_000_000, netWorth: 500_000_000, scandal: 'CRITICAL', rng: (() => { let i=0; return () => i++===0?0:0.99; })() }), FINANCIAL_ADVISORS);
const uninsuredLoss = Math.abs(breach.txs.find((t) => t.category === 'Security')!.amount);
const insuredLoss = Math.abs(insured.txs.filter((t) => t.category === 'Security').reduce((s, t) => s + t.amount, 0));
ok(insuredLoss < uninsuredLoss, 'insurance cuts breach loss');

// Advisor
ok(FINANCIAL_ADVISORS.every((a) => a.skill && a.integrity && a.specialty), 'advisors have skill/integrity/specialty');
const st5 = baseState(); st5.hiredAdvisorId = 'adv_tier3';
const advTick = processWealthWeek(st5, ctx(), FINANCIAL_ADVISORS);
ok(advTick.txs.some((t) => t.category === 'Advisor' && t.amount === -10000), 'retainer charged');
ok(st5.advisorReports.length === 1 && st5.advisorReports[0].recommendations.length > 0, 'report from real state');
const st6 = baseState(); st6.hiredAdvisorId = 'adv_tier4';
const paused = processWealthWeek(st6, ctx({ cash: 100 }), FINANCIAL_ADVISORS);
ok(st6.advisorPaused === true && !paused.txs.some((t) => t.amount === -25000), 'unaffordable advisor pauses, no charge');
const st7 = baseState(); st7.hiredAdvisorId = 'adv_tier1'; // integrity 62
const invBefore = st7.bankAccount.investmentBalance;
processWealthWeek(st7, ctx({ rng: () => 0 }), FINANCIAL_ADVISORS);
ok(st7.bankAccount.investmentBalance < invBefore, 'low-integrity advisor fraud risk is real');

// Financial reputation
const good = computeFinancialReputation(baseState(), ctx());
const badState = baseState();
badState.bankAccount.creditScore = 340; badState.bankAccount.missedPaymentsCount = 8;
badState.bankAccount.loanDefaultsCount = 2; badState.bankAccount.bankruptcy = { filedWeek: 1, dischargedDebt: 1, untilWeek: 53 };
badState.bankAccount.activeLoans = [{ id: 'l', type: 'Personal Loan', principal: 5_000_000, balanceRemaining: 5_000_000, weeklyPayment: 50000, interestRatePct: 20, weeksRemaining: 100, status: 'ACTIVE' }];
const bad = computeFinancialReputation(badState, ctx({ cash: 1000, weeklyIncome: 5000 }));
ok(good.score > bad.score + 30, 'reputation separates clean vs defaulted');
ok(good.loanRateAdjustmentPct < bad.loanRateAdjustmentPct, 'good rep cheaper loans');
ok(good.factors.length >= 5, 'factors itemised');

// Estate
const est = estateAssessment(baseState(), 50_000_000);
ok(est.allocated === 100 && est.estateTaxEstimate > 0, 'tax estimate above exemption');
ok(estateAssessment(baseState(), 5_000_000).estateTaxEstimate === 0, 'under exemption no estate tax');
const noWill = baseState(); noWill.estatePlan.status = 'NOT_STARTED'; noWill.estatePlan.willCreated = false;
ok(estateAssessment(noWill, 50_000_000).disputeRiskPct > est.disputeRiskPct, 'registered will cuts dispute risk');
ok(estateAssessment(noWill, 50_000_000).estateTaxEstimate > est.estateTaxEstimate, 'planning shelters estate tax');
const st8 = baseState();
const contrib = contributeEstate(st8, 'trust', 200_000, 1_000_000);
ok(contrib.success && contrib.cashDelta === -200_000 && st8.estatePlan.trustFundBalance === 200_000, 'trust contribution moves real cash');
ok(!contributeEstate(st8, 'foundation', 999_999_999, 1000).success, 'cannot contribute cash you do not have');
st8.estatePlan.trustWeeklyContribution = 10_000;
const estTick = processWealthWeek(st8, ctx(), FINANCIAL_ADVISORS);
ok(estTick.txs.some((t) => t.category === 'Estate' && t.amount === -10_000), 'weekly trust contribution charged');
ok(st8.estatePlan.legacyScore > 0, 'legacy score computed');

// Quiet unknown: nothing happens
const st9 = baseState(); st9.bankAccount.savingsBalance = 0; st9.bankAccount.investmentBalance = 0;
const quiet = processWealthWeek(st9, ctx({ fans: 0, netWorth: 1000, cash: 1000, weeklyIncome: 0, releasedMovies: [] }), FINANCIAL_ADVISORS);
ok(quiet.cashDelta === 0 && quiet.logs.length === 0, 'quiet week stays quiet');

console.log(`wealth-protection: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
