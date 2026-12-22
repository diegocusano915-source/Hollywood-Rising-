import { createTgRealisticState, migrateTgRealisticState, processTgWeek,
  engagementForTg, forwardSpike, calcTelegramPayout, playerPostTg, votePollTg,
  respondScam, calmFanWar, cleanSpam, togglePaidPosts, ensureTgWriter,
  tgWriterPost, TG_PAID_SUBS_GATE, TG_PREMIUM_SUBS_GATE } from '../src/services/telegramRealisticService';
import { seededRng } from '../src/services/twitterRealisticService';
let pass=0, fail=0; const t=(n:string,c:boolean)=>{ c?pass++:fail++; console.log(c?'PASS':'FAIL',n); };
const base={playerName:'Test Star',homepageFans:9000,fameXp:500,week:10,year:2027,
  crossPlatformFollowers:0,playerPosted:false,premium:false};
// nobody: living NPC feed, no fake player growth, no scam, no revenue
let s=createTgRealisticState();
let r=processTgWeek(s,{...base,tgSubs:80,events:[]});
t('nobody: living NPC feed, no fake player growth', s.feed.length>0);
t('nobody no scam/war', !s.scam && !s.fanWarActive);
t('nobody no revenue', r.revenueUsd===0 && r.revenueStars===0);
t('channels real sizes not 25M groups', s.channels.every(c=>c.subscribers<10_000_000));
t('group members derived from real subs only', s.groupMembers<=Math.floor(80*0.22)+1 && createTgRealisticState().groupMembers===0);
// views = % of subs, big >> small
const big=engagementForTg(1_000_000,0.85,2,4,true,seededRng(1));
const small=engagementForTg(1000,0.85,2,4,true,seededRng(1));
t('big channel views >> small', big.views>small.views*100);
t('views are % of subs (<100%)', big.views<1_000_000 && big.viewPct<=92);
t('reactions/forwards scale', big.reactions>small.reactions && big.forwards>small.forwards);
// forward spike size scaling
const fBig=forwardSpike(8_400_000,0.8,seededRng(2));
const fSmall=forwardSpike(212,0.8,seededRng(2));
t('big forward spike >> tiny', fBig.newSubs>fSmall.newSubs*100 && fSmall.newSubs<5);
// payout gates + tax math
t('payout blocked under gate', !calcTelegramPayout(100000,TG_PAID_SUBS_GATE-1,false).eligible);
const pay=calcTelegramPayout(100000,50000,true);
t('payout math 100k stars', pay.gross===1300 && pay.tax===260 && pay.net===1040);
t('premium gate stated', calcTelegramPayout(1000,TG_PREMIUM_SUBS_GATE-1,false).reason.includes('Premium'));
// hit event: channel post + NPC coverage + cross-platform discovery
s=createTgRealisticState();
r=processTgWeek(s,{...base,fameXp:3000,tgSubs:400000,crossPlatformFollowers:2_000_000,
  events:[{type:'HIT',movieTitle:'Night Harbor',gross:212_000_000,criticScore:84,magnitude:3,positive:true}]});
t('hit channel post exists', s.feed.some(p=>p.isPlayer));
t('npc channels covered', s.feed.some(p=>!p.isPlayer));
t('cross-platform discovery gain', r.subDelta>0);
t('group woke up', s.groupMembers>0 && s.group.length>0);
t('real gross in post', s.feed.some(p=>p.text.includes('212')||p.text.includes('HIT')));
// nobody + small event ignored by big channels
s=createTgRealisticState();
r=processTgWeek(s,{...base,tgSubs:50,events:[{type:'REVIEW',movieTitle:'Tiny Film',criticScore:70,magnitude:0.5,positive:true}]});
t('nobody: big channels post own life, none about player', s.feed.filter(p=>!p.isPlayer&&p.eventType!=='NPC_LIFE'&&(s.channels.find(c=>c.id===p.channelId)?.subscribers||0)>1_000_000).length===0 && s.feed.some(p=>p.eventType==='NPC_LIFE'));
// scandal: loyal drop + scam impersonator
s=createTgRealisticState();
r=processTgWeek(s,{...base,fameXp:3000,tgSubs:400000,
  events:[{type:'SCANDAL',movieTitle:'Night Harbor',detail:'Set walkout',magnitude:2,positive:false}]});
t('scandal sub drop', r.subDelta<0);
t('scam impersonator appears', !!s.scam);
const rep=respondScam(s,'REPORT',400000,10,2027);
t('report scam gains + clears', rep.success && rep.subDelta>0 && !s.scam);
s=createTgRealisticState();
processTgWeek(s,{...base,fameXp:3000,tgSubs:400000,events:[{type:'SCANDAL',magnitude:2,positive:false}]});
const ign=respondScam(s,'IGNORE',400000,10,2027);
t('ignore scam = drop', ign.subDelta<0);
// silence decay
s=createTgRealisticState();
r=processTgWeek(s,{...base,tgSubs:100000,events:[]});
t('silence drop', r.subDelta<0 && s.weeksSilent===1);
// spam in big group + clean
s=createTgRealisticState();
r=processTgWeek(s,{...base,fameXp:3000,tgSubs:2_000_000,
  events:[{type:'HIT',movieTitle:'Night Harbor',gross:300_000_000,magnitude:3,positive:true}]});
t('spam bots appear at scale', s.spamThisWeek>0);
const cleaned=cleanSpam(s);
t('clean spam works', cleaned.success && s.spamThisWeek===0);
// fan war only at scale
s=createTgRealisticState();
processTgWeek(s,{...base,fameXp:3000,tgSubs:100000,events:[{type:'AWARD_LOSS',magnitude:2,positive:false}]});
t('fan war locked under 500k', !s.fanWarActive);
s=createTgRealisticState();
processTgWeek(s,{...base,fameXp:3000,tgSubs:800000,events:[{type:'AWARD_LOSS',magnitude:2,positive:false}]});
t('fan war unlocks at scale', s.fanWarActive);
const calm=calmFanWar(s,'SLOW_MODE',800000);
t('slow mode calms war', calm.success && !s.fanWarActive && s.manager.slowMode);
// player posts: poll, paid gate, paid stars
s=createTgRealisticState();
const poll=playerPostTg(s,'POLL','Sequel or new story?',50000,10,2027);
t('poll post views % subs', poll.success && poll.views>0 && poll.views<50000);
const vote=votePollTg(s,s.feed[0].id,0);
t('poll vote works', vote.success && (vote.pct||0)>0);
t('paid post blocked under gate', !playerPostTg(s,'PAID','secret',500,10,2027).success);
const paid=playerPostTg(s,'PAID','Exclusive scene breakdown',50000,10,2027);
t('paid post earns stars', paid.success && paid.starsEarned>0 && s.starsBalance>0);
t('toggle paid blocked under gate', !togglePaidPosts(s,500).success);
t('toggle paid on at gate', togglePaidPosts(s,50000).success && s.paidPostsEnabled);
// premium revenue week
s=createTgRealisticState(); s.paidPostsEnabled=true;
r=processTgWeek(s,{...base,fameXp:3000,tgSubs:200000,playerPosted:true,
  events:[{type:'PREMIERE',movieTitle:'Night Harbor',magnitude:2,positive:true}]});
t('premium+paid revenue accrues', r.revenueStars>0 && r.revenueUsd>0);
t('premium subs converting', s.premiumSubs>0);
// writer distinct + anti-repetition
s=createTgRealisticState();
ensureTgWriter(s,'w1','Gossip',3);
t('writer personality distinct', s.writer!.personality==='EXCLUSIVE_PLANNER');
const w1=tgWriterPost(s,50000,'Night Harbor',10,2027);
const w2=tgWriterPost(s,50000,'Night Harbor',11,2027);
t('writer posts non-repetitive', w1.text!==w2.text);
t('writer reach from own subs', w1.views<50000);
// migration
t('migration fresh on garbage', migrateTgRealisticState(null).channels.length>0);
t('migration keeps state', migrateTgRealisticState(s).writer?.personality==='EXCLUSIVE_PLANNER');
console.log(`\n${pass} passed, ${fail} failed`);
if(fail) process.exit(1);
