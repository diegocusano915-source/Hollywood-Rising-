/** ACTING ACADEMY 🎭✨ — Roadmap 4 #4 flashy purple/gold.
 * Classes, named coaches, student skills, admissions, scholarships,
 * showcase, academy director, tuition profit straight to bank. */
import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { EmpireFullState } from '../../types/empire';
import { EmpireService } from '../../services/empireService';
import {
  ACADEMY_CLASSES, ensureAcademy, academyWeeklyPreview, tuitionPerStudent, enrolledStudents,
  coachCandidates, managerCandidates, hireCoach, fireCoach, hireManager, fireManager,
  admitApplicant, rejectApplicant, awardScholarship, setStudentClass, runShowcase,
} from '../../services/academyEngine';

interface Props { empireState: EmpireFullState; onUpdateState: (s: EmpireFullState) => void; onBack: () => void; }
const fmt=(n:number)=>Math.abs(n)>=1e6?`$${(n/1e6).toFixed(2)}M`:Math.abs(n)>=1e3?`$${Math.round(n/1e3)}K`:`$${Math.round(n)}`;
const TABS=['Overview','Classes & Coaches','Students','Admissions','Showcase'] as const;
const OPEN_COST=150000;

export const ActingAcademyView: React.FC<Props> = ({ empireState, onUpdateState, onBack }) => {
  const { player, persistNow } = useGame();
  const [tab,setTab]=useState<typeof TABS[number]>('Overview');
  const [msg,setMsg]=useState('');
  const a=ensureAcademy(empireState.actingAcademy);
  const absWeek=(player.dateYear||2026)*52+(player.dateWeek||1);
  const save=(mut:(s:EmpireFullState)=>void)=>{const n:EmpireFullState=JSON.parse(JSON.stringify(empireState));ensureAcademy(n.actingAcademy);mut(n);EmpireService.saveState(n);onUpdateState(n);};
  const flash=(m:string)=>{setMsg(m);setTimeout(()=>setMsg(''),6000);};
  const pay=(amount:number)=>{player.money-=amount;persistNow();};

  if(!a.isOpen) return (
    <div className="space-y-5 text-white">
      <button onClick={onBack} className="px-3.5 py-1.5 rounded-xl bg-white/10 text-xs font-bold cursor-pointer">← Back</button>
      <div className="max-w-xl mx-auto p-8 rounded-[28px] border border-purple-400/50 bg-gradient-to-br from-purple-950 via-black to-amber-950 text-center space-y-4 shadow-[0_0_50px_rgba(192,132,252,0.35)]">
        <div className="text-6xl">🎭✨</div>
        <h2 className="text-2xl font-black uppercase">Acting Academy</h2>
        <p className="text-xs text-purple-100/80 leading-relaxed">Open your conservatory: hire named coaches for 10 classes — Method, Comedy, Action, Musical, Voice and more —
        admit auditioning students, award scholarships, run showcases for agents, and collect tuition profit straight to your bank every week.</p>
        <div className="grid grid-cols-3 gap-2 text-[10px] font-bold">
          <div className="p-2 rounded-xl bg-white/10">🎬 10 Classes</div>
          <div className="p-2 rounded-xl bg-white/10">👩‍🏫 Named Coaches</div>
          <div className="p-2 rounded-xl bg-white/10">⭐ Showcase</div>
        </div>
        <button disabled={player.money<OPEN_COST} onClick={()=>{pay(OPEN_COST);
          save(s=>{s.actingAcademy.isOpen=true;s.actingAcademy.name=`${player.lastName} Star Academy`;s.actingAcademy.campusLevel=1;});
          flash('🎭 Academy opened! Hire coaches, then admit your first students.');}}
          className="px-8 py-3 rounded-2xl bg-gradient-to-r from-purple-500 to-amber-500 text-white font-black text-xs shadow-xl cursor-pointer disabled:opacity-40">
          OPEN ACADEMY — {fmt(OPEN_COST)}
        </button>
        {player.money<OPEN_COST&&<p className="text-[10px] text-amber-300">Needs {fmt(OPEN_COST)} cash.</p>}
      </div>
      {msg&&<div className="p-3 rounded-2xl bg-purple-500/20 border border-purple-400/40 text-purple-200 text-xs font-bold text-center">{msg}</div>}
    </div>
  );

  const prev=academyWeeklyPreview(a);
  const enrolled=enrolledStudents(a);
  const alumni=(a.students||[]).filter(s=>s.status==='Graduated'||s.status==='Star Actor');

  return (
    <div className="space-y-5 text-white">
      <button onClick={onBack} className="px-3.5 py-1.5 rounded-xl bg-white/10 text-xs font-bold cursor-pointer">← Back</button>
      {/* Hero */}
      <div className="p-6 rounded-[28px] border border-purple-400/50 bg-gradient-to-br from-purple-950 via-black to-amber-950 shadow-[0_0_50px_rgba(192,132,252,0.3)]">
        <div className="text-[10px] font-black tracking-widest text-amber-300">🎭✨ ACTING ACADEMY</div>
        <h2 className="text-2xl font-black">{a.name} 👑</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4 text-xs">
          <div className="p-3 rounded-2xl bg-white/10"><span className="text-purple-200/70 text-[9px] uppercase font-bold block">Students</span><b className="text-lg">{enrolled.length}</b><span className="text-purple-200/70"> / {prev.capacity} seats</span></div>
          <div className="p-3 rounded-2xl bg-white/10"><span className="text-purple-200/70 text-[9px] uppercase font-bold block">Weekly Profit → Bank</span><b className={`text-lg ${prev.net>=0?'text-emerald-300':'text-rose-300'}`}>{prev.net>=0?'+':'−'}{fmt(Math.abs(prev.net))}</b></div>
          <div className="p-3 rounded-2xl bg-white/10"><span className="text-purple-200/70 text-[9px] uppercase font-bold block">Prestige</span><b className="text-lg text-amber-300">★ {Math.round(a.prestige||30)}</b></div>
          <div className="p-3 rounded-2xl bg-white/10"><span className="text-purple-200/70 text-[9px] uppercase font-bold block">Graduates</span><b className="text-lg">{a.totalGraduates||0}</b><span className="text-purple-200/70"> · {a.scholarshipsAwarded||0} scholarships</span></div>
        </div>
        <div className="flex flex-wrap gap-2 mt-4">
          {TABS.map(t=><button key={t} onClick={()=>setTab(t)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-black cursor-pointer ${tab===t?'bg-gradient-to-r from-purple-500 to-amber-500 text-white':'bg-white/10 text-purple-100'}`}>
            {t}{t==='Admissions'&&(a.applicants||[]).length>0?` (${(a.applicants||[]).length})`:''}</button>)}
        </div>
      </div>
      {msg&&<div className="p-3 rounded-2xl bg-purple-500/20 border border-purple-400/40 text-purple-200 text-xs font-bold">{msg}</div>}

      {tab==='Overview'&&(
        <div className="space-y-4">
          <div className="grid md:grid-cols-2 gap-4">
            <div className="p-5 rounded-3xl border border-purple-400/30 bg-black/60 space-y-3">
              <h3 className="font-black text-sm uppercase">💰 Tuition & Profit</h3>
              <div className="text-xs space-y-1.5">
                <div className="flex justify-between"><span className="text-purple-200/70">Tuition / student</span><b>{fmt(tuitionPerStudent(a))}/wk</b></div>
                <div className="flex justify-between"><span className="text-purple-200/70">Paying students</span><b>{prev.paying} ({enrolled.length-prev.paying} scholarship)</b></div>
                <div className="flex justify-between"><span className="text-purple-200/70">Tuition income</span><b className="text-emerald-300">+{fmt(prev.tuition)}/wk</b></div>
                <div className="flex justify-between"><span className="text-purple-200/70">Alumni royalties</span><b className="text-emerald-300">+{fmt(prev.royalties)}/wk</b></div>
                <div className="flex justify-between"><span className="text-purple-200/70">Wages + campus ops</span><b className="text-rose-300">−{fmt(prev.ops)}/wk</b></div>
                <div className="flex justify-between border-t border-white/10 pt-1.5"><span>Net to your bank</span><b className={prev.net>=0?'text-emerald-300':'text-rose-300'}>{prev.net>=0?'+':'−'}{fmt(Math.abs(prev.net))}/wk</b></div>
                <div className="flex justify-between"><span className="text-purple-200/70">Lifetime profit</span><b>{fmt(a.lifetimeProfit||0)}</b></div>
              </div>
              <div className="flex gap-2">
                {(['Affordable','Standard','Premium'] as const).map(l=>
                  <button key={l} onClick={()=>{save(s=>{s.actingAcademy.tuitionLevel=l;});flash(`Tuition set to ${l}.`);}}
                    className={`flex-1 py-2 rounded-xl text-[11px] font-black cursor-pointer ${a.tuitionLevel===l?'bg-amber-500 text-black':'bg-white/10'}`}>{l}</button>)}
              </div>
              <p className="text-[10px] text-purple-200/60">Affordable fills seats, Premium earns more per student but scares applicants & raises dropouts.</p>
              <button disabled={player.money<100000*(a.campusLevel||1)} onClick={()=>{pay(100000*(a.campusLevel||1));
                save(s=>{s.actingAcademy.campusLevel=(s.actingAcademy.campusLevel||1)+1;});flash('🏗️ Campus expanded — more seats, higher tuition.');}}
                className="w-full py-2.5 rounded-xl bg-white/10 font-black text-xs cursor-pointer disabled:opacity-40">
                🏗️ Expand Campus Tier {(a.campusLevel||1)+1} — {fmt(100000*(a.campusLevel||1))}</button>
            </div>
            <div className="p-5 rounded-3xl border border-amber-400/30 bg-black/60 space-y-3">
              <h3 className="font-black text-sm uppercase">👑 Academy Director (Manager)</h3>
              {a.manager?(
                <div className="flex items-center gap-3">
                  <img src={a.manager.portrait} alt={a.manager.name} className="w-14 h-16 object-cover rounded-2xl border border-amber-400/40"/>
                  <div className="text-xs flex-1"><b className="text-sm">{a.manager.name}</b>
                    <div className="text-purple-200/70">Quality {a.manager.quality}/100 · {fmt(a.manager.wage)}/wk</div>
                    <div className="text-purple-200/70">Recruits more applicants, keeps students, bigger showcases.</div></div>
                  <button onClick={()=>{let sev=0;save(s=>{sev=fireManager(s.actingAcademy).severance;});pay(sev);flash(`Director fired. Severance ${fmt(sev)}.`);}}
                    className="px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 text-[11px] font-black cursor-pointer">Fire</button>
                </div>
              ):(
                <div className="space-y-2">
                  <p className="text-[11px] text-purple-200/70">No director — you run admissions yourself. A director recruits, retains and sells the showcase.</p>
                  {managerCandidates().map((c,i)=>(
                    <div key={c.name} className="flex items-center gap-3 p-2 rounded-2xl bg-white/5">
                      <img src={c.portrait} alt={c.name} className="w-10 h-12 object-cover rounded-xl"/>
                      <div className="text-xs flex-1"><b>{c.name}</b><div className="text-purple-200/70">Quality {c.quality} · {fmt(c.wage)}/wk</div></div>
                      <button onClick={()=>{save(s=>{hireManager(s.actingAcademy,i);});flash(`👑 ${c.name} hired as Academy Director.`);}}
                        className="px-3 py-1.5 rounded-xl bg-amber-500 text-black text-[11px] font-black cursor-pointer">Hire</button>
                    </div>))}
                </div>
              )}
              <h3 className="font-black text-sm uppercase pt-2">📰 Academy Log</h3>
              {(a.academyLog||[]).length===0?<p className="text-[11px] text-purple-200/60">Showcase headlines land here.</p>
                :(a.academyLog||[]).slice(0,5).map((l,i)=><p key={i} className="text-[11px] text-purple-100/80">{l}</p>)}
            </div>
          </div>
        </div>
      )}

      {tab==='Classes & Coaches'&&(
        <div className="grid md:grid-cols-2 gap-3">
          {ACADEMY_CLASSES.map(cls=>{
            const coach=(a.coaches||[]).find(c=>c.specialty===cls.id);
            const inClass=enrolled.filter(s=>s.classId===cls.id);
            return (
            <div key={cls.id} className="p-4 rounded-3xl border border-purple-400/25 bg-black/60 space-y-2">
              <div className="flex justify-between items-start">
                <div><b className="text-sm">{cls.icon} {cls.name}</b>
                  <div className="text-[11px] text-purple-200/70">{cls.desc} · trains {cls.skill}</div></div>
                <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-purple-500/25 text-purple-200">{inClass.length} students</span>
              </div>
              {coach?(
                <div className="flex items-center gap-3">
                  <img src={coach.portrait} alt={coach.name} className="w-11 h-14 object-cover rounded-xl border border-purple-400/40"/>
                  <div className="text-xs flex-1"><b>{coach.name}</b>
                    <div className="text-purple-200/70">Coach quality {coach.quality}/100 · {fmt(coach.wage)}/wk</div></div>
                  <button onClick={()=>{let sev=0;save(s=>{sev=fireCoach(s.actingAcademy,coach.id).severance;});pay(sev);flash(`${coach.name} fired. Severance ${fmt(sev)}.`);}}
                    className="px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 text-[11px] font-black cursor-pointer">Fire</button>
                </div>
              ):(
                <div className="space-y-1.5">
                  <p className="text-[11px] text-amber-300">No coach — students in this class learn slowly.</p>
                  {coachCandidates(cls.id).map((c,i)=>(
                    <div key={c.name} className="flex items-center gap-2.5 p-1.5 rounded-xl bg-white/5">
                      <img src={c.portrait} alt={c.name} className="w-8 h-10 object-cover rounded-lg"/>
                      <div className="text-[11px] flex-1"><b>{c.name}</b> · Q{c.quality} · {fmt(c.wage)}/wk</div>
                      <button onClick={()=>{save(s=>{hireCoach(s.actingAcademy,cls.id,i);});flash(`👩‍🏫 ${c.name} hired for ${cls.name}.`);}}
                        className="px-2.5 py-1 rounded-lg bg-purple-500 text-white text-[11px] font-black cursor-pointer">Hire</button>
                    </div>))}
                </div>
              )}
            </div>);})}
        </div>
      )}

      {tab==='Students'&&(
        <div className="space-y-3">
          {enrolled.length===0&&<div className="p-6 rounded-3xl border border-white/10 bg-black/60 text-center text-xs text-purple-200/70">No students enrolled yet — check Admissions, applicants arrive weekly from your fame & prestige.</div>}
          <div className="grid md:grid-cols-2 gap-3">
          {[...enrolled].sort((x,y)=>y.skillRating-x.skillRating).map(s=>(
            <div key={s.id} className="p-4 rounded-3xl border border-purple-400/25 bg-black/60 flex gap-3">
              <img src={s.portrait} alt={s.name} className="w-16 h-20 object-cover rounded-2xl border border-purple-400/40"/>
              <div className="flex-1 text-xs space-y-1">
                <div className="flex justify-between"><b className="text-sm">{s.name}</b>
                  <span className="font-black text-amber-300">{s.skillRating}/100</span></div>
                <div className="text-purple-200/70">Age {s.age} · {s.weeksEnrolled||0} wks · morale {Math.round(s.morale||70)}{s.scholarship?' · 🎓 Scholarship':' · pays '+fmt(tuitionPerStudent(a))+'/wk'}{(s.showcaseWins||0)>0?` · ⭐ ${s.showcaseWins} gig${(s.showcaseWins||0)>1?'s':''}`:''}</div>
                <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden"><div className="bg-gradient-to-r from-purple-400 to-amber-400 h-full" style={{width:`${s.skillRating}%`}}/></div>
                {s.skills&&<div className="grid grid-cols-3 gap-x-2 text-[10px] text-purple-200/80">
                  <span>Acting {Math.round(s.skills.acting)}</span><span>Drama {Math.round(s.skills.drama)}</span><span>Screen {Math.round(s.skills.screen)}</span>
                  <span>Voice {Math.round(s.skills.voice)}</span><span>Comedy {Math.round(s.skills.comedy)}</span><span>Movement {Math.round(s.skills.movement)}</span></div>}
                <div className="flex gap-2 pt-1">
                  <select value={s.classId} onChange={e=>{save(st=>{setStudentClass(st.actingAcademy,s.id,e.target.value);});}}
                    className="flex-1 bg-white/10 rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer">
                    {ACADEMY_CLASSES.map(c=><option key={c.id} value={c.id} className="text-black">{c.icon} {c.name}</option>)}
                  </select>
                  {!s.scholarship&&<button onClick={()=>{save(st=>{awardScholarship(st.actingAcademy,s.id);});flash(`🎓 Scholarship awarded to ${s.name} — prestige up, tuition waived.`);}}
                    className="px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 text-[11px] font-black cursor-pointer">🎓 Scholarship</button>}
                </div>
              </div>
            </div>))}
          </div>
          {alumni.length>0&&<div className="p-5 rounded-3xl border border-amber-400/30 bg-black/60">
            <h3 className="font-black text-sm uppercase mb-2">🌟 Alumni</h3>
            {alumni.map(s=><div key={s.id} className="flex items-center gap-3 py-1.5 text-xs">
              <img src={s.portrait} alt={s.name} className="w-8 h-10 object-cover rounded-lg"/>
              <span className="flex-1"><b>{s.name}</b> <span className="text-purple-200/70">{s.status}{s.currentFilmCredit?` · ${s.currentFilmCredit}`:''}</span></span>
              <span className="font-black text-amber-300">{s.skillRating}/100</span>
              {(s.royaltyPerWeek||0)>0&&<span className="text-emerald-300 font-bold">+{fmt(s.royaltyPerWeek||0)}/wk</span>}
            </div>)}
          </div>}
        </div>
      )}

      {tab==='Admissions'&&(
        <div className="space-y-3">
          <p className="text-xs text-purple-200/70">Applicants audition weekly — more fame, prestige and a director bring more (and better) hopefuls. Seats: {enrolled.length}/{prev.capacity}.</p>
          {(a.applicants||[]).length===0&&<div className="p-6 rounded-3xl border border-white/10 bg-black/60 text-center text-xs text-purple-200/70">No applicants waiting. End the week and new auditions arrive.</div>}
          <div className="grid md:grid-cols-2 gap-3">
          {(a.applicants||[]).map(s=>(
            <div key={s.id} className="p-4 rounded-3xl border border-purple-400/25 bg-black/60 flex gap-3">
              <img src={s.portrait} alt={s.name} className="w-16 h-20 object-cover rounded-2xl border border-purple-400/40"/>
              <div className="flex-1 text-xs space-y-1">
                <div className="flex justify-between"><b className="text-sm">{s.name}</b><span className="font-black text-amber-300">{s.skillRating}/100</span></div>
                <div className="text-purple-200/70">Age {s.age} · wants {ACADEMY_CLASSES.find(c=>c.id===s.classId)?.name}</div>
                <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden"><div className="bg-gradient-to-r from-purple-400 to-amber-400 h-full" style={{width:`${s.skillRating}%`}}/></div>
                <div className="flex gap-2 pt-1">
                  <button onClick={()=>{let r:any;save(st=>{r=admitApplicant(st.actingAcademy,s.id,false);});flash(r?.ok?`🎓 ${s.name} admitted — tuition ${fmt(tuitionPerStudent(a))}/wk.`:(r?.reason||'Cannot admit.'));}}
                    className="flex-1 py-1.5 rounded-lg bg-emerald-500 text-white text-[11px] font-black cursor-pointer">Admit</button>
                  <button onClick={()=>{let r:any;save(st=>{r=admitApplicant(st.actingAcademy,s.id,true);});flash(r?.ok?`🎓 ${s.name} admitted on scholarship — prestige up.`:(r?.reason||'Cannot admit.'));}}
                    className="flex-1 py-1.5 rounded-lg bg-amber-500 text-black text-[11px] font-black cursor-pointer">🎓 Scholarship</button>
                  <button onClick={()=>{save(st=>{rejectApplicant(st.actingAcademy,s.id);});flash(`${s.name} rejected.`);}}
                    className="px-3 py-1.5 rounded-lg bg-rose-500/20 text-rose-300 text-[11px] font-black cursor-pointer">Reject</button>
                </div>
              </div>
            </div>))}
          </div>
        </div>
      )}

      {tab==='Showcase'&&(
        <div className="space-y-4">
          <div className="p-6 rounded-[28px] border border-amber-400/40 bg-gradient-to-br from-purple-950 via-black to-amber-950 text-center space-y-3">
            <div className="text-5xl">⭐🎭</div>
            <h3 className="font-black uppercase">Student Showcase</h3>
            <p className="text-xs text-purple-100/80 max-w-md mx-auto">Your top 5 students perform for agents, casting directors and the public. Ticket income, new fans,
            gigs for standout students and prestige — every 6 weeks. Needs 3+ enrolled students.</p>
            <button onClick={()=>{let r:any;save(st=>{r=runShowcase(st.actingAcademy,absWeek,{fameXp:player.fameXp||0,fans:player.fans||0});});
              if(r?.ok){pay(-r.net);player.fans=(player.fans||0)+r.fansGained;persistNow();flash(r.headline+` Net ${r.net>=0?'+':'−'}${fmt(Math.abs(r.net))}, +${r.fansGained.toLocaleString()} fans.`);}
              else flash(r?.reason||'Cannot run showcase.');}}
              className="px-8 py-3 rounded-2xl bg-gradient-to-r from-purple-500 to-amber-500 text-white font-black text-xs shadow-xl cursor-pointer">
              RUN SHOWCASE — {fmt(8000+(a.campusLevel||1)*6000)} production</button>
          </div>
          {(a.showcases||[]).map((sh,i)=>(
            <div key={i} className="p-4 rounded-3xl border border-purple-400/25 bg-black/60 text-xs">
              <b className="text-amber-300">⭐ {sh.starStudent}</b> <span className="text-purple-200/70">· {sh.gigsWon} gigs · tickets {fmt(sh.ticketIncome)} · +{sh.fansGained.toLocaleString()} fans</span>
              <div className="text-purple-100/80 mt-1">{sh.headline}</div>
            </div>))}
        </div>
      )}
    </div>
  );
};
