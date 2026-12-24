/**
 * HOLLYWOOD RISING — Court (Roadmap 4 #11) ⚖️✨
 * Dramatic, engaging court in the World section, connected to the Law
 * Firm (court-ready case files can be taken to trial; law is not redone).
 * NPCs sue each other and the player; the player can sue actors,
 * actresses, directors and producers. Competitive NPC trial lawyers can
 * be hired per case. Trials DRAG 1–2 weeks: evidence and the jury swing
 * every End Week, media covers it, and the verdict can mean damages,
 * bail, probation — or jail. Cases about the player start once they are
 * making a name (500K fans) and land every 3–4 weeks, never weekly.
 */
import { generatePerson, seededRng } from './personGeneratorService';

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export const COURT_FAN_GATE = 500_000;
export const absWeekOf = (week: number, year: number) => year * 52 + week;

export type CourtCaseKind = 'NPC_VS_PLAYER' | 'PLAYER_VS_NPC' | 'NPC_VS_NPC' | 'CRIMINAL';
export type CourtStatus = 'FILED' | 'TRIAL' | 'VERDICT' | 'SETTLED' | 'APPEAL' | 'CLOSED';

export interface TrialLawyer {
  id: string; name: string; gender: 'Male' | 'Female'; portrait: string;
  tier: 'Smart' | 'Medium' | 'High' | 'Elite'; quality: number;
  retainer: number; wins: number; losses: number; style: string;
}

export interface CourtCase {
  id: string; kind: CourtCaseKind; claim: string; title: string;
  plaintiff: string; plaintiffRole: string; defendant: string; defendantRole: string;
  amount: number; status: CourtStatus;
  evidenceFor: number;      // evidence favouring the player side (or plaintiff in NPC cases)
  evidenceAgainst: number;
  juryLean: number;         // -100 (against player) .. +100 (for player)
  trialWeeksTotal: number;  // drags 1–2 weeks once in trial
  trialWeeksLeft: number;
  filedAbsWeek: number;
  lawyerId?: string; lawyerName?: string; lawyerQuality: number;
  opponentLawyerName: string; opponentLawyerQuality: number;
  bailAmount: number; bailPosted: boolean;
  countersuit: boolean; appealUsed: boolean;
  actedThisWeek?: number;   // absWeek of last player courtroom action
  verdict?: 'WON' | 'LOST' | 'SETTLED' | 'DISMISSED';
  sentence?: string; jailWeeks: number; probationWeeks: number;
  damagesPaid: number; damagesWon: number;
  notes: string[];
}

export interface CourtState {
  version: number;
  cases: CourtCase[];        // player cases
  docket: CourtCase[];       // NPC vs NPC (the living courtroom)
  headlines: string[];
  nextPlayerCaseAbsWeek: number;
  lastTickAbsWeek?: number;
  jailWeeksLeft: number; probationWeeksLeft: number;
  record: { won: number; lost: number; settled: number; jailed: number; appealsWon: number };
  lifetimeDamagesWon: number; lifetimeDamagesPaid: number;
}

const KEY = 'HR_COURT_V1';
export const emptyCourtState = (): CourtState => ({
  version: 1, cases: [], docket: [], headlines: [], nextPlayerCaseAbsWeek: 0,
  jailWeeksLeft: 0, probationWeeksLeft: 0,
  record: { won: 0, lost: 0, settled: 0, jailed: 0, appealsWon: 0 },
  lifetimeDamagesWon: 0, lifetimeDamagesPaid: 0,
});
export function loadCourtState(): CourtState {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyCourtState();
    const s = { ...emptyCourtState(), ...JSON.parse(raw) };
    s.record = { ...emptyCourtState().record, ...(s.record || {}) };
    return s;
  } catch { return emptyCourtState(); }
}
export function saveCourtState(s: CourtState) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}

/* ---------------- Competitive NPC trial lawyers ---------------- */
const LAWYER_STYLES = [
  'Courtroom shark — cross-examination specialist', 'Jury whisperer — closing arguments win cases',
  'Evidence machine — never loses a document fight', 'Media-savvy — tries the case in the press too',
  'Old-school barrister — judges respect the name', 'Young hotshot — aggressive, unpredictable',
];
export function trialLawyers(): TrialLawyer[] {
  const tiers: TrialLawyer['tier'][] = ['Smart', 'Smart', 'Medium', 'Medium', 'High', 'High', 'Elite', 'Elite'];
  return tiers.map((tier, i) => {
    const rng = seededRng(`court:lawyer:${i}`);
    const p = generatePerson({ rng });
    const quality = { Smart: 48, Medium: 66, High: 82, Elite: 94 }[tier] + Math.floor(rng() * 6);
    return {
      id: `trial_lawyer_${i}`, name: p.name, gender: p.gender as 'Male' | 'Female', portrait: p.avatar,
      tier, quality, retainer: Math.floor((tier === 'Elite' ? 250000 : tier === 'High' ? 120000 : tier === 'Medium' ? 50000 : 18000) * (0.85 + rng() * 0.4)),
      wins: 20 + i * 14 + Math.floor(rng() * 20), losses: 4 + Math.floor(rng() * 12),
      style: LAWYER_STYLES[i % LAWYER_STYLES.length],
    };
  });
}

/* ---------------- Claims & people ---------------- */
const CIVIL_CLAIMS = [
  'Defamation — damaging posts and interviews', 'Contract breach — walked away from a signed deal',
  'Stolen script / idea theft', 'Unpaid backend profits', 'Merch likeness used without permission',
  'On-set injury negligence', 'False endorsement claims', 'Poached cast & crew mid-production',
];
const CRIMINAL_CLAIMS = [
  'Reckless driving after a premiere party', 'Assault allegation from a paparazzi scuffle',
  'Tax fraud investigation', 'Public disturbance & property damage', 'DUI charge after an awards night',
];
const ROLES = ['Actor', 'Actress', 'Director', 'Producer', 'Studio Executive', 'Agent', 'Screenwriter', 'Stunt Performer'];

function npc(rng: () => number) {
  const p = generatePerson({ rng });
  return { name: p.name, role: ROLES[Math.floor(rng() * ROLES.length)] };
}

function makeCase(kind: CourtCaseKind, absWeek: number, playerName: string, fans: number, seed: string): CourtCase {
  const rng = seededRng(seed);
  const criminal = kind === 'CRIMINAL';
  const claim = criminal ? CRIMINAL_CLAIMS[Math.floor(rng() * CRIMINAL_CLAIMS.length)]
    : CIVIL_CLAIMS[Math.floor(rng() * CIVIL_CLAIMS.length)];
  const a = npc(rng); const b = npc(rng);
  const scale = clamp(fans / 500_000, 0.4, 40);
  const amount = Math.floor((120_000 + rng() * 900_000) * scale / 1000) * 1000;
  const opp = trialLawyers()[Math.floor(rng() * 8)];
  const base: CourtCase = {
    id: `court_${absWeek}_${Math.floor(rng() * 1e6)}`, kind, claim,
    title: '', plaintiff: '', plaintiffRole: '', defendant: '', defendantRole: '',
    amount, status: 'FILED',
    evidenceFor: 25 + Math.floor(rng() * 30), evidenceAgainst: 25 + Math.floor(rng() * 35),
    juryLean: Math.floor(rng() * 31) - 15,
    trialWeeksTotal: rng() < 0.5 ? 1 : 2, trialWeeksLeft: 0,
    filedAbsWeek: absWeek, lawyerQuality: 30,
    opponentLawyerName: opp.name, opponentLawyerQuality: opp.quality,
    bailAmount: criminal ? Math.floor(amount * 0.15) : 0, bailPosted: false,
    countersuit: false, appealUsed: false, jailWeeks: 0, probationWeeks: 0,
    damagesPaid: 0, damagesWon: 0, notes: [],
  };
  if (kind === 'NPC_VS_PLAYER') { base.plaintiff = a.name; base.plaintiffRole = a.role; base.defendant = playerName; base.defendantRole = 'You'; }
  else if (kind === 'PLAYER_VS_NPC') { base.plaintiff = playerName; base.plaintiffRole = 'You'; base.defendant = a.name; base.defendantRole = a.role; }
  else if (kind === 'CRIMINAL') { base.plaintiff = 'The State'; base.plaintiffRole = 'Prosecution'; base.defendant = playerName; base.defendantRole = 'You'; }
  else { base.plaintiff = a.name; base.plaintiffRole = a.role; base.defendant = b.name; base.defendantRole = b.role; }
  base.title = `${base.plaintiff} v. ${base.defendant}`;
  base.notes.push(`Filed: ${claim}. ${criminal ? `Bail set at $${base.bailAmount.toLocaleString()}.` : `$${amount.toLocaleString()} claimed.`}`);
  return base;
}

/** Player sues an actor / actress / director / producer. */
export function sueNpc(state: CourtState, absWeek: number, playerName: string, fans: number, money: number, targetSeed = '') {
  const active = state.cases.filter((c) => ['FILED', 'TRIAL', 'APPEAL'].includes(c.status)).length;
  if (active >= 3) return { ok: false, reason: 'Your legal plate is full — 3 live cases max. Finish one first.', cost: 0 };
  const filingFee = Math.floor(8000 + clamp(fans / 100, 0, 120000));
  if (money < filingFee) return { ok: false, reason: `Filing fee is $${filingFee.toLocaleString()} — not enough in the bank.`, cost: 0 };
  const c = makeCase('PLAYER_VS_NPC', absWeek, playerName, Math.max(fans, 200_000), `sue:${absWeek}:${targetSeed}:${state.cases.length}`);
  state.cases.unshift(c);
  return { ok: true, cost: filingFee, courtCase: c };
}

/** Take a Law Firm court-ready case file to trial (connected, not redone). */
export function takeCaseFileToCourt(state: CourtState, absWeek: number, playerName: string, fans: number, fileTitle: string, evidence: number, potentialRecovery: number) {
  if (state.cases.some((c) => (c.claim === fileTitle || c.title.includes(fileTitle)) && ['FILED', 'TRIAL'].includes(c.status)))
    return { ok: false, reason: 'That case file is already before the court.' };
  const c = makeCase('PLAYER_VS_NPC', absWeek, playerName, Math.max(fans, 200_000), `file:${fileTitle}:${absWeek}`);
  c.claim = fileTitle; c.evidenceFor = clamp(evidence, 10, 100);
  if (potentialRecovery > 0) c.amount = potentialRecovery;
  c.notes.push(`Brought from your Law Firm case files — evidence pack ${evidence}% ready.`);
  state.cases.unshift(c);
  return { ok: true, courtCase: c };
}

export function hireTrialLawyer(state: CourtState, caseId: string, lawyerId: string, money: number) {
  const c = state.cases.find((x) => x.id === caseId);
  const lawyer = trialLawyers().find((l) => l.id === lawyerId);
  if (!c || !lawyer) return { ok: false, reason: 'Case or lawyer not found.', cost: 0 };
  if (!['FILED', 'TRIAL', 'APPEAL'].includes(c.status)) return { ok: false, reason: 'That case is no longer live.', cost: 0 };
  if (money < lawyer.retainer) return { ok: false, reason: `${lawyer.name} wants a $${lawyer.retainer.toLocaleString()} retainer — not enough in the bank.`, cost: 0 };
  c.lawyerId = lawyer.id; c.lawyerName = lawyer.name; c.lawyerQuality = lawyer.quality;
  c.notes.push(`${lawyer.name} (${lawyer.tier}, ${lawyer.wins}W–${lawyer.losses}L) hired to fight this case.`);
  return { ok: true, cost: lawyer.retainer, lawyer };
}

export type CourtAction = 'EVIDENCE' | 'CROSS_EXAMINE' | 'WITNESS' | 'MEDIA' | 'SETTLE' | 'COUNTERSUE' | 'BAIL' | 'APPEAL';
export const COURT_ACTIONS: { id: CourtAction; label: string; icon: string; detail: string; cost: number }[] = [
  { id: 'EVIDENCE', label: 'Present Evidence', icon: '🕵️', detail: 'Drop the evidence pack on the jury.', cost: 15000 },
  { id: 'CROSS_EXAMINE', label: 'Cross-Examine', icon: '🎤', detail: 'Your lawyer tears into their witness. Risky, dramatic.', cost: 10000 },
  { id: 'WITNESS', label: 'Call a Star Witness', icon: '⭐', detail: 'A famous friend testifies for you.', cost: 40000 },
  { id: 'MEDIA', label: 'Media Statement', icon: '📰', detail: 'Win the headlines, sway public opinion.', cost: 5000 },
  { id: 'COUNTERSUE', label: 'Countersue', icon: '↩️', detail: 'Sue them right back — raises the stakes both ways.', cost: 25000 },
  { id: 'SETTLE', label: 'Offer Settlement', icon: '🤝', detail: 'Pay to make it go away before verdict.', cost: 0 },
];

export function courtAction(state: CourtState, caseId: string, action: CourtAction, absWeek: number, money: number, fans: number) {
  const c = state.cases.find((x) => x.id === caseId);
  if (!c) return { ok: false, reason: 'Case not found.', cost: 0, fanDelta: 0 };
  const rng = seededRng(`act:${c.id}:${action}:${absWeek}`);
  const lawyerEdge = (c.lawyerQuality - c.opponentLawyerQuality) / 100;

  if (action === 'BAIL') {
    if (c.kind !== 'CRIMINAL' || c.bailPosted) return { ok: false, reason: 'No bail to post on this case.', cost: 0, fanDelta: 0 };
    if (money < c.bailAmount) return { ok: false, reason: `Bail is $${c.bailAmount.toLocaleString()} — not enough in the bank.`, cost: 0, fanDelta: 0 };
    c.bailPosted = true; c.notes.push(`Bail posted ($${c.bailAmount.toLocaleString()}) — free until verdict.`);
    return { ok: true, cost: c.bailAmount, fanDelta: 0, message: 'Bail posted. You walk out of court a free star — for now.' };
  }
  if (action === 'APPEAL') {
    if (c.status !== 'VERDICT' || c.verdict !== 'LOST' || c.appealUsed)
      return { ok: false, reason: 'Appeals are for lost verdicts, once per case.', cost: 0, fanDelta: 0 };
    const cost = Math.floor(30000 + c.amount * 0.05);
    if (money < cost) return { ok: false, reason: `Appeal filing is $${cost.toLocaleString()}.`, cost: 0, fanDelta: 0 };
    c.appealUsed = true; c.status = 'APPEAL'; c.trialWeeksTotal = 1; c.trialWeeksLeft = 1;
    c.notes.push('Appeal filed — the higher court will rehear it next week.');
    return { ok: true, cost, fanDelta: 0, message: 'Appeal filed. One more week of drama.' };
  }
  if (!['FILED', 'TRIAL'].includes(c.status)) return { ok: false, reason: 'That case is no longer live.', cost: 0, fanDelta: 0 };
  if (c.actedThisWeek === absWeek) return { ok: false, reason: 'You already made your move in court this week — End Week to see it land.', cost: 0, fanDelta: 0 };

  if (action === 'SETTLE') {
    const settle = Math.floor(c.amount * (c.kind === 'PLAYER_VS_NPC' ? 0 : 0.55));
    if (c.kind === 'PLAYER_VS_NPC') {
      const payout = Math.floor(c.amount * 0.5);
      c.status = 'SETTLED'; c.verdict = 'SETTLED'; c.damagesWon = payout;
      state.record.settled++; state.lifetimeDamagesWon += payout;
      c.notes.push(`They settled — $${payout.toLocaleString()} paid to you.`);
      return { ok: true, cost: -payout, fanDelta: 0, message: `${c.defendant} settled for $${payout.toLocaleString()} — straight to your bank.` };
    }
    if (money < settle) return { ok: false, reason: `Settlement would cost $${settle.toLocaleString()}.`, cost: 0, fanDelta: 0 };
    c.status = 'SETTLED'; c.verdict = 'SETTLED'; c.damagesPaid = settle;
    state.record.settled++; state.lifetimeDamagesPaid += settle;
    c.notes.push(`Settled for $${settle.toLocaleString()} before verdict.`);
    return { ok: true, cost: settle, fanDelta: 0, message: `Settled for $${settle.toLocaleString()}. No verdict, no jail, headlines move on.` };
  }

  const meta = COURT_ACTIONS.find((a) => a.id === action)!;
  if (money < meta.cost) return { ok: false, reason: `${meta.label} costs $${meta.cost.toLocaleString()}.`, cost: 0, fanDelta: 0 };
  c.actedThisWeek = absWeek;
  let fanDelta = 0; let message = '';
  if (action === 'EVIDENCE') {
    const gain = Math.round(10 + rng() * 14 + lawyerEdge * 10);
    c.evidenceFor = clamp(c.evidenceFor + gain, 0, 100); c.juryLean = clamp(c.juryLean + Math.round(gain / 2), -100, 100);
    message = `Evidence lands hard — your pack is now ${c.evidenceFor}%, jury leaning your way.`;
  } else if (action === 'CROSS_EXAMINE') {
    if (rng() + lawyerEdge > 0.45) { c.evidenceAgainst = clamp(c.evidenceAgainst - 16, 0, 100); c.juryLean = clamp(c.juryLean + 14, -100, 100); message = 'Cross-examination destroys their witness — the courtroom gasps. Jury swings to you.'; }
    else { c.juryLean = clamp(c.juryLean - 12, -100, 100); message = 'Cross-examination backfires — their witness wins the room. Jury cools on you.'; }
  } else if (action === 'WITNESS') {
    c.juryLean = clamp(c.juryLean + 18, -100, 100); fanDelta = Math.floor(fans * 0.004) + 500;
    message = 'Your star witness charms the jury — and the cameras outside. Fans love the loyalty.';
  } else if (action === 'MEDIA') {
    c.juryLean = clamp(c.juryLean + 8, -100, 100); fanDelta = Math.floor(fans * 0.002) + 200;
    state.headlines.unshift(`📰 "${c.title}" — star speaks out on the courthouse steps.`);
    message = 'Headlines swing your way. Public opinion is a weapon.';
  } else if (action === 'COUNTERSUE') {
    if (c.countersuit) return { ok: false, reason: 'Countersuit already filed.', cost: 0, fanDelta: 0 };
    c.countersuit = true; c.amount = Math.floor(c.amount * 1.4); c.juryLean = clamp(c.juryLean + 6, -100, 100);
    message = 'Countersuit filed — now they have something to lose too. Stakes up 40%.';
  }
  c.notes.push(message);
  return { ok: true, cost: meta.cost, fanDelta, message };
}

/* ---------------- Weekly tick ---------------- */
export interface CourtTick { moneyDelta: number; fanDelta: number; energyDelta: number; messages: { sender: string; subject: string; body: string }[]; }

function verdictScore(c: CourtCase, rng: () => number) {
  return (c.evidenceFor - c.evidenceAgainst) + c.juryLean * 0.6
    + (c.lawyerQuality - c.opponentLawyerQuality) * 0.5 + (rng() * 36 - 18);
}

export function processCourtWeek(state: CourtState, ctx: { absWeek: number; playerName: string; fans: number; money: number }): CourtTick {
  const out: CourtTick = { moneyDelta: 0, fanDelta: 0, energyDelta: 0, messages: [] };
  if (state.lastTickAbsWeek === ctx.absWeek) return out;
  state.lastTickAbsWeek = ctx.absWeek;
  const rng = seededRng(`court:${ctx.absWeek}`);

  // Jail / probation run their course.
  if (state.jailWeeksLeft > 0) {
    state.jailWeeksLeft--; out.energyDelta -= 25;
    out.fanDelta -= Math.floor(ctx.fans * 0.01);
    out.messages.push({ sender: 'Hollywood Court', subject: state.jailWeeksLeft === 0 ? '🔓 Released — comeback starts now' : `🔒 Behind bars (${state.jailWeeksLeft} wk left)`,
      body: state.jailWeeksLeft === 0 ? 'You walk out to camera flashes. Fans are split, but a comeback story sells.' : 'Prison visits, tabloid covers, no premieres. Your team keeps the brand alive.' });
    if (state.jailWeeksLeft === 0) out.fanDelta += Math.floor(ctx.fans * 0.015) + 1000;
  } else if (state.probationWeeksLeft > 0) {
    state.probationWeeksLeft--;
    out.messages.push({ sender: 'Hollywood Court', subject: `📋 Probation check-in (${state.probationWeeksLeft} wk left)`, body: 'Community service done, officer satisfied. Stay clean and it ends quietly.' });
  }

  // NPC vs NPC docket: the courtroom lives even when you are nobody.
  if (state.docket.filter((c) => c.status === 'TRIAL').length < 3) {
    const npcCase = makeCase('NPC_VS_NPC', ctx.absWeek, ctx.playerName, Math.max(ctx.fans, 600_000), `docket:${ctx.absWeek}:${state.docket.length}`);
    npcCase.status = 'TRIAL'; npcCase.trialWeeksLeft = npcCase.trialWeeksTotal;
    state.docket.unshift(npcCase);
    state.headlines.unshift(`⚖️ ${npcCase.title} — ${npcCase.claim}. Trial opens.`);
  }
  for (const c of state.docket.filter((x) => x.status === 'TRIAL')) {
    c.trialWeeksLeft--;
    c.juryLean = clamp(c.juryLean + Math.floor(rng() * 41) - 20, -100, 100);
    if (c.trialWeeksLeft > 0) { state.headlines.unshift(`⚖️ ${c.title}: jury still out, evidence fight continues.`); continue; }
    const plaintiffWins = verdictScore(c, rng) > 0;
    c.status = 'CLOSED'; c.verdict = plaintiffWins ? 'WON' : 'LOST';
    const jailed = rng() < 0.18;
    c.sentence = jailed ? `${plaintiffWins ? c.defendant : c.plaintiff} sentenced — jail time` : `$${c.amount.toLocaleString()} damages ${plaintiffWins ? `to ${c.plaintiff}` : 'denied'}`;
    state.headlines.unshift(`🧑‍⚖️ VERDICT ${c.title}: ${c.sentence}.`);
  }
  state.docket = state.docket.slice(0, 24);

  // Cases about the player: from 500K fans, every 3–4 weeks, never weekly.
  if (ctx.fans >= COURT_FAN_GATE && state.jailWeeksLeft === 0) {
    if (!state.nextPlayerCaseAbsWeek) state.nextPlayerCaseAbsWeek = ctx.absWeek + 3 + Math.floor(rng() * 2);
    const live = state.cases.some((c) => ['FILED', 'TRIAL', 'APPEAL'].includes(c.status));
    if (ctx.absWeek >= state.nextPlayerCaseAbsWeek && !live) {
      const criminal = rng() < 0.3;
      const c = makeCase(criminal ? 'CRIMINAL' : 'NPC_VS_PLAYER', ctx.absWeek, ctx.playerName, ctx.fans, `player:${ctx.absWeek}`);
      state.cases.unshift(c);
      state.nextPlayerCaseAbsWeek = ctx.absWeek + 3 + Math.floor(rng() * 2);
      state.headlines.unshift(`🚨 ${c.title} — ${c.claim}.`);
      out.messages.push({ sender: 'Hollywood Court', subject: criminal ? `🚨 Charged: ${c.claim}` : `⚖️ You are being sued by ${c.plaintiff}`,
        body: `${c.claim}. ${criminal ? `Bail is $${c.bailAmount.toLocaleString()} — post it in World → Court or sit in jail until verdict.` : `$${c.amount.toLocaleString()} claimed.`} Hire a competitive trial lawyer in World → Court; the trial will drag 1–2 weeks of jury drama.` });
    }
  }

  // Player cases progress: FILED -> TRIAL (drags 1–2 weeks) -> VERDICT.
  for (const c of state.cases.filter((x) => ['FILED', 'TRIAL', 'APPEAL'].includes(x.status))) {
    if (c.status === 'FILED') {
      c.status = 'TRIAL'; c.trialWeeksLeft = c.trialWeeksTotal;
      state.headlines.unshift(`⚖️ Trial opens: ${c.title}. Jury seated, cameras outside.`);
      out.messages.push({ sender: 'Hollywood Court', subject: `⚖️ Trial opens: ${c.title}`, body: `The trial will drag ${c.trialWeeksTotal} week(s). Make one courtroom move per week — evidence, cross-examine, witness, media — before the jury decides.` });
      continue;
    }
    // Trial week: evidence & jury swing, opponent lawyer fights back.
    const swing = Math.round((c.lawyerQuality - c.opponentLawyerQuality) / 6 + (rng() * 24 - 12));
    c.juryLean = clamp(c.juryLean + swing, -100, 100);
    c.evidenceAgainst = clamp(c.evidenceAgainst + Math.round(rng() * 10), 0, 100);
    if (c.kind === 'CRIMINAL' && !c.bailPosted) { out.energyDelta -= 20; out.fanDelta -= Math.floor(ctx.fans * 0.008); }
    c.trialWeeksLeft--;
    if (c.trialWeeksLeft > 0) {
      const note = swing >= 0 ? 'Jury warming to your side as the trial drags on.' : 'Their lawyer is winning the room this week.';
      c.notes.push(note); state.headlines.unshift(`⚖️ ${c.title}: ${note}`);
      continue;
    }
    // Verdict.
    const score = verdictScore(c, rng);
    const won = score > 0;
    if (c.status === 'APPEAL') {
      if (won) {
        state.record.appealsWon++; state.record.lost = Math.max(0, state.record.lost - 1); state.record.won++;
        const refund = c.damagesPaid; out.moneyDelta += refund; state.lifetimeDamagesPaid -= refund; c.damagesPaid = 0;
        if (c.jailWeeks > 0) { state.jailWeeksLeft = 0; }
        c.status = 'CLOSED'; c.verdict = 'WON'; c.sentence = 'Appeal WON — verdict overturned';
        out.fanDelta += Math.floor(ctx.fans * 0.01) + 800;
        out.messages.push({ sender: 'Hollywood Court', subject: `🏆 Appeal won: ${c.title}`, body: `Overturned! ${refund ? `$${refund.toLocaleString()} refunded to your bank. ` : ''}Fans celebrate outside the courthouse.` });
      } else {
        c.status = 'CLOSED'; c.sentence = 'Appeal denied — verdict stands';
        out.messages.push({ sender: 'Hollywood Court', subject: `🧑‍⚖️ Appeal denied: ${c.title}`, body: 'The higher court upholds the verdict. The sentence stands.' });
      }
      state.headlines.unshift(`🧑‍⚖️ ${c.title}: ${c.sentence}.`);
      continue;
    }
    c.status = 'VERDICT'; c.verdict = won ? 'WON' : 'LOST';
    if (won) {
      state.record.won++;
      const payout = c.kind === 'PLAYER_VS_NPC' || c.countersuit ? Math.floor(c.amount * (c.countersuit ? 0.8 : 1)) : 0;
      if (payout > 0) { out.moneyDelta += payout; c.damagesWon = payout; state.lifetimeDamagesWon += payout; }
      if (c.bailPosted) out.moneyDelta += c.bailAmount;
      out.fanDelta += Math.floor(ctx.fans * 0.008) + 600;
      c.sentence = payout ? `Won $${payout.toLocaleString()} in damages` : 'Case dismissed — you walk free';
      out.messages.push({ sender: 'Hollywood Court', subject: `🏆 VERDICT: You win — ${c.title}`, body: `${c.sentence}. ${c.bailPosted ? 'Bail returned. ' : ''}The jury sided with you; headlines are golden.` });
    } else {
      state.record.lost++;
      if (c.kind === 'CRIMINAL') {
        const jail = score < -35 ? 2 + Math.floor(rng() * 3) : 0;
        if (jail > 0) {
          c.jailWeeks = jail; state.jailWeeksLeft = jail; state.record.jailed++;
          c.sentence = `Guilty — ${jail} weeks in jail`;
          out.fanDelta -= Math.floor(ctx.fans * 0.03);
        } else {
          c.probationWeeks = 6; state.probationWeeksLeft = 6;
          const fine = Math.floor(c.amount * 0.25); out.moneyDelta -= fine; c.damagesPaid = fine; state.lifetimeDamagesPaid += fine;
          c.sentence = `Guilty — probation 6 weeks + $${fine.toLocaleString()} fine`;
          out.fanDelta -= Math.floor(ctx.fans * 0.015);
        }
      } else if (c.kind === 'PLAYER_VS_NPC') {
        const costs = Math.floor(c.amount * 0.15); out.moneyDelta -= costs; c.damagesPaid = costs; state.lifetimeDamagesPaid += costs;
        c.sentence = `Lost — pay $${costs.toLocaleString()} in their legal costs`;
        out.fanDelta -= Math.floor(ctx.fans * 0.005);
      } else {
        const damages = c.amount; out.moneyDelta -= damages; c.damagesPaid = damages; state.lifetimeDamagesPaid += damages;
        c.sentence = `Lost — $${damages.toLocaleString()} damages to ${c.plaintiff}`;
        out.fanDelta -= Math.floor(ctx.fans * 0.01);
      }
      out.messages.push({ sender: 'Hollywood Court', subject: `🧑‍⚖️ VERDICT: You lose — ${c.title}`, body: `${c.sentence}. You may appeal once in World → Court (better lawyer, better odds).` });
    }
    state.headlines.unshift(`🧑‍⚖️ VERDICT ${c.title}: ${c.sentence}.`);
  }

  state.cases = state.cases.slice(0, 30);
  state.headlines = state.headlines.slice(0, 30);
  return out;
}
