/**
 * FACEBOOK REALISTIC ENGINE (Hollywood Rising) — distinct from X (words/
 * dragging), IG (image/flex), YT (long-form grind). Facebook = older,
 * loyal, family-and-groups audience where SHARES > likes: emotional,
 * hometown and charity posts travel through groups via aunties.
 * Peter's rules:
 *  - NO FAKE DATA: feed/groups/events exist only from real events or real
 *    player actions. Random group feed + 100M-member fake groups killed.
 *  - BIG PAGE/GROUP = BIG ENGAGEMENT: reactions/comments/shares scale
 *    with the author's real page followers / group members x relevance
 *    x event magnitude. Big pages ignore unknowns.
 *  - FB page followers are their OWN number — separate from homepage
 *    fans and X/IG/YT. No double counting: homepage fans never move
 *    from Facebook, FB followers never move from other platforms.
 *  - FB writer/manager are NOT copies of X: the writer is a community
 *    storyteller (long emotional posts aunties share), the page manager
 *    moderates groups/comments, approves posts, fights hoaxes.
 *  - Monetization honest: in-stream ads gate 10,000 followers +
 *    600,000 minutes viewed in 60 days; Stars from loyal live viewers;
 *    20% creator tax, bank transaction lines, no floor/cap invention.
 * Fictional lookalike logos + generated portraits (public/assets/
 * facebook/, docs/facebook-assets.md). Pure + seeded RNG for tests.
 */
import { seededRng, pickNonRepetitive, isTooSimilar, fmtNum } from './twitterRealisticService';
import { livingText, livingComment, shuffled } from './livingNpcWorld';
export { fmtNum };

export type FbNpcKind = 'STUDIO'|'STREAMER'|'MAGAZINE'|'CRITIC'|'ACTOR'|'FAMILY'|'AUNTIE'|'FANPAGE'|'CHARITY'|'HOMETOWN'|'FAKENEWS'|'HATER'|'STAN';
export interface FbNpc {
  id: string; name: string; handle: string; avatar: string;
  badge: 'NONE'|'BLUE'|'GOLD'; kind: FbNpcKind; followers: number;
  loyalty: number; taste: string; memory: string[]; followingPlayer: boolean;
}
export interface FbGroup {
  id: string; name: string; members: number; kind: 'FAN'|'MOVIE'|'HOMETOWN'|'AWARDS'|'INDIE';
  adminName: string; adminStrictness: number; // 0-100 approval strictness
  joined: boolean; drama: number; cover: string;
}
export type FbEventType = 'NPC_LIFE'|'PREMIERE'|'AWARD_WIN'|'AWARD_LOSS'|'BOX_OFFICE'|'HIT'|'FLOP'|'REVIEW'|'SCANDAL'|'CASTING'|'FAMILY'|'CHARITY'|'HOMETOWN'|'MILESTONE';
export interface FbEvent {
  type: FbEventType; movieTitle?: string; gross?: number; criticScore?: number;
  detail?: string; rivalName?: string; rivalFollowers?: number;
  magnitude: number; positive: boolean; emotional?: boolean;
}
export interface FbFeedPost {
  id: string; kind: 'PAGE'|'GROUP'|'PLAYER'|'WATCH'|'REEL'|'EVENT'|'HOAX';
  authorId: string; authorName: string; authorAvatar: string; authorFollowers: number;
  badge: 'NONE'|'BLUE'|'GOLD'; groupId?: string; groupName?: string;
  image: string; text: string; week: number; year: number;
  reach: number; reactions: number; love: number; haha: number; wow: number; sad: number; angry: number;
  commentsCount: number; shares: number; views?: number; watchMinutes?: number;
  shareExploded: boolean; eventType: FbEventType|'PLAYER'|'HOAX'; fanWarSide?: 'PLAYER'|'RIVAL';
}
export interface FbComment {
  id: string; postId: string; authorId: string; authorName: string; authorAvatar: string;
  authorFollowers: number; badge: 'NONE'|'BLUE'|'GOLD'; text: string; likes: number;
  pinned: boolean; week: number; fanWarSide?: 'PLAYER'|'RIVAL';
}
export interface FbNotification { id: string; week: number; year: number; kind: string; text: string; read: boolean }
export interface FbEventListing {
  id: string; title: string; week: number; year: number; rsvps: number; interested: number; kind: 'PREMIERE'|'MEETUP'|'CHARITY';
}
export interface FbHoax { id: string; headline: string; sourcePage: string; week: number; year: number; shares: number; status: 'ACTIVE'|'DEBUNKED'|'IGNORED' }
/** FB writer = community storyteller, NOT X clapback writer. */
export interface FbWriterState {
  writerId: string; personality: 'STORYTELLER'|'AUNTIE_WHISPERER'|'GROUP_SEEDER'|'SAFE_PR';
  voiceLearned: number; streak: number; postsWritten: number; shareRateAvg: number; history: string[];
}
/** FB page manager = moderator, distinct role from writer. */
export interface FbManagerState {
  managerName: string; level: number; commentsModerated: number; postsApproved: number;
  hoaxesFought: number; dramaCalmed: number;
}
export interface FbRealisticState {
  version: 1; npcs: FbNpc[]; groups: FbGroup[]; feed: FbFeedPost[];
  comments: Record<string, FbComment[]>; notifications: FbNotification[];
  events: FbEventListing[]; hoax: FbHoax | null; strikes: number;
  watchBuckets: Array<{ week: number; year: number; minutes: number }>;
  writer: FbWriterState | null; manager: FbManagerState;
  textHistory: string[]; commentHistory: string[]; milestonesHit: number[];
  lastMovieKey: string; lastAwardsWon: number; verified: boolean; seed: number;
  followerHistory: Array<{ week: number; year: number; followers: number; delta: number; reason: string }>;
  audienceNote: string;
}
const A = (f: string) => `/assets/facebook/${f}`;
export const FB_IMAGES = {
  premiere: A('post-premiere.svg'), family: A('post-family.svg'), charity: A('post-charity.svg'),
  hometown: A('post-hometown.svg'), watch: A('post-watch.svg'), award: A('post-award.svg'),
  group: A('group-cover.svg'), event: A('post-event.svg'),
};
export const FB_ADS_GATE = { followers: 10_000, watchMinutes60d: 600_000 };

export function seedFbNpcs(): FbNpc[] {
  const base: Array<Partial<FbNpc> & Pick<FbNpc,'id'|'name'|'handle'|'kind'|'followers'|'taste'|'avatar'>> = [
    { id:'novastream_fb', name:'NovaStream', handle:'novastream', kind:'STREAMER', followers:38_000_000, taste:'streaming premieres', badge:'GOLD', avatar:A('logo-novastream.svg') },
    { id:'silverpeak_fb', name:'Silver Peak Studios', handle:'silverpeakstudios', kind:'STUDIO', followers:16_200_000, taste:'blockbusters', badge:'GOLD', avatar:A('logo-silver-peak.svg') },
    { id:'warnerbros_fb', name:'Warner Bros Studios', handle:'warnerbros', kind:'STUDIO', followers:14_900_000, taste:'franchises', badge:'GOLD', avatar:A('logo-silver-peak.svg') },
    { id:'universalpics_fb', name:'Universal Pictures', handle:'universalpics', kind:'STUDIO', followers:12_700_000, taste:'blockbusters', badge:'GOLD', avatar:A('logo-novastream.svg') },
    { id:'glamweekly_fb', name:'Glam Weekly', handle:'glamweekly', kind:'MAGAZINE', followers:7_900_000, taste:'red carpets', badge:'BLUE', avatar:A('npc-f1.svg') },
    { id:'marcus_fb', name:'Marcus Hayes — Film Critic', handle:'marcushayesfilm', kind:'CRITIC', followers:890_000, taste:'prestige drama', badge:'BLUE', avatar:A('npc-m1.svg') },
    { id:'costar_leo_fb', name:'Leo Marchetti', handle:'leomarchetti', kind:'ACTOR', followers:5_600_000, taste:'set life', badge:'BLUE', avatar:A('npc-m2.svg') },
    { id:'auntie_rose', name:'Auntie Rose', handle:'rose.family', kind:'AUNTIE', followers:2_340, taste:'family pride', avatar:A('npc-f2.svg') },
    { id:'mum_fb', name:'Mum', handle:'mum.proud', kind:'FAMILY', followers:1_120, taste:'you, always', avatar:A('npc-f3.svg') },
    { id:'hometown_page', name:'Hometown Community Page', handle:'hometown.community', kind:'HOMETOWN', followers:184_000, taste:'local hero news', badge:'BLUE', avatar:A('logo-hometown.svg') },
    { id:'brightfuture', name:'Bright Future Foundation', handle:'brightfuturefoundation', kind:'CHARITY', followers:2_300_000, taste:'giving back', badge:'BLUE', avatar:A('logo-charity.svg') },
    { id:'fanpage_fb', name:'Daily Updates — Fan Page', handle:'dailyupdates.fanpage', kind:'FANPAGE', followers:640_000, taste:'fan updates', avatar:A('npc-f4.svg') },
    { id:'stan_fb', name:'Day One Supporter', handle:'dayone.supporter', kind:'STAN', followers:486, taste:'you', avatar:A('npc-m3.svg') },
    { id:'hater_fb', name:'Real Cinema Truth', handle:'realcinematruth', kind:'HATER', followers:12_800, taste:'hating', avatar:A('npc-m4.svg') },
    { id:'viraltruth', name:'Viral Truth Daily', handle:'viraltruthdaily', kind:'FAKENEWS', followers:3_400_000, taste:'clickbait hoaxes', avatar:A('logo-fakenews.svg') },
    { id:'director_sofia_fb', name:'Sofia Fischer', handle:'sofiafischer', kind:'ACTOR', followers:1_100_000, taste:'auteur film', badge:'BLUE', avatar:A('npc-f5.svg') },
  ];
  return base.map((b) => ({ badge:'NONE', loyalty: b.kind==='STAN'||b.kind==='FAMILY'||b.kind==='AUNTIE'?95:b.kind==='HATER'||b.kind==='FAKENEWS'?-80:0,
    memory:[], followingPlayer: ['STAN','FAMILY','AUNTIE','FANPAGE'].includes(b.kind), ...b } as FbNpc));
}
export function seedFbGroups(): FbGroup[] {
  return [
    { id:'g_fan', name:'Official Fan Community', members:12_400, kind:'FAN', adminName:'Admin Grace', adminStrictness:35, joined:true, drama:10, cover:FB_IMAGES.group },
    { id:'g_movie', name:'Movie Lovers United', members:2_400_000, kind:'MOVIE', adminName:'Admin Tom', adminStrictness:65, joined:false, drama:30, cover:FB_IMAGES.group },
    { id:'g_hometown', name:'Hometown People', members:86_000, kind:'HOMETOWN', adminName:'Admin Rose', adminStrictness:25, joined:true, drama:15, cover:FB_IMAGES.hometown },
    { id:'g_awards', name:'Awards Season Watch', members:940_000, kind:'AWARDS', adminName:'Admin Priya', adminStrictness:70, joined:false, drama:45, cover:FB_IMAGES.award },
    { id:'g_indie', name:'Indie Film Lovers', members:1_100_000, kind:'INDIE', adminName:'Admin June', adminStrictness:55, joined:false, drama:20, cover:FB_IMAGES.group },
  ];
}
export function createFbRealisticState(seed = 20261222): FbRealisticState {
  const state: FbRealisticState = { version:1, npcs:seedFbNpcs(), groups:seedFbGroups(), feed:[], comments:{}, notifications:[],
    events:[], hoax:null, strikes:0, watchBuckets:[], writer:null,
    manager:{ managerName:'Page Manager (you)', level:1, commentsModerated:0, postsApproved:0, hoaxesFought:0, dramaCalmed:0 },
    textHistory:[], commentHistory:[], milestonesHit:[], lastMovieKey:'', lastAwardsWon:0, verified:false, seed,
    followerHistory:[], audienceNote:'Older, loyal, family-and-groups audience. Shares travel; dragging does not. Separate from homepage/X/IG/YT fans.' };
  seedLivingFbFeed(state, 1, 2026);
  return state;
}
export function migrateFbRealisticState(raw: any): FbRealisticState {
  if (!raw || raw.version !== 1 || !Array.isArray(raw.npcs)) return createFbRealisticState();
  const fresh = createFbRealisticState(raw.seed);
  const npcs = raw.npcs.length ? [...raw.npcs] : fresh.npcs;
  for (const n of fresh.npcs) if (!npcs.some((x:any)=>x.id===n.id)) npcs.push(n);
  const state = { ...fresh, ...raw, npcs,
    groups: Array.isArray(raw.groups) && raw.groups.length ? raw.groups : fresh.groups,
    manager: raw.manager || fresh.manager };
  if (!Array.isArray(state.feed) || state.feed.length===0) { state.feed=[]; state.comments=state.comments||{}; seedLivingFbFeed(state,1,2026); }
  return state;
}
/** NPC pages/groups living their own lives — studios, magazines, aunties,
 *  hometown and charity pages post weekly. Feed is never empty. */
export function seedLivingFbFeed(state:FbRealisticState, week:number, year:number, count=10): FbFeedPost[] {
  const rng = seededRng(state.seed + year*104729 + week*19231 + state.feed.length*83);
  const authors = shuffled(state.npcs.filter(n=>n.kind!=='FAKENEWS'&&n.kind!=='STAN'), rng).slice(0,count-2);
  const images = Object.values(FB_IMAGES);
  const posts: FbFeedPost[] = authors.map((npc,i)=>{
    const other = state.npcs.filter(n=>n.id!==npc.id)[Math.floor(rng()*(state.npcs.length-1))];
    const text = livingText(npc.kind, '@'+other.handle, rng, state.textHistory);
    state.textHistory.push(text);
    const emotional = ['FAMILY','AUNTIE','CHARITY','HOMETOWN'].includes(npc.kind);
    const eng = engagementForFb(npc.followers, 0.85, 1.5, emotional, rng);
    const boom = shareExplosion(npc.followers, eng.shares, rng);
    const post: FbFeedPost = { id:`fblive_${year}_${week}_${npc.id}_${state.feed.length+i}`,
      kind: i%3===0?'WATCH':'PAGE', authorId:npc.id, authorName:npc.name, authorAvatar:npc.avatar,
      authorFollowers:npc.followers, badge:npc.badge, image:images[i%images.length], text, week, year,
      reach:eng.reach+boom.extraReach, reactions:eng.reactions, love:eng.love, haha:eng.haha, wow:eng.wow,
      sad:eng.sad, angry:eng.angry, commentsCount:eng.comments, shares:eng.shares,
      views:i%3===0?Math.floor(eng.reach*0.6):undefined, shareExploded:boom.exploded, eventType:'NPC_LIFE' };
    npc.followers = Math.max(10, npc.followers + Math.floor(eng.reactions*0.002*(rng()-0.3)));
    state.comments[post.id] = shuffled(state.npcs.filter(n=>n.id!==npc.id&&n.kind!=='FAKENEWS'),rng).slice(0,6).map((c,j)=>({
      id:`fblc_${post.id}_${j}`, postId:post.id, authorId:c.id, authorName:c.name, authorAvatar:c.avatar,
      authorFollowers:c.followers, badge:c.badge, text:livingComment(rng),
      likes:Math.floor(c.followers*0.006*rng()), pinned:c.badge!=='NONE'&&c.followers>1_000_000, week }));
    return post;
  });
  // Groups discuss the living world too.
  for (const g of shuffled(state.groups, rng).slice(0,2)) {
    const eng = engagementForFb(g.members, 0.8, 1.3, false, rng);
    const text = livingText('DEFAULT', '@'+g.name.replace(/\s+/g,''), rng, state.textHistory);
    state.textHistory.push(text);
    posts.push({ id:`fblive_g_${year}_${week}_${g.id}_${state.feed.length}`, kind:'GROUP', authorId:g.id,
      authorName:g.name, authorAvatar:g.cover, authorFollowers:g.members, badge:'NONE', groupId:g.id,
      groupName:g.name, image:FB_IMAGES.group, text, week, year, reach:eng.reach, reactions:eng.reactions,
      love:eng.love, haha:eng.haha, wow:eng.wow, sad:eng.sad, angry:eng.angry,
      commentsCount:eng.comments, shares:eng.shares, shareExploded:false, eventType:'NPC_LIFE' });
    g.members = Math.max(50, g.members + Math.floor(eng.reactions*0.008*(rng()-0.3)));
  }
  state.feed = [...posts, ...state.feed].slice(0,80);
  return posts;
}
const clamp = (v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));

/** Engagement = author size x relevance x event. SHARES are king on FB:
 *  emotional/family/charity content shares at multiples of normal. */
export function engagementForFb(authorFollowers:number, relevance:number, magnitude:number, emotional:boolean, rng:()=>number) {
  const reach = Math.floor(authorFollowers * clamp(0.14 + relevance*0.34 + magnitude*0.07, 0.04, 0.9) * (0.75+rng()*0.5));
  const reactions = Math.floor(reach * (0.035+rng()*0.045));
  const shareRate = emotional ? 0.9+rng()*1.4 : 0.12+rng()*0.25; // shares vs reactions
  const shares = Math.floor(reactions * shareRate);
  const comments = Math.floor(reactions * (0.05+rng()*0.09)); // FB comments long + many
  const love = Math.floor(reactions*(emotional?0.55:0.3));
  const haha = Math.floor(reactions*0.08), wow = Math.floor(reactions*0.12);
  const sad = Math.floor(reactions*(emotional?0.1:0.03));
  const angry = Math.max(0, reactions-love-haha-wow-sad);
  return { reach, reactions, love, haha, wow, sad, angry, comments, shares };
}
/** Share explosion: when shares pass ~2% of author size, groups carry it
 *  beyond the page — reach multiplies, new audience discovers the player. */
export function shareExplosion(authorFollowers:number, shares:number, rng:()=>number) {
  const threshold = Math.max(50, authorFollowers*0.02);
  const exploded = shares > threshold;
  const extraReach = exploded ? Math.floor(shares * (18+rng()*30)) : 0;
  return { exploded, extraReach, followersGained: Math.floor(extraReach*0.004) };
}
/** Rolling 60-day watch minutes (~8.5 weeks of buckets). */
export function watchMinutes60d(state:FbRealisticState, week:number, year:number): number {
  const now = year*52+week;
  return state.watchBuckets.filter((b)=> now-(b.year*52+b.week) < 9).reduce((a,b)=>a+b.minutes,0);
}
export function recordWatchMinutes(state:FbRealisticState, minutes:number, week:number, year:number) {
  const b = state.watchBuckets.find((x)=>x.week===week&&x.year===year);
  if (b) b.minutes += minutes; else state.watchBuckets.push({week,year,minutes});
  const now = year*52+week;
  state.watchBuckets = state.watchBuckets.filter((x)=> now-(x.year*52+x.week) < 12);
}
export function fbAdsEligibility(followers:number, minutes60d:number) {
  return { eligible: followers>=FB_ADS_GATE.followers && minutes60d>=FB_ADS_GATE.watchMinutes60d,
    followersOk: followers>=FB_ADS_GATE.followers, minutesOk: minutes60d>=FB_ADS_GATE.watchMinutes60d,
    reason: followers<FB_ADS_GATE.followers ? `${FB_ADS_GATE.followers.toLocaleString()} page followers required for in-stream ads`
      : minutes60d<FB_ADS_GATE.watchMinutes60d ? `${FB_ADS_GATE.watchMinutes60d.toLocaleString()} minutes viewed in 60 days required`
      : 'Eligible for in-stream ads' };
}
/** Honest payout: ads gate + 20% tax, no floor/cap. Stars paid separately. */
export function calcFbPayout(gross:number, followers:number, minutes60d:number) {
  const e = fbAdsEligibility(followers, minutes60d);
  if (!e.eligible) return { gross:0, tax:0, net:0, reason:e.reason };
  const tax = Math.round(gross*0.2);
  return { gross, tax, net:gross-tax, reason:'20% creator tax withheld; clears 1-2 weeks as bank line' };
}
/** Watch/Reel cross-post: views from YOUR page size, minutes from retention. */
export function watchOutcome(followers:number, quality:number, emotional:boolean, rng:()=>number) {
  const q = clamp(quality,0,100)/100;
  const views = Math.floor(Math.max(20, followers*(0.08+q*0.5)) * (emotional?1.5:1) * (0.7+rng()*0.6));
  const avgMinutes = 0.6+q*3.4; // older audience watches longer
  return { views, watchMinutes: Math.floor(views*avgMinutes), shares: Math.floor(views*(emotional?0.03:0.008)) };
}
/** Stars: loyal older fans donate on live. 1 Star = $0.01 to creator. */
export function starsOutcome(followers:number, loyalty:number, rng:()=>number) {
  const viewers = Math.floor(followers*(0.01+rng()*0.03));
  const stars = Math.floor(viewers * clamp(loyalty,0,100)/100 * (2+rng()*8));
  return { viewers, stars, revenue: Math.round(stars*0.01*100)/100 };
}

const TEXTS: Record<string,string[]> = {
  PREMIERE:['PREMIERE NIGHT for {movie}!! 🎬 Our whole family watched the live stream, we are SO proud. Share this so everyone sees!','{movie} is finally here. From a small dream to the big screen — God is good 🙏'],
  AWARD_WIN:['THEY WON!!! 🏆😭 I am crying real tears. {movie} — we prayed for this moment. CONGRATULATIONS!!','Award winner!! Screenshot this, frame it, tell everybody. {movie} forever ❤️'],
  AWARD_LOSS:['Not the trophy, but still our champion. {movie} touched hearts and that matters more. We love you.'],
  HIT:['{movie} is NUMBER ONE and the whole neighbourhood is talking about it!! Who has seen it twice already? 🍿'],
  FLOP:['Critics can say what they want. We watched {movie} as a family and we loved every minute. Support our own.'],
  BOX_OFFICE:['Box office weekend for {movie}! Take your mother, take your auntie, take everybody. Cinema date! 🎟️'],
  REVIEW:['The reviews for {movie} are in and people are talking. Have you seen it yet? Tell us in the comments 👇'],
  SCANDAL:['We are praying for you during this difficult time 🙏 Family stands together, always.'],
  CASTING:['NEW ROLE ALERT!! Cast in {movie}!! The journey continues, thank you for believing 🙌'],
  FAMILY:['Family first, always. Behind every star is a mother who prayed. ❤️ Share if you love your family.'],
  CHARITY:['Giving back to the community that raised us. Every share helps another family. 🙏'],
  HOMETOWN:['OUR OWN CHILD made it!! From our streets to Hollywood. Hometown pride forever!! 🏠❤️'],
  MILESTONE:['{followers} followers on this page!! Thank you for being family, not just fans.'],
};
const COMMENTS_AUNTIE = ['CONGRATULATIONS MY DEAR!!! 🎉🎉🎉 We are so so proud of you, I have shared this to my church group and my sisters group, everybody must see this blessing!! 🙏❤️',
  'GOD IS GOOD ALL THE TIME!! 🙏🙏 I remember when you were small small, now look at you. Your mother must be crying happy tears today.',
  'I have watched this three times already and I am crying again 😭❤️ Sharing to all my groups right now, the whole world must know!',
  'AMEN AMEN AMEN 🙏 This is what hard work and prayer does. Tell your mother Auntie says well done for raising a star!'];
const COMMENTS_FAMILY = ['That is my child!! ❤️❤️ I am showing this to everybody at the market tomorrow.',
  'We love you, we are proud of you, come home soon for Sunday rice 🍚❤️'];
const COMMENTS_POS = ['Shared! Everyone needs to see this 🙌','Watching with my whole family this weekend 🍿','This made my day, thank you for posting ❤️',
  'Long time supporter here, since the beginning. So proud of this journey.','The comments section is full of love today, beautiful to see.'];
const COMMENTS_NEG = ['I do not understand the hype honestly.','The old movies were better, just saying.','Too much publicity, let the work speak.'];
const COMMENTS_CRITIC = ['A career-defining turn. The audience response here tells its own story.',
  'Whatever the trades say, this page shows real audience connection — that is box office gold.'];
const COMMENTS_GROUP = ['Admin approved — welcome! Please read the group rules before posting 🙏',
  'This group has supported since day one. Pinning this post for everyone to see.',
  'Who is organising the watch party? Count my whole family in! 🍿'];

function textFor(ev:FbEvent, followers:number, history:string[], rng:()=>number): string {
  const pool = (TEXTS[ev.type]||TEXTS.PREMIERE).map((c)=>c.replace('{movie}',ev.movieTitle||'this film').replace('{followers}',fmtNum(followers)));
  return pickNonRepetitive(pool, history, rng);
}
function imageFor(ev:FbEvent): string {
  if (ev.type==='FAMILY') return FB_IMAGES.family;
  if (ev.type==='CHARITY') return FB_IMAGES.charity;
  if (ev.type==='HOMETOWN') return FB_IMAGES.hometown;
  if (ev.type==='AWARD_WIN'||ev.type==='AWARD_LOSS') return FB_IMAGES.award;
  if (ev.type==='PREMIERE') return FB_IMAGES.premiere;
  return FB_IMAGES.watch;
}
export interface FbWeekInput {
  playerName:string; fbFollowers:number; homepageFans:number; fameXp:number;
  premium:boolean; week:number; year:number; events:FbEvent[]; playerPosted:boolean;
  rival?:{name:string;followers:number};
}
export interface FbWeekResult { followerDelta:number; lines:string[]; notifications:FbNotification[]; adRevenue:number; watchMinutes:number }

export function processFbWeek(state:FbRealisticState, input:FbWeekInput): FbWeekResult {
  const rng = seededRng(state.seed + input.week*6151 + input.year*104729);
  const lines:string[] = []; const notifs:FbNotification[] = [];
  let delta = 0; let adRevenue = 0; let weekWatch = 0;
  const notify = (kind:string,text:string)=>{ const n={id:`fbn_${input.year}_${input.week}_${notifs.length}`,week:input.week,year:input.year,kind,text,read:false}; notifs.push(n); state.notifications.unshift(n); };
  const emotionalTypes = ['FAMILY','CHARITY','HOMETOWN','AWARD_WIN'];

  if (!state.verified && input.premium && input.fbFollowers >= 10_000) {
    state.verified = true; notify('VERIFIED','✓ Verified Page — Premium + 10K real page followers.');
  }
  seedLivingFbFeed(state, input.week, input.year, 8); // living NPC pages/groups, always
  for (const ev of input.events) {
    const emotional = ev.emotional ?? emotionalTypes.includes(ev.type);
    const actors = state.npcs.filter((n)=>{
      if (n.kind==='FAKENEWS') return false; // hoax handled separately
      const relevance = ['STAN','FAMILY','AUNTIE','FANPAGE'].includes(n.kind) ? 0.95
        : n.kind==='HATER' ? (ev.positive?0.2:0.85)
        : n.kind==='HOMETOWN' ? (ev.type==='HOMETOWN'||ev.type==='FAMILY'?0.95:0.4)
        : n.kind==='CHARITY' ? (ev.type==='CHARITY'?0.95:0.15)
        : n.kind==='CRITIC' ? (['REVIEW','HIT','FLOP'].includes(ev.type)?0.85:0.2)
        : 0.55;
      const notice = input.fbFollowers < 1000 && n.followers > 1_000_000 && ev.magnitude < 2 ? 0.04
        : clamp(0.15 + relevance*0.62 + ev.magnitude*0.12, 0, 0.97);
      return rng() < notice;
    }).slice(0, 6);
    for (const npc of actors) {
      const relevance = ['STAN','FAMILY','AUNTIE','FANPAGE'].includes(npc.kind)?0.95:npc.kind==='HATER'?0.7:0.55;
      const eng = engagementForFb(npc.followers, relevance, ev.magnitude, emotional, rng);
      const boom = shareExplosion(npc.followers, eng.shares, rng);
      const text = textFor(ev, input.fbFollowers, state.textHistory, rng);
      if (isTooSimilar(text, state.textHistory) && state.textHistory.length>3) continue;
      state.textHistory.push(text);
      const isWatch = ['PREMIERE','BOX_OFFICE','HIT'].includes(ev.type);
      const watch = isWatch ? watchOutcome(npc.followers, 55+ev.magnitude*12, emotional, rng) : null;
      const post:FbFeedPost = {
        id:`fbp_${input.year}_${input.week}_${state.feed.length}`, kind: isWatch?'WATCH':'PAGE',
        authorId:npc.id, authorName:npc.name, authorAvatar:npc.avatar, authorFollowers:npc.followers,
        badge:npc.badge, image:imageFor(ev), text, week:input.week, year:input.year,
        reach: eng.reach + boom.extraReach, reactions:eng.reactions, love:eng.love, haha:eng.haha,
        wow:eng.wow, sad:eng.sad, angry:eng.angry, commentsCount:eng.comments, shares:eng.shares,
        views: watch?.views, watchMinutes: watch?.watchMinutes,
        shareExploded: boom.exploded, eventType:ev.type,
      };
      state.feed.unshift(post);
      state.comments[post.id] = makeComments(state, post, ev, input, rng);
      npc.followers = Math.max(10, npc.followers + Math.floor(eng.reactions*0.003*(ev.positive?1:-0.35)));
      npc.loyalty = clamp(npc.loyalty + (ev.positive?3:-4), -100, 100); // FB loyal: drops slower
      npc.memory.push(`${ev.type} ${ev.movieTitle||''} wk${input.week}`); npc.memory = npc.memory.slice(-6);
      if (boom.exploded) notify('SHARE_EXPLOSION',`🔁 ${npc.name}'s post exploded through shares: ${fmtNum(eng.shares)} shares, +${fmtNum(boom.extraReach)} reach beyond the page.`);
      else if (npc.followers >= 1_000_000) notify('BIG_PAGE',`${npc.name} (${fmtNum(npc.followers)}) posted about you — ${fmtNum(eng.shares)} shares.`);
      delta += Math.floor(eng.reach*0.0005*relevance) + boom.followersGained;
      // Watch minutes count toward YOUR gate only on your page content;
      // NPC watch posts drive discovery, not your minutes. Player watch
      // actions record minutes (postFbWatch). Honest accounting.
    }
    // Joined groups discuss real events; admin approval by strictness.
    for (const g of state.groups.filter((x)=>x.joined)) {
      const relevance = g.kind==='FAN'?0.95:g.kind==='HOMETOWN'?(ev.type==='HOMETOWN'||ev.type==='FAMILY'?0.95:0.45):0.6;
      if (rng() > clamp(0.2+relevance*0.6,0,0.95)) continue;
      const approved = rng()*100 > g.adminStrictness*0.35; // most real news approved
      if (!approved) { notify('GROUP',`${g.name}: admin ${g.adminName} held a post about you for review.`); continue; }
      state.manager.postsApproved++;
      const eng = engagementForFb(g.members, relevance, ev.magnitude, emotional, rng);
      const boom = shareExplosion(g.members, eng.shares, rng);
      const text = textFor(ev, input.fbFollowers, state.textHistory, rng);
      state.textHistory.push(text);
      const post:FbFeedPost = { id:`fbg_${input.year}_${input.week}_${state.feed.length}`, kind:'GROUP',
        authorId:g.id, authorName:g.name, authorAvatar:g.cover, authorFollowers:g.members, badge:'NONE',
        groupId:g.id, groupName:g.name, image:imageFor(ev), text, week:input.week, year:input.year,
        reach:eng.reach+boom.extraReach, reactions:eng.reactions, love:eng.love, haha:eng.haha, wow:eng.wow,
        sad:eng.sad, angry:eng.angry, commentsCount:eng.comments, shares:eng.shares,
        shareExploded:boom.exploded, eventType:ev.type };
      state.feed.unshift(post);
      state.comments[post.id] = makeComments(state, post, ev, input, rng);
      g.members = Math.max(50, g.members + Math.floor(eng.reactions*0.01*(ev.positive?1:-0.2)));
      g.drama = clamp(g.drama + (ev.positive?-4:12), 0, 100);
      if (g.drama>=70) { state.manager.dramaCalmed++; g.drama-=25;
        notify('GROUP_DRAMA',`${g.name} drama spiked — your page manager calmed the group and pinned the rules.`); }
      delta += Math.floor(eng.reach*0.0004*relevance) + boom.followersGained;
    }
    if (ev.type==='SCANDAL') {
      const drop = Math.floor(input.fbFollowers*(0.015+rng()*0.025)); // loyal audience: smaller drop than X/IG
      delta -= drop; notify('FOLLOWERS',`−${fmtNum(drop)} page followers after the scandal. The loyal core stayed and prayed for you.`);
      lines.push(`📘 FB scandal drop −${fmtNum(drop)} followers (loyal core held).`);
    }
    if (ev.type==='HIT'||ev.type==='AWARD_WIN') delta += Math.floor(input.fbFollowers*0.015 + 400*ev.magnitude);
    // Fake-news hoax: only once famous enough to be worth lying about,
    // attached to a real big event. Never on a quiet nobody week.
    if (!state.hoax && input.fbFollowers>=100_000 && ev.magnitude>=2 && rng()<0.22) {
      const fake = state.npcs.find((n)=>n.kind==='FAKENEWS')!;
      const headline = ev.positive
        ? `SHOCKING: ${input.playerName} secretly QUITS acting after ${ev.movieTitle||'success'}?! Family confirms??`
        : `BREAKING: ${input.playerName} in hiding as scandal explodes — what they are not telling you!`;
      state.hoax = { id:`hoax_${input.year}_${input.week}`, headline, sourcePage:fake.name, week:input.week, year:input.year,
        shares: Math.floor(fake.followers*0.01), status:'ACTIVE' };
      state.feed.unshift({ id:state.hoax.id, kind:'HOAX', authorId:fake.id, authorName:fake.name, authorAvatar:fake.avatar,
        authorFollowers:fake.followers, badge:'NONE', image:FB_IMAGES.watch, text:headline, week:input.week, year:input.year,
        reach:Math.floor(fake.followers*0.3), reactions:Math.floor(fake.followers*0.01), love:0, haha:0, wow:Math.floor(fake.followers*0.006),
        sad:Math.floor(fake.followers*0.003), angry:Math.floor(fake.followers*0.001), commentsCount:Math.floor(fake.followers*0.002),
        shares:state.hoax.shares, shareExploded:false, eventType:'HOAX' });
      notify('HOAX',`⚠️ Fake news: "${headline}" — ${fmtNum(state.hoax.shares)} shares and spreading. Debunk or ignore?`);
      lines.push(`📘 Fake-news hoax spreading from ${fake.name}.`);
    }
  }
  // Active hoax left alone keeps spreading each week.
  if (state.hoax?.status==='ACTIVE' && (state.hoax.week!==input.week || state.hoax.year!==input.year)) {
    state.hoax.shares = Math.floor(state.hoax.shares*1.6);
    const drop = Math.floor(input.fbFollowers*0.006); delta -= drop;
    notify('HOAX',`Hoax still spreading: ${fmtNum(state.hoax.shares)} shares, −${fmtNum(drop)} followers. Debunk it.`);
  }
  // Player posted: share-driven conversion from YOUR page size only.
  if (input.playerPosted && input.fbFollowers>0) {
    delta += Math.floor(input.fbFollowers*0.004*(0.7+rng()*0.6));
  }
  // Silence decay — loyal but not immortal. Separate FB number shrinks.
  if (!input.playerPosted && input.events.length===0 && input.fbFollowers>1000) {
    const drop = Math.floor(input.fbFollowers*0.0025);
    delta -= drop; if (drop>0) lines.push(`📘 Quiet on Facebook — −${fmtNum(drop)} page followers drifted. Aunties miss you.`);
  }
  // Fan wars in comments unlock 500K+, scale both sides (FB style:
  // long defensive paragraphs, group brigading, less toxic than X).
  const warEvent = input.events.find((e)=>['AWARD_LOSS','FLOP','SCANDAL','REVIEW'].includes(e.type));
  if (warEvent && input.fbFollowers>=500_000) {
    const rivalFollowers = input.rival?.followers || warEvent.rivalFollowers || 600_000;
    const intensity = clamp(Math.min(input.fbFollowers,rivalFollowers)/1_000_000,0.5,5);
    notify('FAN_WAR',`Fan war in your comments/groups vs ${input.rival?.name||warEvent.rivalName||'rival fans'} — intensity ${intensity.toFixed(1)}. Manager moderating.`);
    state.manager.commentsModerated += Math.floor(intensity*40);
    lines.push(`📘 FB fan war in comments (your ${fmtNum(input.fbFollowers)} vs ${fmtNum(rivalFollowers)}).`);
    delta += Math.floor((input.fbFollowers>rivalFollowers?1:-1)*intensity*900);
  }
  // In-stream ad revenue: only if gate met, from minutes recorded on
  // YOUR watch content this week. No gate = $0, stated honestly.
  weekWatch = state.watchBuckets.filter((b)=>b.week===input.week&&b.year===input.year).reduce((a,b)=>a+b.minutes,0);
  const elig = fbAdsEligibility(input.fbFollowers, watchMinutes60d(state,input.week,input.year));
  if (elig.eligible && weekWatch>0 && state.strikes<2) {
    adRevenue = Math.round((weekWatch/1000)*4.2); // ~$4.20 per 1K minutes viewed
    if (adRevenue>0) lines.push(`📘 In-stream ads +$${adRevenue.toLocaleString()} → Facebook Bank (gate met: 10K + 600K min/60d).`);
  } else if (weekWatch>0) {
    lines.push(`📘 Watch minutes ${fmtNum(weekWatch)} this week — ads locked: ${elig.reason}.`);
  }
  for (const m of [1000,10000,100000,500000,1000000,10000000]) {
    if (input.fbFollowers+delta>=m && !state.milestonesHit.includes(m)) {
      state.milestonesHit.push(m); notify('MILESTONE',`🎉 ${fmtNum(m)} Facebook page followers — your loyal family audience, separate from every other platform.`);
    }
  }
  state.feed = state.feed.slice(0,80); state.notifications = state.notifications.slice(0,40);
  if (delta!==0) state.followerHistory.unshift({week:input.week,year:input.year,followers:Math.max(0,input.fbFollowers+delta),delta,reason:input.events.map(e=>e.type).join(',')||'quiet'});
  return { followerDelta:delta, lines, notifications:notifs, adRevenue, watchMinutes:weekWatch };
}
function makeComments(state:FbRealisticState, post:FbFeedPost, ev:FbEvent, input:FbWeekInput, rng:()=>number): FbComment[] {
  const count = post.authorFollowers<1000 ? Math.min(3,post.commentsCount) : clamp(Math.floor(post.commentsCount/300),2,10);
  const out:FbComment[] = [];
  const pool = state.npcs.filter((n)=>n.id!==post.authorId && n.kind!=='FAKENEWS');
  for (let i=0;i<count;i++) {
    const npc = pool[Math.floor(rng()*pool.length)];
    const texts = npc.kind==='AUNTIE'?COMMENTS_AUNTIE : npc.kind==='FAMILY'?COMMENTS_FAMILY
      : npc.kind==='CRITIC'?COMMENTS_CRITIC : post.kind==='GROUP'?COMMENTS_GROUP
      : npc.kind==='HATER'||!ev.positive?COMMENTS_NEG : COMMENTS_POS;
    const text = pickNonRepetitive(texts, state.commentHistory.slice(-30), rng);
    state.commentHistory.push(text);
    const likes = Math.floor(npc.followers*(0.003+rng()*0.012));
    out.push({ id:`fbc_${post.id}_${i}`, postId:post.id, authorId:npc.id, authorName:npc.name,
      authorAvatar:npc.avatar, authorFollowers:npc.followers, badge:npc.badge, text, likes,
      pinned: npc.badge!=='NONE' && likes>1000, week:input.week,
      fanWarSide: input.fbFollowers>=500_000 ? (npc.kind==='HATER'?'RIVAL':'PLAYER') : undefined });
  }
  return out.sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.likes-a.likes);
}
/** Join/leave a real persistent group. Members are state, not invented. */
export function toggleFbGroup(state:FbRealisticState, groupId:string) {
  const g = state.groups.find((x)=>x.id===groupId);
  if (!g) return { success:false, message:'Group not found.' };
  g.joined = !g.joined;
  return { success:true, joined:g.joined, message: g.joined
    ? `Joined ${g.name} (${fmtNum(g.members)} members, admin ${g.adminName}). Real event posts will appear here.`
    : `Left ${g.name}.` };
}
/** Player posts into a group — admin approval by strictness + relevance. */
export function postToFbGroup(state:FbRealisticState, groupId:string, followers:number, emotional:boolean, week:number, year:number) {
  const g = state.groups.find((x)=>x.id===groupId);
  if (!g || !g.joined) return { success:false, approved:false, followerDelta:0, message:'Join the group first.' };
  const rng = seededRng(state.seed+week*271+g.members%997);
  const approved = rng()*100 > g.adminStrictness*0.45;
  if (!approved) return { success:true, approved:false, followerDelta:0,
    message:`Admin ${g.adminName} held your post for review in ${g.name}. Strict groups approve slower.` };
  state.manager.postsApproved++;
  const eng = engagementForFb(g.members, 0.7, 1, emotional, rng);
  const boom = shareExplosion(g.members, eng.shares, rng);
  state.feed.unshift({ id:`fbgp_${year}_${week}_${state.feed.length}`, kind:'GROUP', authorId:'player',
    authorName:'You', authorAvatar:FB_IMAGES.family, authorFollowers:followers, badge:state.verified?'BLUE':'NONE',
    groupId:g.id, groupName:g.name, image:emotional?FB_IMAGES.family:FB_IMAGES.watch,
    text: emotional?'Family, thank you for standing with me from day one ❤️':'Update for the group — thank you for the support!',
    week, year, reach:eng.reach+boom.extraReach, reactions:eng.reactions, love:eng.love, haha:eng.haha, wow:eng.wow,
    sad:eng.sad, angry:eng.angry, commentsCount:eng.comments, shares:eng.shares, shareExploded:boom.exploded, eventType:'PLAYER' });
  return { success:true, approved:true, followerDelta:Math.floor(eng.reach*0.0006)+boom.followersGained, shares:eng.shares,
    message:`Approved in ${g.name}: ${fmtNum(eng.shares)} shares${boom.exploded?' — SHARE EXPLOSION through groups!':''}` };
}
/** Player Watch/Reel cross-post — records YOUR watch minutes for ads gate. */
export function postFbWatch(state:FbRealisticState, followers:number, quality:number, emotional:boolean, week:number, year:number) {
  const rng = seededRng(state.seed+week*887+quality);
  const out = watchOutcome(followers, quality, emotional, rng);
  recordWatchMinutes(state, out.watchMinutes, week, year);
  state.feed.unshift({ id:`fbw_${year}_${week}_${state.feed.length}`, kind: emotional?'REEL':'WATCH', authorId:'player',
    authorName:'You', authorAvatar:FB_IMAGES.watch, authorFollowers:followers, badge:state.verified?'BLUE':'NONE',
    image:FB_IMAGES.watch, text: emotional?'A moment with family ❤️ Watch till the end':'New Watch video — behind the scenes',
    week, year, reach:out.views, reactions:Math.floor(out.views*0.05), love:Math.floor(out.views*0.03),
    haha:0, wow:Math.floor(out.views*0.01), sad:0, angry:0, commentsCount:Math.floor(out.views*0.006),
    shares:out.shares, views:out.views, watchMinutes:out.watchMinutes, shareExploded:false, eventType:'PLAYER' });
  const mins60 = watchMinutes60d(state,week,year);
  return { ...out, minutes60d:mins60, eligibility:fbAdsEligibility(followers,mins60),
    followerDelta: Math.floor(out.views*0.002) };
}
/** Premiere/meetup event with real RSVPs from page size. */
export function createFbEvent(state:FbRealisticState, title:string, kind:FbEventListing['kind'], followers:number, week:number, year:number) {
  const rng = seededRng(state.seed+week*449+followers%991);
  const interested = Math.floor(followers*(0.02+rng()*0.05));
  const rsvps = Math.floor(interested*(0.25+rng()*0.3));
  const ev:FbEventListing = { id:`fbe_${year}_${week}_${state.events.length}`, title, week, year, rsvps, interested, kind };
  state.events.unshift(ev);
  state.feed.unshift({ id:`fbep_${ev.id}`, kind:'EVENT', authorId:'player', authorName:'You', authorAvatar:FB_IMAGES.event,
    authorFollowers:followers, badge:state.verified?'BLUE':'NONE', image:FB_IMAGES.event,
    text:`📅 ${title} — ${fmtNum(rsvps)} going, ${fmtNum(interested)} interested. See you there, family!`,
    week, year, reach:interested*3, reactions:rsvps, love:Math.floor(rsvps*0.6), haha:0, wow:Math.floor(rsvps*0.2),
    sad:0, angry:0, commentsCount:Math.floor(rsvps*0.1), shares:Math.floor(rsvps*0.3), shareExploded:false, eventType:'PLAYER' });
  return { event:ev, followerDelta: Math.floor(rsvps*0.01) };
}
/** Live with Stars — loyal older fans donate. Revenue to FB bank. */
export function hostFbLive(state:FbRealisticState, followers:number, week:number, year:number) {
  const rng = seededRng(state.seed+week*733);
  const loyalty = clamp(40 + state.npcs.filter(n=>n.followingPlayer).reduce((a,n)=>a+n.loyalty,0)/10, 10, 95);
  const out = starsOutcome(followers, loyalty, rng);
  state.feed.unshift({ id:`fbl_${year}_${week}`, kind:'WATCH', authorId:'player', authorName:'You', authorAvatar:FB_IMAGES.family,
    authorFollowers:followers, badge:state.verified?'BLUE':'NONE', image:FB_IMAGES.family,
    text:`🔴 LIVE Q&A with family — ${fmtNum(out.viewers)} watching, ${fmtNum(out.stars)} Stars sent ⭐ Thank you!`,
    week, year, reach:out.viewers*2, reactions:Math.floor(out.viewers*0.4), love:Math.floor(out.viewers*0.3),
    haha:Math.floor(out.viewers*0.05), wow:0, sad:0, angry:0, commentsCount:Math.floor(out.viewers*0.2),
    shares:Math.floor(out.viewers*0.05), views:out.viewers, shareExploded:false, eventType:'PLAYER' });
  return { ...out, followerDelta: Math.floor(out.viewers*0.01),
    message:`⭐ ${fmtNum(out.stars)} Stars = $${out.revenue.toLocaleString()} → Facebook Bank (20% tax at payout, bank line).` };
}
/** Debunk or ignore a hoax. Ignoring spreads it; sharing false claims
 *  yourself earns Community Standards strikes (2+ blocks ads). */
export function respondFbHoax(state:FbRealisticState, action:'DEBUNK'|'IGNORE', followers:number, week:number, year:number) {
  if (!state.hoax || state.hoax.status!=='ACTIVE')
    return { success:false, followerDelta:0, message:'No active hoax.' };
  if (action==='DEBUNK') {
    state.hoax.status='DEBUNKED'; state.manager.hoaxesFought++;
    const gained = Math.floor(followers*0.004);
    state.notifications.unshift({id:`fbn_hoax_${week}`,week,year,kind:'HOAX',text:'✅ Hoax debunked with proof. Aunties shared the truth even harder.',read:false});
    const done = state.hoax; state.hoax = null;
    return { success:true, followerDelta:gained, message:`Debunked "${done.headline}" — truth post out-shared the lie. +${fmtNum(gained)} followers.` };
  }
  state.hoax.status='IGNORED';
  const drop = Math.floor(followers*0.01);
  return { success:true, followerDelta:-drop, message:`Ignored. Hoax keeps spreading (${fmtNum(state.hoax.shares)} shares), −${fmtNum(drop)} followers. Manager advises debunking.` };
}
export function recordFbStrike(state:FbRealisticState, reason:string) {
  state.strikes++;
  return { strikes:state.strikes, adsBlocked: state.strikes>=2,
    message:`⚠️ Community Standards strike ${state.strikes}: ${reason}.${state.strikes>=2?' In-stream ads blocked until strikes clear.':''}` };
}
/** FB writer: community storyteller drafts — long emotional share-bait,
 *  group seeding, family voice. NOT X hot takes/clapbacks. Reach is
 *  YOUR page + shares, tier buys share-rate quality only. */
export function ensureFbWriter(state:FbRealisticState, writerId:string, specialty:string, tier:number): FbWriterState {
  if (!state.writer || state.writer.writerId!==writerId) {
    const personality: FbWriterState['personality'] =
      specialty.includes('Lifestyle')||specialty.includes('PR') ? 'AUNTIE_WHISPERER'
      : specialty.includes('Gossip') ? 'GROUP_SEEDER'
      : tier>=3 ? 'STORYTELLER' : 'SAFE_PR';
    state.writer = { writerId, personality, voiceLearned:0, streak:0, postsWritten:0, shareRateAvg:0, history:[] };
  }
  return state.writer;
}
export function fbWriterPost(state:FbRealisticState, followers:number, movieTitle:string|undefined, week:number, year:number) {
  const w = state.writer || ensureFbWriter(state,'fb_writer','Lifestyle',1);
  const rng = seededRng(state.seed+week*577+w.postsWritten);
  const drafts: Record<FbWriterState['personality'],string[]> = {
    STORYTELLER:[`I still remember the first audition. Nobody clapped. Today ${movieTitle||'this journey'} reminds me why we never give up. Share this with someone chasing a dream ❤️`,
      `Behind ${movieTitle||'every success'} is a family that prayed in secret. This post is for them. 🙏`],
    AUNTIE_WHISPERER:[`Good morning family!! ☀️ Who is watching ${movieTitle||'the new film'} this weekend with their mother? Tag her below 👇❤️`,
      `Aunties, I see your comments and I read every single one. Thank you for the prayers 🙏 Share the love today.`],
    GROUP_SEEDER:[`Groups, settle this debate: best scene in ${movieTitle||'the film'}? Wrong answers only 😂👇`,
      `Watch party this weekend — who is hosting in their group? Drop your city below! 🍿`],
    SAFE_PR:[`Thank you for supporting ${movieTitle||'this project'}. More updates soon, family. ❤️`,
      `Grateful for this community. Stay tuned for official announcements.`],
  };
  const text = pickNonRepetitive(drafts[w.personality], w.history.slice(-20), rng);
  w.history.push(text); w.postsWritten++; w.voiceLearned = clamp(w.voiceLearned+4,0,100);
  const emotional = w.personality!=='SAFE_PR';
  const eng = engagementForFb(Math.max(followers,50), 0.8, 1, emotional, rng);
  const boom = shareExplosion(Math.max(followers,50), eng.shares, rng);
  const shareRate = eng.reactions>0 ? eng.shares/eng.reactions : 0;
  w.shareRateAvg = w.postsWritten>1 ? (w.shareRateAvg*(w.postsWritten-1)+shareRate)/w.postsWritten : shareRate;
  w.streak = boom.exploded || shareRate>0.8 ? w.streak+1 : 0;
  state.feed.unshift({ id:`fbwr_${year}_${week}_${w.postsWritten}`, kind:'PLAYER', authorId:'player', authorName:'You',
    authorAvatar:FB_IMAGES.family, authorFollowers:followers, badge:state.verified?'BLUE':'NONE',
    image:FB_IMAGES.family, text, week, year, reach:eng.reach+boom.extraReach, reactions:eng.reactions,
    love:eng.love, haha:eng.haha, wow:eng.wow, sad:eng.sad, angry:eng.angry,
    commentsCount:eng.comments, shares:eng.shares, shareExploded:boom.exploded, eventType:'PLAYER' });
  return { text, personality:w.personality, shares:eng.shares, reach:eng.reach+boom.extraReach,
    followerDelta: Math.floor((eng.reach+boom.extraReach)*0.0008),
    note: boom.exploded ? 'Writer post share-exploded through groups!' : `${w.personality} writer: ${fmtNum(eng.shares)} shares from your page audience.` };
}
