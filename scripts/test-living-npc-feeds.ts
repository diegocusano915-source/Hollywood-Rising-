/**
 * LIVING NPC FEEDS — Peter's correction: NPC studios/actors/trades/firms
 * post about their OWN careers from Week 1, feeds never empty, writers and
 * banks visible, player fake-data rules unchanged.
 * Run: npx tsx scripts/test-living-npc-feeds.ts
 */
import { readFileSync } from 'fs';
import { createXRealisticState, migrateXRealisticState, processXWeek } from '../src/services/twitterRealisticService';
import { createIgRealisticState, migrateIgRealisticState } from '../src/services/instagramRealisticService';
import { createYtSlowBurnState, migrateYtSlowBurnState } from '../src/services/youtubeSlowBurnService';
import { createFbRealisticState, migrateFbRealisticState } from '../src/services/facebookRealisticService';
import { createRdRealisticState, migrateRdRealisticState } from '../src/services/redditRealisticService';
import { createTgRealisticState, migrateTgRealisticState } from '../src/services/telegramRealisticService';
import { createTtRealisticState, migrateTtRealisticState } from '../src/services/tiktokRealisticService';
import { livingMarqueePosts } from '../src/services/socialsService';

let pass = 0, fail = 0;
const ok = (c: boolean, label: string) => { if (c) { pass++; console.log(`  ✅ ${label}`); } else { fail++; console.log(`  ❌ ${label}`); } };

// Week 1 nobody: every feed alive at creation
const x = createXRealisticState(), ig = createIgRealisticState(), yt = createYtSlowBurnState(),
  fb = createFbRealisticState(), rd = createRdRealisticState(), tg = createTgRealisticState(), tt = createTtRealisticState();
ok(x.feed.length >= 8, `X living feed (${x.feed.length})`);
ok(ig.feed.length >= 8 && ig.feed.some(p => p.kind === 'STORY') && ig.feed.some(p => p.kind === 'REEL') && ig.feed.every(p => p.image), 'IG stories+reels+images');
ok(yt.feed.length >= 8 && yt.feed.every(v => !v.aboutPlayer), 'YT NPC uploads, none about player');
ok(fb.feed.length >= 8 && fb.feed.some(p => p.kind === 'GROUP'), 'FB pages+groups');
ok(rd.feed.length >= 8, `Reddit living subs (${rd.feed.length})`);
ok(tg.feed.length >= 8, `Telegram living channels (${tg.feed.length})`);
ok(tt.feed.length >= 8, `TikTok living FYP (${tt.feed.length})`);
ok(livingMarqueePosts(1, 2026).length >= 10, 'Marquee industry feed');

// Tags/handles/hashtags/mentions as originally
ok(x.feed.every(p => p.authorHandle.startsWith('@')), 'X @handles');
ok(x.feed.some(p => /#\w+/.test(p.text)) && x.feed.some(p => /@\w+/.test(p.text.replace(p.authorHandle, ''))), 'X hashtags+mentions');
ok(ig.feed.every(p => p.hashtags.length > 0), 'IG hashtags');
ok(Object.values(x.comments).flat().length > 0 && Object.values(ig.comments).flat().length > 0, 'comments persisted');

// Engagement scales with author size
const big = x.feed.filter(p => p.authorFollowers > 5_000_000), small = x.feed.filter(p => p.authorFollowers < 50_000);
ok(!big.length || !small.length || Math.min(...big.map(p => p.likes)) > Math.max(...small.map(p => p.likes)), 'big accounts >> small likes');

// Studios as they were, every platform
const names = (arr: any[]) => arr.map(a => a.name).join('|');
for (const [label, list] of [['X', x.npcs], ['IG', ig.npcs], ['YT', yt.npcs], ['FB', fb.npcs], ['TG', tg.channels], ['TT', tt.creators]] as const) {
  ok(/Warner Bros/.test(names(list)) && /Universal/.test(names(list)) && /Silver Peak/.test(names(list)) && /NovaStream/.test(names(list)), `${label} studios Warner/Universal/Silver Peak/NovaStream`);
}
ok(rd.npcs.some(n => /SilverPeak|WarnerBros|Universal|NovaStream/.test(n.username)), 'Reddit official studio accounts');

// Migration: old empty save repopulates + missing studios restored
const oldX: any = { version: 1, npcs: x.npcs.filter(n => !/Warner|Universal/.test(n.name)), feed: [], comments: {}, seed: 7 };
const migX = migrateXRealisticState(oldX);
ok(migX.feed.length > 0 && migX.npcs.some(n => /Warner/.test(n.name)), 'old save: feed + studios restored');
for (const [label, mig] of [['IG', migrateIgRealisticState], ['YT', migrateYtSlowBurnState], ['FB', migrateFbRealisticState],
  ['RD', migrateRdRealisticState], ['TG', migrateTgRealisticState], ['TT', migrateTtRealisticState]] as const) {
  ok((mig as any)({ version: 1, npcs: [], channels: [], creators: [], feed: [], comments: {}, seed: 3 }).feed.length > 0, `${label} migration repopulates`);
}

// Nobody week: living posts, zero fake player growth from them
const r = processXWeek(createXRealisticState(), { playerName: 'Peter Star', handle: '@peterstar', xFollowers: 0,
  homepageFans: 0, fameXp: 0, premium: false, week: 2, year: 2026, events: [], playerPosted: false } as any);
ok(r.posts.length > 0 && r.posts.every(p => p.eventType === 'NPC_LIFE'), 'nobody week = NPC life only');
ok(r.followerDelta <= 0, `no fake player follower growth (${r.followerDelta})`);

// Lawyers/firms/studios original names still in code (not genericised)
const law = readFileSync('src/components/representation/LawFirmView.tsx', 'utf8');
for (const n of ['Marcus Vance', 'Elena Cruz', 'Gersh & Ziffren', 'Stone & Sterling', 'Glaser Weil', 'Century City Litigation', 'Hollywood Offshore Shield'])
  ok(law.includes(n), `law firm kept: ${n}`);
const world = readFileSync('src/database/worldDatabase.ts', 'utf8');
for (const n of ['Blackstone & Pierce', 'Sterling Legal Group', 'Kingsley & Hart', 'Hot 97', 'KIIS FM', 'BBC Radio 1', 'NPR', 'Power 105.1', 'Elvis Duran'])
  ok(world.includes(n), `entity kept: ${n}`);
ok(livingMarqueePosts(1, 2026).some(p => /Blackstone|Sterling Legal|Kingsley|Gersh/.test(p.authorName)), 'law firms post on Marquee');

// Writers + bank visible in every platform view (source-level)
const views: Record<string, string> = {
  X: 'TwitterXView', IG: 'InstagramView', YT: 'YouTubeView', FB: 'FacebookView',
  Reddit: 'RedditView', Telegram: 'TelegramView', TikTok: 'TikTokView', Marquee: 'MarqueeView',
};
for (const [label, file] of Object.entries(views)) {
  const src = readFileSync(`src/components/social/${file}.tsx`, 'utf8');
  ok(/Writer/.test(src), `${label} writers section present`);
  if (label !== 'Reddit' && label !== 'Marquee') ok(/Bank/.test(src), `${label} bank present`);
}
const xView = readFileSync('src/components/social/TwitterXView.tsx', 'utf8');
for (const s of ['Creator Bank', 'Writers', 'Notifications', 'Explore', 'Bookmarks', 'Profile', 'Who to follow'])
  ok(xView.includes(s), `X section: ${s}`);
const radio = readFileSync('src/components/world/RadioStationsView.tsx', 'utf8');
ok(radio.includes('HOW INTERVIEWS WORK') && radio.includes('Needs {st.minFame'), 'radio anchors/locked reasons visible');
const studio = readFileSync('src/components/world/PersonalStudioView.tsx', 'utf8');
ok(studio.includes('Inside your studio (new)'), 'personal studio new preview before unlock');

console.log(`\n========== ${pass} passed / ${fail} failed ==========`);
process.exit(fail ? 1 : 0);
