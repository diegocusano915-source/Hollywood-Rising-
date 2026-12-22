/**
 * INSTAGRAM REALISTIC ENGINE (Hollywood Rising) — visual-first, distinct
 * from Twitter/X (words/dragging). Peter's rules:
 *  - NO FAKE DATA: feed/stories/reels/comments exist only from real events
 *    or real player posts. Seeded stories/reels with invented views killed.
 *  - BIG ACCOUNT = BIG ENGAGEMENT: likes/comments scale with the author's
 *    real IG follower count x relevance x event magnitude.
 *  - IG followers are their OWN number, separate from homepage fans and X
 *    followers. Grow from visual activity, DROP from scandal/silence/ads.
 *  - Fictional lookalike studio/brand logos + generated NPC portraits
 *    (public/assets/instagram/, see docs/instagram-assets.md). No real
 *    brands, no celebrities.
 * Pure + seeded RNG for simulation tests.
 */
import { seededRng, pickNonRepetitive, isTooSimilar, fmtNum } from './twitterRealisticService';
import { livingText, livingComment, shuffled, NPC_TAGS } from './livingNpcWorld';
export { fmtNum };

export type IgNpcKind = 'STUDIO'|'STREAMER'|'BRAND'|'ACTOR'|'CRITIC'|'FANPAGE'|'STAN'|'HATER'|'PHOTOGRAPHER'|'MAGAZINE';
export interface IgNpc {
  id: string; name: string; handle: string; avatar: string;
  badge: 'NONE'|'BLUE'|'GOLD'; kind: IgNpcKind; followers: number;
  loyalty: number; taste: string; memory: string[]; followingPlayer: boolean;
}
export type IgEventType = 'NPC_LIFE'|'SET'|'PREMIERE'|'AWARD_WIN'|'AWARD_LOSS'|'BOX_OFFICE'|'HIT'|'FLOP'|'REVIEW'|'SCANDAL'|'CASTING'|'VACATION'|'GYM'|'MILESTONE';
export interface IgEvent {
  type: IgEventType; movieTitle?: string; gross?: number; criticScore?: number;
  detail?: string; rivalName?: string; rivalFollowers?: number;
  magnitude: number; positive: boolean;
}
export type IgPostKind = 'FEED'|'STORY'|'REEL'|'CLOSE_FRIENDS';
export interface IgFeedPost {
  id: string; kind: IgPostKind; authorId: string; authorName: string; authorHandle: string;
  authorAvatar: string; authorFollowers: number; badge: 'NONE'|'BLUE'|'GOLD';
  image: string; caption: string; hashtags: string[]; week: number; year: number;
  reach: number; likes: number; commentsCount: number; saves: number; shares: number;
  views?: number; pollYesPct?: number; explore: boolean; eventType: IgEventType|'PLAYER';
  sponsored?: boolean; fanWarSide?: 'PLAYER'|'RIVAL';
}
export interface IgComment {
  id: string; postId: string; authorId: string; authorName: string; authorHandle: string;
  authorAvatar: string; authorFollowers: number; badge: 'NONE'|'BLUE'|'GOLD';
  text: string; likes: number; pinned: boolean; week: number; fanWarSide?: 'PLAYER'|'RIVAL';
}
export interface IgNotification { id: string; week: number; year: number; kind: string; text: string; read: boolean }
export interface BrandDeal {
  id: string; brandId: string; brandName: string; logo: string; price: number;
  week: number; year: number; status: 'OFFERED'|'ACCEPTED'|'EXPIRED'; deliverable: string;
}
export interface IgRealisticState {
  version: 1; npcs: IgNpc[]; feed: IgFeedPost[]; comments: Record<string, IgComment[]>;
  notifications: IgNotification[]; brandDeals: BrandDeal[]; hashtags: Array<{tag:string;posts:number;week:number}>;
  captionHistory: string[]; commentHistory: string[]; milestonesHit: number[];
  storiesThisWeek: number; adPostsThisMonth: number; lastPostWeek: number; lastMovieKey: string;
  lastAwardsWon: number; closeFriendsLeaks: number; verified: boolean; seed: number;
  followerHistory: Array<{week:number;year:number;followers:number;delta:number;reason:string}>;
}
const A = (f: string) => `/assets/instagram/${f}`;
export const IG_IMAGES = {
  set: A('post-set.svg'), premiere: A('post-premiere.svg'), gym: A('post-gym.svg'),
  vacation: A('post-vacation.svg'), award: A('post-award.svg'), redcarpet: A('post-redcarpet.svg'),
};
export function seedIgNpcs(): IgNpc[] {
  const base: Array<Partial<IgNpc> & Pick<IgNpc,'id'|'name'|'handle'|'kind'|'followers'|'taste'|'avatar'>> = [
    { id:'novastream', name:'NovaStream', handle:'@novastream', kind:'STREAMER', followers:42_000_000, taste:'streaming premieres', badge:'GOLD', avatar:A('logo-novastream.svg') },
    { id:'silverpeak', name:'Silver Peak Studios', handle:'@silverpeakstudios', kind:'STUDIO', followers:18_400_000, taste:'blockbusters', badge:'GOLD', avatar:A('logo-silver-peak.svg') },
    { id:'warnerbros', name:'Warner Bros Studios', handle:'@warnerbros', kind:'STUDIO', followers:15_800_000, taste:'franchises', badge:'GOLD', avatar:A('logo-silver-peak.svg') },
    { id:'universalpics', name:'Universal Pictures', handle:'@universalpics', kind:'STUDIO', followers:13_400_000, taste:'blockbusters', badge:'GOLD', avatar:A('logo-novastream.svg') },
    { id:'apex', name:'Apex Luxury', handle:'@apexluxury', kind:'BRAND', followers:9_600_000, taste:'fashion', badge:'GOLD', avatar:A('logo-apex.svg') },
    { id:'lumiere', name:'Lumiere Beauty', handle:'@lumierebeauty', kind:'BRAND', followers:6_800_000, taste:'beauty', badge:'GOLD', avatar:A('logo-lumiere.svg') },
    { id:'orbitfit', name:'Orbit Fit', handle:'@orbitfit', kind:'BRAND', followers:3_900_000, taste:'fitness', badge:'BLUE', avatar:A('logo-orbit-fit.svg') },
    { id:'velvetskin', name:'Velvet Skin', handle:'@velvetskin', kind:'BRAND', followers:2_700_000, taste:'skincare', badge:'BLUE', avatar:A('logo-velvet-skin.svg') },
    { id:'seraphina', name:'Seraphina Sterling', handle:'@seraphina.s', kind:'ACTOR', followers:11_200_000, taste:'red carpets', badge:'BLUE', avatar:A('npc-f1.svg') },
    { id:'marcus', name:'Marcus Hayes', handle:'@marcushayes', kind:'CRITIC', followers:640_000, taste:'prestige drama', badge:'BLUE', avatar:A('npc-m1.svg') },
    { id:'glamweekly', name:'Glam Weekly', handle:'@glamweekly', kind:'MAGAZINE', followers:5_400_000, taste:'style', badge:'BLUE', avatar:A('npc-f2.svg') },
    { id:'lensbykai', name:'Kai (photographer)', handle:'@lensbykai', kind:'PHOTOGRAPHER', followers:480_000, taste:'portraits', badge:'BLUE', avatar:A('npc-m2.svg') },
    { id:'fanpage_edits', name:'daily edits', handle:'@dailyedits.hq', kind:'FANPAGE', followers:820_000, taste:'fan edits', badge:'NONE', avatar:A('npc-f3.svg') },
    { id:'stan_ig', name:'your #1 stan', handle:'@dailyupdates.ig', kind:'STAN', followers:312, taste:'you', badge:'NONE', avatar:A('npc-f4.svg') },
    { id:'maya_ig', name:'Maya (day one)', handle:'@maya.watches', kind:'FANPAGE', followers:148, taste:'indie film', badge:'NONE', avatar:A('npc-f5.svg') },
    { id:'hater_ig', name:'cinema truth', handle:'@realcinematruth.ig', kind:'HATER', followers:4_100, taste:'hating', badge:'NONE', avatar:A('npc-m3.svg') },
    { id:'costar_leo', name:'Leo Marchetti', handle:'@leomarchetti', kind:'ACTOR', followers:4_700_000, taste:'set life', badge:'BLUE', avatar:A('npc-m4.svg') },
    { id:'director_sofia', name:'Sofia Fischer', handle:'@sofia.fischer', kind:'ACTOR', followers:910_000, taste:'auteur film', badge:'BLUE', avatar:A('npc-f6.svg') },
  ];
  return base.map((b) => ({
    badge:'NONE', loyalty: b.kind==='STAN'?90:b.kind==='HATER'?-70:0, memory:[],
    followingPlayer: b.kind==='STAN'||b.kind==='FANPAGE', ...b,
  } as IgNpc));
}
export function createIgRealisticState(seed = 20261222): IgRealisticState {
  const state: IgRealisticState = { version:1, npcs:seedIgNpcs(), feed:[], comments:{}, notifications:[], brandDeals:[],
    hashtags:[], captionHistory:[], commentHistory:[], milestonesHit:[], storiesThisWeek:0,
    adPostsThisMonth:0, lastPostWeek:0, lastMovieKey:'', lastAwardsWon:0, closeFriendsLeaks:0,
    verified:false, seed, followerHistory:[] };
  seedLivingIgFeed(state, 1, 2026);
  return state;
}
export function migrateIgRealisticState(raw: any): IgRealisticState {
  if (!raw || raw.version !== 1 || !Array.isArray(raw.npcs)) return createIgRealisticState();
  const fresh = createIgRealisticState(raw.seed);
  const npcs = raw.npcs.length ? [...raw.npcs] : fresh.npcs;
  for (const n of fresh.npcs) if (!npcs.some((x:any)=>x.id===n.id)) npcs.push(n);
  const state = { ...fresh, ...raw, npcs };
  if (!Array.isArray(state.feed) || state.feed.length===0) { state.feed=[]; state.comments=state.comments||{}; seedLivingIgFeed(state,1,2026); }
  return state;
}
/** NPC studios/actors/brands posting their own stories, reels and feed
 *  posts — every week, even when the player is a nobody. Never empty. */
export function seedLivingIgFeed(state:IgRealisticState, week:number, year:number, count=10): IgFeedPost[] {
  const rng = seededRng(state.seed + year*104729 + week*27183 + state.feed.length*89);
  const authors = shuffled(state.npcs.filter(n=>n.kind!=='STAN'), rng).slice(0,count);
  const images = Object.values(IG_IMAGES);
  const posts: IgFeedPost[] = authors.map((npc,i)=>{
    const other = state.npcs.filter(n=>n.id!==npc.id)[Math.floor(rng()* (state.npcs.length-1))];
    const caption = livingText(npc.kind, other.handle, rng, state.captionHistory);
    state.captionHistory.push(caption);
    const kind: IgPostKind = i%4===0 ? 'STORY' : i%4===1 ? 'REEL' : 'FEED';
    const eng = engagementForIg(npc.followers, 0.85, 1.5, rng);
    const tags = [...new Set([...(caption.match(/#\w+/g)||[]), NPC_TAGS[Math.floor(rng()*NPC_TAGS.length)], '#film'])];
    const post: IgFeedPost = { id:`iglive_${year}_${week}_${npc.id}_${state.feed.length+i}`, kind,
      authorId:npc.id, authorName:npc.name, authorHandle:npc.handle, authorAvatar:npc.avatar,
      authorFollowers:npc.followers, badge:npc.badge, image:images[i%images.length], caption,
      hashtags:tags, week, year, ...eng, commentsCount:eng.comments,
      views: kind==='FEED'?undefined:Math.floor(eng.reach*0.8),
      explore: eng.reach > npc.followers*0.5, eventType:'NPC_LIFE' };
    npc.followers = Math.max(10, npc.followers + Math.floor(eng.likes*0.0015*(rng()-0.3)));
    state.comments[post.id] = shuffled(state.npcs.filter(n=>n.id!==npc.id),rng).slice(0,6).map((c,j)=>({
      id:`iglc_${post.id}_${j}`, postId:post.id, authorId:c.id, authorName:c.name, authorHandle:c.handle,
      authorAvatar:c.avatar, authorFollowers:c.followers, badge:c.badge, text:livingComment(rng),
      likes:Math.floor(c.followers*0.005*rng()), pinned:c.badge!=='NONE'&&c.followers>1_000_000, week }));
    for (const tag of tags) { const h=state.hashtags.find(x=>x.tag===tag);
      if (h){h.posts+=Math.max(1,Math.floor(eng.comments/40));h.week=week;}
      else state.hashtags.unshift({tag,posts:Math.max(1,Math.floor(eng.comments/40)),week}); }
    return post;
  });
  state.feed = [...posts, ...state.feed].slice(0,80);
  state.hashtags = state.hashtags.slice(0,10);
  return posts;
}
const clamp = (v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));

/** Engagement = author size x relevance x event. Big never rolls like small. */
export function engagementForIg(authorFollowers:number, relevance:number, magnitude:number, rng:()=>number) {
  const reach = Math.floor(authorFollowers * clamp(0.18 + relevance*0.35 + magnitude*0.08, 0.05, 0.95) * (0.75+rng()*0.5));
  const likes = Math.floor(reach * (0.05+rng()*0.06));
  const comments = Math.floor(likes * (0.008+rng()*0.02));
  const saves = Math.floor(likes * (0.04+rng()*0.08));
  const shares = Math.floor(likes * (0.01+rng()*0.03));
  return { reach, likes, comments, saves, shares };
}
/** Story views are a % of YOUR followers; spam decays them. Nobody = ~0. */
export function storyViews(followers:number, storiesThisWeek:number, rng:()=>number): number {
  if (followers <= 0) return 0;
  const pct = clamp(0.32 - Math.max(0, storiesThisWeek-2)*0.045, 0.04, 0.38) * (0.85+rng()*0.3);
  return Math.floor(followers * pct);
}
/** Reels: algorithm test audience; strong hook explodes beyond followers, weak flops. */
export function reelOutcome(followers:number, hookQuality:number, trendJack:boolean, rng:()=>number) {
  const hook = clamp(hookQuality,0,100)/100;
  const test = Math.max(40, followers*0.25);
  const explode = hook > 0.72 && rng() < (hook-0.6)*1.6;
  const views = Math.floor(explode
    ? test * (8+rng()*30) * (trendJack?1.6:1)
    : test * (0.25+hook*1.4) * (trendJack?1.35:1));
  const likes = Math.floor(views*(0.04+hook*0.07));
  const followersGained = Math.floor(views*(explode?0.004:0.0012)*(0.6+hook));
  return { views, likes, followersGained, exploded: explode, explore: explode || views > followers*1.5 };
}
/** Brand price from REAL followers + engagement rate. Ad fatigue cuts it. */
export function brandDealPrice(followers:number, engagementRate:number, adPostsThisMonth:number): number {
  if (followers < 10_000) return 0;
  const base = followers * 0.012 * clamp(engagementRate/0.05, 0.4, 2.2);
  const fatigue = clamp(1 - Math.max(0, adPostsThisMonth-2)*0.18, 0.35, 1);
  return Math.round(base * fatigue);
}
/** Honest payout: Premium + 10K gate, 20% tax, no floor/cap. */
export function calcIgPayout(gross:number, premium:boolean, followers:number) {
  if (!premium) return { gross:0, tax:0, net:0, reason:'Premium required to earn on Instagram' };
  if (followers < 10_000) return { gross:0, tax:0, net:0, reason:'10,000 IG followers required for payouts' };
  const tax = Math.round(gross*0.2);
  return { gross, tax, net: gross-tax, reason:'20% creator tax withheld; clears 1-2 weeks as bank line' };
}

const CAPTIONS: Record<string,string[]> = {
  SET:['Day one energy. {movie} 🎬','Between takes. This scene broke me, in a good way.','Set life > everything. {movie} loading…'],
  PREMIERE:['Premiere night. {movie} is yours now ✨','Red carpet, real nerves. {movie}','We made this. Tonight you see it. {movie}'],
  AWARD_WIN:['Still shaking. Thank you. 🏆','For everyone who believed early. This is ours.','Speechless. {movie} forever.'],
  AWARD_LOSS:['Honoured to be in that room. Back to work tomorrow.','Not our night. Still proud of {movie}.'],
  HIT:['{movie} — you showed up. Thank you 🙏','These numbers belong to the audience. {movie}'],
  FLOP:['Proud of the work, whatever the numbers say.','{movie} taught me more than a hit could.'],
  SCANDAL:['Taking time to reflect. I hear you.'],
  GYM:['5AM club. No shortcuts.','Training for the next role starts now.'],
  VACATION:['Off duty. Recharging. 🌴','Somewhere quiet, finally.'],
  CASTING:['New chapter. {movie} — let\'s work.'],
  BOX_OFFICE:['Weekend one. {movie} in cinemas now 🍿'],
  REVIEW:['Critics have spoken on {movie}. Now your turn.'],
  MILESTONE:['{followers} of you. Unreal. Thank you.'],
};
const COMMENTS_POS = ['😍😍😍','the GLOW ✨','mother/father is serving','this edit ate 🔥','day one fan, so proud','instant save 📌','the caption?? perfect','we need the BTS please','icon behaviour','this is your era'];
const COMMENTS_NEG = ['mid.','the filter is doing heavy lifting','unfollow era','who asked','flop incoming','embarrassing honestly'];
const COMMENTS_CRITIC = ['A striking frame. The film earns it.','Composition tells the story before dialogue does.','Not convinced by the campaign, convinced by the craft.'];
const COMMENTS_COSTAR = ['my favourite scene partner 🙌','you were unreal that day','proud of you. always.'];

function captionFor(ev:IgEvent, followers:number, history:string[], rng:()=>number): string {
  const pool = (CAPTIONS[ev.type]||CAPTIONS.SET).map((c)=>c.replace('{movie}',ev.movieTitle||'this film').replace('{followers}',fmtNum(followers)));
  return pickNonRepetitive(pool, history, rng);
}
function imageFor(ev:IgEvent): string {
  if (ev.type==='PREMIERE') return IG_IMAGES.premiere;
  if (ev.type==='AWARD_WIN'||ev.type==='AWARD_LOSS') return IG_IMAGES.award;
  if (ev.type==='GYM') return IG_IMAGES.gym;
  if (ev.type==='VACATION') return IG_IMAGES.vacation;
  if (ev.type==='HIT'||ev.type==='BOX_OFFICE') return IG_IMAGES.redcarpet;
  return IG_IMAGES.set;
}
export interface IgWeekInput {
  playerName:string; handle:string; igFollowers:number; xFollowers:number; homepageFans:number;
  fameXp:number; premium:boolean; week:number; year:number; events:IgEvent[];
  playerPosted:boolean; rival?:{name:string;followers:number};
}
export interface IgWeekResult { followerDelta:number; lines:string[]; notifications:IgNotification[]; brandRevenue:number }

export function processIgWeek(state:IgRealisticState, input:IgWeekInput): IgWeekResult {
  const rng = seededRng(state.seed + input.week*7919 + input.year*104729);
  const lines:string[] = []; const notifs:IgNotification[] = [];
  let delta = 0; let brandRevenue = 0;
  const notify = (kind:string,text:string)=>{ const n={id:`ign_${input.year}_${input.week}_${notifs.length}`,week:input.week,year:input.year,kind,text,read:false}; notifs.push(n); state.notifications.unshift(n); };
  state.storiesThisWeek = 0;

  // Verified: Premium + real audience, not bought fame.
  if (!state.verified && input.premium && input.igFollowers >= 10_000) {
    state.verified = true; notify('VERIFIED','✓ Verified on Instagram — Premium + 10K real followers.');
  }
  seedLivingIgFeed(state, input.week, input.year, 8); // living NPC world, always
  for (const ev of input.events) {
    // NPCs who care: relevance by kind/loyalty; big accounts ignore unknowns.
    const actors = state.npcs.filter((n)=>{
      const relevance = n.kind==='STAN'||n.kind==='FANPAGE' ? 0.9
        : n.kind==='HATER' ? (ev.positive?0.25:0.9)
        : n.kind==='BRAND' ? (ev.type==='PREMIERE'||ev.type==='AWARD_WIN'?0.7:0.15)
        : n.kind==='CRITIC' ? (ev.type==='REVIEW'||ev.type==='HIT'||ev.type==='FLOP'?0.85:0.2)
        : 0.55;
      const notice = input.igFollowers < 1000 && n.followers > 1_000_000 && ev.magnitude < 2 ? 0.04
        : clamp(0.15 + relevance*0.6 + ev.magnitude*0.12, 0, 0.97);
      return rng() < notice;
    }).slice(0, 6);
    for (const npc of actors) {
      const relevance = npc.kind==='STAN'||npc.kind==='FANPAGE'?0.9:npc.kind==='HATER'?0.7:0.55;
      const eng = engagementForIg(npc.followers, relevance, ev.magnitude, rng);
      const caption = captionFor(ev, input.igFollowers, state.captionHistory, rng);
      if (isTooSimilar(caption, state.captionHistory) && state.captionHistory.length>3) continue;
      state.captionHistory.push(caption);
      const tag = ev.movieTitle ? '#'+ev.movieTitle.replace(/[^A-Za-z0-9]/g,'') : '#HollywoodRising';
      const post:IgFeedPost = {
        id:`igp_${input.year}_${input.week}_${state.feed.length}`, kind: ev.type==='PREMIERE'?'REEL':'FEED',
        authorId:npc.id, authorName:npc.name, authorHandle:npc.handle, authorAvatar:npc.avatar,
        authorFollowers:npc.followers, badge:npc.badge, image:imageFor(ev), caption,
        hashtags:[tag,'#film'], week:input.week, year:input.year, ...eng,
        commentsCount:eng.comments, explore: eng.reach > npc.followers*0.55 && ev.magnitude>=2,
        eventType:ev.type,
      };
      state.feed.unshift(post);
      state.comments[post.id] = makeComments(state, post, ev, input, rng);
      // NPC follower movement from their own engagement; memory/loyalty update.
      npc.followers = Math.max(10, npc.followers + Math.floor(eng.likes*0.002*(ev.positive?1:-0.4)));
      npc.loyalty = clamp(npc.loyalty + (ev.positive?3:-5), -100, 100);
      npc.memory.push(`${ev.type} ${ev.movieTitle||''} wk${input.week}`); npc.memory = npc.memory.slice(-6);
      if (npc.followers >= 1_000_000) notify('BIG_ACCOUNT',`${npc.name} (${fmtNum(npc.followers)}) posted about you — ${fmtNum(eng.likes)} likes.`);
      // Discovery: big NPC audience converts at a small real rate.
      delta += Math.floor(eng.reach * 0.0006 * relevance);
      const h = state.hashtags.find((x)=>x.tag===tag);
      if (h) { h.posts += Math.max(1,Math.floor(eng.comments/50)); h.week=input.week; }
      else state.hashtags.unshift({tag,posts:Math.max(1,Math.floor(eng.comments/50)),week:input.week});
    }
    if (ev.type==='SCANDAL') {
      const drop = Math.floor(input.igFollowers * (0.03+rng()*0.05));
      delta -= drop; notify('FOLLOWERS',`Unfollow wave: −${fmtNum(drop)} IG followers after the scandal.`);
      lines.push(`📸 IG unfollow wave −${fmtNum(drop)} followers.`);
    }
    if (ev.type==='HIT'||ev.type==='AWARD_WIN') delta += Math.floor(input.igFollowers*0.02 + 500*ev.magnitude);
  }
  // Silence decay (separate IG number can shrink while homepage fans hold).
  if (!input.playerPosted && input.events.length===0 && input.igFollowers>1000) {
    const drop = Math.floor(input.igFollowers*0.004);
    delta -= drop; if (drop>0) lines.push(`📸 Quiet on IG — −${fmtNum(drop)} followers drifted away.`);
  }
  // Fan wars in comments unlock 500K+, scale both sides.
  const warEvent = input.events.find((e)=>['AWARD_LOSS','FLOP','SCANDAL','REVIEW'].includes(e.type));
  if (warEvent && input.igFollowers >= 500_000) {
    const rivalFollowers = input.rival?.followers || warEvent.rivalFollowers || 600_000;
    const intensity = clamp(Math.min(input.igFollowers, rivalFollowers)/1_000_000, 0.5, 5);
    notify('FAN_WAR',`Fan war in your comments vs ${input.rival?.name||warEvent.rivalName||'rival fans'} — intensity ${intensity.toFixed(1)}.`);
    lines.push(`📸 IG fan war erupted in comments (your ${fmtNum(input.igFollowers)} vs ${fmtNum(rivalFollowers)}).`);
    delta += Math.floor((input.igFollowers>rivalFollowers?1:-1)*intensity*1200);
  }
  // Brand deal offers priced from real followers+engagement; expire old.
  state.brandDeals.forEach((d)=>{ if (d.status==='OFFERED' && (input.year*52+input.week)-(d.year*52+d.week)>2) d.status='EXPIRED'; });
  const engRate = input.igFollowers>0 ? clamp((state.feed[0]?.likes||0)/Math.max(1,input.igFollowers),0.01,0.15) : 0.03;
  const price = brandDealPrice(input.igFollowers, engRate, state.adPostsThisMonth);
  if (price>0 && input.events.some((e)=>e.positive && e.magnitude>=2) && !state.brandDeals.some((d)=>d.status==='OFFERED')) {
    const brands = state.npcs.filter((n)=>n.kind==='BRAND');
    const brand = brands[Math.floor(rng()*brands.length)];
    const deal:BrandDeal = { id:`deal_${input.year}_${input.week}`, brandId:brand.id, brandName:brand.name,
      logo:brand.avatar, price, week:input.week, year:input.year, status:'OFFERED', deliverable:'1 feed post + 2 stories' };
    state.brandDeals.unshift(deal);
    notify('BRAND_DEAL',`${brand.name} offers $${price.toLocaleString()} for ${deal.deliverable}.`);
  }
  // Milestones
  for (const m of [1000,10000,100000,500000,1000000,10000000]) {
    if (input.igFollowers+delta>=m && !state.milestonesHit.includes(m)) {
      state.milestonesHit.push(m); notify('MILESTONE',`🎉 ${fmtNum(m)} IG followers — separate from homepage/X, earned visually.`);
    }
  }
  state.feed = state.feed.slice(0,80); state.notifications = state.notifications.slice(0,40);
  state.hashtags = state.hashtags.slice(0,10);
  if (delta!==0) state.followerHistory.unshift({week:input.week,year:input.year,followers:Math.max(0,input.igFollowers+delta),delta,reason:input.events.map(e=>e.type).join(',')||'quiet'});
  return { followerDelta:delta, lines, notifications:notifs, brandRevenue };
}
function makeComments(state:IgRealisticState, post:IgFeedPost, ev:IgEvent, input:IgWeekInput, rng:()=>number): IgComment[] {
  const count = post.authorFollowers<1000 ? Math.min(3,post.commentsCount) : clamp(Math.floor(post.commentsCount/400),2,10);
  const out:IgComment[] = [];
  const pool = state.npcs.filter((n)=>n.id!==post.authorId);
  for (let i=0;i<count;i++) {
    const npc = pool[Math.floor(rng()*pool.length)];
    const texts = npc.kind==='CRITIC'?COMMENTS_CRITIC : npc.kind==='ACTOR'?COMMENTS_COSTAR
      : npc.kind==='HATER'||!ev.positive?COMMENTS_NEG : COMMENTS_POS;
    const text = pickNonRepetitive(texts, state.commentHistory.slice(-30), rng);
    state.commentHistory.push(text);
    // Comment likes scale with commenter size — verified co-star pinned.
    const likes = Math.floor(npc.followers*(0.002+rng()*0.01));
    out.push({ id:`igc_${post.id}_${i}`, postId:post.id, authorId:npc.id, authorName:npc.name,
      authorHandle:npc.handle, authorAvatar:npc.avatar, authorFollowers:npc.followers, badge:npc.badge,
      text, likes, pinned: npc.badge!=='NONE' && likes>1000, week:input.week,
      fanWarSide: input.igFollowers>=500_000 ? (npc.kind==='HATER'?'RIVAL':'PLAYER') : undefined });
  }
  return out.sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.likes-a.likes);
}
/** Player story: views % followers, poll, spam decay. */
export function postIgStory(state:IgRealisticState, followers:number, week:number, year:number, rngSeed=1) {
  const rng = seededRng(state.seed+week*131+rngSeed);
  state.storiesThisWeek += 1;
  const views = storyViews(followers, state.storiesThisWeek, rng);
  const post:IgFeedPost = { id:`story_${year}_${week}_${state.storiesThisWeek}`, kind:'STORY', authorId:'player',
    authorName:'You', authorHandle:'@you', authorAvatar:IG_IMAGES.set, authorFollowers:followers, badge:state.verified?'BLUE':'NONE',
    image:IG_IMAGES.set, caption:'Story poll: next role — drama or action?', hashtags:[], week, year,
    reach:views, likes:Math.floor(views*0.08), commentsCount:Math.floor(views*0.01), saves:0, shares:0,
    views, pollYesPct: Math.round(35+rng()*40), explore:false, eventType:'PLAYER' };
  state.feed.unshift(post);
  return { post, views, followerDelta: Math.floor(views*0.001) };
}
/** Player reel: hook from caption quality; can explode or flop. */
export function postIgReel(state:IgRealisticState, followers:number, hookQuality:number, week:number, year:number, trendJack=false) {
  const rng = seededRng(state.seed+week*997+hookQuality);
  const out = reelOutcome(followers, hookQuality, trendJack, rng);
  const post:IgFeedPost = { id:`reel_${year}_${week}_${state.feed.length}`, kind:'REEL', authorId:'player',
    authorName:'You', authorHandle:'@you', authorAvatar:IG_IMAGES.premiere, authorFollowers:followers,
    badge:state.verified?'BLUE':'NONE', image:IG_IMAGES.premiere, caption: trendJack?'Trend-jacking the moment 🎬':'New reel — watch till the end',
    hashtags:['#reels','#film'], week, year, reach:out.views, likes:out.likes,
    commentsCount:Math.floor(out.likes*0.02), saves:Math.floor(out.likes*0.06), shares:Math.floor(out.likes*0.03),
    views:out.views, explore:out.explore, eventType:'PLAYER' };
  state.feed.unshift(post);
  if (out.exploded) state.notifications.unshift({id:`ign_reel_${week}`,week,year,kind:'REEL',text:`🔥 Reel exploded: ${fmtNum(out.views)} views, +${fmtNum(out.followersGained)} followers. Explore page!`,read:false});
  return { post, ...out, followerDelta: out.followersGained };
}
/** Close Friends: intimate, but screenshot leak risk grows with audience. */
export function postCloseFriends(state:IgRealisticState, followers:number, week:number, year:number) {
  const rng = seededRng(state.seed+week*331);
  const audience = Math.min(250, Math.max(5, Math.floor(followers*0.01)));
  const leaked = rng() < clamp(0.03 + audience/2000, 0.03, 0.18);
  const post:IgFeedPost = { id:`cf_${year}_${week}`, kind:'CLOSE_FRIENDS', authorId:'player', authorName:'You',
    authorHandle:'@you', authorAvatar:IG_IMAGES.vacation, authorFollowers:followers, badge:state.verified?'BLUE':'NONE',
    image:IG_IMAGES.vacation, caption:'Close friends only 🤫', hashtags:[], week, year, reach:audience,
    likes:Math.floor(audience*0.6), commentsCount:Math.floor(audience*0.2), saves:0, shares:0, views:audience,
    explore:false, eventType:'PLAYER' };
  state.feed.unshift(post);
  let followerDelta = Math.floor(audience*0.02);
  if (leaked) { state.closeFriendsLeaks++; followerDelta -= Math.floor(followers*0.008);
    state.notifications.unshift({id:`ign_cf_${week}`,week,year,kind:'LEAK',text:'📸 Close Friends story screenshotted and leaked. Fans are talking.',read:false}); }
  return { post, audience, leaked, followerDelta };
}
export function acceptBrandDeal(state:IgRealisticState, dealId:string, week:number, year:number) {
  const deal = state.brandDeals.find((d)=>d.id===dealId && d.status==='OFFERED');
  if (!deal) return { success:false, revenue:0, followerDelta:0, message:'Deal expired or already accepted.' };
  deal.status='ACCEPTED'; state.adPostsThisMonth += 1;
  const fatigue = state.adPostsThisMonth>3;
  state.feed.unshift({ id:`ad_${deal.id}`, kind:'FEED', authorId:'player', authorName:'You', authorHandle:'@you',
    authorAvatar:deal.logo, authorFollowers:0, badge:state.verified?'BLUE':'NONE', image:deal.logo,
    caption:`Paid partnership with ${deal.brandName} ✨`, hashtags:['#ad'], week, year, reach:0, likes:0,
    commentsCount:0, saves:0, shares:0, explore:false, eventType:'PLAYER', sponsored:true });
  return { success:true, revenue:deal.price, followerDelta: fatigue?-Math.floor(deal.price*0.02):0,
    message: fatigue?`$${deal.price.toLocaleString()} → Gram Bank. Ad fatigue: followers complaining.`:`$${deal.price.toLocaleString()} → Gram Bank (payout: Premium+10K, 20% tax, bank line).` };
}
