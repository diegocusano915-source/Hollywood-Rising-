import * as F from '../src/services/foundationEngine';
let pass=0,fail=0;const ok=(c:boolean,n:string)=>{c?pass++:fail++;console.log(`${c?'✓':'✗ FAIL'} ${n}`)};
const base:any={isEstablished:true,name:'Test Foundation',endowmentPool:5000000,totalDonated:0,goodwillScore:60,taxDeductionsClaimed:0,causes:[]};
// staff
ok(F.FOUNDATION_ROLES.length===7,'7 staff roles with duties');
ok(F.staffCandidates('Foundation Director').length===3,'3 candidates per role');
ok(F.hireFoundationStaff(base,'Foundation Director').ok&&F.hireFoundationStaff(base,'Chief Fundraiser').ok&&F.hireFoundationStaff(base,'Independent Auditor').ok,'hire director/fundraiser/auditor');
ok(!F.hireFoundationStaff(base,'Foundation Director').ok,'no double hire');
ok(F.staffWages(base)>0,'weekly wages');
const sev=F.fireFoundationStaff(base,'Chief Fundraiser');ok(sev.ok&&sev.severance>0,'fire severance from endowment');
F.hireFoundationStaff(base,'Chief Fundraiser');
// projects
ok(F.FOUNDATION_PROJECTS.length===12,'12 country projects');
ok(new Set(F.FOUNDATION_PROJECTS.map(p=>p.country)).size>=10,'10+ countries');
ok(F.startProject(base,'wells_et').ok,'start water project');
ok(!F.startProject(base,'wells_et').ok,'no duplicate active project');
const poor:any={...base,endowmentPool:10,projects:[]};ok(!F.startProject(poor,'hospital_ng').ok,'needs endowment');
// weekly: lives, donations, wages, no double
const before=base.endowmentPool;
const wk=F.foundationWeekTick(base,1000,{fameXp:800,fans:500000});
ok(wk.lives>0&&(base.livesImpacted||0)>0,'lives impacted accrue from running project');
ok(wk.donations>0,'fundraiser brings donations');
ok(wk.wages>0,'wages paid');
ok(F.foundationWeekTick(base,1000,{fameXp:800,fans:0}).lives===0,'no double tick');
ok(base.countriesServed.includes('Ethiopia'),'country served tracked');
// project completion
let done=false;for(let w=1001;w<1030;w++){const r=F.foundationWeekTick(base,w,{fameXp:800,fans:1000});if(r.log.some(l=>l.includes('completed')))done=true;}
ok(done&&base.projects[0].status==='COMPLETED','project completes with lives total');
// misuse scandal without auditor
const risky:any={isEstablished:true,name:'R',endowmentPool:5000000,totalDonated:0,goodwillScore:60,taxDeductionsClaimed:0,causes:[],staff:[],projects:[]};
let scandal=false;for(let w=2000;w<2020;w++){const r=F.foundationWeekTick(risky,w,{fameXp:0,fans:0});if(r.log.some(l=>l.includes('SCANDAL')))scandal=true;}
ok(scandal,'misuse scandal when hoarding unaudited');
const safe:any={...risky,endowmentPool:5000000,misuseRisk:20,staff:[],projects:[]};
F.hireFoundationStaff(safe,'Independent Auditor');
for(let w=3000;w<3010;w++)F.foundationWeekTick(safe,w,{fameXp:0,fans:0});
ok((safe.misuseRisk||0)<20,'auditor cuts misuse risk');
// unpaid staff resign
const broke:any={isEstablished:true,name:'B',endowmentPool:100,totalDonated:0,goodwillScore:50,taxDeductionsClaimed:0,causes:[],projects:[]};
F.hireFoundationStaff(broke,'Foundation Director');
const br=F.foundationWeekTick(broke,4000,{fameXp:0,fans:0});
ok(broke.staff.length===0&&br.log.some(l=>l.includes('resigned')),'unpaid staff resign');
// reports
const rep:any={isEstablished:true,name:'P',endowmentPool:100000,totalDonated:5000,goodwillScore:50,taxDeductionsClaimed:0,causes:[],projects:[]};
F.foundationWeekTick(rep,13,{fameXp:0,fans:0});
ok((rep.reports||[]).length===1,'quarterly impact report');
// legacy charity consolidation migration once
const leg:any={isEstablished:false,name:'L',endowmentPool:0,totalDonated:0,goodwillScore:50,taxDeductionsClaimed:0,causes:[]};
const m=F.migrateLegacyCharities(leg,[{name:"Children's Hospital Medical Pavilion",category:'Hospitals',totalDonated:2000000},{name:'Named Philanthropic Family Foundation',category:'Foundations',totalDonated:100000,isFoundationEstablished:true}]);
ok(m.total===2100000&&leg.totalDonated===2100000&&leg.isEstablished,'legacy charities migrate into foundation');
ok(F.migrateLegacyCharities(leg,[{name:'X',category:'Hospitals',totalDonated:999}]).total===0&&leg.totalDonated===2100000,'migration only once, no double count');
console.log(`\n${pass}/${pass+fail} passed`);if(fail)process.exit(1);
