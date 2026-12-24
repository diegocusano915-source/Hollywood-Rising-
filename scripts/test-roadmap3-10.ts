// Roadmap 3 #10: Jobs & Employment — interview, shifts, boss, promotion, fired.
import {
  JOBS_CATALOG, askRaise, cvStrength, effectiveEnergyCost, effectiveWeeklyPay,
  interviewChance, meetsRequirements, migrateActiveJob, networkingFame,
  processJobWeek, quitJob, referenceScore, runInterview, startJob,
} from '../src/services/jobsEngine';

let pass = 0, fail = 0;
const ok = (c: boolean, n: string) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };

const fresh = { talentAvg: 20, relevantTalent: 20, fameXp: 0, movies: 0, reputation: 50, referenceScore: 0 };
const star = { talentAvg: 80, relevantTalent: 85, fameXp: 800, movies: 12, reputation: 80, referenceScore: 10 };
const barista = JOBS_CATALOG.find(j => j.id === 'job_barista')!;
const casting = JOBS_CATALOG.find(j => j.id === 'job_casting_assistant')!;
const voice = JOBS_CATALOG.find(j => j.id === 'job_voice_actor')!;

ok(JOBS_CATALOG.length >= 12, '12+ jobs');
ok(!JSON.stringify(JOBS_CATALOG).match(/Starbucks|Paramount|Spago|CAA/), 'no real brands');
ok(JOBS_CATALOG.every(j => j.bossName && j.shiftsPerWeek! > 0), 'every job boss+shifts');
ok(cvStrength(star) > cvStrength(fresh), 'CV grows with career');
ok(interviewChance(barista, fresh) > 50, `fresh can get barista (${interviewChance(barista, fresh)}%)`);
ok(interviewChance(casting, fresh) < interviewChance(casting, star), 'casting pickier, star favored');
ok(!meetsRequirements(voice, fresh).ok && meetsRequirements(voice, star).ok, 'voice talent gate');
ok(interviewChance(barista, { ...fresh, referenceScore: -20 }) < interviewChance(barista, fresh), 'bad references hurt');
const r1 = runInterview(barista, star, 'HONEST', 100, 1);
const r2 = runInterview(barista, star, 'HONEST', 100, 1);
ok(r1.hired === r2.hired && r1.roll === r2.roll, 'interview deterministic (no reopen scum)');

// Honest pay / energy / shifts
let job = startJob(barista, 100);
ok(effectiveWeeklyPay(job) === 720 && effectiveEnergyCost(job) === 15, 'standard pay/energy');
job.shiftPattern = 'OVERTIME';
ok(effectiveWeeklyPay(job) === Math.round(720 * 1.45) && effectiveEnergyCost(job) === 23, 'overtime pay+energy');
job.shiftPattern = 'LIGHT';
ok(effectiveWeeklyPay(job) === 432, 'light shifts less pay');
job.shiftPattern = 'STANDARD';
let w = processJobWeek(job, 101, 100);
ok(w.pay >= 720 && w.tips > 0 && w.energyUsed === 15 && w.job!.weeksRemaining === 15, 'full week pay+tips');
w = processJobWeek(job, 101, 0);
ok(w.pay === 0 && w.energyUsed === 0 && w.event === 'WARNING' && w.job!.warnings === 1, 'no energy = no pay + warning');

// 3 warnings fired + reference damage
let j2 = startJob(barista, 100);
let last: any;
for (let i = 1; i <= 3; i++) { last = processJobWeek(j2, 100 + i, 0); if (last.job) j2 = last.job; }
ok(last.job === null && last.event === 'FIRED' && last.history.outcome === 'FIRED', '3 warnings fired');
ok(referenceScore([last.history]) === -14, 'fired reference -14');

// Promotion at 8wk review
let j3 = startJob(voice, 100); j3.performance = 90;
const pw = processJobWeek(j3, 108, 100);
ok(pw.event === 'PROMOTED' && pw.job!.level === 1 && effectiveWeeklyPay(pw.job!) > 1500, 'promotion raises pay');
ok(networkingFame(pw.job!) >= 1 && networkingFame(pw.job!) <= 2, 'entertainment networking capped');
ok(networkingFame(startJob(barista, 100)) === 0, 'barista no fake fame');

// Contract renewal vs complete
let j4 = startJob(barista, 100); j4.weeksRemaining = 1; j4.performance = 80; j4.bossRelationship = 70;
ok(processJobWeek(j4, 101, 100).event === 'RENEWED', 'good worker renewed');
let j5 = startJob(barista, 100); j5.weeksRemaining = 1; j5.performance = 40; j5.bossRelationship = 20;
const done = processJobWeek(j5, 101, 100);
ok(done.job === null && done.history!.outcome === 'CONTRACT_COMPLETE', 'weak worker contract ends');

// Raise gate
const early = askRaise(startJob(barista, 100), 103);
ok(!early.ok && early.message.includes('Too soon'), 'raise too soon blocked');
let raised = false;
for (let wk = 108; wk < 140 && !raised; wk += 8) {
  const j = startJob(barista, 100); j.performance = 95; j.bossRelationship = 95;
  const rr = askRaise(j, wk); if (rr.ok && rr.job.weeklySalary > 720) raised = true;
}
ok(raised, 'raise possible with performance+boss');

// Quit outcomes / references
ok(quitJob(startJob(barista, 100), 110, true).history.outcome === 'QUIT_NOTICE', 'quit with notice');
ok(quitJob(startJob(barista, 100), 110, false).history.outcome === 'QUIT_WALKOUT', 'walkout');
ok(referenceScore([quitJob(startJob(barista, 100), 110, true).history]) > 0, 'notice = good reference');

// Legacy migration
const legacy: any = { id: 'job_barista', title: 'Starbucks Barista', company: 'Starbucks Melrose', category: 'Part-Time', weeklySalary: 450, energyCost: 15, maxWeeks: 12, currentWeek: 0, isEntertainment: false, networkingBonus: 0, description: '', weeksRemaining: 8, totalEarned: 1800 };
const mig = migrateActiveJob(legacy, 200);
ok(mig.company === 'Moonbucks Melrose' && mig.bossName === 'Rosa Delgado' && mig.weeksWorked === 4 && mig.performance === 60, 'legacy job migrated');

console.log(`roadmap3-10: ${pass}/${pass + fail}`);
if (fail) process.exit(1);
