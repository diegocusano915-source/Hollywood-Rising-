import React from 'react';
import { useGame } from '../../context/GameContext';
import { RepresentationService } from '../../services/representationService';
import { ensureRoadmap12, startLegalMatter, signIntlMarket, intlTour, crisisResponse, joinVip, setTaxResidency, VIP_TIERS, TAX_RATES } from '../../services/roadmap12Engine';

export const Roadmap12Panel: React.FC<{section:'LAW'|'INTL'|'PR'|'VIP_TAX'; onRefresh:()=>void}> = ({section,onRefresh})=>{
  const {player,persistNow}=useGame() as any;
  const state=RepresentationService.getState(); const r=ensureRoadmap12(state);
  const absWeek=(player.dateYear||2026)*52+(player.dateWeek||1);
  const save=(msg:string)=>{RepresentationService.saveState(state); persistNow?.(); alert(msg); onRefresh();};
  const btn="px-3 py-1.5 rounded-xl bg-amber-500 text-black text-[11px] font-black disabled:opacity-40 cursor-pointer";
  if(section==='LAW') return <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2">
    <h3 className="text-sm font-black text-white">⚖️ Legal Matters</h3>
    <p className="text-[11px] text-gray-400">Spent ${r.legalSpendTotal.toLocaleString()} · Recovered ${r.legalRecoveredTotal.toLocaleString()}. Matters need a real trigger.</p>
    <div className="flex flex-wrap gap-2">{(['CONTRACT','DEFAMATION','INJUNCTION','SETTLEMENT'] as const).map(k=>
      <button key={k} className={btn} onClick={()=>{const sc=state.pr.scandals.find((x:any)=>!x.resolved);
        const res=startLegalMatter(state,k,absWeek,{scandalTitle:sc?.title,activeLawsuit:state.lawFirm.lawsuits.some((x:any)=>x.status==='ACTIVE'),bookedTitle:(player as any).currentProjectTitle||undefined,fameXp:player.fameXp||0});
        if(!res.ok) return alert(res.reason); if(player.money<res.cost) return alert('Insufficient funds for filing.'); player.money-=res.cost; save(`${res.matter!.title} filed.`);}}>{k}</button>)}</div>
    {r.legalMatters.slice(0,5).map(m=><p key={m.id} className="text-[11px] text-gray-300">{m.title} — {m.status}{m.status==='ACTIVE'?` (${m.weeksLeft}w, $${m.hourlyWeekly.toLocaleString()}/wk)`:''}</p>)}
  </div>;
  if(section==='INTL') return <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2">
    <h3 className="text-sm font-black text-white">🌍 International Markets</h3>
    <p className="text-[11px] text-gray-400">Tour income earned: ${r.intlIncomeTotal.toLocaleString()} (after 10% regional commission).</p>
    {r.markets.map(m=><div key={m.region} className="flex flex-wrap items-center gap-2 text-[11px] text-gray-300">
      <span className="font-bold text-white">{m.region}</span><span>fame {Math.round(m.fame)} · tours {m.tours}</span>
      {!m.signed?<button className={btn} onClick={()=>{const x=signIntlMarket(state,m.region,player.fameXp||0); x.ok?save(`Signed in ${m.region}.`):alert(x.reason);}}>Sign</button>
      :<button className={btn} onClick={()=>{const x=intlTour(state,m.region,absWeek,{fans:player.fans||0,fameXp:player.fameXp||0}); if(!x.ok)return alert(x.reason); if(player.money<x.cost)return alert('Insufficient tour budget.'); player.money+=x.income-x.cost; player.fans=(player.fans||0)+x.fans; save(`${m.region} tour: +$${x.income.toLocaleString()}, +${x.fans.toLocaleString()} fans.`);}}>Press tour</button>}
    </div>)}
  </div>;
  if(section==='PR') { const sc=state.pr.scandals.find((x:any)=>!x.resolved); return <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-2">
    <h3 className="text-sm font-black text-white">🗞️ Crisis Response</h3>
    <p className="text-[11px] text-gray-400">{sc?`Active: ${sc.title} (${sc.severity})`:'No active scandal — quiet week.'}</p>
    <div className="flex flex-wrap gap-2">{(['HONEST','DEFLECT','NO_COMMENT','LEGAL_THREAT'] as const).map(k=>
      <button key={k} disabled={!sc} className={btn} onClick={()=>{const x=crisisResponse(state,k,absWeek); if(!x.ok)return alert(x.reason);
        player.money-=x.cost; state.reputation.publicReputation=Math.max(0,Math.min(100,state.reputation.publicReputation+x.rep));
        state.reputation.publicTrust=Math.max(0,Math.min(100,state.reputation.publicTrust+x.trust));
        player.fans=Math.max(0,Math.floor((player.fans||0)*(1+x.fanPct))); save(x.outcome||'Statement issued.');}}>{k.replace('_',' ')}</button>)}</div>
    {r.crisisResponses.slice(0,3).map((c,i)=><p key={i} className="text-[11px] text-gray-400">{c.strategy}: {c.outcome}</p>)}
  </div>;}
  return <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-3">
    <h3 className="text-sm font-black text-white">🥂 VIP Membership & Tax Planning</h3>
    <p className="text-[11px] text-gray-400">VIP: {r.vipTier} · dues paid ${r.vipDuesTotal.toLocaleString()} · events {r.vipEventsAttended}. Dues lapse if unaffordable — never debt.</p>
    <div className="flex flex-wrap gap-2">{(Object.keys(VIP_TIERS) as (keyof typeof VIP_TIERS)[]).map(t=>
      <button key={t} className={btn} onClick={()=>{const x=joinVip(state,t,player.fameXp||0,absWeek); x.ok?save(`${t} VIP active — $${x.dues!.toLocaleString()}/wk dues.`):alert(x.reason);}}>{t} ${VIP_TIERS[t].dues.toLocaleString()}/wk</button>)}</div>
    <p className="text-[11px] text-gray-400">Tax residency: {r.taxResidency} ({(TAX_RATES[r.taxResidency]*100).toFixed(1)}% state reserve) · reserve held ${r.taxReserve.toLocaleString()} · compliance {Math.round(r.taxCompliance)}/100 · offshore risk {Math.round(r.offshoreRisk)}/100</p>
    <div className="flex flex-wrap gap-2">{(['California','Nevada','Texas','New York','Offshore'] as const).map(x=>
      <button key={x} className={btn} onClick={()=>{setTaxResidency(state,x); save(x==='Offshore'?'Offshore structure set — audit risk rising.':`Tax residency: ${x}.`);}}>{x}</button>)}</div>
  </div>;
};
