import * as L from '../src/services/lawFirmEngine';
let pass=0,fail=0;const ok=(c:boolean,n:string)=>{c?pass++:fail++;console.log(`${c?'✓':'✗ FAIL'} ${n}`)};
const base=(o:any={}):any=>({hiredFirmTier:'None',weeklyRetainerFee:0,trademarks:[],lawsuits:[],contractsReviewedCount:0,willsReviewed:false,...o});
const ctx=(o:any={})=>({absWeek:101,fameXp:2000,fans:1000000,money:10000000,scandals:[],...o});
// candidates: 9 specialties x3, portraits gender-matched
ok(L.SPECIALTIES.length===9,'9 specialties incl paralegal+investigator');
let allPortraits=true; for(const sp of L.SPECIALTIES){const cs=L.lawCandidates(sp.id); if(cs.length!==3)allPortraits=false;
  for(const c of cs){ if(!c.portrait.includes(c.gender==='Female'?'female-':'male-')) allPortraits=false; }}
ok(allPortraits,'3 candidates each, gender-matched portraits');
// hire/fire + legacy sync
let s=base(); L.ensureLawFirm(s);
ok(L.hireLawStaff(s,'law_ENTERTAINMENT_2',100).ok,'hire entertainment lawyer');
ok(s.hiredFirmTier==='Beverly Hills Elite Legal'&&s.weeklyRetainerFee>0,'legacy tier/fee synced');
ok(!L.hireLawStaff(s,'law_ENTERTAINMENT_0',100).ok,'one per specialty');
const f=L.fireLawStaff(s,s.staff[0].id); ok(f.ok&&f.severance>0&&s.hiredFirmTier==='None','fire + severance, tier clears');
// legacy migration
s=base({hiredFirmTier:'Entertainment Law Boutique',weeklyRetainerFee:3500}); L.ensureLawFirm(s);
ok(s.staff.length===1&&s.staff[0].specialty==='ENTERTAINMENT'&&s.weeklyRetainerFee===3500,'legacy retainer migrates to named lawyer');
// case file court-ready + resolves with recovery
s=base(); L.hireLawStaff(s,'law_SOCIAL_2',100); L.hireLawStaff(s,'law_PARALEGAL_2',100); L.hireLawStaff(s,'law_INVESTIGATOR_2',100);
const oc=L.openCaseFile(s,'DEFAMATION','Defamation: blogger lies',100,2000,50000);
ok(oc.ok&&oc.cost>0,'case file opened');
ok(!L.openCaseFile(s,'DEFAMATION','dup',100).ok,'no duplicate open case');
ok(!L.openCaseFile(s,'CRIMINAL','x',100).ok,'needs criminal lawyer');
let sawCourt=false,earn=0;
for(let w=101;w<=108;w++){const t=L.processLawFirmWeek(s,ctx({absWeek:w})); earn+=t.earnings; if(s.caseFiles[0].status==='COURT_READY')sawCourt=true;}
ok(sawCourt,'case becomes COURT_READY');
ok(['WON','SETTLED'].includes(s.caseFiles[0].status)&&earn>0,'case resolves, recovery to bank');
// investigator: scandal proven/exaggerated/true path + many issues
s=base(); L.hireLawStaff(s,'law_INVESTIGATOR_2',100);
const scandal:any={id:'sc1',title:'Fake Hotel Story',severity:'CRITICAL',resolved:false,weekOccurred:1,yearOccurred:2026,reputationDamage:20,cause:'x'};
ok(L.startInvestigation(s,'SCANDAL','Fake Hotel Story',100,2000).ok,'scandal investigation starts');
ok(!L.startInvestigation(s,'SCANDAL','again',100).ok,'no duplicate investigation');
for(let w=101;w<=106;w++)L.processLawFirmWeek(s,ctx({absWeek:w,scandals:[scandal]}));
ok(s.investigations[0].status==='COMPLETE'&&!!s.investigations[0].finding,'scandal finding lands');
ok(L.INVESTIGATION_KINDS.length===9,'9 investigation kinds (many issues)');
s=base(); L.hireLawStaff(s,'law_INVESTIGATOR_2',100);
L.startInvestigation(s,'BACKEND_FRAUD','Studio Backend Fraud',100,5000);
let rec=0; for(let w=101;w<=106;w++)rec+=L.processLawFirmWeek(s,ctx({absWeek:w})).earnings;
ok(rec>0&&s.totalRecovered>0,'backend fraud investigation recovers money');
// offshore tax lawyer duty
s=base(); L.hireLawStaff(s,'law_OFFSHORE_TAX_2',100);
const tt=L.processLawFirmWeek(s,ctx({absWeek:101}));
ok(tt.offshoreRiskDelta<0&&tt.taxComplianceDelta>0,'offshore lawyer cuts risk, boosts compliance');
// payroll once / no double tick / resign if unaffordable
s=base(); L.hireLawStaff(s,'law_WILL_1',100);
const t1=L.processLawFirmWeek(s,ctx({absWeek:150})); const t2=L.processLawFirmWeek(s,ctx({absWeek:150}));
ok(t1.payroll>0&&t2.payroll===0&&t2.expenses===0,'payroll once, no double tick');
const t3=L.processLawFirmWeek(s,ctx({absWeek:151,money:10}));
ok(t3.payroll===0&&s.staff.length===0,'unaffordable staff resigns, not charged');
// will case sets willsReviewed
s=base(); L.hireLawStaff(s,'law_WILL_2',100); L.openCaseFile(s,'WILL','Will & Trust Review',100,0,0);
for(let w=101;w<=110;w++)L.processLawFirmWeek(s,ctx({absWeek:w}));
ok(s.willsReviewed===true,'will case reviews will');
console.log(`roadmap4-6 ${pass}/${pass+fail}`); if(fail)process.exit(1);
