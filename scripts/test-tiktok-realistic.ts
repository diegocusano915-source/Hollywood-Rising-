import { createTtRealisticState, migrateTtRealisticState, processTtWeek,
  fypWaves, trendBoost, duetReach, calcTtPayout, brandPrice, playerPostTt,
  hostLiveTt, respondBrandDeal, appealShadowban, calmFanWarTt, ensureTtWriter,
  ttWriterPost, viewsLast30, TT_CREATIVITY_FOLLOWERS_GATE,
  TT_CREATIVITY_VIEWS30_GATE } from '../src/services/tiktokRealisticService';
import { seededRng } from '../src/services/twitterRealisticService';
let pass=0, fail=0; const t=(n:string,c:boolean)=>{ c?pass++:fail++; console.log(c?'PASS':'FAIL',n); };
const base={playerName:'Test Star',handle:'@teststar',homepageFans:9000,fameXp:500,
  week:10,year:2027,playerPosted:false};
// nobody: living NPC feed, no fake player growth, no revenue, no war
let s=createTtRealisticState();
let r=processTtWeek(s,{...base,ttFollowers:80,events:[]});
t('nobody: living NPC feed, no fake player growth', s.feed.length>0);
t('nobody no revenue/war', r.revenueUsd===0 && !s.fanWarActive);
t('creators real sizes', s.creators.every(c=>c.followers<30_000_000));
// FYP: nobody + great watch-through explodes; star + weak video flops
const viral=fypWaves(95,96,120,seededRng(3));
const flop=fypWaves(18,15,5_000_000,seededRng(3));
t('nobody viral >> star flop', viral.views>flop.views*10);
t('star flop stays small despite 5M followers', flop.views<20000);
t('viral waves expand', viral.waves.length>=3);
t('weak loyalty conversion', viral.followerGain<viral.views*0.01);
// trend timing
const early=trendBoost({id:'a',name:'x',sound:'y',ageWeeks:0,uses:0,peakWeek:1});
const late=trendBoost({id:'b',name:'x',sound:'y',ageWeeks:4,uses:0,peakWeek:1});
t('early trend boost, late cringe', early.boost>0 && late.boost<0);
// duet size scaling
const dBig=duetReach(24_600_000,80,seededRng(2));
const dSmall=duetReach(431,80,seededRng(2));
t('big duet >> tiny duet', dBig.views>dSmall.views*100 && dSmall.views<1000);
// creativity gate + RPM/tax math
t('payout blocked under follower gate', !calcTtPayout(1_000_000,TT_CREATIVITY_FOLLOWERS_GATE-1,500_000).eligible);
t('payout blocked under views gate', !calcTtPayout(1_000_000,50_000,TT_CREATIVITY_VIEWS30_GATE-1).eligible);
const pay=calcTtPayout(1_000_000,50_000,500_000);
t('payout math 1M qualified views', pay.gross===650 && pay.tax===130 && pay.net===520);
// brand price from views
t('brand price scales with views', brandPrice(2_000_000,0.09,0)>brandPrice(50_000,0.09,0)*5);
t('ad fatigue cuts price', brandPrice(1_000_000,0.09,80)<brandPrice(1_000_000,0.09,0));
// hit event: player video + NPC edits/coverage + buzz
s=createTtRealisticState();
r=processTtWeek(s,{...base,fameXp:3000,ttFollowers:400_000,
  events:[{type:'HIT',movieTitle:'Night Harbor',gross:212_000_000,criticScore:84,magnitude:3,positive:true}]});
t('hit player video exists', s.feed.some(v=>v.isPlayer));
t('npc coverage/edits exist', s.feed.some(v=>!v.isPlayer));
t('comments persisted with commenter sizes', s.feed.some(v=>v.comments.length>0));
t('views30 tracked from real views', viewsLast30(s,10,2027)>0);
// nobody + small event ignored by big creators
s=createTtRealisticState();
r=processTtWeek(s,{...base,ttFollowers:50,
  events:[{type:'REVIEW',movieTitle:'Tiny Film',criticScore:70,magnitude:0.5,positive:true}]});
t('nobody: FYP living, big creators not about player', s.feed.filter(v=>!v.isPlayer&&v.eventType!=='NPC_LIFE').length<=2 && s.feed.some(v=>v.eventType==='NPC_LIFE'));
// scandal: weak-loyalty drop bigger % than telegram core, possible strike
s=createTtRealisticState();
r=processTtWeek(s,{...base,fameXp:3000,ttFollowers:400_000,
  events:[{type:'SCANDAL',movieTitle:'Night Harbor',detail:'Set walkout',magnitude:2,positive:false}]});
t('scandal follower drop', r.followerDelta<0);
// fan war unlock scale
s=createTtRealisticState();
r=processTtWeek(s,{...base,ttFollowers:600_000,
  events:[{type:'AWARD_LOSS',movieTitle:'Night Harbor',magnitude:2,positive:false}]});
t('fan war at 600K', s.fanWarActive);
const warRes=calmFanWarTt(s,'LET_COOK',600_000);
t('let cook gains + clears', warRes.followerDelta>0 && !s.fanWarActive);
s=createTtRealisticState();
processTtWeek(s,{...base,ttFollowers:100_000,
  events:[{type:'AWARD_LOSS',movieTitle:'Night Harbor',magnitude:2,positive:false}]});
t('no fan war under 500K', !s.fanWarActive);
// player post: short video earns nothing, long qualified counts
s=createTtRealisticState();
const short=playerPostTt(s,{caption:'quick fit check',followers:50_000,week:10,year:2027,
  playerName:'Test Star',handle:'@teststar',durationSec:30,quality:90});
t('under 60s = no qualified views', short.qualifiedViews===0 && short.revenueUsd===0);
const long=playerPostTt(s,{caption:'full story time, watch till end',followers:50_000,week:10,year:2027,
  playerName:'Test Star',handle:'@teststar',durationSec:90,quality:90});
t('60s+ qualified views', long.qualifiedViews>0);
// live gifts scale + battle
s=createTtRealisticState();
const liveSmall=hostLiveTt(s,1000,10,2027);
const liveBig=hostLiveTt(s,2_000_000,10,2027,s.creators.find(c=>c.id==='costar'));
t('live gifts scale with audience', liveBig.diamonds>liveSmall.diamonds*5 && liveBig.revenueUsd>0);
t('live battle resolved', !!liveBig.battle);
// brand deal accept -> revenue + fatigue
s=createTtRealisticState();
s.brandDeal={id:'d1',brand:'Lumiere Beauty',price:4200,basedOnViews:800_000,status:'OFFERED',week:10,year:2027};
const deal=respondBrandDeal(s,true,10,2027,'Test Star','@teststar',400_000);
t('brand accept pays + fatigue', deal.revenueUsd===4200 && s.adFatigue>0 && !s.brandDeal);
// shadowban throttles FYP + appeal path
const normal=fypWaves(80,82,100_000,seededRng(7));
const banned=fypWaves(80,82,100_000,seededRng(7),{shadowban:true});
t('shadowban throttles views', banned.views<normal.views);
s=createTtRealisticState(); s.shadowbanWeeks=2; s.strikes=1; s.manager.level=5;
let appealed=false;
for(let i=0;i<6&&!appealed;i++){ const a=appealShadowban(s); appealed=s.shadowbanWeeks===0; if(!appealed){s.shadowbanWeeks=2;} }
t('appeal can lift shadowban', appealed);
// writer: trend hunter, reach earned not follower-invented
s=createTtRealisticState();
ensureTtWriter(s,'w1','Meme Writer',2);
const wr=ttWriterPost(s,300,'Night Harbor',10,2027,'Test Star','@teststar');
t('writer personality distinct', wr.personality==='TREND_HUNTER');
t('writer video in feed', s.feed.some(v=>v.isPlayer));
// migration: old save / garbage -> fresh, valid roundtrip
t('migration garbage -> fresh', migrateTtRealisticState(null).creators.length>0);
const round=migrateTtRealisticState(JSON.parse(JSON.stringify(createTtRealisticState())));
t('migration roundtrip', round.version===1 && round.creators.length>0);
// silence decay
s=createTtRealisticState();
r=processTtWeek(s,{...base,ttFollowers:100_000,events:[]});
t('silence drop', r.followerDelta<0 && s.weeksSilent===1);
// anti-repetition: captions unique in feed
s=createTtRealisticState();
for(let wk=10;wk<14;wk++) processTtWeek(s,{...base,week:wk,ttFollowers:400_000,
  events:[{type:'HIT',movieTitle:'Night Harbor',gross:212_000_000,magnitude:3,positive:true}]});
const caps=s.feed.filter(v=>v.isPlayer).map(v=>v.caption);
t('no exact caption repeats', new Set(caps).size===caps.length);
console.log(`\n${pass} passed, ${fail} failed`);
if(fail)process.exit(1);
