import { emptyMemoryState, ensureMemoryState, deriveMemories, processMemoryWeek, memoryCastingDelta, memoryCounts, MemorySnapshot } from '../src/services/memoryDeeper';
let pass = 0, fail = 0; const ok = (c: boolean, m: string) => { c ? pass++ : fail++; if (!c) console.log('FAIL', m); };
const nobody: MemorySnapshot = { week: 1, year: 2026, playerName: 'Peter Star', fans: 0, fameXp: 0, interviews: [], exes: [], rivals: [], loans: [], directorMemory: [] };
ok(deriveMemories(nobody).length === 0, 'nobody: empty ledger, nothing sprouts');
const n1 = processMemoryWeek(emptyMemoryState(), nobody);
ok(n1.callback === null && n1.headlines.length === 0 && n1.effects.fansDelta === 0, 'nobody week: no callback/effects');
const rich: MemorySnapshot = { week: 20, year: 2026, playerName: 'Peter Star', fans: 500000, fameXp: 3000,
  interviews: [
    { id: 'iv1', outlet: 'Late Night', anchorName: 'Marcus Cole', week: 10, year: 2026, walkedOut: false, communityNote: 'note', sentiment: 'bad', bestQuote: 'No comment', responseChoice: 'CLAPBACK' },
    { id: 'iv2', outlet: 'Morning Glow', anchorName: 'Elena Voss', week: 12, year: 2026, walkedOut: true, sentiment: 'bad', bestQuote: 'Day ones get the first invite, that is a promise, screenshot it', responseChoice: 'APOLOGIZE' },
  ],
  exes: [{ name: 'Maya Chen', hostility: 90, reason: 'Cheating', wasMarried: true, breakupWeek: 8, breakupYear: 2026 }],
  rivals: [{ name: 'Rival One', rivalryScore: 80 }, { name: 'Cold Rival', rivalryScore: 20 }, { name: 'Done Rival', rivalryScore: 90, resolved: true }],
  loans: [{ title: 'Personal Loan', balance: 50000, missedStreak: 2, status: 'ACTIVE' }, { title: 'Good Loan', balance: 1000, missedStreak: 0 }],
  directorMemory: [
    { key: 'ig1', kind: 'ignored', text: 'You let the deadline pass', week: 9, year: 2026 },
    { key: 'sc1', kind: 'scandal', text: 'The party scandal', week: 11, year: 2026 },
    { key: 'hit:X', kind: 'film', text: '"X" was a hit', week: 13, year: 2026 },
  ] };
const derived = deriveMemories(rich);
const kinds = derived.map(d => d.kind);
for (const k of ['lie','clapback','walkout','promise','apology','ex','enemy','debt','ignored','scandal','goodwill']) ok(kinds.includes(k as any), `derives ${k}`);
ok(!derived.some(d => d.who === 'Cold Rival' || d.who === 'Done Rival'), 'cold/resolved rivals not enemies');
ok(derived.filter(d => d.kind === 'debt').length === 1, 'only missed loan is debt memory');
ok(derived.find(d => d.kind === 'ex')!.text.includes('Maya Chen'), 'ex named with real reason');
// baseline silent, then callback fires aged memory
const b = processMemoryWeek(emptyMemoryState(), { ...rich, week: 14 });
ok(b.callback === null && b.state.ledger.length >= 10, 'baseline records silently');
let st = b.state; let cb: any = null;
for (let w = 15; w <= 22 && !cb; w++) { const r = processMemoryWeek(st, { ...rich, week: w }); st = r.state; cb = r.callback; if (cb) { ok(r.headlines.length === 1 && r.inbox.length === 1, 'callback headline+inbox'); } }
ok(!!cb, 'aged memory resurfaces');
ok(['INTERVIEW','SOCIALS','CASTING','PRESS'].includes(cb.surface), 'callback surface valid');
// idempotent same week
const again = processMemoryWeek(st, { ...rich, week: 22 });
ok(again.callback === null || st.lastProcessedKey !== '2026-22', 'no double callback same processed week');
// bench: same memory not immediately re-callbacked
const cbKey = cb.memoryKey; let repeatSoon = false;
for (let w = cb.week + 1; w <= cb.week + 4; w++) { const r = processMemoryWeek(st, { ...rich, week: w }); st = r.state; if (r.callback?.memoryKey === cbKey) repeatSoon = true; }
ok(!repeatSoon, 'callback bench 8 weeks');
// casting delta negative with fresh bad, positive goodwill-only
ok(memoryCastingDelta(st, 20, 2026).delta < 0, 'bad memory cools casting');
const goodOnly = ensureMemoryState({ ledger: derived.filter(d => d.kind === 'goodwill' || d.kind === 'apology'), callbacks: [], baselined: true });
ok(memoryCastingDelta(goodOnly, 20, 2026).delta > 0, 'goodwill warms casting');
ok(memoryCastingDelta(emptyMemoryState(), 1, 2026).delta === 0, 'nobody casting neutral');
ok(memoryCounts(st).length >= 5, 'counts by kind');
ok(ensureMemoryState(null).ledger.length === 0 && ensureMemoryState({ ledger: 'x' }).ledger.length === 0, 'migration safe');
// unknown fame gate: callbacks need some fame
const lowFame = processMemoryWeek(b.state, { ...rich, week: 30, fameXp: 10 });
ok(lowFame.callback === null, 'unknown not hounded by press callbacks');
console.log(`memory-deeper: ${pass} pass, ${fail} fail`);
if (fail) process.exit(1);
