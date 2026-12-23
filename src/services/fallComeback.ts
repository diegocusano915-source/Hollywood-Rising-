/**
 * FALL / COMEBACK ARCS — Roadmap 2, item 7.
 *
 * Careers do not move in straight lines. A real flop, a real scandal, a
 * real divorce or real debt can knock a working actor down — and the way
 * back is a story of its own: own it or hide, go quiet and work, let the
 * fans campaign, land the viral interview, prove it with the next film.
 *
 * Doctrine (Peter's rules):
 *  - A fall only starts from something that ACTUALLY happened in the
 *    save: a released film that lost money, an active MODERATE/CRITICAL
 *    scandal, a finalized divorce (ex with wasMarried memory), or debt
 *    that dwarfs cash. A Week-1 nobody has nothing to fall from, so no
 *    arc sprouts up for them.
 *  - Redemption is earned the same way: a real hit (gross >= 2.5x
 *    budget), a real award, a real viral interview (aftermath meter),
 *    a real fan base / fan club campaigning, debt actually cleared,
 *    reputation actually rebuilt. Choices move momentum; proof events
 *    move the verdict. No proof, no comeback headline.
 *  - Effects land on real state only: fans, fame XP, money (capped by
 *    cash on hand), public reputation, industry respect, partner
 *    affection, box-office buzz for films actually in cinemas, social
 *    follower drift. Nothing is invented.
 *  - Deterministic + idempotent per week, persisted, anti-repetition
 *    (trigger signatures benched, headline variants, cooldown between
 *    arcs, one active fall at a time — town can only watch one crash).
 */
import { scaleFameXp } from './fameService';

export type FallCauseKind = 'flop' | 'scandal' | 'divorce' | 'debt';
export type FallPhase = 'falling' | 'rockBottom' | 'climbing' | 'redeemed' | 'faded';

export const FALL_CAUSE_META: Record<FallCauseKind, { label: string; icon: string; tag: string }> = {
  flop: { label: 'Box-Office Flop', icon: '📉', tag: '#BoxOffice' },
  scandal: { label: 'Scandal', icon: '🔥', tag: '#Scandal' },
  divorce: { label: 'Divorce', icon: '💔', tag: '#HollywoodDivorce' },
  debt: { label: 'Debt Spiral', icon: '💸', tag: '#MoneyTrouble' },
};

export interface FallStage {
  index: number;
  title: string;
  prompt: string;
  status: 'done' | 'current' | 'upcoming';
  choiceId?: string;
  outcome?: string;
  deadlineWeek: number; // absWeek
}

export interface FallArc {
  id: string;
  causeKind: FallCauseKind;
  signature: string;
  title: string;
  cause: string;
  subject: string;
  phase: FallPhase;
  /** 0..100 — how deep the hole is. Falls deepen it, proof fills it. */
  depth: number;
  /** -100..100 — direction of travel this arc. */
  momentum: number;
  stageIndex: number;
  stages: FallStage[];
  startedAbsWeek: number;
  week: number;
  year: number;
  weeksInFall: number;
  peakFans: number;
  peakFameXp: number;
  proofEvents: string[];
  resolved: boolean;
  outcome?: string;
}

export interface FallState {
  version: 1;
  arc: FallArc | null;
  history: Array<{ id: string; causeKind: FallCauseKind; title: string; outcome: string; week: number; year: number }>;
  /** absWeek until which no new fall can start. */
  cooldownUntil: number;
  /** Trigger signatures already used, with the absWeek they fired. */
  usedSignatures: Record<string, number>;
  memory: Array<{ key: string; week: number; year: number; text: string }>;
  recentTexts: string[];
  lastProcessedKey: string;
  fallsSurvived: number;
  comebacks: number;
}

export interface FallSnapshot {
  week: number;
  year: number;
  playerName: string;
  fans: number;
  fameXp: number;
  money: number;
  debt: number;
  publicReputation: number;
  industryRespect: number;
  moviesCompleted: number;
  awardsWon: number;
  socialFollowers: number;
  partner: { name: string; stage: string; affection: number } | null;
  /** Finalized divorce: an ex whose memory says wasMarried. */
  divorce: { name: string; settlementPaid: number; breakupAbsWeek: number } | null;
  activeScandals: Array<{ title: string; severity: string }>;
  released: Array<{
    title: string; gross: number; budget: number; inCinemas: boolean;
    audienceRating: number; criticRating: number; awardsWon: number;
    releaseAbsWeek: number;
  }>;
  bookedCount: number;
  /** Latest interview aftermath, if any (real viral proof). */
  interview: { id: string; outlet: string; viralMeter: number; sentiment: string; absWeek: number } | null;
  fanClub: { members: number; loyalty: number } | null;
}

export interface FallEffects {
  fansDelta: number;
  fameXpDelta: number;
  moneyDelta: number;
  publicRepDelta: number;
  industryDelta: number;
  partnerAffectionDelta: number;
  boxOfficeBuzzDelta: number;
  socialDriftPct: number;
}

export const zeroFallEffects = (): FallEffects => ({
  fansDelta: 0, fameXpDelta: 0, moneyDelta: 0, publicRepDelta: 0,
  industryDelta: 0, partnerAffectionDelta: 0, boxOfficeBuzzDelta: 0, socialDriftPct: 0,
});

export interface FallWeekResult {
  state: FallState;
  headlines: string[];
  inbox: Array<{ subject: string; body: string }>;
  effects: FallEffects;
  started: boolean;
  resolvedNow: boolean;
}

const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
export const fallAbsWeek = (week: number, year: number) => year * 52 + week;

export function seededFallRng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return ((h >>> 0) % 100000) / 100000; };
}

// ---- State / migration -------------------------------------------------------
export function emptyFallState(): FallState {
  return {
    version: 1, arc: null, history: [], cooldownUntil: 0,
    usedSignatures: {}, memory: [], recentTexts: [],
    lastProcessedKey: '', fallsSurvived: 0, comebacks: 0,
  };
}

const CAUSES: FallCauseKind[] = ['flop', 'scandal', 'divorce', 'debt'];
const PHASES: FallPhase[] = ['falling', 'rockBottom', 'climbing', 'redeemed', 'faded'];

export function ensureFallState(raw: any): FallState {
  const base = emptyFallState();
  if (!raw || typeof raw !== 'object') return base;
  let arc: FallArc | null = null;
  const a = raw.arc;
  if (a && typeof a === 'object' && CAUSES.includes(a.causeKind) && Array.isArray(a.stages) && a.stages.length) {
    arc = {
      id: String(a.id || 'fall_arc'), causeKind: a.causeKind,
      signature: String(a.signature || ''), title: String(a.title || 'The Fall'),
      cause: String(a.cause || ''), subject: String(a.subject || ''),
      phase: PHASES.includes(a.phase) ? a.phase : 'falling',
      depth: clamp(Math.round(a.depth || 50), 0, 100),
      momentum: clamp(Math.round(a.momentum || 0), -100, 100),
      stageIndex: clamp(Math.round(a.stageIndex || 0), 0, a.stages.length - 1),
      stages: a.stages.slice(0, 5).map((s: any, i: number) => ({
        index: i, title: String(s?.title || `Stage ${i + 1}`),
        prompt: String(s?.prompt || ''),
        status: (['done', 'current', 'upcoming'].includes(s?.status) ? s.status : 'upcoming') as FallStage['status'],
        choiceId: s?.choiceId ? String(s.choiceId) : undefined,
        outcome: s?.outcome ? String(s.outcome) : undefined,
        deadlineWeek: Math.round(s?.deadlineWeek || 0),
      })),
      startedAbsWeek: Math.round(a.startedAbsWeek || 0),
      week: Math.round(a.week || 1), year: Math.round(a.year || 2026),
      weeksInFall: Math.max(0, Math.round(a.weeksInFall || 0)),
      peakFans: Math.max(0, Math.round(a.peakFans || 0)),
      peakFameXp: Math.max(0, Math.round(a.peakFameXp || 0)),
      proofEvents: (Array.isArray(a.proofEvents) ? a.proofEvents : []).map(String).slice(0, 12),
      resolved: !!a.resolved,
      outcome: a.outcome ? String(a.outcome) : undefined,
    };
  }
  return {
    version: 1, arc,
    history: (Array.isArray(raw.history) ? raw.history : []).filter((h: any) => h && h.title).slice(0, 20),
    cooldownUntil: Math.round(raw.cooldownUntil || 0),
    usedSignatures: (raw.usedSignatures && typeof raw.usedSignatures === 'object') ? raw.usedSignatures : {},
    memory: (Array.isArray(raw.memory) ? raw.memory : []).slice(0, 40),
    recentTexts: (Array.isArray(raw.recentTexts) ? raw.recentTexts : []).slice(0, 40),
    lastProcessedKey: typeof raw.lastProcessedKey === 'string' ? raw.lastProcessedKey : '',
    fallsSurvived: Math.max(0, Math.round(raw.fallsSurvived || 0)),
    comebacks: Math.max(0, Math.round(raw.comebacks || 0)),
  };
}

const KEY = 'hollywood_rising_fall_comeback_v1';
export function loadFallState(): FallState {
  try {
    const raw = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
    return ensureFallState(raw ? JSON.parse(raw) : null);
  } catch { return emptyFallState(); }
}
export function saveFallState(state: FallState): void {
  try { if (typeof localStorage !== 'undefined') localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* best-effort */ }
}

// ---- Trigger detection (real state only) -------------------------------------
export interface FallTrigger {
  kind: FallCauseKind;
  signature: string;
  subject: string;
  cause: string;
  severity: number; // 0..100
}

/** A career must exist before it can fall. */
export function hasCareerToLose(snap: FallSnapshot): boolean {
  return snap.fameXp >= 300 || snap.fans >= 10000 || snap.moviesCompleted >= 2;
}

export function detectFallTriggers(snap: FallSnapshot, abs: number): FallTrigger[] {
  const out: FallTrigger[] = [];
  if (!hasCareerToLose(snap)) return out;

  // Flop: most recent release lost serious money.
  const byRecency = [...snap.released].sort((x, y) => y.releaseAbsWeek - x.releaseAbsWeek);
  const latest = byRecency[0];
  if (latest && latest.budget > 0) {
    const ratio = latest.gross / latest.budget;
    const recent = latest.releaseAbsWeek > 0 && abs - latest.releaseAbsWeek <= 12;
    if (ratio < 0.8 && (recent || latest.inCinemas)) {
      out.push({
        kind: 'flop', subject: latest.title,
        signature: `flop:${latest.title}:${latest.releaseAbsWeek}`,
        cause: `"${latest.title}" grossed $${Math.round(latest.gross / 1e6)}M against a $${Math.round(latest.budget / 1e6)}M budget`,
        severity: clamp(Math.round(45 + (0.8 - ratio) * 70), 45, 95),
      });
    }
    // Flop streak: last two releases both lost money.
    const second = byRecency[1];
    if (second && second.budget > 0 && ratio < 1 && second.gross / second.budget < 1) {
      out.push({
        kind: 'flop', subject: latest.title,
        signature: `flopstreak:${latest.title}:${second.title}`,
        cause: `back-to-back money-losers — "${second.title}" then "${latest.title}"`,
        severity: 80,
      });
    }
  }

  // Scandal: only MODERATE/CRITICAL counts as a fall.
  const scandal = snap.activeScandals.find((s) => s.severity === 'CRITICAL')
    || snap.activeScandals.find((s) => s.severity === 'MODERATE');
  if (scandal) {
    out.push({
      kind: 'scandal', subject: scandal.title,
      signature: `scandal:${scandal.title}`,
      cause: `the ${scandal.severity.toLowerCase()} scandal "${scandal.title}" is eating every headline`,
      severity: scandal.severity === 'CRITICAL' ? 90 : 65,
    });
  }

  // Divorce: finalized recently (within ~6 months of game time).
  if (snap.divorce && abs - snap.divorce.breakupAbsWeek <= 26 && abs >= snap.divorce.breakupAbsWeek) {
    out.push({
      kind: 'divorce', subject: snap.divorce.name,
      signature: `divorce:${snap.divorce.name}:${snap.divorce.breakupAbsWeek}`,
      cause: `the divorce from ${snap.divorce.name} is final${snap.divorce.settlementPaid > 0 ? ` — $${snap.divorce.settlementPaid.toLocaleString()} settlement paid` : ''}`,
      severity: 70,
    });
  }

  // Debt: owing far more than you hold.
  if (snap.debt > 0 && snap.debt > Math.max(50000, snap.money * 2)) {
    out.push({
      kind: 'debt', subject: 'the creditors',
      signature: `debt:${Math.floor(snap.debt / 100000)}`,
      cause: `$${Math.round(snap.debt).toLocaleString()} of debt against $${Math.round(snap.money).toLocaleString()} cash`,
      severity: clamp(Math.round(50 + (snap.debt / Math.max(1, snap.money + snap.debt)) * 45), 50, 95),
    });
  }

  return out.sort((x, y) => y.severity - x.severity);
}

/** Proof the climb is real — only from events that actually happened. */
export function detectProofEvents(snap: FallSnapshot, arc: FallArc, abs: number): string[] {
  const proof: string[] = [];
  for (const m of snap.released) {
    if (m.releaseAbsWeek >= arc.startedAbsWeek && m.budget > 0 && m.gross / m.budget >= 2.5) {
      proof.push(`hit:"${m.title}" grossed ${(m.gross / m.budget).toFixed(1)}x its budget`);
    }
    if (m.releaseAbsWeek >= arc.startedAbsWeek && m.awardsWon > 0) {
      proof.push(`award:"${m.title}" won ${m.awardsWon} award${m.awardsWon === 1 ? '' : 's'}`);
    }
  }
  if (snap.interview && snap.interview.absWeek >= arc.startedAbsWeek
    && snap.interview.viralMeter >= 70 && snap.interview.sentiment === 'good') {
    proof.push(`viral:${snap.interview.outlet} interview went viral (${snap.interview.viralMeter}/100, good sentiment)`);
  }
  if (arc.causeKind === 'debt' && snap.debt <= Math.max(10000, snap.money * 0.5)) {
    proof.push('debtcleared:the debt is under control');
  }
  if (arc.causeKind === 'scandal' && snap.activeScandals.length === 0 && snap.publicReputation >= 55) {
    proof.push('reputation:scandal gone and public reputation rebuilt');
  }
  if (snap.fanClub && snap.fanClub.members >= 100 && snap.fanClub.loyalty >= 65) {
    proof.push(`fancampaign:${snap.fanClub.members.toLocaleString()} fan-club members campaigning (loyalty ${snap.fanClub.loyalty})`);
  }
  void abs;
  return [...new Set(proof)];
}

// ---- Choices -----------------------------------------------------------------
export interface FallChoice { id: string; label: string; hint: string }

export function fallChoices(arc: FallArc): FallChoice[] {
  const stage = arc.stages[arc.stageIndex];
  if (!stage || arc.resolved) return [];
  const byCause: Record<FallCauseKind, FallChoice[]> = {
    flop: [
      { id: 'own', label: 'Own the flop publicly', hint: 'Honesty wins press back, costs pride' },
      { id: 'quiet', label: 'Go quiet and work', hint: 'No statements — let the next role speak' },
      { id: 'fight', label: 'Blame the marketing', hint: 'Fans may rally, studios will remember' },
    ],
    scandal: [
      { id: 'own', label: 'Apologise properly', hint: 'Real apology, real consequences, real closure' },
      { id: 'quiet', label: 'Lay low', hint: 'Starve the story of oxygen' },
      { id: 'fight', label: 'Fight it head-on', hint: 'Lawyers and clapbacks — expensive, risky' },
    ],
    divorce: [
      { id: 'own', label: 'One classy statement', hint: 'Close the book in public, grieve in private' },
      { id: 'quiet', label: 'Say nothing, work', hint: 'Sets over statements' },
      { id: 'fight', label: 'Let the tabloids fight', hint: 'Attention now, reputation later' },
    ],
    debt: [
      { id: 'own', label: 'Face the numbers', hint: 'Sell, settle, restructure — painful, honest' },
      { id: 'quiet', label: 'Cut everything, grind', hint: 'Smaller life, steady payments' },
      { id: 'fight', label: 'Bet on one big payday', hint: 'Double down on the next role saving you' },
    ],
  };
  if (arc.stageIndex === arc.stages.length - 1) {
    return [
      { id: 'own', label: 'Tell the comeback story', hint: 'Documentary honesty — if proof exists, it lands' },
      { id: 'quiet', label: 'Let the work close it', hint: 'No victory lap, just the next premiere' },
      { id: 'fight', label: 'Name everyone who doubted', hint: 'Receipts tour — fans love it, industry winces' },
    ];
  }
  return byCause[arc.causeKind];
}

function choiceEffects(arc: FallArc, choiceId: string, snap: FallSnapshot): { effects: FallEffects; momentum: number; note: string } {
  const e = zeroFallEffects();
  const fanBase = Math.max(200, Math.round(snap.fans * 0.01));
  let momentum = 0; let note = '';
  if (choiceId === 'own') {
    momentum = 14; e.publicRepDelta = 3; e.industryDelta = 2;
    e.fansDelta = Math.round(fanBase * 0.6); e.socialDriftPct = 0.01;
    note = 'Honesty landed. Press softened, fans respected it.';
  } else if (choiceId === 'quiet') {
    momentum = 8; e.industryDelta = 3; e.publicRepDelta = 1;
    e.fansDelta = -Math.round(fanBase * 0.3);
    note = 'Silence starved the story. Industry noticed the discipline.';
  } else if (choiceId === 'fight') {
    momentum = -4; e.publicRepDelta = -3; e.industryDelta = -3;
    e.fansDelta = Math.round(fanBase * 1.2); e.socialDriftPct = 0.02;
    e.moneyDelta = -Math.min(Math.round(snap.money * 0.02), 25000);
    note = 'The fight fed the fans and annoyed everyone who signs cheques.';
  }
  return { effects: e, momentum, note };
}

export function resolveFallChoice(
  prev: FallState, choiceId: string, snap: FallSnapshot,
): { state: FallState; effects: FallEffects; message: string } {
  const state = ensureFallState(JSON.parse(JSON.stringify(prev)));
  const arc = state.arc;
  if (!arc || arc.resolved) return { state, effects: zeroFallEffects(), message: 'No fall arc is running.' };
  const stage = arc.stages[arc.stageIndex];
  if (!stage || stage.choiceId) return { state, effects: zeroFallEffects(), message: 'Already decided this stage — End Week to move on.' };
  const { effects, momentum, note } = choiceEffects(arc, choiceId, snap);
  stage.choiceId = choiceId;
  stage.outcome = note;
  arc.momentum = clamp(arc.momentum + momentum, -100, 100);
  arc.depth = clamp(arc.depth - Math.round(momentum / 2), 0, 100);
  return { state, effects, message: note };
}

// ---- Arc creation --------------------------------------------------------------
const STAGE_TITLES = ['The Fall', 'Rock Bottom', 'The Work Begins', 'Proof or Pretence', 'The Verdict'];
const STAGE_PROMPTS: Record<FallCauseKind, string[]> = {
  flop: [
    'The numbers are public and brutal. How do you face the first week?',
    'Offers slow. Jokes land. What is the posture at the bottom?',
    'The only way back is work nobody can argue with. Choose the grind.',
    'Town is watching for proof, not promises. How do you show it?',
    'The story gets its ending this week. How do you close it?',
  ],
  scandal: [
    'Every headline has your name in it. First move?',
    'Sponsors pause, friends go quiet. How do you sit in it?',
    'Rebuilding trust is slow work. Where do you start?',
    'One good week is not redemption. What proves change?',
    'The scandal chapter closes — or follows you. Close it how?',
  ],
  divorce: [
    'Papers signed, cameras outside. What does the public get?',
    'The house is quieter and the bills are not. How do you cope?',
    'Work as medicine, or work as hiding? Choose.',
    'New chapter needs evidence. What does yours look like?',
    'People will retell this divorce forever. Your version?',
  ],
  debt: [
    'Creditors call more than casting does. First move?',
    'Lifestyle or solvency — pick one, honestly.',
    'Every cheque now has a destination. How do you earn?',
    'Banks want proof, not plans. Show them what?',
    'Debt story ends one way or another. Which ending?',
  ],
};

const FALL_HEADLINES: Record<FallCauseKind, string[]> = {
  flop: ['{name} in freefall after {subject} bombs', 'From bankable to box-office poison? {name} faces the fall'],
  scandal: ['{name} engulfed: scandal drags a career down', 'How far can {name} fall? Town watches the spiral'],
  divorce: ['{name} divorce final — career wobbles as life resets', 'Heartbreak and headlines: {name} at rock bottom?'],
  debt: ['{name} drowning in debt, town whispers bankruptcy', 'The money ran out: {name} fights creditors and cameras'],
};
const CLIMB_HEADLINES = [
  'Is {name} back? The comeback nobody scheduled',
  '{name} clawing back — town starts to believe again',
  'Redemption arc: {name} refuses to stay down',
];
const REDEEMED_HEADLINES = [
  'COMEBACK COMPLETE: {name} is back, and the town knows it',
  '{name} wrote the ending themselves — redemption sealed',
];
const FADED_HEADLINES = [
  '{name} fades: the fall nobody could reverse',
  'Whatever happened to {name}? A cautionary tale settles in',
];

function pickFresh(rng: () => number, pool: string[], recent: string[], name: string, subject: string): string {
  const filled = pool.map((t) => t.replace('{name}', name).replace('{subject}', subject));
  const fresh = filled.filter((t) => !recent.includes(t));
  const list = fresh.length ? fresh : filled;
  return list[Math.floor(rng() * list.length) % list.length];
}

function createArc(trigger: FallTrigger, snap: FallSnapshot, abs: number): FallArc {
  const meta = FALL_CAUSE_META[trigger.kind];
  return {
    id: `fall_${abs}_${trigger.kind}`,
    causeKind: trigger.kind,
    signature: trigger.signature,
    title: `${meta.icon} The Fall — ${meta.label}`,
    cause: trigger.cause,
    subject: trigger.subject,
    phase: 'falling',
    depth: trigger.severity,
    momentum: -20,
    stageIndex: 0,
    stages: STAGE_TITLES.map((title, i) => ({
      index: i, title, prompt: STAGE_PROMPTS[trigger.kind][i],
      status: i === 0 ? 'current' as const : 'upcoming' as const,
      deadlineWeek: abs + i + 1,
    })),
    startedAbsWeek: abs,
    week: snap.week, year: snap.year,
    weeksInFall: 0,
    peakFans: snap.fans, peakFameXp: snap.fameXp,
    proofEvents: [],
    resolved: false,
  };
}

// ---- Weekly tick ---------------------------------------------------------------
export function processFallWeek(prev: FallState, snap: FallSnapshot): FallWeekResult {
  const state = ensureFallState(JSON.parse(JSON.stringify(prev)));
  const key = `${snap.year}-${snap.week}`;
  const empty: FallWeekResult = { state, headlines: [], inbox: [], effects: zeroFallEffects(), started: false, resolvedNow: false };
  if (state.lastProcessedKey === key) return empty;
  const abs = fallAbsWeek(snap.week, snap.year);
  const rng = seededFallRng(`fall:${snap.year}:${snap.week}:${snap.playerName}`);
  const headlines: string[] = [];
  const inbox: Array<{ subject: string; body: string }> = [];
  const effects = zeroFallEffects();
  let started = false; let resolvedNow = false;

  // Start a new fall only from a real trigger, off cooldown, signature fresh.
  if (!state.arc || state.arc.resolved) {
    state.arc = state.arc?.resolved ? state.arc : null;
    if (abs >= state.cooldownUntil) {
      const trigger = detectFallTriggers(snap, abs)
        .find((t) => !(t.signature in state.usedSignatures) || abs - state.usedSignatures[t.signature] > 52);
      if (trigger) {
        state.arc = createArc(trigger, snap, abs);
        state.usedSignatures[trigger.signature] = abs;
        started = true;
        const headline = pickFresh(rng, FALL_HEADLINES[trigger.kind], state.recentTexts, snap.playerName, trigger.subject);
        headlines.push(headline);
        inbox.push({
          subject: `${FALL_CAUSE_META[trigger.kind].icon} The fall begins — ${FALL_CAUSE_META[trigger.kind].label}`,
          body: `${headline}\n\nCause: ${trigger.cause}.\n\nThis is a 5-week arc on Home: face it, survive rock bottom, do the work, prove it, close it. Choices move momentum — only real proof (a hit, an award, a viral interview, fans campaigning, debt cleared) seals a comeback.`,
        });
        // The fall itself bites: fans drift, reputation dips — scaled, capped.
        effects.fansDelta -= Math.round(snap.fans * 0.02);
        effects.publicRepDelta -= 3;
        effects.industryDelta -= 2;
        effects.socialDriftPct -= 0.015;
      }
    }
  }

  const arc = state.arc;
  if (arc && !arc.resolved && !started) {
    arc.weeksInFall += 1;
    const stage = arc.stages[arc.stageIndex];

    // Ignored deadline escalates.
    if (stage && !stage.choiceId && abs > stage.deadlineWeek) {
      stage.choiceId = 'ignored';
      stage.outcome = 'Silence decided. The story wrote itself, unkindly.';
      arc.momentum = clamp(arc.momentum - 12, -100, 100);
      arc.depth = clamp(arc.depth + 8, 0, 100);
      effects.publicRepDelta -= 2;
      effects.fansDelta -= Math.round(snap.fans * 0.01);
      headlines.push(`${snap.playerName} says nothing — and the fall deepens`);
    }

    // Real proof fills the hole; real ongoing damage deepens it.
    const proof = detectProofEvents(snap, arc, abs).filter((p) => !arc.proofEvents.includes(p));
    for (const p of proof) {
      arc.proofEvents.push(p);
      arc.momentum = clamp(arc.momentum + 22, -100, 100);
      arc.depth = clamp(arc.depth - 24, 0, 100);
      headlines.push(pickFresh(rng, CLIMB_HEADLINES, state.recentTexts, snap.playerName, arc.subject));
      inbox.push({
        subject: '🌅 Proof, not promises',
        body: `Real proof landed: ${p.split(':').slice(1).join(':')}.\n\nMomentum ${arc.momentum > 0 ? '+' : ''}${arc.momentum}, depth down to ${arc.depth}/100. Keep going — the verdict stage decides the ending.`,
      });
      effects.fansDelta += Math.round(Math.max(300, snap.fans * 0.015));
      effects.fameXpDelta += scaleFameXp(40); // proof, paid 8
      effects.publicRepDelta += 3;
      effects.industryDelta += 3;
      effects.socialDriftPct += 0.02;
      if (snap.released.some((m) => m.inCinemas)) effects.boxOfficeBuzzDelta += 2;
    }

    // Fan campaign: a real, loyal base pushes weekly while you climb.
    if (snap.fanClub && snap.fanClub.members >= 100 && snap.fanClub.loyalty >= 65 && arc.phase !== 'falling') {
      arc.momentum = clamp(arc.momentum + 5, -100, 100);
      arc.depth = clamp(arc.depth - 4, 0, 100);
    }

    // Advance stage weekly once decided (or ignored).
    if (stage && stage.choiceId) {
      stage.status = 'done';
      if (arc.stageIndex < arc.stages.length - 1) {
        arc.stageIndex += 1;
        arc.stages[arc.stageIndex].status = 'current';
        arc.stages[arc.stageIndex].deadlineWeek = abs + 1;
      }
    }

    // Phase from depth/momentum/proof.
    arc.phase = arc.depth >= 75 && arc.momentum < 0 ? 'rockBottom'
      : arc.momentum > 10 || arc.proofEvents.length > 0 ? 'climbing'
      : 'falling';

    // Verdict: final stage decided, or depth filled by proof, or 10 weeks down.
    const finalStage = arc.stages[arc.stages.length - 1];
    const verdictReady = (arc.stageIndex === arc.stages.length - 1 && !!finalStage.choiceId)
      || arc.depth <= 10 || arc.weeksInFall >= 10;
    if (verdictReady) {
      const redeemed = arc.proofEvents.length > 0 && arc.momentum >= 0;
      arc.resolved = true;
      arc.phase = redeemed ? 'redeemed' : 'faded';
      arc.outcome = redeemed
        ? `Comeback sealed after ${arc.weeksInFall} weeks — proof: ${arc.proofEvents.map((p) => p.split(':').slice(1).join(':')).join('; ')}.`
        : `The fall settled after ${arc.weeksInFall} weeks with no proof strong enough to reverse it. The town moved on — for now.`;
      resolvedNow = true;
      state.fallsSurvived += 1;
      if (redeemed) state.comebacks += 1;
      state.cooldownUntil = abs + 12;
      state.history.unshift({
        id: arc.id, causeKind: arc.causeKind, title: arc.title,
        outcome: arc.outcome, week: snap.week, year: snap.year,
      });
      state.history = state.history.slice(0, 20);
      state.memory.unshift({
        key: `fall:${arc.id}`, week: snap.week, year: snap.year,
        text: redeemed
          ? `${snap.playerName} survived the ${FALL_CAUSE_META[arc.causeKind].label.toLowerCase()} and came back (W${snap.week} ${snap.year}).`
          : `${snap.playerName}'s ${FALL_CAUSE_META[arc.causeKind].label.toLowerCase()} fall faded without a comeback (W${snap.week} ${snap.year}).`,
      });
      const headline = pickFresh(rng, redeemed ? REDEEMED_HEADLINES : FADED_HEADLINES, state.recentTexts, snap.playerName, arc.subject);
      headlines.push(headline);
      inbox.push({
        subject: redeemed ? '🏆 Comeback complete' : '🌫️ The fall settles',
        body: `${headline}\n\n${arc.outcome}\n\nFalls survived: ${state.fallsSurvived} · Comebacks: ${state.comebacks}.`,
      });
      if (redeemed) {
        effects.fansDelta += Math.round(Math.max(1000, snap.fans * 0.03));
        effects.fameXpDelta += scaleFameXp(120); // redeemed, paid 24
        effects.publicRepDelta += 5;
        effects.industryDelta += 5;
        effects.socialDriftPct += 0.03;
        if (snap.partner) effects.partnerAffectionDelta += 4;
      } else {
        effects.fansDelta -= Math.round(snap.fans * 0.015);
        effects.publicRepDelta -= 2;
        effects.industryDelta -= 2;
      }
    }
  }

  // Money never goes below what the player actually holds.
  if (effects.moneyDelta < 0) effects.moneyDelta = Math.max(effects.moneyDelta, -Math.max(0, snap.money));
  state.memory = state.memory.slice(0, 40);
  state.recentTexts = [...headlines, ...state.recentTexts].slice(0, 40);
  state.lastProcessedKey = key;
  return { state, headlines, inbox, effects, started, resolvedNow };
}

/** Home spotlight: active arc, else the most recent resolved one. */
export function spotlightFall(state: FallState): FallArc | null {
  return state.arc;
}

export const FALL_PHASE_META: Record<FallPhase, { label: string; icon: string }> = {
  falling: { label: 'Falling', icon: '📉' },
  rockBottom: { label: 'Rock Bottom', icon: '🕳️' },
  climbing: { label: 'Climbing Back', icon: '🧗' },
  redeemed: { label: 'Redeemed', icon: '🏆' },
  faded: { label: 'Faded', icon: '🌫️' },
};
