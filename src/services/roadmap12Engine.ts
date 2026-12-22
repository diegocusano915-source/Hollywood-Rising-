/** Roadmap 12: law firm matters, international representation, PR crisis,
 * VIP membership, tax planning. Everything is caused by real save state:
 * no scandal = no defamation/injunction, no fame = no VIP/intl offers,
 * no income = no tax reserve. Money is real and itemised by caller. */
import type { RepresentationFullState, Roadmap12State, LegalMatter } from '../types/representation';

const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(b,n));
export const REGIONS=['Europe','Asia-Pacific','Latin America','Africa','Australia & Oceania','Middle East'];
export function ensureRoadmap12(s:RepresentationFullState):Roadmap12State{
  if(!s.roadmap12) s.roadmap12={legalMatters:[],legalSpendTotal:0,legalRecoveredTotal:0,
    markets:REGIONS.map(r=>({region:r,fame:0,signed:false,commissionPct:10,tours:0})),
    intlIncomeTotal:0,crisisResponses:[],mediaTraining:s.pr.mediaTrainingLevel||0,
    vipTier:'None',vipDuesTotal:0,vipEventsAttended:0,
    taxResidency:'California',taxReserve:0,taxCompliance:80,offshoreRisk:0};
  return s.roadmap12;
}
export const LAW_POWER:Record<string,number>={'None':0.15,'Solo Attorney':0.45,'Entertainment Law Boutique':0.65,'Beverly Hills Elite Legal':0.82};
export function startLegalMatter(s:RepresentationFullState,kind:LegalMatter['kind'],absWeek:number,ctx:{scandalTitle?:string;activeLawsuit?:boolean;bookedTitle?:string;fameXp:number}):{ok:boolean;reason?:string;matter?:LegalMatter;cost:number}{
  const r=ensureRoadmap12(s);
  if(kind==='DEFAMATION'&&!ctx.scandalTitle) return {ok:false,reason:'No active scandal to answer — nothing to file.',cost:0};
  if(kind==='INJUNCTION'&&!ctx.scandalTitle) return {ok:false,reason:'No leak/scandal to injunct.',cost:0};
  if(kind==='SETTLEMENT'&&!ctx.activeLawsuit) return {ok:false,reason:'No active lawsuit to settle.',cost:0};
  if(kind==='CONTRACT'&&!ctx.bookedTitle) return {ok:false,reason:'No booked contract to review.',cost:0};
  if(r.legalMatters.some(m=>m.status==='ACTIVE'&&m.kind===kind)) return {ok:false,reason:'That matter is already active.',cost:0};
  const power=LAW_POWER[s.lawFirm.hiredFirmTier]??0.15;
  const cost=Math.floor(2500+ctx.fameXp*4+(kind==='INJUNCTION'?6000:0));
  const m:LegalMatter={id:`lm_${absWeek}_${kind}`,kind,status:'ACTIVE',
    title:kind==='CONTRACT'?`Contract review: ${ctx.bookedTitle}`:kind==='SETTLEMENT'?'Settlement negotiation':`${kind==='DEFAMATION'?'Defamation claim':'Injunction'}: ${ctx.scandalTitle}`,
    weeksLeft:kind==='INJUNCTION'?2:4,hourlyWeekly:Math.floor(cost*(0.25+power*0.3)),
    potentialRecovery:kind==='DEFAMATION'?Math.floor(10000+ctx.fameXp*30):kind==='SETTLEMENT'?15000:0,
    startedAbsWeek:absWeek};
  r.legalMatters.unshift(m); return {ok:true,matter:m,cost};
}
export function signIntlMarket(s:RepresentationFullState,region:string,fameXp:number){
  const r=ensureRoadmap12(s); const m=r.markets.find(x=>x.region===region);
  if(!m) return {ok:false,reason:'Unknown region'};
  const need=150+REGIONS.indexOf(region)*150;
  if(fameXp<need) return {ok:false,reason:`Needs ${need} fame XP (you have ${fameXp}).`};
  if(m.signed) return {ok:false,reason:'Already signed there.'};
  m.signed=true; return {ok:true};
}
export function intlTour(s:RepresentationFullState,region:string,absWeek:number,ctx:{fans:number;fameXp:number}){
  const r=ensureRoadmap12(s); const m=r.markets.find(x=>x.region===region);
  if(!m?.signed) return {ok:false,reason:'Sign that region first.',cost:0,income:0,fans:0};
  if(m.lastTourAbsWeek&&absWeek-m.lastTourAbsWeek<8) return {ok:false,reason:'Tour cooldown — market needs 8 weeks.',cost:0,income:0,fans:0};
  const cost=15000+Math.floor(ctx.fameXp*20);
  const gross=Math.floor((ctx.fans*0.02+ctx.fameXp*40)*(1+m.fame/100));
  const income=Math.floor(gross*(1-m.commissionPct/100));
  const fans=Math.floor(ctx.fans*0.01*(1+m.fame/50))+Math.floor(ctx.fameXp*2);
  m.tours++; m.lastTourAbsWeek=absWeek; m.fame=clamp(m.fame+8,0,100); r.intlIncomeTotal+=income;
  return {ok:true,cost,income,fans};
}
export type CrisisStrategy='HONEST'|'DEFLECT'|'NO_COMMENT'|'LEGAL_THREAT';
export function crisisResponse(s:RepresentationFullState,strategy:CrisisStrategy,absWeek:number){
  const r=ensureRoadmap12(s); const sc=s.pr.scandals.find(x=>!x.resolved);
  if(!sc) return {ok:false,reason:'No active scandal — quiet weeks stay quiet.',rep:0,trust:0,fanPct:0,cost:0};
  if(r.crisisResponses.some(x=>x.scandalTitle===sc.title)) return {ok:false,reason:'Already responded to this scandal.',rep:0,trust:0,fanPct:0,cost:0};
  const prPower=s.pr.hiredAgencyTier==='A-List PR Firm'?1:s.pr.hiredAgencyTier==='Boutique Agency'?0.7:s.pr.hiredAgencyTier==='Specialist'?0.45:0.2;
  const table:Record<CrisisStrategy,[number,number,number,number,string]> = {
    HONEST:[4,6,0.002,0,'Owned it — trust recovered.'],
    DEFLECT:[1,-2,-0.004,0,'Deflected — press kept digging.'],
    NO_COMMENT:[-3,-3,-0.008,0,'Silence read as guilt.'],
    LEGAL_THREAT:[2,-4,0.001,12000,'Lawyers scared outlets off, fans split.'],
  };
  const [rep,trust,fanPct,cost,outcome]=table[strategy];
  const scaledRep=Math.round(rep*(0.6+prPower*0.6));
  if(strategy==='HONEST'&&prPower>=0.7) sc.resolved=true,sc.resolutionStrategy='STATEMENT';
  r.crisisResponses.unshift({scandalTitle:sc.title,strategy,absWeek,outcome});
  return {ok:true,rep:scaledRep,trust,fanPct,cost,outcome};
}
export const VIP_TIERS={'Insider':{dues:2500,fame:300},'Black Card':{dues:10000,fame:1000},'Legend':{dues:40000,fame:3000}} as const;
export function joinVip(s:RepresentationFullState,tier:keyof typeof VIP_TIERS,fameXp:number,absWeek:number){
  const r=ensureRoadmap12(s);
  if(fameXp<VIP_TIERS[tier].fame) return {ok:false,reason:`${tier} needs ${VIP_TIERS[tier].fame} fame XP.`};
  r.vipTier=tier; r.vipSinceAbsWeek=absWeek; return {ok:true,dues:VIP_TIERS[tier].dues};
}
export const TAX_RATES:Record<Roadmap12State['taxResidency'],number>={California:0.133,Nevada:0,Texas:0,'New York':0.109,Offshore:0.02};
export function setTaxResidency(s:RepresentationFullState,res:Roadmap12State['taxResidency']){
  const r=ensureRoadmap12(s); r.taxResidency=res;
  r.offshoreRisk=res==='Offshore'?clamp(r.offshoreRisk+25,0,100):clamp(r.offshoreRisk-10,0,100);
  r.taxCompliance=clamp(r.taxCompliance+(res==='Offshore'?-15:5),0,100);
  return r;
}
export interface R12Tick{earnings:number;expenses:number;notifications:string[];repDelta:number;fanDelta:number}
export function processRoadmap12Week(s:RepresentationFullState,ctx:{absWeek:number;fameXp:number;fans:number;money:number;weeklyIncome:number;freshRelease:boolean}):R12Tick{
  const r=ensureRoadmap12(s); const out:R12Tick={earnings:0,expenses:0,notifications:[],repDelta:0,fanDelta:0};
  if(r.lastTickAbsWeek===ctx.absWeek) return out; r.lastTickAbsWeek=ctx.absWeek;
  // Legal matters progress; hourly fees real, outcomes by firm power.
  for(const m of r.legalMatters.filter(x=>x.status==='ACTIVE')){
    out.expenses+=m.hourlyWeekly; r.legalSpendTotal+=m.hourlyWeekly; m.weeksLeft--;
    if(m.weeksLeft<=0){
      const power=LAW_POWER[s.lawFirm.hiredFirmTier]??0.15;
      const won=Math.random()<power;
      m.status=won?'WON':(m.kind==='SETTLEMENT'?'SETTLED':'LOST');
      if(won&&m.potentialRecovery){out.earnings+=m.potentialRecovery;r.legalRecoveredTotal+=m.potentialRecovery;}
      if(m.kind==='INJUNCTION'&&won){const sc=s.pr.scandals.find(x=>!x.resolved); if(sc){sc.resolved=true;sc.resolutionStrategy='INJUNCTION';}}
      out.notifications.push(`⚖️ ${m.title}: ${m.status}${won&&m.potentialRecovery?` — recovered $${m.potentialRecovery.toLocaleString()}`:''}.`);
    }
  }
  // Intl market fame only grows on real releases; decays when ignored.
  for(const m of r.markets){ if(m.signed) m.fame=clamp(m.fame+(ctx.freshRelease?3:-0.5),0,100); }
  // VIP dues: unaffordable = lapse, never charged into debt.
  if(r.vipTier!=='None'){
    const dues=VIP_TIERS[r.vipTier].dues;
    if(ctx.money>=dues){out.expenses+=dues;r.vipDuesTotal+=dues;
      if(ctx.freshRelease){r.vipEventsAttended++;out.repDelta+=1;out.fanDelta+=Math.floor(ctx.fans*0.002);
        out.notifications.push(`🥂 ${r.vipTier} VIP event: industry room worked, reputation up.`);}}
    else {out.notifications.push(`⚠️ ${r.vipTier} VIP lapsed — dues unaffordable, not charged.`);r.vipTier='None';}
  }
  // Tax reserve: state rate on real weekly income, held aside (expense line).
  if(ctx.weeklyIncome>0){
    const reserve=Math.floor(ctx.weeklyIncome*TAX_RATES[r.taxResidency]);
    if(reserve>0){out.expenses+=reserve;r.taxReserve+=reserve;}
    r.taxCompliance=clamp(r.taxCompliance+1,0,100);
  }
  // Offshore temptation: audit event only if risk actually built up.
  if(r.taxResidency==='Offshore'&&r.offshoreRisk>=50&&Math.random()<0.08){
    const penalty=Math.floor(Math.max(5000,r.taxReserve*0.5));
    out.expenses+=penalty;r.taxCompliance=clamp(r.taxCompliance-20,0,100);r.offshoreRisk=30;
    out.notifications.push(`🧾 Tax audit: offshore structure challenged, $${penalty.toLocaleString()} penalty + interest.`);
  }
  return out;
}
