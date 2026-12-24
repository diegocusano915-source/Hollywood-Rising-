import * as H from '../src/services/holdingEngine';
let pass = 0, fail = 0;
const ok = (c: boolean, name: string) => { c ? pass++ : fail++; console.log(`${c ? '✓' : '✗ FAIL'} ${name}`); };

const biz = (id: string, industry: string, profit: number, cash: number): any => ({
  id, name: id, industry, status: 'Active', totalValuation: 50_000_000, netProfit: profit,
  cashPool: cash, weeklyRevenue: 2_000_000, weeklyExpenses: 1_000_000,
});
const state = (): any => ({
  holdingCompany: {
    isFormed: true, name: 'Rising Holdings', headquarters: 'Beverly Hills', industryFocus: 'Media',
    ceoName: 'Peter Star', executives: [], equitySharePercent: 100, dividendPayoutRate: 70,
    totalValuation: 180_000_000, playerRole: 'CHAIRMAN_CEO', taxStrategy: 'DOMESTIC', holdingLog: [],
  },
  businesses: [biz('StreamCo', 'Streaming Media', 1_000_000, 20_000_000), biz('FilmCo', 'Film Studio', 500_000, 10_000_000)],
  realEstate: [{ id: 'r1', name: 'Tower', type: 'Office Tower', currentValuation: 30_000_000, weeklyRentalIncome: 300_000, weeklyMaintenanceCost: 100_000 }],
});

// Divisions classify media/studio/property
ok(H.divisionOf('Streaming Media') === 'Media' && H.divisionOf('Film Studio') === 'Studio' && H.divisionOf('Hotel Group') === 'Property', 'division classification');
const divs = H.divisionSummaries(state());
ok(divs.find((d) => d.division === 'Media')!.units === 1 && divs.find((d) => d.division === 'Property')!.units === 1, 'division summaries incl commercial property');
ok(divs.find((d) => d.division === 'Property')!.weeklyProfit === 200_000, 'property division profit = rent - maintenance');

// Candidates deterministic, duties present, all Peter roles exist
const roles = H.HOLDING_ROLES.map((r) => r.role);
for (const r of ['CEO', 'CFO', 'COO', 'Board Director', 'Subsidiary Manager', 'HR Director', 'Legal Counsel', 'Tax & Offshore Advisor', 'Auditor', 'PR Director'])
  ok(roles.includes(r as any), `role exists: ${r}`);
ok(H.HOLDING_ROLES.every((r) => r.duty.length > 30), 'every staff role has a real duty');
const c1 = H.holdingCandidates('CEO'); const c2 = H.holdingCandidates('CEO');
ok(c1.length === 3 && c1[0].name === c2[0].name && c1[0].salary === c2[0].salary, 'candidates deterministic, no reopen reroll');
ok(c1.every((c) => c.avatarUrl === ''), 'no hotlinked avatars');

// Hire / seat limits / fire severance
let s = state();
const ceo = H.holdingCandidates('CEO')[0];
const hire = H.hireHoldingStaff(s, ceo, 10_000_000, 100);
ok(hire.success && hire.cashDelta === -ceo.searchFee && s.holdingCompany.executives.length === 1, 'hire CEO pays search fee');
ok(!H.hireHoldingStaff(s, H.holdingCandidates('CEO')[1], 10_000_000, 100).success, 'CEO seat full blocked');
ok(!H.hireHoldingStaff(state(), ceo, 10, 100).success, 'hire blocked without cash');
const mgr = H.holdingCandidates('Subsidiary Manager', 'Media')[0];
ok(H.hireHoldingStaff(s, mgr, 10_000_000, 100).success, 'hire Media subsidiary manager');
ok(!H.canHire(s, 'Subsidiary Manager', 'Media').ok && H.canHire(s, 'Subsidiary Manager', 'Studio').ok, 'one manager per division');
for (let i = 0; i < 3; i++) H.hireHoldingStaff(s, H.holdingCandidates('Board Director')[i], 10_000_000, 100);
ok(s.holdingCompany.executives.filter((e: any) => e.role === 'Board Director').length === 3, 'three board directors');
const fire = H.fireHoldingStaff(s, mgr.id);
ok(fire.success && fire.cashDelta === -Math.round(mgr.salary / 52) * 4, 'fire pays 4-week severance');

// Tax strategies + staff effects
let sDom = state(); let sOff = state(); sOff.holdingCompany.taxStrategy = 'AGGRESSIVE_OFFSHORE';
ok(H.holdingTaxRate(sDom) === 21 && H.holdingTaxRate(sOff) === 5, 'domestic 21% vs aggressive offshore 5%');
ok(H.holdingAuditRisk(sOff) > H.holdingAuditRisk(sDom) + 10, 'offshore carries real audit risk');
H.hireHoldingStaff(sOff, H.holdingCandidates('Auditor')[0], 10_000_000, 100);
H.hireHoldingStaff(sOff, H.holdingCandidates('Legal Counsel')[0], 10_000_000, 100);
H.hireHoldingStaff(sOff, H.holdingCandidates('Tax & Offshore Advisor')[0], 10_000_000, 100);
ok(H.holdingAuditRisk(sOff) < 16, 'auditor + legal + advisor cut audit risk');
H.hireHoldingStaff(sDom, H.holdingCandidates('CFO')[0], 10_000_000, 100);
ok(H.holdingTaxRate(sDom) < 21, 'CFO cuts tax rate');

// Weekly: distribution is a real transfer, payroll + tax charged
let s2 = state();
H.hireHoldingStaff(s2, H.holdingCandidates('CEO')[0], 10_000_000, 100);
const cashBefore = s2.businesses.reduce((a: number, b: any) => a + b.cashPool, 0);
const week = H.processHoldingWeek(s2, 101, 'Peter Star');
const cashAfter = s2.businesses.reduce((a: number, b: any) => a + b.cashPool, 0);
ok((s2.holdingCompany.lastWeeklyDistribution || 0) > 0, 'distribution paid to player');
ok(cashBefore - cashAfter === s2.holdingCompany.lastWeeklyDistribution, 'distribution deducted from subsidiary cash (no printing)');
ok(s2.holdingCompany.lastWeeklyProfit === 1_700_000, 'weekly profit = media + studio + property');
ok(s2.holdingCompany.lastWeeklyTax === Math.floor(1_700_000 * 0.21), 'corporate tax charged on profit');
ok((s2.holdingCompany.lastWeeklyPayroll || 0) > 0, 'executive payroll charged');
ok(week.cashDelta === (s2.holdingCompany.lastWeeklyDistribution || 0) - (s2.holdingCompany.lastWeeklyTax || 0) - (s2.holdingCompany.lastWeeklyPayroll || 0), 'cash delta reconciles');
ok((s2.holdingCompany.boardConfidence || 0) > 0, 'board confidence computed');

// No profit = no tax; unformed = no-op
let s3 = state(); s3.businesses.forEach((b: any) => { b.netProfit = -100_000; b.cashPool = 0; }); s3.realEstate = [];
H.processHoldingWeek(s3, 102, 'Peter Star');
ok(s3.holdingCompany.lastWeeklyTax === 0 && s3.holdingCompany.lastWeeklyDistribution === 0, 'loss week: no tax, no distribution');
let s4 = state(); s4.holdingCompany.isFormed = false;
ok(H.processHoldingWeek(s4, 102, 'Peter Star').cashDelta === 0, 'unformed holding is a no-op');

// Retire / acting CEO / return
let s5 = state();
ok(!H.retirePlayer(s5, 4).success, 'cannot retire without a CEO');
const ceo5 = H.holdingCandidates('CEO')[0];
H.hireHoldingStaff(s5, ceo5, 10_000_000, 100);
ok(H.retirePlayer(s5, 2).success && s5.holdingCompany.playerRole === 'RETIRED_INVESTOR' && s5.holdingCompany.actingCeoId === ceo5.id, 'retire hands chair to Acting CEO');
ok(!H.fireHoldingStaff(s5, ceo5.id).success, 'cannot fire Acting CEO while retired');
const distRetired = H.processHoldingWeek(s5, 103, 'Peter Star');
ok(s5.holdingCompany.retireWeeksRemaining === 1 && distRetired.cashDelta !== 0, 'profits still flow while retired, clock ticks');
H.processHoldingWeek(s5, 104, 'Peter Star');
ok(s5.holdingCompany.playerRole === 'CHAIRMAN_CEO' && s5.holdingCompany.ceoName === 'Peter Star', 'auto-return when retirement ends');
H.retirePlayer(s5, 12);
ok(H.returnToChair(s5, 'Peter Star').success && s5.holdingCompany.playerRole === 'CHAIRMAN_CEO', 'return early any time');

// Audit eventually lands under aggressive offshore with no cover
let audited = false;
for (let w = 200; w < 400 && !audited; w++) {
  const sx = state(); sx.holdingCompany.taxStrategy = 'AGGRESSIVE_OFFSHORE';
  const r = H.processHoldingWeek(sx, w, 'Peter Star');
  if (r.logMessages.some((m) => /AUDIT/.test(m))) audited = true;
}
ok(audited, 'aggressive offshore eventually audited with fine');

ok(H.formatHoldingMoney(420_000_000) === '$420.00M' && H.formatHoldingMoney(1_500_000_000_000) === '$1.50T', 'huge money formatting');

console.log(`\n${pass}/${pass + fail} passed`);
if (fail) process.exit(1);
