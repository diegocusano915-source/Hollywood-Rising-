/**
 * GLOBAL FOUNDATION — Roadmap 4 #3
 * Staff with real duties, country projects with lives impacted, fundraiser
 * donations, ambassador goodwill, auditor vs misuse scandal, impact reports.
 * Honest money: wages/projects paid from endowment, donations only from
 * fundraiser/ambassador work scaled by real fame/goodwill. No fake lives:
 * lives only accrue while a funded project is actually running.
 */
import type { FoundationState, FoundationStaff, FoundationProject } from '../types/empire';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
const hash=(s:string)=>{let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)}return (h>>>0)/4294967295};

export const FOUNDATION_ROLES=[
 {role:'Foundation Director',icon:'👑',duty:'Runs everything: +15% project impact, keeps staff morale up',baseWage:9000},
 {role:'Health Program Manager',icon:'🏥',duty:'Health projects run 40% stronger',baseWage:5500},
 {role:'Education Program Manager',icon:'🎓',duty:'Education projects run 40% stronger',baseWage:5500},
 {role:'Water Program Manager',icon:'💧',duty:'Water projects run 40% stronger',baseWage:5500},
 {role:'Chief Fundraiser',icon:'💌',duty:'Brings real donations weekly + bigger galas',baseWage:7000},
 {role:'Celebrity Ambassador',icon:'🌟',duty:'Goodwill + fans weekly, gala draw',baseWage:8000},
 {role:'Independent Auditor',icon:'🔍',duty:'Cuts misuse risk, clean impact reports, tax safety',baseWage:6000},
] as const;
const FIRST=['Amara','Jonas','Priya','Mateo','Zainab','Elif','Kwame','Ingrid','Rafael','Mei','Tomas','Aisha','Lars','Nia','Omar','Sofia'];
const LAST=['Okafor','Lindqvist','Sharma','Reyes','Haddad','Yilmaz','Mensah','Berg','Costa','Chen','Novak','Bello','Holm','Diallo','Aziz','Marino'];
export function staffCandidates(role:string){
 const def=FOUNDATION_ROLES.find(r=>r.role===role); if(!def) return [];
 return [0,1,2].map(i=>{
   const q=Math.round(55+hash(role+i)*45);
   return {name:`${FIRST[Math.floor(hash(role+'f'+i)*16)]} ${LAST[Math.floor(hash(role+'l'+i)*16)]}`,
     quality:q, wage:Math.round(def.baseWage*(0.7+q/100))};
 }).sort((a,b)=>b.quality-a.quality);
}
export function ensureFoundation(f:FoundationState):FoundationState{
 f.staff=f.staff||[]; f.projects=f.projects||[]; f.reports=f.reports||[];
 f.livesImpacted=f.livesImpacted||0; f.countriesServed=f.countriesServed||[];
 f.misuseRisk=f.misuseRisk||0; f.donationsRaised=f.donationsRaised||0;
 return f;
}
export function hireFoundationStaff(f:FoundationState,role:string,candidateIdx=0){
 ensureFoundation(f);
 if(!f.isEstablished) return {ok:false,reason:'Charter the foundation first.'};
 if(f.staff!.some(s=>s.role===role)) return {ok:false,reason:`${role} seat already filled.`};
 const c=staffCandidates(role)[candidateIdx]; if(!c) return {ok:false,reason:'Unknown role.'};
 const def=FOUNDATION_ROLES.find(r=>r.role===role)!;
 f.staff!.push({role,name:c.name,quality:c.quality,wage:c.wage,duty:def.duty,hiredAbsWeek:0});
 return {ok:true,staff:f.staff![f.staff!.length-1]};
}
export function fireFoundationStaff(f:FoundationState,role:string){
 ensureFoundation(f); const i=f.staff!.findIndex(s=>s.role===role);
 if(i<0) return {ok:false,reason:'Seat empty.',severance:0};
 const severance=f.staff![i].wage*2; f.staff!.splice(i,1);
 f.endowmentPool=Math.max(0,f.endowmentPool-severance);
 return {ok:true,severance};
}
export const staffWages=(f:FoundationState)=>(f.staff||[]).reduce((a,s)=>a+s.wage,0);
const qualityOf=(f:FoundationState,role:string)=>(f.staff||[]).find(s=>s.role===role)?.quality||0;

export interface ProjectDef{id:string;name:string;cause:string;country:string;icon:string;cost:number;weeks:number;livesPerWeek:number;desc:string}
export const FOUNDATION_PROJECTS:ProjectDef[]=[
 {id:'clinic_ke',name:'Mobile Health Clinics',cause:'Health',country:'Kenya',icon:'🏥',cost:400000,weeks:26,livesPerWeek:4200,desc:'Clinics on wheels reaching rural villages'},
 {id:'hospital_ng',name:'Children\'s Hospital Wing',cause:'Health',country:'Nigeria',icon:'🏥',cost:2500000,weeks:52,livesPerWeek:9000,desc:'A full new wing for sick children'},
 {id:'schools_in',name:'Girls\' Schools Program',cause:'Education',country:'India',icon:'🎓',cost:600000,weeks:39,livesPerWeek:3500,desc:'Schools, books and safe transport for girls'},
 {id:'scholarships_br',name:'Scholarship Fund',cause:'Education',country:'Brazil',icon:'🎓',cost:1000000,weeks:52,livesPerWeek:1800,desc:'University scholarships for poor students'},
 {id:'wells_et',name:'Clean Water Wells',cause:'Water',country:'Ethiopia',icon:'💧',cost:300000,weeks:20,livesPerWeek:6000,desc:'Wells so villages stop walking miles for water'},
 {id:'water_bd',name:'River Water Purification',cause:'Water',country:'Bangladesh',icon:'💧',cost:1500000,weeks:44,livesPerWeek:11000,desc:'Purification plants for river communities'},
 {id:'food_ht',name:'Emergency Food Relief',cause:'Food',country:'Haiti',icon:'🍲',cost:500000,weeks:16,livesPerWeek:8000,desc:'Food banks and hot meals after disasters'},
 {id:'farms_gh',name:'Farmer Seed Program',cause:'Food',country:'Ghana',icon:'🌾',cost:700000,weeks:39,livesPerWeek:2600,desc:'Seeds and training so families feed themselves'},
 {id:'solar_za',name:'Solar Villages',cause:'Climate',country:'South Africa',icon:'☀️',cost:1200000,weeks:40,livesPerWeek:3000,desc:'Solar power for off-grid villages'},
 {id:'trees_id',name:'Rainforest Replanting',cause:'Climate',country:'Indonesia',icon:'🌳',cost:900000,weeks:52,livesPerWeek:1500,desc:'Replanting rainforest with local jobs'},
 {id:'orphans_ua',name:'Orphan Care Homes',cause:'Health',country:'Ukraine',icon:'🧒',cost:800000,weeks:44,livesPerWeek:900,desc:'Safe homes and schooling for orphans'},
 {id:'tech_pk',name:'Digital Classrooms',cause:'Education',country:'Pakistan',icon:'💻',cost:550000,weeks:30,livesPerWeek:2200,desc:'Tablets and internet for rural classrooms'},
];
export function startProject(f:FoundationState,defId:string){
 ensureFoundation(f);
 const def=FOUNDATION_PROJECTS.find(p=>p.id===defId);
 if(!def) return {ok:false,reason:'Unknown project.'};
 if(!f.isEstablished) return {ok:false,reason:'Charter the foundation first.'};
 if(f.projects!.some(p=>p.defId===defId&&p.status==='ACTIVE')) return {ok:false,reason:'Already running.'};
 if(f.endowmentPool<def.cost) return {ok:false,reason:`Needs $${def.cost.toLocaleString()} in endowment — donate first.`};
 f.endowmentPool-=def.cost;
 const proj:FoundationProject={id:`proj_${defId}_${f.projects!.length}`,defId:def.id,name:def.name,cause:def.cause,
   country:def.country,icon:def.icon,cost:def.cost,weeksTotal:def.weeks,weeksLeft:def.weeks,
   livesPerWeek:def.livesPerWeek,livesSoFar:0,status:'ACTIVE'};
 f.projects!.push(proj);
 if(!f.countriesServed!.includes(def.country)) f.countriesServed!.push(def.country);
 return {ok:true,project:proj};
}
function causeBoost(f:FoundationState,cause:string){
 let m=1;
 if(cause==='Health'&&qualityOf(f,'Health Program Manager'))m+=0.4*qualityOf(f,'Health Program Manager')/100;
 if(cause==='Education'&&qualityOf(f,'Education Program Manager'))m+=0.4*qualityOf(f,'Education Program Manager')/100;
 if(cause==='Water'&&qualityOf(f,'Water Program Manager'))m+=0.4*qualityOf(f,'Water Program Manager')/100;
 if(qualityOf(f,'Foundation Director'))m+=0.15*qualityOf(f,'Foundation Director')/100;
 return m;
}
export function galaBoost(f:FoundationState){
 return 1+qualityOf(f,'Chief Fundraiser')/200+qualityOf(f,'Celebrity Ambassador')/250;
}
export interface FoundationWeekOut{wages:number;donations:number;lives:number;repDelta:number;fansDelta:number;log:string[]}
export function foundationWeekTick(f:FoundationState,absWeek:number,ctx:{fameXp:number;fans:number}):FoundationWeekOut{
 const out:FoundationWeekOut={wages:0,donations:0,lives:0,repDelta:0,fansDelta:0,log:[]};
 if(!f?.isEstablished) return out;
 ensureFoundation(f);
 if(f.lastFoundationTick===absWeek) return out;
 f.lastFoundationTick=absWeek;
 // wages from endowment; unpaid staff resign
 out.wages=staffWages(f);
 if(out.wages>0){
   if(f.endowmentPool>=out.wages) f.endowmentPool-=out.wages;
   else { const gone=f.staff!.splice(0,f.staff!.length);
     out.log.push(`🌍 FOUNDATION: endowment empty — ${gone.length} staff resigned unpaid. Donate to rebuild.`);
     out.wages=0; }
 }
 // fundraiser donations scaled by real fame/goodwill
 const fq=qualityOf(f,'Chief Fundraiser');
 if(fq>0){
   out.donations=Math.floor((2000+ctx.fameXp*8+ctx.fans*0.001)*(fq/70)*clamp((f.goodwillScore||50)/60,0.4,1.6));
   f.endowmentPool+=out.donations; f.donationsRaised=(f.donationsRaised||0)+out.donations;
   f.totalDonated=(f.totalDonated||0)+out.donations;
 }
 const aq=qualityOf(f,'Celebrity Ambassador');
 if(aq>0){ f.goodwillScore=clamp((f.goodwillScore||50)+aq/300,0,100);
   out.fansDelta=Math.floor(ctx.fans*0.0004*(aq/80)); }
 // projects
 for(const p of f.projects!){
   if(p.status!=='ACTIVE') continue;
   const lives=Math.round(p.livesPerWeek*causeBoost(f,p.cause));
   p.livesSoFar+=lives; out.lives+=lives; f.livesImpacted=(f.livesImpacted||0)+lives;
   p.weeksLeft--;
   if(p.weeksLeft<=0){p.status='COMPLETED';f.goodwillScore=clamp((f.goodwillScore||50)+4,0,100);
     out.log.push(`${p.icon} FOUNDATION: ${p.name} (${p.country}) completed — ${p.livesSoFar.toLocaleString()} lives impacted!`);}
 }
 // misuse risk: big endowment, no auditor, no projects = scrutiny
 const auditor=qualityOf(f,'Independent Auditor');
 const active=f.projects!.filter(p=>p.status==='ACTIVE').length;
 if(auditor>0) f.misuseRisk=Math.max(0,(f.misuseRisk||0)-4-auditor/25);
 else if(f.endowmentPool>1000000&&active===0) f.misuseRisk=(f.misuseRisk||0)+3;
 else f.misuseRisk=Math.max(0,(f.misuseRisk||0)-1);
 if((f.misuseRisk||0)>=30){
   f.misuseRisk=0; f.goodwillScore=clamp((f.goodwillScore||50)-12,0,100); out.repDelta-=2;
   const fine=Math.floor(f.endowmentPool*0.05); f.endowmentPool-=fine;
   out.log.push(`📰 FOUNDATION SCANDAL: misuse questions, $${fine.toLocaleString()} frozen in audit. Hire an Independent Auditor!`);
 }
 // quarterly impact report
 if(absWeek%13===0){
   f.reports=[{absWeek,lives:f.livesImpacted||0,countries:(f.countriesServed||[]).length,
     donated:f.totalDonated||0,activeProjects:active,clean:auditor>0,
     headline:auditor>0?'Audited clean — every dollar traced.':'Unaudited — donors want receipts.'},
     ...(f.reports||[])].slice(0,8);
   out.log.push(`🌍 FOUNDATION IMPACT REPORT: ${(f.livesImpacted||0).toLocaleString()} lives · ${(f.countriesServed||[]).length} countries.`);
 }
 return out;
}
export const fmtLives=(n:number)=>n>=1e6?`${(n/1e6).toFixed(2)}M`:n>=1e3?`${(n/1e3).toFixed(1)}K`:`${Math.round(n)}`;

/** Consolidation: legacy Representation charities migrate into Foundation once. */
export function migrateLegacyCharities(f:FoundationState, charities:{name:string;category:string;totalDonated:number;isFoundationEstablished?:boolean}[]){
 ensureFoundation(f);
 if(f.legacyCharityMigrated) return {migrated:0,total:0};
 f.legacyCharityMigrated=true;
 let total=0;
 for(const c of charities||[]){
   if(!c.totalDonated) continue; total+=c.totalDonated;
   const ex=(f.causes||[]).find(x=>x.name===c.name);
   if(ex) ex.totalDonated+=c.totalDonated;
   else f.causes=[...(f.causes||[]),{id:`legacy_${c.name}`,name:c.name,category:c.category,totalDonated:c.totalDonated,impactRating:25,publicGoodwillBonus:10}];
   if(c.isFoundationEstablished) f.isEstablished=true;
 }
 if(total>0){ f.totalDonated=(f.totalDonated||0)+total; }
 return {migrated:(charities||[]).length,total};
}
