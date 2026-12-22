/**
 * REDDIT REALISTIC ENGINE (Hollywood Rising) — anonymous communities,
 * upvotes, brutal honesty. Distinct fans: not stans (X), not aunties
 * (FB), not fan pages (IG), not loyal viewers (YT). Redditors reward
 * authenticity, downvote self-promo, keep receipts forever.
 * Peter's rules:
 *  - NO FAKE DATA: posts only from real events/actions. Quiet = quiet.
 *    Fake 100M-member subs + random joined-sub posts killed.
 *  - BIG SUB / HIGH-KARMA AUTHOR = BIG SCORE: engagement scales with
 *    subreddit members x author karma standing x relevance x event.
 *  - NO DIRECT PAYOUT: Reddit does not pay creators. Value = reputation,
 *    buzz, casting perception. Awards are status only. $0 always, stated.
 *  - Reddit followers/karma are their OWN numbers, separate from
 *    homepage/X/IG/YT/FB. No double counting.
 *  - Writer = AMA coach / meme-literate community voice; manager =
 *    community/mod liaison. Neither is an X/FB copy.
 * Pure + seeded RNG for tests. Offline.
 */
import { seededRng, pickNonRepetitive, isTooSimilar, fmtNum } from './twitterRealisticService';
import { livingText, shuffled, NPC_FILMS, pick } from './livingNpcWorld';
export { fmtNum };
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));

export type RdSubKind='MOVIES'|'BOXOFFICE'|'GOSSIP'|'TELEVISION'|'MEMES'|'FAN'|'AWARDS'|'INDIE';
export interface RdSub {
  id:string; name:string; members:number; kind:RdSubKind; culture:string;
  rules:string[]; modStrictness:number; // 0-100
  joined:boolean; locked:boolean; unlockFameXp:number; icon:string; color:string;
  onlineNow:number; // derived from members at seed, grows with members
}
export type RdNpcKind='STUDIO'|'MOD'|'BOXOFFICE_NERD'|'CRITIC'|'GOSSIP'|'MEME_LORD'|'FAN'|'HATER'|'INSIDER'|'LURKER';
export interface RdNpc {
  id:string; username:string; kind:RdNpcKind; karma:number; accountAgeYears:number;
  loyalty:number; taste:string; memory:string[]; followingPlayer:boolean; avatar:string;
}
export type RdEventType='NPC_LIFE'|'PREMIERE'|'AWARD_WIN'|'AWARD_LOSS'|'BOX_OFFICE'|'HIT'|'FLOP'|'REVIEW'|'SCANDAL'|'CASTING'|'LEAK'|'MILESTONE'|'SET';
export interface RdEvent {
  type:RdEventType; movieTitle?:string; gross?:number; criticScore?:number;
  detail?:string; magnitude:number; positive:boolean;
}
export type RdPostKind='DISCUSSION'|'BOXOFFICE'|'GOSSIP'|'BLIND_ITEM'|'LEAK'|'MEME'|'AMA'|'PLAYER'|'RECEIPTS'|'NEWS';
export interface RdPost {
  id:string; kind:RdPostKind; subId:string; subName:string; authorId:string; authorName:string;
  authorKarma:number; title:string; text:string; flair:string; week:number; year:number;
  upvotes:number; downvotes:number; score:number; ratio:number; // % upvoted
  commentsCount:number; awards:number; frontPage:boolean; removed:boolean; removeReason?:string;
  eventType:RdEventType|'PLAYER'|'AMA'; gross?:number; isPlayer:boolean;
}
export interface RdComment {
  id:string; postId:string; parentId:string|null; depth:number;
  authorId:string; authorName:string; authorKarma:number; text:string;
  upvotes:number; downvotes:number; score:number; awards:number; week:number; isPlayer?:boolean;
}
export interface RdNotification { id:string; week:number; year:number; kind:string; text:string; read:boolean }
export interface RdAma {
  id:string; postId:string; movieTitle:string; week:number; year:number;
  questions:Array<{id:string;author:string;authorKarma:number;text:string;upvotes:number;tough:boolean;answered?:string}>;
  status:'OPEN'|'DONE'; dodged:number; answeredCount:number;
}
export interface RdLeak { id:string; postId:string; detail:string; week:number; year:number; status:'ACTIVE'|'CONFIRMED'|'DENIED'|'SILENT'|'REMOVED'; spread:number }
export interface RdBlindItem { id:string; postId:string; text:string; week:number; year:number; status:'ACTIVE'|'IGNORED'|'RESPONDED'; guesses:number }
export interface RdWriterState {
  writerId:string; personality:'AMA_COACH'|'MEME_LITERATE'|'RECEIPTS_KEEPER'|'AUTHENTIC_VOICE';
  voiceLearned:number; postsWritten:number; karmaEarned:number; history:string[];
}
export interface RdManagerState {
  managerName:string; level:number; modRelations:number; threadsCalmed:number;
  leaksHandled:number; blindItemsHandled:number;
}
export interface RdRealisticState {
  version:1; subs:RdSub[]; npcs:RdNpc[]; feed:RdPost[];
  comments:Record<string,RdComment[]>; notifications:RdNotification[];
  ama:RdAma|null; leak:RdLeak|null; blindItem:RdBlindItem|null;
  karma:number; reputation:number; // -100..100 community standing
  awardsReceived:number; frontPageCount:number;
  writer:RdWriterState|null; manager:RdManagerState;
  textHistory:string[]; commentHistory:string[]; milestonesHit:number[];
  receipts:Array<{postId:string;title:string;week:number;year:number;negative:boolean}>;
  lastMovieKey:string; lastAwardsWon:number; seed:number;
  followerHistory:Array<{week:number;year:number;followers:number;delta:number;reason:string}>;
  audienceNote:string;
}
const A=(f:string)=>`/assets/reddit/${f}`;
export const RD_FAN_SUB_FAME_XP=2500;
export const RD_AMA_FAME_XP=1500;
export const RD_FRONT_PAGE_SCORE=8000;

export function seedRdSubs():RdSub[]{
  const base:Array<Omit<RdSub,'onlineNow'>>=[
    {id:'r_movies',name:'r/movies',members:32_400_000,kind:'MOVIES',culture:'Huge, opinionated, hates self-promo. Authenticity or death.',rules:['No self-promotion','No spoilers in titles','Be civil'],modStrictness:80,joined:true,locked:false,unlockFameXp:0,icon:A('sub-movies.svg'),color:'#ff4500'},
    {id:'r_boxoffice',name:'r/boxoffice',members:1_180_000,kind:'BOXOFFICE',culture:'Numbers nerds. Opening weekends dissected to the dollar.',rules:['Cite sources','No fan wars','Weekend threads pinned'],modStrictness:70,joined:true,locked:false,unlockFameXp:0,icon:A('sub-boxoffice.svg'),color:'#ffb000'},
    {id:'r_gossip',name:'r/CelebrityGossip',members:4_600_000,kind:'GOSSIP',culture:'Blind items, relationship speculation, receipts.',rules:['No doxxing','Blind items labelled','No stan brigading'],modStrictness:60,joined:false,locked:false,unlockFameXp:0,icon:A('sub-gossip.svg'),color:'#ff66ac'},
    {id:'r_television',name:'r/television',members:21_800_000,kind:'TELEVISION',culture:'Prestige TV discourse, episode threads, snark.',rules:['Episode spoilers tagged','No self-promo'],modStrictness:75,joined:false,locked:false,unlockFameXp:0,icon:A('sub-tv.svg'),color:'#24a0ed'},
    {id:'r_memes',name:'r/memes',members:28_900_000,kind:'MEMES',culture:'A scene becomes a meme or it dies. No mercy.',rules:['No reposts','Original captions'],modStrictness:55,joined:false,locked:false,unlockFameXp:0,icon:A('sub-memes.svg'),color:'#46d160'},
    {id:'r_awards',name:'r/AwardsWatch',members:412_000,kind:'AWARDS',culture:'Oscar race spreadsheets and snub outrage.',rules:['Predictions in megathread'],modStrictness:65,joined:false,locked:false,unlockFameXp:0,icon:A('sub-awards.svg'),color:'#ffd700'},
    {id:'r_indie',name:'r/TrueFilm',members:1_540_000,kind:'INDIE',culture:'Cinephiles. Long essays. Blockbusters tolerated.',rules:['Substantive posts only','No memes'],modStrictness:90,joined:false,locked:false,unlockFameXp:0,icon:A('sub-indie.svg'),color:'#9b7ede'},
    {id:'r_fan',name:'r/YourFanSub',members:0,kind:'FAN',culture:'Your own fan subreddit — unlocks when fame earns it. Mods are fans, rules are yours.',rules:['Be kind','No leaks without spoiler tag'],modStrictness:35,joined:false,locked:true,unlockFameXp:RD_FAN_SUB_FAME_XP,icon:A('sub-fan.svg'),color:'#ff8717'},
  ];
  return base.map(s=>({...s,onlineNow:Math.floor(s.members*0.004)}));
}
export function seedRdNpcs():RdNpc[]{
  const base:Array<Partial<RdNpc>&Pick<RdNpc,'id'|'username'|'kind'|'karma'|'taste'>>=[
    {id:'studio_silverpeak_rd',username:'u/SilverPeakStudios',kind:'STUDIO',karma:412_000,taste:'official trailers, AMAs',accountAgeYears:9},
    {id:'studio_warner_rd',username:'u/WarnerBrosStudios',kind:'STUDIO',karma:386_000,taste:'official announcements',accountAgeYears:10},
    {id:'studio_universal_rd',username:'u/UniversalPictures',kind:'STUDIO',karma:358_000,taste:'official trailers',accountAgeYears:10},
    {id:'stream_novastream_rd',username:'u/NovaStream',kind:'STUDIO',karma:294_000,taste:'streaming premieres',accountAgeYears:7},
    {id:'mod_movies',username:'u/movie_mod_mara',kind:'MOD',karma:284_000,taste:'rules, order',accountAgeYears:11},
    {id:'bo_nerd',username:'u/opening_weekend_guy',kind:'BOXOFFICE_NERD',karma:156_000,taste:'multipliers, legs, per-theatre averages',accountAgeYears:8},
    {id:'bo_nerd2',username:'u/gross_not_net',kind:'BOXOFFICE_NERD',karma:89_000,taste:'budgets, break-even math',accountAgeYears:6},
    {id:'critic_rd',username:'u/longform_critic',kind:'CRITIC',karma:210_000,taste:'prestige, essays',accountAgeYears:10},
    {id:'gossip_rd',username:'u/blind_item_betty',kind:'GOSSIP',karma:342_000,taste:'blind items, timelines',accountAgeYears:9},
    {id:'meme_rd',username:'u/caption_this_scene',kind:'MEME_LORD',karma:518_000,taste:'reaction images',accountAgeYears:7},
    {id:'fan_rd',username:'u/day_one_lurker',kind:'FAN',karma:4_200,taste:'you, since the first role',accountAgeYears:4},
    {id:'fan_rd2',username:'u/filmography_ranker',kind:'FAN',karma:18_600,taste:'ranking your films',accountAgeYears:5},
    {id:'hater_rd',username:'u/overrated_always',kind:'HATER',karma:67_000,taste:'hating, receipts',accountAgeYears:12},
    {id:'insider_rd',username:'u/set_pa_throwaway',kind:'INSIDER',karma:23_000,taste:'set leaks, throwaway accounts',accountAgeYears:2},
    {id:'lurker_rd',username:'u/quiet_cinephile',kind:'LURKER',karma:1_180,taste:'reading, rarely posting',accountAgeYears:13},
    {id:'tv_rd',username:'u/prestige_tv_nerd',kind:'CRITIC',karma:134_000,taste:'limited series discourse',accountAgeYears:8},
  ];
  return base.map(b=>({loyalty:b.kind==='FAN'?90:b.kind==='HATER'?-85:0,memory:[],
    followingPlayer:b.kind==='FAN',avatar:A(`npc-${b.kind.toLowerCase()}.svg`),accountAgeYears:5,...b} as RdNpc));
}
export function createRdRealisticState(seed=20261222):RdRealisticState{
  const state:RdRealisticState={version:1,subs:seedRdSubs(),npcs:seedRdNpcs(),feed:[],comments:{},notifications:[],
    ama:null,leak:null,blindItem:null,karma:0,reputation:0,awardsReceived:0,frontPageCount:0,
    writer:null,manager:{managerName:'Community Manager (you)',level:1,modRelations:50,threadsCalmed:0,leaksHandled:0,blindItemsHandled:0},
    textHistory:[],commentHistory:[],milestonesHit:[],receipts:[],lastMovieKey:'',lastAwardsWon:0,seed,
    followerHistory:[],audienceNote:'Anonymous communities. Upvotes, receipts, brutal honesty. No payout — reputation only. Separate from homepage/X/IG/YT/FB.'};
  seedLivingRdFeed(state,1,2026);
  return state;
}
export function migrateRdRealisticState(raw:any):RdRealisticState{
  if(!raw||raw.version!==1||!Array.isArray(raw.npcs)) return createRdRealisticState();
  const fresh=createRdRealisticState(raw.seed);
  const npcs=raw.npcs.length?[...raw.npcs]:fresh.npcs;
  for(const n of fresh.npcs) if(!npcs.some((x:any)=>x.id===n.id)) npcs.push(n);
  const state={...fresh,...raw,npcs,
    subs:Array.isArray(raw.subs)&&raw.subs.length?raw.subs:fresh.subs,
    manager:raw.manager||fresh.manager};
  if(!Array.isArray(state.feed)||state.feed.length===0){state.feed=[];state.comments=state.comments||{};seedLivingRdFeed(state,1,2026);}
  return state;
}
/** Subs are alive without the player: studio AMAs, box-office threads,
 *  gossip, memes, critic essays — weekly, size-scaled. Never empty. */
export function seedLivingRdFeed(state:RdRealisticState,week:number,year:number,count=10):RdPost[]{
  const rng=seededRng(state.seed+year*104729+week*15481+state.feed.length*79);
  const openSubs=state.subs.filter(x=>!x.locked);
  const authors=shuffled(state.npcs.filter(n=>n.kind!=='FAN'),rng).slice(0,count);
  const posts:RdPost[]=authors.map((npc,i)=>{
    const sub=npc.kind==='STUDIO'?openSubs.find(x=>x.kind==='MOVIES')!
      :npc.kind==='BOXOFFICE_NERD'?openSubs.find(x=>x.kind==='BOXOFFICE')!
      :npc.kind==='GOSSIP'?openSubs.find(x=>x.kind==='GOSSIP')!
      :npc.kind==='MEME_LORD'?openSubs.find(x=>x.kind==='MEMES')!
      :openSubs[Math.floor(rng()*openSubs.length)];
    const film=pick(NPC_FILMS,rng);
    const title=npc.kind==='STUDIO'?`[Official] ${film} — trailer + director AMA thread`
      :npc.kind==='BOXOFFICE_NERD'?`${film} weekend thread: legs, per-theatre averages, break-even math`
      :npc.kind==='MEME_LORD'?`This frame from ${film} is now a reaction image`
      :npc.kind==='GOSSIP'?`Blind item: the ${film} press tour body language is telling a second story`
      :livingText(npc.kind==='CRITIC'?'CRITIC':'DEFAULT',npc.username,rng,state.textHistory);
    state.textHistory.push(title);
    const eng=engagementForRd(sub.members,npc.karma,0.8,1.4,npc.kind==='HATER'?-0.3:0.45,rng);
    const post:RdPost={id:`rdlive_${year}_${week}_${npc.id}_${state.feed.length+i}`,
      kind:npc.kind==='STUDIO'?'NEWS':sub.kind==='BOXOFFICE'?'BOXOFFICE':sub.kind==='MEMES'?'MEME':sub.kind==='GOSSIP'?'GOSSIP':'DISCUSSION',
      subId:sub.id,subName:sub.name,authorId:npc.id,authorName:npc.username,authorKarma:npc.karma,
      title,text:`Discussion thread — sources and receipts welcome. ${film} discourse, no spoilers in titles.`,
      flair:sub.kind==='BOXOFFICE'?'Box Office':npc.kind==='STUDIO'?'Official':'Discussion',
      week,year,upvotes:eng.upvotes,downvotes:eng.downvotes,score:eng.score,ratio:eng.ratio,
      commentsCount:eng.comments,awards:eng.score>20000?Math.floor(eng.score/15000):0,
      frontPage:isFrontPage(eng.score,sub.members),removed:false,eventType:'NPC_LIFE',isPlayer:false};
    npc.karma=Math.max(0,npc.karma+Math.floor(eng.score*0.015));
    sub.members+=Math.floor(Math.max(0,eng.score)*0.003); sub.onlineNow=Math.floor(sub.members*0.004);
    state.comments[post.id]=shuffled(state.npcs.filter(n=>n.id!==npc.id),rng).slice(0,6).map((c,j)=>{
      const ce=engagementForRd(Math.max(10000,c.karma*20),c.karma,0.6,1,0.35,rng);
      return {id:`rdlc_${post.id}_${j}`,postId:post.id,parentId:j>=2?`rdlc_${post.id}_0`:null,depth:j>=2?1:0,
        authorId:c.id,authorName:c.username,authorKarma:c.karma,
        text:pick(['Legs will tell the story.','Receipts or it didn\'t happen.','Lurked for years, posting because this deserves it.','The craft is showing here.','This thread is why I stay.','Per-theatre average is the real number.'],rng),
        upvotes:ce.upvotes,downvotes:ce.downvotes,score:ce.score,awards:ce.score>8000?1:0,week};
    });
    return post;
  });
  state.feed=[...posts,...state.feed].slice(0,80);
  return posts;
}
/** Score = sub size x author standing x relevance x event, split by ratio.
 *  Sentiment -1..1 moves upvote ratio; Reddit buries what it hates. */
export function engagementForRd(subMembers:number,authorKarma:number,relevance:number,magnitude:number,sentiment:number,rng:()=>number){
  const standing=clamp(0.35+Math.log10(Math.max(10,authorKarma))/6,0.35,1.35);
  const reach=Math.floor(subMembers*clamp(0.01+relevance*0.09+magnitude*0.025,0.002,0.42)*standing*(0.65+rng()*0.7));
  const votes=Math.floor(reach*(0.05+rng()*0.07));
  const ratio=clamp(0.52+sentiment*0.38+(rng()-0.5)*0.08,0.08,0.97);
  const upvotes=Math.floor(votes*ratio), downvotes=votes-upvotes;
  const comments=Math.floor(votes*(0.04+rng()*0.09));
  return {reach,upvotes,downvotes,score:upvotes-downvotes,ratio:Math.round(ratio*100),comments};
}
export function isFrontPage(score:number,subMembers:number){
  return score>=RD_FRONT_PAGE_SCORE || (subMembers>=1_000_000 && score>=subMembers*0.006);
}
/** Reddit pays creators $0. Always. Value is reputation/buzz. */
export function calcRedditPayout(_gross=0){
  return {gross:0,tax:0,net:0,reason:'Reddit has no creator payout. Karma, awards and reputation only — buzz can lift casting perception, never a bank line.'};
}
const TITLES:Record<string,string[]>={
  BOX_OFFICE:['{movie} weekend thread: {gross} worldwide and counting — legs or front-loaded?','Box office: {movie} at {gross}. Break-even math inside, bring receipts.'],
  HIT:['{movie} is a genuine hit and the numbers back it up ({gross})','Okay, {movie} overperformed every prediction. What happened?'],
  FLOP:['{movie} ({gross}) is going to lose the studio real money. Post-mortem thread.','The {movie} opening is brutal. Marketing, reviews, or nobody asked for this?'],
  REVIEW:['{movie} reviews are in: {critic}% critics. Discussion thread (spoilers tagged)','Critics at {critic}% for {movie} — audience split incoming?'],
  AWARD_WIN:['{movie} wins. The campaign worked, the performance deserved it.','Award for {movie}. Snub discourse for everyone else begins now.'],
  AWARD_LOSS:['{movie} snubbed. The spreadsheet said otherwise.','No trophy for {movie}. Correct call or robbery?'],
  PREMIERE:['{movie} premiere reactions thread — first impressions only','{movie} just premiered. Early word inside.'],
  CASTING:['Casting news: lead role in {movie}. Inspired or miscast?','{movie} casting announcement — the comments will be normal about this.'],
  SCANDAL:['Megathread: the {movie} scandal, timelines and receipts only','What we actually know about the scandal (sources inside)'],
  LEAK:['[LEAK] Set photos from {movie} — spoiler tag, mods please','Alleged {movie} plot leak. Grain of salt, big one.'],
  SET:['Behind the scenes on {movie} — production thread','{movie} filming update, no spoilers in titles.'],
  MILESTONE:['{followers} followers and this sub noticed before the trades did'],
};
const COMMENTS:Record<string,string[]>={
  BOXOFFICE_NERD:['Legs will tell the story. Opening means nothing without the second-weekend drop.','Per-theatre average is the real number here. Everything else is marketing.','Budget + P&A means break-even is roughly 2.5x. Do the math before celebrating.'],
  CRITIC:['The performance carries a script that does not deserve it. That is the story.','Long-form take: this is either a career peak or the start of typecasting.','Craft-wise impeccable. Whether anyone cares is a separate question.'],
  GOSSIP:['The timeline does not add up and I have screenshots.','Blind item from three weeks ago suddenly makes sense now.','PR is working overtime in these comments and it is obvious.'],
  MEME_LORD:['This frame is going to be a reaction image for a decade.','Caption contest. Winner gets nothing but glory.','The meme economy has spoken.'],
  FAN:['Day one here. Watching the whole sub come around is beautiful.','Filmography ranking updated. This one is top three, fight me.','Told you all years ago. Receipts in my post history.'],
  HATER:['Overrated then, overrated now. The receipts are in the wiki.','One good role does not make a filmography.','Watch the downvotes, the stans found the thread.'],
  MOD:['Reminder: no spoilers in titles, be civil, report brigading.','Thread locked if the fan war starts. Discuss the film.'],
  INSIDER:['Throwaway because I work adjacent to this production. Half of this is true.','Set was chaos that week. Source: trust me, unfortunately.'],
  LURKER:['Lurked for years, posting because this actually deserves it.','Rare comment from me: this thread is why I stay.'],
};
function titleFor(ev:RdEvent,followers:number,history:string[],rng:()=>number){
  const pool=(TITLES[ev.type]||TITLES.PREMIERE).map(c=>c
    .replace('{movie}',ev.movieTitle||'the film')
    .replace('{gross}',ev.gross?`$${fmtNum(ev.gross)}`:'numbers pending')
    .replace('{critic}',ev.criticScore?String(ev.criticScore):'—')
    .replace('{followers}',fmtNum(followers)));
  return pickNonRepetitive(pool,history,rng);
}
function subsFor(ev:RdEvent):RdSubKind[]{
  switch(ev.type){
    case 'BOX_OFFICE': case 'HIT': case 'FLOP': return ['BOXOFFICE','MOVIES'];
    case 'SCANDAL': return ['GOSSIP','MOVIES'];
    case 'LEAK': return ['MOVIES','GOSSIP'];
    case 'AWARD_WIN': case 'AWARD_LOSS': return ['AWARDS','MOVIES'];
    case 'REVIEW': return ['MOVIES','INDIE'];
    default: return ['MOVIES'];
  }
}
function npcForKind(state:RdRealisticState,kind:RdSubKind,ev:RdEvent,rng:()=>number):RdNpc{
  const pref:RdNpcKind[]=kind==='BOXOFFICE'?['BOXOFFICE_NERD']:kind==='GOSSIP'?['GOSSIP','INSIDER']
    :kind==='MEMES'?['MEME_LORD']:kind==='AWARDS'?['CRITIC','FAN']:kind==='INDIE'?['CRITIC','LURKER']
    :ev.positive?['FAN','CRITIC','LURKER']:['HATER','CRITIC','GOSSIP'];
  const pool=state.npcs.filter(n=>pref.includes(n.kind));
  return pool[Math.floor(rng()*pool.length)]||state.npcs[0];
}
export interface RdWeekInput{
  playerName:string; rdFollowers:number; homepageFans:number; fameXp:number;
  week:number; year:number; events:RdEvent[]; playerPosted:boolean;
}
export interface RdWeekResult{followerDelta:number;karmaDelta:number;reputationDelta:number;lines:string[];notifications:RdNotification[];payout:number}
export function processRdWeek(state:RdRealisticState,input:RdWeekInput):RdWeekResult{
  const rng=seededRng(state.seed+input.week*7919+input.year*104729);
  const lines:string[]=[];const notifs:RdNotification[]=[];
  let delta=0,karmaDelta=0,repDelta=0;
  const notify=(kind:string,text:string)=>{const n={id:`rdn_${input.year}_${input.week}_${notifs.length}`,week:input.week,year:input.year,kind,text,read:false};notifs.push(n);state.notifications.unshift(n);};
  // Fan sub unlocks only when fame earns it — members start from real followers.
  const fanSub=state.subs.find(s=>s.kind==='FAN');
  if(fanSub&&fanSub.locked&&input.fameXp>=fanSub.unlockFameXp){
    fanSub.locked=false;fanSub.joined=true;
    fanSub.members=Math.max(1200,Math.floor(input.rdFollowers*0.18));
    fanSub.onlineNow=Math.floor(fanSub.members*0.01);
    notify('FAN_SUB',`🎉 ${fanSub.name} unlocked — ${fmtNum(fanSub.members)} members. Your own subreddit, your mods, your rules.`);
    lines.push(`🟠 Fan subreddit unlocked (${fmtNum(fanSub.members)} members).`);
  }
  if(fanSub&&!fanSub.locked){
    fanSub.members=Math.max(fanSub.members,Math.floor(input.rdFollowers*0.18));
    fanSub.onlineNow=Math.floor(fanSub.members*0.01);
  }
  seedLivingRdFeed(state,input.week,input.year,8); // living subs, always
  for(const ev of input.events){
    for(const kind of subsFor(ev)){
      const sub=state.subs.find(s=>s.kind===kind); if(!sub||sub.locked) continue;
      // Big subs ignore unknowns: nobody + small event = no thread.
      const notice=input.rdFollowers<1000&&sub.members>5_000_000&&ev.magnitude<2?0.05
        :clamp(0.25+ev.magnitude*0.24+(input.fameXp>2000?0.2:0),0,0.97);
      if(rng()>notice) continue;
      const npc=npcForKind(state,kind,ev,rng);
      const sentiment=ev.positive?0.55:-0.55;
      const eng=engagementForRd(sub.members,npc.karma,0.75,ev.magnitude,sentiment,rng);
      const title=titleFor(ev,input.rdFollowers,state.textHistory,rng);
      if(isTooSimilar(title,state.textHistory)&&state.textHistory.length>3) continue;
      state.textHistory.push(title);
      const front=isFrontPage(eng.score,sub.members);
      const post:RdPost={id:`rdp_${input.year}_${input.week}_${state.feed.length}`,
        kind:kind==='BOXOFFICE'?'BOXOFFICE':ev.type==='LEAK'?'LEAK':kind==='GOSSIP'?'GOSSIP':'DISCUSSION',
        subId:sub.id,subName:sub.name,authorId:npc.id,authorName:npc.username,authorKarma:npc.karma,
        title,text:ev.type==='BOX_OFFICE'||ev.type==='HIT'||ev.type==='FLOP'
          ?`Worldwide gross: ${ev.gross?`$${ev.gross.toLocaleString()}`:'not reported yet'}. ${ev.criticScore?`Critics ${ev.criticScore}%.`:''} Numbers are real, opinions are free.`
          :ev.detail||'Discussion thread. Sources and receipts welcome.',
        flair:kind==='BOXOFFICE'?'Box Office':ev.type==='LEAK'?'Leak':'Discussion',
        week:input.week,year:input.year,upvotes:eng.upvotes,downvotes:eng.downvotes,score:eng.score,
        ratio:eng.ratio,commentsCount:eng.comments,awards:eng.score>20000?Math.floor(eng.score/15000):0,
        frontPage:front,removed:false,eventType:ev.type,gross:ev.gross,isPlayer:false};
      state.feed.unshift(post);
      state.comments[post.id]=makeComments(state,post,ev,input,rng);
      npc.karma=Math.max(0,npc.karma+Math.floor(eng.score*0.02));
      npc.memory.push(`${ev.type} ${ev.movieTitle||''} wk${input.week}`);npc.memory=npc.memory.slice(-6);
      sub.members+=Math.floor(eng.score*0.004);sub.onlineNow=Math.floor(sub.members*0.004);
      if(front){state.frontPageCount++;notify('FRONT_PAGE',`🔥 Front page of Reddit: "${title}" (${fmtNum(eng.score)} upvotes, ${eng.ratio}% upvoted) in ${sub.name}.`);delta+=Math.floor(eng.score*0.06);}
      else if(eng.score>3000) notify('THREAD',`${sub.name} thread about you: ${fmtNum(eng.score)} upvotes (${eng.ratio}% upvoted).`);
      delta+=Math.floor(Math.max(0,eng.score)*0.008);
      repDelta+=ev.positive?2:-3;
      if(!ev.positive) state.receipts.unshift({postId:post.id,title,week:input.week,year:input.year,negative:true});
      if(ev.type==='LEAK'&&!state.leak){
        state.leak={id:`leak_${input.year}_${input.week}`,postId:post.id,detail:ev.detail||`Set photos from ${ev.movieTitle||'the production'}`,week:input.week,year:input.year,status:'ACTIVE',spread:eng.score};
        notify('LEAK',`⚠️ Leak in ${sub.name}: ${state.leak.detail}. Confirm, deny, or stay silent? Mods may remove it.`);
        lines.push('🟠 Leak thread spreading — respond or let mods handle it.');
      }
    }
    // Meme cycle: big hit/flop scenes get memed in r/memes.
    if((ev.type==='HIT'||ev.type==='FLOP')&&ev.magnitude>=2){
      const sub=state.subs.find(s=>s.kind==='MEMES')!;
      const npc=state.npcs.find(n=>n.kind==='MEME_LORD')!;
      const eng=engagementForRd(sub.members,npc.karma,0.7,ev.magnitude,0.35,rng);
      const title=pickNonRepetitive([`Nobody: … Absolutely nobody: … ${ev.movieTitle||'this scene'}:`,'This frame from {movie} is now a reaction image'.replace('{movie}',ev.movieTitle||'the film'),'POV: you said {movie} was mid in the group chat'.replace('{movie}',ev.movieTitle||'it')],state.textHistory,rng);
      state.textHistory.push(title);
      const post:RdPost={id:`rdm_${input.year}_${input.week}_${state.feed.length}`,kind:'MEME',subId:sub.id,subName:sub.name,
        authorId:npc.id,authorName:npc.username,authorKarma:npc.karma,title,text:'Meme fame is not movie fame. Sometimes it helps. Sometimes it haunts.',
        flair:'Meme',week:input.week,year:input.year,upvotes:eng.upvotes,downvotes:eng.downvotes,score:eng.score,ratio:eng.ratio,
        commentsCount:eng.comments,awards:eng.score>30000?2:0,frontPage:isFrontPage(eng.score,sub.members),removed:false,eventType:ev.type,isPlayer:false};
      state.feed.unshift(post);state.comments[post.id]=makeComments(state,post,ev,input,rng);
      if(post.frontPage){state.frontPageCount++;notify('MEME',`😂 Meme front page: "${title}" — ${fmtNum(eng.score)} upvotes.`);}
      delta+=Math.floor(Math.max(0,eng.score)*0.01);
    }
    // Gossip blind item on scandal/fame — ignore usually correct.
    if(ev.type==='SCANDAL'&&!state.blindItem&&input.fameXp>=800){
      const sub=state.subs.find(s=>s.kind==='GOSSIP')!;
      const npc=state.npcs.find(n=>n.kind==='GOSSIP')!;
      const eng=engagementForRd(sub.members,npc.karma,0.85,ev.magnitude,-0.2,rng);
      const text=`Blind item: which rising star's team is quietly shopping a "break" narrative while the ${ev.movieTitle||'latest'} press tour wobbles?`;
      const post:RdPost={id:`rdb_${input.year}_${input.week}`,kind:'BLIND_ITEM',subId:sub.id,subName:sub.name,
        authorId:npc.id,authorName:npc.username,authorKarma:npc.karma,title:'Blind item — guesses in comments, no doxxing',
        text,flair:'Blind Item',week:input.week,year:input.year,upvotes:eng.upvotes,downvotes:eng.downvotes,
        score:eng.score,ratio:eng.ratio,commentsCount:eng.comments,awards:0,frontPage:isFrontPage(eng.score,sub.members),
        removed:false,eventType:'SCANDAL',isPlayer:false};
      state.feed.unshift(post);state.comments[post.id]=makeComments(state,post,ev,input,rng);
      state.blindItem={id:post.id,postId:post.id,text,week:input.week,year:input.year,status:'ACTIVE',guesses:eng.comments};
      notify('BLIND_ITEM',`👀 Blind item about you in ${sub.name} (${fmtNum(eng.comments)} guesses). Ignore (usually right) or respond?`);
    }
    if(ev.type==='SCANDAL'){
      const drop=Math.floor(input.rdFollowers*(0.02+rng()*0.03)); // Reddit harsher than FB
      delta-=drop;repDelta-=6;
      // Receipts resurface: old negative threads come back.
      const old=state.receipts.find(r=>r.negative&&(r.week!==input.week||r.year!==input.year));
      if(old) notify('RECEIPTS',`🧾 Receipts resurfaced: "${old.title}" (wk${old.week} ${old.year}) is being linked in every thread. Communities remember.`);
      lines.push(`🟠 Reddit scandal: −${fmtNum(drop)} followers, reputation hit.`);
    }
    if(ev.type==='AWARD_WIN'){repDelta+=5;delta+=Math.floor(input.rdFollowers*0.01+300);}
  }
  // Active leak/blind item left alone keeps spreading.
  if(state.leak?.status==='ACTIVE'&&(state.leak.week!==input.week||state.leak.year!==input.year)){
    state.leak.spread=Math.floor(state.leak.spread*1.5);
    notify('LEAK',`Leak still spreading (${fmtNum(state.leak.spread)} upvotes). Confirm, deny, or silence?`);
  }
  if(!input.playerPosted&&input.events.length===0&&input.rdFollowers>1000){
    const drop=Math.floor(input.rdFollowers*0.003);delta-=drop;
    if(drop>0)lines.push(`🟠 Quiet on Reddit — −${fmtNum(drop)} followers. Lurkers drift.`);
  }
  for(const m of[1000,10000,100000,500000,1000000]){
    if(input.rdFollowers+delta>=m&&!state.milestonesHit.includes(m)){
      state.milestonesHit.push(m);notify('MILESTONE',`🎉 ${fmtNum(m)} Reddit followers — community standing, separate from every other platform. No payout, all reputation.`);
    }
  }
  state.reputation=clamp(state.reputation+repDelta,-100,100);
  state.feed=state.feed.slice(0,80);state.notifications=state.notifications.slice(0,40);
  state.receipts=state.receipts.slice(0,20);
  if(delta!==0)state.followerHistory.unshift({week:input.week,year:input.year,followers:Math.max(0,input.rdFollowers+delta),delta,reason:input.events.map(e=>e.type).join(',')||'quiet'});
  return {followerDelta:delta,karmaDelta,reputationDelta:repDelta,lines,notifications:notifs,payout:0};
}
function makeComments(state:RdRealisticState,post:RdPost,ev:RdEvent,input:RdWeekInput,rng:()=>number):RdComment[]{
  const count=post.score<100?Math.min(2,post.commentsCount):clamp(Math.floor(post.commentsCount/250),2,9);
  const out:RdComment[]=[];
  for(let i=0;i<count;i++){
    const npc=state.npcs[Math.floor(rng()*state.npcs.length)];
    const pool=COMMENTS[npc.kind]||COMMENTS.LURKER;
    const text=pickNonRepetitive(pool,state.commentHistory.slice(-30),rng);
    state.commentHistory.push(text);
    const eng=engagementForRd(Math.max(10000,npc.karma*20),npc.karma,0.6,1,ev.positive?0.4:-0.2,rng);
    const parent=i>=2&&out.length?out[Math.floor(rng()*Math.min(2,out.length))]:null;
    out.push({id:`rdc_${post.id}_${i}`,postId:post.id,parentId:parent?parent.id:null,depth:parent?1:0,
      authorId:npc.id,authorName:npc.username,authorKarma:npc.karma,text,
      upvotes:eng.upvotes,downvotes:eng.downvotes,score:eng.score,awards:eng.score>8000?1:0,week:input.week});
  }
  return out.sort((a,b)=>b.score-a.score);
}
/** Player post: self-promo gets buried, authenticity rewarded. Mods remove. */
export function playerPostRd(state:RdRealisticState,subId:string,title:string,text:string,
  kind:'SELF_PROMO'|'AUTHENTIC'|'DISCUSSION',followers:number,fameXp:number,week:number,year:number){
  const sub=state.subs.find(s=>s.id===subId);
  if(!sub)return{success:false,removed:false,score:0,karmaDelta:0,followerDelta:0,message:'Subreddit not found.'};
  if(sub.locked)return{success:false,removed:false,score:0,karmaDelta:0,followerDelta:0,message:`${sub.name} locked — unlocks at ${fmtNum(sub.unlockFameXp)} fame XP.`};
  const rng=seededRng(state.seed+week*1049+title.length*31+followers%997);
  const selfPromo=kind==='SELF_PROMO';
  const removed=selfPromo&&rng()*100<sub.modStrictness*0.75;
  const sentiment=kind==='AUTHENTIC'?0.75:kind==='DISCUSSION'?0.35:-0.8;
  const eng=engagementForRd(sub.members,Math.max(10,state.karma),0.55,1,sentiment,rng);
  const post:RdPost={id:`rdpp_${year}_${week}_${state.feed.length}`,kind:'PLAYER',subId:sub.id,subName:sub.name,
    authorId:'player',authorName:'u/you',authorKarma:state.karma,title,text,
    flair:kind==='AUTHENTIC'?'Discussion':kind==='SELF_PROMO'?'Self-promo':'Discussion',
    week,year,upvotes:removed?Math.floor(eng.upvotes*0.1):eng.upvotes,
    downvotes:eng.downvotes,score:removed?-Math.floor(eng.downvotes*0.5):eng.score,
    ratio:removed?18:eng.ratio,commentsCount:eng.comments,awards:0,
    frontPage:!removed&&isFrontPage(eng.score,sub.members),removed,
    removeReason:removed?`Removed by mods: violates "${sub.rules[0]}" in ${sub.name}.`:undefined,
    eventType:'PLAYER',isPlayer:true};
  state.feed.unshift(post);
  const ev:RdEvent={type:'PREMIERE',magnitude:1,positive:!selfPromo};
  state.comments[post.id]=makeComments(state,post,ev,{playerName:'You',rdFollowers:followers,homepageFans:0,fameXp,week,year,events:[],playerPosted:true},rng);
  const karmaDelta=Math.floor(post.score*0.05);
  state.karma=Math.max(-1000,state.karma+karmaDelta);
  state.reputation=clamp(state.reputation+(removed?-4:kind==='AUTHENTIC'?3:selfPromo?-3:1),-100,100);
  if(post.frontPage)state.frontPageCount++;
  return {success:true,removed,score:post.score,ratio:post.ratio,karmaDelta,
    followerDelta:Math.floor(Math.max(0,post.score)*0.02),
    message:removed?post.removeReason!
      :selfPromo?`Self-promo buried: ${fmtNum(post.score)} score, ${post.ratio}% upvoted. Reddit hates ads.`
      :kind==='AUTHENTIC'?`Authentic post rewarded: ${fmtNum(post.score)} upvotes, ${post.ratio}% upvoted${post.frontPage?' — FRONT PAGE!':''}`
      :`Posted in ${sub.name}: ${fmtNum(post.score)} score (${post.ratio}% upvoted).`};
}
/** AMA: fame-gated, tough questions top-voted, dodging gets called out. */
export function hostAma(state:RdRealisticState,playerName:string,movieTitle:string,fameXp:number,followers:number,week:number,year:number){
  if(fameXp<RD_AMA_FAME_XP)return{success:false,message:`AMA unlocks at ${fmtNum(RD_AMA_FAME_XP)} fame XP — communities only show up for real names.`};
  const rng=seededRng(state.seed+week*613+followers%991);
  const sub=state.subs.find(s=>s.kind==='MOVIES')!;
  const eng=engagementForRd(sub.members,Math.max(100,state.karma),0.9,2,0.5,rng);
  const post:RdPost={id:`ama_${year}_${week}`,kind:'AMA',subId:sub.id,subName:sub.name,authorId:'player',
    authorName:'u/you',authorKarma:state.karma,
    title:`I'm ${playerName}, star of ${movieTitle} — AMA!`,text:'Proof posted. Ask me anything — I will answer the tough ones too.',
    flair:'AMA',week,year,upvotes:eng.upvotes,downvotes:eng.downvotes,score:eng.score,ratio:eng.ratio,
    commentsCount:eng.comments,awards:eng.score>15000?3:1,frontPage:isFrontPage(eng.score,sub.members),
    removed:false,eventType:'AMA',isPlayer:true};
  state.feed.unshift(post);
  const qs=[
    {text:`What was the hardest scene in ${movieTitle}, honestly?`,tough:false},
    {text:'The flop before this — what did you actually learn, no PR answer?',tough:true},
    {text:'Do you read the box office threads about yourself?',tough:true},
    {text:'Who was the most generous co-star you have worked with?',tough:false},
    {text:'Address the blind item. You know the one.',tough:true},
    {text:'What role did you turn down that you regret?',tough:false},
  ];
  state.ama={id:post.id,postId:post.id,movieTitle,week,year,status:'OPEN',dodged:0,answeredCount:0,
    questions:qs.map((q,i)=>{const npc=state.npcs[i%state.npcs.length];
      return{id:`q_${i}`,author:npc.username,authorKarma:npc.karma,text:q.text,
        upvotes:Math.floor(eng.score*(q.tough?0.14:0.07)*(0.7+rng()*0.6)),tough:q.tough};})
      .sort((a,b)=>b.upvotes-a.upvotes)};
  if(post.frontPage)state.frontPageCount++;
  return {success:true,post,questions:state.ama.questions.length,
    message:`🎙️ AMA live in ${sub.name}: ${fmtNum(eng.score)} upvotes. Tough questions are top-voted — answer honestly.`};
}
export function answerAma(state:RdRealisticState,questionId:string,style:'HONEST'|'DODGE'|'FUNNY',week:number,year:number){
  const ama=state.ama; if(!ama||ama.status!=='OPEN')return{success:false,karmaDelta:0,followerDelta:0,message:'No open AMA.'};
  const q=ama.questions.find(x=>x.id===questionId);
  if(!q||q.answered)return{success:false,karmaDelta:0,followerDelta:0,message:'Question not found or already answered.'};
  q.answered=style;ama.answeredCount++;
  let karmaDelta=0,followerDelta=0,message='';
  if(style==='DODGE'&&q.tough){ama.dodged++;karmaDelta=-Math.floor(q.upvotes*0.08);
    state.reputation=clamp(state.reputation-4,-100,100);
    message='Dodged the tough one. Top comment: "PR answer. Called it." Reputation hit.';}
  else if(style==='HONEST'){karmaDelta=Math.floor(q.upvotes*0.12);followerDelta=Math.floor(q.upvotes*0.03);
    state.reputation=clamp(state.reputation+3,-100,100);
    message=q.tough?'Honest answer to the tough question — gold awards incoming. Reddit respects it.':'Honest answer, well received.';}
  else{karmaDelta=Math.floor(q.upvotes*0.07);followerDelta=Math.floor(q.upvotes*0.02);
    message='Funny answer landed. Meme thread spawning.';}
  state.karma+=karmaDelta;
  if(ama.answeredCount>=ama.questions.length){ama.status='DONE';
    state.notifications.unshift({id:`rdn_ama_${week}`,week,year,kind:'AMA',text:`AMA complete: ${ama.answeredCount} answered, ${ama.dodged} dodged. ${ama.dodged===0?'Legendary AMA.':'Communities remember the dodges.'}`,read:false});}
  return {success:true,karmaDelta,followerDelta,message};
}
/** Leak: confirm / deny / silent. Mods may remove spoiler leaks. */
export function respondLeak(state:RdRealisticState,action:'CONFIRM'|'DENY'|'SILENT',followers:number,week:number,year:number){
  const leak=state.leak; if(!leak||leak.status!=='ACTIVE')return{success:false,followerDelta:0,message:'No active leak.'};
  state.manager.leaksHandled++;
  if(action==='CONFIRM'){leak.status='CONFIRMED';state.reputation=clamp(state.reputation+2,-100,100);
    const gained=Math.floor(followers*0.005);state.leak=null;
    return{success:true,followerDelta:gained,message:`Confirmed it yourself — leak thread becomes hype thread. +${fmtNum(gained)} followers.`};}
  if(action==='DENY'){leak.status='DENIED';state.reputation=clamp(state.reputation-2,-100,100);
    const drop=Math.floor(followers*0.004);state.leak=null;
    return{success:true,followerDelta:-drop,message:`Denied. Half the sub believes you, half posts receipts. −${fmtNum(drop)} followers.`};}
  leak.status='SILENT';
  return{success:true,followerDelta:0,message:'Silence. Leak keeps spreading, mods decide. Manager watching modmail.'};
}
export function respondBlindItem(state:RdRealisticState,action:'IGNORE'|'RESPOND',followers:number,week:number,year:number){
  const bi=state.blindItem; if(!bi||bi.status!=='ACTIVE')return{success:false,followerDelta:0,message:'No active blind item.'};
  state.manager.blindItemsHandled++;
  if(action==='IGNORE'){bi.status='IGNORED';state.blindItem=null;
    return{success:true,followerDelta:0,message:'Ignored — correct call. Blind items starve without oxygen. Guesses fade in a week.'};}
  bi.status='RESPONDED';state.reputation=clamp(state.reputation-3,-100,100);
  const drop=Math.floor(followers*0.006);state.blindItem=null;
  return{success:true,followerDelta:-drop,message:`Responded — now it is a story. Streisand effect, −${fmtNum(drop)} followers.`};
}
/** Awards are status only. Giving/receiving never pays money. */
export function giveAward(state:RdRealisticState,postId:string){
  const post=state.feed.find(p=>p.id===postId);
  if(!post)return{success:false,message:'Post not found.'};
  post.awards++;state.reputation=clamp(state.reputation+1,-100,100);
  return{success:true,message:`🏅 Award given in ${post.subName}. Status only — Reddit awards never pay out.`};
}
export function toggleRdSub(state:RdRealisticState,subId:string){
  const sub=state.subs.find(s=>s.id===subId);
  if(!sub)return{success:false,message:'Subreddit not found.'};
  if(sub.locked)return{success:false,message:`${sub.name} locked — unlocks at ${fmtNum(sub.unlockFameXp)} fame XP.`};
  sub.joined=!sub.joined;
  return{success:true,joined:sub.joined,message:sub.joined?`Joined ${sub.name} (${fmtNum(sub.members)} members). ${sub.culture}`:`Left ${sub.name}.`};
}
export function voteRdPost(state:RdRealisticState,postId:string,dir:1|-1){
  const post=state.feed.find(p=>p.id===postId);
  if(!post)return{success:false,message:'Post not found.'};
  if(dir>0)post.upvotes++;else post.downvotes++;
  post.score=post.upvotes-post.downvotes;
  post.ratio=Math.round(post.upvotes/Math.max(1,post.upvotes+post.downvotes)*100);
  return{success:true,score:post.score,message:dir>0?'Upvoted.':'Downvoted.'};
}
export function commentRd(state:RdRealisticState,postId:string,text:string,parentId:string|null,week:number){
  const post=state.feed.find(p=>p.id===postId);
  if(!post)return{success:false,message:'Post not found.'};
  const list=state.comments[postId]||(state.comments[postId]=[]);
  const parent=parentId?list.find(c=>c.id===parentId):null;
  const c:RdComment={id:`rdpc_${postId}_${list.length}`,postId,parentId:parent?parent.id:null,
    depth:parent?parent.depth+1:0,authorId:'player',authorName:'u/you',authorKarma:state.karma,
    text,upvotes:1,downvotes:0,score:1,awards:0,week,isPlayer:true};
  list.unshift(c);post.commentsCount++;
  return{success:true,comment:c,message:'Comment posted. Nested replies incoming if it lands.'};
}
/** Writer = AMA coach / meme-literate community voice, NOT X clapbacks. */
export function ensureRdWriter(state:RdRealisticState,writerId:string,specialty:string,tier:number):RdWriterState{
  if(!state.writer||state.writer.writerId!==writerId){
    const personality:RdWriterState['personality']=
      specialty.includes('Gossip')?'RECEIPTS_KEEPER':specialty.includes('Meme')||specialty.includes('Comedy')?'MEME_LITERATE'
      :tier>=3?'AMA_COACH':'AUTHENTIC_VOICE';
    state.writer={writerId,personality,voiceLearned:0,postsWritten:0,karmaEarned:0,history:[]};
  }
  return state.writer;
}
export function rdWriterPost(state:RdRealisticState,followers:number,movieTitle:string|undefined,week:number,year:number){
  const w=state.writer||ensureRdWriter(state,'rd_writer','Film',1);
  const rng=seededRng(state.seed+week*887+w.postsWritten);
  const drafts:Record<RdWriterState['personality'],string[]>={
    AMA_COACH:[`Genuine question for the sub: what scene in ${movieTitle||'the film'} divided you most? I read every reply.`,
      `I lurk here more than I post. ${movieTitle||'This one'} was for the people who argue about movies at 2am.`],
    MEME_LITERATE:[`POV: the ${movieTitle||'film'} discourse has reached the front page again`,
      `Nobody asked, but the ${movieTitle||'movie'} reaction image is now my whole personality`],
    RECEIPTS_KEEPER:[`Receipts thread: what the trades got wrong about ${movieTitle||'this release'}, with sources.`,
      `Timeline post — everything actually confirmed about ${movieTitle||'the film'}, no blind items.`],
    AUTHENTIC_VOICE:[`Long-time lurker, first real post. Thank you for watching ${movieTitle||'the film'} and arguing about it properly.`,
      `No promo, just gratitude. This community kept it honest from day one.`],
  };
  const text=pickNonRepetitive(drafts[w.personality],w.history.slice(-20),rng);
  w.history.push(text);w.postsWritten++;w.voiceLearned=clamp(w.voiceLearned+4,0,100);
  const sub=state.subs.find(s=>s.kind==='MOVIES')!;
  const res=playerPostRd(state,sub.id,text,'','AUTHENTIC',followers,0,week,year);
  w.karmaEarned+=Math.max(0,res.karmaDelta);
  return {text,personality:w.personality,score:res.score,karmaDelta:res.karmaDelta,
    followerDelta:res.followerDelta,
    note:`${w.personality} writer: authentic community post, ${fmtNum(res.score)} score. No self-promo, no payout — reputation.`};
}
