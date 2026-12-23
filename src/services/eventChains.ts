/**
 * EVENT CHAINS — Roadmap 2, item 3.
 *
 * One real event, weeks of consequences. Where the Invisible Director
 * stages a single weekly decision, NPC Drama runs a 2-4 week arc, the
 * Interview Ecosystem owns the week after a clip, and Rival Race scores
 * five lanes — an Event Chain is the connective tissue BETWEEN them:
 * an interview clip spills into social, then a brand call, then your
 * partner, then the film in cinemas. A scandal escalates through press,
 * sponsors and the studio. A rival clash drags in followers and brands.
 *
 * Doctrine (Peter's rules):
 *  - A chain exists ONLY because a real fact in the save caused it: a
 *    completed interview aftermath, an active scandal, a hot rival /
 *    live race clash, a film booked or in cinemas, a real partner, an
 *    active brand deal, a real social following. A Week-1 nobody gets
 *    NO chain and Home says so honestly — nothing sprouts up.
 *  - It links systems, never duplicates them: if NPC Drama already owns
 *    the same scandal/rival/partner story this week, that trigger is
 *    benched here. Interview money/followers stay with the ecosystem;
 *    chain effects are the knock-on weeks after.
 *  - 4-5 stages, one per week, each in a different domain, each with a
 *    choice (amplify / steady / contain). Ignoring a stage past its
 *    deadline escalates heat and lets the story write itself.
 *  - Effects land on real systems: fans, fame XP, money (bank-visible,
 *    never spending cash the player does not have), public reputation,
 *    industry respect, partner affection, box-office buzz on the film
 *    actually in cinemas, and social follower drift.
 *  - Memory ledger + anti-repetition (signature bench 8 weeks, kind
 *    rotation), deterministic + idempotent per week, persisted.
 */
import { scaleFameXp } from './fameService';

export type ChainKind =
  | 'interview_fallout' | 'scandal_spiral' | 'rival_war' | 'film_campaign'
  | 'partner_spotlight' | 'brand_pressure' | 'social_moment';

export type ChainDomain =
  | 'Interview' | 'Scandal' | 'Rival' | 'Film' | 'Partner' | 'Brand' | 'Social' | 'Press' | 'Studio';

export interface ChainChoice { id: string; label: string; hint: string; }

export interface ChainStage {
  index: number;
  domain: ChainDomain;
  title: string;
  prompt: string;
  /** What this stage spills into next — shown as the chain's next link. */
  leadsTo: string;
  status: 'done' | 'current' | 'upcoming';
  deadlineWeek: number;
  deadlineYear: number;
  choiceId?: string;
  outcome?: string;
}

export interface EventChain {
  id: string;
  kind: ChainKind;
  title: string;
  /** The real save-state fact that caused this chain. */
  cause: string;
  signature: string;
  subject: string;
  domains: ChainDomain[];
  stages: ChainStage[];
  stageIndex: number;
  heat: number;      // 0-100 escalation
  momentum: number;  // -100..100, your choices vs the story
  startWeek: number;
  startYear: number;
  resolved?: boolean;
  outcome?: string;
  history: string[];
}

export interface ChainMemory { key: string; week: number; year: number; text: string; }

export interface EventChainState {
  version: 1;
  chains: EventChain[];
  memory: ChainMemory[];
  /** Anti-repetition: recent signatures with the abs week they started. */
  recentSignatures: Array<{ signature: string; absWeek: number }>;
  recentKinds: ChainKind[];
  lastProcessedKey: string;
  cooldownUntilAbsWeek: number;
  chainsCompleted: number;
}

export interface ChainSnapshot {
  week: number;
  year: number;
  playerName: string;
  fans: number;
  fameXp: number;
  money: number;
  publicReputation: number;
  industryRespect: number;
  socialFollowers: number;
  partner?: { name: string; stage: string; affection: number } | null;
  rivals: Array<{ name: string; heatLevel?: string; rivalryScore?: number; resolved?: boolean }>;
  /** Live Rival Race clash, if any (Roadmap 2.2) — read, never re-scored here. */
  raceClash?: { rivalName: string; title: string; sameWeekend?: boolean; pointsYou: number; pointsThem: number } | null;
  booked: Array<{ title: string; studio?: string; hypeScore?: number }>;
  released: Array<{ title: string; studio?: string; worldwideGross: number; budget?: number; inCinemas: boolean }>;
  activeScandals: Array<{ title: string; severity: string }>;
  /** Latest completed interview aftermath (ecosystem), if recent. */
  interview?: { id: string; outlet: string; anchorName: string; viralMeter: number; sentiment: string; week: number; year: number; brandName?: string } | null;
  activeBrands: Array<{ name: string; category?: string; weeklyPayment?: number }>;
  /** Kinds NPC Drama already owns this week — benched here to avoid duplication. */
  dramaKinds?: string[];
  /** Latest Invisible Director memory line, for callback flavour. */
  directorMemory?: string;
}

export interface ChainEffects {
  fansDelta: number;
  fameXpDelta: number;
  moneyDelta: number;
  publicRepDelta: number;
  industryDelta: number;
  partnerAffectionDelta: number;
  boxOfficeBuzzDelta: number;
  socialDriftPct: number;
}

export interface ChainWeekResult {
  state: EventChainState;
  headlines: string[];
  inbox: Array<{ subject: string; body: string }>;
  effects: ChainEffects;
  started?: EventChain;
  resolvedChain?: EventChain;
}

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(n)));
export const chainAbsWeek = (week: number, year: number) => year * 52 + week;
const zeroEffects = (): ChainEffects => ({
  fansDelta: 0, fameXpDelta: 0, moneyDelta: 0, publicRepDelta: 0,
  industryDelta: 0, partnerAffectionDelta: 0, boxOfficeBuzzDelta: 0, socialDriftPct: 0,
});

export function seededChainRng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return ((h >>> 0) % 100000) / 100000; };
}

// ---- State / migration -------------------------------------------------------
export function emptyChainState(): EventChainState {
  return {
    version: 1, chains: [], memory: [], recentSignatures: [], recentKinds: [],
    lastProcessedKey: '', cooldownUntilAbsWeek: 0, chainsCompleted: 0,
  };
}

/** Migrate/repair any legacy or partial shape without inventing chains. */
export function ensureChainState(raw: any): EventChainState {
  const base = emptyChainState();
  if (!raw || typeof raw !== 'object') return base;
  const chains: EventChain[] = (Array.isArray(raw.chains) ? raw.chains : [])
    .filter((c: any) => c && c.id && c.kind && Array.isArray(c.stages) && c.stages.length > 0)
    .map((c: any) => ({
      ...c,
      stageIndex: clamp(c.stageIndex || 0, 0, c.stages.length - 1),
      heat: clamp(c.heat ?? 50),
      momentum: clamp(c.momentum ?? 0, -100, 100),
      domains: Array.isArray(c.domains) ? c.domains : c.stages.map((s: any) => s.domain),
      history: Array.isArray(c.history) ? c.history.slice(-20) : [],
      stages: c.stages.map((s: any, i: number) => ({
        ...s, index: i,
        status: c.resolved ? 'done' : i < (c.stageIndex || 0) ? 'done' : i === (c.stageIndex || 0) ? 'current' : 'upcoming',
      })),
    }))
    .slice(0, 12);
  return {
    version: 1,
    chains,
    memory: Array.isArray(raw.memory) ? raw.memory.slice(-40) : [],
    recentSignatures: Array.isArray(raw.recentSignatures) ? raw.recentSignatures.slice(-20) : [],
    recentKinds: Array.isArray(raw.recentKinds) ? raw.recentKinds.slice(-6) : [],
    lastProcessedKey: raw.lastProcessedKey || '',
    cooldownUntilAbsWeek: raw.cooldownUntilAbsWeek || 0,
    chainsCompleted: raw.chainsCompleted || chains.filter((c) => c.resolved).length,
  };
}

function remember(state: EventChainState, entry: ChainMemory) {
  if (state.memory.some((m) => m.key === entry.key)) return;
  state.memory = [...state.memory, entry].slice(-40);
}

// ---- Stage templates: each chain walks across systems ------------------------
interface StageDef { domain: ChainDomain; title: string; prompt: string; leadsTo: string; }

/** {N}=subject, {F}=film, {B}=brand, {P}=partner, {O}=outlet/anchor */
const STAGE_PATHS: Record<ChainKind, StageDef[]> = {
  interview_fallout: [
    { domain: 'Interview', title: 'The clip is still travelling', prompt: 'Your {O} moment is being reposted with new captions every day. The second wave decides what it meant.', leadsTo: 'Social' },
    { domain: 'Social', title: 'The timeline picks a side', prompt: 'Fan edits, quote-posts and rival fans are fighting over the clip. Your following is moving in real time.', leadsTo: 'Brand' },
    { domain: 'Brand', title: 'Brands come calling', prompt: 'Sponsors watched the numbers. {B} wants a piece of the moment — or wants distance from it.', leadsTo: 'Partner' },
    { domain: 'Partner', title: 'It reaches home', prompt: 'The people closest to you have seen every comment thread. The clip is now a conversation at home, not just online.', leadsTo: 'Film' },
    { domain: 'Film', title: 'The film feels it', prompt: 'All that attention lands on {F}. Buzz is either ticket sales or a distraction the studio has to manage.', leadsTo: 'Resolution' },
  ],
  scandal_spiral: [
    { domain: 'Scandal', title: 'The story grows a second head', prompt: 'The {N} story found a new angle. Every outlet that passed last week wants in now.', leadsTo: 'Press' },
    { domain: 'Press', title: 'Press week', prompt: 'Anchors are asking about it on other people\'s interviews. Silence is being quoted as an answer.', leadsTo: 'Brand' },
    { domain: 'Brand', title: 'Sponsors ask for a quiet word', prompt: '{B} has a morality clause and a calendar. What you do this week decides if it triggers.', leadsTo: 'Studio' },
    { domain: 'Studio', title: 'The studio weighs in', prompt: 'The studio behind {F} is deciding whether you are an asset or a liability this quarter.', leadsTo: 'Social' },
    { domain: 'Social', title: 'The verdict trends', prompt: 'The internet delivers its verdict. Fans either rally or quietly unfollow — both show in the numbers.', leadsTo: 'Resolution' },
  ],
  rival_war: [
    { domain: 'Rival', title: '{N} makes a move', prompt: 'The race with {N} spilled out of the lanes. Their camp is talking, and it is aimed at you.', leadsTo: 'Social' },
    { domain: 'Social', title: 'Fan armies mobilise', prompt: 'Your fans and {N}\'s fans are ratio-ing each other under every post. Followers are the scoreboard.', leadsTo: 'Brand' },
    { domain: 'Brand', title: 'One category, two faces', prompt: '{B} can only front one of you. The brand war inside the rivalry just became real money.', leadsTo: 'Film' },
    { domain: 'Film', title: 'Opening weekend is the battlefield', prompt: '{F} is where this gets settled in public. Box office does not care about press releases.', leadsTo: 'Press' },
    { domain: 'Press', title: 'The trades crown a winner', prompt: 'Trade papers are writing the rivalry piece. How this week reads is how the town files you both.', leadsTo: 'Resolution' },
  ],
  film_campaign: [
    { domain: 'Film', title: '{F} needs a campaign, not luck', prompt: 'The film is real, the window is short. Every week of buzz is worth screens.', leadsTo: 'Interview' },
    { domain: 'Interview', title: 'The press tour gauntlet', prompt: 'Anchors want the story behind {F}. One great answer travels further than the trailer.', leadsTo: 'Social' },
    { domain: 'Social', title: 'Fans become the marketing department', prompt: 'Edits, theories and opening-weekend plans — your following can carry {F} or let it cool.', leadsTo: 'Brand' },
    { domain: 'Brand', title: 'Tie-ins and premiere money', prompt: '{B} wants in on the premiere. Brand money is real, and so are brand conditions.', leadsTo: 'Studio' },
    { domain: 'Studio', title: 'The studio decides your next deal', prompt: 'How {F} lands decides what the studio offers you next — salary, backend, trust.', leadsTo: 'Resolution' },
  ],
  partner_spotlight: [
    { domain: 'Partner', title: '{P} steps into the light', prompt: 'Being with you made {P} famous by association. This week the attention found them directly.', leadsTo: 'Social' },
    { domain: 'Social', title: 'The ship name trends', prompt: 'Fan accounts have opinions, edits and a hashtag. Your followers are watching the relationship like a show.', leadsTo: 'Brand' },
    { domain: 'Brand', title: 'Couple money arrives', prompt: '{B} wants the two of you together. Power-couple money is real — so is the pressure it puts on home.', leadsTo: 'Press' },
    { domain: 'Press', title: 'Magazines want the exclusive', prompt: 'A cover story is on the table. What you share now, you cannot unshare later.', leadsTo: 'Film' },
    { domain: 'Film', title: 'It colours the next premiere', prompt: 'Every carpet for {F} now comes with questions about {P}. The film and the relationship share a headline.', leadsTo: 'Resolution' },
  ],
  brand_pressure: [
    { domain: 'Brand', title: '{B} wants more of you', prompt: 'The deal is active and the brand is happy — happy brands ask for more: more posts, more exclusivity, more you.', leadsTo: 'Social' },
    { domain: 'Social', title: 'Sponsored, and everyone can tell', prompt: 'Your feed is carrying {B} and your followers have noticed. Authenticity is the currency being spent.', leadsTo: 'Rival' },
    { domain: 'Rival', title: '{N} circles the category', prompt: '{N}\'s team would love your category. One bad week and {B} starts taking their calls.', leadsTo: 'Press' },
    { domain: 'Press', title: 'The sellout question', prompt: 'A profile piece is asking whether the brand deals are the career now. The answer sets your price.', leadsTo: 'Resolution' },
  ],
  social_moment: [
    { domain: 'Social', title: 'Your following is a real audience now', prompt: 'The numbers crossed a line where brands, studios and anchors all check your follower count before calling.', leadsTo: 'Brand' },
    { domain: 'Brand', title: 'The inbox fills with offers', prompt: '{B} and others want access to that audience. Every yes spends a little of their trust.', leadsTo: 'Interview' },
    { domain: 'Interview', title: 'Bigger chairs, harder questions', prompt: '{O} is the kind of booking your following now earns you — and the questions scale with the chair.', leadsTo: 'Rival' },
    { domain: 'Rival', title: '{N} feels the gap', prompt: 'Follower lanes are public. {N} can see the scoreboard, and their camp is reacting to it.', leadsTo: 'Resolution' },
  ],
};

const CHOICE_LABELS: Record<ChainDomain, [string, string, string]> = {
  Interview: ['Feed the clip', 'Let it travel on its own', 'Change the subject'],
  Scandal: ['Address it head-on', 'Measured statement', 'Starve it with silence'],
  Rival: ['Answer them publicly', 'Outwork them quietly', 'Offer a truce'],
  Film: ['Push the campaign hard', 'Steady professional push', 'Let the film speak'],
  Partner: ['Protect home first', 'Share a little, on your terms', 'Build the brand together'],
  Brand: ['Take the brand money', 'Negotiate boundaries', 'Walk away clean'],
  Social: ['Rally your fans', 'Post through it calmly', 'Go quiet for a week'],
  Press: ['Work the press room', 'Give them one quote', 'No comment'],
  Studio: ['Back the studio publicly', 'Quiet loyalty', 'Keep your options open'],
};
const CHOICE_HINTS = [
  'Loud: fans/fame up, heat up, home & industry feel it.',
  'Steady: respect up, story cools, slower money.',
  'Contain: heat down, but silence gets interpreted.',
];

export function chainChoices(stage: ChainStage): ChainChoice[] {
  const labels = CHOICE_LABELS[stage.domain];
  return [
    { id: 'amplify', label: labels[0], hint: CHOICE_HINTS[0] },
    { id: 'steady', label: labels[1], hint: CHOICE_HINTS[1] },
    { id: 'contain', label: labels[2], hint: CHOICE_HINTS[2] },
  ];
}

// ---- Triggers: real facts only ------------------------------------------------
export interface ChainTrigger {
  kind: ChainKind; signature: string; subject: string; title: string; cause: string;
  heat: number; weight: number;
  vars: { N: string; F: string; B: string; P: string; O: string };
}

export function findChainTriggers(s: ChainSnapshot): ChainTrigger[] {
  const out: ChainTrigger[] = [];
  const filmInCinemas = s.released.find((r) => r.inCinemas);
  const booked = s.booked[0];
  const filmTitle = filmInCinemas?.title || booked?.title || s.released[0]?.title || 'your next film';
  const brandName = s.activeBrands[0]?.name || s.interview?.brandName || 'A sponsor';
  const partnerName = s.partner?.name || 'your partner';
  const hotRival = s.rivals.find((r) => !r.resolved && ((r.rivalryScore || 0) >= 40 || ['Feud', 'Arch Rival', 'Legendary Rival'].includes(r.heatLevel || '')));
  const drama = new Set(s.dramaKinds || []);
  const vars = (over: Partial<ChainTrigger['vars']> = {}): ChainTrigger['vars'] => ({
    N: hotRival?.name || s.raceClash?.rivalName || 'your rival',
    F: `"${filmTitle}"`, B: brandName, P: partnerName,
    O: s.interview ? `${s.interview.anchorName} on ${s.interview.outlet}` : 'the next big interview',
    ...over,
  });

  // Interview fallout: a real completed interview, still warm (<=3 weeks).
  if (s.interview && chainAbsWeek(s.week, s.year) - chainAbsWeek(s.interview.week, s.interview.year) <= 3
    && (s.interview.viralMeter >= 45 || s.interview.sentiment === 'bad')) {
    out.push({
      kind: 'interview_fallout', signature: `interview:${s.interview.id}`, subject: s.interview.outlet,
      title: `The ${s.interview.outlet} clip keeps travelling`,
      cause: `Your ${s.interview.outlet} interview with ${s.interview.anchorName} scored ${s.interview.viralMeter}/100 viral (${s.interview.sentiment})`,
      heat: clamp(35 + s.interview.viralMeter / 2), weight: 80, vars: vars(),
    });
  }

  const scandal = s.activeScandals[0];
  if (scandal && !drama.has('scandal_chain')) {
    out.push({
      kind: 'scandal_spiral', signature: `scandal:${scandal.title}`, subject: scandal.title,
      title: `The ${scandal.title} spiral`,
      cause: `Active scandal: ${scandal.title} (${scandal.severity}) — now spilling into press, sponsors and studio`,
      heat: scandal.severity === 'CRITICAL' ? 85 : 62, weight: 90, vars: vars({ N: scandal.title }),
    });
  }

  if ((hotRival || s.raceClash) && !drama.has('rival_feud')) {
    const name = s.raceClash?.rivalName || hotRival!.name;
    out.push({
      kind: 'rival_war', signature: `rival:${name}`, subject: name,
      title: `The ${name} war goes multi-front`,
      cause: s.raceClash
        ? `${s.raceClash.title} — race score you ${s.raceClash.pointsYou}-${s.raceClash.pointsThem} ${name}${s.raceClash.sameWeekend ? ', same-weekend opening' : ''}`
        : `Your feud with ${name} is at ${hotRival!.heatLevel || 'Feud'} heat (${hotRival!.rivalryScore || 0})`,
      heat: s.raceClash?.sameWeekend ? 82 : 64, weight: 75, vars: vars({ N: name }),
    });
  }

  if (filmInCinemas || (booked && (booked.hypeScore || 0) >= 50)) {
    const f = filmInCinemas || booked!;
    out.push({
      kind: 'film_campaign', signature: `film:${f.title}`, subject: f.title,
      title: `"${f.title}" — the campaign chain`,
      cause: filmInCinemas
        ? `"${f.title}" is in cinemas at $${Math.round((filmInCinemas.worldwideGross || 0) / 1e6)}M worldwide`
        : `You are booked on "${f.title}"${f.studio ? ` for ${f.studio}` : ''} (hype ${Math.round(booked!.hypeScore || 0)})`,
      heat: 55, weight: 65, vars: vars({ F: `"${f.title}"` }),
    });
  }

  if (s.partner && ['Exclusive', 'Engaged', 'Married'].includes(s.partner.stage) && !drama.has('costar_rumor') && !drama.has('npc_life')) {
    out.push({
      kind: 'partner_spotlight', signature: `partner:${s.partner.name}:${s.partner.stage}`, subject: s.partner.name,
      title: `${s.partner.name} in the spotlight`,
      cause: `You and ${s.partner.name} are ${s.partner.stage.toLowerCase()} (affection ${Math.round(s.partner.affection)}) and the public knows`,
      heat: s.partner.affection < 45 ? 70 : 48, weight: 60, vars: vars(),
    });
  }

  if (s.activeBrands.length > 0) {
    const b = s.activeBrands[0];
    out.push({
      kind: 'brand_pressure', signature: `brand:${b.name}`, subject: b.name,
      title: `${b.name} wants more of you`,
      cause: `Active brand deal: ${b.name}${b.category ? ` (${b.category})` : ''}${b.weeklyPayment ? ` at $${Math.round(b.weeklyPayment).toLocaleString()}/wk` : ''}`,
      heat: 45, weight: 55, vars: vars({ B: b.name }),
    });
  }

  if (s.socialFollowers >= 25000 && s.fameXp >= 500) {
    out.push({
      kind: 'social_moment', signature: `social:${Math.floor(s.socialFollowers / 25000)}`, subject: 'Your following',
      title: 'The following becomes leverage',
      cause: `${s.socialFollowers.toLocaleString()} social followers and ${s.fans.toLocaleString()} fans — brands and anchors now price that in`,
      heat: 42, weight: 50, vars: vars(),
    });
  }

  return out;
}

function fill(text: string, v: ChainTrigger['vars']): string {
  return text.replace(/\{N\}/g, v.N).replace(/\{F\}/g, v.F).replace(/\{B\}/g, v.B)
    .replace(/\{P\}/g, v.P).replace(/\{O\}/g, v.O);
}

function buildChain(t: ChainTrigger, s: ChainSnapshot): EventChain {
  const defs = STAGE_PATHS[t.kind];
  const startAbs = chainAbsWeek(s.week, s.year);
  const stages: ChainStage[] = defs.map((d, i) => {
    const deadlineAbs = startAbs + i + 1;
    return {
      index: i, domain: d.domain,
      title: fill(d.title, t.vars), prompt: fill(d.prompt, t.vars), leadsTo: d.leadsTo,
      status: i === 0 ? 'current' : 'upcoming',
      deadlineWeek: ((deadlineAbs - 1) % 52) + 1,
      deadlineYear: Math.floor((deadlineAbs - 1) / 52),
    };
  });
  return {
    id: `chain_${s.year}_${s.week}_${t.kind}`,
    kind: t.kind, title: t.title, cause: t.cause, signature: t.signature, subject: t.subject,
    domains: defs.map((d) => d.domain), stages, stageIndex: 0,
    heat: t.heat, momentum: 0, startWeek: s.week, startYear: s.year,
    history: [`Week ${s.week}: ${t.cause}.`],
  };
}

// ---- Effects ------------------------------------------------------------------
function choiceEffects(chain: EventChain, stage: ChainStage, choiceId: string, s: ChainSnapshot): { effects: ChainEffects; message: string; heatDelta: number; momentumDelta: number } {
  const effects = zeroEffects();
  const fanBase = Math.max(0, s.fans);
  const inCinemas = s.released.some((r) => r.inCinemas);
  let message = ''; let heatDelta = 0; let momentumDelta = 0;

  if (choiceId === 'amplify') {
    heatDelta = 12; momentumDelta = chain.heat >= 75 ? -6 : 10;
    effects.fansDelta = Math.round(fanBase * 0.008) + 30;
    effects.fameXpDelta = scaleFameXp(55); // amplify, paid 11
    effects.socialDriftPct = 0.01;
    effects.publicRepDelta = stage.domain === 'Scandal' || stage.domain === 'Rival' ? -2 : 1;
    effects.industryDelta = stage.domain === 'Brand' || stage.domain === 'Press' ? -2 : 1;
    if (stage.domain === 'Brand') effects.moneyDelta = Math.round(Math.min(120000, Math.max(3000, fanBase * 0.05)));
    if (stage.domain === 'Partner') { effects.partnerAffectionDelta = -4; effects.moneyDelta = Math.round(Math.min(80000, fanBase * 0.03)); }
    if (stage.domain === 'Film' || inCinemas) effects.boxOfficeBuzzDelta = 2;
    message = 'Loud. The chain got hotter — and so did your numbers.';
  } else if (choiceId === 'steady') {
    heatDelta = -10; momentumDelta = 12;
    effects.industryDelta = 3; effects.publicRepDelta = 2; effects.fameXpDelta = scaleFameXp(30); // steady, paid 6
    effects.fansDelta = Math.round(fanBase * 0.003);
    effects.socialDriftPct = 0.004;
    if (stage.domain === 'Partner') effects.partnerAffectionDelta = 4;
    if (stage.domain === 'Brand') effects.moneyDelta = Math.round(Math.min(60000, Math.max(1500, fanBase * 0.025)));
    if (stage.domain === 'Film' || inCinemas) effects.boxOfficeBuzzDelta = 1;
    message = 'Steady hands. The story cooled and the right people noticed.';
  } else { // contain
    heatDelta = -16; momentumDelta = chain.heat >= 70 ? -10 : 4;
    effects.publicRepDelta = stage.domain === 'Scandal' ? -2 : 1;
    effects.industryDelta = 1; effects.fameXpDelta = scaleFameXp(12); // contain, paid 2
    effects.socialDriftPct = -0.003;
    if (stage.domain === 'Partner') effects.partnerAffectionDelta = 6;
    if (stage.domain === 'Scandal' || stage.domain === 'Press') {
      effects.moneyDelta = -Math.min(30000, Math.max(1000, Math.round(fanBase * 0.02)));
    }
    if (inCinemas) effects.boxOfficeBuzzDelta = -1;
    message = 'Contained — mostly. Silence still got interpreted.';
  }
  // Honest money: never spend cash the player does not have.
  if (effects.moneyDelta < 0) effects.moneyDelta = -Math.min(Math.max(0, s.money), Math.abs(effects.moneyDelta));
  return { effects, message, heatDelta, momentumDelta };
}

export function resolveChainChoice(
  stateIn: EventChainState, chainId: string, choiceId: string, s: ChainSnapshot,
): { state: EventChainState; effects: ChainEffects; message: string } {
  const state = ensureChainState(JSON.parse(JSON.stringify(stateIn)));
  const chain = state.chains.find((c) => c.id === chainId && !c.resolved);
  if (!chain) return { state, effects: zeroEffects(), message: 'That chain has already resolved.' };
  const stage = chain.stages[chain.stageIndex];
  if (!stage || stage.choiceId) return { state, effects: zeroEffects(), message: 'This stage is already decided — End Week to see it spill into the next.' };
  if (!['amplify', 'steady', 'contain'].includes(choiceId)) return { state, effects: zeroEffects(), message: 'Unknown choice.' };

  const { effects, message, heatDelta, momentumDelta } = choiceEffects(chain, stage, choiceId, s);
  stage.choiceId = choiceId;
  stage.outcome = message;
  chain.heat = clamp(chain.heat + heatDelta);
  chain.momentum = clamp(chain.momentum + momentumDelta, -100, 100);
  const label = chainChoices(stage).find((c) => c.id === choiceId)!.label;
  chain.history.push(`Week ${s.week} · ${stage.domain}: ${label} — ${message}`);
  remember(state, {
    key: `chain-choice:${chain.id}:${stage.index}:${choiceId}`, week: s.week, year: s.year,
    text: `${chain.title} — ${stage.domain} stage: you chose "${label}"`,
  });
  return { state, effects, message };
}

// ---- Weekly tick ----------------------------------------------------------------
export function processChainWeek(stateIn: EventChainState, s: ChainSnapshot): ChainWeekResult {
  const state = ensureChainState(JSON.parse(JSON.stringify(stateIn)));
  const effects = zeroEffects();
  const headlines: string[] = [];
  const inbox: ChainWeekResult['inbox'] = [];
  const key = `${s.year}-${s.week}`;
  if (state.lastProcessedKey === key) return { state, headlines, inbox, effects };
  const firstRun = state.lastProcessedKey === '';
  state.lastProcessedKey = key;
  const abs = chainAbsWeek(s.week, s.year);
  const fanBase = Math.max(0, s.fans);
  const inCinemas = s.released.some((r) => r.inCinemas);
  let resolvedChain: EventChain | undefined;

  // 1) Advance active chains: a decided (or ignored-past-deadline) stage
  //    spills into the next domain with knock-on effects.
  for (const chain of state.chains.filter((c) => !c.resolved)) {
    const stage = chain.stages[chain.stageIndex];
    if (!stage) continue;
    const ignored = !stage.choiceId && abs > chainAbsWeek(stage.deadlineWeek, stage.deadlineYear);
    if (!stage.choiceId && !ignored && !firstRun) {
      // Still inside its week: heat creeps, nothing double-fires.
      chain.heat = clamp(chain.heat + 3);
      continue;
    }
    if (firstRun && !stage.choiceId) continue;
    if (ignored) {
      chain.heat = clamp(chain.heat + 14);
      chain.momentum = clamp(chain.momentum - 12, -100, 100);
      stage.choiceId = 'ignored';
      stage.outcome = 'You let the deadline pass. The story wrote this stage itself.';
      chain.history.push(`Week ${s.week} · ${stage.domain}: ignored — heat ${chain.heat}.`);
      effects.publicRepDelta -= 2;
      effects.socialDriftPct -= 0.005;
      if (stage.domain === 'Partner') effects.partnerAffectionDelta -= 5;
      headlines.push(`⛓️ ${chain.title}: the ${stage.domain} stage decided itself`);
    }

    // Knock-on: momentum/heat from every previous choice lands here.
    const knockFans = Math.round(fanBase * (chain.momentum / 100) * 0.006);
    effects.fansDelta += knockFans;
    effects.fameXpDelta += scaleFameXp(chain.momentum >= 0 ? 25 : 8); // knock-on, paid 5/2
    effects.socialDriftPct += chain.momentum / 100 * 0.006;
    if (inCinemas) effects.boxOfficeBuzzDelta += chain.momentum >= 15 ? 2 : chain.momentum <= -15 ? -2 : 0;
    if (chain.heat >= 80) { effects.publicRepDelta -= 1; effects.industryDelta -= 1; }

    stage.status = 'done';
    if (chain.stageIndex >= chain.stages.length - 1) {
      chain.resolved = true;
      state.chainsCompleted += 1;
      const verdict = chain.momentum >= 15 ? 'triumph' : chain.momentum <= -15 ? 'fallout' : 'mixed';
      chain.outcome = verdict === 'triumph'
        ? `You rode the whole chain — ${chain.domains.join(' → ')} — and came out bigger. The town files this under "how stars are made".`
        : verdict === 'fallout'
          ? `The chain ran you: ${chain.domains.join(' → ')}. It left a mark on fans, brands and home — and the town remembers.`
          : `A mixed chain: ${chain.domains.join(' → ')}. You survived every spill-over, richer in scars than headlines.`;
      effects.fansDelta += Math.round(fanBase * (verdict === 'triumph' ? 0.015 : verdict === 'fallout' ? -0.01 : 0.004));
      effects.fameXpDelta += scaleFameXp(verdict === 'triumph' ? 150 : verdict === 'fallout' ? 50 : 90); // verdict, paid 30/10/18
      effects.publicRepDelta += verdict === 'triumph' ? 3 : verdict === 'fallout' ? -3 : 0;
      effects.industryDelta += verdict === 'triumph' ? 2 : verdict === 'fallout' ? -2 : 1;
      effects.socialDriftPct += verdict === 'triumph' ? 0.012 : verdict === 'fallout' ? -0.008 : 0.003;
      if (chain.kind === 'brand_pressure' || chain.kind === 'interview_fallout') {
        effects.moneyDelta += verdict === 'fallout' ? 0 : Math.round(Math.min(150000, Math.max(2000, fanBase * 0.04)));
      }
      if (chain.kind === 'partner_spotlight') effects.partnerAffectionDelta += verdict === 'triumph' ? 5 : verdict === 'fallout' ? -6 : 0;
      if (inCinemas) effects.boxOfficeBuzzDelta += verdict === 'triumph' ? 3 : verdict === 'fallout' ? -2 : 1;
      resolvedChain = chain;
      state.cooldownUntilAbsWeek = abs + 2;
      remember(state, {
        key: `chain-resolved:${chain.id}`, week: s.week, year: s.year,
        text: `${chain.title} resolved (${verdict}, momentum ${chain.momentum}) — caused by: ${chain.cause}`,
      });
      headlines.push(verdict === 'triumph' ? `⛓️🏆 Chain conquered: ${chain.title}` : verdict === 'fallout' ? `⛓️📉 Chain fallout: ${chain.title}` : `⛓️ Chain closed: ${chain.title}`);
      inbox.push({
        subject: `⛓️ ${chain.title} — how the chain ended`,
        body: `${chain.outcome}\n\nCause: ${chain.cause}.\nPath: ${chain.domains.join(' → ')}.\nFinal heat ${chain.heat} · momentum ${chain.momentum}.\n\n${chain.history.join('\n')}`,
      });
    } else {
      chain.stageIndex += 1;
      const next = chain.stages[chain.stageIndex];
      next.status = 'current';
      // Fresh deadline from THIS week, so each stage gets its own week.
      const deadlineAbs = abs + 1;
      next.deadlineWeek = ((deadlineAbs - 1) % 52) + 1;
      next.deadlineYear = Math.floor((deadlineAbs - 1) / 52);
      headlines.push(`⛓️ ${chain.title}: ${stage.domain} → ${next.domain} — ${next.title}`);
    }
  }

  // 2) Start at most one new chain, max two active, only from a real trigger.
  let started: EventChain | undefined;
  const active = state.chains.filter((c) => !c.resolved);
  if (active.length < 2 && abs >= state.cooldownUntilAbsWeek) {
    const benched = new Set(state.recentSignatures.filter((r) => abs - r.absWeek < 8).map((r) => r.signature));
    const activeSigs = new Set(active.map((c) => c.signature));
    let triggers = findChainTriggers(s).filter((t) => !benched.has(t.signature) && !activeSigs.has(t.signature));
    // Kind rotation: last two kinds benched unless they are all that is real.
    const freshKinds = triggers.filter((t) => !state.recentKinds.slice(-2).includes(t.kind));
    if (freshKinds.length > 0) triggers = freshKinds;
    if (triggers.length > 0) {
      const rng = seededChainRng(`chain-start-${key}`);
      const scored = triggers
        .map((t) => ({ t, score: t.weight + rng() * 12 }))
        .sort((a, b) => b.score - a.score);
      started = buildChain(scored[0].t, s);
      state.chains = [started, ...state.chains].slice(0, 12);
      state.recentSignatures = [...state.recentSignatures, { signature: started.signature, absWeek: abs }].slice(-20);
      state.recentKinds = [...state.recentKinds, started.kind].slice(-6);
      remember(state, {
        key: `chain-started:${started.id}`, week: s.week, year: s.year,
        text: `${started.title} began — ${started.cause}`,
      });
      headlines.push(`⛓️ NEW EVENT CHAIN: ${started.title} (${started.domains.join(' → ')})`);
      inbox.push({
        subject: `⛓️ ${started.title}`,
        body: `${started.cause}.\n\nThis will run ${started.stages.length} weeks across ${started.domains.join(' → ')}. Stage 1 (${started.stages[0].domain}): ${started.stages[0].prompt}\n\nDecide from the Home screen before End Week — ignoring a stage escalates it.${s.directorMemory ? `\n\n🧠 The town remembers: ${s.directorMemory}` : ''}`,
      });
    }
  }

  if (effects.moneyDelta < 0) effects.moneyDelta = -Math.min(Math.max(0, s.money), Math.abs(effects.moneyDelta));
  return { state, headlines, inbox, effects, started, resolvedChain };
}

/** The chain Home should spotlight: hottest active, else latest resolved. */
export function spotlightChain(state: EventChainState): EventChain | null {
  const active = state.chains.filter((c) => !c.resolved);
  if (active.length) return [...active].sort((a, b) => b.heat - a.heat)[0];
  return state.chains.find((c) => c.resolved) || null;
}

// ---- Persistence ---------------------------------------------------------------
const KEY = 'hollywood_rising_event_chains_v1';
export function loadChainState(): EventChainState {
  try { return ensureChainState(JSON.parse(localStorage.getItem(KEY) || 'null')); }
  catch { return emptyChainState(); }
}
export function saveChainState(state: EventChainState): void {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* best-effort */ }
}
