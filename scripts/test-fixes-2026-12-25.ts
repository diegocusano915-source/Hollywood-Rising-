// 2026-12-25 phone-test fixes: achievement honesty, job pay breakdown +
// weekly ledger reconciliation, Living World hub placement.
import { readFileSync } from 'fs';
import { JOBS_CATALOG, processJobWeek, startJob } from '../src/services/jobsEngine';
import { buildWeeklyLedger } from '../src/services/weeklyLedger';

let pass = 0, fail = 0;
const ok = (c: boolean, n: string) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };

// --- 1. Job pay breakdown: base + tips = pay, tips have a reason ---
const barista = JOBS_CATALOG.find((j) => j.id === 'job_barista')!;
let job = startJob(barista, 100);
job.shiftPattern = 'OVERTIME';
const w = processJobWeek(job, 101, 100);
ok(w.breakdown.basePay === 1044, `overtime base 720x1.45=1044 (${w.breakdown.basePay})`);
ok(w.breakdown.basePay + w.breakdown.tips === w.pay, 'base + tips = pay exactly');
ok(w.tips > 0 && w.breakdown.tipReason.length > 10, `tips have a stated reason: ${w.breakdown.tipReason}`);
ok(w.breakdown.line.includes('customer tips') && w.breakdown.line.includes('overtime'), 'pay line shows breakdown');
ok(w.logs.some((l) => l.includes('customer tips')), 'week log shows breakdown line');
const missed = processJobWeek(startJob(barista, 100), 101, 0);
ok(missed.pay === 0 && missed.breakdown.tips === 0 && missed.breakdown.tipReason.includes('missed'), 'missed shifts: no pay, no tips, reason shown');

// --- 2. Weekly ledger reconciles exactly (Peter's Week 6 numbers) ---
// Pay $1,297, tax withheld $65 hidden before -> net $1,232, expenses $0 shown.
const wk6 = buildWeeklyLedger([
  { label: 'Salary & job pay', amount: 1297 },
  { label: 'Tax withheld', amount: -65 },
], 1232);
ok(wk6.net === 1232 && wk6.expenses === 65 && wk6.income === 1297, 'week6: 1297 - 65 tax = 1232, expenses visible');
// Achievement week: +$1,250 reward, other settlements -442 -> net +808.
const wk4 = buildWeeklyLedger([
  { label: 'Achievement rewards', amount: 1250 },
], 808);
ok(wk4.net === 808 && wk4.ledger.reduce((s, l) => s + l.amount, 0) === 808, 'week4 ledger sums to net');
ok(wk4.ledger.some((l) => l.label.includes('Other weekly settlements')), 'residual is labelled, not mystery');
const exact = buildWeeklyLedger([{ label: 'A', amount: 100 }, { label: 'B', amount: -30 }], 70);
ok(exact.ledger.length === 2 && exact.net === 70, 'no residual line when already exact');

// --- 3. Achievement honesty in source: no fame-only spotlight unlock ---
const empire = readFileSync(new URL('../src/services/empireService.ts', import.meta.url), 'utf8');
ok(!empire.includes("ach_c_1': if (rolesCount >= 1 || fameXP >= 1)"), 'spotlight no longer unlocks on fame XP >= 1');
ok(empire.includes('auditionsCompleted') && empire.includes('bookedRoles'), 'spotlight needs real audition/booking');
ok(!empire.includes('totalAwards >= 1 || fameXP >= 800'), 'first nomination no longer unlocks on fame');
const ctx = readFileSync(new URL('../src/context/GameContext.tsx', import.meta.url), 'utf8');
ok(!ctx.includes('ACHIEVEMENT REWARDS: +$'), 'duplicate achievement rewards line removed');
ok(ctx.includes('buildWeeklyLedger') && ctx.includes('actualNetWeeklyChange'), 'recap net = actual cash movement');
ok(ctx.includes('jobPayLinesThisWeek'), 'job breakdown reaches recap');

// --- 4. Living World hub placement ---
const world = readFileSync(new URL('../src/components/screens/WorldScreen.tsx', import.meta.url), 'utf8');
ok(world.includes('showLivingWorld') && world.includes('Decision waiting'), 'hub card + decision badge on World');
const hubIdx = world.indexOf('THE LIVING WORLD hub card');
const seasonIdx = world.indexOf('<SeasonPanel />');
ok(seasonIdx > -1 && seasonIdx < hubIdx, 'panels only inside Living World screen, not inline on World');
for (const panel of ['SeasonPanel', 'EventChainsPanel', 'IndustryCyclesPanel', 'PlacesPanel', 'TownMemoryPanel']) {
  ok(world.includes(`<${panel} />`), `${panel} still reachable (nothing deleted)`);
}

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
