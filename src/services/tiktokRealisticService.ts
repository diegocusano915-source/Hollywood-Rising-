/**
 * TIKTOK REALISTIC ENGINE (Hollywood Rising) — algorithm is king.
 * Followers almost don't matter: FYP test waves + watch-through decide.
 * A nobody can explode, a star can flop. Distinct fans: weak-loyalty
 * scrollers, not X stans / IG fan pages / YT loyal viewers / FB aunties /
 * Reddit communities / Telegram core. Peter's rules:
 *  - NO FAKE DATA: videos only from real events/actions. Quiet = quiet.
 *  - BIG CREATOR DUET = BIG VIEWS: engagement scales with creator size.
 *  - Followers are their OWN number, weak conversion (viral != fans).
 *  - Creativity Program honest gate: 10K followers + 100K views/30d,
 *    1min+ videos only, RPM stated, 20% tax at payout, bank line.
 *  - Writer = trend hunter / hook smith; manager = live+shop+appeals.
 * Pure + seeded RNG for tests. Offline.
 */
import { seededRng, pickNonRepetitive, isTooSimilar, fmtNum } from './twitterRealisticService';
import { livingText, shuffled } from './livingNpcWorld';
export { fmtNum };
const clamp=(v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));

export type TtCreatorKind='STUDIO'|'EDITOR'|'CRITIC'|'GOSSIP'|'ACTOR'|'BRAND'|'FAN'|'HATER'|'NEWS';
export interface TtNpcCreator{
  id:string;name:string;handle:string;kind:TtCreatorKind;followers:number;
  loyalty:number;taste:string;memory:string[];verified:boolean;avatar:string;
  duetsYou:number;
}
export type TtEventType='NPC_LIFE'|'PREMIERE'|'AWARD_WIN'|'AWARD_LOSS'|'BOX_OFFICE'|'HIT'|'FLOP'|'REVIEW'|'SCANDAL'|'CASTING'|'SET'|'TRAILER'|'MILESTONE';
export interface TtEvent{type:TtEventType;movieTitle?:string;gross?:number;criticScore?:number;detail?:string;magnitude:number;positive:boolean}
export type TtVideoKind='PLAYER'|'NPC'|'EDIT'|'DUET'|'STITCH'|'TREND'|'LIVE_CLIP'|'SHOP'|'WRITER';
export interface TtComment{id:string;author:string;authorFollowers:number;text:string;likes:number;side?:'YOURS'|'RIVAL'|'NEUTRAL'}
export interface TtVideo{
  id:string;kind:TtVideoKind;creatorId:string;creatorName:string;handle:string;avatar:string;
  caption:string;week:number;year:number;durationSec:number;quality:number;watchThrough:number;
  views:number;likes:number;commentsCount:number;shares:number;saves:number;
  waves:number[];isPlayer:boolean;eventType:TtEventType|'PLAYER';trendId?:string;
  qualifiedViews:number;comments:TtComment[];duetOf?:string;controversial?:boolean;
}
export interface TtTrend{id:string;name:string;sound:string;ageWeeks:number;uses:number;peakWeek:number}
export interface TtNotification{id:string;week:number;year:number;kind:string;text:string;read:boolean}
export interface TtBrandDeal{id:string;brand:string;price:number;basedOnViews:number;status:'OFFERED'|'ACCEPTED'|'DECLINED';week:number;year:number}
export interface TtLiveResult{concurrent:number;diamonds:number;revenueUsd:number;gifters:number;topGifter:string;battle?:{opponent:string;won:boolean;score:number;oppScore:number}}
export interface TtWriterState{writerId:string;personality:'TREND_HUNTER'|'HOOK_SMITH'|'EDIT_BRAIN'|'SAFE_BRAND';voiceLearned:number;postsWritten:number;history:string[];hotStreak:number}
export interface TtManagerState{managerName:string;level:number;appealsWon:number;dealsClosed:number;warsCalmed:number}
export interface TtRealisticState{
  version:1;creators:TtNpcCreator[];feed:TtVideo[];trends:TtTrend[];
  notifications:TtNotification[];brandDeal:TtBrandDeal|null;
  viewBuckets:Array<{weekKey:number;views:number}>; // rolling 30d (~4 weeks)
  totalViews:number;totalLikes:number;movieBuzz:number;adFatigue:number;
  shadowbanWeeks:number;strikes:number;fanWarActive:boolean;
  consistencyStreak:number;weeksSilent:number;
  writer:TtWriterState|null;manager:TtManagerState;
  textHistory:string[];commentHistory:string[];milestonesHit:number[];
  lastMovieKey:string;lastAwardsWon:number;seed:number;
  followerHistory:Array<{week:number;year:number;followers:number;delta:number;reason:string}>;
  audienceNote:string;
}
const A=(f:string)=>`/assets/tiktok/${f}`;
export const TT_CREATIVITY_FOLLOWERS_GATE=10_000;
export const TT_CREATIVITY_VIEWS30_GATE=100_000;
export const TT_CREATIVITY_MIN_SEC=60;
export const TT_RPM=0.65;            // $ per 1,000 qualified (1min+) views, stated
export const TT_TAX_PCT=0.20;
export const TT_DIAMOND_USD=0.005;   // live gift diamond value, stated
export const TT_FAN_WAR_FOLLOWERS=500_000;

export function seedTtCreators():TtNpcCreator[]{
  const base:Array<Partial<TtNpcCreator>&Pick<TtNpcCreator,'id'|'name'|'handle'|'kind'|'followers'|'taste'>>=[
    {id:'novastream',name:'NovaStream',handle:'@novastream',kind:'STUDIO',followers:24_600_000,taste:'trailers, premiere clips',verified:true},
    {id:'silverpeak',name:'Silver Peak',handle:'@silverpeakpics',kind:'STUDIO',followers:11_200_000,taste:'casting, first looks',verified:true},
    {id:'warnerbros_tt',name:'Warner Bros Studios',handle:'@warnerbros',kind:'STUDIO',followers:9_800_000,taste:'franchise trailers',verified:true},
    {id:'universalpics_tt',name:'Universal Pictures',handle:'@universalpics',kind:'STUDIO',followers:8_600_000,taste:'blockbuster clips',verified:true},
    {id:'edit_queen',name:'Maya Edits',handle:'@maya.edits',kind:'EDITOR',followers:6_800_000,taste:'fancams, scene edits',loyalty:85},
    {id:'daily_edits',name:'Daily Film Edits',handle:'@dailyfilmedits',kind:'EDITOR',followers:940_000,taste:'edits, transitions',loyalty:70},
    {id:'film_critic',name:'The Long Take',handle:'@thelongtake',kind:'CRITIC',followers:2_300_000,taste:'60s reviews, no mercy',verified:true},
    {id:'gossip_tt',name:'Blind Item Tea',handle:'@blinditemtea',kind:'GOSSIP',followers:4_100_000,taste:'blind items, timelines',loyalty:-50},
    {id:'costar',name:'Jordan Vale',handle:'@jordanvale',kind:'ACTOR',followers:8_900_000,taste:'set life, duets',verified:true,loyalty:40},
    {id:'brand_lumiere',name:'Lumiere Beauty',handle:'@lumierebeauty',kind:'BRAND',followers:5_400_000,taste:'shop, ambassadors',verified:true},
    {id:'boxoffice_tt',name:'Box Office in 60s',handle:'@boxoffice60',kind:'NEWS',followers:1_150_000,taste:'weekend numbers fast',verified:true},
    {id:'stan_tt',name:'Star Stan Central',handle:'@starstancentral',kind:'FAN',followers:312_000,taste:'you, fancams, defence',loyalty:98},
    {id:'hater_tt',name:'Ratio Department',handle:'@ratiodept',kind:'HATER',followers:87_000,taste:'dragging stars',loyalty:-90},
    {id:'tiny_fan',name:'three fans and a dream',handle:'@threefans',kind:'FAN',followers:431,taste:'you since day one',loyalty:100},
  ];
  return base.map(b=>({loyalty:0,memory:[],verified:false,duetsYou:0,
    avatar:A(`creator-${b.kind.toLowerCase()}.svg`),...b} as TtNpcCreator));
}
const TREND_POOL=[
  {name:'POV transition',sound:'original sound — city lights (sped up)'},
  {name:'red carpet walk',sound:'midnight runway — Velvet Static'},
  {name:'villain era',sound:'dark strings edit audio'},
  {name:'get ready with me: premiere',sound:'morning jazz loop'},
  {name:'rating my own movies',sound:'honest review piano'},
  {name:'set diaries',sound:'behind the scenes hum'},
  {name:'award speech remix',sound:'trophy room beat'},
  {name:'trailer reaction duet',sound:'first watch gasp audio'},
];
export function createTtRealisticState(seed=20261222):TtRealisticState{
  const state:TtRealisticState={version:1,creators:seedTtCreators(),feed:[],
    trends:TREND_POOL.slice(0,3).map((t,i)=>({id:`trend_${i}`,...t,ageWeeks:i,uses:0,peakWeek:1})),
    notifications:[],brandDeal:null,viewBuckets:[],totalViews:0,totalLikes:0,
    movieBuzz:0,adFatigue:0,shadowbanWeeks:0,strikes:0,fanWarActive:false,
    consistencyStreak:0,weeksSilent:0,writer:null,
    manager:{managerName:'Live & Shop Manager (you)',level:1,appealsWon:0,dealsClosed:0,warsCalmed:0},
    textHistory:[],commentHistory:[],milestonesHit:[],lastMovieKey:'',lastAwardsWon:0,seed,
    followerHistory:[],
    audienceNote:'FYP scrollers, weak loyalty. Algorithm is king — followers barely matter, watch-through decides. Separate from homepage/X/IG/YT/FB/Reddit/Telegram.'};
  seedLivingTtFeed(state,1,2026);
  return state;
}
/** NPC creators/studios fill the FYP with their own videos weekly —
 *  edits, trailers, reviews, gossip. Never an empty FYP. */
export function seedLivingTtFeed(state:TtRealisticState,week:number,year:number,count=10):TtVideo[]{
  const rng=seededRng(state.seed+year*104729+week*9871+state.feed.length*67);
  const authors=shuffled(state.creators.filter(c=>c.kind!=='FAN'),rng).slice(0,count);
  const before=state.feed.length;
  const posts:TtVideo[]=[];
  for(const c of authors){
    const other=state.creators.filter(x=>x.id!==c.id)[Math.floor(rng()*(state.creators.length-1))];
    const caption=livingText(c.kind,other.handle,rng,state.textHistory);
    state.textHistory.push(caption);
    const v=buildVideo(state,{kind:c.kind==='EDITOR'?'EDIT':c.kind==='STUDIO'?'NPC':'TREND',
      creatorId:c.id,creatorName:c.name,handle:c.handle,avatar:c.avatar,caption,week,year,
      durationSec:c.kind==='EDITOR'?28:62,quality:clamp(58+rng()*34,20,97),
      watchThrough:clamp(55+rng()*38,20,97),followers:c.followers,isPlayer:false,
      eventType:'NPC_LIFE',positive:c.kind!=='HATER'},rng);
    c.followers+=Math.floor(v.views*0.0012*(rng()-0.3));
    posts.push(v);
  }
  void before;
  return posts;
}
export function migrateTtRealisticState(raw:any):TtRealisticState{
  if(!raw||raw.version!==1||!Array.isArray(raw.creators))return createTtRealisticState();
  const fresh=createTtRealisticState(raw.seed);
  const creators=raw.creators.length?[...raw.creators]:fresh.creators;
  for(const c of fresh.creators) if(!creators.some((x:any)=>x.id===c.id)) creators.push(c);
  const state={...fresh,...raw,creators,
    manager:raw.manager||fresh.manager,trends:Array.isArray(raw.trends)&&raw.trends.length?raw.trends:fresh.trends};
  if(!Array.isArray(state.feed)||state.feed.length===0){state.feed=[];seedLivingTtFeed(state,1,2026);}
  return state;
}
export function viewsLast30(state:TtRealisticState,week:number,year:number){
  const key=year*52+week;
  return state.viewBuckets.filter(b=>key-b.weekKey<5).reduce((a,b)=>a+b.views,0);
}
function recordViews(state:TtRealisticState,views:number,week:number,year:number){
  const key=year*52+week;
  const b=state.viewBuckets.find(x=>x.weekKey===key);
  if(b)b.views+=views;else state.viewBuckets.push({weekKey:key,views});
  state.viewBuckets=state.viewBuckets.filter(x=>key-x.weekKey<8);
  state.totalViews+=views;
}
/** FYP test waves: small test audience, watch-through earns the next wave.
 *  Followers only seed a capped first push — a star flops, a nobody explodes. */
export function fypWaves(quality:number,watchThrough:number,followers:number,
  rng:()=>number,opts:{shadowban?:boolean;trendBoost?:number}={}){
  const q=clamp(quality,0,100)/100, wt=clamp(watchThrough,0,100)/100;
  const score=q*0.45+wt*0.55+(opts.trendBoost||0);
  let wave=Math.floor(200+rng()*300+Math.min(followers*0.04,25000)*(0.2+score*0.9)); // followers only show up for a good hook
  if(opts.shadowban)wave=Math.max(20,Math.floor(wave*0.08));
  const waves=[wave];let views=wave;
  const sizes=[5,5,4,4,3,3]; // expansion multipliers per wave
  for(const m of sizes){
    const passP=clamp((score-0.45)*1.9,0.01,0.92)*(opts.shadowban?0.15:1);
    if(rng()>passP)break;
    wave=Math.floor(wave*m*(0.7+rng()*0.7));
    waves.push(wave);views+=wave;
    if(views>40_000_000)break;
  }
  const likes=Math.floor(views*(0.05+score*0.11)*(0.8+rng()*0.4));
  const comments=Math.floor(views*(0.002+score*0.008)*(0.7+rng()*0.6));
  const shares=Math.floor(views*(0.003+score*0.012)*(0.7+rng()*0.6));
  const saves=Math.floor(views*(0.002+score*0.01)*(0.7+rng()*0.6));
  // Weak loyalty: viral views convert poorly to followers.
  const followerGain=Math.floor(views*(0.0008+score*0.003)*(0.7+rng()*0.6));
  return {views,waves,likes,comments,shares,saves,followerGain,score:Math.round(score*100)};
}
/** Trend timing: early = boost, peak = small, late = cringe penalty. */
export function trendBoost(trend:TtTrend|undefined){
  if(!trend)return{boost:0,label:'no trend'};
  if(trend.ageWeeks<=1)return{boost:0.14,label:'early on the trend — FYP boost'};
  if(trend.ageWeeks===2)return{boost:0.05,label:'trend at peak — small boost'};
  return{boost:-0.12,label:'late to the trend — cringe penalty'};
}
/** Duet/stitch reach scales with the duetting creator's size. */
export function duetReach(creatorFollowers:number,quality:number,rng:()=>number){
  const views=Math.floor(creatorFollowers*clamp(0.12+quality/220,0.05,0.65)*(0.8+rng()*0.4));
  return {views,followerGain:Math.floor(views*0.0025*(0.7+rng()*0.6))};
}
/** Creativity Program: honest gate + RPM + tax math. */
export function calcTtPayout(qualifiedViews:number,followers:number,views30:number){
  if(followers<TT_CREATIVITY_FOLLOWERS_GATE||views30<TT_CREATIVITY_VIEWS30_GATE)
    return {gross:0,tax:0,net:0,eligible:false,
      reason:`Creativity Program needs ${fmtNum(TT_CREATIVITY_FOLLOWERS_GATE)} followers (you: ${fmtNum(followers)}) + ${fmtNum(TT_CREATIVITY_VIEWS30_GATE)} views in 30 days (you: ${fmtNum(views30)}). Only ${TT_CREATIVITY_MIN_SEC}s+ videos earn. No fake payout before the gate.`};
  const gross=Math.round(qualifiedViews/1000*TT_RPM);
  const tax=Math.round(gross*TT_TAX_PCT);
  return {gross,tax,net:gross-tax,eligible:true,
    reason:`${fmtNum(qualifiedViews)} qualified views x $${TT_RPM} RPM = $${gross.toLocaleString()} gross, 20% creator tax at payout, $${(gross-tax).toLocaleString()} net to TikTok Bank -> bank line.`};
}
/** Brand/shop price from REAL recent views, never follower count alone. */
export function brandPrice(recentViews:number,engagementRate:number,adFatigue:number){
  const base=recentViews/1000*18*(0.6+engagementRate*8);
  return Math.max(0,Math.round(base*(1-clamp(adFatigue,0,80)/160)));
}
const CAPTIONS:Record<string,string[]>={
  PREMIERE:['premiere night for {movie} — full fit check in comments 🎬','{movie} premiere POV: nervous, grateful, no spoilers'],
  AWARD_WIN:['we actually did it 🏆 {movie}','award night dump — {movie} team forever'],
  AWARD_LOSS:['no trophy for {movie}. we move. thank you for watching anyway','snubbed but make it fashion. {movie} forever'],
  BOX_OFFICE:['{movie} at {gross}?? you lot are unreal','box office update: {movie} {gross} and climbing'],
  HIT:['{movie} is a HIT and the edits are already better than the trailer 🔥','{gross}. {movie}. speechless.'],
  FLOP:['{movie} numbers are what they are. honest era.','rough weekend for {movie} — reading every comment'],
  REVIEW:['critics gave {movie} {critic}%. your turn in the comments','{critic}% for {movie} — agree or robbery?'],
  SCANDAL:['addressing it here first. full story, no cuts.','you will see clips out of context. here is the context.'],
  CASTING:['signed ✍️ next role: {movie}','casting news before the trades get it: {movie}'],
  SET:['set diaries: {movie} day one 🎥','filming {movie} — 6am call time chronicles'],
  TRAILER:['{movie} trailer is OUT. duet your reaction','trailer drop — stitch this with your first watch'],
  MILESTONE:['{subs} followers. the FYP brought you, stay for the movies'],
};
const COMMENTS:Record<string,string[]>={
  FAN:['the algorithm finally did something right','here before this blows up, screenshot this','editors are about to eat with this footage','day one fan, this is OUR moment','the watch-through on this is insane, replayed 4 times'],
  HATER:['star flop era is real','followers carried, FYP said no','this popped up and I still scrolled','ratio incoming watch'],
  NEUTRAL:['came from FYP, staying for the comments','wait the quality actually ate','part 2 when??','the sound choice is perfect for this'],
  WAR_YOURS:['our fave clears yours and the views prove it','drag them, we ride at dawn','your fave could never pull these numbers'],
  WAR_RIVAL:['flop behaviour, our fave would never','views bought, talent not included','come back when you have a real hit'],
};
function makeComments(state:TtRealisticState,count:number,positive:boolean,war:boolean,rng:()=>number):TtComment[]{
  const n=clamp(Math.floor(count/4000),count>0?2:0,8);
  const out:TtComment[]=[];
  for(let i=0;i<n;i++){
    const side:TtComment['side']=war?(i%2===0?'YOURS':'RIVAL'):'NEUTRAL';
    const pool=war?(side==='YOURS'?COMMENTS.WAR_YOURS:COMMENTS.WAR_RIVAL)
      :positive?(i%3===2?COMMENTS.NEUTRAL:COMMENTS.FAN):(i%2?COMMENTS.HATER:COMMENTS.NEUTRAL);
    const text=pickNonRepetitive(pool,state.commentHistory.slice(-25),rng);
    state.commentHistory.push(text);
    const authorFollowers=Math.floor(Math.pow(rng(),2.2)*2_000_000)+12;
    out.push({id:`ttc_${state.feed.length}_${i}_${Math.floor(rng()*9999)}`,
      author:`@${side==='RIVAL'?'rivalstan':'fan'}${Math.floor(rng()*900+100)}`,
      authorFollowers,text,side,
      likes:Math.floor(authorFollowers*0.02*rng())+Math.floor(rng()*40)});
  }
  return out.sort((a,b)=>b.likes-a.likes);
}
function captionFor(ev:TtEvent,subs:number,history:string[],rng:()=>number){
  const pool=(CAPTIONS[ev.type]||CAPTIONS.PREMIERE).map(c=>c
    .replace('{movie}',ev.movieTitle||'the film')
    .replace('{gross}',ev.gross?`$${fmtNum(ev.gross)}`:'numbers pending')
    .replace('{critic}',ev.criticScore?String(ev.criticScore):'—')
    .replace('{subs}',fmtNum(subs)));
  return pickNonRepetitive(pool,history,rng);
}
function buildVideo(state:TtRealisticState,input:{
  kind:TtVideoKind;creatorId:string;creatorName:string;handle:string;avatar:string;
  caption:string;week:number;year:number;durationSec:number;quality:number;watchThrough:number;
  followers:number;isPlayer:boolean;eventType:TtEventType|'PLAYER';trendId?:string;
  controversial?:boolean;duetOf?:string;positive:boolean;war?:boolean;fixedViews?:number;
},rng:()=>number):TtVideo{
  const trend=state.trends.find(t=>t.id===input.trendId);
  const tb=trendBoost(trend);
  const fyp=fypWaves(input.quality,input.watchThrough,input.followers,rng,
    {shadowban:input.isPlayer&&state.shadowbanWeeks>0,trendBoost:tb.boost});
  const views=input.fixedViews??fyp.views;
  const scale=input.fixedViews?input.fixedViews/Math.max(1,fyp.views):1;
  const qualified=input.durationSec>=TT_CREATIVITY_MIN_SEC?Math.floor(views*0.72):0;
  const v:TtVideo={id:`ttv_${input.year}_${input.week}_${state.feed.length}_${Math.floor(rng()*999)}`,
    kind:input.kind,creatorId:input.creatorId,creatorName:input.creatorName,handle:input.handle,
    avatar:input.avatar,caption:input.caption,week:input.week,year:input.year,
    durationSec:input.durationSec,quality:Math.round(input.quality),
    watchThrough:Math.round(input.watchThrough),views,
    likes:Math.floor(fyp.likes*scale),commentsCount:Math.floor(fyp.comments*scale),
    shares:Math.floor(fyp.shares*scale),saves:Math.floor(fyp.saves*scale),
    waves:fyp.waves,isPlayer:input.isPlayer,eventType:input.eventType,trendId:input.trendId,
    qualifiedViews:qualified,comments:[],duetOf:input.duetOf,controversial:input.controversial};
  v.comments=makeComments(state,v.commentsCount,input.positive,!!input.war,rng);
  state.feed.unshift(v);
  if(input.isPlayer){recordViews(state,views,input.week,input.year);state.totalLikes+=v.likes;}
  return v;
}
export interface TtWeekInput{
  playerName:string;handle:string;ttFollowers:number;homepageFans:number;fameXp:number;
  week:number;year:number;events:TtEvent[];playerPosted:boolean;
}
export interface TtWeekResult{followerDelta:number;revenueUsd:number;qualifiedViews:number;lines:string[];notifications:TtNotification[]}
export function processTtWeek(state:TtRealisticState,input:TtWeekInput):TtWeekResult{
  const rng=seededRng(state.seed+input.week*7919+input.year*104729);
  const lines:string[]=[];const notifs:TtNotification[]=[];
  let delta=0,qualified=0;
  const notify=(kind:string,text:string)=>{const n={id:`ttn_${input.year}_${input.week}_${notifs.length}`,week:input.week,year:input.year,kind,text,read:false};notifs.push(n);state.notifications.unshift(n);};
  seedLivingTtFeed(state,input.week,input.year,8); // living FYP, always
  const posted=input.playerPosted||input.events.length>0;
  if(posted){state.consistencyStreak++;state.weeksSilent=0;}
  else{state.weeksSilent++;state.consistencyStreak=0;}
  if(state.shadowbanWeeks>0){state.shadowbanWeeks--;
    lines.push(`🚫 Shadowban: FYP reach throttled (${state.shadowbanWeeks}wk left). Appeal in the app.`);}
  // Trends age; a fresh one enters, old ones die. Platform reality, not player data.
  state.trends.forEach(t=>t.ageWeeks++);
  state.trends=state.trends.filter(t=>t.ageWeeks<=4);
  const fresh=TREND_POOL[Math.floor(rng()*TREND_POOL.length)];
  if(!state.trends.some(t=>t.name===fresh.name))
    state.trends.unshift({id:`trend_${input.year}_${input.week}`,...fresh,ageWeeks:0,uses:0,peakWeek:input.week});
  state.trends=state.trends.slice(0,5);
  state.adFatigue=Math.max(0,state.adFatigue-6);
  // Catalog tail: old player videos keep dripping FYP views.
  for(const v of state.feed.filter(x=>x.isPlayer).slice(0,10)){
    const drip=Math.floor(v.views*0.012*(0.5+rng()));
    if(drip>10){v.views+=drip;v.likes+=Math.floor(drip*0.08);
      if(v.durationSec>=TT_CREATIVITY_MIN_SEC)qualified+=Math.floor(drip*0.72);
      recordViews(state,drip,input.week,input.year);}
  }
  const warTrigger=input.events.some(e=>['AWARD_LOSS','SCANDAL','FLOP'].includes(e.type));
  if(input.ttFollowers>=TT_FAN_WAR_FOLLOWERS&&warTrigger&&!state.fanWarActive){
    state.fanWarActive=true;
    notify('FAN_WAR','⚔️ Fan war in the comments — your stans vs rival stans dragging each other. Manager can calm it or let it cook.');
  }
  for(const ev of input.events){
    // Your video about the real event — FYP decides, followers don't save a flop.
    const quality=clamp(52+ev.magnitude*11+(ev.positive?8:-4)+rng()*22,15,97);
    const watch=clamp(quality*0.9+rng()*18-6,10,98);
    const caption=captionFor(ev,input.ttFollowers,state.textHistory,rng);
    if(!(isTooSimilar(caption,state.textHistory)&&state.textHistory.length>3)){
      state.textHistory.push(caption);
      const v=buildVideo(state,{kind:'PLAYER',creatorId:'player',creatorName:input.playerName,
        handle:input.handle,avatar:A('player.svg'),caption,week:input.week,year:input.year,
        durationSec:ev.type==='SCANDAL'?95:75,quality,watchThrough:watch,
        followers:input.ttFollowers,isPlayer:true,eventType:ev.type,positive:ev.positive,
        war:state.fanWarActive,controversial:ev.type==='SCANDAL'},rng);
      qualified+=v.qualifiedViews;
      const gain=Math.floor(v.views*0.0018*(ev.positive?1:0.15)); // scandal views don't convert
      delta+=gain;
      lines.push(v.views>=500_000
        ?`📱 FYP EXPLODED: ${fmtNum(v.views)} views (${v.waves.length} waves), +${fmtNum(gain)} followers. Viral, weak loyalty — most just scrolled on.`
        :`📱 Posted: ${fmtNum(v.views)} views (${v.waves.length} FYP wave${v.waves.length>1?'s':''}), watch-through ${v.watchThrough}%. ${v.views<5000?'FYP said no — followers do not save a flop here.':''}`);
      if(v.views>=1_000_000)notify('VIRAL',`🔥 ${fmtNum(v.views)} views! FYP wave ${v.waves.length} cleared. Comments are feral.`);
      // Big creator duet/stitch on a real breakout.
      if(ev.positive&&v.views>=250_000){
        const big=state.creators.filter(c=>c.followers>=2_000_000&&c.kind!=='HATER')
          .sort((a,b)=>b.followers-a.followers)[Math.floor(rng()*3)];
        if(big&&rng()<0.75){
          const reach=duetReach(big.followers,quality,rng);
          big.duetsYou++;delta+=reach.followerGain;
          const dv=buildVideo(state,{kind:rng()<0.5?'DUET':'STITCH',creatorId:big.id,
            creatorName:big.name,handle:big.handle,avatar:big.avatar,
            caption:`duetting ${input.handle} — ${ev.movieTitle||'this'} era is real`,
            week:input.week,year:input.year,durationSec:45,quality:quality+5,watchThrough:watch,
            followers:big.followers,isPlayer:false,eventType:ev.type,positive:true,
            duetOf:v.id,fixedViews:reach.views},rng);
          notify('DUET',`🎭 ${big.name} (${fmtNum(big.followers)} followers) duetted you — ${fmtNum(dv.views)} views, +${fmtNum(reach.followerGain)} followers.`);
          lines.push(`🎭 Duet by ${big.name}: ${fmtNum(dv.views)} views.`);
        }
      }
    }
    // NPC coverage: edits/fancams, critics, gossip — event-only, size-scaled.
    const cover=state.creators.filter(c=>
      ev.type==='SCANDAL'?['GOSSIP','HATER','CRITIC'].includes(c.kind)
      :ev.type==='BOX_OFFICE'||ev.type==='HIT'||ev.type==='FLOP'?['NEWS','CRITIC','EDITOR'].includes(c.kind)
      :['EDITOR','STUDIO','FAN','ACTOR'].includes(c.kind));
    for(const c of cover){
      const notice=input.ttFollowers<1000&&ev.magnitude<2
        ?(c.loyalty>90?0.5:c.followers>2_000_000?0.04:0.12)
        :clamp(0.22+ev.magnitude*0.2+(c.loyalty>50?0.3:0),0,0.95);
      if(rng()>notice)continue;
      const isEdit=c.kind==='EDITOR'||c.kind==='FAN';
      const text=pickNonRepetitive(isEdit?[
        `${ev.movieTitle||'the film'} edit — this scene lives in my head rent free`,
        `fancam: ${input.playerName} in ${ev.movieTitle||'the film'} era`,
        `POV: ${ev.movieTitle||'the film'} just changed your brain chemistry`,
      ]:[
        `${ev.movieTitle||'the film'}: ${ev.gross?`$${fmtNum(ev.gross)} worldwide`:'what we know'} in 60 seconds`,
        ev.positive?`${input.playerName} momentum is actually real rn`:`${input.playerName} rough week — timeline explained`,
        `${ev.movieTitle||'the film'} review: ${ev.criticScore?ev.criticScore+'%':'no spoilers'}`,
      ],state.textHistory.slice(-20),rng);
      state.textHistory.push(text);
      const nv=buildVideo(state,{kind:isEdit?'EDIT':'NPC',creatorId:c.id,creatorName:c.name,
        handle:c.handle,avatar:c.avatar,caption:text,week:input.week,year:input.year,
        durationSec:isEdit?28:62,quality:clamp(55+ev.magnitude*9+rng()*25,20,97),
        watchThrough:clamp(55+rng()*35,20,97),followers:c.followers,isPlayer:false,
        eventType:ev.type,positive:ev.positive,war:state.fanWarActive},rng);
      c.followers+=Math.floor(nv.views*0.0015);
      c.memory.push(`${ev.type} wk${input.week}`);c.memory=c.memory.slice(-6);
      if(isEdit&&nv.views>=100_000){
        state.movieBuzz+=Math.floor(nv.views/50000);
        if(ev.positive)delta+=Math.floor(nv.views*0.0006);
        lines.push(`✂️ Fan edit by ${c.name} hit ${fmtNum(nv.views)} views — movie buzz up, a few scrollers followed you.`);
      }
    }
    if(ev.type==='SCANDAL'){
      const drop=Math.floor(input.ttFollowers*(0.02+rng()*0.025)); // weak loyalty: bigger % drop than Telegram
      delta-=drop;lines.push(`📱 Scandal: −${fmtNum(drop)} followers. TikTok loyalty is thin.`);
      if(rng()<0.45&&state.shadowbanWeeks===0){
        state.shadowbanWeeks=2;state.strikes++;
        notify('STRIKE',`⚠️ Strike ${state.strikes}/3 + shadowban 2 weeks for the scandal video. Appeal or wait it out.`);
      }
    }
    if(ev.type==='AWARD_WIN')delta+=Math.floor(input.ttFollowers*0.008+50);
  }
  // Brand/shop offer priced from real recent views.
  const recent=viewsLast30(state,input.week,input.year);
  if(!state.brandDeal&&recent>=50_000&&rng()<0.6){
    const myVideos=state.feed.filter(v=>v.isPlayer);
    const eng=myVideos.length?myVideos.reduce((a,v)=>a+v.likes/Math.max(1,v.views),0)/myVideos.length:0.06;
    const price=brandPrice(recent,eng,state.adFatigue);
    if(price>=100){
      state.brandDeal={id:`deal_${input.year}_${input.week}`,brand:'Lumiere Beauty',price,
        basedOnViews:recent,status:'OFFERED',week:input.week,year:input.year};
      notify('BRAND',`🛍️ Shop/brand offer: $${price.toLocaleString()} priced from your real ${fmtNum(recent)} views/30d — not your follower count.`);
    }
  }
  if(!posted&&input.ttFollowers>1000){
    const drop=Math.floor(input.ttFollowers*(0.006+state.weeksSilent*0.003));
    delta-=drop;lines.push(`📱 Silent ${state.weeksSilent}wk — −${fmtNum(drop)} followers drifted to the next FYP.`);
  }
  for(const m of[1000,10000,100000,500000,1000000,10000000]){
    if(input.ttFollowers+delta>=m&&!state.milestonesHit.includes(m)){
      state.milestonesHit.push(m);
      notify('MILESTONE',`🎉 ${fmtNum(m)} TikTok followers — separate from every platform, earned on the FYP.`);
    }
  }
  const payout=calcTtPayout(qualified,input.ttFollowers+delta,recent);
  state.feed=state.feed.slice(0,90);state.notifications=state.notifications.slice(0,40);
  state.commentHistory=state.commentHistory.slice(-120);
  if(delta!==0)state.followerHistory.unshift({week:input.week,year:input.year,
    followers:Math.max(0,input.ttFollowers+delta),delta,
    reason:input.events.map(e=>e.type).join(',')||'quiet'});
  return {followerDelta:delta,revenueUsd:payout.eligible?payout.gross:0,
    qualifiedViews:qualified,lines,notifications:notifs};
}
/** Player uploads a video: hook quality + watch-through + trend timing. */
export function playerPostTt(state:TtRealisticState,input:{
  caption:string;followers:number;week:number;year:number;playerName:string;handle:string;
  durationSec?:number;quality?:number;trendId?:string;controversial?:boolean;
}){
  const rng=seededRng(state.seed+input.week*1049+input.caption.length*31+input.followers%997);
  const trend=state.trends.find(t=>t.id===input.trendId);
  const tb=trendBoost(trend);
  if(trend)trend.uses++;
  const quality=clamp((input.quality??58)+rng()*24-8+(tb.boost>0?6:tb.boost<0?-8:0),8,98);
  const watch=clamp(quality*0.92+rng()*16-5,8,98);
  const v=buildVideo(state,{kind:trend?'TREND':'PLAYER',creatorId:'player',
    creatorName:input.playerName,handle:input.handle,avatar:A('player.svg'),
    caption:input.caption,week:input.week,year:input.year,
    durationSec:input.durationSec??75,quality,watchThrough:watch,
    followers:input.followers,isPlayer:true,eventType:'PLAYER',trendId:input.trendId,
    positive:true,controversial:input.controversial},rng);
  state.textHistory.push(input.caption);
  state.consistencyStreak++;state.weeksSilent=0;
  let strikeNote='';
  if(input.controversial&&rng()<0.5){
    state.strikes++;state.shadowbanWeeks=Math.max(state.shadowbanWeeks,2);
    strikeNote=` ⚠️ Strike ${state.strikes}/3 + shadowban — controversial videos carry real risk.`;
  }
  const gain=Math.floor(v.views*0.0018);
  const payout=calcTtPayout(v.qualifiedViews,input.followers+gain,viewsLast30(state,input.week,input.year));
  return {success:true,video:v,views:v.views,waves:v.waves.length,watchThrough:v.watchThrough,
    followerGain:gain,revenueUsd:payout.eligible?payout.gross:0,qualifiedViews:v.qualifiedViews,
    message:(v.views>=500_000?`🔥 FYP EXPLODED: ${fmtNum(v.views)} views, ${v.waves.length} waves, +${fmtNum(gain)} followers.`
      :v.views<5000?`📱 ${fmtNum(v.views)} views — FYP test wave said no (watch-through ${v.watchThrough}%). Followers don't save a flop.`
      :`📱 ${fmtNum(v.views)} views across ${v.waves.length} FYP waves, watch-through ${v.watchThrough}%, +${fmtNum(gain)} followers.`)
      +(trend?` Trend: ${tb.label}.`:'')
      +(v.durationSec<TT_CREATIVITY_MIN_SEC?` Under ${TT_CREATIVITY_MIN_SEC}s = no Creativity revenue.`:'')
      +strikeNote};
}
export function likeVideoTt(state:TtRealisticState,videoId:string){
  const v=state.feed.find(x=>x.id===videoId);
  if(!v)return{success:false,message:'Video not found.'};
  v.likes++;return{success:true,message:'Liked ❤️'};
}
export function commentTt(state:TtRealisticState,videoId:string,text:string){
  const v=state.feed.find(x=>x.id===videoId);
  if(!v)return{success:false,message:'Video not found.'};
  v.comments.unshift({id:`ttpc_${v.id}_${v.comments.length}`,author:'@you',
    authorFollowers:0,text,likes:0,side:'YOURS'});
  v.commentsCount++;
  return{success:true,message:'Comment posted. The FYP is watching engagement.'};
}
/** Live: concurrent from followers + FYP discovery, gifts scale with gifters. */
export function hostLiveTt(state:TtRealisticState,followers:number,week:number,year:number,
  battleOpponent?:TtNpcCreator):TtLiveResult&{message:string}{
  const rng=seededRng(state.seed+week*331+followers%991);
  if(state.strikes>=3)return{concurrent:0,diamonds:0,revenueUsd:0,gifters:0,topGifter:'—',
    message:'🚫 Live suspended — 3 strikes. Appeal to restore.'};
  const concurrent=Math.floor(followers*(0.008+rng()*0.02)+rng()*300*(state.shadowbanWeeks>0?0.2:1));
  const gifters=Math.floor(concurrent*(0.02+rng()*0.05));
  // Whale gifters scale with audience size — big live, big diamonds.
  const diamonds=Math.floor(gifters*(8+rng()*40)*(1+Math.log10(Math.max(10,concurrent))/3));
  const revenueUsd=Math.round(diamonds*TT_DIAMOND_USD);
  let battle:TtLiveResult['battle'];
  if(battleOpponent){
    const score=Math.floor(concurrent*(0.5+rng())+diamonds/10);
    const oppScore=Math.floor(battleOpponent.followers*0.01*(0.5+rng()));
    battle={opponent:battleOpponent.name,won:score>oppScore,score,oppScore};
  }
  const clip=buildVideo(state,{kind:'LIVE_CLIP',creatorId:'player',creatorName:'You',
    handle:'@you',avatar:A('player.svg'),caption:'live highlights — gifts went crazy 🎁',
    week,year,durationSec:65,quality:clamp(50+concurrent/500,20,95),
    watchThrough:clamp(45+rng()*35,20,95),followers,isPlayer:true,
    eventType:'PLAYER',positive:true},rng);
  void clip;
  return {concurrent,diamonds,revenueUsd,gifters,
    topGifter:gifters>0?`@${['whale','giftking','diamondrose','bigspender'][Math.floor(rng()*4)]}${Math.floor(rng()*90+10)}`:'—',
    battle,
    message:`🎙️ Live: ${fmtNum(concurrent)} watching, ${fmtNum(gifters)} gifters, ${fmtNum(diamonds)} diamonds = $${revenueUsd.toLocaleString()} gross to TikTok Bank (20% tax at payout).`
      +(battle?` Battle vs ${battle.opponent}: ${battle.won?'WON 🏆':'lost'} ${fmtNum(battle.score)}–${fmtNum(battle.oppScore)}.`:'')};
}
export function respondBrandDeal(state:TtRealisticState,accept:boolean,week:number,year:number,playerName='You',handle='@you',followers=0){
  const deal=state.brandDeal;
  if(!deal||deal.status!=='OFFERED')return{success:false,revenueUsd:0,followerDelta:0,message:'No brand offer waiting.'};
  if(!accept){deal.status='DECLINED';state.brandDeal=null;
    return{success:true,revenueUsd:0,followerDelta:0,message:'Declined. Audience stays clean, price may rise with views.'};}
  deal.status='ACCEPTED';state.brandDeal=null;state.manager.dealsClosed++;
  state.adFatigue=clamp(state.adFatigue+22,0,100);
  const rng=seededRng(state.seed+week*613+deal.price);
  const v=buildVideo(state,{kind:'SHOP',creatorId:'player',creatorName:playerName,handle,
    avatar:A('player.svg'),caption:`shop with me 🛍️ ${deal.brand} link below #ad`,
    week,year,durationSec:70,quality:55,watchThrough:48,followers,isPlayer:true,
    eventType:'PLAYER',positive:true},rng);
  const drop=state.adFatigue>60?Math.floor(followers*0.004):0;
  return{success:true,revenueUsd:deal.price,followerDelta:-drop,video:v,
    message:`🛍️ Brand deal accepted: $${deal.price.toLocaleString()} gross to TikTok Bank (priced from ${fmtNum(deal.basedOnViews)} real views). Ad fatigue ${state.adFatigue}%${drop?` — −${fmtNum(drop)} followers tired of ads`:''}.`};
}
export function appealShadowban(state:TtRealisticState){
  if(state.shadowbanWeeks<=0&&state.strikes===0)
    return{success:false,message:'No shadowban or strikes to appeal.'};
  const rng=seededRng(state.seed+state.strikes*97+state.manager.level*13);
  const winP=clamp(0.35+state.manager.level*0.14,0.35,0.9);
  if(rng()<winP){state.shadowbanWeeks=0;state.strikes=Math.max(0,state.strikes-1);
    state.manager.appealsWon++;
    return{success:true,message:`✅ Appeal won — shadowban lifted, strikes now ${state.strikes}/3. Manager level matters.`};}
  return{success:true,message:'❌ Appeal denied. Shadowban stands — post clean, wait it out, upgrade manager.'};
}
export function calmFanWarTt(state:TtRealisticState,action:'MODERATE'|'LET_COOK',followers:number){
  if(!state.fanWarActive)return{success:false,followerDelta:0,message:'No fan war active.'};
  state.fanWarActive=false;state.manager.warsCalmed++;
  if(action==='MODERATE')
    return{success:true,followerDelta:0,message:'🛡️ Comments moderated, war calmed. Brands notice clean comment sections.'};
  const gained=Math.floor(followers*0.004);
  return{success:true,followerDelta:gained,message:`🔥 Let them cook — your stans won the comment war, +${fmtNum(gained)} followers. Risky, paid off.`};
}
/** Writer = trend hunter / hook smith, NOT X clapbacks or TG channel voice. */
export function ensureTtWriter(state:TtRealisticState,writerId:string,specialty:string,tier:number):TtWriterState{
  if(!state.writer||state.writer.writerId!==writerId){
    const personality:TtWriterState['personality']=
      specialty.includes('Meme')||specialty.includes('Comedy')?'TREND_HUNTER'
      :specialty.includes('Gossip')?'HOOK_SMITH'
      :tier>=3?'EDIT_BRAIN':'SAFE_BRAND';
    state.writer={writerId,personality,voiceLearned:0,postsWritten:0,history:[],hotStreak:0};
  }
  return state.writer;
}
export function ttWriterPost(state:TtRealisticState,followers:number,movieTitle:string|undefined,
  week:number,year:number,playerName='You',handle='@you'){
  const w=state.writer||ensureTtWriter(state,'tt_writer','Film',1);
  const rng=seededRng(state.seed+week*887+w.postsWritten*17);
  const trend=w.personality==='TREND_HUNTER'
    ?[...state.trends].sort((a,b)=>a.ageWeeks-b.ageWeeks)[0]:undefined;
  const drafts:Record<TtWriterState['personality'],string[]>={
    TREND_HUNTER:[`POV: ${movieTitle||'the film'} era but make it a transition 🔥`,`jumping on this sound before it dies — ${movieTitle||'set'} edition`],
    HOOK_SMITH:[`nobody talks about this ${movieTitle||'film'} scene and it shows`,`watch till the end — ${movieTitle||'the film'} plot twist energy`],
    EDIT_BRAIN:[`${movieTitle||'the film'} edit — beat drop at 0:07, trust`,`colour grade breakdown: how ${movieTitle||'the film'} got THAT look`],
    SAFE_BRAND:[`grateful for every view on ${movieTitle||'the film'} 🙏 new video Friday`,`clean, brand-safe, still fun — ${movieTitle||'set'} diaries`],
  };
  const caption=pickNonRepetitive(drafts[w.personality],w.history.slice(-20),rng);
  w.history.push(caption);w.postsWritten++;w.voiceLearned=clamp(w.voiceLearned+4,0,100);
  const tierBoost=w.personality==='SAFE_BRAND'?4:10;
  const res=playerPostTt(state,{caption,followers,week,year,playerName,handle,
    durationSec:78,quality:58+tierBoost+w.voiceLearned*0.12,trendId:trend?.id});
  if(res.views>=250_000)w.hotStreak++;else w.hotStreak=0;
  return {caption,personality:w.personality,views:res.views,followerGain:res.followerGain,
    revenueUsd:res.revenueUsd,hotStreak:w.hotStreak,
    note:`${w.personality} writer: hook + watch-through + ${trend?'early trend timing':'no trend'} = ${fmtNum(res.views)} FYP views. Reach earned, never follower-invented.${w.hotStreak>=2?` Hot streak x${w.hotStreak} 🔥`:''}`};
}
