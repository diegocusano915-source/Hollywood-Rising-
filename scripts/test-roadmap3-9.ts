// Roadmap 3 #9: Filming destinations / Tax incentives planner honesty.
import {
  planRebate, auditRisk, jurisdictionForLocation, REBATE_JURISDICTIONS,
} from '../src/services/rebateEngine';
import {
  LOCATION_CATALOG, shootWeeksForBudget, locationShootCost, locationBudgetCheck,
  computeProjectRatings, defaultStudioState,
} from '../src/services/personalStudioEngine';
import { INITIAL_FILMING_LOCATIONS } from '../src/database/worldDatabase';

const store: Record<string, string> = {};
(globalThis as any).localStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v; },
  clear: () => { for (const k of Object.keys(store)) delete store[k]; },
};
let pass = 0, fail = 0;
const ok = (c: boolean, n: string) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };

// Catalogue: 25 hubs, rating/rate real, incentive split honest
ok(LOCATION_CATALOG.length === 25, '25 studio hubs');
ok(LOCATION_CATALOG.every((l) => l.rating >= 15 && l.rating <= 100 && l.weeklyRate > 0), 'rating/rate on every hub');
const withRebate = LOCATION_CATALOG.filter((l) => jurisdictionForLocation(l.name));
ok(withRebate.length >= 15 && withRebate.length < 25, `some hubs pay, some do not (${withRebate.length}/25)`);
ok(jurisdictionForLocation('Dubai, UAE')?.id === 'uae', 'Dubai -> UAE');
ok(jurisdictionForLocation('Abu Dhabi')?.id === 'uae', 'Abu Dhabi matches its own model jurisdiction');

// World catalogue headline % == engine rate (no drifted fake numbers)
ok(INITIAL_FILMING_LOCATIONS.every((l) => l.taxIncentivePct === (jurisdictionForLocation(l.city)?.ratePct ?? 0)),
  'initial catalogue % matches rebate engine');

// Planner maths
const ga = planRebate('Atlanta, USA', 100_000_000, 100, 65, 0);
ok(ga.ok && ga.eligibleSpend === 80_000_000 && ga.estimatedAmount === 24_000_000, 'GA plan 30% of eligible');
ok(!ga.capApplied && ga.payoutDelayWeeks === 26, 'GA uncapped, 26wk payout');
ok(ga.netAfterCompliance === ga.estimatedAmount - ga.complianceCost && ga.complianceCost > 0, 'net = rebate - compliance');
ok(ga.expectedPayout < ga.estimatedAmount && ga.expectedPayout > 0, 'audit expectation below headline');
ok(!!ga.bridge && ga.bridge.cashNow === ga.bridge.advance - ga.bridge.fee && ga.bridge.estInterest > 0, 'bridge quote with interest');

const ca = planRebate('Los Angeles, USA', 1_000_000_000, 100, 80, 0);
ok(ca.capApplied && ca.estimatedAmount === 25_000_000 && ca.uncappedAmount > ca.estimatedAmount, 'CA cap applied in planner');

const ukBad = planRebate('London, UK', 100_000_000, 100, 80, 5);
ok(!ukBad.ok && ukBad.estimatedAmount === 0 && ukBad.reasons.some((r) => r.includes('Cultural')), 'UK cultural fail planned honestly');
const small = planRebate('Atlanta, USA', 400_000, 100, 65, 0);
ok(!small.ok && small.reasons.some((r) => r.includes('minimum')), 'min spend fail planned');
const none = planRebate('Tokyo, Japan', 100_000_000, 100, 90, 31);
ok(none.jurisdiction === null && none.estimatedAmount === 0 && none.bridge === null, 'no-incentive hub plans zero');

// Audit odds improve with compliance margin
const j = jurisdictionForLocation('London, UK')!;
ok(auditRisk(j, 95, 31).cleanPct > auditRisk(j, 55, 16).cleanPct, 'more compliance = cleaner audit');
const a = auditRisk(j, 65, 16);
ok(Math.abs(a.cleanPct + a.reducedPct + a.deniedPct - 100) < 0.2, 'audit odds sum to 100');

// Location rate is mechanical: shoot cost + underfunding penalty
ok(shootWeeksForBudget(10_000_000) === 4 && shootWeeksForBudget(100_000_000) === 8 && shootWeeksForBudget(900_000_000) === 16, 'shoot weeks scale with budget');
ok(locationShootCost([{ name: 'Los Angeles, USA', allocationPct: 100 }], 8) === 19_200_000, 'LA 8wk shoot cost');
ok(locationShootCost([{ name: 'Lagos, Nigeria', allocationPct: 50 }, { name: 'Atlanta, USA', allocationPct: 50 }], 8) === Math.round((650_000 + 1_500_000) / 2 * 8), 'weighted multi-hub cost');

const proj: any = {
  totalBudget: 100_000_000,
  allocations: { principalCast: 25, distributionMarketing: 25, postProduction: 25, locationSet: 25 },
  locations: [{ name: 'Los Angeles, USA', allocationPct: 100 }],
  cast: [], scriptQuality: 70,
};
const check = locationBudgetCheck(proj);
ok(check.cost === 19_200_000 && check.locationBudget === 25_000_000 && check.overrun === 0 && check.penalty === 0, 'funded shoot no penalty');
proj.allocations.locationSet = 5;
const tight = locationBudgetCheck(proj);
ok(tight.overrun > 0 && tight.penalty > 0 && tight.penalty <= 15, 'underfunded shoot penalised');
const st = defaultStudioState();
const funded = computeProjectRatings({ ...proj, allocations: { ...proj.allocations, locationSet: 25 } }, st).locationSet;
const starved = computeProjectRatings(proj, st).locationSet;
ok(starved < funded, 'Location score drops when hubs underfunded');

// Every jurisdiction carries the planner fields
ok(REBATE_JURISDICTIONS.every((x) => x.minLocalSpend > 0 && x.payoutDelayWeeks >= 12 && x.auditStrictness > 0), 'jurisdiction planner fields complete');

console.log(`roadmap3-9: ${pass}/${pass + fail}`);
if (fail) process.exit(1);
