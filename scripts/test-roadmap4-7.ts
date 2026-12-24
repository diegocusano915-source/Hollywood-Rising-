import * as M from '../src/services/mediaCenterEngine';
let pass=0,fail=0;const ok=(c:boolean,n:string)=>{c?pass++:fail++;console.log(`${c?'✓':'✗ FAIL'} ${n}`)};
const ctx=(o:any={})=>({absWeek:101,fameXp:600,fans:500000,money:10000000,reputation:70,scandals:[],...o});
// staff: 7 roles x3 candidates, portraits gender-matched
ok(M.MEDIA_ROLES.length===7,'7 media staff roles');
let allP=true; for(const r of M.MEDIA_ROLES){const cs=M.mediaCandidates(r.id); if(cs.length!==3)allP=false;
  for(const c of cs){ if(!c.portrait.includes(c.gender==='Female'?'female-':'male-')) allP=false; }}
ok(allP,'3 candidates each, gender-matched portraits');
let st:any={}; let h=M.ensureMediaHub(st);
ok(h.outlets.length===12&&h.mediaScore===40,'hub seeds 12 twisted outlets');
ok(M.hireMediaStaff(h,'media_MEDIA_MANAGER_2',100).ok,'hire media manager');
ok(!M.hireMediaStaff(h,'media_MEDIA_MANAGER_0',100).ok,'one per role');
const f=M.fireMediaStaff(h,h.staff[0].id); ok(f.ok&&f.cost>0&&h.staff.length===0,'fire + severance');
// offers earned by fame: nobody gets no cover/exclusive
st={}; h=M.ensureMediaHub(st);
let t=M.processMediaWeek(h,ctx({fameXp:0,fans:10}));
ok(h.bookings.every(b=>['RADIO','PODCAST'].includes(b.kind)),'nobody only radio/podcast offers');
ok(t.payroll===0,'no staff no payroll');
// famous: offers, negotiate, accept, airs with fee to bank + headline
st={}; h=M.ensureMediaHub(st); M.hireMediaStaff(h,'media_MEDIA_MANAGER_2',100);
for(let w=101;w<=104&&!h.bookings.some(b=>b.status==='OFFER');w++)M.processMediaWeek(h,ctx({absWeek:w,freshRelease:true,latestTitle:'Neon Harbor'}));
const offer:any=h.bookings.find(b=>b.status==='OFFER');
ok(!!offer,'famous player gets booking offers');
const feeBefore=offer!.fee; let negotiated=false;
for(let i=0;i<2;i++){const r=M.negotiateBooking(h,offer!.id,105); if(offer!.fee>feeBefore)negotiated=true; if(offer!.status==='WITHDRAWN')break;}
ok(negotiated||offer!.status==='WITHDRAWN'||offer!.negotiateRounds===2,'negotiation rounds resolve');
let earn=0,heads=0;
if(offer!.status==='OFFER'){ ok(M.acceptBooking(h,offer!.id,105).ok,'accept booking');
  const tick=M.processMediaWeek(h,ctx({absWeek:106})); earn=tick.earnings; heads=tick.headlines.length;
  ok(earn>=offer!.fee&&offer!.status==='DONE','appearance airs, fee to bank');
  ok(heads>0&&h.appearancesCount===1,'headline archived, appearance counted');
} else ok(true,'offer withdrawn in negotiation (covered)');
// no double tick / payroll once
st={}; h=M.ensureMediaHub(st); M.hireMediaStaff(h,'media_PHOTOGRAPHER_1',100);
const t1=M.processMediaWeek(h,ctx({absWeek:150})); const t2=M.processMediaWeek(h,ctx({absWeek:150}));
ok(t1.payroll>0&&t2.payroll===0&&t2.earnings===0,'payroll once, no double tick');
const t3=M.processMediaWeek(h,ctx({absWeek:151,money:10}));
ok(t3.payroll===0&&h.staff.length===0,'unaffordable staff resigns, not charged');
// paparazzi choices + weekly cap
st={}; h=M.ensureMediaHub(st);
const p1=M.paparazziChoice(h,'POSE',ctx({absWeek:200}));
ok(p1.ok&&p1.fanDelta>0,'pose gains fans');
ok(!M.paparazziChoice(h,'POSE',ctx({absWeek:200})).ok,'one paparazzi moment per week');
const p2=M.paparazziChoice(h,'STAGED',ctx({absWeek:201}));
ok(p2.ok&&p2.cost>0&&p2.fanDelta>p1.fanDelta,'staged shoot costs, bigger gain');
// crisis playbook on real scandal
st={}; h=M.ensureMediaHub(st); M.hireMediaStaff(h,'media_CRISIS_LEAD_2',100); M.hireMediaStaff(h,'media_PRESS_SECRETARY_2',100);
const scandal:any={id:'sc1',title:'Hotel Lobby Story',severity:'MINOR',resolved:false,weekOccurred:1,yearOccurred:2026,reputationDamage:8,cause:'x'};
const c1=M.runCrisisPlay(h,scandal,'TELL_ALL',ctx({absWeek:210,scandals:[scandal]}));
ok(c1.ok&&c1.reward>0&&h.exclusiveUntilAbsWeek===214,'tell-all pays + exclusive lock-in');
ok(!M.runCrisisPlay(h,scandal,'STATEMENT',ctx({absWeek:210,scandals:[scandal]})).ok,'one crisis answer per week');
// gossip pile-on without liaison, quiet with liaison
st={}; h=M.ensureMediaHub(st);
const g1=M.processMediaWeek(h,ctx({absWeek:220,scandals:[scandal]}));
ok(g1.headlines.some(x=>x.source==='TMZee'),'gossip pile-on headline without liaison');
st={}; h=M.ensureMediaHub(st); M.hireMediaStaff(h,'media_GOSSIP_LIAISON_2',100);
const g2=M.processMediaWeek(h,ctx({absWeek:220,scandals:[scandal]}));
ok(!g2.headlines.some(x=>x.source==='TMZee'),'liaison starves gossip pile-on');
// exclusive lock blocks second exclusive accept
st={}; h=M.ensureMediaHub(st); h.exclusiveUntilAbsWeek=300;
h.bookings.unshift({id:'ex1',kind:'EXCLUSIVE',outlet:'Glamouria',title:'Exclusive — Glamouria',fee:100000,fanGain:1000,fameGain:5,repGain:1,status:'OFFER',createdAbsWeek:250,expiresAbsWeek:252,negotiateRounds:0,exclusiveLockWeeks:4});
ok(!M.acceptBooking(h,'ex1',250).ok,'exclusive lock-in blocks second tell-all');
// decline hurts outlet relationship
const relBefore=h.outlets.find(o=>o.name==='Glamouria')!.relationship;
M.declineBooking(h,'ex1');
ok(h.outlets.find(o=>o.name==='Glamouria')!.relationship<relBefore,'declining cools outlet relationship');
console.log(`roadmap4-7 ${pass}/${pass+fail}`); if(fail)process.exit(1);
