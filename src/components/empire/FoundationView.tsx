/** GLOBAL FOUNDATION ✨🌍 — Roadmap 4 #3 flashy emerald/gold hub.
 * One hub for ALL giving: causes, country projects, staff, gala, reports.
 * (Representation Charity & Public Causes redirects here.) */
import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { EmpireFullState } from '../../types/empire';
import { EmpireService, FOUNDATION_CAUSES_CATALOG } from '../../services/empireService';
import { awardGrant } from '../../services/roadmap13Engine';
import { Roadmap13Panel } from './Roadmap13Panel';
import { FOUNDATION_ROLES, FOUNDATION_PROJECTS, staffCandidates, hireFoundationStaff,
  fireFoundationStaff, startProject, staffWages, ensureFoundation, fmtLives, galaBoost } from '../../services/foundationEngine';

interface Props { empireState: EmpireFullState; onUpdateState: (s: EmpireFullState) => void; onBack: () => void; }
const fmt=(n:number)=>Math.abs(n)>=1e9?`$${(n/1e9).toFixed(2)}B`:Math.abs(n)>=1e6?`$${(n/1e6).toFixed(2)}M`:Math.abs(n)>=1e3?`$${Math.round(n/1e3)}K`:`$${Math.round(n)}`;
const TABS=['Overview','Projects','Staff','Gala & Reports'] as const;

export const FoundationView: React.FC<Props> = ({ empireState, onUpdateState, onBack }) => {
  const { player, persistNow } = useGame();
  const [tab,setTab]=useState<typeof TABS[number]>('Overview');
  const [msg,setMsg]=useState('');
  const f=ensureFoundation(empireState.foundation);
  const save=(mut:(s:EmpireFullState)=>void)=>{const n:EmpireFullState=JSON.parse(JSON.stringify(empireState));ensureFoundation(n.foundation);mut(n);EmpireService.saveState(n);onUpdateState(n);};
  const flash=(m:string)=>{setMsg(m);setTimeout(()=>setMsg(''),5000);};

  if(!f.isEstablished) return (
    <div className="space-y-5 text-white">
      <button onClick={onBack} className="px-3.5 py-1.5 rounded-xl bg-white/10 text-xs font-bold cursor-pointer">← Back</button>
      <div className="max-w-xl mx-auto p-8 rounded-[28px] border border-emerald-400/50 bg-gradient-to-br from-emerald-950 via-black to-amber-950 text-center space-y-4 shadow-[0_0_50px_rgba(52,211,153,0.35)]">
        <div className="text-6xl">🌍✨</div>
        <h2 className="text-2xl font-black uppercase">Global Foundation</h2>
        <p className="text-xs text-emerald-100/80 leading-relaxed">Charter your foundation: hire a director, fundraisers and program managers,
        launch health, education and water projects across countries, host galas, and watch real lives impacted grow.
        All charity &amp; public causes live here — one hub.</p>
        <button disabled={player.money<100000} onClick={()=>{player.money-=100000;persistNow();
          save(s=>{s.foundation.isEstablished=true;s.foundation.name=`${player.lastName} Global Foundation`;
            s.foundation.endowmentPool=(s.foundation.endowmentPool||0)+100000;s.foundation.goodwillScore=Math.max(50,s.foundation.goodwillScore||0);});
          flash('🌍 Foundation chartered!');}}
          className="px-6 py-3 rounded-2xl bg-gradient-to-r from-emerald-400 to-amber-400 text-black font-black text-xs cursor-pointer disabled:opacity-40">
          CHARTER FOUNDATION — $100K</button>
        {player.money<100000&&<p className="text-[10px] text-amber-300">Needs $100K cash.</p>}
      </div>{msg&&<p className="text-center text-emerald-300 text-xs font-black">{msg}</p>}
    </div>);

  const active=(f.projects||[]).filter(p=>p.status==='ACTIVE');
  return (
  <div className="space-y-4 text-white pb-10">
    <div className="flex items-center gap-3 flex-wrap">
      <button onClick={onBack} className="px-3.5 py-1.5 rounded-xl bg-white/10 text-xs font-bold cursor-pointer">← Back</button>
      <h2 className="text-lg font-black uppercase">🌍✨ {f.name}</h2>
    </div>
    {msg&&<div className="p-3 rounded-2xl bg-emerald-500/20 border border-emerald-400 text-emerald-100 text-xs font-black text-center">{msg}</div>}
    {/* Hero */}
    <div className="p-5 rounded-[28px] border border-emerald-400/50 bg-gradient-to-br from-emerald-900 via-black to-amber-950 shadow-[0_0_45px_rgba(52,211,153,0.3)] space-y-3">
      <div className="flex flex-wrap justify-between gap-3">
        <div><span className="text-[9px] uppercase font-black tracking-widest text-emerald-300">Lives Impacted 👑</span>
          <div className="text-4xl font-black font-mono">{fmtLives(f.livesImpacted||0)}</div>
          <div className="text-[11px] text-emerald-100/80">{(f.countriesServed||[]).length} countries · {active.length} active projects · goodwill {Math.round(f.goodwillScore)}/100</div></div>
        <div className="text-right text-[11px] font-mono">
          <div>Endowment <b className="text-amber-300">{fmt(f.endowmentPool)}</b></div>
          <div>Total given <b className="text-emerald-300">{fmt(f.totalDonated||0)}</b></div>
          <div>Tax deductions <b className="text-emerald-300">{fmt(f.taxDeductionsClaimed||0)}</b></div>
          <div>Staff wages <b>{fmt(staffWages(f))}/wk</b></div>
          {(f.misuseRisk||0)>10&&<div className="text-rose-300 font-black">⚠️ Misuse risk {Math.round(f.misuseRisk||0)} — hire an Auditor!</div>}
        </div>
      </div>
      <div className="flex gap-2 flex-wrap">
        {[100000,1000000,10000000].map(a=><button key={a} disabled={player.money<a}
          onClick={()=>{player.money-=a;persistNow();save(s=>{s.foundation.endowmentPool+=a;s.foundation.totalDonated=(s.foundation.totalDonated||0)+a;
            s.foundation.taxDeductionsClaimed=(s.foundation.taxDeductionsClaimed||0)+Math.floor(a*0.4);
            s.foundation.goodwillScore=Math.min(100,(s.foundation.goodwillScore||50)+Math.min(8,a/1000000));});
            flash(`💚 Donated ${fmt(a)} — 40% tax deduction banked.`);}}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-amber-400 text-black text-xs font-black cursor-pointer disabled:opacity-40">💚 Donate {fmt(a)}</button>)}
      </div>
    </div>
    <div className="flex gap-2 flex-wrap">{TABS.map(t=>
      <button key={t} onClick={()=>setTab(t)} className={`px-4 py-2 rounded-full text-xs font-black cursor-pointer ${tab===t?'bg-emerald-400 text-black':'bg-white/10'}`}>{t}</button>)}</div>

    {tab==='Overview'&&(<div className="space-y-3">
      {(f.causes||[]).length>0&&<div className="grid grid-cols-1 md:grid-cols-3 gap-2">{(f.causes||[]).map(c=>
        <div key={c.id} className="p-3 rounded-2xl bg-black/60 border border-emerald-500/25">
          <b className="text-[11px]">{c.name}</b><div className="text-[9px] text-gray-400 uppercase">{c.category}</div>
          <div className="text-[11px] font-mono text-emerald-300">{fmt(c.totalDonated)} given · impact {Math.round(c.impactRating)}</div></div>)}</div>}
      <h3 className="text-xs font-black uppercase text-gray-400">🎁 Public Causes — award a grant ($100K)</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">{FOUNDATION_CAUSES_CATALOG.map(cause=>
        <div key={cause.name} className="p-4 rounded-2xl border border-emerald-500/25 bg-black/60 space-y-2">
          <span className="text-[9px] font-black uppercase text-emerald-300">{cause.category}</span>
          <h4 className="text-sm font-black">{cause.name}</h4><p className="text-[10px] text-gray-400">{cause.description}</p>
          <button disabled={player.money<100000} onClick={()=>{player.money-=100000;persistNow();
            save(s=>{awardGrant(s,cause,100000);});flash(`🎁 Grant to ${cause.name}! +${cause.goodwillBoost} goodwill`);}}
            className="w-full py-2 rounded-xl bg-emerald-400 text-black font-black text-xs cursor-pointer disabled:opacity-40">AWARD GRANT $100K</button>
        </div>)}</div>
    </div>)}

    {tab==='Projects'&&(<div className="space-y-3">
      {active.length>0&&<div className="grid grid-cols-1 md:grid-cols-2 gap-2">{active.map(p=>
        <div key={p.id} className="p-4 rounded-2xl border border-amber-400/40 bg-black/60 space-y-1">
          <b className="text-sm">{p.icon} {p.name}</b><div className="text-[10px] text-gray-400">{p.country} · {p.cause} · {p.weeksLeft} wks left</div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-gradient-to-r from-emerald-400 to-amber-400" style={{width:`${100-(p.weeksLeft/p.weeksTotal)*100}%`}}/></div>
          <div className="text-[11px] font-mono text-emerald-300">{fmtLives(p.livesSoFar)} lives so far</div></div>)}</div>}
      <h3 className="text-xs font-black uppercase text-gray-400">🌍 Launch a country project (paid from endowment)</h3>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">{FOUNDATION_PROJECTS.map(p=>{
        const running=active.some(x=>x.defId===p.id);
        return <div key={p.id} className="p-4 rounded-2xl border border-emerald-500/25 bg-black/60 space-y-2">
          <div className="text-2xl">{p.icon}</div><h4 className="text-sm font-black">{p.name}</h4>
          <p className="text-[10px] text-gray-400">{p.country} · {p.cause} — {p.desc}</p>
          <div className="text-[10px] font-mono text-amber-300">{fmt(p.cost)} · {p.weeks} wks · ~{fmtLives(p.livesPerWeek)} lives/wk</div>
          <button disabled={running||f.endowmentPool<p.cost} onClick={()=>{let r:any;save(s=>{r=startProject(s.foundation,p.id);});
            flash(r?.ok?`${p.icon} ${p.name} launched in ${p.country}!`:(r?.reason||'Cannot launch'));}}
            className="w-full py-2 rounded-xl bg-gradient-to-r from-emerald-400 to-amber-400 text-black font-black text-xs cursor-pointer disabled:opacity-40">
            {running?'RUNNING ✓':f.endowmentPool<p.cost?'NEEDS ENDOWMENT':'LAUNCH PROJECT'}</button></div>;})}</div>
    </div>)}

    {tab==='Staff'&&(<div className="space-y-3">
      <p className="text-[11px] text-gray-400">Every staff member has a real duty. Wages paid weekly from endowment — empty endowment = staff resign.</p>
      {FOUNDATION_ROLES.map(def=>{const hired=(f.staff||[]).find(s=>s.role===def.role);
        return <div key={def.role} className="p-4 rounded-2xl border border-emerald-500/25 bg-black/60 space-y-2">
          <div className="flex justify-between flex-wrap gap-2"><b className="text-sm">{def.icon} {def.role}</b>
          {hired?<span className="text-[11px] font-mono text-emerald-300">{hired.name} · ★{hired.quality} · {fmt(hired.wage)}/wk</span>
                :<span className="text-[11px] text-amber-300 font-black">VACANT</span>}</div>
          <p className="text-[10px] text-gray-400">{def.duty}</p>
          {hired?<button onClick={()=>{let r:any;save(s=>{r=fireFoundationStaff(s.foundation,def.role);});flash(`Fired — severance ${fmt(r?.severance||0)}`);}}
              className="px-4 py-2 rounded-xl bg-rose-500/20 border border-rose-400 text-rose-200 text-xs font-black cursor-pointer">Fire (2wk severance)</button>
            :<div className="flex gap-2 flex-wrap">{staffCandidates(def.role).map((c,i)=>
              <button key={c.name} onClick={()=>{save(s=>{hireFoundationStaff(s.foundation,def.role,i);});flash(`${def.icon} Hired ${c.name} ★${c.quality}`);}}
                className="px-3 py-2 rounded-xl bg-emerald-400 text-black text-[11px] font-black cursor-pointer">Hire {c.name} ★{c.quality} · {fmt(c.wage)}/wk</button>)}</div>}
        </div>;})}
    </div>)}

    {tab==='Gala & Reports'&&(<div className="space-y-3">
      <p className="text-[11px] text-gray-400">🥂 Gala boost from your fundraiser + ambassador: <b className="text-amber-300">×{galaBoost(f).toFixed(2)}</b> · Donations raised by fundraiser: <b className="text-emerald-300">{fmt(f.donationsRaised||0)}</b></p>
      <Roadmap13Panel variant="foundation" empireState={empireState} onUpdateState={onUpdateState}/>
      <h3 className="text-xs font-black uppercase text-gray-400">📊 Impact Reports (quarterly)</h3>
      {(f.reports||[]).length===0?<p className="text-[11px] text-gray-500">First report lands at quarter end — run projects and hire an auditor for a clean report.</p>
      :(f.reports||[]).map(r=><div key={r.absWeek} className="p-3 rounded-2xl bg-black/60 border border-emerald-500/25 text-[11px]">
        <b>{r.clean?'✅ Audited clean':'⚠️ Unaudited'}</b> · {fmtLives(r.lives)} lives · {r.countries} countries · {fmt(r.donated)} given
        <div className="text-gray-400">{r.headline}</div></div>)}
    </div>)}
  </div>);
};
