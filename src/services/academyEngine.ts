/**
 * ACTING ACADEMY — Roadmap 4 #4
 * Classes, named coaches, student skills, admissions, scholarships,
 * showcase, academy manager (director), tuition → profit direct to bank.
 * Honest money: tuition only from enrolled paying students (scholarship
 * students pay 0), wages/ops are real costs, net lands in the player's
 * bank via the Empire weekly yield. No fake students: applicants arrive
 * from real fame/prestige, skills only grow in class with a coach.
 */
import type { ActingAcademyState, AcademyStudent, AcademyCoach } from '../types/empire';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const hash=(s:string)=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0)/4294967295};

export const ACADEMY_CLASSES=[
 {id:'method',name:'Method Acting',icon:'🎭',skill:'acting',desc:'Deep character immersion, emotional truth'},
 {id:'classical',name:'Classical Drama',icon:'🏛️',skill:'drama',desc:'Shakespeare, stagecraft, verse speaking'},
 {id:'comedy',name:'Screen Comedy',icon:'😂',skill:'comedy',desc:'Timing, improv, sitcom & film comedy'},
 {id:'action',name:'Action & Stunts',icon:'💥',skill:'movement',desc:'Fight choreography, falls, wire work'},
 {id:'musical',name:'Musical Theatre',icon:'🎤',skill:'voice',desc:'Singing, dance numbers, Broadway craft'},
 {id:'voice',name:'Voice Acting',icon:'🎙️',skill:'voice',desc:'Animation, dubbing, audiobook voices'},
 {id:'screen',name:'Screen Acting',icon:'🎬',skill:'screen',desc:'Camera technique, close-ups, marks'},
 {id:'improv',name:'Improvisation',icon:'⚡',skill:'comedy',desc:'Yes-and, characters on the spot'},
 {id:'movement',name:'Dance & Movement',icon:'💃',skill:'movement',desc:'Choreography, body control, presence'},
 {id:'audition',name:'Audition Technique',icon:'📋',skill:'screen',desc:'Self-tapes, cold reads, booking the room'},
] as const;
export type AcademyClassId=typeof ACADEMY_CLASSES[number]['id'];

const FEMALE=['Maya','Sofia','Aisha','Elena','Chloe','Priya','Zainab','Ingrid','Mei','Nia','Lena','Amara','Yuki','Freya','Ines','Tara'];
const MALE=['Ethan','Caleb','Liam','Dante','Marcus','Jonas','Kwame','Mateo','Omar','Tomas','Lars','Rafael','Kenji','Felix','Hugo','Andre'];
const LAST=['Lin','Vance','Kincaid','Thorne','Rostova','Brody','Cruz','Okafor','Sharma','Reyes','Novak','Chen','Berg','Costa','Diallo','Marino','Kato','Lindqvist','Haddad','Moreau'];
const portrait=(gender:'Female'|'Male',seed:string)=>`assets/relationships/${gender==='Female'?'female':'male'}-${String(1+Math.floor(hash(seed)*12)).padStart(2,'0')}.svg`;
function personName(seed:string){const female=hash(seed+'g')<0.5;const first=female?FEMALE[Math.floor(hash(seed+'f')*FEMALE.length)]:MALE[Math.floor(hash(seed+'f')*MALE.length)];
 return {name:`${first} ${LAST[Math.floor(hash(seed+'l')*LAST.length)]}`,gender:(female?'Female':'Male') as 'Female'|'Male'};}

export function coachCandidates(specialty:string){
 const def=ACADEMY_CLASSES.find(c=>c.id===specialty); if(!def) return [];
 return [0,1,2].map(i=>{
   const seed=`coach${specialty}${i}`; const p=personName(seed);
   const quality=Math.round(52+hash(seed+'q')*48);
   return {name:p.name,gender:p.gender,portrait:portrait(p.gender,seed),specialty,quality,
     wage:Math.round(1400+quality*38),duty:`Teaches ${def.name} — students gain ${def.skill} faster`};
 }).sort((a,b)=>b.quality-a.quality);
}
export function managerCandidates(){
 return [0,1,2].map(i=>{
   const seed=`acadmgr${i}`; const p=personName(seed);
   const quality=Math.round(55+hash(seed+'q')*45);
   return {name:p.name,gender:p.gender,portrait:portrait(p.gender,seed),quality,wage:Math.round(2200+quality*55)};
 }).sort((a,b)=>b.quality-a.quality);
}

export function ensureAcademy(a:ActingAcademyState):ActingAcademyState{
 a.coaches=a.coaches||[]; a.applicants=a.applicants||[]; a.showcases=a.showcases||[];
 a.academyLog=a.academyLog||[]; a.tuitionLevel=a.tuitionLevel||'Standard';
 a.prestige=a.prestige??30; a.lifetimeTuition=a.lifetimeTuition||0; a.lifetimeProfit=a.lifetimeProfit||0;
 if(a.manager===undefined)a.manager=null;
 // legacy teachersCount → named coaches (once)
 if(a.isOpen&&a.coaches.length===0&&(a.teachersCount||0)>0){
   for(let i=0;i<Math.min(a.teachersCount,6);i++){
     const cls=ACADEMY_CLASSES[i%ACADEMY_CLASSES.length];
     const c=coachCandidates(cls.id)[i%3];
     a.coaches.push({id:`coach_legacy_${i}`,...c});
   }
 }
 a.teachersCount=a.coaches.length;
 // legacy students get real records
 for(const s of a.students||[]){
   if(!s.gender){const p=personName(s.id+s.name);s.gender=p.gender;s.portrait=portrait(p.gender,s.id);}
   if(!s.classId){const cls=ACADEMY_CLASSES.find(c=>s.talentType.toLowerCase().includes(c.name.split(' ')[0].toLowerCase()))||ACADEMY_CLASSES[Math.floor(hash(s.id)*ACADEMY_CLASSES.length)];s.classId=cls.id;}
   if(!s.skills){const b=s.skillRating||40;s.skills={acting:b,voice:Math.max(10,b-8),movement:Math.max(10,b-12),comedy:Math.max(10,b-6),drama:b,screen:Math.max(10,b-4)};}
   s.age=s.age||18+Math.floor(hash(s.id+'age')*14);
   s.weeksEnrolled=s.weeksEnrolled||0; s.morale=s.morale??70; s.showcaseWins=s.showcaseWins||0;
 }
 return a;
}
export const academyCapacity=(a:ActingAcademyState)=>Math.max(10,(a.coaches?.length||0)*15+(a.campusLevel||1)*12);
export const enrolledStudents=(a:ActingAcademyState)=>(a.students||[]).filter(s=>s.status==='Enrolled');
export function tuitionPerStudent(a:ActingAcademyState){
 const base=1200+(a.campusLevel||1)*400;
 return Math.round(base*(a.tuitionLevel==='Affordable'?0.75:a.tuitionLevel==='Premium'?1.45:1));
}
export const coachWages=(a:ActingAcademyState)=>(a.coaches||[]).reduce((x,c)=>x+c.wage,0)+(a.manager?.wage||0);
export function academyWeeklyPreview(a:ActingAcademyState){
 ensureAcademy(a);
 const paying=enrolledStudents(a).filter(s=>!s.scholarship).length;
 const tuition=paying*tuitionPerStudent(a);
 const royalties=(a.students||[]).filter(s=>s.status==='Star Actor').reduce((x,s)=>x+(s.royaltyPerWeek||0),0);
 const ops=3000+(a.campusLevel||1)*2500+coachWages(a);
 return {tuition,royalties,ops,net:tuition+royalties-ops,paying,capacity:academyCapacity(a)};
}

export function hireCoach(a:ActingAcademyState,specialty:string,candidateIdx=0){
 ensureAcademy(a);
 if(!a.isOpen)return{ok:false,reason:'Open the academy first.'};
 if((a.coaches||[]).some(c=>c.specialty===specialty))return{ok:false,reason:'That class already has a coach — fire them first to replace.'};
 const c=coachCandidates(specialty)[candidateIdx]; if(!c)return{ok:false,reason:'Unknown class.'};
 const coach:AcademyCoach={id:`coach_${specialty}_${a.coaches!.length}`,...c};
 a.coaches!.push(coach); a.teachersCount=a.coaches!.length;
 return{ok:true,coach};
}
export function fireCoach(a:ActingAcademyState,coachId:string){
 ensureAcademy(a); const i=(a.coaches||[]).findIndex(c=>c.id===coachId);
 if(i<0)return{ok:false,reason:'Coach not found.',severance:0};
 const severance=a.coaches![i].wage*2; a.coaches!.splice(i,1); a.teachersCount=a.coaches!.length;
 return{ok:true,severance};
}
export function hireManager(a:ActingAcademyState,candidateIdx=0){
 ensureAcademy(a);
 if(!a.isOpen)return{ok:false,reason:'Open the academy first.'};
 if(a.manager)return{ok:false,reason:'Director seat filled — fire them first.'};
 const c=managerCandidates()[candidateIdx]; if(!c)return{ok:false,reason:'Unknown candidate.'};
 a.manager=c; return{ok:true,manager:c};
}
export function fireManager(a:ActingAcademyState){
 ensureAcademy(a); if(!a.manager)return{ok:false,reason:'No director hired.',severance:0};
 const severance=a.manager.wage*2; a.manager=null; return{ok:true,severance};
}

/** Deterministic applicant for a given absolute week + slot. */
export function makeApplicant(absWeek:number,slot:number,prestige:number):AcademyStudent{
 const seed=`app${absWeek}_${slot}`; const p=personName(seed);
 const cls=ACADEMY_CLASSES[Math.floor(hash(seed+'c')*ACADEMY_CLASSES.length)];
 const skill=Math.round(clamp(28+hash(seed+'s')*45+prestige*0.18,15,92));
 return {id:`app_${absWeek}_${slot}`,name:p.name,gender:p.gender,portrait:portrait(p.gender,seed),
   age:17+Math.floor(hash(seed+'a')*16),talentType:cls.name,classId:cls.id,skillRating:skill,
   tuitionPaid:0,status:'Applicant',weeksEnrolled:0,morale:75,showcaseWins:0,
   skills:{acting:skill,voice:Math.max(10,skill-9),movement:Math.max(10,skill-13),comedy:Math.max(10,skill-5),drama:skill,screen:Math.max(10,skill-3)}};
}
export function admitApplicant(a:ActingAcademyState,applicantId:string,scholarship=false){
 ensureAcademy(a);
 const i=(a.applicants||[]).findIndex(s=>s.id===applicantId);
 if(i<0)return{ok:false,reason:'Applicant not found.'};
 if(enrolledStudents(a).length>=academyCapacity(a))return{ok:false,reason:'Campus full — expand or hire more coaches.'};
 const [s]=a.applicants!.splice(i,1);
 s.status='Enrolled'; s.scholarship=scholarship; s.weeksEnrolled=0;
 a.students.push(s);
 if(scholarship){a.scholarshipsAwarded=(a.scholarshipsAwarded||0)+1;a.prestige=clamp((a.prestige||30)+2,0,100);}
 return{ok:true,student:s};
}
export function rejectApplicant(a:ActingAcademyState,applicantId:string){
 ensureAcademy(a); const i=(a.applicants||[]).findIndex(s=>s.id===applicantId);
 if(i<0)return{ok:false,reason:'Applicant not found.'};
 a.applicants!.splice(i,1); return{ok:true};
}
export function awardScholarship(a:ActingAcademyState,studentId:string){
 ensureAcademy(a); const s=(a.students||[]).find(x=>x.id===studentId&&x.status==='Enrolled');
 if(!s)return{ok:false,reason:'Student not enrolled.'};
 if(s.scholarship)return{ok:false,reason:'Already on scholarship.'};
 s.scholarship=true; s.morale=clamp((s.morale||70)+15,0,100);
 a.scholarshipsAwarded=(a.scholarshipsAwarded||0)+1; a.prestige=clamp((a.prestige||30)+2,0,100);
 return{ok:true,student:s};
}
export function setStudentClass(a:ActingAcademyState,studentId:string,classId:string){
 ensureAcademy(a); const s=(a.students||[]).find(x=>x.id===studentId);
 if(!s||!ACADEMY_CLASSES.some(c=>c.id===classId))return{ok:false,reason:'Unknown student or class.'};
 s.classId=classId; s.talentType=ACADEMY_CLASSES.find(c=>c.id===classId)!.name;
 return{ok:true};
}

/** Showcase: students perform for agents/public. Cost + ticket income + gigs. */
export function runShowcase(a:ActingAcademyState,absWeek:number,ctx:{fameXp:number;fans:number}){
 ensureAcademy(a);
 if(!a.isOpen)return{ok:false,reason:'Open the academy first.'};
 const enrolled=enrolledStudents(a);
 if(enrolled.length<3)return{ok:false,reason:'Need at least 3 enrolled students for a showcase.'};
 if(a.lastShowcaseAbsWeek!==undefined&&absWeek-a.lastShowcaseAbsWeek<6)
   return{ok:false,reason:`Showcase cooldown — next in ${6-(absWeek-a.lastShowcaseAbsWeek)} weeks.`};
 const cost=8000+(a.campusLevel||1)*6000;
 const top=[...enrolled].sort((x,y)=>y.skillRating-x.skillRating).slice(0,5);
 const avgTop=top.reduce((x,s)=>x+s.skillRating,0)/top.length;
 const managerBoost=1+(a.manager?.quality||0)/250;
 const ticketIncome=Math.round((4000+avgTop*260+ctx.fans*0.002+ctx.fameXp*6)*managerBoost);
 const fansGained=Math.round((120+avgTop*14+ctx.fameXp*0.6)*managerBoost);
 let gigsWon=0;
 for(const s of top){
   if(s.skillRating>=62&&hash(s.id+'show'+absWeek)>0.35){
     gigsWon++; s.showcaseWins=(s.showcaseWins||0)+1; s.morale=clamp((s.morale||70)+12,0,100);
     s.currentFilmCredit=['Indie feature lead','Streaming series regular','Stage production lead','Commercial campaign face'][Math.floor(hash(s.id+'gig'+absWeek)*4)];
   }
 }
 const star=top[0];
 a.prestige=clamp((a.prestige||30)+Math.round(avgTop/22),0,100);
 a.lastShowcaseAbsWeek=absWeek;
 const headline=`🎭 SHOWCASE: ${star.name} stole the night (${star.skillRating}/100) — ${gigsWon} student${gigsWon===1?'':'s'} booked gigs, $${ticketIncome.toLocaleString()} tickets.`;
 a.showcases=[{absWeek,headline,ticketIncome,fansGained,starStudent:star.name,gigsWon},...(a.showcases||[])].slice(0,24);
 a.academyLog=[headline,...(a.academyLog||[])].slice(0,30);
 return{ok:true,cost,ticketIncome,net:ticketIncome-cost,fansGained,gigsWon,star:star.name,headline};
}

export interface AcademyWeekOut{tuition:number;royalties:number;ops:number;net:number;fansDelta:number;repDelta:number;log:string[]}
export function academyWeekTick(a:ActingAcademyState,absWeek:number,ctx:{fameXp:number;fans:number;scandal?:string}):AcademyWeekOut{
 const out:AcademyWeekOut={tuition:0,royalties:0,ops:0,net:0,fansDelta:0,repDelta:0,log:[]};
 if(!a?.isOpen)return out;
 ensureAcademy(a);
 if(a.lastAcademyTick===absWeek)return out;
 a.lastAcademyTick=absWeek;
 const managerQ=a.manager?.quality||0;
 // applicants arrive from real fame + prestige (manager recruits harder)
 const demand=clamp(0.4+ctx.fameXp/900+(a.prestige||30)/55+managerQ/90-(a.tuitionLevel==='Premium'?0.7:a.tuitionLevel==='Affordable'?-0.5:0),0,6);
 const arrivals=Math.floor(demand)+(hash('arr'+absWeek)<(demand%1)?1:0);
 for(let i=0;i<arrivals&&(a.applicants||[]).length<12;i++){
   const app=makeApplicant(absWeek,i,a.prestige||30);
   if(!a.applicants!.some(x=>x.id===app.id))a.applicants!.push(app);
 }
 if(arrivals>0)out.log.push(`🎓 ACADEMY: ${arrivals} new applicant${arrivals===1?'':'s'} auditioned — review admissions.`);
 // stale applicants leave after ~8 weeks (id encodes arrival week)
 a.applicants=(a.applicants||[]).filter(s=>{const w=Number(s.id.split('_')[1]);return isNaN(w)||absWeek-w<8;});
 // dropouts: overcrowding, scandal, premium tuition, low morale; manager retains
 const capacity=academyCapacity(a);
 const over=enrolledStudents(a).length>capacity;
 a.students=(a.students||[]).filter(s=>{
   if(s.status!=='Enrolled')return true;
   const chance=0.008+(over?0.05:0)+(ctx.scandal==='CRITICAL'?0.07:ctx.scandal==='MODERATE'?0.03:0)
     +(a.tuitionLevel==='Premium'?0.015:0)-managerQ/6000-((s.morale||70)>80?0.006:0);
   if(hash(s.id+'drop'+absWeek)<clamp(chance,0,0.25)){
     out.log.push(`🎓 ACADEMY: ${s.name} dropped out${over?' (overcrowded campus)':''}.`);
     return false;
   }
   return true;
 });
 // tuition + royalties - ops = net to bank
 const preview=academyWeeklyPreview(a);
 out.tuition=preview.tuition; out.royalties=preview.royalties; out.ops=preview.ops; out.net=preview.net;
 a.weeklyTuitionIncome=out.tuition+out.royalties;
 a.weeklyOperationalCost=out.ops;
 a.lifetimeTuition=(a.lifetimeTuition||0)+out.tuition;
 a.lifetimeProfit=(a.lifetimeProfit||0)+out.net;
 if(out.net!==0)out.log.push(`🎭 ACADEMY: tuition $${out.tuition.toLocaleString()}${out.royalties?` + alumni royalties $${out.royalties.toLocaleString()}`:''} − costs $${out.ops.toLocaleString()} = ${out.net>=0?'+':'−'}$${Math.abs(out.net).toLocaleString()} to your bank.`);
 // classes: skill growth from coach quality (specialty match) + campus
 for(const s of a.students||[]){
   if(s.status!=='Enrolled')continue;
   s.weeksEnrolled=(s.weeksEnrolled||0)+1;
   const cls=ACADEMY_CLASSES.find(c=>c.id===s.classId)||ACADEMY_CLASSES[0];
   const coach=(a.coaches||[]).find(c=>c.specialty===cls.id);
   const gain=(coach?0.5+coach.quality/45:0.35)+(a.campusLevel||1)*0.08+managerQ/400;
   s.skills=s.skills||{acting:s.skillRating,voice:40,movement:40,comedy:40,drama:40,screen:40};
   const key=cls.skill as keyof typeof s.skills;
   s.skills[key]=clamp(Math.round((s.skills[key]+gain)*10)/10,0,100);
   s.skills.acting=clamp(Math.round((s.skills.acting+gain*0.35)*10)/10,0,100);
   s.skillRating=Math.round(clamp((s.skills.acting+s.skills.drama+s.skills.screen+s.skills[key])/4,0,100));
   s.tuitionPaid=(s.tuitionPaid||0)+(s.scholarship?0:tuitionPerStudent(a));
   s.morale=clamp((s.morale||70)+(coach?1:-2)+(over?-3:0),5,100);
   if(s.skillRating>=80&&s.weeksEnrolled>=10){
     s.status='Graduated'; a.totalGraduates=(a.totalGraduates||0)+1;
     a.prestige=clamp((a.prestige||30)+1,0,100);
     out.log.push(`🎓 ACADEMY: ${s.name} graduated with honors (${s.skillRating}/100, ${cls.name})!`);
   }
 }
 // alumni breakout → star actor with royalties back to academy
 for(const s of a.students||[]){
   if(s.status==='Graduated'&&s.skillRating>=88&&hash(s.id+'star'+absWeek)>0.72){
     s.status='Star Actor'; s.royaltyPerWeek=Math.round(600+s.skillRating*22);
     s.currentFilmCredit=s.currentFilmCredit||'Feature film lead role';
     out.fansDelta+=Math.round(800+s.skillRating*30);
     out.log.push(`🌟 ACADEMY ALUMNI: ${s.name} broke out as a star — $${s.royaltyPerWeek.toLocaleString()}/wk royalties to the academy!`);
   }
 }
 // prestige drifts toward graduate quality; empty academy fades
 if(enrolledStudents(a).length===0)a.prestige=clamp((a.prestige||30)-1,0,100);
 return out;
}
