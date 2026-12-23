/**
 * CASTING REALISTIC ENGINE (Hollywood Rising)
 *
 * Peter's rules, encoded:
 *  - NO FAKE DATA / NO INVENTED READS. Every reason string references a
 *    number that was actually computed here (fit, acting vs the bar, a
 *    rival's real score). Nobody "loved your table read" unless a table
 *    read exists in the save — and this engine has no such input, so it
 *    never claims one.
 *  - RIVALS ARE REAL. A rival with a better score books the role; the
 *    player does not win by being the player.
 *  - REQUIRED ACTING IS CAPPED. The old uncapped fame/5-style bar locked
 *    famous players out of roles forever. Here the bar tops out at 85
 *    (acting can reach 100), and a beginner can always reach Background.
 *  - MONEY IS HONEST. Union scale is a floor, the quote is the quote,
 *    flops decay it, hits raise it, the budget caps what a production
 *    can actually pay, and an agent's negotiation bonus is wired in —
 *    not decorative.
 *  - NEGOTIATION IS NOT INVERTED. Accepting the studio's own offer
 *    always works, even at zero leverage. Leverage buys movement
 *    *above* the offer; it is never required to take the offer itself.
 *
 * Pure + offline + deterministic (seeded RNG imported from the X
 * engine) so simulation tests can prove rival-wins, typecasting,
 * salary ordering, walkaways and shoot conflicts.
 */
import { seededRng } from './twitterRealisticService';

// ------------------------------------------------------------------ types
export interface CastingPlayer {
  name: string;
  /** 0-100. */
  acting: number;
  /** Genre -> 0-100 aptitude, e.g. { Drama: 80, Comedy: 35 }. */
  talents?: Record<string, number>;
  fameXp: number;
  /** Established Lead quote in dollars, if the player has one. */
  quote?: number;
  pastRoles?: Array<{
    genre: string;
    roleType: string;
    gross?: number;
    budget?: number;
  }>;
  union?: boolean;
  recentFlops?: number;
  recentHits?: number;
}

export interface CastingProject {
  id: string;
  title: string;
  genre: string;
  budget: number;
  roleType: 'Lead' | 'Principal' | 'Supporting' | 'Background' | string;
  characterAge?: [number, number];
  playerAge?: number;
  /** Explicit acting bar; derived from budget/role when omitted. */
  requiredActing?: number;
  shootStartWeek: number;
  shootWeeks: number;
  /** 0-100, optional colour for how hard the studio's bar is. */
  studioPower?: number;
  /** 0-100. A demanding director raises the acting bar slightly. */
  directorQuality?: number;
  franchise?: boolean;
  /** Industry Cycles (Roadmap 2.5): genre demand / strike / AI delta. */
  industryDelta?: number;
  industryNote?: string;
}

export interface Rival {
  name: string;
  acting: number;
  fameXp: number;
  /** Their character fit for this role, 0-100 (computed by caller). */
  fit: number;
}

export interface Agent {
  name: string;
  tier: 1 | 2 | 3 | 4;
  /**
   * Negotiation strength. Accepted as a fraction (0.12 = +12%) or as
   * percent points (12 = +12%); capped at +35% either way.
   */
  negotiationBonus: number;
  /** Lead-flow stat, 0-100. Adds up to +4 pitches per 4 weeks. */
  leadFlow: number;
  specialtyGenre?: string;
}

export type PipelineStage =
  | 'submission' | 'shortlist' | 'callback' | 'offer' | 'booked' | 'rejected';

export interface RivalScore { name: string; score: number }

export interface SubmissionResult {
  /** Furthest stage the PLAYER reached: rejected|shortlist|callback|offer. */
  stage: 'rejected' | 'shortlist' | 'callback' | 'offer';
  playerScore: number;
  rivalScores: RivalScore[];
  /**
   * Who books the role once the offer stage resolves: the highest
   * scorer, if anyone was offer-worthy. A rival who outscores the
   * player books it — including when the player fell out earlier.
   * Null when nobody reached offer standard.
   */
  winner: string | null;
  rivalBooked: boolean;
  playerOffer: boolean;
  fit: number;
  requiredActing: number;
  /** Softmax over the actual scores — derived, never clamped to a fake band. */
  oddsPct: number;
  reasons: string[];
}

export interface PipelineResult {
  stage: PipelineStage;
  previousStage: PipelineStage;
  playerScore: number;
  rivalScores: RivalScore[];
  winner: string | null;
  fit: number;
  requiredActing: number;
  oddsPct: number;
  reasons: string[];
}

export interface NegotiationState {
  offerSalary: number;
  backendPercent: number;
  round: number;
  deadlineRounds: number;
  studioWalkedAway: boolean;
  memory: string[];
}

export interface NegotiationAsk { salary: number; backendPercent: number }

export interface NegotiationResult extends NegotiationState {
  /** The updated state, for callers that keep it nested. Same values as above. */
  state: NegotiationState;
  accepted: boolean;
  counterSalary: number;
  counterBackendPercent: number;
  reasons: string[];
}

// ---------------------------------------------------------------- helpers
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const round1 = (v: number) => Math.round(v * 10) / 10;
const round2 = (v: number) => Math.round(v * 100) / 100;
const eq = (a?: string, b?: string) =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** Agent bonus as a fraction, accepting 0.12 or 12, capped at +35%. */
export function agentBonusFraction(agent?: Agent | null): number {
  if (!agent) return 0;
  const raw = agent.negotiationBonus ?? 0;
  const frac = raw > 1 ? raw / 100 : raw;
  return clamp(frac + (clamp(agent.tier, 1, 4) - 1) * 0.02, 0, 0.35);
}

const ROLE_ORDER: Record<string, number> = {
  background: 0, supporting: 1, principal: 2, lead: 3,
};
const roleKey = (roleType: string) => (roleType || '').trim().toLowerCase();

// ------------------------------------------------------- required acting
/**
 * The acting bar for a role at a given fame level.
 *
 * FIX for the uncapped fame/5 bug: fame raises the bar only
 * logarithmically and the result is hard-capped at 85, so a maxed
 * actor (100) can always clear it. A beginner (fameXp 0) faces
 * Background 5 — reachable on day one.
 */
export function requiredActingFor(fameXp: number, roleType: string): number {
  const fame = clamp(Math.log10(1 + Math.max(0, fameXp || 0)), 0, 5); // 0..5
  const table: Record<string, { base: number; perFame: number }> = {
    background: { base: 5, perFame: 1 },
    supporting: { base: 20, perFame: 4 },
    principal: { base: 35, perFame: 6 },
    lead: { base: 45, perFame: 8 },
  };
  const t = table[roleKey(roleType)] ?? { base: 25, perFame: 5 };
  return Math.round(clamp(t.base + fame * t.perFame, t.base, 85));
}

/**
 * The bar THIS project actually sets. An explicit project bar wins;
 * otherwise budget + role set it (a $200M Lead is not a $200K Lead),
 * nudged by a demanding director. Always capped at 85.
 */
function projectRequiredActing(project: CastingProject): number {
  if (project.requiredActing != null) return clamp(Math.round(project.requiredActing), 0, 85);
  const budgetTier = clamp(Math.log10(Math.max(1, project.budget) / 1_000_000), -1, 2.3); // $100K..$200M
  const base: Record<string, number> = { background: 5, supporting: 22, principal: 38, lead: 48 };
  const b = base[roleKey(project.roleType)] ?? 30;
  const directorNudge = project.directorQuality != null
    ? clamp((project.directorQuality - 50) / 10, -3, 5) : 0;
  const studioNudge = project.studioPower != null
    ? clamp((project.studioPower - 50) / 20, -2, 3) : 0;
  return Math.round(clamp(b + budgetTier * 7 + directorNudge + studioNudge, 3, 85));
}

// ---------------------------------------------------------- character fit
/**
 * How right this player is for THIS character, 0-100.
 * Typecasting is real in both directions: proven success in the same
 * genre/role type helps (with diminishing returns), but a filmography
 * of nothing else eventually reads as one-note and is penalised.
 * Age is judged against the character's written age range.
 */
export function characterFit(player: CastingPlayer, project: CastingProject): number {
  let fit = 50;

  const talent = player.talents?.[project.genre]
    ?? Object.entries(player.talents ?? {}).find(([g]) => eq(g, project.genre))?.[1];
  if (talent != null) fit += (clamp(talent, 0, 100) - 50) * 0.3;
  fit += (clamp(player.acting, 0, 100) - 50) * 0.1;

  const past = player.pastRoles ?? [];
  const sameGenre = past.filter((r) => eq(r.genre, project.genre));
  const sameRole = past.filter((r) => eq(r.roleType, project.roleType));
  const isSuccess = (r: { gross?: number; budget?: number }) =>
    r.gross != null && r.budget != null && r.budget > 0 && r.gross >= r.budget * 1.5;
  const isFlop = (r: { gross?: number; budget?: number }) =>
    r.gross != null && r.budget != null && r.budget > 0 && r.gross < r.budget;

  // Proven in this genre: +8, +4, +2, then nothing more to prove.
  const genreWins = sameGenre.filter(isSuccess).length;
  fit += [0, 8, 12, 14][Math.min(genreWins, 3)];
  // Proven at this billing level: +5, +2.
  const roleWins = sameRole.filter(isSuccess).length;
  fit += [0, 5, 7][Math.min(roleWins, 2)];
  // Unproven same-genre work still counts a little; flops count against.
  fit += Math.min(3, Math.max(0, sameGenre.length - genreWins - sameGenre.filter(isFlop).length));
  fit -= Math.min(9, sameGenre.filter(isFlop).length * 3);

  // Over-typecasting: the 4th+ same-genre / 5th+ same-role credit
  // starts costing more than the familiarity earns.
  if (sameGenre.length >= 4) fit -= Math.min(18, (sameGenre.length - 3) * 4);
  if (sameRole.length >= 5) fit -= Math.min(12, (sameRole.length - 4) * 3);

  if (project.franchise && genreWins > 0) fit += 2;

  if (project.characterAge && project.playerAge != null) {
    const [lo, hi] = project.characterAge;
    const age = project.playerAge;
    if (age >= lo && age <= hi) {
      const mid = (lo + hi) / 2;
      const half = Math.max(1, (hi - lo) / 2);
      fit += 6 + 4 * (1 - Math.abs(age - mid) / half); // +6..+10, centre best
    } else {
      const dist = age < lo ? lo - age : age - hi;
      fit -= Math.min(30, dist * 2);
    }
  }

  return round1(clamp(fit, 0, 100));
}

// ----------------------------------------------------------------- salary
/** Union weekly scale by role (game dollars). The floor, not the offer. */
export const UNION_WEEKLY_FLOOR: Record<string, number> = {
  background: 1_500, supporting: 6_000, principal: 12_000, lead: 25_000,
};
const ROLE_QUOTE_MULT: Record<string, number> = {
  background: 0.08, supporting: 0.3, principal: 0.55, lead: 1,
};
/** Hard budget cap: no single salary eats more than this share. */
const ROLE_BUDGET_CAP_PCT: Record<string, number> = {
  background: 0.01, supporting: 0.04, principal: 0.08, lead: 0.15,
};

export function unionFloorFor(project: CastingProject, union: boolean): number {
  const weekly = UNION_WEEKLY_FLOOR[roleKey(project.roleType)] ?? 6_000;
  const weeks = Math.max(1, project.shootWeeks || 1);
  // Non-union work pays below scale; union scale is a hard floor.
  return Math.round(weekly * weeks * (union ? 1 : 0.4));
}

/** A quote for a player who has never established one. */
export function defaultQuoteFor(player: CastingPlayer): number {
  const fame = clamp(Math.log10(1 + Math.max(0, player.fameXp || 0)), 0, 5);
  return Math.round(3_000 * Math.pow(4, fame) * (0.6 + clamp(player.acting, 0, 100) / 125));
}

/**
 * What this production would actually pay this player for this role.
 * Quote x role multiplier, decayed by recent flops, raised by recent
 * hits, lifted by the agent's negotiation bonus, capped by the
 * budget share for the role, and never below union scale for a
 * union player. Lead > Principal > Supporting > Background holds
 * at every budget because multiplier, cap and floor all order alike.
 */
export function quoteSalary(
  player: CastingPlayer, project: CastingProject, agent?: Agent | null,
): number {
  const key = roleKey(project.roleType);
  const mult = ROLE_QUOTE_MULT[key] ?? 0.3;
  const capPct = ROLE_BUDGET_CAP_PCT[key] ?? 0.04;

  let salary = (player.quote ?? defaultQuoteFor(player)) * mult;
  salary *= Math.max(0.4, 1 - 0.12 * Math.max(0, player.recentFlops ?? 0));
  salary *= 1 + Math.min(0.6, 0.15 * Math.max(0, player.recentHits ?? 0));
  salary *= 1 + agentBonusFraction(agent);

  const budgetCap = Math.max(0, project.budget) * capPct;
  salary = Math.min(salary, budgetCap);
  salary = Math.max(salary, unionFloorFor(project, !!player.union));
  return Math.max(500, Math.round(salary));
}

/**
 * The quote after a release. A flop (gross under budget) decays it,
 * a hit raises it; break-even roughly holds. Returns the NEW quote.
 */
export function flopQuoteDecay(player: CastingPlayer, gross: number, budget: number): number {
  const base = player.quote ?? defaultQuoteFor(player);
  if (!(budget > 0)) return Math.round(base);
  const ratio = Math.max(0, gross) / budget;
  const factor =
    ratio < 0.25 ? 0.55 :
    ratio < 0.5 ? 0.7 :
    ratio < 1 ? 0.85 :
    ratio < 2 ? 1.02 :
    ratio < 3.5 ? 1.15 :
    ratio < 5 ? 1.3 : 1.45;
  return Math.max(500, Math.round(base * factor));
}

// ---------------------------------------------------------------- scoring
const fameScore = (fameXp: number) =>
  clamp(Math.log10(1 + Math.max(0, fameXp || 0)) / 5, 0, 1) * 100;
const actingScore = (acting: number, required: number) =>
  clamp(50 + (clamp(acting, 0, 100) - required) * 1.5, 0, 100);

function scoreFor(
  fit: number, acting: number, fameXp: number, required: number, noise: number,
): number {
  const raw =
    0.42 * clamp(fit, 0, 100) +
    0.36 * actingScore(acting, required) +
    0.22 * fameScore(fameXp);
  return round1(clamp(raw + noise, 0, 100));
}

const STAGE_THRESHOLDS = { shortlist: 35, callback: 50, offer: 65 } as const;

function evaluateCore(
  player: CastingPlayer, project: CastingProject, rivals: Rival[],
  agent: Agent | null | undefined, seed: number,
) {
  const fit = characterFit(player, project);
  const required = projectRequiredActing(project);
  const rng = seededRng(seed + hashStr(project.id || project.title));
  const noise = () => (rng() - 0.5) * 6; // ±3: a read varies, talent doesn't

  let playerScore = scoreFor(fit, player.acting, player.fameXp, required, noise());
  const specialtyMatch = !!agent?.specialtyGenre && eq(agent.specialtyGenre, project.genre);
  if (project.industryDelta) {
    playerScore = round1(clamp(playerScore + project.industryDelta, 0, 100));
  }
  if (agent) {
    // Access + specialty are real, small, and stated in the reasons.
    playerScore = round1(clamp(
      playerScore + (clamp(agent.tier, 1, 4) - 1) * 0.75 + (specialtyMatch ? 4 : 0), 0, 100));
  }
  const rivalScores: RivalScore[] = (rivals ?? []).map((r) => ({
    name: r.name,
    score: scoreFor(r.fit, r.acting, r.fameXp, required, noise()),
  }));

  // Odds are a softmax over the actual scores (temperature 8). A
  // runaway favourite honestly approaches 100; a coin flip reads ~50.
  const all = [playerScore, ...rivalScores.map((r) => r.score)];
  const max = Math.max(...all);
  const weights = all.map((s) => Math.exp((s - max) / 8));
  const oddsPct = rivalScores.length
    ? round2((weights[0] / weights.reduce((a, b) => a + b, 0)) * 100)
    : round2(100 / (1 + Math.exp(-(playerScore - STAGE_THRESHOLDS.offer) / 8)));

  const topRival = rivalScores.length
    ? rivalScores.reduce((a, b) => (b.score > a.score ? b : a)) : null;
  const winner = max >= STAGE_THRESHOLDS.offer
    ? (topRival && topRival.score > playerScore ? topRival.name : player.name)
    : null;

  const reasons: string[] = [
    `Character fit ${fit}/100 for ${project.genre} ${project.roleType}.`,
    `Acting ${player.acting} vs this production's bar of ${required}.`,
  ];
  const past = player.pastRoles ?? [];
  const sameGenre = past.filter((r) => eq(r.genre, project.genre)).length;
  if (sameGenre >= 4) reasons.push(
    `${sameGenre} past ${project.genre} roles: proven in the genre, but over-typecasting is now costing fit.`);
  else if (sameGenre > 0) reasons.push(
    `${sameGenre} past ${project.genre} role${sameGenre === 1 ? '' : 's'} on the reel.`);
  if (project.characterAge && project.playerAge != null) {
    const [lo, hi] = project.characterAge;
    reasons.push(project.playerAge >= lo && project.playerAge <= hi
      ? `Age ${project.playerAge} sits inside the character's ${lo}-${hi} range.`
      : `Age ${project.playerAge} is outside the character's ${lo}-${hi} range.`);
  }
  if (project.industryDelta) reasons.push(
    project.industryNote || `Industry cycle: ${project.genre} demand ${project.industryDelta > 0 ? '+' : ''}${project.industryDelta} submission score.`);
  if (specialtyMatch && agent) reasons.push(
    `${agent.name} specialises in ${agent.specialtyGenre}: +4 submission score.`);
  if (topRival) reasons.push(
    `Strongest rival ${topRival.name} scored ${topRival.score} vs your ${playerScore}.`);
  reasons.push(`Player score ${playerScore}/100; booking odds ${oddsPct}% from these scores.`);

  return { fit, required, playerScore, rivalScores, topRival, winner, oddsPct, reasons };
}

/**
 * One-shot evaluation of a submission: how far the player gets, who
 * books the role, and why — in numbers that were actually computed.
 */
export function evaluateSubmission(
  player: CastingPlayer, project: CastingProject, rivals: Rival[],
  agent?: Agent | null, seed = 1,
): SubmissionResult {
  const c = evaluateCore(player, project, rivals, agent, seed);
  const stage: SubmissionResult['stage'] =
    c.playerScore >= STAGE_THRESHOLDS.offer ? 'offer' :
    c.playerScore >= STAGE_THRESHOLDS.callback ? 'callback' :
    c.playerScore >= STAGE_THRESHOLDS.shortlist ? 'shortlist' : 'rejected';
  const reasons = [...c.reasons];
  if (stage === 'rejected') reasons.push(
    `Below the ${STAGE_THRESHOLDS.shortlist} shortlist line: rejected at submission.`);
  else if (stage !== 'offer') reasons.push(
    `Reached ${stage}; the offer line is ${STAGE_THRESHOLDS.offer}.`);
  if (c.winner && c.winner !== player.name) reasons.push(
    `${c.winner} outscored you and books the role.`);
  else if (c.winner === player.name) reasons.push(
    `Top score: the offer is yours to negotiate.`);
  return {
    stage,
    playerScore: c.playerScore,
    rivalScores: c.rivalScores,
    winner: c.winner,
    rivalBooked: !!c.winner && c.winner !== player.name,
    playerOffer: stage === 'offer' && c.winner === player.name,
    fit: c.fit,
    requiredActing: c.required,
    oddsPct: c.oddsPct,
    reasons,
  };
}

/**
 * Advance one pipeline step:
 * submission -> shortlist -> callback -> offer -> booked, or rejected
 * at any gate. At the offer gate the highest scorer books: if a rival
 * beats the player there, the rival books and the player is rejected.
 * Terminal stages (booked/rejected) stay put.
 */
export function advancePipeline(
  stage: PipelineStage, player: CastingPlayer, project: CastingProject,
  rivals: Rival[], agent?: Agent | null, seed = 1,
): PipelineResult {
  const previousStage = stage;
  const c = evaluateCore(player, project, rivals, agent, seed + hashStr(stage));
  const reasons = [...c.reasons];
  let next: PipelineStage;
  let winner: string | null = null;

  switch (stage) {
    case 'booked':
    case 'rejected':
      next = stage;
      winner = stage === 'booked' ? player.name : c.winner;
      reasons.push(`Already ${stage}: no further movement.`);
      break;
    case 'submission':
      next = c.playerScore >= STAGE_THRESHOLDS.shortlist ? 'shortlist' : 'rejected';
      reasons.push(next === 'shortlist'
        ? `Cleared the ${STAGE_THRESHOLDS.shortlist} shortlist line.`
        : `Below the ${STAGE_THRESHOLDS.shortlist} shortlist line: rejected.`);
      break;
    case 'shortlist':
      next = c.playerScore >= STAGE_THRESHOLDS.callback ? 'callback' : 'rejected';
      reasons.push(next === 'callback'
        ? `Cleared the ${STAGE_THRESHOLDS.callback} callback line.`
        : `Below the ${STAGE_THRESHOLDS.callback} callback line: cut from the shortlist.`);
      break;
    case 'callback':
      next = c.playerScore >= STAGE_THRESHOLDS.offer ? 'offer' : 'rejected';
      reasons.push(next === 'offer'
        ? `Cleared the ${STAGE_THRESHOLDS.offer} offer line.`
        : `Below the ${STAGE_THRESHOLDS.offer} offer line: no offer.`);
      break;
    case 'offer':
      winner = c.winner;
      if (winner === player.name) {
        next = 'booked';
        reasons.push(`Top score at the offer stage: booked.`);
      } else {
        next = 'rejected';
        reasons.push(winner
          ? `${winner} beat your ${c.playerScore} at the offer stage and books the role.`
          : `Nobody reached offer standard; the role stays uncast.`);
      }
      break;
    default:
      next = 'rejected';
      reasons.push(`Unknown stage "${stage}": treated as rejected.`);
  }

  return {
    stage: next, previousStage, playerScore: c.playerScore,
    rivalScores: c.rivalScores, winner, fit: c.fit,
    requiredActing: c.required, oddsPct: c.oddsPct, reasons,
  };
}

// ------------------------------------------------------------- negotiation
/**
 * One negotiation round.
 *
 *  - Asking for the studio's own offer (or less) is ACCEPTED at the
 *    offer terms at any leverage — including zero. (Fixes the old
 *    inverted logic that punished low-leverage acceptance.)
 *  - Above the offer, the studio counters toward the ask by a
 *    fraction driven by leverage + the agent's bonus, up to a
 *    willingness ceiling that also scales with leverage + agent.
 *  - An ask beyond what leverage can justify barely moves the studio,
 *    and once the deadline round is reached without an acceptable
 *    ask, the studio walks away. Every round is written to memory.
 */
export function negotiateRound(
  state: NegotiationState, ask: NegotiationAsk, leverage: number,
  agent?: Agent | null,
): NegotiationResult {
  const lev = clamp(leverage || 0, 0, 100);
  const bonus = agentBonusFraction(agent);
  const memory = [...(state.memory ?? [])];
  const finish = (
    next: NegotiationState, accepted: boolean, reasons: string[],
  ): NegotiationResult => ({
    ...next, state: next, accepted,
    counterSalary: next.offerSalary, counterBackendPercent: next.backendPercent,
    reasons,
  });

  if (state.studioWalkedAway) {
    return finish({ ...state, memory }, false,
      ['The studio already walked away; this negotiation is over.']);
  }

  const round = Math.max(1, state.round || 1);
  const deadline = Math.max(1, state.deadlineRounds || 1);
  const offer = Math.max(0, state.offerSalary);
  const offerBackend = Math.max(0, state.backendPercent);

  // Accepting their own offer always works. Leverage is irrelevant.
  if (ask.salary <= offer && ask.backendPercent <= offerBackend) {
    memory.push(
      `Round ${round}: accepted the studio offer of $${offer.toLocaleString()} + ${offerBackend}% backend.`);
    return finish(
      { offerSalary: offer, backendPercent: offerBackend, round, deadlineRounds: deadline, studioWalkedAway: false, memory },
      true,
      [`Ask met the studio's own offer; accepted at $${offer.toLocaleString()} + ${offerBackend}% backend (leverage ${lev} not required to accept).`]);
  }

  // What the studio can be pushed to, given leverage + agent.
  const willingSalary = offer * (1.05 + (lev / 100) * 0.6 + bonus);
  const willingBackend = Math.min(20, offerBackend + lev / 20 + bonus * 10);
  const askRatio = offer > 0 ? ask.salary / offer : Infinity;
  const justifiableRatio = 1.5 + lev / 50 + bonus; // 1.5x at 0 leverage, ~3.85x maxed
  const unreasonable = askRatio > justifiableRatio || ask.backendPercent > 20;

  // An ask inside the willingness ceiling closes the deal.
  if (ask.salary <= willingSalary && ask.backendPercent <= willingBackend) {
    const salary = Math.round(Math.max(ask.salary, offer));
    const backend = round1(Math.max(ask.backendPercent, offerBackend));
    memory.push(
      `Round ${round}: studio accepted $${salary.toLocaleString()} + ${backend}% backend (leverage ${lev}${agent ? `, agent ${agent.name}` : ''}).`);
    return finish(
      { offerSalary: salary, backendPercent: backend, round, deadlineRounds: deadline, studioWalkedAway: false, memory },
      true,
      [`Ask was inside what leverage ${lev}${agent ? ` + ${agent.name}` : ''} can justify; accepted.`]);
  }

  // Deadline reached with no acceptable ask: they walk.
  if (round >= deadline) {
    memory.push(
      `Round ${round}: deadline hit with ask $${Math.round(ask.salary).toLocaleString()} still above the studio ceiling $${Math.round(willingSalary).toLocaleString()}; studio walked away.`);
    return finish(
      { offerSalary: offer, backendPercent: offerBackend, round, deadlineRounds: deadline, studioWalkedAway: true, memory },
      false,
      [unreasonable
        ? `Ask was ${round1(askRatio)}x the offer at leverage ${lev} — beyond justifiable — and the deadline passed: studio walked away.`
        : `Deadline round ${deadline} reached without agreement: studio walked away.`]);
  }

  // Otherwise counter toward the ask. Unreasonable asks barely move them.
  const moveFraction = unreasonable
    ? 0.05
    : clamp(0.15 + 0.5 * (lev / 100) + bonus, 0.05, 0.85);
  const counterSalary = Math.round(Math.min(
    willingSalary, offer + Math.max(0, ask.salary - offer) * moveFraction));
  const counterBackend = round1(Math.min(
    willingBackend,
    offerBackend + Math.max(0, ask.backendPercent - offerBackend) * moveFraction));
  memory.push(
    `Round ${round}: ask $${Math.round(ask.salary).toLocaleString()} + ${ask.backendPercent}% backend; studio countered $${counterSalary.toLocaleString()} + ${counterBackend}% (leverage ${lev}${agent ? `, agent ${agent.name}` : ''}).`);
  return finish(
    { offerSalary: counterSalary, backendPercent: counterBackend, round: round + 1, deadlineRounds: deadline, studioWalkedAway: false, memory },
    false,
    [unreasonable
      ? `Ask ${round1(askRatio)}x the offer is beyond what leverage ${lev} justifies (${round1(justifiableRatio)}x); studio barely moved.`
      : `Studio moved ${Math.round(moveFraction * 100)}% of the way to the ask (leverage ${lev}${agent ? ` + agent bonus` : ''}).`,
     `${deadline - round} round${deadline - round === 1 ? '' : 's'} left before the deadline.`]);
}

// ------------------------------------------------------------ shoot dates
/**
 * Title of the existing booking whose shoot overlaps this project's
 * shoot, or null. Weeks are half-open [start, start+weeks): a shoot
 * ending the week another begins is not a conflict.
 */
export function shootConflict(
  bookings: Array<{ title: string; shootStartWeek: number; shootWeeks: number }>,
  project: CastingProject,
): string | null {
  const pStart = project.shootStartWeek;
  const pEnd = pStart + Math.max(0, project.shootWeeks);
  for (const b of bookings ?? []) {
    const bEnd = b.shootStartWeek + Math.max(0, b.shootWeeks);
    if (b.shootStartWeek < pEnd && pStart < bEnd) return b.title;
  }
  return null;
}

// ------------------------------------------------------------------ agent
/**
 * Pitches/leads an agent brings per 4 weeks. Tier is the driver
 * (2/4/7/11); the leadFlow stat adds up to +4 on top. A specialty
 * genre does not inflate the count — it pays off as the +4 score
 * bonus in evaluateSubmission when the genre matches.
 */
export function agentLeadFlow(agent: Agent): number {
  const tierBase: Record<number, number> = { 1: 2, 2: 4, 3: 7, 4: 11 };
  const base = tierBase[clamp(Math.round(agent.tier), 1, 4)] ?? 2;
  const statBonus = clamp(Math.floor(clamp(agent.leadFlow || 0, 0, 100) / 25), 0, 4);
  return base + statBonus;
}

export { ROLE_ORDER };
