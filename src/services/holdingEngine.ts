/**
 * Roadmap 3 #15 — Holding Company engine.
 * Subsidiaries (media / studio / property divisions) roll up under one parent.
 * Staff are hired/fired by the player, each with a real duty that moves money,
 * tax, audit risk or board confidence. Most subsidiary profit is distributed
 * straight to the player's account; corporate + offshore tax is charged for
 * real, with audit risk. The player can retire, hand the chair to an acting
 * CEO, sit as investor/board, and return.
 */
import type { EmpireFullState, Executive, ExecutiveRole, HoldingDivision, HoldingTaxStrategy } from '../types/empire';

export interface HoldingRoleDef {
  role: ExecutiveRole;
  duty: string;
  baseSalary: number; // annual, mid candidate
  maxSeats: number;
  division?: HoldingDivision;
}
export const HOLDING_ROLES: HoldingRoleDef[] = [
  { role: 'CEO', duty: 'Runs the whole group day to day. Required before you can retire — becomes Acting CEO while you sit as investor.', baseSalary: 1_800_000, maxSeats: 1 },
  { role: 'CFO', duty: 'Cuts the group tax rate and keeps subsidiary cash moving to you instead of sitting idle.', baseSalary: 1_200_000, maxSeats: 1 },
  { role: 'COO', duty: 'Raises how much subsidiary profit is distributed to your account each week.', baseSalary: 1_100_000, maxSeats: 1 },
  { role: 'Board Director', duty: 'Votes on strategy, watches the acting CEO, and holds board confidence up while you are retired.', baseSalary: 450_000, maxSeats: 3 },
  { role: 'Subsidiary Manager', duty: 'Runs one division (Media / Studio / Property) and squeezes more distributable profit out of it.', baseSalary: 650_000, maxSeats: 3 },
  { role: 'HR Director', duty: 'Keeps executive morale and performance from sliding; cheaper, calmer firings.', baseSalary: 520_000, maxSeats: 1 },
  { role: 'Legal Counsel', duty: 'Lowers audit fines and keeps offshore structures defensible.', baseSalary: 780_000, maxSeats: 1 },
  { role: 'Tax & Offshore Advisor', duty: 'Designs the offshore structure: lower tax, but only safe with legal/audit cover.', baseSalary: 720_000, maxSeats: 1 },
  { role: 'Auditor', duty: 'Clean books: cuts audit chance and fine size, lifts board confidence.', baseSalary: 560_000, maxSeats: 1 },
  { role: 'PR Director', duty: 'Turns profitable weeks into public reputation; cushions audit headlines.', baseSalary: 540_000, maxSeats: 1 },
  { role: 'Marketing Director', duty: 'Grows subsidiary demand, lifting distributable profit.', baseSalary: 600_000, maxSeats: 1 },
  { role: 'Operations Director', duty: 'Cuts waste across subsidiaries, lifting distributable profit.', baseSalary: 620_000, maxSeats: 1 },
];
export const roleDef = (role: ExecutiveRole) => HOLDING_ROLES.find((r) => r.role === role);

const CANDIDATE_NAMES: Record<string, string[]> = {
  CEO: ['Adrian Vale', 'Mara Quinn', 'Victor Hale'],
  CFO: ['Priya Nair', 'Tomas Beck', 'Grace Okafor'],
  COO: ['Daniel Reyes', 'Ingrid Solberg', 'Marcus Cole'],
  'Board Director': ['Eleanor Marsh', 'Samuel Adeyemi', 'Clara Whitfield'],
  'Subsidiary Manager': ['Jonas Lindqvist', 'Fatima Al-Sayed', 'Peter Novak'],
  'HR Director': ['Lucia Fernandez', 'David Kim', 'Hannah Brooks'],
  'Legal Counsel': ['Rachel Stein', 'Omar Haddad', 'Julia Brandt'],
  'Tax & Offshore Advisor': ['Nikolai Petrov', 'Sofia Marino', 'Ben Carter'],
  Auditor: ['Kenji Watanabe', 'Anna Kowalski', 'Michael Doyle'],
  'PR Director': ['Isabelle Laurent', 'Ryan Murphy', 'Zainab Ali'],
  'Marketing Director': ['Oliver Grant', 'Mei-Ling Chen', 'Sara Johansson'],
  'Operations Director': ['George Papas', 'Nina Ivanova', 'Chris Donovan'],
};
const BACKGROUNDS = ['Ex-studio group operator', 'Listed-company finance veteran', 'Private-equity portfolio lead', 'Media conglomerate insider', 'Property group turnaround specialist'];

export interface HoldingCandidate extends Executive { searchFee: number; stars: number }
const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return Math.abs(h); };

/** Deterministic 3 candidates per role — reopening the screen never rerolls. */
export function holdingCandidates(role: ExecutiveRole, division: HoldingDivision = 'Group'): HoldingCandidate[] {
  const def = roleDef(role)!;
  return (CANDIDATE_NAMES[role] || ['Alex Morgan', 'Jamie Lee', 'Robin Hart']).map((name, i) => {
    const h = hash(`${role}:${division}:${name}`);
    const quality = 62 + (h % 34) + i * 3; // ~62-101 capped below
    const q = Math.min(98, quality);
    const salary = Math.round(def.baseSalary * (0.75 + (q - 60) / 55));
    return {
      id: `hold_${role.replace(/[^A-Za-z]/g, '')}_${division}_${i}`,
      name, role, division: role === 'Subsidiary Manager' ? division : 'Group',
      duty: def.duty, salary, bonus: Math.round(salary * 0.15),
      efficiency: q, morale: 78 + (h % 18), leadership: Math.min(98, q - 4 + (h % 9)),
      experience: Math.min(98, q - 2 + (h % 7)), negotiation: Math.min(98, q - 6 + (h % 12)),
      creativity: Math.min(98, q - 10 + (h % 16)), loyalty: 72 + (h % 24),
      performance: q, avatarUrl: '', background: BACKGROUNDS[h % BACKGROUNDS.length],
      yearsEmployed: 0, weeksEmployed: 0, searchFee: Math.round(salary * 0.2),
      stars: q >= 90 ? 3 : q >= 78 ? 2 : 1,
    };
  }).sort((a, b) => b.performance - a.performance);
}

export function seatsUsed(state: EmpireFullState, role: ExecutiveRole, division?: HoldingDivision): number {
  return state.holdingCompany.executives.filter((e) => e.role === role && (role !== 'Subsidiary Manager' || !division || e.division === division)).length;
}
export function canHire(state: EmpireFullState, role: ExecutiveRole, division: HoldingDivision = 'Group'): { ok: boolean; reason?: string } {
  const def = roleDef(role); if (!def) return { ok: false, reason: 'Unknown role' };
  if (role === 'Subsidiary Manager') {
    if (division === 'Group') return { ok: false, reason: 'Pick a division for the manager' };
    if (seatsUsed(state, role, division) >= 1) return { ok: false, reason: `${division} already has a manager — fire them first` };
  } else if (seatsUsed(state, role) >= def.maxSeats) {
    return { ok: false, reason: `${role} seat${def.maxSeats > 1 ? 's are' : ' is'} full — fire someone first` };
  }
  return { ok: true };
}
export function hireHoldingStaff(state: EmpireFullState, candidate: HoldingCandidate, money: number, absWeek: number): { success: boolean; message: string; cashDelta: number } {
  const gate = canHire(state, candidate.role, candidate.division || 'Group');
  if (!gate.ok) return { success: false, message: gate.reason!, cashDelta: 0 };
  if (money < candidate.searchFee) return { success: false, message: `Search firm fee is $${candidate.searchFee.toLocaleString()} — not enough cash.`, cashDelta: 0 };
  const { searchFee, stars, ...exec } = candidate;
  state.holdingCompany.executives.push({ ...exec, hiredAbsWeek: absWeek });
  logHolding(state, `🤝 Hired ${candidate.name} as ${candidate.role}${candidate.division && candidate.division !== 'Group' ? ` (${candidate.division})` : ''} — $${candidate.salary.toLocaleString()}/yr.`);
  return { success: true, message: `${candidate.name} hired as ${candidate.role}.`, cashDelta: -candidate.searchFee };
}
export function fireHoldingStaff(state: EmpireFullState, execId: string): { success: boolean; message: string; cashDelta: number } {
  const h = state.holdingCompany;
  const exec = h.executives.find((e) => e.id === execId);
  if (!exec) return { success: false, message: 'Executive not found.', cashDelta: 0 };
  if (h.playerRole === 'RETIRED_INVESTOR' && h.actingCeoId === execId)
    return { success: false, message: 'That is your Acting CEO — return to the chair before firing them.', cashDelta: 0 };
  const hr = h.executives.find((e) => e.role === 'HR Director');
  const severanceWeeks = hr && hr.performance >= 80 ? 3 : 4;
  const severance = Math.round(exec.salary / 52) * severanceWeeks;
  h.executives = h.executives.filter((e) => e.id !== execId);
  h.executives.forEach((e) => { e.morale = Math.max(20, e.morale - 4); });
  logHolding(state, `📋 Fired ${exec.name} (${exec.role}) — severance $${severance.toLocaleString()}.`);
  return { success: true, message: `${exec.name} fired. Severance $${severance.toLocaleString()} paid.`, cashDelta: -severance };
}

/** Which division a subsidiary business belongs to. */
export function divisionOf(industry: string): HoldingDivision {
  const s = (industry || '').toLowerCase();
  if (/(film|studio|cinema|production|animation)/.test(s)) return 'Studio';
  if (/(real estate|property|hotel|resort|housing|reit)/.test(s)) return 'Property';
  if (/(media|stream|broadcast|music|social|news|tv|radio|podcast|game|tech|software|app)/.test(s)) return 'Media';
  return 'Group';
}
export interface DivisionSummary { division: HoldingDivision; units: number; valuation: number; weeklyProfit: number; manager?: Executive }
export function divisionSummaries(state: EmpireFullState): DivisionSummary[] {
  const divs: HoldingDivision[] = ['Media', 'Studio', 'Property', 'Group'];
  return divs.map((division) => {
    const biz = state.businesses.filter((b) => b.status !== 'Bankrupt' && b.status !== 'Sold' && divisionOf(b.industry) === division);
    const props = division === 'Property' ? state.realEstate : [];
    return {
      division,
      units: biz.length + props.length,
      valuation: biz.reduce((a, b) => a + b.totalValuation, 0) + props.reduce((a, r) => a + r.currentValuation, 0),
      weeklyProfit: biz.reduce((a, b) => a + (b.netProfit || 0), 0) + props.reduce((a, r) => a + r.weeklyRentalIncome - r.weeklyMaintenanceCost, 0),
      manager: state.holdingCompany.executives.find((e) => e.role === 'Subsidiary Manager' && e.division === division),
    };
  }).filter((d) => d.units > 0 || d.division !== 'Group');
}

export const TAX_STRATEGIES: Record<HoldingTaxStrategy, { label: string; ratePct: number; auditBasePct: number; blurb: string }> = {
  DOMESTIC: { label: 'Domestic (clean)', ratePct: 21, auditBasePct: 1, blurb: 'Full corporate tax at home. Almost no audit risk.' },
  BALANCED_OFFSHORE: { label: 'Balanced offshore', ratePct: 12, auditBasePct: 6, blurb: 'IP/licensing routed offshore. Lower tax, real audit risk — legal + auditor cover helps.' },
  AGGRESSIVE_OFFSHORE: { label: 'Aggressive offshore', ratePct: 5, auditBasePct: 16, blurb: 'Maximum sheltering. Big savings, big fines when the auditors land.' },
};
const staffQ = (state: EmpireFullState, role: ExecutiveRole) => state.holdingCompany.executives.find((e) => e.role === role)?.performance || 0;

export function holdingTaxRate(state: EmpireFullState): number {
  const strat = TAX_STRATEGIES[state.holdingCompany.taxStrategy || 'DOMESTIC'];
  const cfoCut = staffQ(state, 'CFO') / 100 * 3;
  const advisorCut = state.holdingCompany.taxStrategy === 'DOMESTIC' ? 0 : staffQ(state, 'Tax & Offshore Advisor') / 100 * 2;
  return Math.max(2, Math.round((strat.ratePct - cfoCut - advisorCut) * 10) / 10);
}
export function holdingAuditRisk(state: EmpireFullState): number {
  const strat = TAX_STRATEGIES[state.holdingCompany.taxStrategy || 'DOMESTIC'];
  let risk = strat.auditBasePct;
  risk -= staffQ(state, 'Auditor') / 100 * 4;
  risk -= staffQ(state, 'Legal Counsel') / 100 * 3;
  if (state.holdingCompany.taxStrategy !== 'DOMESTIC' && !staffQ(state, 'Tax & Offshore Advisor')) risk += 5;
  return Math.max(0.2, Math.round(risk * 10) / 10);
}
export function weeklyPayroll(state: EmpireFullState): number {
  return state.holdingCompany.executives.reduce((a, e) => a + Math.round(e.salary / 52), 0);
}
export function logHolding(state: EmpireFullState, msg: string) {
  const h = state.holdingCompany;
  h.holdingLog = [msg, ...(h.holdingLog || [])].slice(0, 30);
}

export function retirePlayer(state: EmpireFullState, weeks: number): { success: boolean; message: string } {
  const h = state.holdingCompany;
  if (!h.isFormed) return { success: false, message: 'Form the holding company first.' };
  if (h.playerRole === 'RETIRED_INVESTOR') return { success: false, message: 'You are already retired to the board.' };
  const ceo = h.executives.find((e) => e.role === 'CEO');
  if (!ceo) return { success: false, message: 'Hire a CEO first — someone has to run the group while you are gone.' };
  const w = Math.max(1, Math.min(52, Math.floor(weeks) || 4));
  h.playerRole = 'RETIRED_INVESTOR';
  h.actingCeoId = ceo.id;
  h.retireWeeksRemaining = w;
  h.retireTotalWeeks = w;
  h.ceoName = `${ceo.name} (Acting)`;
  logHolding(state, `👑 You retired to investor/board for ${w} weeks. ${ceo.name} is Acting CEO.`);
  return { success: true, message: `${ceo.name} takes the chair as Acting CEO for ${w} weeks. You sit as investor/board — profits still land in your account.` };
}
export function returnToChair(state: EmpireFullState, playerName: string): { success: boolean; message: string } {
  const h = state.holdingCompany;
  if (h.playerRole !== 'RETIRED_INVESTOR') return { success: false, message: 'You already hold the chair.' };
  h.playerRole = 'CHAIRMAN_CEO';
  h.actingCeoId = undefined;
  h.retireWeeksRemaining = 0;
  h.ceoName = playerName;
  logHolding(state, '👑 You returned as Chairman & CEO.');
  return { success: true, message: 'Welcome back, Chairman. The board hands the chair back to you.' };
}

/**
 * One holding week. Subsidiary profit itself is generated by the empire
 * engine (owner draws / rent already paid); this layer distributes MORE of
 * the subsidiaries' idle cash straight to the player (Peter: most money made
 * goes to the player's account), charges executive payroll + corporate /
 * offshore tax, rolls audit risk, drifts staff, and runs retirement.
 * Distribution is a real transfer out of subsidiary cash pools — no printing.
 */
export function processHoldingWeek(state: EmpireFullState, absWeek: number, playerName: string): { cashDelta: number; repDelta: number; logMessages: string[] } {
  const h = state.holdingCompany;
  const logs: string[] = [];
  if (!h.isFormed) return { cashDelta: 0, repDelta: 0, logMessages: logs };
  let cashDelta = 0, repDelta = 0;

  const liveBiz = state.businesses.filter((b) => b.status !== 'Bankrupt' && b.status !== 'Sold');
  const bizProfit = liveBiz.reduce((a, b) => a + (b.netProfit || 0), 0);
  const propProfit = state.realEstate.reduce((a, r) => a + r.weeklyRentalIncome - r.weeklyMaintenanceCost, 0);
  const weeklyProfit = bizProfit + propProfit;

  // --- Distribution: release idle subsidiary cash above a lean buffer ---
  const payoutRate = Math.max(0, Math.min(100, h.dividendPayoutRate ?? 70)) / 100;
  const cooBoost = 1 + staffQ(state, 'COO') / 100 * 0.25;
  const cfoBoost = 1 + staffQ(state, 'CFO') / 100 * 0.15;
  const retiredDrag = h.playerRole === 'RETIRED_INVESTOR' ? 0.92 : 1; // acting CEO slightly less aggressive
  let distribution = 0;
  for (const biz of liveBiz) {
    const mgr = h.executives.find((e) => e.role === 'Subsidiary Manager' && e.division === divisionOf(biz.industry));
    const mgrBoost = mgr ? 1 + mgr.performance / 100 * 0.3 : 1;
    const mktBoost = 1 + staffQ(state, 'Marketing Director') / 100 * 0.08 + staffQ(state, 'Operations Director') / 100 * 0.08;
    const buffer = Math.max(25_000, (biz.weeklyExpenses || 0) * 4);
    const idle = Math.max(0, (biz.cashPool || 0) - buffer);
    const pay = Math.min(idle, Math.floor(idle * payoutRate * cooBoost * cfoBoost * mgrBoost * mktBoost * retiredDrag));
    if (pay > 0) { biz.cashPool -= pay; distribution += pay; }
  }
  distribution = Math.floor(distribution * (Math.max(0, Math.min(100, h.equitySharePercent ?? 100)) / 100));
  if (distribution > 0) {
    cashDelta += distribution;
    h.lifetimeDistributions = (h.lifetimeDistributions || 0) + distribution;
    logs.push(`🏢 ${h.name} distribution: +$${distribution.toLocaleString()} straight to your account (${Math.round(payoutRate * 100)}% payout policy).`);
  }

  // --- Payroll ---
  const payroll = weeklyPayroll(state);
  if (payroll > 0) cashDelta -= payroll;

  // --- Corporate / offshore tax on positive subsidiary profit ---
  const rate = holdingTaxRate(state);
  const tax = weeklyProfit > 0 ? Math.floor(weeklyProfit * rate / 100) : 0;
  if (tax > 0) {
    cashDelta -= tax;
    h.lifetimeTaxPaid = (h.lifetimeTaxPaid || 0) + tax;
    logs.push(`🧾 ${h.name} corporate tax (${TAX_STRATEGIES[h.taxStrategy || 'DOMESTIC'].label}, ${rate}%): −$${tax.toLocaleString()}.`);
  }
  // Offshore structure upkeep
  if (h.taxStrategy && h.taxStrategy !== 'DOMESTIC') {
    const upkeep = Math.max(2_000, Math.floor((h.totalValuation || 0) * 0.0004));
    cashDelta -= upkeep;
  }

  // --- Audit roll (deterministic per week — no reopen farming) ---
  const risk = holdingAuditRisk(state);
  h.auditRiskPercent = risk;
  const roll = (hash(`audit:${absWeek}:${h.name}`) % 1000) / 10;
  if (roll < risk && weeklyProfit > 0 && h.lastAuditAbsWeek !== absWeek) {
    h.lastAuditAbsWeek = absWeek;
    const domesticTax = Math.floor(weeklyProfit * 0.21);
    const saved = Math.max(0, domesticTax - tax);
    const legalShield = 1 - staffQ(state, 'Legal Counsel') / 100 * 0.4 - staffQ(state, 'Auditor') / 100 * 0.3;
    const fine = Math.max(10_000, Math.floor((saved * 2 + weeklyProfit * 0.05) * Math.max(0.3, legalShield)));
    cashDelta -= fine;
    repDelta -= staffQ(state, 'PR Director') >= 80 ? 1 : 3;
    logs.push(`🚨 TAX AUDIT at ${h.name}: offshore structure challenged — fine −$${fine.toLocaleString()}, reputation −${Math.abs(repDelta)}.`);
    logHolding(state, `🚨 Audit fine $${fine.toLocaleString()} (risk was ${risk}%).`);
  }

  // --- Staff drift: tenure, morale, performance (HR cushions) ---
  const hrQ = staffQ(state, 'HR Director');
  for (const e of h.executives) {
    e.weeksEmployed = (e.weeksEmployed || 0) + 1;
    e.yearsEmployed = Math.floor(e.weeksEmployed / 52);
    const drift = ((hash(`${e.id}:${absWeek}`) % 5) - 2) + (hrQ >= 75 ? 1 : 0) + (weeklyProfit > 0 ? 1 : -1);
    e.morale = Math.max(15, Math.min(100, e.morale + drift));
    e.performance = Math.max(30, Math.min(99, e.performance + (e.morale >= 70 ? 1 : e.morale < 40 ? -2 : 0)));
  }

  // --- Board confidence + PR ---
  const directors = h.executives.filter((e) => e.role === 'Board Director').length;
  const completeness = HOLDING_ROLES.filter((r) => seatsUsed(state, r.role) > 0).length / HOLDING_ROLES.length;
  let confidence = 45 + completeness * 25 + directors * 5 + (weeklyProfit > 0 ? 12 : -10) + staffQ(state, 'Auditor') / 100 * 6;
  if (h.playerRole === 'RETIRED_INVESTOR') {
    const acting = h.executives.find((e) => e.id === h.actingCeoId);
    confidence += acting ? (acting.performance - 70) / 3 : -25;
  }
  h.boardConfidence = Math.max(0, Math.min(100, Math.round(confidence)));
  if (weeklyProfit > 0 && staffQ(state, 'PR Director') >= 75 && absWeek % 4 === 0) {
    repDelta += 1;
    logs.push(`📰 ${h.name} PR desk turns a profitable quarter into good press (+1 reputation).`);
  }

  // --- Retirement clock ---
  if (h.playerRole === 'RETIRED_INVESTOR') {
    h.retireWeeksRemaining = Math.max(0, (h.retireWeeksRemaining || 0) - 1);
    if (h.retireWeeksRemaining <= 0) {
      const back = returnToChair(state, playerName);
      logs.push(`👑 Retirement over — ${back.message}`);
    } else if (h.boardConfidence < 35) {
      logs.push(`⚠️ Board confidence is ${h.boardConfidence}% under the Acting CEO — consider returning early.`);
    }
  }

  h.lastWeeklyProfit = weeklyProfit;
  h.lastWeeklyDistribution = distribution;
  h.lastWeeklyTax = tax;
  h.lastWeeklyPayroll = payroll;
  return { cashDelta, repDelta, logMessages: logs };
}

export function formatHoldingMoney(n: number): string {
  const abs = Math.abs(n);
  const sign = n < 0 ? '−' : '';
  if (abs >= 1e12) return `${sign}$${(abs / 1e12).toFixed(2)}T`;
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(2)}B`;
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(2)}M`;
  if (abs >= 1e3) return `${sign}$${Math.round(abs / 1e3)}K`;
  return `${sign}$${Math.round(abs)}`;
}
