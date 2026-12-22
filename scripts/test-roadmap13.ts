import { ensureRoadmap13, incomeMix, boardConfidence, boardVoteForAcquisition, legacyBreakdown,
  setPayoutRate, awardGrant, holdGala, setHubStaffTier, appointHubManager, closeHub,
  hubStaffFactor, empireNetWorth, processRoadmap13Week } from '../src/services/roadmap13Engine';
let pass = 0, fail = 0; const ok = (c: boolean, n: string) => { c ? pass++ : (fail++, console.log('FAIL', n)); };
const ctx = (over: any = {}) => ({ absWeek: 13, week: 13, year: 2026, money: 5000000, fameXp: 2000, fans: 500000,
  awardsWon: 2, moviesCompleted: 6, lifetimeGross: 300000000, scandal: 'NONE', publicReputation: 60, ...over });
const base = (): any => ({
  businesses: [{ name: 'A', status: 'Active', totalValuation: 2000000, debt: 200000 }],
  realEstate: [{ currentValuation: 1000000, mortgageBalance: 300000 }],
  globalHubs: [{ id: 'h1', cityName: 'London', country: 'UK', establishmentCost: 1000000, weeklyOperatingExpense: 25000,
    weeklyRegionalRevenue: 30000, localStaffCount: 12, establishedWeek: 1, establishedYear: 2026, regionDemandPct: 100, revenueHistory: [] }],
  foundation: { isEstablished: true, name: 'F', endowmentPool: 1000000, totalDonated: 0, goodwillScore: 60, taxDeductionsClaimed: 0, causes: [] },
  corporateBoard: { chairmanName: 'X', boardMembers: Array.from({ length: 7 }, (_, i) => ({ loyalty: 50 + i * 5 })), quarterlyApprovalRate: 0, recentResolutions: [] },
  boardSeats: [], holdingCompany: { isFormed: true, totalValuation: 0 },
  legacy: { hallOfFameScore: 0, hallOfFameRank: '', peakNetWorth: 0, lifetimeBoxOffice: 300000000, awardsWonCount: 2,
    totalMoviesActed: 6, philanthropyDonatedTotal: 0, walkOfFameStar: false, autobiographyPublished: false, milestones: [] },
  reports: { reportsHistory: Array.from({ length: 13 }, (_, i) => ({ id: `r${i}`, week: 13 - i, year: 2026,
    totalRevenue: 100000, totalExpenses: 60000, netProfit: 40000,
    segments: { business: 30000, realEstate: 5000, hubs: 4000, academy: 1000, dividends: 0 } })) },
});

// net worth excludes foundation, subtracts debt
ok(empireNetWorth(base(), 5000000) === 5000000 + 1800000 + 700000 + 600000, 'net worth real, foundation excluded');
// income mix
const mix = incomeMix(base(), 13);
ok(mix.pct.business === 75 && mix.pct.hubs === 10, 'income mix from segments');
ok(incomeMix({ reports: { reportsHistory: [] } } as any).total === 0, 'no books no mix');
// board confidence: profitable > loss-making > scandal
const good = boardConfidence(base(), 'NONE');
const badS = base(); badS.reports.reportsHistory.forEach((r: any) => { r.netProfit = -80000; });
ok(good > 60 && boardConfidence(badS, 'NONE') < 40, 'confidence follows trailing P&L');
ok(boardConfidence(base(), 'CRITICAL') < good, 'scandal drags confidence');
// deterministic vote: cheap target passes, overpriced cash-draining fails
const v1 = boardVoteForAcquisition(base(), { companyName: 'T', askingPrice: 900000, valuation: 1000000, debtLevel: 10 }, { money: 5000000, scandal: 'NONE' });
const v2 = boardVoteForAcquisition(base(), { companyName: 'T', askingPrice: 900000, valuation: 1000000, debtLevel: 10 }, { money: 5000000, scandal: 'NONE' });
ok(v1.passed && v1.votesFor === v2.votesFor, 'vote deterministic and passes at discount');
const v3 = boardVoteForAcquisition(badS, { companyName: 'T', askingPrice: 4900000, valuation: 1000000, debtLevel: 90 }, { money: 5000000, scandal: 'CRITICAL' });
ok(!v3.passed, 'overpriced deal in bad times fails vote');
// legacy itemised
const leg = legacyBreakdown(base(), ctx());
ok(leg.score === leg.parts.reduce((a, p) => a + p.points, 0) && leg.parts.some(p => p.label === 'Awards won' && p.points === 1000), 'legacy breakdown sums');
ok(legacyBreakdown({ businesses: [], realEstate: [], globalHubs: [], foundation: { totalDonated: 0 }, legacy: {} } as any,
  ctx({ fameXp: 0, fans: 0, awardsWon: 0, moviesCompleted: 0, lifetimeGross: 0, money: 0 })).score === 0, 'unknown legacy zero');
// foundation grant increments totalDonated once
let s = base();
ok(awardGrant(s, { name: 'C', category: 'Arts', goodwillBoost: 10 }, 100000).ok
  && s.foundation.totalDonated === 100000 && s.foundation.endowmentPool === 1100000, 'grant totalDonated real');
ok(setPayoutRate(s, 7).ok === false && setPayoutRate(s, 8).ok, 'payout rate whitelist');
// gala: unknown loses, famous profits, cooldown
let s2 = base(); const g1 = holdGala(s2, ctx({ fameXp: 0, fans: 0, money: 1000000 }));
ok(g1.ok && g1.net < 0, 'unknown gala loses money');
ok(holdGala(s2, ctx({ absWeek: 20 })).ok === false, 'gala cooldown');
let s3 = base(); const g2 = holdGala(s3, ctx({ fameXp: 8000, fans: 5000000, money: 5000000 }));
ok(g2.ok && g2.net > 0 && s3.foundation.totalDonated === g2.proceeds, 'famous gala profits into endowment');
// global team
let s4 = base(); const f1 = hubStaffFactor(s4.globalHubs[0]);
const up = setHubStaffTier(s4, 'h1', 3);
ok(up.ok && up.cost > 0 && s4.globalHubs[0].localStaffCount === 60 && s4.globalHubs[0].weeklyOperatingExpense === 70000, 'flagship staff/expense');
ok(hubStaffFactor(s4.globalHubs[0]) > f1, 'staff raises revenue capacity');
ok(appointHubManager(s4, 'h1').ok && s4.globalHubs[0].weeklyOperatingExpense === 74000, 'manager salary in expense');
const down = setHubStaffTier(s4, 'h1', 1);
ok(down.ok && s4.globalHubs[0].weeklyOperatingExpense === 29000, 'cut back keeps manager salary');
const closed = closeHub(s4, 'h1');
ok(closed.ok && closed.salvage === 250000 && s4.globalHubs.length === 0, 'close office salvage/severance');
// weekly tick: quarterly filing + dividend, idempotent
let s5 = base();
const t1 = processRoadmap13Week(s5, ctx());
ok(ensureRoadmap13(s5).filings.length === 1 && ensureRoadmap13(s5).filings[0].net === 520000, 'quarterly filing from books');
ok(t1.cashDelta === Math.floor(520000 * 0.2), 'dividend 20% of quarterly profit');
ok(processRoadmap13Week(s5, ctx()).cashDelta === 0 && ensureRoadmap13(s5).filings.length === 1, 'tick idempotent');
ok(s5.foundation.grantsDisbursedTotal > 0 && s5.foundation.totalDonated > 0, 'weekly grants disburse');
ok(ensureRoadmap13(s5).careerHistory.length === 1, 'career snapshot recorded');
// hoarding scrutiny
let s6 = base(); setPayoutRate(s6, 0);
let scrutiny = false;
for (let w = 1; w <= 12; w++) { const t = processRoadmap13Week(s6, ctx({ absWeek: w, week: w })); if (t.logMessages.some(m => m.includes('SCRUTINY'))) scrutiny = true; }
ok(scrutiny, 'zero payout draws scrutiny');
// board revolt on terrible books
let s7 = base(); s7.reports.reportsHistory.forEach((r: any) => { r.netProfit = -90000; r.totalExpenses = 190000; });
const t7 = processRoadmap13Week(s7, ctx({ scandal: 'CRITICAL' }));
ok(t7.logMessages.some(m => m.includes('REVOLT')) && t7.repDelta < 0, 'board revolt when confidence collapses');
// quiet unknown: no filing, no board, no fake legacy
let s8: any = { businesses: [], realEstate: [], globalHubs: [], boardSeats: [], holdingCompany: { isFormed: false },
  foundation: { isEstablished: false, endowmentPool: 0, totalDonated: 0, goodwillScore: 0, causes: [] },
  corporateBoard: { boardMembers: [], recentResolutions: [] }, legacy: { milestones: [] }, reports: { reportsHistory: [] } };
const t8 = processRoadmap13Week(s8, ctx({ fameXp: 0, fans: 0, money: 1000, awardsWon: 0, moviesCompleted: 0, lifetimeGross: 0 }));
ok(t8.cashDelta === 0 && ensureRoadmap13(s8).filings.length === 0 && ensureRoadmap13(s8).boardMeetingsHeld === 0, 'quiet week quiet');

console.log(`roadmap13: ${pass} passed, ${fail} failed`); if (fail) process.exit(1);
