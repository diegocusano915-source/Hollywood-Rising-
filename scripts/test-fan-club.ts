import { processFanClubWeek, presaleBoostPct, splitTiers, weeklyDues, weeklyPerkCosts, runConvention, startFanProject, CONVENTIONS, engageFanClub } from '../src/services/fanClubEngine';
import type { FanClubState } from '../src/types/representation';
let pass=0,fail=0; const ok=(c:boolean,m:string)=>{c?pass++:(fail++,console.log('FAIL',m))};
const base=(members:number):FanClubState=>({isCreated:true,name:'Test Army',membersCount:members,freeMembers:0,silverMembers:0,goldVipMembers:0,weeklyDuesRevenue:0,announcements:[],hostedEventsCount:0,tierCounts:splitTiers(members),feed:[],loyalty:60,lastEngagedAbsWeek:100});
const ctx=(o:any={})=>({fans:100000,fameXp:2000,absWeek:101,freshRelease:false,scandalSeverity:null,reputation:60,...o});
// tiers/dues/perks
ok(Object.values(splitTiers(10000)).reduce((a,b)=>a+b,0)===10000,'tiers sum');
ok(weeklyDues(splitTiers(10000))>0,'dues positive');
ok(weeklyPerkCosts(splitTiers(10000))<weeklyDues(splitTiers(10000)),'perks below dues');
// presale earned + capped
ok(presaleBoostPct(0,100)===0,'no members no presale');
ok(presaleBoostPct(100000,100)<=18 && presaleBoostPct(100000,100)>presaleBoostPct(100,100),'presale scales capped');
// joins capped by fans
let s=base(0); let t=processFanClubWeek(s,ctx({fans:1000}));
ok(s.membersCount<=250,'members capped 25% fans '+s.membersCount);
ok(t.joined>0,'joins happen');
// scandal churn
s=base(10000); const before=s.membersCount; t=processFanClubWeek(s,ctx({scandalSeverity:'CRITICAL',fans:10000}));
ok(t.churned>500,'critical scandal churn '+t.churned); ok(s.loyalty!<60,'loyalty drops scandal');
// neglect churn/loyalty
s=base(10000); s.lastEngagedAbsWeek=80; t=processFanClubWeek(s,ctx({fans:40000}));
ok(s.loyalty!<60,'neglect loyalty drops'); ok((s.churnRate||0)>1,'neglect churn up');
// president elected matched
s=base(500); processFanClubWeek(s,ctx());
ok(!!s.president,'president elected'); ok(!!s.president?.portrait && !!s.president?.name,'president identity');
// president drama on neglect
s=base(500); s.lastEngagedAbsWeek=70; s.president={name:'Test Pres',gender:'Female',portrait:'x',sinceAbsWeek:90,approval:30,termWeeks:26,drama:null};
t=processFanClubWeek(s,ctx()); ok(!!s.president.drama,'president drama neglect');
// project completes/fails by loyalty
s=base(5000); s.loyalty=90; startFanProject(s,'CHARITY',101);
for(let w=102;w<=106;w++) processFanClubWeek(s,ctx({absWeek:w}));
ok(s.projects![0].status==='COMPLETED','loyal project completes '+s.projects![0].status+' '+s.projects![0].raised+'/'+s.projects![0].goal);
// convention attendance real cap
s=base(2000); s.loyalty=80; const r=runConvention(s,CONVENTIONS[1],101);
ok(r.attendance<=2000 && r.attendance>0,'convention attendance capped'); ok(r.revenue===r.attendance*60,'convention revenue real');
// tiny club convention flops
s=base(60); s.loyalty=30; const r2=runConvention(s,CONVENTIONS[0],101);
ok(r2.profit<0,'tiny disloyal convention loses money');
// engage resets neglect
s=base(1000); engageFanClub(s,200); ok(s.lastEngagedAbsWeek===200,'engage resets clock');
// dues tick money
s=base(10000); t=processFanClubWeek(s,ctx()); ok(t.dues>0 && t.perkCosts>=0,'tick dues/perks');
console.log(`fan-club ${pass}/${pass+fail}`); if(fail) process.exit(1);
