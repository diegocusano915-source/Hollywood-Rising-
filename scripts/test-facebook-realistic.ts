import { createFbRealisticState, migrateFbRealisticState, processFbWeek, engagementForFb,
  shareExplosion, fbAdsEligibility, calcFbPayout, postFbWatch, hostFbLive, createFbEvent,
  toggleFbGroup, postToFbGroup, respondFbHoax, recordFbStrike, ensureFbWriter, fbWriterPost,
  watchMinutes60d, recordWatchMinutes } from '../src/services/facebookRealisticService';
import { seededRng } from '../src/services/twitterRealisticService';
let pass=0, fail=0; const t=(n:string,c:boolean)=>{ c?pass++:fail++; console.log(c?'PASS':'FAIL',n); };
const base={playerName:'Test Star',homepageFans:9000,fameXp:500,premium:true,week:10,year:2027};
// nobody quiet: no feed, no hoax, no fake groups drama
let s=createFbRealisticState(); let r=processFbWeek(s,{...base,fbFollowers:120,events:[],playerPosted:false});
t('nobody: living NPC feed, no fake player growth', s.feed.length>0); t('nobody no hoax', !s.hoax);
t('groups real sizes not 100M', s.groups.every(g=>g.members<10_000_000));
// big page >> small; emotional shares > reactions possible
const big=engagementForFb(38_000_000,0.8,3,true,seededRng(1)), small=engagementForFb(486,0.95,3,true,seededRng(1));
t('big page >> small reactions', big.reactions>small.reactions*1000);
t('emotional shares strong', big.shares>big.reactions*0.5);
const boom=shareExplosion(100000,5000,seededRng(2)); t('share explosion fires', boom.exploded&&boom.extraReach>0);
t('no explosion small shares', !shareExplosion(100000,10,seededRng(2)).exploded);
// viral award: feed, group posts, comments persisted, follower gain
s=createFbRealisticState(); r=processFbWeek(s,{...base,fbFollowers:800000,events:[{type:'AWARD_WIN',movieTitle:'Night Harbor',magnitude:3,positive:true,emotional:true}],playerPosted:true});
t('viral feed posts', s.feed.length>0); t('viral follower gain', r.followerDelta>0);
t('comments persisted auntie voice', Object.values(s.comments).flat().length>0);
t('group post from joined group', s.feed.some(p=>p.kind==='GROUP'));
// distinct audience: FB delta only, homepage input untouched concept + writer personality
const w=ensureFbWriter(s,'w1','Lifestyle & Brand',2);
t('FB writer distinct personality', w.personality==='AUNTIE_WHISPERER');
const wp=fbWriterPost(s,800000,'Night Harbor',10,2027);
t('FB writer share-driven post', wp.shares>0 && /family|mother|auntie/i.test(wp.text));
// groups join/post admin
s=createFbRealisticState(); const j=toggleFbGroup(s,'g_movie'); t('join group', j.success&&!!j.joined);
let approved=false; for(let wk=1;wk<20&&!approved;wk++){ const pr=postToFbGroup(s,'g_fan',50000,true,wk,2027); if(pr.approved) approved=true; }
t('group post approved eventually', approved);
// monetization gate exact
t('ads locked under 10K', !fbAdsEligibility(9999,700000).eligible);
t('ads locked under 600K min', !fbAdsEligibility(50000,599999).eligible);
t('ads eligible exact gate', fbAdsEligibility(10000,600000).eligible);
t('payout locked =0', calcFbPayout(10000,5000,700000).net===0);
const pay=calcFbPayout(10000,50000,700000); t('payout tax math', pay.tax===2000&&pay.net===8000);
// watch minutes rolling + revenue when eligible
s=createFbRealisticState(); recordWatchMinutes(s,600000,10,2027);
t('watch minutes 60d', watchMinutes60d(s,10,2027)===600000);
t('watch minutes expire', watchMinutes60d(s,30,2027)===0);
const wo=postFbWatch(s,50000,80,true,10,2027); t('watch action views/minutes', wo.views>0&&wo.watchMinutes>0);
r=processFbWeek(s,{...base,fbFollowers:50000,events:[],playerPosted:true});
t('ad revenue when eligible', r.adRevenue>0);
// stars + event RSVP
s=createFbRealisticState(); const live=hostFbLive(s,200000,10,2027);
t('stars revenue', live.stars>0&&live.revenue>0);
const ev=createFbEvent(s,'Premiere Night','PREMIERE',200000,10,2027);
t('event RSVPs scale', ev.event.rsvps>0&&ev.event.interested>ev.event.rsvps);
// hoax spawn only famous + debunk/ignore
let hoaxSeen=false;
for(let i=0;i<30&&!hoaxSeen;i++){ s=createFbRealisticState(1000+i);
  processFbWeek(s,{...base,fbFollowers:500000,events:[{type:'HIT',movieTitle:'Big',magnitude:3,positive:true}],playerPosted:true});
  if(s.hoax) hoaxSeen=true; }
t('hoax spawns for famous', hoaxSeen);
if(s.hoax){ const d=respondFbHoax(s,'DEBUNK',500000,10,2027); t('debunk clears hoax', d.success&&!s.hoax&&s.manager.hoaxesFought>0); }
s=createFbRealisticState(); s.hoax={id:'h',headline:'x',sourcePage:'Viral Truth Daily',week:10,year:2027,shares:1000,status:'ACTIVE'};
const ig=respondFbHoax(s,'IGNORE',500000,10,2027); t('ignore hoax drops followers', ig.followerDelta<0);
const st1=recordFbStrike(s,'false claim'); const st2=recordFbStrike(s,'false claim');
t('strikes block ads at 2', !st1.adsBlocked&&st2.adsBlocked);
// scandal loyal drop smaller, silence decay, fan war lock/unlock
s=createFbRealisticState(); r=processFbWeek(s,{...base,fbFollowers:1000000,events:[{type:'SCANDAL',magnitude:2,positive:false}],playerPosted:false});
t('scandal drop loyal-sized', r.followerDelta<0&&r.followerDelta>-60000);
s=createFbRealisticState(); r=processFbWeek(s,{...base,fbFollowers:1000000,events:[],playerPosted:false});
t('silence decay, feed stays living', r.followerDelta<0&&s.feed.length>0);
s=createFbRealisticState(); r=processFbWeek(s,{...base,fbFollowers:100000,events:[{type:'FLOP',movieTitle:'X',magnitude:2,positive:false}],playerPosted:true});
t('fan war locked <500K', !r.notifications.some(n=>n.kind==='FAN_WAR'));
s=createFbRealisticState(); r=processFbWeek(s,{...base,fbFollowers:800000,events:[{type:'FLOP',movieTitle:'X',magnitude:2,positive:false,rivalName:'Rival',rivalFollowers:900000}],playerPosted:true});
t('fan war >=500K', r.notifications.some(n=>n.kind==='FAN_WAR'));
// migration old save
const mig=migrateFbRealisticState(undefined); t('migration fresh state', mig.version===1&&mig.groups.length===5);
const mig2=migrateFbRealisticState({version:1,npcs:mig.npcs,seed:7}); t('migration keeps npcs', mig2.npcs.length===mig.npcs.length&&!!mig2.manager);
// anti-repetition
s=createFbRealisticState(); for(let wk=1;wk<=6;wk++) processFbWeek(s,{...base,week:wk,fbFollowers:900000,events:[{type:'PREMIERE',movieTitle:'Film'+wk,magnitude:2,positive:true}],playerPosted:true});
t('texts not all identical', new Set(s.feed.map(f=>f.text)).size>1);
console.log(`\n${pass} pass, ${fail} fail`); if(fail) process.exit(1);
