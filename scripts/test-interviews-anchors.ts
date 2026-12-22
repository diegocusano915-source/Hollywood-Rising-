import {
  ANCHOR_PROFILES, anchorKindForStation, buildInterviewQuestions, computeInterviewResult,
  interviewInviteEarned, loadAnchorMemory, recordAnchorMemory,
} from '../src/services/tvInterviewEngine';
import { INITIAL_TV_STATIONS, INITIAL_RADIO_STATIONS } from '../src/database/worldDatabase';

// localStorage shim
const store: Record<string, string> = {};
(globalThis as any).localStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v; },
};

let pass = 0, fail = 0;
const ok = (c: boolean, n: string) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };

const player: any = { firstName: 'Peter', lastName: 'Star', fameXp: 5000, fans: 500000, moviesCompleted: 5, awardsWon: 1, dateWeek: 20, dateYear: 2027 };
const rich: any = {
  player, latestMovie: { movieTitle: 'Neon Harbor', worldwideGross: 2e8, budget: 5e7, criticRating: 82, audienceRating: 91, director: 'Lena Cross' },
  totalGross: 2e8, awardsWon: 2, hasScandal: true, scandalTitle: 'Leaked texts', fans: 500000, isUnionMember: true,
  rivalName: 'Rex Vale', rivalHeat: 'Feud', partnerName: 'Maya Chen', partnerStage: 'Exclusive',
  bookedTitle: 'Glass City', coStarName: 'Ivy Sol', socialFollowers: 900000, dramaTitle: 'the Rex Vale feud',
};
const poor: any = { player: { ...player, fameXp: 10, moviesCompleted: 0, awardsWon: 0 }, awardsWon: 0, hasScandal: false, fans: 0, isUnionMember: false };

// All six anchor kinds exist and map from real stations
const kinds = new Set([...INITIAL_TV_STATIONS.map((s) => anchorKindForStation(s, 'TV')),
  ...INITIAL_RADIO_STATIONS.map((s) => anchorKindForStation(s, 'RADIO'))]);
for (const k of ['late-night', 'news', 'podcast', 'morning', 'red-carpet', 'radio']) ok(kinds.has(k as any), `anchor kind ${k} present`);
ok(Object.keys(ANCHOR_PROFILES).length === 6, 'six anchor profiles');
ok(ANCHOR_PROFILES.news.toughness > ANCHOR_PROFILES.morning.toughness, 'news tougher than morning');
ok(ANCHOR_PROFILES['late-night'].viralMult > ANCHOR_PROFILES.morning.viralMult, 'late-night more viral');

// No cause = no topic: unknown gets only the closer, no invented film/rival/partner
const quietQs = buildInterviewQuestions(poor, INITIAL_TV_STATIONS[0], 'TV', []);
ok(quietQs.every((q) => q.topicKey === 'closer'), 'unknown: only closer, nothing invented');
ok(!quietQs.some((q) => /Neon|Rex|Maya/.test(q.question)), 'no fake names for unknown');

// Rich state earns rich topics, each with a cause
const late = INITIAL_TV_STATIONS.find((s) => anchorKindForStation(s, 'TV') === 'late-night')!;
const qs = buildInterviewQuestions(rich, late, 'TV', []);
ok(qs.length === 5, 'five questions');
ok(qs.every((q) => !!q.cause), 'every question has real cause');
ok(qs.some((q) => q.isTrap), 'trap present with rival/scandal/drama');
ok(qs[qs.length - 1].topicKey === 'closer', 'closer last');
const allText = JSON.stringify(qs);
ok(/Neon Harbor|Rex Vale|Maya Chen|Glass City/.test(allText), 'questions name real state');

// Non-repetition: excluding asked ids changes the set
const qs2 = buildInterviewQuestions(rich, late, 'TV', qs.map((q) => q.id));
ok(qs2.some((q) => !qs.map((x) => x.id).includes(q.id)), 'excluded ids not repeated while pool remains');

// Anchor voice differs: same state, news vs morning openers differ
const news = INITIAL_TV_STATIONS.find((s) => anchorKindForStation(s, 'TV') === 'news')!;
const morning = INITIAL_TV_STATIONS.find((s) => anchorKindForStation(s, 'TV') === 'morning')!;
const nq = buildInterviewQuestions(rich, news, 'TV', []);
const mq = buildInterviewQuestions(rich, morning, 'TV', []);
ok(nq[0].question !== mq[0].question, 'anchors ask differently');
ok(nq.every((q) => q.anchorKind === 'news'), 'news anchorKind stamped');

// Trap answers include deflect + walkout choices with consequences
const trap = [...qs, ...nq, ...mq].find((q) => q.isTrap && q.answers.some((a) => a.tone === 'walkout'));
ok(!!trap, 'trap offers walkout');
ok(!!trap && trap.answers.some((a) => a.tone === 'deflect' || a.tone === 'honest'), 'trap offers safe path');

// Follow-ups embedded on some answers
ok([...qs, ...nq].some((q) => q.answers.some((a) => a.followUp)), 'follow-ups embedded');

// Memory: record then next interview throws it back
recordAnchorMemory(late.host, 'clapback', 'rival', 'Safe? I will send them a helmet.', 5);
ok(loadAnchorMemory()[late.host].visits === 1, 'memory persisted');
const qs3 = buildInterviewQuestions(rich, late, 'TV', []);
ok(qs3.some((q) => q.topicKey === 'memory' && q.question.includes('helmet')), 'anchor remembers last quote');

// Result: viral clip, headline, press/industry/partner, memory note
const chosen = qs.map((q) => q.answers.reduce((a, b) => ((b.viralScore || 0) > (a.viralScore || 0) ? b : a)));
const res = computeInterviewResult(rich, late, qs, chosen, 'TV');
ok(!!res.headline, 'headline generated');
ok(res.anchorKind === 'late-night', 'result anchor kind');
ok(!!res.memoryNote, 'memory note');
ok(res.cashEarned > 0 && res.fansGained > 0, 'fee + fans real');
if (res.viralClip) ok(res.viralClip.views > 0, 'viral views positive');

// Walkout docks fee + flags
const walkQ = trap!;
const walkAns = walkQ.answers.find((a) => a.tone === 'walkout')!;
const resWalk = computeInterviewResult(rich, late, [walkQ], [walkAns], 'TV');
ok(resWalk.walkedOut === true, 'walkout flagged');
ok((resWalk.pressChange || 0) < 0, 'walkout hurts press');
ok(loadAnchorMemory()[late.host].walkedOut === true, 'walkout remembered');

// Invites earned only
ok(!interviewInviteEarned({ fameXp: 10, moviesCompleted: 0 }, false), 'unknown no invite');
ok(interviewInviteEarned({ fameXp: 100, moviesCompleted: 1 }, true), 'film news earns invite');
ok(interviewInviteEarned({ fameXp: 900, moviesCompleted: 0 }, false), 'fame earns invite');
ok(!interviewInviteEarned({ fameXp: 100, moviesCompleted: 0 }, true), 'no work no invite even with news flag');

console.log(`interviews-anchors: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
