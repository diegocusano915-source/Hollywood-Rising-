/**
 * Roadmap 3 #14 — Estate & Legacy.
 * One will system: % shares (typed or Auto-Share equal, always exactly
 * 100), asset assignment with equalization, family-lawyer review over
 * 2–5 days (lands at End Week, inbox letter), discrepancies the player
 * can ignore or let the lawyer fix, then Accept Will = finalized.
 * Huge wealth (billions → trillions → beyond) formats and splits exactly.
 */
import type { EstatePlan, HeirItem, NetworkFullState } from '../types/network';

export const FAMILY_LAWYERS = [
  { id: 'fam1', name: 'Eleanor Vance', firm: 'Vance Family & Estate Law', fee: 15000, quality: 2, blurb: 'High-net-worth celebrity wills, 25 years.' },
  { id: 'fam2', name: 'Arthur Sterling', firm: 'Sterling Probate Partners', fee: 5000, quality: 1, blurb: 'Standard living trusts, 15 years.' },
  { id: 'fam3', name: 'Baron & Vale Legal Group', firm: 'Rodeo Drive Estate Counsel', fee: 35000, quality: 3, blurb: 'Dynasty trusts & contest protection, 40 years.' },
];

/** $86.4M / $4.2B / $800B / $1.5T / $2.3Qa … never a wall of zeros. */
export function formatHugeMoney(n: number): string {
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n || 0);
  const units: Array<[number, string]> = [
    [1e33, 'Dc'], [1e30, 'No'], [1e27, 'Oc'], [1e24, 'Sp'], [1e21, 'Sx'],
    [1e18, 'Qi'], [1e15, 'Qa'], [1e12, 'T'], [1e9, 'B'], [1e6, 'M'], [1e3, 'K'],
  ];
  for (const [v, s] of units) {
    if (abs >= v) {
      const x = abs / v;
      return `${sign}$${x >= 100 ? Math.round(x).toLocaleString() : x.toFixed(x >= 10 ? 1 : 2).replace(/\.?0+$/, '')}${s}`;
    }
  }
  return `${sign}$${Math.round(abs).toLocaleString()}`;
}

/** Auto-Share: equal split that always totals exactly 100.00 — no mistake. */
export function autoShare(ids: string[]): Record<string, number> {
  const out: Record<string, number> = {};
  if (!ids.length) return out;
  const each = Math.floor((100 / ids.length) * 100) / 100;
  let used = 0;
  ids.forEach((id, i) => {
    if (i === ids.length - 1) out[id] = Math.round((100 - used) * 100) / 100;
    else { out[id] = each; used += each; }
  });
  return out;
}

export function sharesTotal(heirs: HeirItem[]): number {
  return Math.round(heirs.reduce((s, h) => s + (h.percentage || 0), 0) * 100) / 100;
}
export function sharesValid(heirs: HeirItem[]): boolean {
  return heirs.length > 0 && Math.abs(sharesTotal(heirs) - 100) < 0.005
    && heirs.every((h) => (h.percentage || 0) >= 0 && (h.percentage || 0) <= 100);
}

/** Split any estate value by % — parts always sum back to the total. */
export function splitEstate(total: number, heirs: HeirItem[]): Array<{ id: string; name: string; pct: number; amount: number }> {
  let used = 0;
  return heirs.map((h, i) => {
    const amount = i === heirs.length - 1
      ? Math.round(total - used)
      : Math.round(total * (h.percentage || 0) / 100);
    used += amount;
    return { id: h.id, name: h.name, pct: h.percentage || 0, amount };
  });
}

export interface EstateAsset { id: string; name: string; kind: string; value: number }

/** Everything assignable: houses, fleet, bank/investments, stocks passed in. */
export function estateAssets(state: NetworkFullState, cash: number, extra: EstateAsset[] = []): EstateAsset[] {
  const out: EstateAsset[] = [];
  if (cash > 0) out.push({ id: 'cash', name: 'Cash on hand', kind: 'Cash', value: Math.round(cash) });
  for (const p of state.properties || []) if (p.isOwned)
    out.push({ id: `prop_${p.id}`, name: p.name, kind: 'House', value: Math.round((p.price || 0) - (p.isMortgaged ? (p.mortgageRemaining || 0) : 0)) });
  for (const v of state.vehicles || []) if (v.isOwned)
    out.push({ id: `fleet_${v.id}`, name: `${v.brand} ${v.name}`, kind: v.kind || 'Car', value: Math.round(v.price || 0) });
  const b = state.bankAccount;
  if (b) {
    const bankTotal = (b.savingsBalance || 0) + (b.businessBalance || 0) + (b.offshoreBalance || 0);
    if (bankTotal > 0) out.push({ id: 'bank', name: 'Bank accounts', kind: 'Bank', value: Math.round(bankTotal) });
    if ((b.investmentBalance || 0) > 0) out.push({ id: 'investments', name: 'Managed investments & CDs', kind: 'Investments', value: Math.round(b.investmentBalance || 0) });
  }
  for (const a of extra) if (a.value > 0) out.push(a);
  return out.sort((x, y) => y.value - x.value);
}

/** Per-heir assigned-asset value vs their % target; diff = cash equalization. */
export function assignmentReport(plan: EstatePlan, assets: EstateAsset[], estateValue: number) {
  const assign = plan.assetAssignments || {};
  return (plan.heirAllocations || []).map((h) => {
    const mine = assets.filter((a) => assign[a.id] === h.id);
    const assignedValue = mine.reduce((s, a) => s + a.value, 0);
    const target = Math.round(estateValue * (h.percentage || 0) / 100);
    return { heir: h, assets: mine, assignedValue, target, equalization: target - assignedValue };
  });
}

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };

/** Send the will to the family lawyer. Review takes 2–5 days (End Week). */
export function submitToLawyer(plan: EstatePlan, lawyerId: string, absWeekNow: number, cash: number):
  { success: boolean; cashDelta: number; message: string } {
  const lawyer = FAMILY_LAWYERS.find((l) => l.id === lawyerId);
  if (!lawyer) return { success: false, cashDelta: 0, message: 'Choose a family lawyer first.' };
  if (!sharesValid(plan.heirAllocations || []))
    return { success: false, cashDelta: 0, message: `Shares must total exactly 100% before the lawyer reads it (now ${sharesTotal(plan.heirAllocations || [])}%). Use Auto-Share Will for an equal split.` };
  if (cash < lawyer.fee) return { success: false, cashDelta: 0, message: `${lawyer.name}'s fee is ${formatHugeMoney(lawyer.fee)}.` };
  if (plan.status === 'SENT_TO_LAWYER') return { success: false, cashDelta: 0, message: 'Your lawyer is already reading this will.' };
  const days = 2 + Math.floor(hash(`${lawyerId}:${absWeekNow}:${(plan.heirAllocations || []).map((h) => h.id + h.percentage).join(',')}`) * 4); // 2–5
  plan.selectedLawyerId = lawyerId;
  plan.status = 'SENT_TO_LAWYER';
  plan.willCreated = true;
  plan.lawyerSubmittedAbsWeek = absWeekNow;
  plan.lawyerReviewDays = days;
  plan.lawyerDiscrepancies = undefined;
  plan.lawyerFixApplied = undefined;
  plan.discrepanciesIgnored = undefined;
  plan.lawyerReviewNotes = `${lawyer.name} (${lawyer.firm}) is reading your will — ${days} days to review, then a letter in your inbox.`;
  return { success: true, cashDelta: -lawyer.fee, message: `📜 Sent to ${lawyer.name}. She/he will read it over ${days} days and write to your inbox.` };
}

/** What the lawyer finds wrong — real checks, not random noise. */
export function findDiscrepancies(plan: EstatePlan, assets: EstateAsset[], estateValue: number, childAges: Record<string, number> = {}): string[] {
  const out: string[] = [];
  const heirs = plan.heirAllocations || [];
  const kids = heirs.filter((h) => h.relation === 'Child');
  if (kids.length > 1) {
    const pcts = kids.map((k) => k.percentage || 0);
    if (Math.max(...pcts) - Math.min(...pcts) >= 20)
      out.push(`Unequal shares between your children (${kids.map((k) => `${k.name} ${k.percentage}%`).join(', ')}) invite a contest. I recommend Auto-Share equal, or a written reason.`);
  }
  for (const k of kids) {
    const age = childAges[k.id];
    if (age !== undefined && age < 18 && (!k.condition || k.condition === 'None'))
      out.push(`${k.name} is ${age} — a minor inheriting outright. Add a trust condition (e.g. Reach Age 25).`);
  }
  if (kids.length && !plan.heirChildId)
    out.push('No heir named to carry the family name and studio. Choose which child takes over.');
  const report = assignmentReport(plan, assets, estateValue);
  for (const r of report) {
    if (r.assignedValue > r.target * 1.25 && r.assignedValue - r.target > 100000)
      out.push(`${r.heir.name} is assigned ${formatHugeMoney(r.assignedValue)} of assets against a ${r.heir.percentage}% target of ${formatHugeMoney(r.target)} — the others will fight this.`);
  }
  if (estateValue > 50_000_000 && !(plan.trustFundBalance > 0))
    out.push(`An estate of ${formatHugeMoney(estateValue)} with no family trust pays full probate. Fund the trust.`);
  return out;
}

/** Lawyer's fix: equalize kids, trust-condition minors, name eldest heir. */
export function applyLawyerFix(plan: EstatePlan, childAges: Record<string, number> = {}): string {
  const heirs = plan.heirAllocations || [];
  const kids = heirs.filter((h) => h.relation === 'Child');
  const others = heirs.filter((h) => h.relation !== 'Child');
  if (kids.length > 1) {
    const otherTotal = others.reduce((s, h) => s + (h.percentage || 0), 0);
    const kidPool = Math.max(0, 100 - otherTotal);
    const shares = autoShare(kids.map((k) => k.id));
    for (const k of kids) k.percentage = Math.round(shares[k.id] * kidPool) / 100;
    // exact-100 repair on the last kid
    const drift = Math.round((100 - sharesTotal(heirs)) * 100) / 100;
    kids[kids.length - 1].percentage = Math.round(((kids[kids.length - 1].percentage || 0) + drift) * 100) / 100;
  }
  for (const k of kids) if ((childAges[k.id] ?? 99) < 18 && (!k.condition || k.condition === 'None')) k.condition = 'Reach Age 25';
  if (kids.length && !plan.heirChildId)
    plan.heirChildId = [...kids].sort((a, b) => (childAges[b.id] ?? 0) - (childAges[a.id] ?? 0))[0].id;
  plan.lawyerFixApplied = true;
  return 'Lawyer applied her fixes: children equalized, minors trust-protected, heir named. Shares still total exactly 100%.';
}

export interface LawyerLetter { subject: string; body: string; sender: string }

/** End-Week: lawyer finishes reading and writes to the inbox. */
export function processLawyerReview(plan: EstatePlan, absWeekNow: number, assets: EstateAsset[], estateValue: number, childAges: Record<string, number> = {}): LawyerLetter | null {
  if (plan.status !== 'SENT_TO_LAWYER') return null;
  if (absWeekNow <= (plan.lawyerSubmittedAbsWeek ?? absWeekNow)) return null; // 2–5 days = this week passes
  const lawyer = FAMILY_LAWYERS.find((l) => l.id === plan.selectedLawyerId) || FAMILY_LAWYERS[0];
  const issues = findDiscrepancies(plan, assets, estateValue, childAges);
  plan.lawyerDiscrepancies = issues;
  if (issues.length) {
    plan.status = 'CORRECTIONS_PENDING';
    plan.lawyerReviewNotes = `${lawyer.name} found ${issues.length} discrepanc${issues.length === 1 ? 'y' : 'ies'} — see your inbox. Ignore them, or let her fix the will.`;
    return {
      sender: lawyer.name,
      subject: `📜 Your will — ${issues.length} thing${issues.length === 1 ? '' : 's'} to check before I approve it`,
      body: `Dear client,\n\nI have read your will (${plan.lawyerReviewDays || 3} days, as promised). Before I can approve it, check these discrepancies:\n\n${issues.map((i, n) => `${n + 1}. ${i}`).join('\n')}\n\nOpen Estate Planning: you may IGNORE my notes and proceed as written (dispute risk stays higher), or tell me to GO AHEAD and I will fix the will for you. After that, you Accept the Will and it is finalized.\n\n— ${lawyer.name}, ${lawyer.firm}`,
    };
  }
  plan.status = 'LAWYER_REVIEWED';
  plan.lawyerReviewNotes = `${lawyer.name} approved the will clean — Accept it to finalize.`;
  return {
    sender: lawyer.name,
    subject: '📜 Your will is approved — accept it to finalize',
    body: `Dear client,\n\nI have read your will (${plan.lawyerReviewDays || 3} days) and found no discrepancies. Shares total exactly 100% and the asset assignments hold together.\n\nOpen Estate Planning and press ACCEPT WILL — then it is finalized and sealed.\n\n— ${lawyer.name}, ${lawyer.firm}`,
  };
}

/** Player ignores the lawyer, or approves her fix. Either way → ready to Accept. */
export function resolveDiscrepancies(plan: EstatePlan, choice: 'ignore' | 'fix', childAges: Record<string, number> = {}): { success: boolean; message: string } {
  if (plan.status !== 'CORRECTIONS_PENDING') return { success: false, message: 'No lawyer corrections are pending.' };
  if (choice === 'fix') {
    const msg = applyLawyerFix(plan, childAges);
    plan.status = 'LAWYER_REVIEWED';
    plan.lawyerReviewNotes = 'Lawyer fixed the will and approved it — Accept it to finalize.';
    return { success: true, message: `⚖️ ${msg}` };
  }
  plan.discrepanciesIgnored = true;
  plan.status = 'LAWYER_REVIEWED';
  plan.lawyerReviewNotes = 'You ignored the lawyer’s notes and proceeded as written — dispute risk stays higher. Accept to finalize.';
  return { success: true, message: 'You told the lawyer to proceed as written. The will can now be accepted — dispute risk stays higher.' };
}

/** Accept Will = finalized, sealed, dynasty heir/shares synced by caller. */
export function acceptWill(plan: EstatePlan): { success: boolean; message: string } {
  if (plan.status !== 'LAWYER_REVIEWED') return { success: false, message: 'The family lawyer must review and approve the will before you can accept it.' };
  if (!sharesValid(plan.heirAllocations || [])) return { success: false, message: 'Shares no longer total 100% — send it back to the lawyer.' };
  plan.status = 'OFFICIALLY_REGISTERED';
  plan.willCreated = true;
  plan.willFinalized = true;
  return { success: true, message: '👑 WILL FINALIZED & SEALED. Heir, shares and asset assignments are locked — probate fight avoided.' };
}

/** Probate outlook: registered will + trust = fast & cheap; neither = slow & dear. */
export function probateOutlook(plan: EstatePlan, estateValue: number) {
  const registered = plan.status === 'OFFICIALLY_REGISTERED';
  const trust = plan.trustFundBalance || 0;
  const weeks = registered ? (trust > 0 ? 2 : 6) : 26;
  const costPct = registered ? (trust > 0 ? 0.01 : 0.03) : 0.1;
  return { weeks, cost: Math.round(Math.max(0, estateValue) * costPct), costPct: costPct * 100, registered, trustShield: trust > 0 };
}
