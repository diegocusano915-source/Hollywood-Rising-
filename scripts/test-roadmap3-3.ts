import { RETAINER_OFFERS, emptyLegacy, hireRetainer, processRetainerWeek, cancellationPenalty, computeCareerStats, ACHIEVEMENTS, buildMetrics, evaluateAchievements, photoScenes, dedupeTimeline, groupTimelineByYear, pushSnapshot } from '../src/services/legacyEngine';
let pass=0, fail=0;
const ok=(name:string,cond:boolean)=>{ if(cond){pass++;} else {fail++; console.error('FAIL',name);} };
// Retainers: no auto-hire, real hire/cancel math
let s=emptyLegacy();
ok('empty seats', Object.keys(s.retainers).length===0);
const adv=RETAINER_OFFERS.find(o=>o.category==='ADVISOR'&&o.tier===2)!;
s=hireRetainer(s,adv,3,2026).state;
ok('advisor hired explicitly', !!s.retainers.ADVISOR && s.retainers.ADVISOR!.weeksRemaining===12);
ok('penalty 2 weeks', cancellationPenalty(s.retainers.ADVISOR!)===3000);
let r=processRetainerWeek(s,{money:100000,fans:10000} as any,4,2026);
ok('advisor fee charged', r.extraWeeklyCost===1500);
ok('advisor yield paid', r.moneyDelta>0);
ok('weeks count down', r.state.retainers.ADVISOR!.weeksRemaining===11);
ok('report written', r.state.retainers.ADVISOR!.lastReport.includes('yield'));
// Unaffordable pauses, no trap
r=processRetainerWeek(r.state,{money:100,fans:0} as any,5,2026);
ok('unaffordable pauses no fee', r.extraWeeklyCost===0 && r.pausedNow.includes('ADVISOR') && r.state.retainers.ADVISOR!.paused);
// Expiry
let s2=hireRetainer(emptyLegacy(),adv,1,2026).state; s2.retainers.ADVISOR!.weeksRemaining=1;
r=processRetainerWeek(s2,{money:999999,fans:0} as any,2,2026);
ok('contract expires clean', r.expired.includes('ADVISOR') && !r.state.retainers.ADVISOR);
// Security + marketing real fans
let s3=emptyLegacy();
s3=hireRetainer(s3,RETAINER_OFFERS.find(o=>o.category==='SECURITY'&&o.tier===2)!,1,2026).state;
s3=hireRetainer(s3,RETAINER_OFFERS.find(o=>o.category==='MARKETING'&&o.tier===2)!,1,2026).state;
r=processRetainerWeek(s3,{money:999999,fans:100000} as any,2,2026);
ok('security+marketing fans', r.fansDelta===400+600);
ok('both fees', r.extraWeeklyCost===5200);
// Lawyer not double-charged by legacy tick
let s4=hireRetainer(emptyLegacy(),RETAINER_OFFERS.find(o=>o.category==='LAWYER'&&o.tier===2)!,1,2026).state;
r=processRetainerWeek(s4,{money:999999,fans:0} as any,2,2026);
ok('lawyer fee via rep service only', r.extraWeeklyCost===0 && r.state.retainers.LAWYER!.weeksRemaining===11);
// No real brands in offers
const banned=['Skadden','CAA','WME','Morgan Stanley','G4S','A24','Rogers & Cowan','Paramount','Rolex'];
ok('fictional firms only', !RETAINER_OFFERS.some(o=>banned.some(b=>o.providerName.includes(b))));
// Honest stats
const empty=computeCareerStats([],[],[],[],0);
ok('honest zeros', empty.avgCritic===null && empty.avgAudience===null && empty.highestSalary===0 && empty.lifetimeSalary===0 && empty.nominations===0 && empty.biggestHit===null);
const stats=computeCareerStats([{id:'m1',movieTitle:'Hit',worldwideGross:200e6,criticRating:90,audienceRating:88,playerEarnings:500000,genre:'Drama',awardsNominated:2} as any],[{salary:250000} as any],[{id:'t1'} as any],[],1);
ok('real stats', stats.avgCritic===90 && stats.highestSalary===500000 && stats.lifetimeSalary===750000 && stats.nominations===2 && stats.genreBreakdown[0].genre==='Drama');
// Achievements 60+, permanent
ok('60+ achievements', ACHIEVEMENTS.length>=60);
const player:any={money:2000000,fans:200000,fameXp:600,moviesCompleted:6,awardsWon:2,leadRolesCount:5,principalRolesCount:6,isUnionMember:true,dateWeek:60,dateYear:2027,age:24,netWorth:3000000,empire:{indieStudioOwned:true,realEstateUnits:3},representation:{agent:{},manager:{}},activeRelationshipId:'x',childrenCount:1};
const metrics=buildMetrics({player,released:[],booked:[],trophies:[],awardHistory:[],socialFollowers:50000,relationships:[{relationshipLevel:85,stage:'Married'}],legacy:s3,historyCount:30});
let ev=evaluateAchievements(emptyLegacy(),metrics,60,2027);
ok('achievements unlock', ev.progress.filter(a=>a.unlocked).length>=15 && ev.newlyUnlocked.length>=15);
const pctBefore=ev.pct;
const broke={...metrics,fans:0,'cash held':0,'fame XP':0};
ev=evaluateAchievements(ev.state,broke,61,2027);
ok('permanent unlocks + pct never drops', ev.pct>=pctBefore && ev.progress.find(a=>a.id==='fans_100k')!.unlocked);
ok('progress numbers', ev.progress.find(a=>a.id==='fans_10m')!.target===10000000);
// Photo scenes earned
const fresh=photoScenes({released:0,awardsWon:0,nominations:0,studioOwned:false,properties:0,fameXp:0,partner:false});
ok('fresh scenes locked honestly', fresh.filter(x=>x.unlocked).length===2 && !fresh.find(x=>x.id==='PREMIERE')!.unlocked);
const vet=photoScenes({released:3,awardsWon:1,nominations:2,studioOwned:true,properties:2,fameXp:800,partner:true});
ok('earned scenes unlock', vet.every(x=>x.unlocked));
// History dedupe/group
const evts:any=[{id:'1',year:2027,week:2,category:'RELEASE',title:'A',description:'x'},{id:'2',year:2027,week:2,category:'RELEASE',title:'A',description:'x'},{id:'3',year:2026,week:9,category:'MONEY',title:'B',description:'y'}];
ok('dedupe timeline', dedupeTimeline(evts).length===2);
ok('group by year', groupTimelineByYear(evts).length===2 && groupTimelineByYear(evts)[0].year===2027);
// Snapshots
let s5=pushSnapshot(emptyLegacy(),{week:1,year:2026,money:100,fans:0,fameXp:0,netWorth:100,movies:0});
s5=pushSnapshot(s5,{week:1,year:2026,money:200,fans:5,fameXp:1,netWorth:200,movies:0});
ok('snapshot replaces same week', s5.snapshots.length===1 && s5.snapshots[0].money===200);
console.log(`roadmap3-3: ${pass} passed, ${fail} failed (${ACHIEVEMENTS.length} achievements)`);
if(fail) process.exit(1);
