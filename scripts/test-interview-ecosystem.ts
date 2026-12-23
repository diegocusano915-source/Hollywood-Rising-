import {
  buildAftermath, recordInterviewAftermath, applyAftermathToSocialState,
  processInterviewEcosystemWeek, respondToClip, loadEcosystemState, estimateInterviewRewards,
} from '../src/services/interviewEcosystem';
import { buildInterviewQuestions, computeInterviewResult, loadTvOffers, loadRadioOffers } from '../src/services/tvInterviewEngine';
import { INITIAL_TV_STATIONS, INITIAL_RADIO_STATIONS } from '../src/database/worldDatabase';

const store: Record<string, string> = {};
(globalThis as any).localStorage = {
  getItem: (k: string) => store[k] ?? null,
  setItem: (k: string, v: string) => { store[k] = v; },
  removeItem: (k: string) => { delete store[k]; },
};

let pass = 0, fail = 0;
const ok = (c: boolean, n: string) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };

const player: any = { firstName: 'Peter', lastName: 'Star', fameXp: 5000, fans: 800000, moviesCompleted: 6, awardsWon: 2, dateWeek: 20, dateYear: 2027 };
const ctx: any = {
  player, latestMovie: { movieTitle: 'Neon Harbor', worldwideGross: 2e8, budget: 5e7, criticRating: 82, audienceRating: 91, director: 'Lena Cross', studio: 'Silver Peak' },
  totalGross: 2e8, awardsWon: 2, hasScandal: false, fans: 800000, isUnionMember: true,
  rivalName: 'Rex Vale', rivalHeat: 'Feud', partnerName: 'Maya Chen', partnerStage: 'Exclusive',
  socialFollowers: 900000,
};
const velvet = INITIAL_TV_STATIONS.find((s) => s.name === 'The Velvet Rope')!;
ok(velvet.host === 'Elena Voss', 'Velvet Rope anchor Elena Voss (mockup)');
ok(INITIAL_TV_STATIONS.some((s) => s.host === 'Marcus Cole'), 'Marcus Cole late-night present');
ok(INITIAL_TV_STATIONS.some((s) => s.name === 'Morning Glow' && s.minMovies === 3), 'Morning Glow locked at 3 films');
for (const name of ['Hot 97', 'KIIS FM', 'BBC Radio 1', 'NPR', 'Power 105.1', 'Elvis Duran', 'Confessional FM'])
  ok(INITIAL_RADIO_STATIONS.some((s) => s.name === name), `original outlet ${name} present`);
ok(INITIAL_RADIO_STATIONS.filter((s) => s.stationType === 'Podcast').length >= 4, 'podcast tab has real outlets');
ok(estimateInterviewRewards(player, velvet, 'TV').fee > 0, 'hero fee estimate positive');

// Live audience question earned by real followers/rival; unknown gets none
const qs = buildInterviewQuestions(ctx, velvet, 'TV', []);
ok(qs.some((q) => q.topicKey === 'live-audience'), 'live fan/hater/trap question present for known player');
const poorQs = buildInterviewQuestions(
  { player: { ...player, fameXp: 5, moviesCompleted: 0 }, awardsWon: 0, hasScandal: false, fans: 0, isUnionMember: false },
  INITIAL_TV_STATIONS[0], 'TV', []);
ok(!poorQs.some((q) => q.topicKey === 'live-audience'), 'unknown: no invented live audience');

// Good interview -> aftermath with clips on all five platforms
const chosen = qs.map((q) => q.answers.reduce((a, b) => ((b.repChange || 0) > (a.repChange || 0) ? b : a)));
const result = computeInterviewResult(ctx, velvet, qs, chosen, 'TV');
const followers = { Twitter: 400000, Instagram: 300000, Facebook: 90000, TikTok: 60000, YouTube: 50000 };
const rec = recordInterviewAftermath({
  result, chosen, questions: qs, station: velvet, medium: 'TV', player,
  playerHandle: '@peterstar', platformFollowers: followers,
  rivalName: 'Rex Vale', partnerName: 'Maya Chen', studioName: 'Silver Peak', filmInCinemas: 'Neon Harbor',
});
ok(rec.clipPosts.length === 5, 'anchor clips on X/IG/Facebook/TikTok/YouTube');
ok(rec.clipPosts.every((p) => p.caption.includes('@peterstar')), 'captions tag player handle');
ok(rec.clipPosts.every((p) => p.hashtags.length >= 4), 'hashtags on every clip');
ok(rec.viralMeter >= 0 && rec.viralMeter <= 100, 'viral meter in range');
ok(rec.fanWar === true, 'fan war at 900K total followers with rival');
const sides = new Set(rec.clipPosts.flatMap((p) => p.comments.map((c) => c.side)));
ok(sides.has('FAN') && sides.has('HATER') && sides.has('RIVAL_FAN') && sides.has('NEUTRAL'), 'fan/hater/rival/neutral comments');
ok(rec.clipPosts[0].comments.length >= 12, 'comment volume scaled by followers (500K+)');
ok(new Set(rec.clipPosts.map((p) => p.followerGain)).size > 1, 'separate follower gains per platform');
ok(rec.reactions.some((r) => r.includes('Maya Chen')), 'partner reaction from real state');
ok(rec.reactions.some((r) => r.includes('Neon Harbor')), 'box-office buzz when film in cinemas');
ok(rec.trending.some((t) => t.includes('PeterStar')), 'trending tag for player');

// Dedupe: recording same interview again returns same record, no double post
const rec2 = recordInterviewAftermath({
  result, chosen, questions: qs, station: velvet, medium: 'TV', player,
  playerHandle: '@peterstar', platformFollowers: followers, rivalName: 'Rex Vale',
});
ok(rec2.id === rec.id && loadEcosystemState().records.length === 1, 'aftermath deduped');

// Social injection: feeds + separate followers, idempotent
const social: any = {
  followers: { ...followers }, youtubeSubscribers: 50000,
  twitterRealistic: { feed: [], comments: {}, trends: [] },
  instagramRealistic: { feed: [], comments: {} },
  facebookRealistic: { feed: [], comments: {} },
  tiktokRealistic: { feed: [], fanWarActive: false },
  youtubeSlowBurn: { feed: [], comments: {} },
};
const deltas = applyAftermathToSocialState(social, rec);
ok(social.twitterRealistic.feed.length === 1 && social.instagramRealistic.feed.length === 1 &&
   social.facebookRealistic.feed.length === 1 && social.tiktokRealistic.feed.length === 1 &&
   social.youtubeSlowBurn.feed.length === 1, 'clip injected into all five real feeds');
ok(Object.keys(deltas).length === 5, 'five separate follower deltas');
const before = JSON.stringify(social.followers);
applyAftermathToSocialState(social, rec);
ok(JSON.stringify(social.followers) === before && social.twitterRealistic.feed.length === 1, 'injection idempotent');

// Respond once, with consequences
const resp = respondToClip(rec.id, 'CLAPBACK');
ok(resp.ok && resp.fansDelta > 0 && resp.reputationDelta < 0, 'clapback: fans up, reputation down');
ok(!respondToClip(rec.id, 'APOLOGIZE').ok, 'second response refused');

// Weekly tick: payout + replay + drama at +1, follow-up at +2, idempotent
const wk1 = processInterviewEcosystemWeek(player, 21, 2027);
ok(wk1.moneyDelta >= rec.clipBonus, 'clip bonus (+brand) paid End Week');
ok(wk1.logs.some((l) => l.includes('Replays')), 'stations re-air clip');
ok(wk1.logs.some((l) => l.includes('Trending')), 'aftermath trending/headlines logged');
const stored1 = loadEcosystemState().records[0];
ok(stored1.replays.length >= 2 && stored1.replays.every((r) => r.audience > 0), 'replays carry own audiences');
ok(stored1.anchorDrama.length >= 1, 'anchor drama next show');
const wk1again = processInterviewEcosystemWeek(player, 21, 2027);
ok(wk1again.moneyDelta === 0 && wk1again.fansDelta === 0, 'same-week tick idempotent (no double pay)');
const wk2 = processInterviewEcosystemWeek(player, 22, 2027);
const stored2 = loadEcosystemState().records[0];
ok(!!stored2.followUp, 'follow-up invite created');
ok([...loadTvOffers(), ...loadRadioOffers()].some((o) => o.stationId === stored2.followUp!.stationId),
  'follow-up booked into real offer list');
ok(wk2.messages.length >= 1, 'follow-up inbox message');
const wk3 = processInterviewEcosystemWeek(player, 23, 2027);
ok(wk3.moneyDelta === 0, 'later weeks do not re-pay');

// Bad interview: walkout -> scandal note, smaller follow-up direction logic, community note on dodge
const scandalCtx: any = { ...ctx, hasScandal: true, scandalTitle: 'Leaked texts', player: { ...player, dateWeek: 30 } };
const sqs = buildInterviewQuestions(scandalCtx, velvet, 'TV', []);
const dodgeChosen = sqs.map((q) => q.answers.find((a) => a.tone === 'deflect') || q.answers[0]);
const sres = computeInterviewResult(scandalCtx, velvet, sqs, dodgeChosen, 'TV');
const bad = buildAftermath({
  result: { ...sres, reputationChange: -8, scandalTriggered: true, walkedOut: true },
  chosen: dodgeChosen, questions: sqs, station: velvet, medium: 'TV',
  player: scandalCtx.player, playerHandle: '@peterstar', platformFollowers: followers, rivalName: 'Rex Vale',
});
ok(bad.sentiment === 'bad', 'walkout/scandal = bad sentiment');
ok(!!bad.scandalNote, 'scandal note when it goes left');
ok(!bad.brandOffer, 'no brand offer after a bad clip');
const dodgeIdx = sqs.findIndex((q) => q.topicKey === 'scandal' || q.topicKey === 'drama');
if (dodgeIdx >= 0 && dodgeChosen[dodgeIdx]?.tone === 'deflect')
  ok(!!bad.communityNote, 'Community Note when scandal question dodged');

// Small account: fewer comments, no fan war
const small = buildAftermath({
  result, chosen, questions: qs, station: velvet, medium: 'TV', player,
  playerHandle: '@peterstar', platformFollowers: { Twitter: 900, Instagram: 400, Facebook: 100, TikTok: 200, YouTube: 50 },
});
ok(!small.fanWar && small.clipPosts[0].comments.length <= 6, 'small account: no fan war, fewer comments');
ok(!small.reactions.some((r) => r.includes('Maya')), 'no partner reaction invented when absent');

console.log(`interview-ecosystem: ${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
