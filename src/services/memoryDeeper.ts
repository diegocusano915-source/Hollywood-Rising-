/**
 * MEMORY DEEPER — Roadmap 2, Item 11.
 * The town remembers what you actually did, and throws it back weeks later:
 * lies/dodges (interview Community Notes), walkouts, promises made on air,
 * apologies/clapbacks, exes (with their real reason/hostility), enemies
 * (hot rivals), debts (missed/defaulted loans), ignored decisions and
 * scandals from the Director ledger. Every entry is derived from a real
 * save fact — a Week-1 nobody has an empty ledger, nothing sprouts up.
 * One aged memory (>=3 weeks) resurfaces per End Week on a rotating
 * surface — interview trap, socials, casting rooms or press — with small
 * real effects. A fresh negative memory also bends casting score until
 * it cools; goodwill (apology, kept promise, hit) bends it the other way.
 * Deterministic + idempotent per week, persisted, anti-repetition bench.
 */
import { scaleFameXp } from './fameService';
export type MemoryKind = 'lie' | 'walkout' | 'promise' | 'apology' | 'clapback' | 'ex' | 'enemy' | 'debt' | 'ignored' | 'scandal' | 'goodwill';
export type MemorySurface = 'INTERVIEW' | 'SOCIALS' | 'CASTING' | 'PRESS';
export interface TownMemory {
  key: string; kind: MemoryKind; who: string; text: string;
  week: number; year: number; absWeek: number;
  valence: number; // -3..+3
  lastCallbackAbsWeek: number; callbacks: number;
}
export interface MemoryCallback {
  memoryKey: string; kind: MemoryKind; surface: MemorySurface;
  headline: string; body: string; week: number; year: number;
}
export interface MemoryState {
  ledger: TownMemory[]; callbacks: MemoryCallback[];
  lastProcessedKey: string; baselined: boolean;
}
export interface MemorySnapshot {
  week: number; year: number; playerName: string; fans: number; fameXp: number;
  interviews: Array<{ id: string; outlet: string; anchorName: string; week: number; year: number; walkedOut: boolean; communityNote?: string; sentiment: string; bestQuote: string; responseChoice?: string }>;
  exes: Array<{ name: string; hostility: number; reason: string; wasMarried?: boolean; breakupWeek: number; breakupYear: number }>;
  rivals: Array<{ name: string; rivalryScore: number; resolved?: boolean }>;
  loans: Array<{ title: string; balance: number; missedStreak: number; status?: string }>;
  directorMemory: Array<{ key: string; kind: string; text: string; week: number; year: number }>;
}
export interface MemoryWeekResult {
  state: MemoryState; headlines: string[]; inbox: Array<{ subject: string; body: string }>;
  callback: MemoryCallback | null;
  effects: { fansDelta: number; fameXpDelta: number; publicRepDelta: number; industryDelta: number; socialDriftPct: number };
}
const KEY = 'hollywood_rising_memory_deeper_v1';
export const memoryAbsWeek = (w: number, y: number) => y * 52 + w;
export function emptyMemoryState(): MemoryState { return { ledger: [], callbacks: [], lastProcessedKey: '', baselined: false }; }
export function ensureMemoryState(raw: any): MemoryState {
  if (!raw || typeof raw !== 'object') return emptyMemoryState();
  return {
    ledger: Array.isArray(raw.ledger) ? raw.ledger.slice(-80) : [],
    callbacks: Array.isArray(raw.callbacks) ? raw.callbacks.slice(-24) : [],
    lastProcessedKey: raw.lastProcessedKey || '', baselined: !!raw.baselined,
  };
}
export function loadMemoryState(): MemoryState {
  try { return ensureMemoryState(JSON.parse(localStorage.getItem(KEY) || 'null')); } catch { return emptyMemoryState(); }
}
export function saveMemoryState(s: MemoryState) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {} }

export const MEMORY_KIND_META: Record<MemoryKind, { icon: string; label: string }> = {
  lie: { icon: '🤥', label: 'Lie / dodge' }, walkout: { icon: '🚪', label: 'Walkout' },
  promise: { icon: '🤞', label: 'Promise' }, apology: { icon: '🙏', label: 'Apology' },
  clapback: { icon: '🔥', label: 'Clapback' }, ex: { icon: '💔', label: 'Ex' },
  enemy: { icon: '⚔️', label: 'Enemy' }, debt: { icon: '🧾', label: 'Debt' },
  ignored: { icon: '⏳', label: 'Ignored call' }, scandal: { icon: '🗞️', label: 'Scandal' },
  goodwill: { icon: '🌟', label: 'Goodwill' },
};

/** Derive ledger entries from real save facts only. */
export function deriveMemories(s: MemorySnapshot): TownMemory[] {
  const out: TownMemory[] = [];
  const add = (m: Omit<TownMemory, 'absWeek' | 'lastCallbackAbsWeek' | 'callbacks'>) =>
    out.push({ ...m, absWeek: memoryAbsWeek(m.week, m.year), lastCallbackAbsWeek: 0, callbacks: 0 });
  for (const iv of s.interviews) {
    if (iv.communityNote) add({ key: `lie:${iv.id}`, kind: 'lie', who: iv.anchorName, week: iv.week, year: iv.year, valence: -3,
      text: `You dodged the truth with ${iv.anchorName} on ${iv.outlet} — the Community Note is still up` });
    if (iv.walkedOut) add({ key: `walkout:${iv.id}`, kind: 'walkout', who: iv.anchorName, week: iv.week, year: iv.year, valence: -2,
      text: `You walked out on ${iv.anchorName} (${iv.outlet}) live on air` });
    if (/promise|screenshot it|first invite/i.test(iv.bestQuote || '')) add({ key: `promise:${iv.id}`, kind: 'promise', who: iv.anchorName, week: iv.week, year: iv.year, valence: 1,
      text: `On ${iv.outlet} you promised: "${(iv.bestQuote || '').slice(0, 90)}"` });
    if (iv.responseChoice === 'APOLOGIZE') add({ key: `apology:${iv.id}`, kind: 'apology', who: iv.anchorName, week: iv.week, year: iv.year, valence: 2,
      text: `You apologised publicly after the ${iv.outlet} clip` });
    if (iv.responseChoice === 'CLAPBACK') add({ key: `clapback:${iv.id}`, kind: 'clapback', who: iv.anchorName, week: iv.week, year: iv.year, valence: -1,
      text: `You clapped back at the ${iv.outlet} clip instead of letting it die` });
  }
  for (const ex of s.exes) add({ key: `ex:${ex.name}:${ex.breakupYear}-${ex.breakupWeek}`, kind: 'ex', who: ex.name,
    week: ex.breakupWeek, year: ex.breakupYear, valence: ex.hostility >= 70 ? -3 : -1,
    text: `${ex.name} is your ex${ex.wasMarried ? ' (divorced)' : ''} — "${ex.reason}" still stings (hostility ${ex.hostility})` });
  for (const r of s.rivals) if (!r.resolved && r.rivalryScore >= 60)
    add({ key: `enemy:${r.name}`, kind: 'enemy', who: r.name, week: s.week, year: s.year, valence: -2,
      text: `${r.name} is a real enemy now — feud heat ${r.rivalryScore}/100` });
  for (const l of s.loans) {
    if ((l.missedStreak || 0) >= 1 || /default/i.test(l.status || ''))
      add({ key: `debt:${l.title}:${l.missedStreak}`, kind: 'debt', who: 'The bank', week: s.week, year: s.year, valence: -3,
        text: `${l.title}: ${l.missedStreak} missed payment(s) on $${Math.round(l.balance).toLocaleString()} — lenders talk` });
  }
  for (const d of s.directorMemory) {
    if (d.kind === 'ignored') add({ key: `ignored:${d.key}`, kind: 'ignored', who: 'The town', week: d.week, year: d.year, valence: -1, text: d.text });
    else if (d.kind === 'scandal') add({ key: `scandal:${d.key}`, kind: 'scandal', who: 'The press', week: d.week, year: d.year, valence: -2, text: d.text });
    else if (d.kind === 'film' && /hit/i.test(d.text)) add({ key: `goodwill:${d.key}`, kind: 'goodwill', who: 'The town', week: d.week, year: d.year, valence: 2, text: d.text });
    else if (d.kind === 'award') add({ key: `goodwill:${d.key}`, kind: 'goodwill', who: 'The town', week: d.week, year: d.year, valence: 2, text: d.text });
  }
  return out;
}

/** Casting rooms remember: fresh bad memory cools you, goodwill warms you. */
export function memoryCastingDelta(state: MemoryState, week: number, year: number): { delta: number; note: string } {
  const now = memoryAbsWeek(week, year);
  let delta = 0; const reasons: string[] = [];
  for (const m of state.ledger) {
    const age = now - m.absWeek;
    if (age < 0 || age > 26) continue;
    const fade = age <= 8 ? 1 : 0.5;
    if (m.valence <= -2) { delta -= 1.5 * fade; reasons.push(MEMORY_KIND_META[m.kind].label.toLowerCase()); }
    else if (m.valence >= 2) { delta += 1 * fade; reasons.push(MEMORY_KIND_META[m.kind].label.toLowerCase()); }
  }
  delta = Math.max(-6, Math.min(4, Math.round(delta * 2) / 2));
  return { delta, note: delta === 0 ? 'Town memory: nothing fresh bends this casting.' :
    `Town memory bends this casting ${delta > 0 ? '+' : ''}${delta} (${[...new Set(reasons)].slice(0, 3).join(', ')}).` };
}

const SURFACES: MemorySurface[] = ['INTERVIEW', 'SOCIALS', 'CASTING', 'PRESS'];
function callbackCopy(m: TownMemory, surface: MemorySurface, name: string): { headline: string; body: string } {
  const age = 'weeks later';
  switch (surface) {
    case 'INTERVIEW': return { headline: `🎙️ The town remembers: ${m.who} brings it up on air`,
      body: `${age}, it resurfaces in an interview: ${m.text}. ${name} has to answer for it again — anchors keep receipts.` };
    case 'SOCIALS': return { headline: `📱 Receipts: the clip/thread is back`,
      body: `Socials dug it up ${age}: ${m.text}. Fans and haters are quote-posting it all over again.` };
    case 'CASTING': return { headline: `🎬 Casting rooms remember`,
      body: `A casting director mentioned it in the room: ${m.text}. In this town, your file walks in before you do.` };
    default: return { headline: `🗞️ Gossip column: old story, new legs`,
      body: `The column re-ran it ${age}: ${m.text}. ${m.who} has not forgotten, and neither has the press.` };
  }
}

export function processMemoryWeek(prev: MemoryState, s: MemorySnapshot): MemoryWeekResult {
  const state = ensureMemoryState(JSON.parse(JSON.stringify(prev)));
  const key = `${s.year}-${s.week}`;
  const zero = { fansDelta: 0, fameXpDelta: 0, publicRepDelta: 0, industryDelta: 0, socialDriftPct: 0 };
  if (state.lastProcessedKey === key) return { state, headlines: [], inbox: [], callback: null, effects: zero };
  state.lastProcessedKey = key;
  // Merge newly-derived real memories (dedup by key; refresh enemy/debt heat)
  for (const m of deriveMemories(s)) {
    const existing = state.ledger.find((x) => x.key === m.key);
    if (existing) { existing.text = m.text; existing.valence = m.valence; }
    else state.ledger.push(m);
  }
  state.ledger = state.ledger.slice(-80);
  if (!state.baselined) { state.baselined = true; return { state, headlines: [], inbox: [], callback: null, effects: zero }; }
  // One aged memory resurfaces: >=3 weeks old, benched 8 weeks after a callback
  const now = memoryAbsWeek(s.week, s.year);
  const eligible = state.ledger
    .filter((m) => now - m.absWeek >= 3 && (m.lastCallbackAbsWeek === 0 || now - m.lastCallbackAbsWeek >= 8))
    .sort((a, b) => (Math.abs(b.valence) - Math.abs(a.valence)) || (a.absWeek - b.absWeek));
  if (!eligible.length || s.fameXp < 100) return { state, headlines: [], inbox: [], callback: null, effects: zero };
  const m = eligible[now % Math.min(eligible.length, 3)];
  const surface = SURFACES[(now + m.callbacks) % SURFACES.length];
  const copy = callbackCopy(m, surface, s.playerName);
  const callback: MemoryCallback = { memoryKey: m.key, kind: m.kind, surface, headline: copy.headline, body: copy.body, week: s.week, year: s.year };
  m.lastCallbackAbsWeek = now; m.callbacks += 1;
  state.callbacks = [callback, ...state.callbacks].slice(0, 24);
  const bad = m.valence < 0;
  const effects = {
    fansDelta: bad ? -Math.round(Math.min(s.fans * 0.01, 20000)) : Math.round(Math.min(s.fans * 0.01, 20000)),
    fameXpDelta: scaleFameXp(bad ? 5 : 15), // callback, paid 1/3
    publicRepDelta: bad ? -2 : 2,
    industryDelta: surface === 'CASTING' ? (bad ? -2 : 2) : (bad ? -1 : 1),
    socialDriftPct: surface === 'SOCIALS' ? (bad ? -0.01 : 0.01) : 0,
  };
  return { state, headlines: [copy.headline], inbox: [{ subject: copy.headline, body: copy.body }], callback, effects };
}

export function memoryCounts(state: MemoryState): Array<{ kind: MemoryKind; count: number }> {
  const map = new Map<MemoryKind, number>();
  for (const m of state.ledger) map.set(m.kind, (map.get(m.kind) || 0) + 1);
  return [...map.entries()].map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count);
}
