/**
 * Representation realistic tests.
 * Run: npx tsx scripts/test-representation-realistic.ts
 */
import {
  normalizeAgentCommission, normalizeManagerCommission, commissionSplit,
  specialtyFit, agentPitchPlan, weeklyTeamReview, affordability,
  publicistEffect, lawyerEffect, backendAudit, managerBrandBoost,
  proratedBreachPenalty, seededRng,
} from '../src/services/representationRealisticService';
import { AGENT_POOL, MANAGER_POOL } from '../src/database/representationDatabase';

let passed = 0; let failed = 0;
const check = (name: string, cond: boolean, detail = '') => {
  if (cond) { passed++; console.log(`  ✓ ${name}`); }
  else { failed++; console.log(`  ✗ ${name} ${detail}`); }
};

// Commission caps / ranges
check('agent capped at 10 (legacy 22 -> 10)', normalizeAgentCommission(22) === 10);
check('agent boutique 8 stays 8', normalizeAgentCommission(8) === 8);
check('manager floor 10', normalizeManagerCommission(5, 1) === 10);
check('manager cap 15', normalizeManagerCommission(12, 4) === 15);
check('all pool agents <=10%', AGENT_POOL.every((a) => a.commissionPercent <= 10));
check('all pool managers 10-15%, no salary', MANAGER_POOL.every((m) => m.commissionPercent >= 10 && m.commissionPercent <= 15 && (m.yearlySalary || 0) === 0));
check('no fake fan/residual bonuses in pool', AGENT_POOL.every((a) => !a.fanBonusPercent && !a.residualBonusPercent));

// Stack: 10 + 15 + 5 = 30% before tax, bank lines sum to total
{
  const split = commissionSplit(1000000, {
    agent: { name: 'A', commissionPercent: 22 },
    manager: { name: 'M', commissionPercent: 12 },
    lawyer: { name: 'L' },
  });
  check('full stack = 30%', split.totalPercent === 30 && split.totalCommission === 300000 && split.net === 700000, JSON.stringify(split));
  check('stack warning fires', !!split.stackWarning);
  check('lines itemised for bank', split.lines.length === 3 && split.lines.reduce((s, l) => s + l.amount, 0) === split.totalCommission);
  const lean = commissionSplit(1000000, { agent: { name: 'A', commissionPercent: 10 } });
  check('agent-only = 10%, no warning', lean.totalPercent === 10 && !lean.stackWarning);
  const noMgr = commissionSplit(100000, { manager: { name: 'M', commissionPercent: 15 }, managerApplies: false });
  check('manager does not commission unrelated income', noMgr.totalCommission === 0);
}

// Specialty fit + pitch cadence/volume
{
  const tv = { id: '1', title: 'Series', roleType: 'Lead', salary: 500000, category: 'TV Series' };
  const film = { id: '2', title: 'Film', roleType: 'Lead', salary: 500000, category: 'Film', budget: 50000000 };
  check('TV agent fits TV > film', specialtyFit('TV Agent', tv) > specialtyFit('TV Agent', film));
  check('franchise desk ignores background', specialtyFit('Franchise Agent', { ...film, roleType: 'Background' }) < 0.3);
  const listings = [tv, film,
    { id: '3', title: 'Indie', roleType: 'Principal', salary: 200000, category: 'Film' },
    { id: '4', title: 'Tentpole', roleType: 'Lead', salary: 5000000, category: 'Film', budget: 150000000 }];
  const boutique = agentPitchPlan({ tier: 1, specialty: 'Film Agent', leadFlowWeeks: 8, dealCap: 15000000, lastPitchWeek: 1 }, listings, 5);
  check('boutique cadence respected (not due wk5)', !boutique.due);
  const elite = agentPitchPlan({ tier: 4, specialty: 'Franchise Agent', leadFlowWeeks: 2, dealCap: 250000000, lastPitchWeek: 1 }, listings, 5);
  check('elite due + volume 3', elite.due && elite.picks.length === 3, JSON.stringify(elite.picks.map((p) => p.id)));
  check('elite picks tentpole first', elite.picks[0].id === '4');
  const applied = agentPitchPlan({ tier: 4, specialty: 'Franchise Agent', leadFlowWeeks: 2, dealCap: 250000000, lastPitchWeek: 1 }, listings, 5, new Set(['4']));
  check('already-applied excluded', !applied.picks.some((p) => p.id === '4'));
}

// Team review: drop / poach / conflict / affordability
{
  const base = {
    fameXp: 5000, recentFilms: [{ title: 'Flop', gross: 10000000, budget: 80000000 }, { title: 'Flop2', gross: 5000000, budget: 60000000 }],
    weeksSinceBooking: 40, agentTier: 4, agentName: 'Elite', agentSpecialty: 'Franchise Agent',
    managerName: 'Mgr', managerSpecialty: 'Corporate sponsorships',
    scandalSeverity: 'NONE' as const, hasPublicist: true, hasLawyer: true,
    money: 100000, weeklyRetainers: 20000, weeklyIncome: 0,
  };
  let dropped = 0; let conflict = 0; let afford = 0;
  for (let i = 0; i < 40; i++) {
    const ev = weeklyTeamReview(base, seededRng(`drop${i}`));
    if (ev.some((e) => e.kind === 'DROPPED' || e.kind === 'DROP_RISK')) dropped++;
    if (ev.some((e) => e.kind === 'CONFLICT')) conflict++;
    if (ev.some((e) => e.kind === 'AFFORDABILITY')) afford++;
  }
  check('flops+no booking = drop risk/drop', dropped === 40, `${dropped}`);
  check('franchise agent vs brand manager conflict', conflict === 40);
  check('unaffordable retainers warned', afford === 40);
  const hit = weeklyTeamReview({ ...base, managerSpecialty: 'Career strategy', recentFilms: [{ title: 'Hit', gross: 400000000, budget: 80000000 }], weeksSinceBooking: 2, agentTier: 2, money: 5000000, weeklyRetainers: 5000, weeklyIncome: 50000 }, seededRng('poach1'));
  check('hit + mid agent can trigger poach/advice', hit.some((e) => e.kind === 'POACH' || e.kind === 'ADVICE'));
  check('affordability runway math', affordability(100000, 20000, 0).runwayWeeks === 5);
  check('income covering retainers = no warning', affordability(0, 5000, 9000).warning === null);
}

// Publicist / lawyer effects ordering
check('publicist bleed ordering', publicistEffect('A-List PR Firm').scandalBleedFactor < publicistEffect('Boutique Agency').scandalBleedFactor
  && publicistEffect('Boutique Agency').scandalBleedFactor < publicistEffect('None').scandalBleedFactor);
check('lawyer 5% when hired, 0 when none', lawyerEffect('Solo Attorney').commissionPercent === 5 && lawyerEffect('None').commissionPercent === 0);
check('lawyer prenup/lawsuit ordering', lawyerEffect('Beverly Hills Elite Legal').prenupProtection > lawyerEffect('Solo Attorney').prenupProtection
  && lawyerEffect('Beverly Hills Elite Legal').lawsuitWinChance > lawyerEffect('None').lawsuitWinChance);
{
  const elite = backendAudit(100000, 'Beverly Hills Elite Legal');
  const none = backendAudit(100000, 'None');
  check('backend audit recovers with elite lawyer', elite.recovered === 90000 && elite.lost === 10000);
  check('no lawyer = shortfall lost', none.recovered === 0 && none.lost === 100000);
}

// Manager brand boost + breach prorate
check('brand manager beats no manager', managerBrandBoost({ rating: 90, specialty: 'Corporate sponsorships' }).valueMult > managerBrandBoost(null).valueMult);
check('breach prorates', proratedBreachPenalty(520000, 26, 52) === 260000 && proratedBreachPenalty(520000, 0, 52) === 0);

console.log(`\nRepresentation realistic: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
