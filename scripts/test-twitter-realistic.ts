/**
 * TWITTER REALISTIC SIMULATION TESTS
 * Nobody week vs viral week vs fan war vs payout-to-bank ledger.
 * Run: npx tsx scripts/test-twitter-realistic.ts
 */
import {
  createXRealisticState, processXWeek, engagementFor, seededRng,
  fanWarIntensity, calcXPayout, ensureWriter, generateWriterDrafts,
  publishWriterDraft, communityNoteFor, deletePlayerPost,
  migrateXRealisticState, noticeProbability, XEvent,
} from '../src/services/twitterRealisticService';

let pass = 0, fail = 0;
const ok = (c: boolean, label: string) => { if (c) { pass++; console.log(`  ✅ ${label}`); } else { fail++; console.log(`  ❌ ${label}`); } };
const ctx = (over: any = {}) => ({
  playerName: 'Peter Star', handle: '@peterstar', xFollowers: 120,
  homepageFans: 5000, fameXp: 100, premium: false, week: 10, year: 2026,
  events: [] as XEvent[], playerPosted: false, ...over,
});

console.log('\n[1] BIG NPC = BIG ENGAGEMENT (same event, different size)');
{
  const rng = seededRng(42);
  const stan = engagementFor(184, 'STAN', 1, 2, rng);
  const studio = engagementFor(18_400_000, 'STUDIO', 1, 2, rng);
  const critic = engagementFor(850_000, 'CRITIC', 1, 2, rng);
  ok(studio.likes > critic.likes && critic.likes > stan.likes * 50,
    `studio ${studio.likes.toLocaleString()} > critic ${critic.likes.toLocaleString()} > stan ${stan.likes} likes`);
  ok(stan.likes < 50, `tiny stan stays tiny (${stan.likes} likes)`);
  const s = createXRealisticState();
  const big = s.npcs.find((n) => n.followers > 10_000_000)!;
  ok(noticeProbability(big, 120, 0.5) < 0.2, 'big account ignores unknown (notice <20%)');
  ok(noticeProbability(big, 20_000_000, 3) > 0.8, 'big account notices a star + huge event');
}

console.log('\n[2] NOBODY WEEK — living NPC feed, no fake player data');
{
  const s = createXRealisticState();
  const r = processXWeek(s, ctx());
  ok(r.posts.length > 0 && r.posts.every((p) => p.eventType === 'NPC_LIFE'),
    `nobody: living NPC posts only, no fake player reactions (${r.posts.length})`);
  ok(s.feed.length > 0, 'timeline never empty');
  const r2 = processXWeek(s, ctx({ week: 11, events: [{ type: 'CASTING', movieTitle: 'Night Harbor', magnitude: 0.5, positive: true }] }));
  ok(r2.posts.every((p) => p.authorFollowers < 5_000_000 || p.likes > 1000),
    'any big-account post carries big-account numbers');
  ok(r2.posts.filter((p) => p.eventType !== 'NPC_LIFE').length <= 4, `small casting = small player reaction (${r2.posts.length} posts incl living)`);
}

console.log('\n[3] VIRAL WEEK — hit movie, big pickup, real trend');
{
  const s = createXRealisticState();
  const r = processXWeek(s, ctx({
    xFollowers: 2_000_000, fameXp: 9000, premium: true, playerPosted: true, postQuality: 85,
    events: [
      { type: 'HIT', movieTitle: 'Night Harbor', gross: 420_000_000, opening: 95_000_000, criticScore: 88, magnitude: 3, positive: true },
      { type: 'AWARD_WIN', movieTitle: 'Night Harbor', awardName: 'Best Actor', magnitude: 3, positive: true },
    ],
  }));
  ok(r.posts.length >= 5, `viral week posts (${r.posts.length})`);
  ok(r.posts.some((p) => p.authorFollowers >= 1_000_000), 'big accounts posted');
  ok(r.followerDelta > 0, `X followers grew (+${r.followerDelta.toLocaleString()})`);
  ok(r.notifications.some((n) => n.kind === 'BIG_ACCOUNT'), 'big-account notification fired');
  ok(s.feed.length >= r.posts.length && r.posts.every((p) => s.feed.some((x) => x.id === p.id)), 'feed persisted in state');
  const firstPost = r.posts[0];
  ok(Array.isArray(s.comments[firstPost.id]), 'comments persisted per post');
  const texts = r.posts.map((p) => p.text);
  ok(new Set(texts).size === texts.length, 'no duplicate post text');
}

console.log('\n[4] FAN WARS — locked below 500K, scale both sides');
{
  ok(fanWarIntensity(100_000, 5_000_000, 3) === 0, 'no fan war at 100K followers');
  ok(fanWarIntensity(600_000, 700_000, 2) > 0, 'fan war unlocks at 600K');
  ok(fanWarIntensity(5_000_000, 5_000_000, 3) > fanWarIntensity(550_000, 5_000_000, 3),
    'even heavyweight war > lopsided small war');
  const s = createXRealisticState();
  const r = processXWeek(s, ctx({
    xFollowers: 800_000, rival: { name: 'Rival Star', followers: 900_000 },
    events: [{ type: 'AWARD_SNUB', movieTitle: 'Night Harbor', rivalName: 'Rival Star', rivalFollowers: 900_000, magnitude: 2, positive: false }],
  }));
  ok(!!s.fanWar, 'fan war recorded');
  ok(r.posts.some((p) => p.fanWarSide === 'PLAYER') && r.posts.some((p) => p.fanWarSide === 'RIVAL'),
    'both fanbases dragging each other');
  const s2 = createXRealisticState();
  processXWeek(s2, ctx({
    xFollowers: 50_000, rival: { name: 'Rival Star', followers: 900_000 },
    events: [{ type: 'AWARD_SNUB', rivalName: 'Rival Star', rivalFollowers: 900_000, magnitude: 2, positive: false }],
  }));
  ok(!s2.fanWar, 'no fan war below unlock, even on a snub');
}

console.log('\n[5] X FOLLOWERS DROP — scandal / silence (separate from homepage fans)');
{
  const s = createXRealisticState();
  s.lastPostWeek = 5;
  const scandal = processXWeek(s, ctx({
    xFollowers: 1_000_000, week: 10,
    events: [{ type: 'SCANDAL', detail: 'Set walkout reported', magnitude: 2, positive: false }],
  }));
  ok(scandal.followerDelta < 0, `scandal drops X followers (${scandal.followerDelta.toLocaleString()})`);
  const s2 = createXRealisticState();
  s2.lastPostWeek = 5;
  const silence = processXWeek(s2, ctx({ xFollowers: 1_000_000, week: 10 }));
  ok(silence.followerDelta < 0, `silence decays X followers (${silence.followerDelta.toLocaleString()})`);
}

console.log('\n[6] PAYOUT — honest gates, tax, no floor, no cap');
{
  const noPremium = calcXPayout({ impressions: 1_000_000, rpm: 3.6, premium: false, followers: 100_000 });
  ok(noPremium.gross === 0 && noPremium.gateReasons.length === 1, 'no Premium = $0, reason stated');
  const small = calcXPayout({ impressions: 1_000_000, rpm: 3.6, premium: true, followers: 100 });
  ok(small.gross === 0, 'under 5,000 followers = $0');
  const real = calcXPayout({ impressions: 1_000_000, rpm: 3.6, premium: true, followers: 100_000 });
  ok(real.gross === 3600 && real.tax === 720 && real.net === 2880,
    `1M impressions x $3.6 RPM = $${real.gross} gross, $${real.tax} tax (20%), $${real.net} net`);
  const huge = calcXPayout({ impressions: 50_000_000, rpm: 4.6, premium: true, followers: 10_000_000 });
  ok(huge.gross > 25_000, `no $25K cap truncating stars ($${huge.gross.toLocaleString()})`);
  const tiny = calcXPayout({ impressions: 1000, rpm: 1.6, premium: true, followers: 6000 });
  ok(tiny.gross < 5000, `no fake $5K floor inventing money ($${tiny.gross})`);
}

console.log('\n[7] WRITERS — reach is the player, drafts, anti-repeat');
{
  const s = createXRealisticState();
  const w = ensureWriter(s, 'w_e6', 'International', 4);
  const rng = seededRng(7);
  const drafts = generateWriterDrafts(w, { ...ctx(), movieTitle: 'Night Harbor', gross: 50_000_000 }, rng);
  ok(drafts.length === 3 && drafts.map((d) => d.tone).join() === 'SAFE,FUNNY,SPICY', '3 drafts: safe/funny/spicy');
  const nobody = publishWriterDraft(s, w, drafts[1], ctx({ xFollowers: 120 }), rng);
  ok(nobody.views < 100_000, `elite writer + nobody = nobody reach (${nobody.views.toLocaleString()} views, no tier floor)`);
  const w2 = ensureWriter(s, 'w_j1', 'Film Reviewer', 1);
  const d2 = generateWriterDrafts(w2, { ...ctx(), xFollowers: 5_000_000 }, rng);
  const star = publishWriterDraft(s, w2, d2[1], ctx({ xFollowers: 5_000_000 }), rng);
  ok(star.views > nobody.views * 10, `cheap writer + star = star reach (${star.views.toLocaleString()} views)`);
  ok(w.history.length === 1, 'writer history recorded for anti-repeat');
}

console.log('\n[8] COMMUNITY NOTES / SCREENSHOTS / MIGRATION');
{
  ok(!!communityNoteFor({ grossClaim: 900_000_000 }, { gross: 120_000_000 }), 'false gross claim gets a note');
  ok(communityNoteFor({ grossClaim: 125_000_000 }, { gross: 120_000_000 }) === null, 'true claim gets no note');
  const s = createXRealisticState();
  deletePlayerPost(s, 'spicy deleted take', 9);
  const r = processXWeek(s, ctx({
    xFollowers: 500_000, week: 10,
    events: [{ type: 'SCANDAL', detail: 'Old posts resurface', magnitude: 2, positive: false }],
  }));
  ok(r.notifications.some((n) => n.kind === 'SCREENSHOT'), 'deleted post resurfaces in scandal');
  const migrated = migrateXRealisticState(undefined);
  ok(migrated.npcs.length > 10 && migrated.feed.length > 0, 'old save migrates clean');
  const kept = migrateXRealisticState(s);
  ok(kept.deletedScreenshots.length === 1, 'existing realistic state preserved');
}

console.log(`\n========== ${pass} passed / ${fail} failed ==========`);
process.exit(fail > 0 ? 1 : 0);
