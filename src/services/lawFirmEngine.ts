/**
 * HOLLYWOOD RISING — Law Firm engine (Roadmap 4 #6).
 * NPC lawyers by specialty (will / entertainment / social / family /
 * criminal / IP / offshore-tax) + paralegals + investigators, case
 * files that become COURT-READY for the future Court system (Peter:
 * court is separate, connected, law is not redone), and investigators
 * who dig into many issues — scandals, smears, IP theft, impersonation,
 * backend fraud, stalkers, tax audits, custody, alibis.
 * Legacy hiredFirmTier/weeklyRetainerFee stay synced so every existing
 * system (contracts, backend audits, prenups, lawsuits) keeps working.
 */
import type { LawFirmState, LawSpecialty, LawStaffMember, LegalCaseFile, LegalInvestigation, ScandalItem } from '../types/representation';
import { generatePerson, seededRng } from './personGeneratorService';

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));

export const SPECIALTIES: { id: LawSpecialty; label: string; icon: string; duty: string; baseWage: number }[] = [
  { id: 'WILL', label: 'Will & Estate Lawyer', icon: '📜', duty: 'Wills, trusts, inheritance — feeds Estate Planning review.', baseWage: 2200 },
  { id: 'ENTERTAINMENT', label: 'Entertainment Lawyer', icon: '🎬', duty: 'Studio contracts, backend audits, deal papering (5%).', baseWage: 2600 },
  { id: 'SOCIAL', label: 'Social Media Lawyer', icon: '📱', duty: 'Defamation, takedowns, impersonation, platform disputes.', baseWage: 2100 },
  { id: 'FAMILY', label: 'Family Lawyer', icon: '👨‍👩‍👧', duty: 'Prenups, divorce, custody — protects assets & kids.', baseWage: 2400 },
  { id: 'CRIMINAL', label: 'Criminal Defence Lawyer', icon: '🛡️', duty: 'Charges, police matters, alibi defence, bail.', baseWage: 3200 },
  { id: 'IP', label: 'IP & Trademark Lawyer', icon: '™️', duty: 'Trademarks, copyright, merch & name protection.', baseWage: 2300 },
  { id: 'OFFSHORE_TAX', label: 'Offshore & Tax Lawyer', icon: '🌴', duty: 'Offshore structures, lower tax, audit defence.', baseWage: 4200 },
  { id: 'PARALEGAL', label: 'Paralegal Team', icon: '🗂️', duty: 'Files, deadlines, evidence packs — speeds every case.', baseWage: 1100 },
  { id: 'INVESTIGATOR', label: 'Private Investigator', icon: '🕵️', duty: 'Investigates scandals & many other issues for evidence.', baseWage: 1900 },
];
export const specialtyMeta = (id: LawSpecialty) => SPECIALTIES.find((s) => s.id === id)!;

/** 3 deterministic candidates per specialty, gender-matched portraits. */
export function lawCandidates(specialty: LawSpecialty): LawStaffMember[] {
  const meta = specialtyMeta(specialty);
  return [0, 1, 2].map((i) => {
    const rng = seededRng(`law:${specialty}:${i}`);
    const p = generatePerson({ rng });
    const quality = [45, 68, 88][i] + Math.floor(rng() * 8);
    return {
      id: `law_${specialty}_${i}`, name: p.name, gender: p.gender as 'Male' | 'Female',
      portrait: p.avatar, specialty, quality,
      weeklyWage: Math.floor(meta.baseWage * (0.7 + quality / 90)),
      casesWon: Math.floor(rng() * 40) + i * 25, hiredAbsWeek: 0,
    };
  });
}

export function ensureLawFirm(state: LawFirmState): LawFirmState {
  if (!state.staff) state.staff = [];
  if (!state.caseFiles) state.caseFiles = [];
  if (!state.investigations) state.investigations = [];
  if (state.totalLegalSpend === undefined) state.totalLegalSpend = 0;
  if (state.totalRecovered === undefined) state.totalRecovered = 0;
  if (state.casesWonTotal === undefined) state.casesWonTotal = 0;
  // Legacy migration: old single-tier retainer becomes a real
  // entertainment lawyer so nobody loses their counsel.
  if (state.staff.length === 0 && state.hiredFirmTier !== 'None') {
    const idx = state.hiredFirmTier === 'Beverly Hills Elite Legal' ? 2 : state.hiredFirmTier === 'Entertainment Law Boutique' ? 1 : 0;
    const c = lawCandidates('ENTERTAINMENT')[idx];
    state.staff.push({ ...c, weeklyWage: state.weeklyRetainerFee || c.weeklyWage });
  }
  syncLegacy(state);
  return state;
}

/** Keep legacy tier/fee = derived from real staff (existing systems). */
export function syncLegacy(state: LawFirmState): void {
  const lawyers = (state.staff || []).filter((s) => s.specialty !== 'PARALEGAL' && s.specialty !== 'INVESTIGATOR');
  const fee = (state.staff || []).reduce((sum, s) => sum + s.weeklyWage, 0);
  state.weeklyRetainerFee = fee;
  if (lawyers.length === 0) { state.hiredFirmTier = 'None'; return; }
  const best = Math.max(...lawyers.map((s) => s.quality));
  state.hiredFirmTier = best >= 82 || lawyers.length >= 5 ? 'Beverly Hills Elite Legal'
    : best >= 60 || lawyers.length >= 3 ? 'Entertainment Law Boutique' : 'Solo Attorney';
}

export const staffOf = (state: LawFirmState, sp: LawSpecialty) => (state.staff || []).find((s) => s.specialty === sp);
export const weeklyPayroll = (state: LawFirmState) => (state.staff || []).reduce((s, x) => s + x.weeklyWage, 0);

export function hireLawStaff(state: LawFirmState, candidateId: string, absWeek: number) {
  ensureLawFirm(state);
  for (const sp of SPECIALTIES) {
    const c = lawCandidates(sp.id).find((x) => x.id === candidateId);
    if (!c) continue;
    if (staffOf(state, sp.id)) return { ok: false, reason: `You already have a ${sp.label} — fire them first.` };
    state.staff!.push({ ...c, hiredAbsWeek: absWeek });
    syncLegacy(state);
    return { ok: true, member: c };
  }
  return { ok: false, reason: 'Candidate not found.' };
}

export function fireLawStaff(state: LawFirmState, staffId: string) {
  ensureLawFirm(state);
  const m = state.staff!.find((s) => s.id === staffId);
  if (!m) return { ok: false, reason: 'Not on staff.', severance: 0 };
  state.staff = state.staff!.filter((s) => s.id !== staffId);
  syncLegacy(state);
  return { ok: true, severance: m.weeklyWage * 2, member: m };
}

/* ---------------- Case files (court-ready) ---------------- */
export type CaseKind = LegalCaseFile['kind'];
export const CASE_KINDS: { kind: CaseKind; label: string; specialty: LawSpecialty; baseCost: number }[] = [
  { kind: 'CONTRACT', label: 'Contract Review & Negotiation', specialty: 'ENTERTAINMENT', baseCost: 4000 },
  { kind: 'DEFAMATION', label: 'Defamation / Social Takedown', specialty: 'SOCIAL', baseCost: 5000 },
  { kind: 'FAMILY', label: 'Prenup / Family Matter', specialty: 'FAMILY', baseCost: 6000 },
  { kind: 'CRIMINAL', label: 'Criminal Defence', specialty: 'CRIMINAL', baseCost: 12000 },
  { kind: 'IP', label: 'IP / Trademark Protection', specialty: 'IP', baseCost: 4500 },
  { kind: 'WILL', label: 'Will & Trust Review', specialty: 'WILL', baseCost: 5000 },
  { kind: 'TAX', label: 'Offshore / Tax Structure', specialty: 'OFFSHORE_TAX', baseCost: 15000 },
  { kind: 'LAWSUIT_DEFENCE', label: 'Lawsuit Defence', specialty: 'ENTERTAINMENT', baseCost: 8000 },
];

export function openCaseFile(state: LawFirmState, kind: CaseKind, title: string, absWeek: number, fameXp = 0, potentialRecovery = 0) {
  ensureLawFirm(state);
  const meta = CASE_KINDS.find((c) => c.kind === kind)!;
  const lawyer = staffOf(state, meta.specialty);
  if (!lawyer) return { ok: false, reason: `Hire a ${specialtyMeta(meta.specialty).label} first.`, cost: 0 };
  if (state.caseFiles!.some((c) => c.kind === kind && ['INTAKE', 'EVIDENCE', 'FILED'].includes(c.status)))
    return { ok: false, reason: 'A case of this kind is already open.', cost: 0 };
  const cost = Math.floor(meta.baseCost + fameXp * 2);
  const file: LegalCaseFile = {
    id: `case_${absWeek}_${kind}`, kind, title, specialty: meta.specialty,
    assignedName: lawyer.name, status: 'INTAKE', evidence: 10, strength: lawyer.quality,
    openedAbsWeek: absWeek, potentialRecovery, costPaid: cost, courtReady: false,
  };
  state.caseFiles!.unshift(file);
  state.totalLegalSpend = (state.totalLegalSpend || 0) + cost;
  return { ok: true, cost, file };
}

/** Court system (separate, later) consumes exactly these. */
export const courtReadyCases = (state: LawFirmState) => (state.caseFiles || []).filter((c) => c.courtReady && c.status === 'COURT_READY');

/* ---------------- Investigations (many issues) ---------------- */
export type InvestigationKind = LegalInvestigation['kind'];
export const INVESTIGATION_KINDS: { kind: InvestigationKind; label: string; icon: string; detail: string }[] = [
  { kind: 'SCANDAL', label: 'Scandal Truth', icon: '📰', detail: 'Is the scandal true, exaggerated, or false?' },
  { kind: 'SMEAR', label: 'Smear Campaign Source', icon: '🎭', detail: 'Trace who funded the bloggers attacking you.' },
  { kind: 'IP_THEFT', label: 'IP / Script Theft', icon: '📄', detail: 'Who stole your script, name or merch design?' },
  { kind: 'IMPERSONATION', label: 'Social Impersonation', icon: '📱', detail: 'Find fake accounts scamming fans in your name.' },
  { kind: 'BACKEND_FRAUD', label: 'Studio Backend Fraud', icon: '🎬', detail: 'Audit hidden studio money owed to you.' },
  { kind: 'STALKER', label: 'Stalker / Security Threat', icon: '🚨', detail: 'Identify who is following you or your family.' },
  { kind: 'TAX_AUDIT', label: 'Tax Audit Defence', icon: '🧾', detail: 'Build the paper trail before auditors arrive.' },
  { kind: 'CUSTODY', label: 'Custody Evidence', icon: '👨‍👩‍👧', detail: 'Evidence pack for family court matters.' },
  { kind: 'ALIBI', label: 'Alibi / False Accusation', icon: '🛡️', detail: 'Prove where you really were.' },
];

export function startInvestigation(state: LawFirmState, kind: InvestigationKind, subject: string, absWeek: number, fameXp = 0) {
  ensureLawFirm(state);
  const inv = staffOf(state, 'INVESTIGATOR');
  if (!inv) return { ok: false, reason: 'Hire a Private Investigator first.', cost: 0 };
  if (state.investigations!.some((x) => x.kind === kind && x.status === 'ACTIVE'))
    return { ok: false, reason: 'That investigation is already running.', cost: 0 };
  const cost = Math.floor(3000 + fameXp * 1.5);
  const item: LegalInvestigation = {
    id: `inv_${absWeek}_${kind}`, kind, subject, investigatorName: inv.name,
    status: 'ACTIVE', evidence: 5, startedAbsWeek: absWeek, costPaid: cost,
  };
  state.investigations!.unshift(item);
  state.totalLegalSpend = (state.totalLegalSpend || 0) + cost;
  return { ok: true, cost, item };
}

/* ---------------- Weekly tick ---------------- */
export interface LawTick {
  payroll: number; earnings: number; expenses: number; notifications: string[];
  repDelta: number; trustDelta: number; fanDelta: number;
  offshoreRiskDelta: number; taxComplianceDelta: number;
}

export function processLawFirmWeek(
  state: LawFirmState,
  ctx: { absWeek: number; fameXp: number; fans: number; money: number; scandals: ScandalItem[] },
): LawTick {
  ensureLawFirm(state);
  const out: LawTick = { payroll: 0, earnings: 0, expenses: 0, notifications: [], repDelta: 0, trustDelta: 0, fanDelta: 0, offshoreRiskDelta: 0, taxComplianceDelta: 0 };
  if (state.lastTickAbsWeek === ctx.absWeek) return out;
  state.lastTickAbsWeek = ctx.absWeek;

  // Payroll: unaffordable staff resign (never charged into debt).
  const payroll = weeklyPayroll(state);
  if (payroll > 0) {
    if (ctx.money >= payroll) { out.payroll = payroll; out.expenses += payroll; state.totalLegalSpend = (state.totalLegalSpend || 0) + payroll; }
    else {
      const leaving = state.staff![state.staff!.length - 1];
      state.staff = state.staff!.slice(0, -1);
      syncLegacy(state);
      out.notifications.push(`⚖️ ${leaving.name} (${specialtyMeta(leaving.specialty).label}) resigned — payroll unaffordable, not charged.`);
      return out;
    }
  }

  const paralegal = staffOf(state, 'PARALEGAL');
  const investigator = staffOf(state, 'INVESTIGATOR');
  const speed = 1 + (paralegal ? paralegal.quality / 160 : 0);

  // Case files progress: INTAKE -> EVIDENCE -> FILED -> COURT_READY,
  // then settle/win from strength+evidence (court takes over later).
  for (const c of state.caseFiles!.filter((x) => ['INTAKE', 'EVIDENCE', 'FILED', 'COURT_READY'].includes(x.status))) {
    const lawyer = staffOf(state, c.specialty);
    const gain = Math.round(((lawyer?.quality || 25) / 6 + (investigator ? investigator.quality / 14 : 0)) * speed);
    c.evidence = clamp(c.evidence + gain, 0, 100);
    c.strength = clamp(Math.round(((lawyer?.quality || 25) + c.evidence) / 2), 0, 100);
    if (c.evidence >= 85 && c.status !== 'COURT_READY') {
      c.status = 'COURT_READY'; c.courtReady = true;
      out.notifications.push(`⚖️ Case file COURT-READY: "${c.title}" (evidence ${c.evidence}%, strength ${c.strength}). Ready for the Court system.`);
    } else if (c.evidence >= 55) c.status = 'FILED';
    else if (c.evidence >= 30) c.status = 'EVIDENCE';
    // Court-ready cases resolve by settlement pressure after 2 weeks ready.
    if (c.status === 'COURT_READY' && ctx.absWeek - c.openedAbsWeek >= 5) {
      const rng = seededRng(`case:${c.id}:${ctx.absWeek}`);
      const won = rng() * 100 < c.strength;
      c.status = won ? 'WON' : 'SETTLED'; c.courtReady = false;
      const recovery = won ? c.potentialRecovery : Math.floor(c.potentialRecovery * 0.4);
      if (recovery > 0) { out.earnings += recovery; state.totalRecovered = (state.totalRecovered || 0) + recovery; }
      if (won) { state.casesWonTotal = (state.casesWonTotal || 0) + 1; const l = staffOf(state, c.specialty); if (l) l.casesWon++; }
      if (c.kind === 'WILL') state.willsReviewed = true;
      if (c.kind === 'CONTRACT') state.contractsReviewedCount++;
      c.resolutionNote = won ? `Won — recovered $${recovery.toLocaleString()}.` : `Settled — recovered $${recovery.toLocaleString()}.`;
      out.notifications.push(`⚖️ ${c.title}: ${c.resolutionNote}`);
    }
  }

  // Investigations: evidence builds, findings land deterministically.
  for (const inv of state.investigations!.filter((x) => x.status === 'ACTIVE')) {
    const gain = Math.round(((investigator?.quality || 30) / 5) * speed);
    inv.evidence = clamp(inv.evidence + gain, 0, 100);
    if (inv.evidence < 80) continue;
    const rng = seededRng(`inv:${inv.id}:${inv.subject}`);
    const roll = rng();
    const quality = investigator?.quality || 30;
    inv.status = 'COMPLETE';
    if (inv.kind === 'SCANDAL' || inv.kind === 'SMEAR' || inv.kind === 'ALIBI') {
      const scandal = ctx.scandals.find((s) => !s.resolved && (inv.subject.includes(s.title) || s.title.includes(inv.subject) || inv.kind !== 'SCANDAL'));
      if (roll < 0.35 + quality / 250) {
        inv.finding = 'FALSE';
        if (scandal) { scandal.resolved = true; scandal.resolutionStrategy = 'INVESTIGATED'; scandal.resolutionNote = `Investigator ${inv.investigatorName} proved it false with evidence.`; }
        out.repDelta += 7; out.trustDelta += 6; out.fanDelta += Math.floor(ctx.fans * 0.01) + 300;
        out.notifications.push(`🕵️ Investigation: "${inv.subject}" proven FALSE — evidence published, fans rally.`);
      } else if (roll < 0.75) {
        inv.finding = 'EXAGGERATED';
        if (scandal && scandal.severity !== 'MINOR') scandal.severity = scandal.severity === 'CRITICAL' ? 'MODERATE' : 'MINOR';
        out.repDelta += 3; out.trustDelta += 2;
        out.notifications.push(`🕵️ Investigation: "${inv.subject}" was EXAGGERATED — severity cut, coverage shrinking.`);
      } else {
        inv.finding = 'TRUE';
        out.notifications.push(`🕵️ Investigation: "${inv.subject}" is TRUE — your lawyers now prepare the defence quietly. No surprises.`);
      }
    } else if (inv.kind === 'BACKEND_FRAUD' || inv.kind === 'IP_THEFT') {
      const recovery = Math.floor((8000 + ctx.fameXp * 12) * (0.5 + quality / 100));
      inv.finding = 'EVIDENCE_FOUND'; inv.recovery = recovery;
      out.earnings += recovery; state.totalRecovered = (state.totalRecovered || 0) + recovery;
      out.notifications.push(`🕵️ Investigation found the money: $${recovery.toLocaleString()} recovered (${inv.subject}).`);
    } else if (inv.kind === 'TAX_AUDIT') {
      inv.finding = 'EVIDENCE_FOUND'; out.offshoreRiskDelta -= 20; out.taxComplianceDelta += 15;
      out.notifications.push(`🕵️ Tax paper trail complete — audit risk down, compliance up.`);
    } else {
      inv.finding = roll < 0.7 ? 'EVIDENCE_FOUND' : 'INCONCLUSIVE';
      if (inv.finding === 'EVIDENCE_FOUND') { out.repDelta += 2; out.trustDelta += 3; }
      out.notifications.push(`🕵️ Investigation complete: ${inv.subject} — ${inv.finding === 'EVIDENCE_FOUND' ? 'evidence pack handed to your lawyers (court-ready).' : 'inconclusive, file kept open in records.'}`);
    }
  }

  // Offshore/tax lawyer: weekly risk down, compliance up (real duties).
  const tax = staffOf(state, 'OFFSHORE_TAX');
  if (tax) { out.offshoreRiskDelta -= Math.round(tax.quality / 12); out.taxComplianceDelta += Math.round(tax.quality / 18); }
  // Social lawyer: takedown pressure shortens scandal bleed via rep shield.
  const social = staffOf(state, 'SOCIAL');
  if (social && ctx.scandals.some((s) => !s.resolved)) out.repDelta += Math.round(social.quality / 45);

  state.caseFiles = state.caseFiles!.slice(0, 40);
  state.investigations = state.investigations!.slice(0, 40);
  return out;
}
