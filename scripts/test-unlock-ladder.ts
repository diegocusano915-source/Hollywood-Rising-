import { DOOR_DEFS, emptyLadderState, ladderProgress, nextDoor, isDoorOpen, processLadderWeek, LadderSnapshot } from '../src/services/unlockLadder';
let pass = 0, fail = 0; const ok = (c: boolean, m: string) => { c ? pass++ : fail++; if (!c) console.log('FAIL', m); };
const nobody: LadderSnapshot = { week: 1, year: 2026, playerName: 'Peter Star', fameXp: 0, films: 0, fans: 0, money: 2500, principalRoles: 0 };
const doors = ladderProgress(nobody, emptyLadderState());
ok(doors.length === 19, '19 doors');
ok(new Set(DOOR_DEFS.map(d => d.category)).size === 4, '4 categories stations/studios/places/vip');
const openIds = doors.filter(d => d.open).map(d => d.def.id).sort();
ok(JSON.stringify(openIds) === JSON.stringify(['acting-class', 'indie-casting', 'morning-shows']), 'nobody: only 3 starter doors open');
ok(doors.filter(d => !d.open).every(d => d.pct === 0 || d.def.id === 'vip-black-card'), 'locked doors at 0 for nobody (black card cash partial)');
ok(doors.find(d => d.def.id === 'late-night')!.missingText.includes('1.0K more fame XP'), 'late-night missing text exact');
ok(doors.find(d => d.def.id === 'personal-studio')!.reqs.length === 4, 'personal studio 4 real reqs');
// bottleneck: fame done, films missing => pct from films, not averaged
const halfFame = { ...nobody, fameXp: 5000, films: 1 };
const ln = ladderProgress(halfFame).find(d => d.def.id === 'late-night')!;
ok(ln.pct === 33 && !ln.open, 'bottleneck pct 33 (1/3 films)');
// next door = closest locked
const near = { ...nobody, fameXp: 290 };
ok(nextDoor(near)!.def.id === 'vip-insider' && nextDoor(near)!.pct === 96, 'next door VIP Insider 96%');
// real gates mirrored
ok(DOOR_DEFS.find(d => d.id === 'vip-insider')!.reqs[0].need === 300, 'VIP Insider 300 fame (real tier)');
ok(DOOR_DEFS.find(d => d.id === 'vip-legend')!.reqs[0].need === 3000, 'VIP Legend 3000 fame (real tier)');
const studio = DOOR_DEFS.find(d => d.id === 'personal-studio')!;
ok(studio.reqs.some(r => r.metric === 'money' && r.need === 50_000_000) && studio.reqs.some(r => r.metric === 'principalRoles' && r.need === 20), 'studio gate $50M + 20 roles mirrored');
// baseline: star save first seen = silent record, no rewards/spam
const star: LadderSnapshot = { week: 10, year: 2027, playerName: 'Peter Star', fameXp: 6000, films: 16, fans: 20_000_000, money: 80_000_000, principalRoles: 22 };
const b1 = processLadderWeek(emptyLadderState(), star);
ok(b1.headlines.length === 0 && b1.inbox.length === 0 && b1.fameXpDelta === 0, 'baseline silent, no retroactive reward');
ok(Object.keys(b1.state.unlocked).length >= 15, 'baseline records earned doors');
ok(b1.state.baselined, 'baselined flag');
// newly earned door after baseline opens with headline/inbox/reward
const b2 = processLadderWeek(b1.state, { ...star, week: 11, fameXp: 13000, fans: 60_000_000, films: 21, money: 300_000_000 });
ok(b2.newlyOpened.includes('walk-of-fame') && b2.newlyOpened.includes('studio-boardroom'), 'legend doors newly open');
ok(b2.headlines.length === b2.newlyOpened.length && b2.inbox.length === b2.newlyOpened.length, 'headline+inbox per door');
ok(b2.fameXpDelta > 0, 'modest fame reward');
// idempotent same week + no re-open next week
ok(processLadderWeek(b2.state, { ...star, week: 11 }).headlines.length === 0, 'idempotent same week');
ok(processLadderWeek(b2.state, { ...star, week: 12, fameXp: 13000, fans: 60_000_000, films: 21, money: 300_000_000 }).newlyOpened.length === 0, 'no re-open');
// doors stay open after crash (fans/cash/fame collapse)
const crashed = { ...nobody, week: 20, year: 2028 };
ok(ladderProgress(crashed, b2.state).filter(d => d.open).length === Object.keys(b2.state.unlocked).length, 'open doors never close');
ok(isDoorOpen('personal-studio', crashed, b2.state), 'studio door stays open after crash');
ok(!isDoorOpen('walk-of-fame', nobody, emptyLadderState()), 'legend door locked for fresh nobody');
// nobody baseline then first real unlock
const n1 = processLadderWeek(emptyLadderState(), nobody);
ok(Object.keys(n1.state.unlocked).length === 3 && n1.headlines.length === 0, 'nobody baseline = 3 starter doors silent');
const n2 = processLadderWeek(n1.state, { ...nobody, week: 5, fameXp: 320, films: 1 });
ok(n2.newlyOpened.includes('vip-insider') && n2.newlyOpened.includes('access-et'), 'first earned doors open week 5');
ok(n2.fameXpDelta === 4, 'two Nobody-tier doors = paid 2+2 XP (slow-burn)');
// migration: old/partial state shape tolerated
const mig = processLadderWeek({ version: 1, unlocked: {}, history: [], lastProcessedKey: '', baselined: false } as any, nobody);
ok(mig.state.baselined && Object.keys(mig.state.unlocked).length === 3, 'migration-safe');
console.log(`unlock-ladder: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
