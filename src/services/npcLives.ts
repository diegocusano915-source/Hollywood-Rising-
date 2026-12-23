/**
 * NPC LIVES CONTINUE — Roadmap 2, item 4.
 *
 * The town does not wait for the player. Every week the NPCs who already
 * exist in the save — living-world actors/directors/studios, rivals, the
 * relationship pool, a signed agent/manager, booked co-stars — live their
 * own lives: they partner up and marry, flop, land hits, win awards,
 * retire, feud, mentor each other (and, once you have earned it, you),
 * and betray each other (agent / studio / co-star betrayals).
 *
 * Doctrine (Peter's rules):
 *  - NPC lives are REQUIRED and stay: a Week-1 nobody still walks into a
 *    living town with marriages, flops and feuds already happening.
 *  - "No fake data" protects the PLAYER: nothing here invents player
 *    fame, fans, money or relationships. Player-linked events (a mentor
 *    taking you on, your signed agent or booked co-star betraying you)
 *    exist ONLY from a real connection in the save — signed representation,
 *    a booked co-star, a career that has actually started.
 *  - Causes are real career state: age, fame, talent/reputation, current
 *    projects, studio/agency, relationship status, awards count, rival
 *    heat. Consequences land back on that same state (living-world fame /
 *    status / slate, rival score, relationship-pool availability, social
 *    feed posts with @tags, headlines, inbox).
 *  - It integrates, never duplicates: subjects NPC Drama / Event Chains
 *    already own this week are benched here (benchedNames), and the
 *    player-partner story stays with those engines.
 *  - Deterministic + idempotent per week, persisted, anti-repetition
 *    (signature bench, kind rotation, per-NPC cooldown, text variants).
 */
import { scaleFameXp } from './fameService';

import { NPC_FILMS } from './livingNpcWorld';
import type { LivingWorldState } from './livingWorldService';

export type NpcLifeKind =
  | 'partner' | 'marry' | 'flop' | 'hit' | 'award'
  | 'retire' | 'feud' | 'mentor' | 'betrayal';

export const NPC_LIFE_KIND_META: Record<NpcLifeKind, { label: string; icon: string; tag: string }> = {
  partner: { label: 'New couple', icon: '💞', tag: '#HollywoodCouples' },
  marry: { label: 'Marriage', icon: '💍', tag: '#JustMarried' },
  flop: { label: 'Flop', icon: '📉', tag: '#BoxOffice' },
  hit: { label: 'Hit', icon: '🍿', tag: '#BoxOffice' },
  award: { label: 'Award', icon: '🏆', tag: '#AwardsSeason' },
  retire: { label: 'Retirement', icon: '🎬', tag: '#HollywoodLegend' },
  feud: { label: 'Feud', icon: '⚔️', tag: '#FilmTwitter' },
  mentor: { label: 'Mentor', icon: '🧭', tag: '#SetLife' },
  betrayal: { label: 'Betrayal', icon: '🗡️', tag: '#HollywoodDrama' },
};

export interface NpcLifeEvent {
  id: string;
  kind: NpcLifeKind;
  title: string;
  /** The real career-state fact that caused this. */
  cause: string;
  /** What actually changed because of it. */
  consequence: string;
  npcName: string;
  npcHandle: string;
  otherName?: string;
  otherHandle?: string;
  week: number;
  year: number;
  signature: string;
  /** True only when a real player connection caused it. */
  playerLinked: boolean;
  socialPost: string;
}

export interface NpcLifeRecord {
  name: string;
  retired?: boolean;
  relationshipStatus?: string;
  partnerName?: string;
  studio?: string;
  agency?: string;
  fameDelta: number;
  popularityDelta: number;
  awardsDelta: number;
  hitsDelta: number;
  flopsDelta: number;
  spentProjects: string[];
  feudWith?: string;
  lastEventAbsWeek: number;
}

export interface MentorAvailability {
  name: string;
  handle: string;
  menteeName: string;
  focus: string;
  untilAbsWeek: number;
  playerLinked: boolean;
}

export interface NpcLivesState {
  version: 1;
  events: NpcLifeEvent[];
  /** Per-NPC life overrides, keyed by living-world id or `name:<name>`. */
  records: Record<string, NpcLifeRecord>;
  mentors: MentorAvailability[];
  unavailable: Array<{ name: string; reason: string; untilAbsWeek: number }>;
  memory: Array<{ key: string; week: number; year: number; text: string }>;
  recentSignatures: Array<{ signature: string; absWeek: number }>;
  recentKinds: NpcLifeKind[];
  recentTexts: string[];
  lastProcessedKey: string;
  totalEvents: number;
}

export interface NpcLivesSnapshot {
  week: number;
  year: number;
  playerName: string;
  playerFans: number;
  playerFameXp: number;
  moviesCompleted: number;
  actors: Array<{
    id: string; name: string; handle: string; fame: number; talent: number;
    popularity: number; age: number; studio: string; agency: string;
    currentProjects: string[]; relationshipStatus: string; partnerName?: string;
    awardsCount: number; isRetired: boolean;
  }>;
  directors: Array<{
    id: string; name: string; handle: string; reputation: number; age: number;
    studio: string; specialty?: string; awardsCount: number; status: string; isRetired: boolean;
    currentProject?: string; hitsCount: number; flopsCount: number;
  }>;
  studios: Array<{
    id: string; name: string; handle: string; marketSharePct: number;
    activeProjectsCount: number; status: string; isPlayerOwned?: boolean;
  }>;
  rivals: Array<{ name: string; rivalryScore?: number; heatLevel?: string; resolved?: boolean }>;
  relationships: Array<{ id: string; name: string; stage: string; relationshipLevel: number; occupation?: string; age?: number }>;
  partnerName?: string | null;
  agentName?: string | null;
  managerName?: string | null;
  booked: Array<{ title: string; studio?: string; coStars?: string[] }>;
  /** Names/kinds NPC Drama + Event Chains already own — benched here. */
  benchedNames?: string[];
  dramaKinds?: string[];
}

export interface ActorUpdate {
  id: string; fameDelta: number; popularityDelta: number; awardsDelta: number;
  relationshipStatus?: string; partnerName?: string; studio?: string; agency?: string;
  isRetired?: boolean; removeProjects: string[]; addProjects: string[];
}
export interface DirectorUpdate {
  id: string; reputationDelta: number; awardsDelta: number; hitsDelta: number;
  flopsDelta: number; isRetired?: boolean; status?: string; currentProject?: string;
}
export interface StudioUpdate { id: string; activeProjectsDelta: number; marketShareDelta: number; }
export interface RelationshipUpdate { id: string; name: string; levelDelta: number; unavailableReason?: string; }
export interface RivalUpdate { name: string; rivalryScoreDelta: number; note: string; }

export interface NpcLivesWeekResult {
  state: NpcLivesState;
  events: NpcLifeEvent[];
  headlines: string[];
  inbox: Array<{ subject: string; body: string }>;
  socialPosts: Array<{ id: string; kind: NpcLifeKind; authorName: string; authorHandle: string; text: string; likes: number }>;
  actorUpdates: ActorUpdate[];
  directorUpdates: DirectorUpdate[];
  studioUpdates: StudioUpdate[];
  relationshipUpdates: RelationshipUpdate[];
  rivalUpdates: RivalUpdate[];
  /** Zero unless a real player connection caused an event. No fake fame. */
  playerEffects: {
    fansDelta: number; fameXpDelta: number; publicRepDelta: number;
    industryDelta: number; boxOfficeBuzzDelta: number;
  };
}

const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, Math.round(n)));
export const npcLivesAbsWeek = (week: number, year: number) => year * 52 + week;
const zeroPlayerEffects = (): NpcLivesWeekResult['playerEffects'] => ({
  fansDelta: 0, fameXpDelta: 0, publicRepDelta: 0, industryDelta: 0, boxOfficeBuzzDelta: 0,
});

export function seededNpcLivesRng(seed: string): () => number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return ((h >>> 0) % 100000) / 100000; };
}

// ---- State / migration -------------------------------------------------------
export function emptyNpcLivesState(): NpcLivesState {
  return {
    version: 1, events: [], records: {}, mentors: [], unavailable: [], memory: [],
    recentSignatures: [], recentKinds: [], recentTexts: [], lastProcessedKey: '', totalEvents: 0,
  };
}

const KINDS: NpcLifeKind[] = ['partner', 'marry', 'flop', 'hit', 'award', 'retire', 'feud', 'mentor', 'betrayal'];

/** Migrate/repair any legacy or partial shape without inventing events. */
export function ensureNpcLivesState(raw: any): NpcLivesState {
  const base = emptyNpcLivesState();
  if (!raw || typeof raw !== 'object') return base;
  const events: NpcLifeEvent[] = (Array.isArray(raw.events) ? raw.events : [])
    .filter((e: any) => e && e.id && KINDS.includes(e.kind) && e.npcName && e.title)
    .map((e: any) => ({
      ...e,
      npcHandle: e.npcHandle || '',
      cause: e.cause || '', consequence: e.consequence || '',
      signature: e.signature || `${e.kind}:${e.npcName}`,
      playerLinked: !!e.playerLinked, socialPost: e.socialPost || '',
      week: clamp(e.week || 1, 1, 52), year: e.year || 2026,
    }))
    .slice(0, 60);
  const records: Record<string, NpcLifeRecord> = {};
  if (raw.records && typeof raw.records === 'object') {
    for (const [k, v] of Object.entries<any>(raw.records)) {
      if (!v || typeof v !== 'object' || !v.name) continue;
      records[k] = {
        name: v.name, retired: !!v.retired,
        relationshipStatus: v.relationshipStatus, partnerName: v.partnerName,
        studio: v.studio, agency: v.agency,
        fameDelta: clamp(v.fameDelta || 0, -60, 60),
        popularityDelta: clamp(v.popularityDelta || 0, -60, 60),
        awardsDelta: Math.max(0, v.awardsDelta || 0),
        hitsDelta: Math.max(0, v.hitsDelta || 0),
        flopsDelta: Math.max(0, v.flopsDelta || 0),
        spentProjects: Array.isArray(v.spentProjects) ? v.spentProjects.slice(-12) : [],
        feudWith: v.feudWith, lastEventAbsWeek: v.lastEventAbsWeek || 0,
      };
    }
  }
  return {
    version: 1,
    events,
    records,
    mentors: (Array.isArray(raw.mentors) ? raw.mentors : []).filter((m: any) => m && m.name).slice(0, 12),
    unavailable: (Array.isArray(raw.unavailable) ? raw.unavailable : []).filter((u: any) => u && u.name).slice(0, 40),
    memory: Array.isArray(raw.memory) ? raw.memory.slice(-40) : [],
    recentSignatures: Array.isArray(raw.recentSignatures) ? raw.recentSignatures.slice(-40) : [],
    recentKinds: (Array.isArray(raw.recentKinds) ? raw.recentKinds : []).filter((k: any) => KINDS.includes(k)).slice(-12),
    recentTexts: Array.isArray(raw.recentTexts) ? raw.recentTexts.slice(-90) : [],
    lastProcessedKey: raw.lastProcessedKey || '',
    totalEvents: raw.totalEvents || events.length,
  };
}

// ---- Candidate generation -----------------------------------------------------
interface Candidate {
  kind: NpcLifeKind;
  signature: string;
  weight: number;
  primaryKey: string;   // record key / cooldown identity
  names: string[];      // everyone involved (distinctness + benching)
  build: (rng: () => number) => BuiltEvent;
}
interface BuiltEvent {
  title: string; cause: string; consequence: string;
  npcName: string; npcHandle: string; otherName?: string; otherHandle?: string;
  playerLinked: boolean; socialPost: string; likes: number;
  actorUpdates: ActorUpdate[]; directorUpdates: DirectorUpdate[];
  studioUpdates: StudioUpdate[]; relationshipUpdates: RelationshipUpdate[];
  rivalUpdates: RivalUpdate[]; playerEffects: Partial<NpcLivesWeekResult['playerEffects']>;
  recordPatches: Array<{ key: string; name: string; patch: Partial<NpcLifeRecord> }>;
  mentor?: MentorAvailability;
  unavailable?: Array<{ name: string; reason: string; untilAbsWeek: number }>;
}

const actorUpdate = (id: string, over: Partial<ActorUpdate> = {}): ActorUpdate => ({
  id, fameDelta: 0, popularityDelta: 0, awardsDelta: 0, removeProjects: [], addProjects: [], ...over,
});
const directorUpdate = (id: string, over: Partial<DirectorUpdate> = {}): DirectorUpdate => ({
  id, reputationDelta: 0, awardsDelta: 0, hitsDelta: 0, flopsDelta: 0, ...over,
});
const built = (over: Partial<BuiltEvent> & Pick<BuiltEvent, 'title' | 'cause' | 'consequence' | 'npcName' | 'npcHandle' | 'socialPost'>): BuiltEvent => ({
  playerLinked: false, likes: 4000, actorUpdates: [], directorUpdates: [], studioUpdates: [],
  relationshipUpdates: [], rivalUpdates: [], playerEffects: {}, recordPatches: [], ...over,
});

const AWARD_BODIES: Record<number, string> = {
  2: 'Golden Globes', 6: 'SAG Awards', 8: 'BAFTA', 9: 'Independent Spirit Awards', 10: 'Oscars',
};
const FESTIVAL_HONORS = ['Sundance', 'Cannes', 'Venice', 'Toronto', 'Critics Choice', 'the Gotham Awards'];

export function processNpcLivesWeek(stateIn: NpcLivesState, s: NpcLivesSnapshot): NpcLivesWeekResult {
  const state = ensureNpcLivesState(JSON.parse(JSON.stringify(stateIn)));
  const empty: NpcLivesWeekResult = {
    state, events: [], headlines: [], inbox: [], socialPosts: [],
    actorUpdates: [], directorUpdates: [], studioUpdates: [],
    relationshipUpdates: [], rivalUpdates: [], playerEffects: zeroPlayerEffects(),
  };
  const key = `${s.year}-${s.week}`;
  if (state.lastProcessedKey === key) return empty; // idempotent per week
  state.lastProcessedKey = key;
  const abs = npcLivesAbsWeek(s.week, s.year);
  const rng = seededNpcLivesRng(`npc-lives-${key}`);
  const benched = new Set((s.benchedNames || []).map((n) => n.toLowerCase()));
  const dramaKinds = new Set(s.dramaKinds || []);
  const recentSigs = new Set(state.recentSignatures.filter((r) => abs - r.absWeek < 14).map((r) => r.signature));
  const unavailableNames = new Set(state.unavailable.filter((u) => u.untilAbsWeek > abs).map((u) => u.name.toLowerCase()));

  // Merge per-NPC life records over the snapshot: a retired/married NPC
  // stays retired/married even if another system rewrites the world save.
  const rec = (id: string) => state.records[id];
  const actors = s.actors.map((a) => {
    const r = rec(a.id);
    return {
      ...a,
      fame: clamp(a.fame + (r?.fameDelta || 0)),
      popularity: clamp(a.popularity + (r?.popularityDelta || 0)),
      awardsCount: a.awardsCount + (r?.awardsDelta || 0),
      isRetired: a.isRetired || !!r?.retired,
      relationshipStatus: r?.relationshipStatus || a.relationshipStatus,
      partnerName: r?.partnerName ?? a.partnerName,
      studio: r?.studio || a.studio,
      agency: r?.agency || a.agency,
      currentProjects: a.currentProjects.filter((p) => !(r?.spentProjects || []).includes(p)),
    };
  }).filter((a) => a.name);
  const directors = s.directors.map((d) => {
    const r = rec(d.id);
    return {
      ...d,
      reputation: clamp(d.reputation + (r?.fameDelta || 0)),
      awardsCount: d.awardsCount + (r?.awardsDelta || 0),
      hitsCount: d.hitsCount + (r?.hitsDelta || 0),
      flopsCount: d.flopsCount + (r?.flopsDelta || 0),
      isRetired: d.isRetired || !!r?.retired,
      currentProject: d.currentProject && !(r?.spentProjects || []).includes(d.currentProject) ? d.currentProject : undefined,
    };
  }).filter((d) => d.name);
  const activeActors = actors.filter((a) => !a.isRetired);
  const activeDirectors = directors.filter((d) => !d.isRetired);
  const studios = s.studios.filter((st) => st.name && st.status !== 'Bankrupt');
  const studioByName = (name: string) => studios.find((st) => st.name === name || name.includes(st.name.split(' ')[0]));
  const rivalNames = new Set(s.rivals.filter((r) => !r.resolved).map((r) => r.name.toLowerCase()));
  const nextProject = (taken: string[], r: () => number) => {
    const pool = NPC_FILMS.filter((f) => !taken.includes(f));
    return pool[Math.floor(r() * pool.length)] || NPC_FILMS[0];
  };
  const pickVariant = (variants: string[], r: () => number) => {
    const fresh = variants.filter((v) => !state.recentTexts.includes(v));
    const pool = fresh.length ? fresh : variants;
    return pool[Math.floor(r() * pool.length)];
  };

  const candidates: Candidate[] = [];
  const add = (c: Candidate) => {
    if (recentSigs.has(c.signature)) return;
    if (c.names.some((n) => benched.has(n.toLowerCase()))) return;
    candidates.push(c);
  };

  // -- partner: two single NPC actors find each other -------------------------
  {
    // Someone already claimed as a dating/married partner is not single,
    // even if a legacy seed left their own status stale.
    const claimed = new Set(actors
      .filter((a) => ['Dating', 'Married'].includes(a.relationshipStatus) && a.partnerName)
      .map((a) => a.partnerName!.toLowerCase()));
    const singles = activeActors.filter((a) => ['Single', 'Divorced'].includes(a.relationshipStatus)
      && !claimed.has(a.name.toLowerCase()) && a.age >= 21 && a.age <= 58);
    for (let i = 0; i < Math.min(singles.length, 4); i++) {
      const a = singles[(i * 2) % singles.length];
      const b = singles.find((x) => x.id !== a.id && x.name !== a.name && Math.abs(x.age - a.age) <= 16);
      if (!b) continue;
      add({
        kind: 'partner', signature: `partner:${[a.name, b.name].sort().join('+')}`, weight: 62,
        primaryKey: a.id, names: [a.name, b.name],
        build: (r) => built({
          title: pickVariant([
            `${a.name} and ${b.name} are Hollywood's new couple`,
            `${a.name} + ${b.name}: spotted, confirmed, official`,
            `Love on the lot: ${a.name} and ${b.name}`,
          ], r),
          cause: `Both were single — ${a.name} (${a.studio}) and ${b.name} (${b.studio}) kept landing at the same premieres`,
          consequence: `${a.name} and ${b.name} are now dating; both profiles jump and casting directors start packaging them together`,
          npcName: a.name, npcHandle: a.handle, otherName: b.name, otherHandle: b.handle,
          likes: 9000 + a.fame * 900,
          socialPost: `Some stories you don't act. ${b.handle} ❤️ #HollywoodCouples`,
          actorUpdates: [
            actorUpdate(a.id, { popularityDelta: 3, relationshipStatus: 'Dating', partnerName: b.name }),
            actorUpdate(b.id, { popularityDelta: 3, relationshipStatus: 'Dating', partnerName: a.name }),
          ],
          recordPatches: [
            { key: a.id, name: a.name, patch: { relationshipStatus: 'Dating', partnerName: b.name, popularityDelta: (rec(a.id)?.popularityDelta || 0) + 3 } },
            { key: b.id, name: b.name, patch: { relationshipStatus: 'Dating', partnerName: a.name, popularityDelta: (rec(b.id)?.popularityDelta || 0) + 3 } },
          ],
        }),
      });
    }
    // Relationship-pool NPCs pair off too — the dating pool really changes.
    const pool = (s.relationships || []).filter((r) =>
      ['Stranger', 'Acquaintance'].includes(r.stage) && r.name !== s.partnerName
      && !unavailableNames.has(r.name.toLowerCase()));
    if (pool.length >= 2) {
      const [x, y] = [pool[0], pool[1]];
      add({
        kind: 'partner', signature: `partner-pool:${[x.name, y.name].sort().join('+')}`, weight: 38,
        primaryKey: `name:${x.name}`, names: [x.name, y.name],
        build: (r) => built({
          title: pickVariant([`${x.name} and ${y.name} are off the market`, `${x.name} + ${y.name}: town's quiet new couple`, `Love, locally: ${x.name} and ${y.name}`], r),
          cause: `${x.name}${x.occupation ? ` (${x.occupation})` : ''} and ${y.name}${y.occupation ? ` (${y.occupation})` : ''} met through mutual friends in town`,
          consequence: `Both leave the dating pool — neither is available anymore`,
          npcName: x.name, npcHandle: '', otherName: y.name, likes: 1200,
          socialPost: `Town gossip: ${x.name} and ${y.name} are official 💞 #HollywoodCouples`,
          relationshipUpdates: [
            { id: x.id, name: x.name, levelDelta: -4, unavailableReason: `Dating ${y.name}` },
            { id: y.id, name: y.name, levelDelta: -4, unavailableReason: `Dating ${x.name}` },
          ],
          recordPatches: [
            { key: `name:${x.name}`, name: x.name, patch: { relationshipStatus: 'Dating', partnerName: y.name } },
            { key: `name:${y.name}`, name: y.name, patch: { relationshipStatus: 'Dating', partnerName: x.name } },
          ],
          unavailable: [
            { name: x.name, reason: `Dating ${y.name}`, untilAbsWeek: abs + 52 },
            { name: y.name, reason: `Dating ${x.name}`, untilAbsWeek: abs + 52 },
          ],
        }),
      });
    }
  }

  // -- marry: a dating NPC couple makes it official ---------------------------
  for (const a of activeActors.filter((x) => x.relationshipStatus === 'Dating' && x.partnerName)) {
    const partnerActor = actors.find((x) => x.name === a.partnerName);
    if (partnerActor && ['Dating', 'Married'].includes(partnerActor.relationshipStatus)
      && partnerActor.partnerName && partnerActor.partnerName !== a.name) continue;
    add({
      kind: 'marry', signature: `marry:${[a.name, a.partnerName].sort().join('+')}`, weight: 66,
      primaryKey: a.id, names: [a.name, a.partnerName!],
      build: (r) => built({
        title: pickVariant([
          `${a.name} marries ${a.partnerName}`,
          `Wedding bells: ${a.name} and ${a.partnerName} tie the knot`,
          `${a.name} + ${a.partnerName} say "I do"`,
        ], r),
        cause: `${a.name} and ${a.partnerName} were already dating in public — the engagement was the town's worst-kept secret`,
        consequence: `Married. Power-couple packaging, magazine covers, and both names carry more weight with studios`,
        npcName: a.name, npcHandle: a.handle, otherName: a.partnerName,
        otherHandle: partnerActor?.handle, likes: 14000 + a.fame * 1100,
        socialPost: `Forever starts now ${partnerActor?.handle || ''} 💍 #JustMarried`.trim(),
        actorUpdates: [
          actorUpdate(a.id, { popularityDelta: 4, fameDelta: 1, relationshipStatus: 'Married', partnerName: a.partnerName }),
          ...(partnerActor ? [actorUpdate(partnerActor.id, { popularityDelta: 4, fameDelta: 1, relationshipStatus: 'Married', partnerName: a.name })] : []),
        ],
        recordPatches: [
          { key: a.id, name: a.name, patch: { relationshipStatus: 'Married', partnerName: a.partnerName, popularityDelta: (rec(a.id)?.popularityDelta || 0) + 4, fameDelta: (rec(a.id)?.fameDelta || 0) + 1 } },
          ...(partnerActor ? [{ key: partnerActor.id, name: partnerActor.name, patch: { relationshipStatus: 'Married', partnerName: a.name, popularityDelta: (rec(partnerActor.id)?.popularityDelta || 0) + 4, fameDelta: (rec(partnerActor.id)?.fameDelta || 0) + 1 } }] : []),
        ],
      }),
    });
  }

  // -- hit / flop: a real current project opens -------------------------------
  for (const a of activeActors.filter((x) => x.currentProjects.length > 0).slice(0, 6)) {
    const project = a.currentProjects[0];
    const studio = studioByName(a.studio);
    const hitChance = (a.talent + a.popularity) / 200;
    add({
      kind: 'hit', signature: `hit:${a.name}:${project}`, weight: 58 + hitChance * 14,
      primaryKey: a.id, names: [a.name],
      build: (r) => {
        const gross = Math.round(60 + a.fame * 2.4 + r() * 120);
        const next = nextProject([project], r);
        return built({
          title: pickVariant([
            `"${project}" is a hit — ${a.name} owns the weekend`,
            `${a.name}'s "${project}" breaks out`,
            `Box office: "${project}" overperforms for ${a.name}`,
          ], r),
          cause: `"${project}" opened on ${a.name}'s name (fame ${a.fame}, talent ${a.talent}) for ${a.studio}`,
          consequence: `$${gross}M worldwide and climbing. ${a.name}'s quote jumps; ${a.studio} fast-tracks "${next}" with them attached`,
          npcName: a.name, npcHandle: a.handle, likes: 11000 + a.fame * 1000,
          socialPost: `Thank you for showing up for "${project}" 🍿 This one is yours. #BoxOffice`,
          actorUpdates: [actorUpdate(a.id, { fameDelta: 5, popularityDelta: 4, removeProjects: [project], addProjects: [next] })],
          studioUpdates: studio ? [{ id: studio.id, activeProjectsDelta: 1, marketShareDelta: 0.3 }] : [],
          rivalUpdates: rivalNames.has(a.name.toLowerCase())
            ? [{ name: a.name, rivalryScoreDelta: 3, note: `"${project}" hit $${gross}M — your rival is hotter` }] : [],
          recordPatches: [{ key: a.id, name: a.name, patch: { fameDelta: (rec(a.id)?.fameDelta || 0) + 5, popularityDelta: (rec(a.id)?.popularityDelta || 0) + 4, hitsDelta: (rec(a.id)?.hitsDelta || 0) + 1, spentProjects: [...(rec(a.id)?.spentProjects || []), project].slice(-12) } }],
        });
      },
    });
    add({
      kind: 'flop', signature: `flop:${a.name}:${project}`, weight: 70 - hitChance * 14,
      primaryKey: a.id, names: [a.name],
      build: (r) => {
        const opening = Math.round(4 + r() * 14);
        const budget = Math.round(45 + a.fame + r() * 60);
        const next = nextProject([project], r);
        return built({
          title: pickVariant([
            `"${project}" flops — a rough weekend for ${a.name}`,
            `${a.name}'s "${project}" opens soft`,
            `Box office: "${project}" misses hard`,
          ], r),
          cause: `"${project}" cost $${budget}M and opened to $${opening}M despite ${a.name} (fame ${a.fame}) fronting it for ${a.studio}`,
          consequence: `${a.name}'s quote takes a hit and ${a.studio} trims its slate; their next shot is "${next}" on a smaller bet`,
          npcName: a.name, npcHandle: a.handle, likes: 6000 + a.fame * 500,
          socialPost: `Not every swing connects. Proud of the "${project}" cast, back to work. #BoxOffice`,
          actorUpdates: [actorUpdate(a.id, { fameDelta: -4, popularityDelta: -3, removeProjects: [project], addProjects: [next] })],
          studioUpdates: studio ? [{ id: studio.id, activeProjectsDelta: -1, marketShareDelta: -0.3 }] : [],
          rivalUpdates: rivalNames.has(a.name.toLowerCase())
            ? [{ name: a.name, rivalryScoreDelta: -2, note: `"${project}" flopped — your rival is wounded` }] : [],
          recordPatches: [{ key: a.id, name: a.name, patch: { fameDelta: (rec(a.id)?.fameDelta || 0) - 4, popularityDelta: (rec(a.id)?.popularityDelta || 0) - 3, flopsDelta: (rec(a.id)?.flopsDelta || 0) + 1, spentProjects: [...(rec(a.id)?.spentProjects || []), project].slice(-12) } }],
        });
      },
    });
  }
  for (const d of activeDirectors.filter((x) => x.currentProject).slice(0, 3)) {
    const project = d.currentProject!;
    const flopRisk = d.flopsCount > d.hitsCount ? 12 : 0;
    add({
      kind: 'flop', signature: `flop-dir:${d.name}:${project}`, weight: 44 + flopRisk,
      primaryKey: d.id, names: [d.name],
      build: (r) => built({
        title: pickVariant([`${d.name}'s "${project}" stumbles at the box office`, `"${project}" misses — a hard week for ${d.name}`, `Box office: ${d.name}'s "${project}" opens soft`], r),
        cause: `"${project}" was ${d.name}'s bet for ${d.studio} (reputation ${d.reputation}, ${d.hitsCount} hits / ${d.flopsCount} flops)`,
        consequence: `Reputation dented; ${d.studio} cools on the next ${d.specialty || 'signature'} pitch`,
        npcName: d.name, npcHandle: d.handle, likes: 5000 + d.reputation * 400,
        socialPost: `"${project}" didn't land the way we hoped. The work continues. #BoxOffice`,
        directorUpdates: [directorUpdate(d.id, { reputationDelta: -4, flopsDelta: 1, currentProject: nextProject([project], r), status: d.flopsCount + 1 > d.hitsCount ? 'Flop Magnet' : d.status })],
        recordPatches: [{ key: d.id, name: d.name, patch: { fameDelta: (rec(d.id)?.fameDelta || 0) - 4, flopsDelta: (rec(d.id)?.flopsDelta || 0) + 1, spentProjects: [...(rec(d.id)?.spentProjects || []), project].slice(-12) } }],
      }),
    });
  }

  // -- award: real talent/reputation honoured ---------------------------------
  {
    const body = AWARD_BODIES[s.week] || FESTIVAL_HONORS[(s.week + s.year) % FESTIVAL_HONORS.length];
    const awardWeek = !!AWARD_BODIES[s.week];
    for (const a of [...activeActors].sort((x, y) => y.talent - x.talent).slice(0, 3)) {
      add({
        kind: 'award', signature: `award:${a.name}:${body}:${s.year}`, weight: awardWeek ? 78 : 52,
        primaryKey: a.id, names: [a.name],
        build: (r) => built({
          title: pickVariant([
            `${a.name} wins at ${body}`,
            `🏆 ${a.name} takes home ${body} honours`,
            `${body}: ${a.name} honoured for ${a.currentProjects[0] ? `"${a.currentProjects[0]}"` : 'a career year'}`,
          ], r),
          cause: `${a.name} (talent ${a.talent}, ${a.awardsCount} prior award${a.awardsCount === 1 ? '' : 's'}${a.currentProjects[0] ? `, "${a.currentProjects[0]}"` : ''}) was the voters' pick`,
          consequence: `Award #${a.awardsCount + 1} on the shelf; salary demands and studio interest both rise`,
          npcName: a.name, npcHandle: a.handle, likes: 15000 + a.fame * 1200,
          socialPost: `Honoured beyond words. Thank you, ${body} 🏆 #AwardsSeason`,
          actorUpdates: [actorUpdate(a.id, { fameDelta: 3, popularityDelta: 3, awardsDelta: 1 })],
          rivalUpdates: rivalNames.has(a.name.toLowerCase())
            ? [{ name: a.name, rivalryScoreDelta: 4, note: `${a.name} just won at ${body}` }] : [],
          recordPatches: [{ key: a.id, name: a.name, patch: { fameDelta: (rec(a.id)?.fameDelta || 0) + 3, popularityDelta: (rec(a.id)?.popularityDelta || 0) + 3, awardsDelta: (rec(a.id)?.awardsDelta || 0) + 1 } }],
        }),
      });
    }
    for (const d of [...activeDirectors].sort((x, y) => y.reputation - x.reputation).slice(0, 2)) {
      add({
        kind: 'award', signature: `award-dir:${d.name}:${body}:${s.year}`, weight: awardWeek ? 70 : 46,
        primaryKey: d.id, names: [d.name],
        build: (r) => built({
          title: pickVariant([`${d.name} wins Best Director honours at ${body}`, `🏆 ${body} crowns ${d.name}`, `${body}: directing honours go to ${d.name}`], r),
          cause: `${d.name} (reputation ${d.reputation}, ${d.hitsCount} hits${d.currentProject ? `, "${d.currentProject}"` : ''}) beat a stacked field`,
          consequence: `Award #${d.awardsCount + 1}; every studio wants their next ${d.specialty || 'signature'} project`,
          npcName: d.name, npcHandle: d.handle, likes: 9000 + d.reputation * 700,
          socialPost: `This belongs to the whole "${d.currentProject || 'crew'}" family 🏆 #AwardsSeason`,
          directorUpdates: [directorUpdate(d.id, { reputationDelta: 3, awardsDelta: 1 })],
          recordPatches: [{ key: d.id, name: d.name, patch: { fameDelta: (rec(d.id)?.fameDelta || 0) + 3, awardsDelta: (rec(d.id)?.awardsDelta || 0) + 1 } }],
        }),
      });
    }
  }

  // -- retire: age is real ------------------------------------------------------
  for (const a of activeActors.filter((x) => x.age >= 62)) {
    add({
      kind: 'retire', signature: `retire:${a.name}`, weight: 72,
      primaryKey: a.id, names: [a.name],
      build: (r) => built({
        title: pickVariant([
          `${a.name} announces retirement at ${a.age}`,
          `An era ends: ${a.name} steps away from acting`,
          `${a.name} calls it a career`,
        ], r),
        cause: `${a.name} is ${a.age} with ${a.awardsCount} awards and a fame of ${a.fame} — the farewell tour writes itself`,
        consequence: `Retired. Their roles, brand slots and mentor chair open up for the next generation`,
        npcName: a.name, npcHandle: a.handle, likes: 20000 + a.fame * 1300,
        socialPost: `Thank you for every ticket, every letter, every year. 🎬 #HollywoodLegend`,
        actorUpdates: [actorUpdate(a.id, { isRetired: true, popularityDelta: 5, removeProjects: [...a.currentProjects] })],
        recordPatches: [{ key: a.id, name: a.name, patch: { retired: true, popularityDelta: (rec(a.id)?.popularityDelta || 0) + 5, spentProjects: [...(rec(a.id)?.spentProjects || []), ...a.currentProjects].slice(-12) } }],
        unavailable: [{ name: a.name, reason: 'Retired from acting', untilAbsWeek: abs + 5200 }],
      }),
    });
  }
  for (const d of activeDirectors.filter((x) => x.age >= 68)) {
    add({
      kind: 'retire', signature: `retire-dir:${d.name}`, weight: 68,
      primaryKey: d.id, names: [d.name],
      build: (r) => built({
        title: pickVariant([`Director ${d.name} retires at ${d.age}`, `The final cut: ${d.name} steps away`, `${d.name} calls wrap on a directing career`], r),
        cause: `${d.name} (${d.hitsCount} hits, ${d.awardsCount} awards) has been ${d.status.toLowerCase()} for years — now the chair is empty`,
        consequence: `Retired. ${d.studio} loses its ${d.specialty || 'signature'} anchor; younger directors circle the slate`,
        npcName: d.name, npcHandle: d.handle, likes: 12000 + d.reputation * 800,
        socialPost: `The last call sheet. Thank you, cinema. 🎬 #HollywoodLegend`,
        directorUpdates: [directorUpdate(d.id, { isRetired: true, status: 'Retired', currentProject: '' })],
        recordPatches: [{ key: d.id, name: d.name, patch: { retired: true } }],
        unavailable: [{ name: d.name, reason: 'Retired from directing', untilAbsWeek: abs + 5200 }],
      }),
    });
  }

  // -- feud: NPC vs NPC over shared studio/agency turf -------------------------
  {
    const stars = activeActors.filter((a) => a.fame >= 55);
    for (let i = 0; i < stars.length; i++) {
      for (let j = i + 1; j < stars.length; j++) {
        const [a, b] = [stars[i], stars[j]];
        const shared = a.studio === b.studio ? `${a.studio}` : a.agency === b.agency ? `${a.agency}` : null;
        if (!shared) continue;
        if (dramaKinds.has('rival_feud') && (rivalNames.has(a.name.toLowerCase()) || rivalNames.has(b.name.toLowerCase()))) continue;
        add({
          kind: 'feud', signature: `feud:${[a.name, b.name].sort().join('vs')}`, weight: 56,
          primaryKey: a.id, names: [a.name, b.name],
          build: (r) => built({
            title: pickVariant([
              `${a.name} and ${b.name} are feuding — and it's public`,
              `Cold war at ${shared}: ${a.name} vs ${b.name}`,
              `${a.name} shades ${b.name}; ${b.name} shades back`,
            ], r),
            cause: `Both fight for the same ${shared} oxygen — fame ${a.fame} vs ${b.fame}, one marquee`,
            consequence: `Fan armies mobilise, both profiles spike, and ${shared} has to pick whose next project leads`,
            npcName: a.name, npcHandle: a.handle, otherName: b.name, otherHandle: b.handle,
            likes: 10000 + (a.fame + b.fame) * 600,
            socialPost: `Interesting timing, ${b.handle}. Very interesting. 👀 #FilmTwitter`,
            actorUpdates: [
              actorUpdate(a.id, { popularityDelta: 2, fameDelta: 1 }),
              actorUpdate(b.id, { popularityDelta: 2, fameDelta: 1 }),
            ],
            rivalUpdates: [
              ...(rivalNames.has(a.name.toLowerCase()) ? [{ name: a.name, rivalryScoreDelta: 2, note: `${a.name} is feuding with ${b.name} — distracted, or dangerous` }] : []),
              ...(rivalNames.has(b.name.toLowerCase()) ? [{ name: b.name, rivalryScoreDelta: 2, note: `${b.name} is feuding with ${a.name} — distracted, or dangerous` }] : []),
            ],
            recordPatches: [
              { key: a.id, name: a.name, patch: { feudWith: b.name, popularityDelta: (rec(a.id)?.popularityDelta || 0) + 2, fameDelta: (rec(a.id)?.fameDelta || 0) + 1 } },
              { key: b.id, name: b.name, patch: { feudWith: a.name, popularityDelta: (rec(b.id)?.popularityDelta || 0) + 2, fameDelta: (rec(b.id)?.fameDelta || 0) + 1 } },
            ],
          }),
        });
      }
    }
  }

  // -- mentor: veterans lift the next generation (or, earned, you) -------------
  {
    const veterans = [
      ...activeActors.filter((a) => a.age >= 40 && a.fame >= 80).map((a) => ({ id: a.id, name: a.name, handle: a.handle, age: a.age, power: a.fame, isDirector: false })),
      ...activeDirectors.filter((d) => d.age >= 40 && d.reputation >= 85).map((d) => ({ id: d.id, name: d.name, handle: d.handle, age: d.age, power: d.reputation, isDirector: true })),
    ];
    const juniors = activeActors.filter((a) => a.age <= 38 && a.fame <= 88);
    for (const v of veterans.slice(0, 4)) {
      const mentee = juniors.find((j) => j.id !== v.id && v.age - j.age >= 10);
      if (mentee) {
        add({
          kind: 'mentor', signature: `mentor:${v.name}->${mentee.name}`, weight: 54,
          primaryKey: v.id, names: [v.name, mentee.name],
          build: (r) => built({
            title: pickVariant([
              `${v.name} takes ${mentee.name} under their wing`,
              `Mentor season: ${v.name} is guiding ${mentee.name}`,
              `${mentee.name} lands the mentor every young actor wants: ${v.name}`,
            ], r),
            cause: `${v.name} (age ${v.age}, standing ${v.power}) watched ${mentee.name} (age ${mentee.age}, fame ${mentee.fame}) and made the call`,
            consequence: `${mentee.name}'s craft and profile jump; ${v.name} is now their mentor for the next two months`,
            npcName: v.name, npcHandle: v.handle, otherName: mentee.name, otherHandle: mentee.handle,
            likes: 8000 + v.power * 700,
            socialPost: `Watch ${mentee.handle}. Trust me on this one. 🧭 #SetLife`,
            actorUpdates: [actorUpdate(mentee.id, { fameDelta: 3, popularityDelta: 2 })],
            mentor: { name: v.name, handle: v.handle, menteeName: mentee.name, focus: 'craft & career choices', untilAbsWeek: abs + 8, playerLinked: false },
            recordPatches: [{ key: mentee.id, name: mentee.name, patch: { fameDelta: (rec(mentee.id)?.fameDelta || 0) + 3, popularityDelta: (rec(mentee.id)?.popularityDelta || 0) + 2 } }],
          }),
        });
      }
      // Player mentor ONLY once a real career exists — never for a nobody.
      if ((s.moviesCompleted >= 1 || s.playerFameXp >= 250) && !dramaKinds.has('mentor')) {
        add({
          kind: 'mentor', signature: `mentor:${v.name}->player`, weight: 50,
          primaryKey: v.id, names: [v.name],
          build: (r) => built({
            title: pickVariant([`${v.name} offers to mentor ${s.playerName}`, `${v.name} takes ${s.playerName} under their wing`, `Mentor season: ${v.name} is guiding ${s.playerName}`], r),
            cause: `${v.name} has seen your ${s.moviesCompleted} film${s.moviesCompleted === 1 ? '' : 's'} and ${s.playerFameXp.toLocaleString()} Fame XP — earned attention, not charity`,
            consequence: `A real mentor in your corner for two months: industry respect and craft both rise`,
            npcName: v.name, npcHandle: v.handle, otherName: s.playerName, playerLinked: true,
            likes: 9000 + v.power * 700,
            socialPost: `Some careers you can see coming. ${s.playerName} is one. 🧭 #SetLife`,
            playerEffects: { industryDelta: 2, fameXpDelta: scaleFameXp(25), publicRepDelta: 1 }, // mentor, paid 5
            mentor: { name: v.name, handle: v.handle, menteeName: s.playerName, focus: 'your next moves', untilAbsWeek: abs + 8, playerLinked: true },
          }),
        });
      }
    }
  }

  // -- betrayal: agent / studio / co-star --------------------------------------
  {
    // Studio poach: an actor jumps studios, slates move.
    const poachable = activeActors.filter((a) => a.fame >= 70 && studioByName(a.studio));
    for (const a of poachable.slice(0, 4)) {
      const from = studioByName(a.studio)!;
      const to = studios.find((st) => st.id !== from.id && !st.isPlayerOwned && st.activeProjectsCount >= 3);
      if (!to) continue;
      add({
        kind: 'betrayal', signature: `betray-studio:${a.name}:${from.name}->${to.name}`, weight: 57,
        primaryKey: a.id, names: [a.name],
        build: (r) => built({
          title: pickVariant([
            `${a.name} betrays ${from.name} — signs with ${to.name}`,
            `Poached: ${to.name} steals ${a.name} from ${from.name}`,
            `${a.name} walks out on ${from.name}`,
          ], r),
          cause: `${a.name} (fame ${a.fame}) was ${from.name}'s face — ${to.name} offered the bigger slate and ${a.agency} took the meeting`,
          consequence: `${from.name} loses a star and a slate slot; ${to.name} gains both. Loyalty in this town has a price`,
          npcName: a.name, npcHandle: a.handle, otherName: to.name, otherHandle: to.handle,
          likes: 12000 + a.fame * 900,
          socialPost: `New chapter. ${to.handle} — let's build. 🗡️ #HollywoodDrama`,
          actorUpdates: [actorUpdate(a.id, { studio: to.name, popularityDelta: 2 })],
          studioUpdates: [
            { id: from.id, activeProjectsDelta: -1, marketShareDelta: -0.4 },
            { id: to.id, activeProjectsDelta: 1, marketShareDelta: 0.4 },
          ],
          recordPatches: [{ key: a.id, name: a.name, patch: { studio: to.name, popularityDelta: (rec(a.id)?.popularityDelta || 0) + 2 } }],
        }),
      });
    }
    // Co-star billing steal: shared project, one name eats the other.
    const byProject = new Map<string, typeof activeActors>();
    for (const a of activeActors) for (const p of a.currentProjects) {
      byProject.set(p, [...(byProject.get(p) || []), a]);
    }
    for (const [project, cast] of byProject) {
      if (cast.length < 2) continue;
      const [a, b] = [...cast].sort((x, y) => y.fame - x.fame);
      add({
        kind: 'betrayal', signature: `betray-costar:${a.name}>${b.name}:${project}`, weight: 52,
        primaryKey: a.id, names: [a.name, b.name],
        build: (r) => built({
          title: pickVariant([`${a.name} steals the "${project}" spotlight from ${b.name}`, `"${project}" billing war: ${a.name} eats ${b.name}'s campaign`, `${b.name} frozen out of "${project}" by ${a.name}`], r),
          cause: `Co-stars on "${project}", but the sequel deal and the poster both went to ${a.name} (fame ${a.fame} vs ${b.fame})`,
          consequence: `${b.name}'s camp is furious; ${a.name}'s profile eats the whole campaign`,
          npcName: a.name, npcHandle: a.handle, otherName: b.name, otherHandle: b.handle,
          likes: 9000 + a.fame * 700,
          socialPost: `"${project}" era. Poster says it all. 🗡️ #HollywoodDrama`,
          actorUpdates: [
            actorUpdate(a.id, { fameDelta: 3, popularityDelta: 2 }),
            actorUpdate(b.id, { fameDelta: -2, popularityDelta: -2 }),
          ],
          recordPatches: [
            { key: a.id, name: a.name, patch: { fameDelta: (rec(a.id)?.fameDelta || 0) + 3, popularityDelta: (rec(a.id)?.popularityDelta || 0) + 2 } },
            { key: b.id, name: b.name, patch: { fameDelta: (rec(b.id)?.fameDelta || 0) - 2, popularityDelta: (rec(b.id)?.popularityDelta || 0) - 2 } },
          ],
        }),
      });
    }
    // Player betrayal ONLY from real signed/booked connections.
    const rep = s.agentName || s.managerName;
    if (rep && s.moviesCompleted >= 2 && !dramaKinds.has('mentor')) {
      add({
        kind: 'betrayal', signature: `betray-player-rep:${rep}`, weight: 46,
        primaryKey: `name:${rep}`, names: [rep],
        build: (r) => built({
          title: pickVariant([`${rep} betrays ${s.playerName}`, `${rep} shops ${s.playerName}'s role to a bigger client`, `Knife from inside: ${rep} undercuts ${s.playerName}`], r),
          cause: `Your signed ${s.agentName ? 'agent' : 'manager'} ${rep} has guided ${s.moviesCompleted} films — and just shopped your next role to a bigger client first`,
          consequence: `Trust broken in public: industry respect and press standing both dip until you answer it`,
          npcName: rep, npcHandle: '', otherName: s.playerName, playerLinked: true, likes: 7000,
          socialPost: `Representation is a relationship. Relationships get tested. 🗡️ #HollywoodDrama`,
          playerEffects: { industryDelta: -2, publicRepDelta: -1, fansDelta: -Math.round(Math.max(0, s.playerFans) * 0.005) },
        }),
      });
    }
    const bookedWithCoStar = (s.booked || []).find((b) => (b.coStars || []).length > 0);
    if (bookedWithCoStar) {
      const coStar = bookedWithCoStar.coStars![0];
      add({
        kind: 'betrayal', signature: `betray-player-costar:${coStar}:${bookedWithCoStar.title}`, weight: 48,
        primaryKey: `name:${coStar}`, names: [coStar],
        build: (r) => built({
          title: pickVariant([`${coStar} undercuts ${s.playerName} on "${bookedWithCoStar.title}"`, `"${bookedWithCoStar.title}" press war: ${coStar} goes solo`, `${coStar} freezes ${s.playerName} out of "${bookedWithCoStar.title}"`], r),
          cause: `You are booked together on "${bookedWithCoStar.title}"${bookedWithCoStar.studio ? ` for ${bookedWithCoStar.studio}` : ''} — and ${coStar} just took the press tour solo`,
          consequence: `The film's buzz cools and the town watches how you handle a co-star who plays dirty`,
          npcName: coStar, npcHandle: '', otherName: s.playerName, playerLinked: true, likes: 6500,
          socialPost: `"${bookedWithCoStar.title}" press run — some of us showed up. 🗡️ #HollywoodDrama`,
          playerEffects: { boxOfficeBuzzDelta: -1, industryDelta: -1, fansDelta: -Math.round(Math.max(0, s.playerFans) * 0.003) },
        }),
      });
    }
  }

  // ---- Selection: 3 lives a week (4 in awards weeks), distinct kinds/people --
  const target = AWARD_BODIES[s.week] ? 4 : 3;
  const recentKinds = state.recentKinds.slice(-4);
  const scored = candidates.map((c) => {
    let score = c.weight + rng() * 22;
    if (!recentKinds.includes(c.kind)) score += 18;
    if (state.recentKinds[state.recentKinds.length - 1] === c.kind) score -= 26;
    const last = state.records[c.primaryKey]?.lastEventAbsWeek || 0;
    if (last && abs - last < 3) score -= 30; // per-NPC cooldown
    return { c, score };
  }).sort((a, b) => b.score - a.score);

  const chosen: Candidate[] = [];
  const usedKinds = new Set<NpcLifeKind>();
  const usedNames = new Set<string>();
  for (const { c } of scored) {
    if (chosen.length >= target) break;
    if (usedKinds.has(c.kind)) continue;
    if (c.names.some((n) => usedNames.has(n.toLowerCase()))) continue;
    chosen.push(c); usedKinds.add(c.kind);
    c.names.forEach((n) => usedNames.add(n.toLowerCase()));
  }
  // Tiny town / heavy benching: fill with any remaining distinct-person event.
  if (chosen.length < Math.min(target, candidates.length)) {
    for (const { c } of scored) {
      if (chosen.length >= target) break;
      if (chosen.includes(c)) continue;
      if (c.names.some((n) => usedNames.has(n.toLowerCase()))) continue;
      chosen.push(c); c.names.forEach((n) => usedNames.add(n.toLowerCase()));
    }
  }

  const result: NpcLivesWeekResult = { ...empty, state };
  const newEvents: NpcLifeEvent[] = [];
  chosen.forEach((c, i) => {
    const b = c.build(seededNpcLivesRng(`npc-lives-${key}-${c.signature}`));
    const event: NpcLifeEvent = {
      id: `npclife_${s.year}_${s.week}_${i}_${c.kind}`,
      kind: c.kind, title: b.title, cause: b.cause, consequence: b.consequence,
      npcName: b.npcName, npcHandle: b.npcHandle, otherName: b.otherName, otherHandle: b.otherHandle,
      week: s.week, year: s.year, signature: c.signature,
      playerLinked: b.playerLinked, socialPost: b.socialPost,
    };
    newEvents.push(event);
    result.headlines.push(`${NPC_LIFE_KIND_META[c.kind].icon} TOWN LIVES: ${b.title}`);
    result.socialPosts.push({
      id: `npclife_post_${s.year}_${s.week}_${i}`, kind: c.kind,
      authorName: b.npcName, authorHandle: b.npcHandle || '@hollywoodinsider',
      text: b.socialPost, likes: Math.round(b.likes),
    });
    result.actorUpdates.push(...b.actorUpdates);
    result.directorUpdates.push(...b.directorUpdates);
    result.studioUpdates.push(...b.studioUpdates);
    result.relationshipUpdates.push(...b.relationshipUpdates);
    result.rivalUpdates.push(...b.rivalUpdates);
    for (const [k, v] of Object.entries(b.playerEffects)) {
      (result.playerEffects as any)[k] += v || 0;
    }
    for (const rp of b.recordPatches) {
      const prev = state.records[rp.key] || {
        name: rp.name, fameDelta: 0, popularityDelta: 0, awardsDelta: 0,
        hitsDelta: 0, flopsDelta: 0, spentProjects: [], lastEventAbsWeek: 0,
      };
      state.records[rp.key] = { ...prev, ...rp.patch, name: rp.name, lastEventAbsWeek: abs };
    }
    // Primary NPC cooldown even when the event had no record patch.
    if (!state.records[c.primaryKey] || state.records[c.primaryKey].lastEventAbsWeek !== abs) {
      const prev = state.records[c.primaryKey] || {
        name: b.npcName, fameDelta: 0, popularityDelta: 0, awardsDelta: 0,
        hitsDelta: 0, flopsDelta: 0, spentProjects: [], lastEventAbsWeek: 0,
      };
      state.records[c.primaryKey] = { ...prev, lastEventAbsWeek: abs };
    }
    if (b.mentor) {
      state.mentors = [b.mentor, ...state.mentors.filter((m) => m.name !== b.mentor!.name)].slice(0, 12);
    }
    if (b.unavailable) {
      for (const u of b.unavailable) {
        state.unavailable = [u, ...state.unavailable.filter((x) => x.name !== u.name)].slice(0, 40);
      }
    }
    if (b.playerLinked) {
      result.inbox.push({
        subject: `${NPC_LIFE_KIND_META[c.kind].icon} ${b.title}`,
        body: `${b.cause}.\n\n${b.consequence}.\n\n— Town Lives desk, Week ${s.week}, ${s.year}. This happened because of a real connection in your career; the rest of the town's lives are in the Town Lives panel on Home.`,
      });
    }
    state.recentSignatures = [...state.recentSignatures, { signature: c.signature, absWeek: abs }].slice(-40);
    state.recentKinds = [...state.recentKinds, c.kind].slice(-12);
    state.recentTexts = [...state.recentTexts, b.title].slice(-90);
    state.memory = [...state.memory, {
      key: `npclife:${event.id}`, week: s.week, year: s.year,
      text: `${b.title} — ${b.consequence}`,
    }].slice(-40);
  });

  state.events = [...newEvents, ...state.events].slice(0, 60);
  state.totalEvents += newEvents.length;
  state.mentors = state.mentors.filter((m) => m.untilAbsWeek >= abs);
  state.unavailable = state.unavailable.filter((u) => u.untilAbsWeek > abs);
  result.events = newEvents;

  if (newEvents.length > 0) {
    result.inbox.push({
      subject: `🌆 Town Lives — Week ${s.week}: ${newEvents.map((e) => NPC_LIFE_KIND_META[e.kind].label).join(' · ')}`,
      body: newEvents.map((e) =>
        `${NPC_LIFE_KIND_META[e.kind].icon} ${e.title}\nCause: ${e.cause}.\nConsequence: ${e.consequence}.`,
      ).join('\n\n') + `\n\nThe town lives whether you act or not. Full feed: Town Lives panel on Home.`,
    });
  }
  return result;
}

/** Recent events for the Town Lives panel, newest first. */
export function recentNpcLifeEvents(state: NpcLivesState, limit = 6): NpcLifeEvent[] {
  return [...state.events]
    .sort((a, b) => npcLivesAbsWeek(b.week, b.year) - npcLivesAbsWeek(a.week, a.year))
    .slice(0, limit);
}

/**
 * Apply a week's mutations back onto the living world (actors / directors /
 * studio slate). Pure: returns a new world object; caller persists it.
 */
export function applyNpcLivesToLivingWorld(world: LivingWorldState, result: NpcLivesWeekResult): LivingWorldState {
  const next: LivingWorldState = JSON.parse(JSON.stringify(world));
  for (const u of result.actorUpdates) {
    const a = next.actors.find((x) => x.id === u.id);
    if (!a) continue;
    a.fame = clamp(a.fame + u.fameDelta);
    a.popularity = clamp(a.popularity + u.popularityDelta);
    a.awardsCount += u.awardsDelta;
    if (u.relationshipStatus) a.relationshipStatus = u.relationshipStatus as typeof a.relationshipStatus;
    if (u.partnerName !== undefined) a.partnerName = u.partnerName;
    if (u.studio) a.studio = u.studio;
    if (u.agency) a.agency = u.agency;
    if (u.isRetired) a.isRetired = true;
    a.currentProjects = a.currentProjects.filter((p) => !u.removeProjects.includes(p));
    for (const p of u.addProjects) if (!a.currentProjects.includes(p)) a.currentProjects.push(p);
  }
  for (const u of result.directorUpdates) {
    const d = next.directors.find((x) => x.id === u.id);
    if (!d) continue;
    d.reputation = clamp(d.reputation + u.reputationDelta);
    d.awardsCount += u.awardsDelta;
    d.hitsCount += u.hitsDelta;
    d.flopsCount += u.flopsDelta;
    if (u.isRetired) d.isRetired = true;
    if (u.status) d.status = u.status as typeof d.status;
    if (u.currentProject !== undefined) d.currentProject = u.currentProject || undefined;
  }
  for (const u of result.studioUpdates) {
    const st = next.studios.find((x) => x.id === u.id);
    if (!st) continue;
    st.activeProjectsCount = Math.max(0, Math.min(16, st.activeProjectsCount + u.activeProjectsDelta));
    st.marketSharePct = Math.round(Math.max(0.3, Math.min(38, st.marketSharePct + u.marketShareDelta)) * 10) / 10;
  }
  if (result.headlines.length) {
    next.newsHistory = [...result.headlines, ...(next.newsHistory || [])].slice(0, 80);
  }
  return next;
}

// ---- Persistence ---------------------------------------------------------------
const KEY = 'hollywood_rising_npc_lives_v1';
export function loadNpcLivesState(): NpcLivesState {
  try { return ensureNpcLivesState(JSON.parse(localStorage.getItem(KEY) || 'null')); }
  catch { return emptyNpcLivesState(); }
}
export function saveNpcLivesState(state: NpcLivesState): void {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* best-effort */ }
}
