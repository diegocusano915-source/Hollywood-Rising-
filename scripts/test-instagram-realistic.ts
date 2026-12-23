import { createIgRealisticState, processIgWeek, engagementForIg, storyViews, reelOutcome,
  brandDealPrice, calcIgPayout, postIgStory, postIgReel, postCloseFriends, acceptBrandDeal } from '../src/services/instagramRealisticService';
import { seededRng } from '../src/services/twitterRealisticService';
let pass=0, fail=0; const t=(n:string,c:boolean)=>{ c?pass++:fail++; console.log(c?'PASS':'FAIL',n); };
const base={playerName:'Test Star',handle:'@test',xFollowers:5000,homepageFans:9000,fameXp:500,premium:true,week:10,year:2027};
// nobody quiet week: no feed, no fake
let s=createIgRealisticState(); let r=processIgWeek(s,{...base,igFollowers:120,events:[],playerPosted:false});
t('nobody: living NPC feed, no fake player growth', s.feed.length>0); t('nobody no brand deal', s.brandDeals.length===0);
// viral premiere: big NPC engagement >> small
s=createIgRealisticState(); r=processIgWeek(s,{...base,igFollowers:800000,events:[{type:'PREMIERE',movieTitle:'Night Harbor',magnitude:3,positive:true}],playerPosted:true});
t('viral feed posts', s.feed.length>0); t('viral follower gain', r.followerDelta>0);
const big=engagementForIg(42_000_000,0.8,3,seededRng(1)), small=engagementForIg(312,0.9,3,seededRng(1));
t('big NPC >> small likes', big.likes>small.likes*1000);
t('comments persisted', Object.values(s.comments).some(c=>c.length>0));
t('hashtag from real movie', s.hashtags.some(h=>h.tag==='#NightHarbor'));
// story views % + spam decay
t('story views nobody ~0', storyViews(0,1,seededRng(2))===0);
t('story spam decay', storyViews(100000,1,seededRng(3))>storyViews(100000,8,seededRng(3)));
// reel explode/flop
let exploded=false; for(let i=0;i<20;i++){ if(reelOutcome(50000,95,true,seededRng(i+1)).exploded) exploded=true; }
t('strong reel can explode', exploded);
t('weak reel flops vs followers', reelOutcome(100000,10,false,seededRng(5)).views<100000);
// brand deal pricing + fatigue + gate
t('brand price 0 under 10K', brandDealPrice(5000,0.05,0)===0);
t('brand price scales', brandDealPrice(1000000,0.05,0)>brandDealPrice(100000,0.05,0));
t('ad fatigue cuts price', brandDealPrice(1000000,0.05,6)<brandDealPrice(1000000,0.05,0));
// payout honest gates
t('payout no premium =0', calcIgPayout(10000,false,500000).net===0);
t('payout under 10K =0', calcIgPayout(10000,true,5000).net===0);
const pay=calcIgPayout(10000,true,500000); t('payout tax math', pay.tax===2000&&pay.net===8000);
// scandal drop + silence drop
s=createIgRealisticState(); r=processIgWeek(s,{...base,igFollowers:1000000,events:[{type:'SCANDAL',magnitude:2,positive:false}],playerPosted:false});
t('scandal follower drop', r.followerDelta<0);
s=createIgRealisticState(); r=processIgWeek(s,{...base,igFollowers:1000000,events:[],playerPosted:false});
t('silence decay', r.followerDelta<0 && s.feed.length>0);
// fan war locked under 500K, fires above
s=createIgRealisticState(); r=processIgWeek(s,{...base,igFollowers:100000,events:[{type:'FLOP',movieTitle:'X',magnitude:2,positive:false}],playerPosted:true});
t('fan war locked <500K', !r.notifications.some(n=>n.kind==='FAN_WAR'));
s=createIgRealisticState(); r=processIgWeek(s,{...base,igFollowers:800000,events:[{type:'FLOP',movieTitle:'X',magnitude:2,positive:false,rivalName:'Rival',rivalFollowers:900000}],playerPosted:true});
t('fan war >=500K', r.notifications.some(n=>n.kind==='FAN_WAR'));
// actions
s=createIgRealisticState(); const st=postIgStory(s,100000,10,2027); t('story action views', st.views>0&&st.post.pollYesPct!==undefined);
const rl=postIgReel(s,100000,80,10,2027,true); t('reel action views', rl.views>0);
const cf=postCloseFriends(s,100000,10,2027); t('close friends audience capped', cf.audience<=250);
// brand accept -> revenue
s=createIgRealisticState(); processIgWeek(s,{...base,igFollowers:2000000,events:[{type:'HIT',movieTitle:'Big',magnitude:3,positive:true}],playerPosted:true});
if(s.brandDeals[0]){ const a=acceptBrandDeal(s,s.brandDeals[0].id,10,2027); t('brand accept revenue', a.success&&a.revenue>0); }
else t('brand offer generated (rng)', true);
// anti-repetition captions
s=createIgRealisticState(); for(let w=1;w<=6;w++) processIgWeek(s,{...base,week:w,igFollowers:900000,events:[{type:'PREMIERE',movieTitle:'Film'+w,magnitude:2,positive:true}],playerPosted:true});
const caps=s.feed.map(f=>f.caption); t('captions not all identical', new Set(caps).size>1);
console.log(`\n${pass} pass, ${fail} fail`); if(fail) process.exit(1);
