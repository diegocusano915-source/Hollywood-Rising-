import {
  emptyChallengeState, generateChallenges, ensureChallenges, processChallengeWeek,
  challengeProgress, challengeAbsWeek, nextMilestone, careerStage,
  ChallengeSnapshot, ChallengeState,
} from '../src/services/weeklyChallenges';

let pass = 0, fail = 0;
const ok = (c: boolean, m: string) => { c ? pass++ : fail++; if (!c) console.log('FAIL', m); };

const nobody: ChallengeSnapshot = {
  week: 1, year: 2026, playerName: 'Peter Star', ownPosts: 0, auditionAbsWeeks: [],
  enrollments: 0, activeCourses: 0, talentTotal: 30, money: 2500, savings: 0, debt: 0,
  partnerName: null, partnerLevel: 0, fans: 0, socialFollowers: 0, fameXp: 0,
  moviesCompleted: 0, bookedCount: 0, interviews: 0, fanClubCreated: false,
  fanClubMembers: 0, activeDeals: 0, studioUnlocked: false, studioProjects: 0,
};

// --- Fresh Week-1 appropriateness ---
ok(careerStage(nobody) === 'nobody', 'fresh is nobody stage');
const starter = generateChallenges(nobody, [], true);
ok(starter.length === 3, 'starter has 3 challenges');
ok(starter.map((c) => c.kind).join(',') === 'post,audition,train', 'starter trio post/audition/train');
ok(!starter.some((c) => ['partner', 'debtPay', 'fansGain', 'interview', 'fanClub', 'endorsement', 'studio'].includes(c.kind)),
  'no impossible starter goals');
ok(starter.every((c) => c.target === 1), 'starter targets all 1');
const staged = ensureChallenges(emptyChallengeState(), nobody);
ok(staged.active?.challenges.length === 3 && staged.streak === 0, 'ensure stages starter, streak 0');
ok(ensureChallenges(staged, nobody) === staged, 'ensure idempotent same week');

// --- Progress from real deltas only ---
const post = starter[0], audition = starter[1], train = starter[2];
ok(!challengeProgress(post, nobody).done, 'post not done with no post');
ok(challengeProgress(post, { ...nobody, ownPosts: 1 }).done, 'post done after 1 own post');
const abs1 = challengeAbsWeek(1, 2026);
ok(!challengeProgress(audition, { ...nobody, auditionAbsWeeks: [abs1 - 5] }).done, 'old audition does not count');
ok(challengeProgress(audition, { ...nobody, auditionAbsWeeks: [abs1] }).done, 'this-week audition counts');
ok(!challengeProgress(train, nobody).done, 'train not done unenrolled');
ok(challengeProgress(train, { ...nobody, enrollments: 1, activeCourses: 1 }).done, 'train done after enrol');

// --- Perfect week: streak builds, modest reward, next set staged ---
const ending1: ChallengeSnapshot = { ...nobody, ownPosts: 1, auditionAbsWeeks: [abs1], enrollments: 1, activeCourses: 1, money: 2100 };
const next1: ChallengeSnapshot = { ...ending1, week: 2 };
const r1 = processChallengeWeek(staged, ending1, next1);
ok(r1.evaluated?.completed === 3 && r1.evaluated?.outcome === 'streak', 'perfect week evaluated 3/3');
ok(r1.state.streak === 1 && r1.state.bestStreak === 1, 'streak 1');
ok(r1.fameXpDelta === 3, 'nobody reward XP capped at 3/wk paid');
ok(r1.fansDelta === 0 && r1.moneyDelta === 0, 'no invented fans/money for nobody');
ok(r1.inbox.length === 1 && r1.headlines.length === 0, 'inbox summary, no fake headline at streak 1');
ok(r1.state.active?.absWeek === challengeAbsWeek(2, 2026), 'week 2 set staged');
ok(r1.state.active!.challenges.every((c) => !['post', 'audition', 'train'].includes(c.kind)) || r1.state.active!.challenges.length === 3,
  'week 2 set exists (rotation benches starter kinds when pool allows)');

// Idempotency: same transition again pays nothing, evaluates nothing.
const r1again = processChallengeWeek(r1.state, ending1, next1);
ok(r1again.evaluated === null && r1again.fameXpDelta === 0 && r1again.state.streak === 1, 'idempotent re-run');

// --- Helper to run a week with a forced active set ---
function runWeek(state: ChallengeState, ending: ChallengeSnapshot, next: ChallengeSnapshot) {
  return processChallengeWeek(state, ending, next);
}
function completeActive(state: ChallengeState, base: ChallengeSnapshot): ChallengeSnapshot {
  // Build an ending snapshot that satisfies every active challenge for real.
  const s: ChallengeSnapshot = { ...base, auditionAbsWeeks: [...base.auditionAbsWeeks] };
  for (const ch of state.active!.challenges) {
    switch (ch.metric) {
      case 'ownPosts': s.ownPosts = ch.baseline + ch.target; break;
      case 'auditions': s.auditionAbsWeeks = [...s.auditionAbsWeeks, ...Array(ch.target - (s.auditionAbsWeeks.filter((w) => w === ch.absWeek).length - ch.baseline)).fill(ch.absWeek)]; break;
      case 'enrollments': s.enrollments = ch.baseline + ch.target; s.activeCourses = Math.max(1, s.activeCourses); break;
      case 'activeCourses': s.activeCourses = Math.max(1, ch.target); break;
      case 'money': s.money = ch.mode === 'floor' ? Math.max(s.money, ch.target) : ch.baseline + ch.target; break;
      case 'savings': s.savings = ch.baseline + ch.target; break;
      case 'debt': s.debt = Math.max(0, ch.baseline - ch.target); break;
      case 'partnerLevel': s.partnerLevel = ch.baseline + ch.target; break;
      case 'audience': s.fans = ch.baseline + ch.target - s.socialFollowers; break;
      case 'fameXp': s.fameXp = ch.baseline + ch.target; break;
      case 'interviews': s.interviews = ch.baseline + ch.target; break;
      case 'fanClubMembers': s.fanClubMembers = ch.baseline + ch.target; break;
      case 'activeDeals': s.activeDeals = Math.max(1, ch.target); break;
      case 'studioProjects': s.studioProjects = ch.baseline + ch.target; break;
    }
  }
  return s;
}

// --- Streak builds to milestone 2, headline + milestone reward once ---
const ending2 = completeActive(r1.state, next1);
const next2: ChallengeSnapshot = { ...ending2, week: 3 };
const r2 = runWeek(r1.state, ending2, next2);
ok(r2.state.streak === 2 && r2.evaluated?.milestone === 2, 'streak 2 milestone');
ok(r2.headlines.length === 1, 'milestone headline is real');
ok(r2.fansDelta === 0 && r2.moneyDelta === 0, 'milestone still no invented fans/money for nobody');
const r2again = runWeek(r2.state, ending2, next2);
ok(r2again.evaluated === null && r2again.fameXpDelta === 0, 'milestone paid once only');

// --- 2/3 holds the streak (paused, not broken) ---
const ending3 = completeActive(r2.state, next2);
// Undo exactly one delta challenge so only 2 complete.
{
  const ch = r2.state.active!.challenges.find((c) => c.mode === 'delta' && c.metric !== 'auditions')
    || r2.state.active!.challenges[0];
  if (ch.metric === 'ownPosts') ending3.ownPosts = ch.baseline;
  else if (ch.metric === 'savings') ending3.savings = ch.baseline;
  else if (ch.metric === 'money') ending3.money = ch.mode === 'floor' ? ch.target - 1 : ch.baseline;
  else if (ch.metric === 'enrollments') { ending3.enrollments = ch.baseline; }
  else if (ch.metric === 'activeCourses') ending3.activeCourses = 0;
  else if (ch.metric === 'auditions') ending3.auditionAbsWeeks = ending3.auditionAbsWeeks.filter((w) => w !== ch.absWeek);
}
const next3: ChallengeSnapshot = { ...ending3, week: 4 };
const r3 = runWeek(r2.state, ending3, next3);
ok(r3.evaluated?.completed === 2 && r3.evaluated?.outcome === 'held', '2/3 holds streak');
ok(r3.state.streak === 2 && r3.state.bestStreak === 2, 'streak paused at 2');

// --- 0/3 breaks the streak honestly ---
const ending4: ChallengeSnapshot = {
  ...next3, ownPosts: 0, auditionAbsWeeks: [], enrollments: 0, activeCourses: 0,
  money: 0, savings: 0, partnerLevel: 0,
};
const next4: ChallengeSnapshot = { ...next3, week: 5, money: 1500 };
const r4 = runWeek(r3.state, ending4, next4);
ok((r4.evaluated?.completed ?? 99) <= 1 && r4.evaluated?.outcome === 'broken', 'poor week breaks streak');
ok(r4.state.streak === 0 && r4.state.bestStreak === 2, 'streak reset, best remembered');

// --- Skipped week resets, no reward ---
const r5 = runWeek(r4.state, { ...next4 }, { ...next4, week: 8 });
ok(r5.evaluated?.outcome === 'skipped' && r5.fameXpDelta === 0 && r5.state.streak === 0, 'skipped week honest reset');

// --- Conditional kinds only from real state ---
const withPartner = generateChallenges({ ...nobody, week: 10, partnerName: 'Alex', partnerLevel: 50, fameXp: 200, moviesCompleted: 1 }, []);
const poolCheck = (snap: ChallengeSnapshot) => {
  // Generate across many weeks; kinds seen must all be eligible for that save.
  const seen = new Set<string>();
  for (let w = 2; w <= 30; w++) generateChallenges({ ...snap, week: w }, []).forEach((c) => seen.add(c.kind));
  return seen;
};
ok(!poolCheck(nobody).has('partner'), 'no partner challenge without partner (29 weeks)');
ok(!poolCheck(nobody).has('debtPay'), 'no debt challenge without debt');
ok(poolCheck({ ...nobody, partnerName: 'Alex', partnerLevel: 50 }).has('partner'), 'partner challenge appears with partner');
ok(poolCheck({ ...nobody, debt: 10000 }).has('debtPay'), 'debt challenge appears with debt');
ok(!poolCheck({ ...nobody, partnerName: 'Alex', partnerLevel: 99 }).has('partner'), 'no partner challenge at max bond');
void withPartner;

// Debt progress: paying down counts, borrowing more does not.
const debtCh = generateChallenges({ ...nobody, week: 6, debt: 10000 }, [])
  .find((c) => c.kind === 'debtPay') || (() => {
    for (let w = 2; w < 40; w++) {
      const c = generateChallenges({ ...nobody, week: w, debt: 10000 }, []).find((x) => x.kind === 'debtPay');
      if (c) return c;
    }
    return null;
  })();
ok(!!debtCh, 'debt challenge generated');
if (debtCh) {
  ok(challengeProgress(debtCh, { ...nobody, debt: 10000 - debtCh.target }).done, 'debt paid down completes');
  ok(!challengeProgress(debtCh, { ...nobody, debt: 12000 }).done, 'more debt does not complete');
  ok(debtCh.target === 500, 'debt target 5% of real debt');
}

// --- Scaling: star targets bigger but capped, rewards capped ---
const star: ChallengeSnapshot = {
  ...nobody, week: 20, fameXp: 3000, fans: 800_000, socialFollowers: 400_000,
  moviesCompleted: 8, money: 2_000_000, ownPosts: 50, interviews: 5,
  fanClubCreated: true, fanClubMembers: 50_000, activeDeals: 2,
  studioUnlocked: true, studioProjects: 3, partnerName: 'Alex', partnerLevel: 60,
};
ok(careerStage(star) === 'star', 'star stage');
const starSet = generateChallenges(star, []);
ok(starSet.length === 3, 'star gets 3');
const starStaged = ensureChallenges(emptyChallengeState(), star);
const starEnding = completeActive(starStaged, star);
const starR = processChallengeWeek(starStaged, starEnding, { ...starEnding, week: 21 });
ok(starR.evaluated?.completed === 3, 'star perfect week completable');
ok(starR.fansDelta > 0 && starR.fansDelta <= 5000, 'star fans reward capped');
ok(starR.moneyDelta === 500, 'star money reward modest');
ok(starR.fameXpDelta === 12, 'star XP reward capped at 12/wk paid');

// --- Rotation / non-repetition over a simulated season ---
{
  let state = ensureChallenges(emptyChallengeState(), { ...nobody, fameXp: 300, moviesCompleted: 2, fans: 20000, partnerName: 'Alex', partnerLevel: 40, money: 20000 });
  const sets: string[] = [];
  let snap: ChallengeSnapshot = { ...nobody, fameXp: 300, moviesCompleted: 2, fans: 20000, partnerName: 'Alex', partnerLevel: 40, money: 20000 };
  for (let w = 1; w <= 12; w++) {
    sets.push(state.active!.challenges.map((c) => c.kind).sort().join('+'));
    const ending = completeActive(state, snap);
    const next: ChallengeSnapshot = { ...ending, week: w + 1, partnerLevel: 40 };
    const res = processChallengeWeek(state, ending, next);
    state = res.state; snap = next;
  }
  const unique = new Set(sets);
  ok(unique.size >= 6, `rotation varied (${unique.size}/12 unique sets)`);
  ok(sets.every((s, i) => i === 0 || s !== sets[i - 1]), 'no identical set two weeks running');
  ok(state.streak === 12 && state.bestStreak === 12, '12 perfect weeks = 12 streak');
  ok(nextMilestone(12) === 16 && nextMilestone(52) === null, 'milestone ladder');
}

// --- Persistence / migration shape ---
{
  const roundTrip = JSON.parse(JSON.stringify(r2.state)) as ChallengeState;
  ok(roundTrip.version === 1 && roundTrip.streak === 2 && !!roundTrip.active, 'state serialises for localStorage');
  const migrated = ensureChallenges({ ...emptyChallengeState(), history: [], lastResult: null }, { ...nobody, week: 30 });
  ok(migrated.active?.week === 30, 'migrated save stages current week, no retroactive credit');
  const midWeek = ensureChallenges(emptyChallengeState(), { ...nobody, week: 5, ownPosts: 7 });
  const postCh = midWeek.active!.challenges.find((c) => c.kind === 'post');
  if (postCh) ok(!challengeProgress(postCh, { ...nobody, week: 5, ownPosts: 7 }).done, 'mid-week staging gives no retroactive post credit');
}

console.log(`weekly-challenges: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
