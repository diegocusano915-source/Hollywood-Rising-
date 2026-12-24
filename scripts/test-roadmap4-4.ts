import * as A from '../src/services/academyEngine';
let pass=0,fail=0;const ok=(c:boolean,n:string)=>{c?pass++:fail++;console.log(`${c?'✓':'✗ FAIL'} ${n}`)};
const base:any={isOpen:true,name:'Test Academy',campusLevel:1,teachersCount:0,students:[],totalGraduates:0,weeklyTuitionIncome:0,weeklyOperationalCost:0,scholarshipsAwarded:0};
// classes & coaches
ok(A.ACADEMY_CLASSES.length===10,'10 classes');
ok(A.coachCandidates('method').length===3,'3 coach candidates');
ok(A.hireCoach(base,'method').ok&&A.hireCoach(base,'comedy').ok,'hire coaches');
ok(!A.hireCoach(base,'method').ok,'no double coach per class');
ok(base.coaches[0].portrait.includes('assets/relationships/'),'coach offline portrait');
const sev=A.fireCoach(base,base.coaches[1].id);ok(sev.ok&&sev.severance>0,'fire coach severance');
A.hireCoach(base,'comedy');
// manager
ok(A.managerCandidates().length===3,'3 director candidates');
ok(A.hireManager(base).ok&&!A.hireManager(base).ok,'hire director once');
// admissions arrive from fame, admit + scholarship
let wk=A.academyWeekTick(base,1000,{fameXp:1500,fans:500000});
ok((base.applicants||[]).length>0,'applicants arrive');
ok(A.academyWeekTick(base,1000,{fameXp:1500,fans:0}).tuition===0,'no double tick');
const app=base.applicants[0];
ok(!!app.portrait&&!!app.gender&&!!app.skills,'applicant portrait/gender/skills');
ok(A.admitApplicant(base,app.id,false).ok,'admit paying student');
const app2=base.applicants[0];
if(app2)ok(A.admitApplicant(base,app2.id,true).ok&&base.scholarshipsAwarded===1,'admit on scholarship');
// tuition honest: only paying students
const prev=A.academyWeeklyPreview(base);
ok(prev.paying===1&&prev.tuition===A.tuitionPerStudent(base),'tuition only from paying student');
ok(prev.ops>0&&prev.net===prev.tuition+prev.royalties-prev.ops,'net = tuition+royalties-ops');
// skills grow in class with coach
const stu=base.students.find((s:any)=>!s.scholarship);
stu.classId='method';const before=stu.skills.acting;
for(let w=1001;w<1011;w++)A.academyWeekTick(base,w,{fameXp:1500,fans:1000});
ok(stu.skills.acting>before,'acting skill grows with coach');
ok((base.lifetimeTuition||0)>0,'lifetime tuition tracked');
// scholarship award waives tuition + prestige
stu.status='Enrolled';stu.scholarship=false;const p0=base.prestige;ok(A.awardScholarship(base,stu.id).ok&&base.prestige>p0,'scholarship prestige up');
ok(A.academyWeeklyPreview(base).paying===0,'scholarship student pays 0');
// showcase needs students, pays tickets, cooldown
for(let i=0;i<4;i++){const ap=A.makeApplicant(2000,i,60);base.applicants.push(ap);A.admitApplicant(base,ap.id,false);}
base.students.forEach((s:any,i:number)=>{if(s.status==='Enrolled')s.skillRating=70+i*4;});
const sh=A.runShowcase(base,2001,{fameXp:1500,fans:500000});
ok(sh.ok&&sh.ticketIncome>0&&sh.fansGained>0,'showcase tickets+fans');
ok(!A.runShowcase(base,2002,{fameXp:0,fans:0}).ok,'showcase cooldown');
// graduation + alumni royalties
const grad:any=base.students.find((s:any)=>s.status==='Enrolled');
grad.skillRating=95;grad.skills={acting:95,voice:90,movement:90,comedy:90,drama:95,screen:95};grad.weeksEnrolled=20;grad.classId='method';
let graduated=false,star=false;
for(let w=2100;w<2160;w++){const r=A.academyWeekTick(base,w,{fameXp:2000,fans:1000000});
  if(grad.status==='Graduated'||grad.status==='Star Actor')graduated=true;
  if(grad.status==='Star Actor')star=true;}
ok(graduated&&base.totalGraduates>0,'student graduates');
ok(star&&(grad.royaltyPerWeek||0)>0,'alumni star royalties');
// capacity gate
const tiny:any={isOpen:true,name:'T',campusLevel:1,teachersCount:0,students:[],totalGraduates:0,weeklyTuitionIncome:0,weeklyOperationalCost:0,scholarshipsAwarded:0,coaches:[],applicants:[]};
for(let i=0;i<30;i++){const ap=A.makeApplicant(3000,i,30);tiny.applicants.push(ap);A.admitApplicant(tiny,ap.id,false);}
ok(A.enrolledStudents(tiny).length<=A.academyCapacity(tiny),'capacity enforced');
// legacy migration: teachersCount + old students
const leg:any={isOpen:true,name:'Old',campusLevel:2,teachersCount:3,totalGraduates:5,weeklyTuitionIncome:0,weeklyOperationalCost:0,scholarshipsAwarded:0,
 students:[{id:'std_1',name:'Maya Lin',talentType:'Method Acting',skillRating:60,tuitionPaid:0,status:'Enrolled'}]};
A.ensureAcademy(leg);
ok(leg.coaches.length===3&&leg.students[0].skills&&leg.students[0].portrait,'legacy coaches/students migrate');
console.log(`\n${pass}/${pass+fail} passed`);if(fail)process.exit(1);
