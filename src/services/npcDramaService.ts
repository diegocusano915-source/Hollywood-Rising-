/**
 * NPC DRAMA ENGINE — weekly story arcs caused ONLY by real game state.
 *
 * Doctrine (same as socials/box office/awards rebuilds):
 * - No arc exists unless a real cause exists in the save: a hot rival, a
 *   booked co-star + partner, two real studios, an active scandal, a real
 *   partner milestone, a real awards snub, a signed agent/manager, a real
 *   premiere/gala moment. Quiet career = quiet week. Nothing is invented:
 *   names, films, studios and numbers all come from the snapshot.
 * - Arcs run 2-4 weeks with a cliffhanger each week and a player choice
 *   with consequences (no perfect answer). Ignoring a choice is itself a
 *   choice: heat rises and the press writes the story for you.
 * - Three meters — Fans / Industry / Press (0-100) — move from choices and
 *   resolutions, and feed real systems via returned effects: fans, fame XP,
 *   public reputation, industry respect, partner affection, box-office buzz
 *   on the film actually in cinemas, awards momentum (sequel leverage),
 *   social follower drift, and honest money (PR costs / gala fees).
 * - Deterministic seeded RNG per (week, cause): re-processing the same week
 *   is idempotent and never double-fires.
 */
import { scaleFameXp } from './fameService';

export type DramaKind =
  | 'rival_feud'
  | 'costar_rumor'
  | 'studio_war'
  | 'scandal_chain'
  | 'npc_life'
  | 'casting_snub'
  | 'mentor'
  | 'gala';

export interface DramaChoice {
  id: string;
  label: string;
  hint: string;
}

export interface DramaArc {
  id: string;
  kind: DramaKind;
  title: string;
  npcName: string;
  /** The real save-state fact that caused this arc. */
  cause: string;
  stage: number; // 1..totalWeeks
  totalWeeks: number; // 2-4
  startWeek: number;
  startYear: number;
  heat: number; // 0-100
  cliffhanger: string;
  pendingChoice?: { options: DramaChoice[]; deadlineWeek: number };
  choicesMade: string[];
  history: string[];
  resolved?: boolean;
  outcome?: string;
}

export interface DramaMeters { fans: number; industry: number; press: number; }

export interface DramaState {
  arcs: DramaArc[];
  meters: DramaMeters;
  lastProcessedKey: string; // `${year}-${week}` idempotency guard
  cooldownUntilKey: number; // absolute week index before a new arc may start
  seenCauses: string[];
}

export interface DramaSnapshot {
  week: number;
  year: number;
  playerName: string;
  fans: number;
  fameXp: number;
  publicReputation: number; // 0-100
  industryRespect: number; // 0-100
  moviesCompleted: number;
  awardsWon: number;
  rivals: Array<{ name: string; heatLevel?: string; rivalryScore?: number; resolved?: boolean }>;
  partner?: { name: string; stage: string; affection: number } | null;
  booked: Array<{ title: string; studio?: string; coStars?: string[]; status?: string; hypeScore?: number }>;
  released: Array<{ title: string; studio?: string; worldwideGross: number; budget?: number; inCinemas: boolean; awardsNominated?: number; awardsWon: number }>;
  activeScandals: Array<{ title: string; severity: string }>;
  agentName?: string | null;
  managerName?: string | null;
  socialFollowers: number;
}

export interface DramaEffects {
  fansDelta: number;
  fameXpDelta: number;
  moneyDelta: number;
  publicRepDelta: number;
  industryDelta: number;
  partnerAffectionDelta: number;
  /** Buzz applied to the film actually in cinemas (audience-rating nudge). */
  boxOfficeBuzzDelta: number;
  /** Awards momentum -> sequel leverage. */
  awardsMomentumDelta: number;
  /** Fractional drift applied across real social followers, e.g. 0.01 = +1%. */
  socialDriftPct: number;
}

export interface DramaWeekResult {
  state: DramaState;
  headlines: string[];
  inbox: Array<{ subject: string; body: string }>;
  effects: DramaEffects;
  startedArc?: DramaArc;
  resolvedArc?: DramaArc;
}

const zeroEffects = (): DramaEffects => ({
  fansDelta: 0, fameXpDelta: 0, moneyDelta: 0, publicRepDelta: 0,
  industryDelta: 0, partnerAffectionDelta: 0, boxOfficeBuzzDelta: 0,
  awardsMomentumDelta: 0, socialDriftPct: 0,
});

export function emptyDramaState(): DramaState {
  return { arcs: [], meters: { fans: 50, industry: 50, press: 50 }, lastProcessedKey: '', cooldownUntilKey: 0, seenCauses: [] };
}

export function ensureDramaState(raw: any): DramaState {
  const base = emptyDramaState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    arcs: Array.isArray(raw.arcs) ? raw.arcs : [],
    meters: {
      fans: clamp(raw.meters?.fans ?? 50), industry: clamp(raw.meters?.industry ?? 50), press: clamp(raw.meters?.press ?? 50),
    },
    lastProcessedKey: raw.lastProcessedKey || '',
    cooldownUntilKey: raw.cooldownUntilKey || 0,
    seenCauses: Array.isArray(raw.seenCauses) ? raw.seenCauses.slice(-40) : [],
  };
}

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const absWeek = (week: number, year: number) => year * 52 + week;

/** Deterministic RNG so the same week+cause always rolls the same way. */
export function seededRng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return ((h >>> 0) % 100000) / 100000; };
}

interface Trigger { kind: DramaKind; npcName: string; cause: string; title: string; heat: number; }

/** Every trigger is a real fact from the snapshot — or it does not exist. */
export function findTriggers(s: DramaSnapshot): Trigger[] {
  const out: Trigger[] = [];
  const hotRival = s.rivals.find((r) => !r.resolved && ((r.rivalryScore || 0) >= 40 || ['Feud', 'Arch Rival', 'Legendary Rival'].includes(r.heatLevel || '')));
  if (hotRival) out.push({
    kind: 'rival_feud', npcName: hotRival.name, heat: Math.min(95, 45 + (hotRival.rivalryScore || 40) / 2),
    cause: `Your feud with ${hotRival.name} is at ${hotRival.heatLevel || 'Feud'} heat`,
    title: `${hotRival.name} vs ${s.playerName}: the feud goes public`,
  });

  const filming = s.booked.find((b) => (b.coStars || []).length > 0);
  if (filming && s.partner) out.push({
    kind: 'costar_rumor', npcName: filming.coStars![0], heat: 55,
    cause: `You are filming "${filming.title}" with ${filming.coStars![0]} while with ${s.partner.name}`,
    title: `Set photos spark ${s.playerName} / ${filming.coStars![0]} rumors`,
  });

  const studios = Array.from(new Set([...s.booked.map((b) => b.studio), ...s.released.map((r) => r.studio)].filter(Boolean))) as string[];
  if (studios.length >= 2 && s.moviesCompleted >= 2) out.push({
    kind: 'studio_war', npcName: studios[1], heat: 50,
    cause: `${studios[0]} and ${studios[1]} both have you on their slate`,
    title: `${studios[0]} and ${studios[1]} fight over ${s.playerName}'s next move`,
  });

  const scandal = s.activeScandals[0];
  if (scandal) out.push({
    kind: 'scandal_chain', npcName: 'The press', heat: scandal.severity === 'CRITICAL' ? 85 : 60,
    cause: `Active scandal: ${scandal.title} (${scandal.severity})`,
    title: `The ${scandal.title} story refuses to die`,
  });

  if (s.partner && ['Exclusive', 'Engaged', 'Married'].includes(s.partner.stage)) out.push({
    kind: 'npc_life', npcName: s.partner.name, heat: 40,
    cause: `You and ${s.partner.name} are ${s.partner.stage.toLowerCase()} — the public wants a piece of it`,
    title: `${s.partner.name} steps into the spotlight`,
  });

  const snub = s.released.find((r) => (r.awardsNominated || 0) > 0 && r.awardsWon === 0);
  if (snub) out.push({
    kind: 'casting_snub', npcName: 'Awards voters', heat: 45,
    cause: `"${snub.title}" was nominated ${snub.awardsNominated}x and won nothing`,
    title: `The "${snub.title}" snub becomes the story`,
  });

  const mentor = s.agentName || s.managerName;
  if (mentor && s.moviesCompleted >= 3) out.push({
    kind: 'mentor', npcName: mentor, heat: 42,
    cause: `${mentor} has guided you through ${s.moviesCompleted} films — and wants more say`,
    title: `${mentor} pushes ${s.playerName} toward a bigger, riskier move`,
  });

  const premiere = s.booked.find((b) => (b.hypeScore || 0) >= 60);
  if ((premiere || s.awardsWon > 0) && s.fans >= 10000) out.push({
    kind: 'gala', npcName: premiere ? premiere.title : 'Award season', heat: 48,
    cause: premiere ? `"${premiere.title}" hype is at ${Math.round(premiere.hypeScore || 0)}` : `You hold ${s.awardsWon} award(s) and every gala wants you`,
    title: premiere ? `The "${premiere.title}" premiere becomes a fashion war` : `Gala season puts ${s.playerName} on every carpet`,
  });

  return out;
}

const CHOICES: Record<DramaKind, DramaChoice[]> = {
  rival_feud: [
    { id: 'clapback', label: 'Clap back publicly', hint: 'Fans love it. Industry winces.' },
    { id: 'grace', label: 'Take the high road', hint: 'Press respects it. Rival may look small.' },
    { id: 'private', label: 'Call them privately', hint: 'Might end it — or leak.' },
  ],
  costar_rumor: [
    { id: 'deny', label: 'Deny it together', hint: 'Kills the story if believed.' },
    { id: 'ignore', label: 'Say nothing', hint: 'Partner hears silence too.' },
    { id: 'lean', label: 'Lean into the chemistry', hint: 'Great for the film. Hard at home.' },
  ],
  studio_war: [
    { id: 'loyal', label: 'Declare loyalty to one studio', hint: 'Trust up there, door closes elsewhere.' },
    { id: 'auction', label: 'Let them bid', hint: 'Money talks. Feelings get hurt.' },
    { id: 'delay', label: 'Delay the decision', hint: 'Both sides simmer.' },
  ],
  scandal_chain: [
    { id: 'apologize', label: 'Apologize on camera', hint: 'Costs pride, buys forgiveness.' },
    { id: 'fight', label: 'Fight the story', hint: 'Lawyers are not free.' },
    { id: 'wait', label: 'Wait it out', hint: 'The cycle may move on. Or dig.' },
  ],
  npc_life: [
    { id: 'protect', label: 'Shield their privacy', hint: 'Partner first, press second.' },
    { id: 'share', label: 'Share a little, on your terms', hint: 'Fans feel close. Boundaries blur.' },
    { id: 'brand', label: 'Build the power-couple brand', hint: 'Money and attention, real pressure.' },
  ],
  casting_snub: [
    { id: 'gracious', label: 'Congratulate the winners', hint: 'Class is remembered by voters.' },
    { id: 'campaign', label: 'Campaign harder next time', hint: 'Spend now, momentum later.' },
    { id: 'callout', label: 'Call out the snub', hint: 'Fans rally. Voters remember too.' },
  ],
  mentor: [
    { id: 'trust', label: 'Trust their call', hint: 'They got you here.' },
    { id: 'pushback', label: 'Push back on control', hint: 'Your career, your rules.' },
    { id: 'renegotiate', label: 'Renegotiate the deal', hint: 'Money and respect on the table.' },
  ],
  gala: [
    { id: 'statement', label: 'Make a fashion statement', hint: 'Best-dressed lists or worst.' },
    { id: 'classic', label: 'Play it classic', hint: 'Safe, elegant, forgettable?' },
    { id: 'skip', label: 'Skip the carpet', hint: 'Mystery — or a snub headline.' },
  ],
};

const CLIFFHANGERS: Record<DramaKind, string[]> = {
  rival_feud: ['{N} has booked a late-night interview. Nobody knows what they will say.', 'A fan account just posted a side-by-side timeline. It is spreading.', '{N}\'s team is reportedly shopping a tell-all.'],
  costar_rumor: ['A blurry dinner photo is circulating. It might not even be you.', '{N} liked a fan edit of the two of you. Then unliked it.', 'Your partner has seen the comments.'],
  studio_war: ['One studio just moved a release date. It is not a coincidence.', 'A trade paper is preparing a "bidding war" cover story.', 'Your agent got two calls in one hour.'],
  scandal_chain: ['A second outlet says it has documents.', 'A sponsor has asked for a "quiet conversation".', 'An old interview clip is being reposted out of context.'],
  npc_life: ['A magazine wants the exclusive. The offer is real money.', 'Fan accounts have chosen a ship name. It is trending.', 'Paparazzi found your regular coffee spot.'],
  casting_snub: ['A critics\' group is publishing its own ballot. You are on it.', 'Voters are being asked about the omission on record.', 'Your next role just became an awards narrative.'],
  mentor: ['They have a script. It is not the safe one.', 'Another client of theirs just fired them publicly.', 'Your contract conversation is coming due.'],
  gala: ['A rival stylist is claiming your look was copied.', 'Best-dressed voting closes this week.', 'The carpet cameras caught a moment everyone is replaying.'],
};

function applyMeter(state: DramaState, d: Partial<DramaMeters>) {
  state.meters.fans = clamp(state.meters.fans + (d.fans || 0));
  state.meters.industry = clamp(state.meters.industry + (d.industry || 0));
  state.meters.press = clamp(state.meters.press + (d.press || 0));
}

/** Choice consequences: every option wins something and risks something. */
export function resolveDramaChoice(stateIn: DramaState, arcId: string, choiceId: string, s: DramaSnapshot): { state: DramaState; effects: DramaEffects; message: string } {
  const state = ensureDramaState(JSON.parse(JSON.stringify(stateIn)));
  const effects = zeroEffects();
  const arc = state.arcs.find((a) => a.id === arcId && !a.resolved);
  if (!arc || !arc.pendingChoice) return { state, effects, message: 'That moment has passed.' };
  const choice = arc.pendingChoice.options.find((o) => o.id === choiceId);
  if (!choice) return { state, effects, message: 'Unknown choice.' };

  const rng = seededRng(`${arc.id}-${choiceId}-${s.year}-${s.week}`);
  const roll = rng();
  const fanBase = Math.max(0, s.fans);
  let message = '';

  switch (choiceId) {
    case 'clapback': case 'callout': case 'fight': case 'lean': case 'brand': case 'statement':
      applyMeter(state, { fans: 4, press: 3, industry: -3 });
      effects.fansDelta = Math.round(fanBase * 0.008); effects.socialDriftPct = 0.01;
      effects.fameXpDelta = scaleFameXp(60); arc.heat = clamp(arc.heat + 12); // loud choice, paid 12
      if (choiceId === 'fight') effects.moneyDelta = -Math.min(25000, Math.max(2000, Math.round(s.fans * 0.02)));
      if (choiceId === 'lean') effects.partnerAffectionDelta = -6;
      if (choiceId === 'brand') { effects.moneyDelta = Math.round(Math.min(100000, fanBase * 0.05)); effects.partnerAffectionDelta = -3; }
      message = roll > 0.35 ? 'The clip went everywhere — your fans are louder than ever.' : 'It landed badly with the trades, but your fans showed up.';
      break;
    case 'grace': case 'gracious': case 'classic': case 'protect': case 'loyal': case 'trust':
      applyMeter(state, { industry: 4, press: 2, fans: -1 });
      effects.industryDelta = 2; effects.publicRepDelta = 2; arc.heat = clamp(arc.heat - 15);
      if (choiceId === 'protect') effects.partnerAffectionDelta = 5;
      if (choiceId === 'gracious') effects.awardsMomentumDelta = 4;
      message = 'Classy. The industry noticed, even if the timeline wanted blood.';
      break;
    case 'private': case 'deny': case 'renegotiate': case 'share':
      applyMeter(state, { press: -2, industry: 2, fans: 1 });
      arc.heat = clamp(arc.heat - (roll > 0.4 ? 20 : -5));
      if (choiceId === 'deny') effects.partnerAffectionDelta = 3;
      if (choiceId === 'share') { effects.fansDelta = Math.round(fanBase * 0.004); effects.partnerAffectionDelta = 2; }
      message = roll > 0.4 ? 'Handled quietly. The temperature dropped.' : 'It leaked anyway — but your version is out there.';
      break;
    case 'auction': case 'campaign':
      applyMeter(state, { industry: -2, press: 3, fans: 2 });
      if (choiceId === 'auction') effects.moneyDelta = Math.round(Math.min(250000, Math.max(5000, fanBase * 0.1)));
      if (choiceId === 'campaign') { effects.moneyDelta = -Math.min(50000, Math.max(3000, Math.round(fanBase * 0.03))); effects.awardsMomentumDelta = 8; }
      arc.heat = clamp(arc.heat + 6);
      message = choiceId === 'auction' ? 'The bidding got serious. So did the egos.' : 'Your name is back in the conversation.';
      break;
    case 'apologize':
      applyMeter(state, { fans: 2, press: 4, industry: 1 });
      effects.publicRepDelta = 3; arc.heat = clamp(arc.heat - 18);
      message = 'The apology read as real. Forgiveness is trending.';
      break;
    default: // ignore / wait / delay / skip / pushback
      applyMeter(state, { press: -3, fans: -2, industry: choiceId === 'pushback' ? 1 : -1 });
      arc.heat = clamp(arc.heat + 8);
      if (choiceId === 'ignore') effects.partnerAffectionDelta = -4;
      message = 'Silence is a statement too — and everyone is interpreting it.';
  }

  if (s.released.some((r) => r.inCinemas)) effects.boxOfficeBuzzDelta = Math.round((state.meters.fans - 50) / 10);
  arc.choicesMade.push(choiceId);
  arc.history.push(`Week ${s.week}: ${choice.label} — ${message}`);
  arc.pendingChoice = undefined;
  return { state, effects, message };
}

/**
 * Weekly tick. Advances active arcs one stage, resolves finished ones,
 * and starts at most one new arc — only from a real trigger, only when
 * the previous drama has cooled (cooldown), never twice in one week.
 */
export function processDramaWeek(stateIn: DramaState, s: DramaSnapshot): DramaWeekResult {
  const state = ensureDramaState(JSON.parse(JSON.stringify(stateIn)));
  const effects = zeroEffects();
  const headlines: string[] = [];
  const inbox: DramaWeekResult['inbox'] = [];
  const key = `${s.year}-${s.week}`;
  if (state.lastProcessedKey === key) return { state, headlines, inbox, effects };
  state.lastProcessedKey = key;

  let resolvedArc: DramaArc | undefined;
  for (const arc of state.arcs.filter((a) => !a.resolved)) {
    // Ignored choice past deadline: the press writes it for you.
    if (arc.pendingChoice && s.week > arc.pendingChoice.deadlineWeek) {
      applyMeter(state, { press: -4, fans: -2 });
      arc.heat = clamp(arc.heat + 10);
      arc.history.push(`Week ${s.week}: You said nothing. The story grew anyway.`);
      arc.pendingChoice = undefined;
      headlines.push(`🗞️ ${arc.title} — silence is fueling it`);
    }
    arc.stage += 1;
    if (arc.stage > arc.totalWeeks) {
      arc.resolved = true;
      const score = state.meters.fans + state.meters.industry + state.meters.press - arc.heat;
      const won = score >= 110;
      arc.outcome = won
        ? `You came out of the ${arc.title.toLowerCase()} story stronger — fans, industry and press all moved your way.`
        : `The ${arc.title.toLowerCase()} story left a mark. The town remembers how it ended.`;
      applyMeter(state, won ? { fans: 3, industry: 2, press: 2 } : { fans: -3, press: -3 });
      effects.fansDelta += Math.round(s.fans * (won ? 0.01 : -0.008));
      effects.fameXpDelta += scaleFameXp(won ? 120 : 40); // resolution, paid 24/8
      effects.publicRepDelta += won ? 2 : -2;
      effects.socialDriftPct += won ? 0.008 : -0.006;
      if (s.released.some((r) => r.inCinemas)) effects.boxOfficeBuzzDelta += won ? 2 : -2;
      if (arc.kind === 'casting_snub' && won) effects.awardsMomentumDelta += 6;
      if (arc.kind === 'costar_rumor') effects.partnerAffectionDelta += won ? 3 : -5;
      resolvedArc = arc;
      state.cooldownUntilKey = absWeek(s.week, s.year) + 2;
      headlines.push(won ? `🏆 Drama resolved in your favor: ${arc.title}` : `📉 Drama fallout: ${arc.title}`);
      inbox.push({ subject: `🗞️ ${arc.title} — how it ended`, body: `${arc.outcome}\n\nCause: ${arc.cause}.\n${arc.history.join('\n')}` });
    } else {
      const rng = seededRng(`${arc.id}-stage-${arc.stage}`);
      const lines = CLIFFHANGERS[arc.kind];
      arc.cliffhanger = lines[Math.floor(rng() * lines.length)].replace('{N}', arc.npcName);
      if (!arc.pendingChoice && arc.stage < arc.totalWeeks) {
        arc.pendingChoice = { options: CHOICES[arc.kind], deadlineWeek: s.week + 1 };
      }
      headlines.push(`🔥 ${arc.title} (week ${arc.stage}/${arc.totalWeeks}) — ${arc.cliffhanger}`);
    }
  }

  // Start a new arc only from a real, unseen cause after cooldown.
  let startedArc: DramaArc | undefined;
  const active = state.arcs.some((a) => !a.resolved);
  if (!active && absWeek(s.week, s.year) >= state.cooldownUntilKey && s.fameXp >= 150) {
    const triggers = findTriggers(s).filter((t) => !state.seenCauses.includes(`${t.kind}:${t.npcName}`));
    if (triggers.length > 0) {
      const rng = seededRng(`drama-start-${key}`);
      // Not every eligible week ignites — roughly 2 in 3, so quiet weeks exist.
      if (rng() < 0.66) {
        const t = triggers[Math.floor(rng() * triggers.length)];
        startedArc = {
          id: `drama_${s.year}_${s.week}_${t.kind}`,
          kind: t.kind, title: t.title, npcName: t.npcName, cause: t.cause,
          stage: 1, totalWeeks: 2 + Math.floor(rng() * 3), // 2-4 weeks
          startWeek: s.week, startYear: s.year, heat: clamp(t.heat),
          cliffhanger: CLIFFHANGERS[t.kind][0].replace('{N}', t.npcName),
          pendingChoice: { options: CHOICES[t.kind], deadlineWeek: s.week + 1 },
          choicesMade: [], history: [`Week ${s.week}: ${t.cause}.`],
        };
        state.arcs = [startedArc, ...state.arcs].slice(0, 20);
        state.seenCauses = [...state.seenCauses, `${t.kind}:${t.npcName}`].slice(-40);
        headlines.push(`🎭 NEW DRAMA: ${t.title}`);
        inbox.push({
          subject: `🎭 ${t.title}`,
          body: `${t.cause}.\n\nThis story will run ${startedArc.totalWeeks} weeks. ${startedArc.cliffhanger}\n\nMake your move from the Home screen before next week — silence is also a choice.`,
        });
      }
    }
  }

  return { state, headlines, inbox, effects, startedArc, resolvedArc };
}

// ---- Persistence (own localStorage key, same pattern as other engines) ----
const KEY = 'hollywood_rising_npc_drama_v1';
export function loadDramaState(): DramaState {
  try { return ensureDramaState(JSON.parse(localStorage.getItem(KEY) || 'null')); }
  catch { return emptyDramaState(); }
}
export function saveDramaState(state: DramaState): void {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* offline save best-effort */ }
}
