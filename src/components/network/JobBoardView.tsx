/**
 * HOLLYWOOD RISING - Jobs & Employment (Roadmap 3 #10)
 * CV -> apply (energy) -> interview approach -> offer/negotiate -> accept.
 * Active: boss, performance, warnings, shifts, raise, promotion ladder, quit.
 */
import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { NetworkFullState, JobItem } from '../../types/network';
import { NetworkService } from '../../services/networkService';
import {
  JOBS_CATALOG, APPLY_ENERGY, MAX_ACTIVE_JOBS, PROMOTION_LADDER, SHIFT_MULT,
  ShiftPattern, askRaise, cvStrength, effectiveEnergyCost, effectiveWeeklyPay,
  interviewChance, meetsRequirements, quitJob, referenceScore, runInterview, startJob,
} from '../../services/jobsEngine';
import { Briefcase, ArrowLeft, Zap, Clock, Sparkles, CheckCircle2, Building2, TrendingUp } from 'lucide-react';
import { THEMES } from '../../theme/colors';

interface Props { onBack: () => void; networkState: NetworkFullState; onUpdateState: (n: NetworkFullState) => void; }

export const JobBoardView: React.FC<Props> = ({ onBack, networkState, onUpdateState }) => {
  const { player, settings, updatePlayer } = useGame();
  const theme = THEMES[settings.theme] || THEMES['Hollywood Gold'];
  const [feedback, setFeedback] = useState<string | null>(null);
  const [interviewFor, setInterviewFor] = useState<string | null>(null);
  const activeJobs = networkState.activeJobs || [];
  const offers = networkState.jobOffers || [];
  const history = networkState.jobHistory || [];
  const absWeek = (player.dateYear || 2026) * 52 + (player.dateWeek || 1);
  const talents: any = player.talents || {};
  const talentAvg = ['acting','voice','comedy','drama','action','dancing'].reduce((a,k)=>a+(talents[k]||0),0)/6;
  const cvFor = (job: JobItem) => ({
    talentAvg, relevantTalent: talents[job.talentKey || 'acting'] || 0,
    fameXp: player.fameXp || 0, movies: player.moviesCompleted || 0,
    reputation: (player as any).publicReputation ?? 50, referenceScore: referenceScore(history),
  });
  const baseCv = cvFor(JOBS_CATALOG[0]);
  const say = (m: string) => { setFeedback(m); setTimeout(() => setFeedback(null), 6000); };
  const save = (next: NetworkFullState) => { NetworkService.saveState(next); onUpdateState(next); };

  const apply = (job: JobItem, approach: 'HONEST'|'CONFIDENT'|'CREATIVE') => {
    if (activeJobs.length + offers.length >= MAX_ACTIVE_JOBS) return say(`Max ${MAX_ACTIVE_JOBS} jobs/offers at once.`);
    if (activeJobs.some(j=>j.id===job.id) || offers.some(o=>o.jobId===job.id)) return say('Already employed / offer pending here.');
    const cd = (networkState.jobCooldowns || {})[job.id] || 0;
    if (absWeek < cd) return say(`Rejected recently — ${job.company} will look again in ${cd-absWeek} week(s).`);
    if ((player.energy || 0) < APPLY_ENERGY) return say(`Applying + interview takes ${APPLY_ENERGY} energy. Rest / End Week first.`);
    updatePlayer({ energy: Math.max(0, (player.energy || 0) - APPLY_ENERGY) });
    const attempts = ((networkState.jobAttempts || {})[job.id] || 0) + 1;
    const r = runInterview(job, cvFor(job), approach, absWeek, attempts);
    save({ ...networkState,
      jobAttempts: { ...(networkState.jobAttempts||{}), [job.id]: attempts },
      jobCooldowns: r.hired ? networkState.jobCooldowns : { ...(networkState.jobCooldowns||{}), [job.id]: absWeek + 4 },
      jobOffers: r.hired ? [...offers, { jobId: job.id, offeredAbsWeek: absWeek, negotiatedPct: 0, negotiated: false }] : offers,
    });
    setInterviewFor(null);
    say(r.hired ? `🎉 OFFER from ${job.company}! ${r.reason} Accept below (negotiate once for +8% if you dare).`
                : `❌ No offer (${r.chance}% chance). ${r.reason} Cooldown 4 weeks.`);
  };

  const acceptOffer = (job: JobItem) => {
    const offer = offers.find(o=>o.jobId===job.id); if (!offer) return;
    if (activeJobs.length >= MAX_ACTIVE_JOBS) return say('Job slots full.');
    save({ ...networkState, activeJobs: [...activeJobs, startJob(job, absWeek, offer.negotiatedPct)],
           jobOffers: offers.filter(o=>o.jobId!==job.id) });
    say(`HIRED as ${job.title} at ${job.company}. Boss: ${job.bossName}. First pay End Week.`);
  };
  const negotiate = (job: JobItem) => {
    const offer = offers.find(o=>o.jobId===job.id); if (!offer || offer.negotiated) return;
    const ok = ((absWeek * 7 + job.id.length * 13) % 100) < 45 + referenceScore(history);
    save({ ...networkState, jobOffers: ok
      ? offers.map(o=>o.jobId===job.id?{...o,negotiated:true,negotiatedPct:8}:o)
      : offers.filter(o=>o.jobId!==job.id),
      jobCooldowns: ok ? networkState.jobCooldowns : { ...(networkState.jobCooldowns||{}), [job.id]: absWeek + 4 } });
    say(ok ? `💰 ${job.bossName} agreed +8% starting pay.` : `🚪 ${job.bossName} withdrew the offer. Negotiation is a gamble.`);
  };
  const declineOffer = (jobId: string) => save({ ...networkState, jobOffers: offers.filter(o=>o.jobId!==jobId) });
  const setShift = (jobId: string, shiftPattern: ShiftPattern) =>
    save({ ...networkState, activeJobs: activeJobs.map(j=>j.id===jobId?{...j,shiftPattern}:j) });
  const raise = (jobId: string) => {
    const job = activeJobs.find(j=>j.id===jobId); if (!job) return;
    const r = askRaise(job, absWeek);
    save({ ...networkState, activeJobs: activeJobs.map(j=>j.id===jobId?r.job:j) }); say(r.message);
  };
  const quit = (jobId: string, withNotice: boolean) => {
    const job = activeJobs.find(j=>j.id===jobId); if (!job) return;
    const r = quitJob(job, absWeek, withNotice);
    save({ ...networkState, activeJobs: activeJobs.filter(j=>j.id!==jobId),
           jobHistory: [r.history, ...history].slice(0,30) }); say(r.message);
  };
  const bar = (v: number, color: string) => (
    <div className="h-2 rounded-full bg-white/10 overflow-hidden"><div className={`h-full ${color}`} style={{width:`${Math.max(0,Math.min(100,v))}%`}}/></div>
  );

  return (
    <div className="min-h-screen w-full flex flex-col p-3 sm:p-5 select-none overflow-y-auto pb-28 space-y-4" style={{ backgroundColor: theme.background }}>
      <div className="flex items-center justify-between gap-2">
        <button onClick={onBack} className="px-4 py-2.5 rounded-2xl bg-black/60 border border-white/10 text-white text-xs font-black flex items-center gap-2 cursor-pointer">
          <ArrowLeft className="w-4 h-4 text-amber-400" /><span>Back to Network</span>
        </button>
        <span className="text-xs font-black text-amber-300 bg-amber-500/10 px-3 py-1.5 rounded-xl border border-amber-500/30 flex items-center gap-1.5">
          <Briefcase className="w-4 h-4 text-amber-400" /> Jobs &amp; Employment
        </span>
      </div>

      <div className="rounded-3xl p-5 border shadow-2xl space-y-3" style={{ backgroundColor: theme.headers, borderColor: theme.borderDark }}>
        <div className="flex items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest block">HOLLYWOOD EMPLOYMENT BUREAU</span>
            <h1 className="text-xl sm:text-2xl font-black text-white">💼 JOBS &amp; EMPLOYMENT</h1>
            <p className="text-xs text-gray-300">Apply → interview → offer. Shifts pay End Week only if you have the energy. 3 warnings = fired. Reviews every 8 weeks promote or warn.</p>
          </div>
          <div className="text-right bg-black/50 px-4 py-2 rounded-2xl border border-white/10 shrink-0">
            <span className="text-[9px] text-gray-400 font-extrabold uppercase block">Active Jobs</span>
            <span className="text-lg font-black text-amber-400">{activeJobs.length} / {MAX_ACTIVE_JOBS}</span>
          </div>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-bold text-gray-200 bg-black/50 p-3 rounded-2xl border border-white/5">
          <span>📄 CV strength: <b className="text-amber-300">{cvStrength(baseCv)}/100</b></span>
          <span>🎬 Movies: {player.moviesCompleted || 0}</span>
          <span>⭐ Fame XP: {player.fameXp || 0}</span>
          <span>🤝 References: <b className={referenceScore(history)>=0?'text-emerald-400':'text-rose-400'}>{referenceScore(history)>0?'+':''}{referenceScore(history)}</b></span>
        </div>
      </div>

      {feedback && <div className="p-3.5 rounded-2xl bg-amber-500/20 border border-amber-500/50 text-amber-200 text-xs font-black text-center">{feedback}</div>}

      {offers.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-black text-emerald-400 uppercase tracking-wider">🎉 Job Offers ({offers.length})</h2>
          {offers.map(o => { const job = JOBS_CATALOG.find(j=>j.id===o.jobId); if (!job) return null; return (
            <div key={o.jobId} className="p-5 rounded-3xl border border-emerald-500/40 bg-emerald-950/30 space-y-3">
              <div className="flex justify-between"><div><h3 className="font-black text-white">{job.title}</h3><span className="text-xs text-amber-300 font-bold">{job.company} · Boss {job.bossName}</span></div>
              <span className="text-emerald-400 font-black">${Math.round(job.weeklySalary*(1+o.negotiatedPct/100)).toLocaleString()}/wk</span></div>
              <div className="grid grid-cols-3 gap-2">
                <button onClick={()=>acceptOffer(job)} className="py-2.5 rounded-2xl bg-emerald-400 text-black text-xs font-black cursor-pointer">ACCEPT</button>
                <button disabled={o.negotiated} onClick={()=>negotiate(job)} className="py-2.5 rounded-2xl bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-black cursor-pointer disabled:opacity-40">{o.negotiated?'NEGOTIATED +8%':'NEGOTIATE +8%?'}</button>
                <button onClick={()=>declineOffer(job.id)} className="py-2.5 rounded-2xl bg-white/5 text-gray-300 border border-white/10 text-xs font-black cursor-pointer">DECLINE</button>
              </div>
            </div>); })}
        </div>
      )}

      <div className="space-y-3">
        <h2 className="text-xs font-black text-amber-400 uppercase tracking-wider flex items-center gap-2"><CheckCircle2 className="w-4 h-4 text-emerald-400" /> Your Current Positions ({activeJobs.length}/{MAX_ACTIVE_JOBS})</h2>
        {activeJobs.length === 0 ? (
          <div className="p-6 rounded-3xl border border-white/10 bg-black/40 text-center space-y-2">
            <Briefcase className="w-8 h-8 text-gray-500 mx-auto" />
            <h3 className="text-sm font-black text-white">No Active Employment</h3>
            <p className="text-xs text-gray-400">Apply below — interview odds are shown honestly. Barista/waiter/delivery hire almost anyone; casting and voice want talent.</p>
          </div>
        ) : activeJobs.map(job => (
          <div key={job.id} className="p-5 rounded-3xl border border-emerald-500/30 bg-gradient-to-b from-emerald-950/20 to-black space-y-3 shadow-xl">
            <div className="flex items-center justify-between">
              <div><h3 className="text-base font-black text-white">{PROMOTION_LADDER[job.level||0]} {job.title}</h3>
              <span className="text-xs text-amber-300 font-bold">{job.company} · Boss {job.bossName} ({job.bossStyle})</span></div>
              <span className="text-xs font-black text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-xl border border-emerald-500/30">${effectiveWeeklyPay(job).toLocaleString()}/wk</span>
            </div>
            <div className="grid grid-cols-2 gap-3 text-[11px] font-bold text-gray-300">
              <div>Performance {job.performance ?? 60}/100 {bar(job.performance ?? 60,'bg-emerald-400')}</div>
              <div>Boss relationship {job.bossRelationship ?? 50}/100 {bar(job.bossRelationship ?? 50,'bg-sky-400')}</div>
            </div>
            <div className="grid grid-cols-4 gap-2 text-[10px] font-bold text-gray-300 bg-black/50 p-2.5 rounded-2xl border border-white/5">
              <span className="flex items-center gap-1"><Zap className="w-3.5 h-3.5 text-amber-400" />-{effectiveEnergyCost(job)} Energy</span>
              <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5 text-sky-400" />{job.weeksRemaining} wks left</span>
              <span>⚠️ Warnings {job.warnings||0}/3</span>
              <span className="flex items-center gap-1"><TrendingUp className="w-3.5 h-3.5 text-purple-400" />${(job.totalEarned||0).toLocaleString()} earned</span>
            </div>
            <div className="text-[10px] text-gray-400">Promotion ladder: {PROMOTION_LADDER.map((l,i)=><span key={l} className={i===(job.level||0)?'text-amber-300 font-black':''}>{l}{i<PROMOTION_LADDER.length-1?' → ':''}</span>)} · review every 8 weeks (75+ performance promotes, &lt;35 warns)</div>
            <div className="grid grid-cols-3 gap-2">
              {(Object.keys(SHIFT_MULT) as ShiftPattern[]).map(s => (
                <button key={s} onClick={()=>setShift(job.id,s)} className={`py-2 rounded-xl text-[10px] font-black cursor-pointer border ${job.shiftPattern===s?'bg-amber-400 text-black border-amber-300':'bg-white/5 text-gray-300 border-white/10'}`}>
                  {SHIFT_MULT[s].label}<br/>×{SHIFT_MULT[s].pay} pay · ×{SHIFT_MULT[s].energy} energy
                </button>))}
            </div>
            <div className="grid grid-cols-3 gap-2">
              <button onClick={()=>raise(job.id)} className="py-2.5 rounded-2xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-black cursor-pointer">ASK FOR RAISE</button>
              <button onClick={()=>quit(job.id,true)} className="py-2.5 rounded-2xl bg-white/5 text-gray-200 border border-white/15 text-xs font-black cursor-pointer">QUIT WITH NOTICE</button>
              <button onClick={()=>quit(job.id,false)} className="py-2.5 rounded-2xl bg-rose-500/20 text-rose-300 border border-rose-500/40 text-xs font-black cursor-pointer">WALK OUT</button>
            </div>
          </div>
        ))}
      </div>

      <div className="space-y-3 pt-2">
        <h2 className="text-xs font-black text-amber-400 uppercase tracking-wider flex items-center gap-2"><Building2 className="w-4 h-4 text-sky-400" /> Available Positions ({JOBS_CATALOG.length})</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {JOBS_CATALOG.map(job => {
            const employed = activeJobs.some(j=>j.id===job.id);
            const cd = (networkState.jobCooldowns||{})[job.id] || 0;
            const req = meetsRequirements(job, cvFor(job));
            const chance = interviewChance(job, cvFor(job));
            return (
              <div key={job.id} className="p-5 rounded-3xl border border-white/10 bg-black/50 space-y-3 shadow-xl flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <div><h3 className="text-sm font-black text-white">{job.title}</h3><span className="text-xs text-gray-400">{job.company} · Boss {job.bossName} ({job.bossStyle})</span></div>
                    <span className="text-xs font-black text-amber-300 bg-amber-500/20 px-2.5 py-1 rounded-xl border border-amber-500/30">{job.category}</span>
                  </div>
                  <p className="text-xs text-gray-300">{job.description}</p>
                  <div className="grid grid-cols-3 gap-2 text-[10px] font-extrabold bg-black/60 p-2 rounded-xl border border-white/5">
                    <span className="text-emerald-400">${job.weeklySalary.toLocaleString()}/week</span>
                    <span className="text-amber-400">-{job.energyCost} Energy/wk · {job.shiftsPerWeek} shifts</span>
                    <span className="text-sky-300">{job.maxWeeks} Wks Contract</span>
                  </div>
                  {(job.tipsPct||0)>0 && <div className="text-[10px] text-emerald-300">💵 Tips up to ~{job.tipsPct}% on full weeks</div>}
                  {job.isEntertainment && <div className="text-[10px] font-black text-purple-300 bg-purple-500/10 p-2 rounded-xl border border-purple-500/20 flex items-center gap-1"><Sparkles className="w-3.5 h-3.5" />Entertainment networking: small fame/week, contacts in the building.</div>}
                  {!req.ok && <div className="text-[10px] text-rose-300">🔒 {req.reasons.join('; ')}</div>}
                  <div className="text-[10px] text-gray-400">Interview chance (honest approach): <b className="text-amber-300">{chance}%</b> · applying costs {APPLY_ENERGY} energy{absWeek<cd?` · cooldown ${cd-absWeek}wk`:''}</div>
                </div>
                {interviewFor === job.id ? (
                  <div className="space-y-2">
                    <div className="text-[11px] font-black text-white">🎤 Interview with {job.bossName} — pick your approach:</div>
                    <div className="grid grid-cols-3 gap-2">
                      {(['HONEST','CONFIDENT','CREATIVE'] as const).map(a => (
                        <button key={a} onClick={()=>apply(job,a)} className="py-2.5 rounded-xl bg-amber-400 text-black text-[10px] font-black cursor-pointer">{a}<br/>{interviewChance(job,cvFor(job),a)}%</button>
                      ))}
                    </div>
                    <button onClick={()=>setInterviewFor(null)} className="w-full py-2 rounded-xl bg-white/5 text-gray-300 text-[10px] font-black cursor-pointer">Cancel</button>
                  </div>
                ) : (
                  <button disabled={employed || absWeek<cd} onClick={()=>setInterviewFor(job.id)}
                    className={`w-full py-3 rounded-2xl font-black text-xs cursor-pointer ${employed?'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40':absWeek<cd?'bg-gray-800 text-gray-500':'bg-amber-400 text-black'}`}>
                    {employed?'CURRENTLY EMPLOYED':absWeek<cd?`REAPPLY IN ${cd-absWeek} WK`:'APPLY & INTERVIEW'}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {history.length > 0 && (
        <div className="space-y-2">
          <h2 className="text-xs font-black text-amber-400 uppercase tracking-wider">📋 Employment History &amp; References</h2>
          {history.slice(0,8).map((h,i)=>(
            <div key={i} className="p-3 rounded-2xl bg-black/40 border border-white/10 text-[11px] text-gray-300 flex justify-between gap-2">
              <span><b className="text-white">{PROMOTION_LADDER[h.level]||''} {h.title}</b> · {h.company}</span>
              <span>{h.outcome.replace(/_/g,' ')} · {h.weeksWorked}wk · ${h.totalEarned.toLocaleString()}</span>
            </div>))}
        </div>
      )}
    </div>
  );
};
