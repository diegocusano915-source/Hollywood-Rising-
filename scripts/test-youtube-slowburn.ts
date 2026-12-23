import { createYtSlowBurnState, processYtWeek, algorithmOutcome, catalogViews,
  shortsOutcome, liveOutcome, yppEligibility, rollingYpp, recordWatch, calcYtPayout,
  rpmFor, postYtShort, hostYtLive, YT_MILESTONES, newMilestones, nextMilestone,
  ytLeaderboard, heartComment } from '../src/services/youtubeSlowBurnService';
import { seededRng } from '../src/services/twitterRealisticService';
let pass=0,fail=0; const t=(n:string,c:boolean)=>{c?pass++:fail++;console.log(c?'PASS':'FAIL',n);};
const base={playerName:'Test Star',handle:'@test',homepageFans:9000,xFollowers:5000,igFollowers:6000,fameXp:500,week:10,year:2027,monetized:false};
// nobody slow burn: 12-200ish views, subs trickle
for(let i=1;i<=8;i++){const o=algorithmOutcome({subs:40,titleQuality:60,thumbQuality:55,retention:48,weeksOld:1},seededRng(i));
  t(`nobody views slow #${i} (${o.views})`,o.views>=8&&o.views<=220); t(`nobody subs trickle #${i}`,o.subsGained<=3);}
// quiet week: no NPC feed, no fake
let s=createYtSlowBurnState(); let r=processYtWeek(s,{...base,subs:120,events:[],uploadedThisWeek:true});
t('nobody: living NPC channels upload',s.feed.length>0); t('quiet no celebrations',r.celebrations.length===0);
// exact YPP both paths
t('YPP long exact pass',yppEligibility(1000,4000,0).eligible&&yppEligibility(1000,4000,0).longPath);
t('YPP long 3999 fails',!yppEligibility(1000,3999,0).eligible);
t('YPP 999 subs fails both',!yppEligibility(999,99999,99999999).eligible);
t('YPP shorts exact pass',yppEligibility(1000,0,10_000_000).eligible&&yppEligibility(1000,0,10_000_000).shortsPath);
t('YPP shorts 9.99M fails',!yppEligibility(1000,0,9_999_999).eligible);
// rolling windows expire
s=createYtSlowBurnState(); recordWatch(s,100,4000,10_000_000);
t('rolling inside window',rollingYpp(s,110).watchHours12mo===4000&&rollingYpp(s,110).shortsViews90d===10_000_000);
t('shorts bucket expires 90d',rollingYpp(s,114).shortsViews90d===0);
t('watch bucket expires 12mo',rollingYpp(s,153).watchHours12mo===0);
// catalog drip + hit surge
const drip=catalogViews(10000,20,1,seededRng(3)), surge=catalogViews(10000,20,6,seededRng(3));
t('catalog old video drips',drip>0); t('movie hit back-catalog surge',surge>drip*3);
t('active video no catalog double-count',catalogViews(10000,3,6,seededRng(3))===0);
// breakout rare + caused: event boost >> none, strong retention expands
const plain=algorithmOutcome({subs:5000,titleQuality:80,thumbQuality:80,retention:65,weeksOld:1},seededRng(7));
const boosted=algorithmOutcome({subs:5000,titleQuality:80,thumbQuality:80,retention:65,weeksOld:1,eventBoost:8},seededRng(7));
t('breakout needs event cause',boosted.views>plain.views*4);
t('strong CTR+retention expands test',plain.expanded);
const weak=algorithmOutcome({subs:5000,titleQuality:20,thumbQuality:20,retention:25,weeksOld:1},seededRng(7));
t('clickbait/weak retention no expansion',!weak.expanded&&weak.views<plain.views);
// streak vs silence
const streak=algorithmOutcome({subs:20000,titleQuality:60,thumbQuality:60,retention:50,weeksOld:1,streak:8},seededRng(9));
const silent=algorithmOutcome({subs:20000,titleQuality:60,thumbQuality:60,retention:50,weeksOld:1,silenceWeeks:6},seededRng(9));
t('consistency streak > silence',streak.views>silent.views);
// shorts explode low conversion; live super chats scale
let exploded=false; for(let i=1;i<=25;i++) if(shortsOutcome(50000,96,true,seededRng(i)).exploded) exploded=true;
t('strong Short can explode',exploded);
const sh=shortsOutcome(100000,90,true,seededRng(4));
t('Shorts convert low',sh.subsGained<sh.views*0.01);
t('live super chats scale with subs',liveOutcome(1000000,2,seededRng(2)).superChat>liveOutcome(1000,2,seededRng(2)).superChat);
// payout / RPM / demonetization
t('payout not monetized =0',calcYtPayout(10000,false).net===0);
const pay=calcYtPayout(10000,true); t('payout tax math',pay.tax===2000&&pay.net===8000);
t('RPM by content',rpmFor('INTERVIEW')>rpmFor('VLOG')&&rpmFor('SHORTS')<0.1);
t('demonetized RPM 0',rpmFor('VLOG',true)===0);
// scandal: sub drop + demonetized; drama NPC video event-only
s=createYtSlowBurnState(); r=processYtWeek(s,{...base,subs:1000000,monetized:true,events:[{type:'SCANDAL',magnitude:2,positive:false}],uploadedThisWeek:false});
t('scandal sub drop',r.subDelta<0); t('scandal demonetizes',s.demonetizedWeeks>0);
t('drama NPC covered scandal',s.feed.some(v=>v.kind==='DRAMA'||v.kind==='HATER'));
// silence drop
s=createYtSlowBurnState(); s.lastUploadAbsWeek=2027*52+1;
r=processYtWeek(s,{...base,subs:1000000,events:[],uploadedThisWeek:false});
t('silence sub drift',r.subDelta<0&&s.feed.length>0);
// fan war lock/unlock
s=createYtSlowBurnState(); r=processYtWeek(s,{...base,subs:100000,events:[{type:'FLOP',movieTitle:'X',magnitude:2,positive:false}],uploadedThisWeek:true});
t('fan war locked <500K',!r.notifications.some(n=>n.kind==='FAN_WAR'));
s=createYtSlowBurnState(); r=processYtWeek(s,{...base,subs:800000,events:[{type:'FLOP',movieTitle:'X',magnitude:2,positive:false,rivalName:'Rival',rivalSubs:900000}],uploadedThisWeek:true});
t('fan war >=500K',r.notifications.some(n=>n.kind==='FAN_WAR'));
// MILESTONES full ladder incl play buttons
t('milestone ladder exact',YT_MILESTONES.map(m=>m.subs).join(',')==='1000,10000,100000,500000,1000000,10000000,50000000,100000000');
t('100K Silver Play Button',YT_MILESTONES.find(m=>m.subs===100000)?.playButton==='Silver');
t('1M Gold / 10M Diamond',YT_MILESTONES.find(m=>m.subs===1000000)?.playButton==='Gold'&&YT_MILESTONES.find(m=>m.subs===10000000)?.playButton==='Diamond');
t('50M Ruby / 100M Red Diamond',YT_MILESTONES.find(m=>m.subs===50000000)?.playButton==='Ruby'&&YT_MILESTONES.find(m=>m.subs===100000000)?.playButton==='Red Diamond');
t('crossing detection',newMilestones(99900,100500,[]).length===1&&newMilestones(100500,101000,[100000]).length===0);
t('next milestone',nextMilestone(1500)?.subs===10000&&nextMilestone(200000000)===null);
// celebration + NPC reactions on crossing 100K (event-only, persisted)
s=createYtSlowBurnState(); r=processYtWeek(s,{...base,subs:99500,events:[{type:'HIT',movieTitle:'Night Harbor',magnitude:3,positive:true}],uploadedThisWeek:true});
t('100K celebration fires',r.celebrations.some(c=>c.subs===100000&&c.playButton==='Silver'));
t('celebration NPC reactions',r.celebrations[0]?.reactions.length>0&&s.feed.some(v=>v.eventType==='MILESTONE'));
t('celebration persisted',s.celebrations.length===1&&s.milestonesHit.includes(100000));
r=processYtWeek(s,{...base,week:11,subs:101000,events:[],uploadedThisWeek:true});
t('milestone does not refire',r.celebrations.length===0);
// leaderboard
const board=ytLeaderboard('Test Star',5000000,createYtSlowBurnState(),{name:'Rival',subs:6000000});
t('leaderboard sorted + you flagged',board[0].subs>=board[1].subs&&board.some(x=>x.you));
// actions: short feeds bucket, live revenue, heart comment
s=createYtSlowBurnState(); const out=postYtShort(s,50000,'Set life',85,10,2027,true);
t('short action views + bucket',out.views>0&&rollingYpp(s,2027*52+10).shortsViews90d===out.views);
const live=hostYtLive(s,100000,2,10,2027); t('live action super chats',live.revenue>0&&live.concurrent>0);
s=createYtSlowBurnState(); processYtWeek(s,{...base,subs:900000,events:[{type:'PREMIERE',movieTitle:'Night Harbor',magnitude:3,positive:true}],uploadedThisWeek:true});
const vid=s.feed[0]; const com=vid?s.comments[vid.id]?.[0]:undefined;
t('comments persisted pinned/sorted',!!com);
if(vid&&com) t('heart comment',heartComment(s,vid.id,com.id).success&&s.comments[vid.id][0].hearted!==undefined);
// anti-repetition titles
s=createYtSlowBurnState(); for(let w=1;w<=6;w++) processYtWeek(s,{...base,week:w,subs:900000,events:[{type:'PREMIERE',movieTitle:'Film'+w,magnitude:2,positive:true}],uploadedThisWeek:true});
t('NPC titles not all identical',new Set(s.feed.map(f=>f.title)).size>1);
console.log(`\n${pass} pass, ${fail} fail`); if(fail)process.exit(1);
