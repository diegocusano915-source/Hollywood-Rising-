/**
 * YOUTUBE SLOW-BURN ENGINE (Hollywood Rising) — long-form + algorithm + money.
 * Peter's rules: SLOW BURN like real YouTube. Nobody videos get 12-200 views,
 * subs trickle, catalog compounds, breakout is rare and CAUSED by a real
 * event. Exact YPP: 1,000 subs + 4,000 watch hours/12mo OR 10M Shorts
 * views/90d. Subs are their OWN number (≠ homepage/X/IG), can DROP.
 * NPC channels upload their own videos weekly (living world); player
 * growth stays slow-burn and event-caused. Fictional channels/brands,
 * generated assets in public/assets/youtube/. Pure + seeded RNG.
 */
import { seededRng, pickNonRepetitive, isTooSimilar, fmtNum } from './twitterRealisticService';
import { livingText, livingComment, shuffled, NPC_FILMS, pick } from './livingNpcWorld';
export { fmtNum };
const clamp = (v:number,lo:number,hi:number)=>Math.max(lo,Math.min(hi,v));
const A = (f:string)=>`/assets/youtube/${f}`;
export const YT_THUMBS = { vlog:A('thumb-vlog.svg'), set:A('thumb-set.svg'), qa:A('thumb-qa.svg'),
  trailer:A('thumb-trailer.svg'), award:A('thumb-award.svg'), live:A('thumb-live.svg'), shorts:A('thumb-shorts.svg') };

/** Exact YouTube Partner Program thresholds (Peter approved). */
export const YPP = { minSubs:1000, watchHours12mo:4000, shortsViews90d:10_000_000 } as const;
export function yppEligibility(subs:number, watchHours12mo:number, shortsViews90d:number) {
  const longPath = subs>=YPP.minSubs && watchHours12mo>=YPP.watchHours12mo;
  const shortsPath = subs>=YPP.minSubs && shortsViews90d>=YPP.shortsViews90d;
  return { eligible: longPath||shortsPath, longPath, shortsPath,
    subsPct: clamp(subs/YPP.minSubs,0,1), watchPct: clamp(watchHours12mo/YPP.watchHours12mo,0,1),
    shortsPct: clamp(shortsViews90d/YPP.shortsViews90d,0,1) };
}
/** Milestones: celebrations at every rung; Play Buttons at the real tiers. */
export const YT_MILESTONES = [
  { subs:1_000, label:'1K', award:'First 1,000 — YPP door unlocks', playButton:null as string|null, icon:A('play-bronze.svg') },
  { subs:10_000, label:'10K', award:'10K Creator Celebration', playButton:null, icon:A('play-bronze.svg') },
  { subs:100_000, label:'100K', award:'Silver Play Button', playButton:'Silver', icon:A('play-silver.svg') },
  { subs:500_000, label:'500K', award:'Half-Million Celebration', playButton:null, icon:A('play-silver.svg') },
  { subs:1_000_000, label:'1M', award:'Gold Play Button', playButton:'Gold', icon:A('play-gold.svg') },
  { subs:10_000_000, label:'10M', award:'Diamond Play Button', playButton:'Diamond', icon:A('play-diamond.svg') },
  { subs:50_000_000, label:'50M', award:'Ruby Play Button', playButton:'Ruby', icon:A('play-ruby.svg') },
  { subs:100_000_000, label:'100M', award:'Red Diamond Play Button', playButton:'Red Diamond', icon:A('play-red-diamond.svg') },
] as const;
export function newMilestones(prevSubs:number, newSubs:number, hit:number[]) {
  return YT_MILESTONES.filter(m=>prevSubs<m.subs && newSubs>=m.subs && !hit.includes(m.subs));
}
export function nextMilestone(subs:number){ return YT_MILESTONES.find(m=>subs<m.subs) || null; }

export type YtNpcKind='REVIEWER'|'DRAMA'|'FAN_EDIT'|'STUDIO'|'ACTOR'|'INTERVIEW'|'NEWS'|'STAN'|'HATER';
export interface YtNpc { id:string; name:string; handle:string; avatar:string; kind:YtNpcKind;
  subs:number; loyalty:number; taste:string; memory:string[]; verified:boolean }
export type YtEventType='NPC_LIFE'|'SET'|'PREMIERE'|'AWARD_WIN'|'AWARD_LOSS'|'BOX_OFFICE'|'HIT'|'FLOP'|'REVIEW'|'SCANDAL'|'CASTING'|'MILESTONE'|'COMEBACK';
export interface YtEvent { type:YtEventType; movieTitle?:string; gross?:number; criticScore?:number;
  detail?:string; rivalName?:string; rivalSubs?:number; magnitude:number; positive:boolean }
export interface YtNpcVideo { id:string; channelId:string; channelName:string; handle:string; avatar:string;
  channelSubs:number; kind:YtNpcKind; title:string; thumb:string; views:number; likes:number;
  commentsCount:number; week:number; year:number; eventType:YtEventType; aboutPlayer:boolean }
export interface YtComment { id:string; videoId:string; authorId:string; authorName:string; handle:string;
  avatar:string; authorSubs:number; text:string; likes:number; pinned:boolean; hearted:boolean;
  week:number; fanWarSide?:'PLAYER'|'RIVAL' }
export interface YtShort { id:string; title:string; views:number; likes:number; subsGained:number;
  week:number; year:number; exploded:boolean }
export interface YtCelebration { subs:number; label:string; award:string; playButton:string|null;
  icon:string; week:number; year:number; reactions:string[] }
export interface YtNotification { id:string; week:number; year:number; kind:string; text:string; read:boolean }
export interface YtSlowBurnState {
  version:1; npcs:YtNpc[]; feed:YtNpcVideo[]; comments:Record<string,YtComment[]>;
  notifications:YtNotification[]; shorts:YtShort[]; celebrations:YtCelebration[];
  milestonesHit:number[]; titleHistory:string[]; commentHistory:string[];
  /** rolling buckets by absolute week (year*52+week) for exact YPP windows */
  watchBuckets:Array<{absWeek:number;watchHours:number;shortsViews:number}>;
  demonetizedWeeks:number; lastUploadAbsWeek:number; silenceWeeks:number;
  lastMovieKey:string; lastAwardsWon:number; seed:number; liveCount:number;
  subHistory:Array<{week:number;year:number;subs:number;delta:number;reason:string}>;
}
export function seedYtNpcs():YtNpc[] {
  const b:Array<Partial<YtNpc>&Pick<YtNpc,'id'|'name'|'handle'|'kind'|'subs'|'taste'|'avatar'>>=[
    {id:'silverpeak_yt',name:'Silver Peak Studios',handle:'@silverpeak',kind:'STUDIO',subs:14_200_000,taste:'trailers',avatar:A('npc-studio.svg'),verified:true},
    {id:'novastream_yt',name:'NovaStream',handle:'@novastream',kind:'STUDIO',subs:22_800_000,taste:'premieres',avatar:A('npc-streamer.svg'),verified:true},
    {id:'warnerbros_yt',name:'Warner Bros Studios',handle:'@warnerbros',kind:'STUDIO',subs:12_400_000,taste:'franchise trailers',avatar:A('npc-studio.svg'),verified:true},
    {id:'universalpics_yt',name:'Universal Pictures',handle:'@universalpics',kind:'STUDIO',subs:11_100_000,taste:'blockbuster trailers',avatar:A('npc-streamer.svg'),verified:true},
    {id:'framebyframe',name:'Frame by Frame',handle:'@framebyframe',kind:'REVIEWER',subs:1_450_000,taste:'prestige drama',avatar:A('npc-reviewer-f.svg'),verified:true},
    {id:'thehotseat',name:'The Hot Seat',handle:'@thehotseat',kind:'INTERVIEW',subs:2_100_000,taste:'interviews',avatar:A('npc-interviewer-m.svg'),verified:true},
    {id:'teaspill',name:'Tea Spill Daily',handle:'@teaspilldaily',kind:'DRAMA',subs:940_000,taste:'scandal',avatar:A('npc-drama-f.svg')},
    {id:'dailyedits_yt',name:'daily edits',handle:'@dailyedits',kind:'FAN_EDIT',subs:820_000,taste:'fan edits',avatar:A('npc-fanedit-f.svg')},
    {id:'boxofficebrief',name:'Box Office Brief',handle:'@boxofficebrief',kind:'NEWS',subs:680_000,taste:'numbers',avatar:A('npc-news-m.svg'),verified:true},
    {id:'leomarchetti_yt',name:'Leo Marchetti',handle:'@leomarchetti',kind:'ACTOR',subs:4_700_000,taste:'set vlogs',avatar:A('npc-actor-m.svg'),verified:true},
    {id:'seraphina_yt',name:'Seraphina Sterling',handle:'@seraphinasterling',kind:'ACTOR',subs:9_300_000,taste:'red carpets',avatar:A('npc-actor-f.svg'),verified:true},
    {id:'smallreviewer',name:'Maya Watches Films',handle:'@mayawatches',kind:'REVIEWER',subs:3_400,taste:'indie film',avatar:A('npc-small-f.svg')},
    {id:'stan_yt',name:'your #1 stan',handle:'@dailyupdatesyt',kind:'STAN',subs:212,taste:'you',avatar:A('npc-stan-f.svg')},
    {id:'cinematruth_yt',name:'Cinema Truth',handle:'@cinematruth',kind:'HATER',subs:18_000,taste:'hating',avatar:A('npc-hater-m.svg')},
  ];
  return b.map(x=>({verified:false,loyalty:x.kind==='STAN'?90:x.kind==='HATER'?-70:0,memory:[],...x} as YtNpc));
}
export function createYtSlowBurnState(seed=20261222):YtSlowBurnState {
  const state:YtSlowBurnState={version:1,npcs:seedYtNpcs(),feed:[],comments:{},notifications:[],shorts:[],
    celebrations:[],milestonesHit:[],titleHistory:[],commentHistory:[],watchBuckets:[],
    demonetizedWeeks:0,lastUploadAbsWeek:0,silenceWeeks:0,lastMovieKey:'',lastAwardsWon:0,
    seed,liveCount:0,subHistory:[]};
  seedLivingYtFeed(state,1,2026);
  return state;
}
export function migrateYtSlowBurnState(raw:any):YtSlowBurnState {
  if(!raw||raw.version!==1||!Array.isArray(raw.npcs)) return createYtSlowBurnState();
  const fresh=createYtSlowBurnState(raw.seed);
  const npcs=raw.npcs.length?[...raw.npcs]:fresh.npcs;
  for(const n of fresh.npcs) if(!npcs.some((x:any)=>x.id===n.id)) npcs.push(n);
  const state={...fresh,...raw,npcs};
  if(!Array.isArray(state.feed)||state.feed.length===0){state.feed=[];state.comments=state.comments||{};seedLivingYtFeed(state,1,2026);}
  return state;
}
/** NPC channels upload weekly about their own work — trailers, reviews,
 *  interviews, edits, box-office briefs. Home feed is never empty;
 *  aboutPlayer stays false so player growth remains earned. */
export function seedLivingYtFeed(state:YtSlowBurnState,week:number,year:number,count=10):YtNpcVideo[]{
  const rng=seededRng(state.seed+year*104729+week*8191+state.feed.length*61);
  const authors=shuffled(state.npcs.filter(n=>n.kind!=='STAN'),rng).slice(0,count);
  const thumbs=Object.values(YT_THUMBS);
  const posts:YtNpcVideo[]=authors.map((npc,i)=>{
    const film=pick(NPC_FILMS,rng);
    const title=npc.kind==='STUDIO'?`${film} — Official Trailer`
      :npc.kind==='REVIEWER'?`${film} — the performance everyone will argue about`
      :npc.kind==='NEWS'?`${film} box office: the real numbers`
      :npc.kind==='INTERVIEW'?`The ${film} cast interview — uncut`
      :npc.kind==='ACTOR'?`My honest week filming ${film}`
      :livingText(npc.kind,npc.handle,rng,state.titleHistory);
    state.titleHistory.push(title);
    const views=Math.floor(npc.subs*clamp(0.09+rng()*0.35,0.03,0.7)*(0.7+rng()*0.6));
    const vid:YtNpcVideo={id:`ytlive_${year}_${week}_${npc.id}_${state.feed.length+i}`,
      channelId:npc.id,channelName:npc.name,handle:npc.handle,avatar:npc.avatar,channelSubs:npc.subs,
      kind:npc.kind,title,thumb:thumbs[i%thumbs.length],views,
      likes:Math.floor(views*(0.03+rng()*0.05)),commentsCount:Math.floor(views*0.008),
      week,year,eventType:'NPC_LIFE',aboutPlayer:false};
    npc.subs=Math.max(10,npc.subs+Math.floor(views*0.003*(rng()-0.3)));
    state.comments[vid.id]=shuffled(state.npcs.filter(n=>n.id!==npc.id),rng).slice(0,6).map((c,j)=>({
      id:`ytlc_${vid.id}_${j}`,videoId:vid.id,authorId:c.id,authorName:c.name,handle:c.handle,avatar:c.avatar,
      authorSubs:c.subs,text:livingComment(rng),likes:Math.floor(c.subs*0.004*rng()),
      pinned:c.verified&&c.subs>1_000_000,hearted:false,week}));
    return vid;
  });
  state.feed=[...posts,...state.feed].slice(0,80);
  return posts;
}
/** Rolling exact windows: watch hours last 52w, Shorts views last ~13w (90d). */
export function rollingYpp(state:YtSlowBurnState, absWeek:number){
  let watch=0, shorts=0;
  for(const b of state.watchBuckets){
    if(absWeek-b.absWeek<52) watch+=b.watchHours;
    if(absWeek-b.absWeek<13) shorts+=b.shortsViews;
  }
  return {watchHours12mo:Math.round(watch*10)/10, shortsViews90d:Math.floor(shorts)};
}
export function recordWatch(state:YtSlowBurnState, absWeek:number, watchHours:number, shortsViews=0){
  let b=state.watchBuckets.find(x=>x.absWeek===absWeek);
  if(!b){b={absWeek,watchHours:0,shortsViews:0};state.watchBuckets.push(b);}
  b.watchHours+=watchHours; b.shortsViews+=shortsViews;
  state.watchBuckets=state.watchBuckets.filter(x=>absWeek-x.absWeek<60);
}
/** RPM by content; demonetized/scandal = $0. No floor, no cap. */
export function rpmFor(category:string, demonetized=false):number{
  if(demonetized) return 0;
  return ({TRAILER:6.5,INTERVIEW:8,AWARD_SPEECH:7,BEHIND_SCENES:5.5,VLOG:4,LIVESTREAM:3.5,ANNOUNCEMENT:5,SHORTS:0.06} as any)[category]??4;
}
export function calcYtPayout(gross:number, monetized:boolean){
  if(!monetized) return {gross:0,tax:0,net:0,reason:'Not in YPP yet — 1,000 subs + 4,000 watch hours (12mo) OR 10M Shorts views (90d)'};
  const tax=Math.round(gross*0.2);
  return {gross,tax,net:gross-tax,reason:'20% creator tax withheld; clears 1-2 weeks as a bank transaction line'};
}
/**
 * THE SLOW BURN. Impressions = test audience from YOUR subs + small discovery.
 * Nobody (0-100 subs): ~150-2,500 impressions, CTR 3-9% => 12-200 views.
 * Expansion only when CTR+retention earn it. Fame helps a little, never skips.
 */
export function algorithmOutcome(input:{subs:number;titleQuality:number;thumbQuality:number;
  retention:number;weeksOld:number;eventBoost?:number;streak?:number;silenceWeeks?:number}, rng:()=>number){
  const subs=Math.max(0,input.subs);
  const testBase = subs<100 ? 150+rng()*900
    : subs<1000 ? 600+subs*2.2
    : subs<10000 ? 2800+subs*0.9
    : subs<100000 ? 12000+subs*0.55
    : subs<1000000 ? 67000+subs*0.38
    : 447000+subs*0.28;
  const ctr = clamp(0.02 + (input.titleQuality/100)*0.045 + (input.thumbQuality/100)*0.035 + (rng()-0.5)*0.015, 0.008, 0.16);
  const retention = clamp(input.retention,5,95);
  const earned = ctr>=0.07 && retention>=55 ? 1.8+ (ctr-0.07)*18 : ctr>=0.05&&retention>=45 ? 1.25 : 0.75;
  const ageMult = input.weeksOld===0?0.55:input.weeksOld===1?1:input.weeksOld===2?0.8:Math.pow(0.62,input.weeksOld-2);
  const streakMult = 1+Math.min(0.35,(input.streak||0)*0.04);
  const silenceMult = clamp(1-(input.silenceWeeks||0)*0.07,0.45,1);
  const impressions = Math.floor(testBase*earned*ageMult*streakMult*silenceMult*(input.eventBoost||1)*(0.8+rng()*0.4));
  let views = Math.floor(impressions*ctr);
  if(subs<100 && !input.eventBoost) views=clamp(views, views>0?8:0, 220); // nobody ceiling, real grind
  const subsGained = Math.floor(views*clamp(0.004+retention/100*0.012,0.004,0.02));
  const likes = Math.floor(views*clamp(0.02+retention/100*0.05,0.02,0.08));
  return {impressions,views,ctrPct:Math.round(ctr*1000)/10,retention,subsGained,likes,
    expanded:earned>1.25};
}
/** Catalog: old videos never freeze — slow evergreen drip, movie-hit back-catalog surge. */
export function catalogViews(videoViews:number, weeksOld:number, eventBoost:number, rng:()=>number):number{
  if(weeksOld<=6) return 0;
  const drip = Math.max(1, Math.floor(videoViews*0.004*(0.6+rng()*0.8)));
  return Math.floor(drip*clamp(eventBoost,0.5,12));
}
/** Shorts: can explode beyond subs, converts poorly (real). */
export function shortsOutcome(subs:number, hookQuality:number, trendJack:boolean, rng:()=>number){
  const hook=clamp(hookQuality,0,100)/100;
  const test=Math.max(60,subs*0.35);
  const exploded = hook>0.7 && rng()<(hook-0.55)*1.5;
  const views=Math.floor(exploded? test*(25+rng()*160)*(trendJack?1.7:1)
    : test*(0.3+hook*1.8)*(trendJack?1.4:1));
  const subsGained=Math.floor(views*(exploded?0.0016:0.0007)*(0.5+hook));
  return {views,likes:Math.floor(views*(0.03+hook*0.06)),subsGained,exploded};
}
/** Live: concurrent = % of subs; Super Chats scale with audience size. */
export function liveOutcome(subs:number, eventMagnitude:number, rng:()=>number){
  const concurrent=Math.floor(subs*clamp(0.008+eventMagnitude*0.006,0.008,0.05)*(0.8+rng()*0.4));
  const donors=Math.floor(concurrent*(0.01+rng()*0.03));
  const superChat=Math.round(donors*(2+rng()*18));
  return {concurrent,donors,superChat,subsGained:Math.floor(concurrent*0.02)};
}
export function ytLeaderboard(playerName:string, playerSubs:number, state:YtSlowBurnState, rival?:{name:string;subs:number}){
  const rows=[{name:playerName,subs:playerSubs,you:true},
    ...state.npcs.filter(n=>n.kind==='ACTOR'||n.kind==='STUDIO').map(n=>({name:n.name,subs:n.subs,you:false})),
    ...(rival?[{name:rival.name,subs:rival.subs,you:false}]:[])];
  return rows.sort((a,b)=>b.subs-a.subs).map((r,i)=>({...r,rank:i+1}));
}
const NPC_TITLES:Record<string,string[]>={
  REVIEWER:['{movie} — the performance everyone will argue about','I watched {movie} twice. Here is the truth.','{movie} review: craft, flaws, and that third act'],
  DRAMA:['The {movie} situation just got WORSE','Nobody is talking about what happened on {movie}','{player} — what the headlines are not saying'],
  FAN_EDIT:['{player} | {movie} edit — goosebumps','every {player} scene in {movie}, ranked by pain','{movie} but it is just {player} being iconic'],
  STUDIO:['{movie} — Official Trailer','{movie} | Behind the Scenes Featurette','{movie} — In Cinemas Now'],
  ACTOR:['My honest week filming {movie}','{movie} set vlog — the day everything went wrong','Answering your {movie} questions'],
  INTERVIEW:['{player} on {movie}, fame, and the role that changed everything','The {movie} interview — uncut'],
  NEWS:['{movie} box office: the real numbers','{movie} opening weekend, explained'],
  STAN:['{player} appreciation post (day one)','{movie} era begins — {player} supremacy'],
  HATER:['{movie} is overrated and I can prove it','The {player} hype needs to stop'],
  MILESTONE:['{player} just hit {label} subscribers','{label} subs — {player} did it the slow way','The {award} moment: {player}'],
};
const COMMENTS_POS=['here before 1M, remember me','the retention on this is insane, watched till the end','day one subscriber, so proud','this channel carried my whole week','the editing keeps getting better'];
const COMMENTS_NEG=['mid video, fell off','clickbait title, boring payoff','unsubscribing after this one','algorithm brought me here, leaving now'];
const COMMENTS_CRITIC=['A genuinely assured piece of work. The craft is showing.','Strong structure. The middle sags, the ending earns it.'];
const COMMENTS_MILESTONE=['{label}!! We were here when it was 47 views','play button unboxing WHEN','slow burn paid off, nobody can say it was overnight','from vlogs nobody watched to THIS'];
function fill(s:string,ev:YtEvent,player:string,label=''){return s.replaceAll('{movie}',ev.movieTitle||'the film').replaceAll('{player}',player).replaceAll('{label}',label).replaceAll('{award}',label);}
export interface YtWeekInput{playerName:string;handle:string;subs:number;homepageFans:number;xFollowers:number;
  igFollowers:number;fameXp:number;week:number;year:number;events:YtEvent[];uploadedThisWeek:boolean;
  monetized:boolean;rival?:{name:string;subs:number}}
export interface YtWeekResult{subDelta:number;lines:string[];notifications:YtNotification[];celebrations:YtCelebration[]}
export function processYtWeek(state:YtSlowBurnState,input:YtWeekInput):YtWeekResult{
  const rng=seededRng(state.seed+input.week*7919+input.year*104729);
  const lines:string[]=[];const notifs:YtNotification[]=[];const celebrations:YtCelebration[]=[];
  let delta=0; const absWeek=input.year*52+input.week;
  const notify=(kind:string,text:string)=>{const n={id:`ytn_${input.year}_${input.week}_${notifs.length}`,week:input.week,year:input.year,kind,text,read:false};notifs.push(n);state.notifications.unshift(n);};
  if(input.uploadedThisWeek){state.lastUploadAbsWeek=absWeek;state.silenceWeeks=0;}
  else if(state.lastUploadAbsWeek>0){state.silenceWeeks=Math.max(0,absWeek-state.lastUploadAbsWeek);}
  if(state.demonetizedWeeks>0) state.demonetizedWeeks--;

  seedLivingYtFeed(state,input.week,input.year,8); // living NPC channels, always
  for(const ev of input.events){
    const actors=state.npcs.filter(n=>{
      const relevance=n.kind==='STAN'||n.kind==='FAN_EDIT'?0.9
        :n.kind==='DRAMA'?(ev.positive?0.3:0.95)
        :n.kind==='HATER'?(ev.positive?0.35:0.9)
        :n.kind==='REVIEWER'?(ev.type==='REVIEW'||ev.type==='HIT'||ev.type==='FLOP'?0.9:0.25)
        :n.kind==='STUDIO'?(ev.type==='PREMIERE'||ev.type==='CASTING'||ev.type==='BOX_OFFICE'?0.8:0.12)
        :0.55;
      const notice=input.subs<1000&&n.subs>1_000_000&&ev.magnitude<2?0.03
        :clamp(0.12+relevance*0.62+ev.magnitude*0.12,0,0.97);
      return rng()<notice;
    }).slice(0,6);
    for(const npc of actors){
      const pool=NPC_TITLES[npc.kind]||NPC_TITLES.NEWS;
      const title=fill(pickNonRepetitive(pool,state.titleHistory.slice(-40),rng),ev,input.playerName);
      if(isTooSimilar(title,state.titleHistory)&&state.titleHistory.length>4) continue;
      state.titleHistory.push(title);
      // NPC video views scale with THEIR subs x relevance x event. Big >> small.
      const relevance=npc.kind==='STAN'||npc.kind==='FAN_EDIT'?0.9:npc.kind==='DRAMA'&&!ev.positive?0.95:0.55;
      const views=Math.floor(npc.subs*clamp(0.08+relevance*0.3+ev.magnitude*0.07,0.03,0.85)*(0.7+rng()*0.6));
      const vid:YtNpcVideo={id:`ytv_npc_${input.year}_${input.week}_${state.feed.length}`,channelId:npc.id,
        channelName:npc.name,handle:npc.handle,avatar:npc.avatar,channelSubs:npc.subs,kind:npc.kind,
        title,thumb:ev.type==='AWARD_WIN'?YT_THUMBS.award:ev.type==='PREMIERE'?YT_THUMBS.trailer:YT_THUMBS.set,
        views,likes:Math.floor(views*(0.03+rng()*0.05)),commentsCount:Math.floor(views*0.008),
        week:input.week,year:input.year,eventType:ev.type,aboutPlayer:true};
      state.feed.unshift(vid);
      state.comments[vid.id]=makeComments(state,vid.id,ev,input,rng);
      const npcGain=Math.floor(views*0.004*(ev.positive?1:0.6));
      npc.subs=Math.max(10,npc.subs+npcGain);
      npc.loyalty=clamp(npc.loyalty+(ev.positive?3:-5),-100,100);
      npc.memory.push(`${ev.type} ${ev.movieTitle||''} wk${input.week}`);npc.memory=npc.memory.slice(-6);
      if(npc.subs>=1_000_000) notify('BIG_CHANNEL',`${npc.name} (${fmtNum(npc.subs)} subs) posted "${title}" — ${fmtNum(views)} views.`);
      delta+=Math.floor(views*0.0009*relevance); // discovery converts small, real
    }
    if(ev.type==='SCANDAL'){
      const drop=Math.floor(input.subs*(0.02+rng()*0.04)); delta-=drop;
      state.demonetizedWeeks=Math.max(state.demonetizedWeeks,2);
      notify('DEMONETIZED',`⚠️ Demonetized for 2 weeks after the scandal. Unsub wave −${fmtNum(drop)}.`);
      lines.push(`📺 YT unsub wave −${fmtNum(drop)} · demonetized 2 weeks.`);
    }
    if(ev.type==='HIT'||ev.type==='AWARD_WIN') delta+=Math.floor(input.subs*0.015+300*ev.magnitude);
  }
  // Silence cools the algorithm + slow unsub drift (subs separate number).
  if(!input.uploadedThisWeek&&input.events.length===0&&input.subs>1000&&state.silenceWeeks>=2){
    const drop=Math.floor(input.subs*0.003); delta-=drop;
    if(drop>0) lines.push(`📺 Quiet on YouTube (${state.silenceWeeks}w) — −${fmtNum(drop)} subs, algorithm cooling.`);
  }
  // Fan wars in comments at 500K+ (same scale rule as X/IG).
  const war=input.events.find(e=>['AWARD_LOSS','FLOP','SCANDAL','REVIEW'].includes(e.type));
  if(war&&input.subs>=500_000){
    const rivalSubs=input.rival?.subs||war.rivalSubs||600_000;
    notify('FAN_WAR',`Fan war in your comments vs ${input.rival?.name||war.rivalName||'rival fans'} (${fmtNum(input.subs)} vs ${fmtNum(rivalSubs)}).`);
    lines.push(`📺 YT comment fan war erupted (${fmtNum(input.subs)} vs ${fmtNum(rivalSubs)}).`);
    delta+=Math.floor((input.subs>rivalSubs?1:-1)*clamp(Math.min(input.subs,rivalSubs)/1_000_000,0.5,5)*900);
  }
  // MILESTONES + PLAY BUTTONS — celebrations + NPC reactions, event-only.
  const newSubs=Math.max(0,input.subs+delta);
  for(const m of newMilestones(input.subs,newSubs,state.milestonesHit)){
    state.milestonesHit.push(m.subs);
    const reactions:string[]=[];
    const reactors=state.npcs.filter(n=>n.kind==='STAN'||n.kind==='FAN_EDIT'||n.subs>=500_000).slice(0,4);
    for(const npc of reactors){
      const title=fill(pickNonRepetitive(NPC_TITLES.MILESTONE,state.titleHistory.slice(-40),rng),
        {type:'MILESTONE',magnitude:3,positive:true},input.playerName,m.label)
        .replace(m.label==='100K'||m.label==='1M'||m.label==='10M'?m.label:m.label,m.award.includes('Play Button')?m.award:m.label);
      state.titleHistory.push(title);
      const views=Math.floor(npc.subs*clamp(0.1+m.subs/10_000_000,0.1,0.6)*(0.7+rng()*0.6));
      const vid:YtNpcVideo={id:`ytv_ms_${m.subs}_${npc.id}`,channelId:npc.id,channelName:npc.name,
        handle:npc.handle,avatar:npc.avatar,channelSubs:npc.subs,kind:npc.kind,title,thumb:m.icon,
        views,likes:Math.floor(views*0.06),commentsCount:Math.floor(views*0.01),
        week:input.week,year:input.year,eventType:'MILESTONE',aboutPlayer:true};
      state.feed.unshift(vid);
      state.comments[vid.id]=makeComments(state,vid.id,{type:'MILESTONE',magnitude:3,positive:true},input,rng,m.label);
      reactions.push(`${npc.name}: "${title}" (${fmtNum(views)} views)`);
    }
    const celeb:YtCelebration={subs:m.subs,label:m.label,award:m.award,playButton:m.playButton,
      icon:m.icon,week:input.week,year:input.year,reactions};
    celebrations.push(celeb); state.celebrations.unshift(celeb);
    notify('MILESTONE',m.playButton?`🏆 ${m.award}! ${fmtNum(m.subs)} subscribers — celebration unlocked.`
      :`🎉 ${m.award} — ${fmtNum(m.subs)} subscribers!`);
    lines.push(m.playButton?`🏆 ${m.award.toUpperCase()} — ${fmtNum(m.subs)} subs! NPC channels are celebrating.`
      :`🎉 ${m.award} — ${fmtNum(m.subs)} subs!`);
  }
  state.feed=state.feed.slice(0,80);state.notifications=state.notifications.slice(0,40);
  state.celebrations=state.celebrations.slice(0,12);
  if(delta!==0) state.subHistory.unshift({week:input.week,year:input.year,subs:newSubs,delta,
    reason:input.events.map(e=>e.type).join(',')||'quiet'});
  return {subDelta:delta,lines,notifications:notifs,celebrations};
}
function makeComments(state:YtSlowBurnState,videoId:string,ev:YtEvent,input:YtWeekInput,rng:()=>number,label=''):YtComment[]{
  const count=input.subs<1000?2:clamp(Math.floor(input.subs/20000),3,10);
  const out:YtComment[]=[];
  for(let i=0;i<count;i++){
    const npc=state.npcs[Math.floor(rng()*state.npcs.length)];
    const pool=ev.type==='MILESTONE'?COMMENTS_MILESTONE:npc.kind==='REVIEWER'?COMMENTS_CRITIC
      :npc.kind==='HATER'||!ev.positive?COMMENTS_NEG:COMMENTS_POS;
    const text=fill(pickNonRepetitive(pool,state.commentHistory.slice(-30),rng),ev,input.playerName,label);
    state.commentHistory.push(text);
    const likes=Math.floor(npc.subs*(0.001+rng()*0.008)); // commenter size scaling
    out.push({id:`ytc_${videoId}_${i}`,videoId,authorId:npc.id,authorName:npc.name,handle:npc.handle,
      avatar:npc.avatar,authorSubs:npc.subs,text,likes,pinned:npc.verified&&likes>500,hearted:false,
      week:input.week,fanWarSide:input.subs>=500_000?(npc.kind==='HATER'||npc.kind==='DRAMA'?'RIVAL':'PLAYER'):undefined});
  }
  return out.sort((a,b)=>Number(b.pinned)-Number(a.pinned)||b.likes-a.likes);
}
/** Player Short: hook quality from title; explode or flop; feeds 90d YPP bucket. */
export function postYtShort(state:YtSlowBurnState,subs:number,title:string,hookQuality:number,week:number,year:number,trendJack=false){
  const rng=seededRng(state.seed+week*997+hookQuality+state.shorts.length);
  const out=shortsOutcome(subs,hookQuality,trendJack,rng);
  const short:YtShort={id:`short_${year}_${week}_${state.shorts.length}`,title:title||'Set life in 30 seconds',
    views:out.views,likes:out.likes,subsGained:out.subsGained,week,year,exploded:out.exploded};
  state.shorts.unshift(short); state.shorts=state.shorts.slice(0,40);
  recordWatch(state,year*52+week,0,out.views);
  if(out.exploded) state.notifications.unshift({id:`ytn_short_${week}_${state.shorts.length}`,week,year,kind:'SHORTS',
    text:`🔥 Short exploded: ${fmtNum(out.views)} views, +${fmtNum(out.subsGained)} subs (Shorts convert low — real).`,read:false});
  return {short,...out,subDelta:out.subsGained};
}
/** Player live: Super Chats to YT bank; awkward clip risk on scandal weeks handled by caller events. */
export function hostYtLive(state:YtSlowBurnState,subs:number,eventMagnitude:number,week:number,year:number){
  const rng=seededRng(state.seed+week*613+state.liveCount);
  const out=liveOutcome(subs,eventMagnitude,rng); state.liveCount++;
  state.notifications.unshift({id:`ytn_live_${week}_${state.liveCount}`,week,year,kind:'LIVE',
    text:`🎙️ Live: ${fmtNum(out.concurrent)} watching, $${out.superChat.toLocaleString()} Super Chats → YT bank.`,read:false});
  return {...out,subDelta:out.subsGained,revenue:out.superChat};
}
export function heartComment(state:YtSlowBurnState,videoId:string,commentId:string){
  const c=(state.comments[videoId]||[]).find(x=>x.id===commentId);
  if(!c) return {success:false,message:'Comment not found.'};
  c.hearted=!c.hearted; if(c.hearted) c.likes+=Math.floor(c.authorSubs*0.001)+10;
  return {success:true,message:c.hearted?`❤️ Hearted ${c.authorName}'s comment — they noticed.`:'Heart removed.'};
}
