/**
 * Roadmap 3 #10 — Jobs & Employment engine (pure, testable).
 * Apply -> interview -> offer -> shifts/boss/performance -> promotion/raise,
 * warnings -> fired, quit with/without notice -> reference feeds future CV.
 * Honest pay: salary only for shifts actually worked with energy available.
 * All employers/brands fictional twisted names. Character names untouched.
 */
import type { ActiveJob, JobHistoryEntry, JobItem } from '../types/network';

export type ShiftPattern = 'LIGHT' | 'STANDARD' | 'OVERTIME';
export const SHIFT_MULT: Record<ShiftPattern, { pay: number; energy: number; label: string }> = {
  LIGHT: { pay: 0.6, energy: 0.6, label: 'Light shifts' },
  STANDARD: { pay: 1, energy: 1, label: 'Standard shifts' },
  OVERTIME: { pay: 1.45, energy: 1.5, label: 'Overtime shifts' },
};
export const MAX_ACTIVE_JOBS = 2;
export const APPLY_ENERGY = 5;
export const PROMOTION_LADDER = ['Entry', 'Trusted', 'Senior', 'Lead', 'Supervisor'];
export const PROMOTION_PAY_MULT = [1, 1.15, 1.32, 1.52, 1.75];

const J = (j: Partial<JobItem> & Pick<JobItem, 'id' | 'title' | 'company' | 'weeklySalary' | 'energyCost'>): JobItem => ({
  category: 'Part-Time', maxWeeks: 16, currentWeek: 0, isEntertainment: false,
  networkingBonus: 0, description: '', shiftsPerWeek: 4, bossName: 'Manager',
  bossStyle: 'Fair', minTalent: 0, talentKey: 'acting', minFameXp: 0,
  tipsPct: 0, promotionTitle: 'Senior ' + j.title, ...j,
} as JobItem);

export const JOBS_CATALOG: JobItem[] = [
  J({ id: 'job_barista', title: 'Barista', company: 'Moonbucks Melrose', weeklySalary: 720, energyCost: 15, maxWeeks: 16, shiftsPerWeek: 4, bossName: 'Rosa Delgado', bossStyle: 'Warm', tipsPct: 18, description: 'Pour espresso for screenwriters and actors in West Hollywood. Tips on busy weeks.' }),
  J({ id: 'job_waiter', title: 'Waiter', company: 'Spaghetto Beverly Hills', weeklySalary: 780, energyCost: 18, maxWeeks: 16, shiftsPerWeek: 4, bossName: 'Marco Venn', bossStyle: 'Strict', tipsPct: 30, description: 'Serve studio executives. Big tips, demanding boss.' }),
  J({ id: 'job_delivery', title: 'Delivery Rider', company: 'Dashly Eats LA', weeklySalary: 680, energyCost: 20, maxWeeks: 12, shiftsPerWeek: 5, bossName: 'App Dispatcher', bossStyle: 'Strict', tipsPct: 12, description: 'Scooter deliveries across the city. Flexible, tiring.' }),
  J({ id: 'job_dogwalker', title: 'Luxury Dog Walker', company: 'Pawsh Beverly Hills', category: 'Luxury', weeklySalary: 900, energyCost: 12, maxWeeks: 16, shiftsPerWeek: 3, bossName: 'Tiffany Cole', bossStyle: 'Warm', tipsPct: 10, description: 'Walk producers\u2019 dogs. Easy energy, good gossip.' }),
  J({ id: 'job_valet', title: 'Luxury Valet Attendant', company: 'Spaghetto Beverly Hills', category: 'Luxury', weeklySalary: 950, energyCost: 20, maxWeeks: 16, shiftsPerWeek: 4, bossName: 'Derek Shaw', bossStyle: 'Strict', networkingBonus: 2, tipsPct: 22, description: 'Park supercars for top studio executives.' }),
  J({ id: 'job_tourguide', title: 'Studio Tour Guide', company: 'Apex Pictures Tours', category: 'Entertainment', weeklySalary: 900, energyCost: 18, maxWeeks: 20, shiftsPerWeek: 4, bossName: 'Priya Nair', bossStyle: 'Fair', isEntertainment: true, networkingBonus: 6, minTalent: 25, talentKey: 'comedy', tipsPct: 8, description: 'Guide tourists around a working lot. Needs charm.' }),
  J({ id: 'job_studio_page', title: 'Studio Page', company: 'Apex Pictures', category: 'Entertainment', weeklySalary: 1050, energyCost: 25, maxWeeks: 20, shiftsPerWeek: 5, bossName: 'Helen Brooks', bossStyle: 'Fair', isEntertainment: true, networkingBonus: 8, minTalent: 30, description: 'Guide tours and deliver mail to soundstages. Classic Hollywood ladder.' }),
  J({ id: 'job_script_reader', title: 'Coverage Script Reader', company: 'Crown Talent Agency', category: 'Entertainment', weeklySalary: 1300, energyCost: 20, maxWeeks: 20, shiftsPerWeek: 4, bossName: 'Victor Hale', bossStyle: 'Strict', isEntertainment: true, networkingBonus: 12, minTalent: 40, talentKey: 'drama', description: 'Evaluate screenplays and write coverage for agents.' }),
  J({ id: 'job_voice_actor', title: 'Voice Actor (Booth Regular)', company: 'EchoWorks Animation', category: 'Entertainment', weeklySalary: 1500, energyCost: 15, maxWeeks: 20, shiftsPerWeek: 3, bossName: 'June Park', bossStyle: 'Warm', isEntertainment: true, networkingBonus: 10, minTalent: 45, talentKey: 'voice', description: 'Weekly animation booth sessions. Residuals when episodes air.' }),
  J({ id: 'job_casting_assistant', title: 'Assistant Casting Associate', company: 'Burbank Casting Co.', category: 'Entertainment', weeklySalary: 1700, energyCost: 30, maxWeeks: 20, shiftsPerWeek: 5, bossName: 'Sandra Miles', bossStyle: 'Strict', isEntertainment: true, networkingBonus: 18, minTalent: 45, minFameXp: 50, description: 'Organize audition tapes and coordinate director call-backs.' }),
  J({ id: 'job_social_assistant', title: 'Social Media Assistant', company: 'Neon Reel Marketing', category: 'Corporate', weeklySalary: 1400, energyCost: 18, maxWeeks: 20, shiftsPerWeek: 4, bossName: 'Kai Bennett', bossStyle: 'Fair', networkingBonus: 8, minFameXp: 100, description: 'Run brand accounts. Your own following is the CV.' }),
  J({ id: 'job_personal_trainer', title: 'VIP Personal Trainer', company: 'Private Client Network', category: 'Luxury', weeklySalary: 2300, energyCost: 25, maxWeeks: 20, shiftsPerWeek: 4, bossName: 'Andre Boateng', bossStyle: 'Fair', networkingBonus: 5, minTalent: 40, talentKey: 'action', tipsPct: 10, description: 'Train high-net-worth clients and producers in private gyms.' }),
];

export interface CvProfile {
  talentAvg: number; relevantTalent: number; fameXp: number; movies: number;
  reputation: number; // 0-100
  referenceScore: number; // -20..+20 from job history
}
export function referenceScore(history: JobHistoryEntry[] = []): number {
  let s = 0;
  for (const h of history.slice(0, 6)) {
    if (h.outcome === 'PROMOTED_OUT' || h.outcome === 'CONTRACT_COMPLETE') s += 6;
    else if (h.outcome === 'QUIT_NOTICE') s += 3;
    else if (h.outcome === 'QUIT_WALKOUT') s -= 8;
    else if (h.outcome === 'FIRED') s -= 14;
  }
  return Math.max(-20, Math.min(20, s));
}
export function cvStrength(cv: CvProfile): number {
  return Math.round(Math.max(0, Math.min(100,
    10 + cv.talentAvg * 0.45 + Math.min(25, cv.movies * 2.5) + Math.min(20, cv.fameXp / 25)
    + Math.max(-5, (cv.reputation - 50) * 0.2) + cv.referenceScore)));
}
export function meetsRequirements(job: JobItem, cv: CvProfile): { ok: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (cv.relevantTalent < (job.minTalent || 0)) reasons.push(`Needs ${job.talentKey} talent ${job.minTalent}+ (you: ${Math.round(cv.relevantTalent)})`);
  if (cv.fameXp < (job.minFameXp || 0)) reasons.push(`Needs ${job.minFameXp} Fame XP (you: ${cv.fameXp})`);
  return { ok: reasons.length === 0, reasons };
}
/** Interview success % — shown honestly before applying. */
export function interviewChance(job: JobItem, cv: CvProfile, approach: 'HONEST' | 'CONFIDENT' | 'CREATIVE' = 'HONEST'): number {
  const req = meetsRequirements(job, cv);
  let c = 35 + cvStrength(cv) * 0.5 + (cv.relevantTalent - (job.minTalent || 0)) * 0.4;
  c -= Math.max(0, (job.weeklySalary - 700) / 120); // better-paid = pickier
  if (!req.ok) c -= 35;
  if (approach === 'CONFIDENT') c += cv.reputation >= 60 ? 8 : -4;
  if (approach === 'CREATIVE') c += job.isEntertainment ? 8 : -3;
  if (job.bossStyle === 'Strict') c -= 5;
  if (job.bossStyle === 'Warm') c += 5;
  return Math.round(Math.max(5, Math.min(95, c)));
}
/** Deterministic roll so the same application can't be save-scummed by reopening. */
export function seededRoll(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 1000) / 10; // 0..99.9
}
export function runInterview(job: JobItem, cv: CvProfile, approach: 'HONEST' | 'CONFIDENT' | 'CREATIVE', absWeek: number, attempts: number) {
  const chance = interviewChance(job, cv, approach);
  const roll = seededRoll(`${job.id}|${absWeek}|${attempts}|${approach}`);
  const hired = roll < chance;
  const req = meetsRequirements(job, cv);
  const reason = hired
    ? `${job.bossName} liked your ${approach.toLowerCase()} approach and your CV.`
    : !req.ok ? `Not yet: ${req.reasons.join('; ')}.`
    : cv.referenceScore < -5 ? `${job.bossName} checked your references — they hurt you.`
    : `${job.bossName} hired someone with more experience. Try again in a few weeks.`;
  return { hired, chance, roll, reason };
}

export function startJob(job: JobItem, absWeek: number, negotiatedPct = 0): ActiveJob {
  return {
    ...job, weeklySalary: Math.round(job.weeklySalary * (1 + negotiatedPct / 100)),
    weeksRemaining: job.maxWeeks, totalEarned: 0, bossName: job.bossName,
    bossRelationship: 50, performance: 60, warnings: 0, weeksWorked: 0,
    level: 0, shiftPattern: 'STANDARD', startedAbsWeek: absWeek,
    lastRaiseAbsWeek: absWeek, lastReviewAbsWeek: absWeek, missedShifts: 0,
  };
}
export function effectiveWeeklyPay(job: ActiveJob): number {
  const m = SHIFT_MULT[(job.shiftPattern as ShiftPattern) || 'STANDARD'];
  return Math.round(job.weeklySalary * PROMOTION_PAY_MULT[job.level || 0] * m.pay);
}
export function effectiveEnergyCost(job: ActiveJob): number {
  const m = SHIFT_MULT[(job.shiftPattern as ShiftPattern) || 'STANDARD'];
  return Math.round(job.energyCost * m.energy);
}
/** Small honest networking: entertainment jobs only, capped (fame stays hard). */
export function networkingFame(job: ActiveJob): number {
  if (!job.isEntertainment) return 0;
  return Math.min(2, Math.max(1, Math.round((job.networkingBonus || 0) / 8)));
}

export interface JobPayBreakdown {
  basePay: number; tips: number; pay: number;
  shiftsWorked: number; shiftsPerWeek: number; shiftPattern: ShiftPattern;
  weeklySalary: number; level: number; workedFrac: number;
  tipReason: string; line: string;
}
export interface JobWeekResult {
  job: ActiveJob | null; // null = ended/fired
  pay: number; tips: number; energyUsed: number; fameXp: number;
  breakdown: JobPayBreakdown;
  logs: string[]; history?: JobHistoryEntry; event?: 'FIRED' | 'PROMOTED' | 'CONTRACT_COMPLETE' | 'WARNING' | 'RENEWED';
}
/**
 * One week of work. energyAvailable is what remains this week; if it can't
 * cover the shifts, pay is cut proportionally and a warning may land.
 * 3 warnings = fired. Review every 8 weeks: performance>=75 promotes
 * (pay ladder + contract extends), <35 warns.
 */
export function processJobWeek(jobIn: ActiveJob, absWeek: number, energyAvailable: number): JobWeekResult {
  const job: ActiveJob = { ...jobIn, level: jobIn.level || 0, performance: jobIn.performance ?? 60, bossRelationship: jobIn.bossRelationship ?? 50, warnings: jobIn.warnings || 0, weeksWorked: jobIn.weeksWorked || 0, missedShifts: jobIn.missedShifts || 0 };
  const logs: string[] = [];
  const need = effectiveEnergyCost(job);
  const workedFrac = need <= 0 ? 1 : Math.max(0, Math.min(1, energyAvailable / need));
  const energyUsed = Math.round(need * workedFrac);
  const basePay = Math.round(effectiveWeeklyPay(job) * workedFrac);
  const tipRoll = seededRoll(`${job.id}|tips|${absWeek}`);
  const tips = workedFrac >= 1 && (job.tipsPct || 0) > 0
    ? Math.round(basePay * (job.tipsPct! / 100) * (0.4 + tipRoll / 100)) : 0;
  const pay = basePay + tips;
  // Visible pay breakdown (2026-12-25): every dollar has a source. Tips are
  // customer money on worked shifts, scaled by how busy/good the week was —
  // never unexplained income.
  const shiftPattern = (job.shiftPattern as ShiftPattern) || 'STANDARD';
  const shiftsPerWeek = job.shiftsPerWeek || 4;
  const shiftsWorked = Math.round(shiftsPerWeek * workedFrac * 10) / 10;
  const tipReason = tips <= 0
    ? (workedFrac < 1 ? 'no tips — shifts were missed, so customers never got served' : 'no tips this week')
    : tipRoll >= 70
      ? `busy ${job.company} counter and happy customers (performance ${job.performance}/100)`
      : tipRoll >= 35
        ? `steady customer flow across your shifts (performance ${job.performance}/100)`
        : `quiet shifts, smaller customer tips (performance ${job.performance}/100)`;
  const breakdown: JobPayBreakdown = {
    basePay, tips, pay, shiftsWorked, shiftsPerWeek, shiftPattern,
    weeklySalary: job.weeklySalary, level: job.level || 0, workedFrac, tipReason,
    line: `${job.title} at ${job.company}: $${pay.toLocaleString()} = base $${basePay.toLocaleString()} (${SHIFT_MULT[shiftPattern].label.toLowerCase()}, ${shiftsWorked}/${shiftsPerWeek} shifts${(job.level || 0) > 0 ? `, ${PROMOTION_LADDER[job.level || 0]} level` : ''}) + $${tips.toLocaleString()} customer tips (${tipReason})`,
  };
  job.totalEarned = (job.totalEarned || 0) + pay;
  job.weeksWorked += 1;
  job.weeksRemaining -= 1;

  let event: JobWeekResult['event'];
  if (workedFrac < 0.6) {
    job.missedShifts += 1; job.performance = Math.max(0, job.performance - 12);
    job.bossRelationship = Math.max(0, job.bossRelationship - 10);
    job.warnings += 1; event = 'WARNING';
    logs.push(`💼 ${breakdown.line}, -${energyUsed} energy.`);
    logs.push(`⚠️ Missed shifts at ${job.company} (${Math.round(workedFrac * 100)}% worked) — warning ${job.warnings}/3 from ${job.bossName}.`);
  } else {
    const drift = workedFrac >= 1 ? 3 : 0;
    const bossDrift = job.bossStyle === 'Warm' ? 2 : job.bossStyle === 'Strict' ? -1 : 1;
    job.performance = Math.max(0, Math.min(100, job.performance + drift));
    job.bossRelationship = Math.max(0, Math.min(100, job.bossRelationship + bossDrift));
    logs.push(`💼 ${breakdown.line}, -${energyUsed} energy.`);
  }

  const history = (outcome: JobHistoryEntry['outcome']): JobHistoryEntry => ({
    jobId: job.id, title: job.title, company: job.company, outcome,
    weeksWorked: job.weeksWorked, totalEarned: job.totalEarned, level: job.level || 0, endedAbsWeek: absWeek,
  });

  if (job.warnings >= 3) {
    logs.push(`🚪 FIRED from ${job.company} after 3 warnings. ${job.bossName} will not be a good reference.`);
    return { job: null, pay, tips, energyUsed, fameXp: 0, breakdown, logs, history: history('FIRED'), event: 'FIRED' };
  }
  // 8-week review
  if (absWeek - (job.lastReviewAbsWeek ?? job.startedAbsWeek ?? absWeek) >= 8) {
    job.lastReviewAbsWeek = absWeek;
    if (job.performance >= 75 && (job.level || 0) < PROMOTION_LADDER.length - 1) {
      job.level = (job.level || 0) + 1;
      job.weeksRemaining += 8;
      event = 'PROMOTED';
      logs.push(`📈 PROMOTED at ${job.company} to ${PROMOTION_LADDER[job.level]} ${job.title} — pay now $${effectiveWeeklyPay(job).toLocaleString()}/wk, contract +8 weeks.`);
    } else if (job.performance < 35) {
      job.warnings += 1; event = 'WARNING';
      logs.push(`⚠️ Poor review at ${job.company} (performance ${job.performance}) — warning ${job.warnings}/3.`);
      if (job.warnings >= 3) {
        logs.push(`🚪 FIRED from ${job.company} after a poor review.`);
        return { job: null, pay, tips, energyUsed, fameXp: 0, breakdown, logs, history: history('FIRED'), event: 'FIRED' };
      }
    } else {
      logs.push(`📋 Review at ${job.company}: performance ${job.performance}/100, boss ${job.bossRelationship}/100. Solid.`);
    }
  }
  if (job.weeksRemaining <= 0) {
    if (job.performance >= 65 && job.bossRelationship >= 45) {
      job.weeksRemaining = job.maxWeeks; event = event || 'RENEWED';
      logs.push(`🔁 ${job.bossName} renewed your ${job.title} contract for ${job.maxWeeks} more weeks.`);
    } else {
      logs.push(`💼 Contract ended at ${job.company}. Total earned $${job.totalEarned.toLocaleString()}.`);
      return { job: null, pay, tips, energyUsed, fameXp: networkingFame(job), breakdown, logs, history: history('CONTRACT_COMPLETE'), event: 'CONTRACT_COMPLETE' };
    }
  }
  return { job, pay, tips, energyUsed, fameXp: workedFrac >= 0.6 ? networkingFame(job) : 0, breakdown, logs, event };
}

export function askRaise(job: ActiveJob, absWeek: number): { job: ActiveJob; ok: boolean; message: string } {
  const since = absWeek - (job.lastRaiseAbsWeek ?? job.startedAbsWeek ?? absWeek);
  if (since < 8) return { job, ok: false, message: `Too soon — ${job.bossName} reviews pay every 8 weeks (${8 - since} to go).` };
  const chance = 20 + (job.performance ?? 60) * 0.5 + ((job.bossRelationship ?? 50) - 50) * 0.4 - (job.warnings || 0) * 15;
  const roll = seededRoll(`${job.id}|raise|${absWeek}`);
  const next = { ...job, lastRaiseAbsWeek: absWeek };
  if (roll < chance) {
    next.weeklySalary = Math.round(job.weeklySalary * 1.1);
    next.bossRelationship = Math.min(100, (job.bossRelationship ?? 50) + 3);
    return { job: next, ok: true, message: `💰 Raise approved! Base pay now $${next.weeklySalary.toLocaleString()}/wk (before level/shifts).` };
  }
  next.bossRelationship = Math.max(0, (job.bossRelationship ?? 50) - 5);
  return { job: next, ok: false, message: `${job.bossName} said no — budget is tight. Performance and boss relationship drive the next review.` };
}

export function quitJob(job: ActiveJob, absWeek: number, withNotice: boolean): { history: JobHistoryEntry; message: string } {
  const promoted = (job.level || 0) >= 2;
  return {
    history: {
      jobId: job.id, title: job.title, company: job.company,
      outcome: withNotice ? (promoted ? 'PROMOTED_OUT' : 'QUIT_NOTICE') : 'QUIT_WALKOUT',
      weeksWorked: job.weeksWorked || 0, totalEarned: job.totalEarned || 0,
      level: job.level || 0, endedAbsWeek: absWeek,
    },
    message: withNotice
      ? `Resigned from ${job.company} with notice. ${job.bossName} will give a good reference.`
      : `Walked out of ${job.company} mid-shift. That reference will hurt.`,
  };
}

/** Migrate a legacy active job (pre-#10) with honest defaults. */
export function migrateActiveJob(job: ActiveJob, absWeek: number): ActiveJob {
  const cat = JOBS_CATALOG.find((c) => c.id === job.id);
  return {
    ...job,
    company: cat?.company || job.company, bossName: job.bossName || cat?.bossName || 'Manager',
    bossStyle: job.bossStyle || cat?.bossStyle || 'Fair',
    tipsPct: job.tipsPct ?? cat?.tipsPct ?? 0, shiftsPerWeek: job.shiftsPerWeek || cat?.shiftsPerWeek || 4,
    bossRelationship: job.bossRelationship ?? 50, performance: job.performance ?? 60,
    warnings: job.warnings || 0, weeksWorked: job.weeksWorked || Math.max(0, (job.maxWeeks || 16) - (job.weeksRemaining || 0)),
    level: job.level || 0, shiftPattern: job.shiftPattern || 'STANDARD',
    startedAbsWeek: job.startedAbsWeek ?? absWeek, lastRaiseAbsWeek: job.lastRaiseAbsWeek ?? absWeek,
    lastReviewAbsWeek: job.lastReviewAbsWeek ?? absWeek, missedShifts: job.missedShifts || 0,
  };
}
