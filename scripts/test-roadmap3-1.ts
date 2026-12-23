import * as fs from 'fs';
import {
  LIVING_ACCOUNTS, FOOTBALL_CLUBS, livingFeedPage, politicsSnapshot,
  politicsPolicyEffects, canRunForOffice, playerPollShare,
} from '../src/services/livingFeedWorld';
import { HOLLYWOOD_SOUNDTRACK_PLAYLIST, trackForMood } from '../src/services/soundService';

let pass = 0, fail = 0;
const ok = (c: boolean, n: string) => { c ? pass++ : fail++; console.log(c ? 'PASS' : 'FAIL', n); };

// Accounts & badges
ok(LIVING_ACCOUNTS.length >= 140, `${LIVING_ACCOUNTS.length} living accounts`);
ok(FOOTBALL_CLUBS.length === 30, '30 fictional football clubs (10+10+10)');
ok(LIVING_ACCOUNTS.some((a) => a.badge === 'GOLD'), 'gold government accounts');
ok(LIVING_ACCOUNTS.some((a) => a.badge === 'GREY'), 'grey high-position accounts');
ok(LIVING_ACCOUNTS.some((a) => a.badge === 'BLUE'), 'blue verified accounts');
ok(Math.max(...LIVING_ACCOUNTS.map((a) => a.followers)) >= 500_000_000, 'accounts up to 500M followers');
for (const cat of ['GOVERNMENT', 'BASKETBALL_TEAM', 'ATHLETE', 'BUSINESS', 'CREATOR', 'SOCIETY', 'FAN']) {
  ok(LIVING_ACCOUNTS.some((a) => a.category === cat), `category ${cat} present`);
}
ok(new Set(LIVING_ACCOUNTS.map((a) => a.handle)).size === LIVING_ACCOUNTS.length, 'unique handles');

// Endless feed: pages keep coming, no repeats in a week, fresh next week
const platforms = ['twitter', 'instagram', 'youtube', 'facebook', 'reddit', 'telegram', 'tiktok', 'marquee'] as const;
for (const platform of platforms) {
  const posts = [0, 1, 2, 3, 4].flatMap((p) => livingFeedPage(platform, 3, 2026, p));
  ok(posts.length === 60, `${platform}: 5 endless pages = 60 posts`);
  ok(new Set(posts.map((p) => p.id)).size === 60, `${platform}: unique post ids`);
  const uniqueTexts = new Set(posts.map((p) => `${p.account.handle}|${p.text}`)).size;
  ok(uniqueTexts >= 55, `${platform}: non-repetitive (${uniqueTexts}/60 unique)`);
  const nextWeek = livingFeedPage(platform, 4, 2026, 0);
  ok(nextWeek[0].id !== posts[0].id, `${platform}: fresh timeline after End Week`);
  ok(posts.every((p) => p.likes >= 0 && p.views >= p.likes), `${platform}: engagement scales`);
}
const big = livingFeedPage('twitter', 3, 2026, 0, 200);
ok(big.some((p) => p.account.badge === 'GOLD'), 'government posts appear in feed');
ok(big.some((p) => p.account.category === 'FOOTBALL_CLUB'), 'football clubs post in feed');

// Politics cycle
const races = politicsSnapshot(3, 2026);
ok(races.length === 6, '6 offices racing (president→council)');
ok(races.some((r) => r.office === 'President'), 'presidential race exists');
ok(races.every((r) => r.candidates.length >= 2), 'every race contested');
ok(races.every((r) => Math.abs(r.candidates.reduce((a, c) => a + c.poll, 0) - 100) <= 2), 'polls sum ~100');
let phases = new Set<string>();
for (let w = 1; w <= 52; w++) for (const r of politicsSnapshot(w, 2027)) phases.add(r.phase);
ok(phases.has('CAMPAIGN') && phases.has('GOVERNING'), `campaign+governing phases seen (${[...phases].join(',')})`);
const endorsed = politicsSnapshot(3, 2026, { endorsements: { president: 'voss' }, donations: { voss: 50000 } });
const base = politicsSnapshot(3, 2026);
const vossBase = base[0].candidates.find((c) => c.id === 'voss')!.poll;
const vossBoost = endorsed[0].candidates.find((c) => c.id === 'voss')!.poll;
ok(vossBoost > vossBase, `endorse+donate shifts poll (${vossBase}% -> ${vossBoost}%)`);
ok(!canRunForOffice(10).ok && canRunForOffice(500).ok, 'run-for-office fame gate');
ok(playerPollShare(1000, 10, 0) > playerPollShare(100, 0, 0), 'player poll grows with fame+campaigning');
const fx = politicsPolicyEffects(3, 2026);
ok(Array.isArray(fx.activePolicies) && fx.activePolicies.length > 0, 'active governing policies listed');
ok(fx.californiaRebateBonusPct === 0 || fx.californiaRebateBonusPct === 5, 'Film Jobs Act rebate bonus wired (0 or +5)');

// Music: country track bundled + pause fix present in source
ok(HOLLYWOOD_SOUNDTRACK_PLAYLIST.length === 8, '8 songs incl. country');
const country = trackForMood('country');
ok(country.title === 'Border Blaster' && country.genre.includes('Country'), 'country track: Border Blaster');
const b64 = fs.readFileSync(`public/audio/vocal/${country.filename}`, 'utf8').replace(/\s+/g, '');
const buf = Buffer.from(b64, 'base64');
ok(buf.length > 1_000_000, `country audio bundled ${(buf.length / 1048576).toFixed(1)}MB`);
ok(buf.subarray(4, 8).toString() === 'ftyp', 'country audio valid AAC/MP4 container');
const sound = fs.readFileSync('src/services/soundService.ts', 'utf8');
ok(sound.includes('userPaused') && sound.includes('pauseMusic') && sound.includes('toggleMusic'), 'pause-stays-paused engine');
ok(!sound.includes("window.addEventListener('click', unlock"), 'every-tap restart listener removed');
const credits = fs.readFileSync('MUSIC-CREDITS.md', 'utf8');
ok(credits.includes('Border Blaster') && credits.includes('CC BY'), 'country license proof in credits');

// Feed UI wired into every platform
for (const view of ['TwitterXView', 'InstagramView', 'FacebookView', 'RedditView', 'TelegramView', 'TikTokView', 'YouTubeView', 'MarqueeView']) {
  const src = fs.readFileSync(`src/components/social/${view}.tsx`, 'utf8');
  ok(src.includes('FeedSection'), `${view}: Player/NPC FeedSection wired`);
}
const living = fs.readFileSync('src/components/social/LivingFeed.tsx', 'utf8');
ok(living.includes('Player Feed') && living.includes('NPC Feed'), 'Player Feed / NPC Feed tabs');
ok(!living.toLowerCase().includes('scroll for more'), 'no scroll-for-more text');
ok(living.includes('IntersectionObserver'), 'endless scroll sentinel');
ok(living.includes('#f7b928') && living.includes('#829aab') && living.includes('#1d9bf0'), 'gold/grey/blue scalloped badges');

console.log(`\n${pass} passed, ${fail} failed`);
if (fail) process.exit(1);
