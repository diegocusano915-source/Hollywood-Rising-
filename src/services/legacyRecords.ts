/**
 * LEGACY RECORDS CHASE — Roadmap 2, item 8.
 * Town records held by NPC legends; player values only from real save.
 * Week-1 nobody: records visible to chase, zero invented player stats.
 * Breaking a record is detected weekly, remembered forever, headlines.
 */
import { scaleFameXp } from './fameService';
export type RecordId='youngestOscar'|'biggestOpening'|'mostFollowers'|'richest'|'biggestStudio'|'dynasty'|'mostAwards'|'careerGross';
export interface RecordDef{id:RecordId;label:string;icon:string;holder:string;benchmark:number;unit:string;lowerBetter?:boolean;hint:string}
export const RECORD_DEFS:RecordDef[]=[
 {id:'youngestOscar',label:'Youngest Oscar Winner',icon:'🏆',holder:'Seraphina Sterling',benchmark:21,unit:'years old',lowerBetter:true,hint:'Win an Oscar while younger than the holder. Window closes as you age.'},
 {id:'biggestOpening',label:'Biggest Opening Weekend',icon:'🎬',holder:'Marcus Hayes',benchmark:280_000_000,unit:'opening',hint:'Your biggest opening weekend gross.'},
 {id:'mostFollowers',label:'Most Followers',icon:'📱',holder:'Zendaya Coleman',benchmark:120_000_000,unit:'followers',hint:'Fans + all platform followers combined.'},
 {id:'richest',label:'Richest Actor',icon:'💰',holder:'Harrison Ford',benchmark:900_000_000,unit:'net worth',hint:'Real net worth, debts already subtracted by the bank.'},
 {id:'biggestStudio',label:'Biggest Personal Studio',icon:'🏢',holder:'Silver Peak',benchmark:2_500_000_000,unit:'studio value',hint:'Your studio value once unlocked and grown.'},
 {id:'dynasty',label:'Greatest Dynasty',icon:'👑',holder:'The Sterling Family',benchmark:100,unit:'dynasty points',hint:'Marriage + children + their schooling path build dynasty points.'},
 {id:'mostAwards',label:'Most Awards Won',icon:'🥇',holder:'Florence Pugh',benchmark:18,unit:'awards',hint:'Every real award win counts.'},
 {id:'careerGross',label:'Highest Career Gross',icon:'🌍',holder:'Austin Butler',benchmark:4_000_000_000,unit:'career gross',hint:'Sum of your released films worldwide gross.'},
];
export interface LegacySnapshot{week:number;year:number;playerName:string;age:number;awardsWon:number;oscarWins:number;ageAtOscar:number;biggestOpening:number;followers:number;netWorth:number;studioValue:number;studioName:string;childrenCount:number;married:boolean;careerGross:number}
export interface RecordProgress{def:RecordDef;playerValue:number;progressPct:number;broken:boolean;gapText:string;valueText:string;benchmarkText:string}
export interface LegacyState{version:1;broken:Partial<Record<RecordId,{week:number;year:number;value:number}>>;history:Array<{id:RecordId;week:number;year:number;text:string}>;lastProcessedKey:string;legacyPoints:number}
export const emptyLegacyState=():LegacyState=>({version:1,broken:{},history:[],lastProcessedKey:'',legacyPoints:0});
const KEY='hollywood_rising_legacy_records_v1';
export function loadLegacyState():LegacyState{try{const r=localStorage.getItem(KEY);if(r)return{...emptyLegacyState(),...JSON.parse(r)};}catch{}return emptyLegacyState();}
export function saveLegacyState(s:LegacyState){try{localStorage.setItem(KEY,JSON.stringify(s));}catch{}}
export const fmtMoney=(n:number)=>n>=1e9?`$${(n/1e9).toFixed(2)}B`:n>=1e6?`$${(n/1e6).toFixed(1)}M`:n>=1e3?`$${(n/1e3).toFixed(1)}K`:`$${Math.round(n)}`;
export const fmtNum=(n:number)=>n>=1e6?`${(n/1e6).toFixed(1)}M`:n>=1e3?`${(n/1e3).toFixed(1)}K`:`${Math.round(n)}`;
export function dynastyPoints(s:LegacySnapshot){return (s.married?20:0)+s.childrenCount*25;}
export function playerValue(id:RecordId,s:LegacySnapshot):number{
 switch(id){
  case 'youngestOscar':return s.oscarWins>0?(s.ageAtOscar||s.age):0;
  case 'biggestOpening':return s.biggestOpening;
  case 'mostFollowers':return s.followers;
  case 'richest':return Math.max(0,s.netWorth);
  case 'biggestStudio':return s.studioValue;
  case 'dynasty':return dynastyPoints(s);
  case 'mostAwards':return s.awardsWon;
  case 'careerGross':return s.careerGross;
 }
}
function fmtVal(id:RecordId,v:number){if(id==='youngestOscar')return v?`${v} years old`:'no Oscar yet';if(['biggestOpening','richest','biggestStudio','careerGross'].includes(id))return fmtMoney(v);return fmtNum(v);}
export function recordProgress(s:LegacySnapshot,state?:LegacyState):RecordProgress[]{
 return RECORD_DEFS.map(def=>{
  const v=playerValue(def.id,s);
  const already=!!state?.broken[def.id];
  let broken=already,progress=0,gap='';
  if(def.lowerBetter){
   broken=already||(v>0&&v<def.benchmark);
   // progress = how much window remains / achieved
   progress=broken?100:v>0?0:s.age<def.benchmark?Math.round((s.age/def.benchmark)*100):0;
   gap=broken?'RECORD YOURS':v>0?`won at ${v}, holder was ${def.benchmark}`:s.age<def.benchmark?`${def.benchmark-s.age} years of window left — win an Oscar now`:`window closed at ${def.benchmark}, you are ${s.age}`;
  }else{
   broken=already||v>def.benchmark;
   progress=broken?100:Math.min(99,Math.floor((v/def.benchmark)*100));
   gap=broken?'RECORD YOURS':`${fmtVal(def.id,def.benchmark-v)} to go`;
  }
  return{def,playerValue:v,progressPct:progress,broken,gapText:gap,valueText:fmtVal(def.id,v),benchmarkText:fmtVal(def.id,def.benchmark)};
 });
}
export function nearestChase(s:LegacySnapshot,state?:LegacyState){const open=recordProgress(s,state).filter(r=>!r.broken&&r.def.id!=='youngestOscar');return open.sort((a,b)=>b.progressPct-a.progressPct)[0]||null;}
export interface LegacyResult{state:LegacyState;headlines:string[];inbox:Array<{subject:string;body:string}>;fansDelta:number;fameXpDelta:number}
export function processLegacyWeek(prev:LegacyState,s:LegacySnapshot):LegacyResult{
 const key=`${s.year}-${s.week}`;
 const state:LegacyState=JSON.parse(JSON.stringify(prev||emptyLegacyState()));
 if(state.lastProcessedKey===key)return{state,headlines:[],inbox:[],fansDelta:0,fameXpDelta:0};
 state.lastProcessedKey=key;
 const headlines:string[]=[],inbox:LegacyResult['inbox']=[];
 let fansDelta=0,fameXpDelta=0;
 for(const r of recordProgress(s,state)){
  if(r.broken&&!state.broken[r.def.id]){
   state.broken[r.def.id]={week:s.week,year:s.year,value:r.playerValue};
   state.legacyPoints+=100;
   const text=`${s.playerName} breaks the ${r.def.label} record (${r.valueText}), passing ${r.def.holder} (${r.benchmarkText}).`;
   state.history.unshift({id:r.def.id,week:s.week,year:s.year,text});
   headlines.push(`🏆 RECORD BROKEN: ${text} #Legacy`);
   inbox.push({subject:`🏆 Record broken: ${r.def.label}`,body:`${text}\n\nLegacy points: ${state.legacyPoints}. The town will remember this one.`});
   fansDelta+=Math.round(Math.max(1000,s.followers*0.02));fameXpDelta+=scaleFameXp(50); // record broken, paid 10
  }
 }
 state.history=state.history.slice(0,40);
 return{state,headlines,inbox,fansDelta,fameXpDelta};
}
