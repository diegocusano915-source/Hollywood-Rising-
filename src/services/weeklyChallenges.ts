/**
 * WEEKLY CHALLENGES + STREAKS — Roadmap 2, item 9.
 *
 * Three real goals a week, drawn only from what this player can actually
 * do in their current save, measured only from real deltas between the
 * week-start baseline snapshot and the live/end-of-week snapshot.
 *
 * Doctrine (Peter's rules):
 *  - Week-1 nobody gets starter goals they can finish (post once, apply
 *    to a callboard role, enrol in training) — never a partner date with
 *    no partner, debt repayment with no debt, or a huge follower target.
 *  - Progress is never invented: posts count the player's OWN posts
 *    (writer-generated posts are excluded), auditions count applications
 *    actually submitted that week, money/savings/debt/partner-bond/
 *    fan-club/interview/endorsement/studio numbers come from the save.
 *  - Rewards are modest, capped by career stage, paid once per week at
 *    End Week, idempotent per absolute week. No fake fame/fans/money,
 *    no headline unless the week was really completed.
 *  - Streak: finish all 3 = streak +1; finish 2 = streak held (paused,
 *    not broken); finish 0-1 or skip a week = streak resets honestly.
 *  - Rotation: seeded by absolute week + player, last week's kinds are
 *    benched when the eligible pool is big enough, categories diversify
 *    so the same set does not repeat week after week.
 *  - Persisted localStorage, migration-safe, fresh character resets.
 */

export type ChallengeKind =
  | 'post' | 'audition' | 'train' | 'partner' | 'bankKeep' | 'bankGrow'
  | 'savings' | 'debtPay' | 'fansGain' | 'fameGain' | 'interview'
  | 'fanClub' | 'endorsement' | 'studio';

export type ChallengeCategory = 'SOCIAL' | 'CAREER' | 'MONEY' | 'LIFE';
export type ChallengeMode = 'delta' | 'floor' | 'debtDown';

/** Real save facts the challenges read. Built in GameContext. */
export interface ChallengeSnapshot {
  week: number;
  year: number;
  playerName: string;
  /** Player's own posts across platforms (writer posts excluded). */
  ownPosts: number;
  /** Absolute weeks of every audition application still on file. */
  auditionAbsWeeks: number[];
  /** Active + completed course enrolments. */
  enrollments: number;
  activeCourses: number;
  talentTotal: number;
  money: number;
  savings: number;
  debt: number;
  partnerName: string | null;
  partnerLevel: number;
  fans: number;
  socialFollowers: number;
  fameXp: number;
  moviesCompleted: number;
  bookedCount: number;
  /** Completed interviews on record (aftermath records). */
  interviews: number;
  fanClubCreated: boolean;
  fanClubMembers: number;
  /** Active endorsement/sponsorship deals. */
  activeDeals: number;
  studioUnlocked: boolean;
  studioProjects: number;
}

export interface WeeklyChallenge {
  id: string;
  kind: ChallengeKind;
  category: ChallengeCategory;
  icon: string;
  title: string;
  detail: string;
  mode: ChallengeMode;
  /** Metric key read from the snapshot (see metricValue). */
  metric: string;
  /** Value at week start; progress is measured against this. */
  baseline: number;
  /** Delta to reach, floor to hold, or debt amount to pay down. */
  target: number;
  unit: string;
  absWeek: number;
}

export interface WeekResult {
  absWeek: number;
  week: number;
  year: number;
  completed: number;
  total: number;
  kinds: ChallengeKind[];
  streakAfter: number;
  outcome: 'streak' | 'held' | 'broken' | 'skipped';
  fansReward: number;
  fameXpReward: number;
  moneyReward: number;
  milestone: number | null;
}

export interface ChallengeState {
  version: 1;
  active: { absWeek: number; week: number; year: number; challenges: WeeklyChallenge[] } | null;
  streak: number;
  bestStreak: number;
  totalCompleted: number;
  totalWeeks: number;
  lastResult: WeekResult | null;
  history: WeekResult[];
  lastEvaluatedAbsWeek: number;
}

export const emptyChallengeState = (): ChallengeState => ({
  version: 1, active: null, streak: 0, bestStreak: 0,
  totalCompleted: 0, totalWeeks: 0, lastResult: null, history: [],
  lastEvaluatedAbsWeek: 0,
});

const KEY = 'hollywood_rising_weekly_challenges_v1';
export function loadChallengeState(): ChallengeState {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && parsed.version === 1) return { ...emptyChallengeState(), ...parsed };
    }
  } catch { /* fresh */ }
  return emptyChallengeState();
}
export function saveChallengeState(s: ChallengeState) {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full/blocked */ }
}

export const challengeAbsWeek = (week: number, year: number) => year * 52 + week;
export const STREAK_MILESTONES = [2, 4, 6, 8, 12, 16, 26, 52];
export const nextMilestone = (streak: number): number | null =>
  STREAK_MILESTONES.find((m) => m > streak) ?? null;

export const fmtMoney = (n: number) =>
  n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `$${(n / 1e3).toFixed(1)}K` : `$${Math.round(n)}`;
export const fmtNum = (n: number) =>
  n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}K` : `${Math.round(n)}`;

type Stage = 'nobody' | 'rising' | 'star' | 'superstar';
export function careerStage(s: ChallengeSnapshot): Stage {
  const audience = s.fans + s.socialFollowers;
  if (s.fameXp >= 5000 || audience >= 5_000_000 || s.moviesCompleted >= 15) return 'superstar';
  if (s.fameXp >= 1200 || audience >= 250_000 || s.moviesCompleted >= 6) return 'star';
  if (s.fameXp >= 150 || audience >= 5_000 || s.moviesCompleted >= 1 || s.bookedCount >= 1) return 'rising';
  return 'nobody';
}

function metricValue(metric: string, s: ChallengeSnapshot, absWeek: number): number {
  switch (metric) {
    case 'ownPosts': return s.ownPosts;
    case 'auditions': return s.auditionAbsWeeks.filter((w) => w === absWeek).length;
    case 'enrollments': return s.enrollments;
    case 'activeCourses': return s.activeCourses;
    case 'money': return s.money;
    case 'savings': return s.savings;
    case 'debt': return s.debt;
    case 'partnerLevel': return s.partnerLevel;
    case 'audience': return s.fans + s.socialFollowers;
    case 'fameXp': return s.fameXp;
    case 'interviews': return s.interviews;
    case 'fanClubMembers': return s.fanClubMembers;
    case 'activeDeals': return s.activeDeals;
    case 'studioProjects': return s.studioProjects;
    default: return 0;
  }
}

export interface ChallengeProgress {
  current: number;
  target: number;
  pct: number;
  done: boolean;
  text: string;
}

export function challengeProgress(ch: WeeklyChallenge, s: ChallengeSnapshot): ChallengeProgress {
  const now = metricValue(ch.metric, s, ch.absWeek);
  let current: number;
  if (ch.mode === 'floor') current = now;
  else if (ch.mode === 'debtDown') current = Math.max(0, ch.baseline - now);
  else current = Math.max(0, now - ch.baseline);
  const done = current >= ch.target;
  const pct = ch.target > 0 ? Math.min(100, Math.floor((current / ch.target) * 100)) : 100;
  const fmt = ch.unit === '$' ? fmtMoney : fmtNum;
  const text = ch.mode === 'floor'
    ? `${fmt(current)} / ${fmt(ch.target)}${ch.unit === '$' ? '' : ` ${ch.unit}`}`
    : `${fmt(Math.min(current, ch.target))} / ${fmt(ch.target)}${ch.unit === '$' ? '' : ` ${ch.unit}`}`;
  return { current, target: ch.target, pct: done ? 100 : pct, done, text };
}

// ---------------------------------------------------------------------------
// Challenge pool: only kinds the player's real save makes possible.
// ---------------------------------------------------------------------------
interface Candidate extends Omit<WeeklyChallenge, 'id' | 'absWeek'> { weight: number }

function candidates(s: ChallengeSnapshot, absWeek: number): Candidate[] {
  const stage = careerStage(s);
  const out: Candidate[] = [];
  const add = (c: Candidate) => out.push(c);

  // SOCIAL — own posts only; manual cap is 2/week, so target never above 2.
  add({
    kind: 'post', category: 'SOCIAL', icon: '📱', weight: 10,
    title: stage === 'nobody' ? 'Introduce yourself' : 'Post for your audience',
    detail: 'Publish a post yourself on X, Facebook, Instagram or YouTube (writer posts do not count).',
    mode: 'delta', metric: 'ownPosts', baseline: s.ownPosts,
    target: stage === 'star' || stage === 'superstar' ? 2 : 1, unit: 'posts',
  });

  // CAREER — auditions, unless already filming two projects at once.
  if (s.bookedCount < 2) {
    add({
      kind: 'audition', category: 'CAREER', icon: '🎬', weight: 10,
      title: stage === 'nobody' ? 'Apply for your first role' : 'Chase the next role',
      detail: 'Submit an application to a callboard project this week.',
      mode: 'delta', metric: 'auditions',
      baseline: s.auditionAbsWeeks.filter((w) => w === absWeek).length,
      target: 1, unit: 'applications',
    });
  }

  // CAREER — training: enrol if free, stay enrolled if already in class.
  if (s.activeCourses > 0) {
    add({
      kind: 'train', category: 'CAREER', icon: '🎭', weight: 7,
      title: 'Stay in training',
      detail: 'Keep your acting course running through End Week — the weekly energy is the work.',
      mode: 'floor', metric: 'activeCourses', baseline: s.activeCourses, target: 1, unit: 'courses',
    });
  } else if (s.money >= 150) {
    add({
      kind: 'train', category: 'CAREER', icon: '🎭', weight: 9,
      title: s.enrollments === 0 ? 'Start acting training' : 'Train the craft',
      detail: 'Enrol in an acting-school course this week.',
      mode: 'delta', metric: 'enrollments', baseline: s.enrollments, target: 1, unit: 'courses',
    });
  }

  // LIFE — partner only when a partner really exists and bond can grow.
  if (s.partnerName && s.partnerLevel < 97) {
    add({
      kind: 'partner', category: 'LIFE', icon: '💛', weight: 8,
      title: `Time with ${s.partnerName}`,
      detail: `Spend real time together and raise your bond with ${s.partnerName} by 3.`,
      mode: 'delta', metric: 'partnerLevel', baseline: s.partnerLevel, target: 3, unit: 'bond',
    });
  }

  // MONEY — debt only when debt really exists.
  if (s.debt > 0) {
    const pay = Math.max(50, Math.min(s.debt, Math.round(s.debt * 0.05)));
    add({
      kind: 'debtPay', category: 'MONEY', icon: '💸', weight: 9,
      title: 'Pay down real debt',
      detail: `Reduce your total debt (${fmtMoney(s.debt)}) by ${fmtMoney(pay)} this week.`,
      mode: 'debtDown', metric: 'debt', baseline: s.debt, target: pay, unit: '$',
    });
  }

  // MONEY — savings deposit when there is cash to move.
  if (s.money >= 500) {
    const deposit = stage === 'nobody' ? 100 : stage === 'rising' ? 500
      : Math.min(50_000, Math.max(2_500, Math.round(s.money * 0.02)));
    if (deposit <= s.money * 0.5) {
      add({
        kind: 'savings', category: 'MONEY', icon: '🏦', weight: 6,
        title: 'Feed the savings account',
        detail: `Deposit ${fmtMoney(deposit)} into savings this week.`,
        mode: 'delta', metric: 'savings', baseline: s.savings, target: deposit, unit: '$',
      });
    }
  }

  // MONEY — keep or grow the bank balance, scaled to stage.
  if (s.money > 0) {
    if (stage === 'nobody' || stage === 'rising') {
      const floor = Math.max(0, Math.floor(s.money * 0.8 / 50) * 50);
      add({
        kind: 'bankKeep', category: 'MONEY', icon: '💰', weight: 6,
        title: 'Protect the bank balance',
        detail: `Finish the week with at least ${fmtMoney(floor)} in the bank — no splurging it away.`,
        mode: 'floor', metric: 'money', baseline: s.money, target: floor, unit: '$',
      });
    } else {
      const grow = Math.min(250_000, Math.max(1_000, Math.round(s.money * 0.02)));
      add({
        kind: 'bankGrow', category: 'MONEY', icon: '💰', weight: 6,
        title: 'Grow the bank balance',
        detail: `End the week ${fmtMoney(grow)} richer than you started it — salary, deals, residuals.`,
        mode: 'delta', metric: 'money', baseline: s.money, target: grow, unit: '$',
      });
    }
  }

  // SOCIAL — audience growth only once an audience really exists.
  const audience = s.fans + s.socialFollowers;
  if (audience >= 1_000) {
    const gain = Math.max(25, Math.min(100_000, Math.round(audience * 0.005)));
    add({
      kind: 'fansGain', category: 'SOCIAL', icon: '📈', weight: 5,
      title: 'Grow the audience',
      detail: `Gain ${fmtNum(gain)} real fans/followers this week — posts, releases and press move this.`,
      mode: 'delta', metric: 'audience', baseline: audience, target: gain, unit: 'fans',
    });
  }

  // CAREER — fame XP only for a working career that can earn it.
  if (stage !== 'nobody') {
    add({
      kind: 'fameGain', category: 'CAREER', icon: '⭐', weight: 5,
      title: 'Build real fame',
      detail: 'Earn fame XP from real work this week — filming, releases, press, awards.',
      mode: 'delta', metric: 'fameXp', baseline: s.fameXp,
      target: stage === 'rising' ? 10 : stage === 'star' ? 25 : 50, unit: 'XP',
    });
  }

  // CAREER — interviews only once invites are realistic (done one, or known).
  if (s.interviews >= 1 || s.fameXp >= 800) {
    add({
      kind: 'interview', category: 'CAREER', icon: '🎙️', weight: 6,
      title: 'Work the press',
      detail: 'Complete a radio/TV/podcast interview this week.',
      mode: 'delta', metric: 'interviews', baseline: s.interviews, target: 1, unit: 'interviews',
    });
  }

  // SOCIAL — fan club only when one really exists.
  if (s.fanClubCreated && s.fanClubMembers > 0) {
    const gain = Math.max(10, Math.min(50_000, Math.round(s.fanClubMembers * 0.02)));
    add({
      kind: 'fanClub', category: 'SOCIAL', icon: '👥', weight: 6,
      title: 'Grow the fan club',
      detail: `Add ${fmtNum(gain)} real members to your fan club this week.`,
      mode: 'delta', metric: 'fanClubMembers', baseline: s.fanClubMembers, target: gain, unit: 'members',
    });
  }

  // MONEY — endorsements only at deal-making stage.
  if (s.activeDeals >= 1 || (s.fameXp >= 800 && s.moviesCompleted >= 2)) {
    add({
      kind: 'endorsement', category: 'MONEY', icon: '🤝', weight: 5,
      title: s.activeDeals >= 1 ? 'Keep a brand deal alive' : 'Land a brand deal',
      detail: s.activeDeals >= 1
        ? 'Finish the week with at least one active endorsement/sponsorship deal.'
        : 'Sign an endorsement or sponsorship deal this week.',
      mode: 'floor', metric: 'activeDeals', baseline: s.activeDeals, target: 1, unit: 'deals',
    });
  }

  // CAREER — personal studio only once unlocked.
  if (s.studioUnlocked) {
    add({
      kind: 'studio', category: 'CAREER', icon: '🏢', weight: 6,
      title: 'Feed your studio',
      detail: 'Put a new project on your studio slate this week.',
      mode: 'delta', metric: 'studioProjects', baseline: s.studioProjects, target: 1, unit: 'projects',
    });
  }

  return out;
}

// Deterministic seeded shuffle (mulberry32) — same week+player, same set.
function hashSeed(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function generateChallenges(
  s: ChallengeSnapshot,
  recentKinds: ChallengeKind[] = [],
  firstWeek = false,
): WeeklyChallenge[] {
  const absWeek = challengeAbsWeek(s.week, s.year);
  const pool = candidates(s, absWeek);
  const stage = careerStage(s);

  // First-ever week for a nobody: the achievable starter trio, always.
  if (stage === 'nobody' && firstWeek) {
    const starter: ChallengeKind[] = ['post', 'audition', 'train'];
    const picked = starter
      .map((k) => pool.find((c) => c.kind === k))
      .filter(Boolean) as Candidate[];
    if (picked.length === 3) {
      return picked.map((c, i) => ({ ...strip(c), id: `ch_${absWeek}_${c.kind}_${i}`, absWeek }));
    }
  }

  // Bench last week's kinds when the pool can afford it (anti-repetition).
  let eligible = pool.filter((c) => !recentKinds.includes(c.kind));
  if (eligible.length < 3) eligible = pool;

  const rand = rng(hashSeed(`${s.playerName}|${absWeek}`));
  const scored = eligible
    .map((c) => ({ c, score: c.weight * (0.55 + rand()) }))
    .sort((a, b) => b.score - a.score);

  const picked: Candidate[] = [];
  const usedCategories = new Set<ChallengeCategory>();
  // First pass: category diversity. Second pass: fill any remaining slots.
  for (const pass of [0, 1]) {
    for (const { c } of scored) {
      if (picked.length >= 3) break;
      if (picked.some((p) => p.kind === c.kind)) continue;
      if (pass === 0 && usedCategories.has(c.category)) continue;
      picked.push(c);
      usedCategories.add(c.category);
    }
  }
  return picked.map((c, i) => ({ ...strip(c), id: `ch_${absWeek}_${c.kind}_${i}`, absWeek }));
}

function strip(c: Candidate): Omit<WeeklyChallenge, 'id' | 'absWeek'> {
  const { weight: _weight, ...rest } = c;
  return rest;
}

// ---------------------------------------------------------------------------
// Rewards: modest, stage-capped, once per evaluated week.
// ---------------------------------------------------------------------------
export function weekRewards(s: ChallengeSnapshot, completed: number, streakAfter: number, milestone: number | null) {
  const stage = careerStage(s);
  const audience = s.fans + s.socialFollowers;
  // PAID fame table (slow-burn era): weekly cap by stage, all-three and
  // milestone fame included in the cap — nobody 3/wk max, rising 6,
  // star 12, superstar 18. Challenges are a drip, never a fame engine.
  const weeklyCap = stage === 'nobody' ? 3 : stage === 'rising' ? 6 : stage === 'star' ? 12 : 18;
  const perChallengeXp = weeklyCap / 3;
  let fameXpReward = Math.min(weeklyCap, Math.max(0, completed) * perChallengeXp);
  let fansReward = 0;
  let moneyReward = 0;
  if (completed >= 3) {
    // Fans only scale off a real audience; a nobody gets XP, not invented fans.
    fansReward = audience >= 100 ? Math.min(5_000, Math.max(5, Math.round(audience * 0.002))) : 0;
    moneyReward = stage === 'nobody' ? 0 : stage === 'rising' ? 100 : stage === 'star' ? 500 : 2_000;
  }
  if (milestone) {
    // Milestone fame stays inside the weekly cap (a milestone week is an
    // all-three week, so it is already at cap); fans/money still celebrate.
    fameXpReward = Math.min(weeklyCap, fameXpReward + 1);
    fansReward += audience >= 100 ? Math.min(10_000, milestone * Math.max(10, Math.round(audience * 0.001))) : 0;
    moneyReward += stage === 'nobody' ? 0 : Math.min(5_000, milestone * 100);
  }
  void streakAfter;
  return { fansReward, fameXpReward, moneyReward };
}

export interface ChallengeWeekResult {
  state: ChallengeState;
  headlines: string[];
  inbox: Array<{ subject: string; body: string }>;
  fansDelta: number;
  fameXpDelta: number;
  moneyDelta: number;
  evaluated: WeekResult | null;
}

/**
 * End-Week tick. `ending` is the real save at the close of the active
 * week; `next` is the real save at the start of the new week (baseline
 * for the fresh set). Idempotent: re-running the same transition pays
 * nothing twice. Also stages the very first set when none exists.
 */
export function processChallengeWeek(
  prev: ChallengeState,
  ending: ChallengeSnapshot,
  next: ChallengeSnapshot,
): ChallengeWeekResult {
  const state: ChallengeState = JSON.parse(JSON.stringify(prev || emptyChallengeState()));
  const none: ChallengeWeekResult = {
    state, headlines: [], inbox: [], fansDelta: 0, fameXpDelta: 0, moneyDelta: 0, evaluated: null,
  };
  const nextAbs = challengeAbsWeek(next.week, next.year);

  // Already staged for the new week and nothing left to evaluate.
  if (state.active && state.active.absWeek >= nextAbs) return none;

  let evaluated: WeekResult | null = null;
  const headlines: string[] = [];
  const inbox: ChallengeWeekResult['inbox'] = [];
  let fansDelta = 0, fameXpDelta = 0, moneyDelta = 0;

  if (state.active && state.active.absWeek < nextAbs
      && state.lastEvaluatedAbsWeek < state.active.absWeek) {
    const active = state.active;
    const skipped = nextAbs - active.absWeek > 1;
    const results = active.challenges.map((ch) => ({ ch, p: challengeProgress(ch, ending) }));
    const completed = skipped ? 0 : results.filter((r) => r.p.done).length;
    const total = active.challenges.length;

    let outcome: WeekResult['outcome'];
    if (skipped) { state.streak = 0; outcome = 'skipped'; }
    else if (completed >= total) { state.streak += 1; outcome = 'streak'; }
    else if (completed >= total - 1 && completed >= 2) { outcome = 'held'; }
    else { state.streak = 0; outcome = 'broken'; }
    state.bestStreak = Math.max(state.bestStreak, state.streak);
    state.totalCompleted += completed;
    state.totalWeeks += 1;
    state.lastEvaluatedAbsWeek = active.absWeek;

    const milestone = outcome === 'streak' && STREAK_MILESTONES.includes(state.streak)
      ? state.streak : null;
    const rewards = skipped
      ? { fansReward: 0, fameXpReward: 0, moneyReward: 0 }
      : weekRewards(ending, completed, state.streak, milestone);
    fansDelta = rewards.fansReward;
    fameXpDelta = rewards.fameXpReward;
    moneyDelta = rewards.moneyReward;

    evaluated = {
      absWeek: active.absWeek, week: active.week, year: active.year,
      completed, total, kinds: active.challenges.map((c) => c.kind),
      streakAfter: state.streak, outcome,
      fansReward: fansDelta, fameXpReward: fameXpDelta, moneyReward: moneyDelta,
      milestone,
    };
    state.lastResult = evaluated;
    state.history = [evaluated, ...state.history].slice(0, 26);

    const lines = results.map((r) => `${r.p.done && !skipped ? '✅' : '⬜'} ${r.ch.icon} ${r.ch.title} — ${r.p.text}`);
    const rewardText = [
      fameXpDelta ? `+${fameXpDelta} fame XP` : '',
      fansDelta ? `+${fansDelta.toLocaleString()} fans` : '',
      moneyDelta ? `+${fmtMoney(moneyDelta)}` : '',
    ].filter(Boolean).join(' · ') || 'no reward this week';
    const streakText = outcome === 'streak'
      ? `🔥 Streak: ${state.streak} week${state.streak === 1 ? '' : 's'} in a row${milestone ? ` — ${milestone}-week milestone!` : ''} Best: ${state.bestStreak}.`
      : outcome === 'held'
        ? `Streak held at ${state.streak} — finish all ${total} next week to grow it. Best: ${state.bestStreak}.`
        : outcome === 'skipped'
          ? `A week slipped by unevaluated, so the streak reset. Best: ${state.bestStreak}. Fresh set below — start again.`
          : `Streak reset. Best: ${state.bestStreak}. Fresh set below — start again.`;
    inbox.push({
      subject: `🎯 Weekly challenges: ${completed}/${total} done${outcome === 'streak' ? ` · 🔥 ${state.streak}-week streak` : ''}`,
      body: `${lines.join('\n')}\n\n${streakText}\nReward: ${rewardText}.`,
    });
    if (outcome === 'streak' && (milestone || state.streak >= 3)) {
      headlines.push(`🔥 ${ending.playerName} is on a ${state.streak}-week challenge streak — every goal hit, week after week. #Streak`);
    }
  }

  // Stage the new week's set from the real new-week baseline, benching
  // the kinds just used so the set rotates.
  const recentKinds = state.history[0]?.kinds ?? [];
  state.active = {
    absWeek: nextAbs, week: next.week, year: next.year,
    challenges: generateChallenges(next, recentKinds, state.totalWeeks === 0 && !state.lastResult),
  };

  return { state, headlines, inbox, fansDelta, fameXpDelta, moneyDelta, evaluated };
}

/**
 * Stage challenges for the current week when none exist yet (fresh
 * character, migrated save, first load). Never evaluates or pays —
 * rewards only land on a real End Week.
 */
export function ensureChallenges(prev: ChallengeState, s: ChallengeSnapshot): ChallengeState {
  const abs = challengeAbsWeek(s.week, s.year);
  if (prev.active && prev.active.absWeek === abs && prev.active.challenges.length) return prev;
  if (prev.active && prev.active.absWeek > abs) return prev;
  const state: ChallengeState = JSON.parse(JSON.stringify(prev || emptyChallengeState()));
  // A stale active set from an earlier week is left for the End-Week tick
  // to evaluate honestly; only stage when there is nothing at all.
  if (state.active && state.active.absWeek < abs && state.lastEvaluatedAbsWeek < state.active.absWeek) {
    return state;
  }
  state.active = {
    absWeek: abs, week: s.week, year: s.year,
    challenges: generateChallenges(s, state.history[0]?.kinds ?? [], state.totalWeeks === 0 && !state.lastResult && state.history.length === 0),
  };
  return state;
}
