import * as fs from 'fs';
(globalThis as any).localStorage = { _m: {} as any, getItem(k: string) { return this._m[k] ?? null; }, setItem(k: string, v: string) { this._m[k] = v; }, removeItem(k: string) { delete this._m[k]; } };
import {
  emptyCourtState, processCourtWeek, sueNpc, hireTrialLawyer, trialLawyers,
  courtAction, takeCaseFileToCourt, COURT_FAN_GATE,
} from '../src/services/courtEngine';

let pass = 0, fail = 0;
const ok = (n: string, c: boolean) => { c ? pass++ : fail++; console.log(c ? 'PASS' : 'FAIL', n); };
const W = (w: number) => 2026 * 52 + w;

// competitive lawyers: tiers, portraits, records, retainers scale
const lawyers = trialLawyers();
ok('8 competitive trial lawyers', lawyers.length === 8);
ok('tiers Smart/Medium/High/Elite', ['Smart', 'Medium', 'High', 'Elite'].every((t) => lawyers.some((l) => l.tier === t)));
ok('lawyers have portraits + win records', lawyers.every((l) => !!l.portrait && l.wins > 0));
ok('elite retainer > smart retainer', Math.max(...lawyers.filter((l) => l.tier === 'Elite').map((l) => l.retainer)) > Math.max(...lawyers.filter((l) => l.tier === 'Smart').map((l) => l.retainer)));
ok('male+female lawyers', lawyers.some((l) => l.gender === 'Male') && lawyers.some((l) => l.gender === 'Female'));

// nobody: no cases about player, but NPC docket lives
{
  const s = emptyCourtState();
  for (let w = 1; w <= 12; w++) processCourtWeek(s, { absWeek: W(w), playerName: 'Peter Star', fans: 1000, money: 100000 });
  ok('no player cases below 500K fans', s.cases.length === 0);
  ok('NPC vs NPC docket lives', s.docket.length > 0 && s.headlines.length > 0);
  ok('NPC verdicts happen (damages/jail headlines)', s.docket.some((c) => c.status === 'CLOSED'));
}

// famous: cases every 3-4 weeks, never weekly
{
  const s = emptyCourtState();
  let spawnedAt: number[] = [];
  for (let w = 1; w <= 40; w++) {
    const before = s.cases.length;
    processCourtWeek(s, { absWeek: W(w), playerName: 'Peter Star', fans: 2_000_000, money: 50_000_000 });
    if (s.cases.length > before) spawnedAt.push(w);
  }
  ok('player cases spawn after 500K fans', spawnedAt.length >= 2);
  ok('spawn cadence 3-4wk spacing (never weekly)', spawnedAt.every((w, i) => i === 0 || w - spawnedAt[i - 1] >= 3));
  ok('fan gate constant 500K', COURT_FAN_GATE === 500_000);
}

// trial drags 1-2 weeks, verdict lands, money moves
{
  const s = emptyCourtState();
  const r = sueNpc(s, W(1), 'Peter Star', 1_000_000, 10_000_000);
  ok('player can sue NPC actor/director', r.ok && r.courtCase!.kind === 'PLAYER_VS_NPC');
  ok('trial length 1-2 weeks', [1, 2].includes(r.courtCase!.trialWeeksTotal));
  const elite = lawyers.filter((l) => l.tier === 'Elite')[0];
  const hire = hireTrialLawyer(s, r.courtCase!.id, elite.id, 10_000_000);
  ok('hire competitive lawyer sets quality', hire.ok && r.courtCase!.lawyerQuality === elite.quality && hire.cost > 0);
  r.courtCase!.evidenceFor = 95; r.courtCase!.evidenceAgainst = 5; r.courtCase!.juryLean = 60;
  let moneyDelta = 0; let weeks = 0;
  while (r.courtCase!.status !== 'VERDICT' && weeks < 6) {
    const t = processCourtWeek(s, { absWeek: W(2 + weeks), playerName: 'Peter Star', fans: 1_000_000, money: 10_000_000 });
    moneyDelta += t.moneyDelta; weeks++;
  }
  ok('strong case wins verdict with damages to bank', r.courtCase!.verdict === 'WON' && moneyDelta > 0 && s.record.won === 1);
  ok('verdict within drag window (<=3 ticks incl filing)', weeks <= 3);
}

// courtroom actions: evidence, countersue, settle, one move per week
{
  const s = emptyCourtState();
  const r = sueNpc(s, W(1), 'Peter Star', 1_000_000, 10_000_000);
  const id = r.courtCase!.id;
  const before = r.courtCase!.evidenceFor;
  const a1 = courtAction(s, id, 'EVIDENCE', W(1), 10_000_000, 1_000_000);
  ok('present evidence raises evidence', a1.ok && r.courtCase!.evidenceFor > before);
  const a2 = courtAction(s, id, 'MEDIA', W(1), 10_000_000, 1_000_000);
  ok('one courtroom move per week', !a2.ok);
  const cs = courtAction(s, id, 'COUNTERSUE', W(2), 10_000_000, 1_000_000);
  ok('countersue raises stakes', cs.ok && r.courtCase!.countersuit);
  const st = courtAction(s, id, 'SETTLE', W(3), 10_000_000, 1_000_000);
  ok('settlement pays player when suing', st.ok && st.cost < 0 && r.courtCase!.status === 'SETTLED');
}

// criminal: bail, jail/probation on loss, appeal once
{
  const s = emptyCourtState();
  // force a criminal case via repeated famous weeks until one appears (deterministic seeds)
  let crim: any = null;
  for (let w = 1; w <= 60 && !crim; w++) {
    processCourtWeek(s, { absWeek: W(w), playerName: 'Peter Star', fans: 3_000_000, money: 50_000_000 });
    crim = s.cases.find((c) => c.kind === 'CRIMINAL' && ['FILED', 'TRIAL'].includes(c.status));
    // clear civil cases so spawn isn't blocked
    s.cases.forEach((c) => { if (c.kind !== 'CRIMINAL' && ['FILED', 'TRIAL'].includes(c.status)) c.status = 'CLOSED'; });
  }
  ok('criminal charges happen for famous player', !!crim);
  if (crim) {
    ok('bail set on criminal case', crim.bailAmount > 0);
    const bail = courtAction(s, crim.id, 'BAIL', W(70), 50_000_000, 3_000_000);
    ok('post bail', bail.ok && crim.bailPosted && bail.cost === crim.bailAmount);
    crim.evidenceFor = 0; crim.evidenceAgainst = 100; crim.juryLean = -90; crim.lawyerQuality = 20; crim.opponentLawyerQuality = 95;
    let w = 71;
    while (crim.status !== 'VERDICT' && w < 80) processCourtWeek(s, { absWeek: W(w++), playerName: 'Peter Star', fans: 3_000_000, money: 50_000_000 });
    ok('hopeless criminal case loses', crim.verdict === 'LOST');
    ok('sentence is jail or probation+fine', crim.jailWeeks > 0 || crim.probationWeeks > 0);
    const ap = courtAction(s, crim.id, 'APPEAL', W(w), 50_000_000, 3_000_000);
    ok('appeal filed once', ap.ok && crim.status === 'APPEAL');
    const ap2 = courtAction(s, crim.id, 'APPEAL', W(w), 50_000_000, 3_000_000);
    ok('second appeal rejected', !ap2.ok);
  }
}

// jail runs down and releases
{
  const s = emptyCourtState(); s.jailWeeksLeft = 2;
  const t1 = processCourtWeek(s, { absWeek: W(1), playerName: 'Peter Star', fans: 1_000_000, money: 0 });
  const t2 = processCourtWeek(s, { absWeek: W(2), playerName: 'Peter Star', fans: 1_000_000, money: 0 });
  ok('jail weeks count down to release', s.jailWeeksLeft === 0 && t2.messages.some((m) => /Released/.test(m.subject)));
  ok('jail costs energy/fans', t1.energyDelta < 0);
}

// law firm connection + no double tick
{
  const s = emptyCourtState();
  const r = takeCaseFileToCourt(s, W(1), 'Peter Star', 1_000_000, 'Backend Fraud Recovery', 92, 2_000_000);
  ok('court-ready case file taken to court', r.ok && r.courtCase!.evidenceFor === 92 && r.courtCase!.amount === 2_000_000);
  const dup = takeCaseFileToCourt(s, W(1), 'Peter Star', 1_000_000, 'Backend Fraud Recovery', 92, 2_000_000);
  ok('duplicate case file rejected', !dup.ok);
  const t1 = processCourtWeek(s, { absWeek: W(5), playerName: 'Peter Star', fans: 100, money: 0 });
  const t2 = processCourtWeek(s, { absWeek: W(5), playerName: 'Peter Star', fans: 100, money: 0 });
  ok('no double End Week tick', t2.moneyDelta === 0 && t2.messages.length === 0);
}

// wiring
const world = fs.readFileSync('src/components/screens/WorldScreen.tsx', 'utf8');
ok('World has COURT card + view', world.includes("id: 'COURT'") && world.includes('<CourtView'));
const ctx = fs.readFileSync('src/context/GameContext.tsx', 'utf8');
ok('End Week ticks court + inbox', ctx.includes('processCourtWeek') && ctx.includes('Hollywood Court'));
const view = fs.readFileSync('src/components/world/CourtView.tsx', 'utf8');
ok('view: sue, lawyers, jury, bail, appeal', ['SUE AN ACTOR', 'trial lawyer', 'Jury', 'Post bail', 'Appeal'].every((x) => view.includes(x)));

console.log(`\n${pass}/${pass + fail} passed`);
if (fail) process.exit(1);
