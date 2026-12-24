import * as F from '../src/services/fanClubEngine';
let pass=0,fail=0;const ok=(c:boolean,n:string)=>{c?pass++:fail++;console.log(`${c?'✓':'✗ FAIL'} ${n}`)};
const base=(members:number):any=>({isCreated:true,name:'Test Army',membersCount:members,freeMembers:0,silverMembers:0,goldVipMembers:0,weeklyDuesRevenue:0,announcements:[],hostedEventsCount:0,tierCounts:F.splitTiers(members),feed:[],loyalty:70,lastEngagedAbsWeek:100});
const ctx=(o:any={})=>({fans:1000000,fameXp:2000,absWeek:101,freshRelease:false,scandalSeverity:null,reputation:70,...o});
// demands spawn + fulfill rewards
let s=base(5000); let t=F.processFanClubWeek(s,ctx({absWeek:102}));
ok((s.demands||[]).some((d:any)=>d.status==='PENDING'),'demand spawns');
const dem=s.demands[0]; const r=F.fulfillDemand(s,dem.id,102);
ok(r.ok&&r.reward>0&&r.fanDelta>0&&s.demandsDone===1,'fulfill demand rewards fans+money');
ok(!F.fulfillDemand(s,dem.id,102).ok,'no double fulfill');
// ignore loses members/fans
s=base(5000); F.makeDemand(s,200); const m0=s.membersCount;
const ig=F.ignoreDemand(s,s.demands[0].id);
ok(ig.ok&&ig.fanDelta<0&&s.membersCount<m0,'ignore demand loses members+fans');
// expired demand in tick loses fans
s=base(5000); F.makeDemand(s,300); s.lastEngagedAbsWeek=303;
t=F.processFanClubWeek(s,ctx({absWeek:303}));
ok(s.demands.some((d:any)=>d.status==='EXPIRED')&&t.fanDelta<0,'expired demand fan penalty in tick');
// library views + revenue weekly
s=base(10000); const lib=F.addLibraryItem(s,'VIDEO','Exclusive video',100);
ok(lib.ok&&lib.cost>0&&s.library.length===1,'library item added');
t=F.processFanClubWeek(s,ctx({absWeek:101}));
ok(s.library[0].views>0&&t.launchRevenue>0,'library views pay bank');
// drops sell weekly, end after 3 weeks, no double live
s=base(20000); const dr=F.launchDrop(s,'MERCH',100);
ok(dr.ok&&dr.cost>0,'merch drop launched');
ok(!F.launchDrop(s,'MERCH',100).ok,'no double live drop');
let rev=0; for(let w=101;w<=103;w++){rev+=F.processFanClubWeek(s,ctx({absWeek:w})).launchRevenue;}
ok(s.drops[0].unitsSold>0&&s.drops[0].revenue>0&&rev>0,'drop sells, money to bank');
ok(s.drops[0].status==='ENDED','drop ends after 3 weeks');
// polls vote + close
s=base(8000); ok(F.createPoll(s,100).ok,'poll created');
ok(!F.createPoll(s,100).ok,'one open poll');
ok(F.endorsePoll(s,s.polls[0].id,0).ok,'endorse poll option');
for(let w=101;w<=102;w++)F.processFanClubWeek(s,ctx({absWeek:w}));
ok(s.polls[0].options.some((o:any)=>o.votes>0),'poll votes accrue');
ok(s.polls[0].status==='CLOSED','poll closes');
// leaderboard + rivals + battle once/week
s=base(50000); s.loyalty=95; F.processFanClubWeek(s,ctx({absWeek:101}));
ok((s.leaderboard||[]).length===8&&!!s.leaderboard[0].portrait,'leaderboard 8 top fans w portraits');
ok((s.rivalClubs||[]).length===4,'4 rival clubs');
const b=F.startFanBattle(s,s.rivalClubs[2].id,102);
ok(b.ok&&typeof b.won==='boolean','fan battle runs');
ok(!F.startFanBattle(s,s.rivalClubs[0].id,102).ok,'one battle per week');
ok(F.clubRank(s).total===5,'club rank of 5');
// no double tick
s=base(10000); const t1=F.processFanClubWeek(s,ctx({absWeek:150}));
const t2=F.processFanClubWeek(s,ctx({absWeek:150}));
ok(t1.dues>0&&t2.dues===0&&t2.launchRevenue===0,'no double tick');
// legacy migration
const leg:any={isCreated:true,name:'Old',membersCount:100,freeMembers:0,silverMembers:0,goldVipMembers:0,weeklyDuesRevenue:0,announcements:[],hostedEventsCount:0,tierCounts:F.splitTiers(100),feed:[]};
F.ensureFanClub(leg);
ok(Array.isArray(leg.library)&&Array.isArray(leg.demands)&&leg.rivalClubs.length===4,'legacy club migrates');
console.log(`roadmap4-5 ${pass}/${pass+fail}`); if(fail)process.exit(1);
