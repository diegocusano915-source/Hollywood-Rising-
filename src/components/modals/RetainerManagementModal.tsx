/** Roadmap 3 #3 — Your Team: 7 real seats, real contracts, no fake hires. */
import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { RETAINER_OFFERS, RetainerCategory, cancellationPenalty } from '../../services/legacyEngine';
import { X, ShieldCheck, CheckCircle2, AlertTriangle, Trash2, RefreshCw, Star } from 'lucide-react';
import { THEMES } from '../../theme/colors';
const CATS: { id: RetainerCategory; label: string; emoji: string }[] = [
  { id: 'LAWYER', label: 'Lawyer', emoji: '⚖️' }, { id: 'PUBLICIST', label: 'Publicist', emoji: '📣' },
  { id: 'ADVISOR', label: 'Advisor', emoji: '💼' }, { id: 'SECURITY', label: 'Security', emoji: '🛡️' },
  { id: 'MARKETING', label: 'Marketing', emoji: '🚀' },
];
export const RetainerManagementModal: React.FC = () => {
  const { setActiveModal, player, settings, legacy, hireLegacyRetainer, cancelLegacyRetainer, renewLegacyRetainer } = useGame();
  const theme = THEMES[settings.theme] || THEMES['Hollywood Gold'];
  const [feedback, setFeedback] = useState<{ ok: boolean; msg: string } | null>(null);
  const [confirmCancel, setConfirmCancel] = useState<RetainerCategory | null>(null);
  const act = (r: { success: boolean; message: string }) => { setFeedback({ ok: r.success, msg: r.message }); setConfirmCancel(null); };
  const weeklyTotal = Object.values(legacy.retainers).reduce((s, c) => s + (c && !c.paused ? c.weeklyCost : 0), 0);
  const agent = player.representation?.agent; const manager = player.representation?.manager;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-black/85 backdrop-blur-md animate-fadeIn">
      <div className="w-full max-w-3xl rounded-3xl flex flex-col overflow-hidden border shadow-2xl max-h-[92vh]" style={{ backgroundColor: theme.cards, borderColor: theme.borderPrimary }}>
        <div className="p-5 flex items-center justify-between border-b shrink-0" style={{ backgroundColor: theme.headers, borderColor: theme.borderDark }}>
          <div className="flex items-center gap-3 text-amber-400">
            <div className="p-2.5 rounded-2xl bg-amber-500/20 border border-amber-400/30"><ShieldCheck className="w-6 h-6" /></div>
            <div><h2 className="text-lg font-black text-white uppercase tracking-wider">Your Team — Retainer Hub</h2>
            <p className="text-[11px] text-amber-300">7 seats. Real contracts, real weekly fees, real reports. Active: <b>${weeklyTotal.toLocaleString()}/wk</b> · Cash ${player.money.toLocaleString()}</p></div>
          </div>
          <button onClick={() => setActiveModal('none')} className="p-2 rounded-xl text-gray-400 hover:text-white hover:bg-white/10 cursor-pointer"><X className="w-5 h-5" /></button>
        </div>
        {feedback && <div className={`p-3 mx-5 mt-4 rounded-2xl border text-xs font-bold flex gap-2 ${feedback.ok ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300' : 'bg-rose-500/20 border-rose-500/50 text-rose-300'}`}>{feedback.ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertTriangle className="w-4 h-4 shrink-0" />}<span>{feedback.msg}</span></div>}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {[{ label: '🎯 Talent Agent', person: agent?.name, sub: agent?.agencyName, weeks: agent?.weeksRemaining, cost: agent ? `${agent.commissionPercent}% commission` : null },
              { label: '🧭 Personal Manager', person: manager?.name, sub: manager?.company, weeks: manager?.weeksRemaining, cost: manager ? `${manager.commissionPercent}% commission` : null }].map((s) => (
              <div key={s.label} className="p-4 rounded-3xl border bg-black/40 border-white/10">
                <div className="font-black text-white">{s.label}</div>
                {s.person ? <><div className="text-amber-300 font-bold mt-1">{s.person}</div><div className="text-gray-400">{s.sub} · {s.cost}</div><div className="text-gray-300 mt-1">Contract remaining: <b className="text-white">{s.weeks ?? '—'} weeks</b></div></>
                : <div className="text-gray-400 mt-1">Seat empty — hire in World → Talent Representation. No fee until you sign.</div>}
              </div>))}
          </div>
          {CATS.map(({ id, label, emoji }) => {
            const contract = legacy.retainers[id];
            const offers = RETAINER_OFFERS.filter((o) => o.category === id);
            return (
              <div key={id} className={`p-4 rounded-3xl border ${contract ? 'bg-amber-500/10 border-amber-400/50' : 'bg-black/40 border-white/10'}`}>
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="text-sm font-black text-white">{emoji} {label}</h3>
                  {contract ? <span className={`px-2.5 py-0.5 rounded-full font-black text-[10px] ${contract.paused ? 'bg-rose-500/30 text-rose-200' : 'bg-emerald-500/30 text-emerald-200'}`}>{contract.paused ? 'PAUSED — unaffordable' : 'ACTIVE'} · ${contract.weeklyCost.toLocaleString()}/wk</span>
                  : <span className="px-2.5 py-0.5 rounded-full bg-white/10 text-gray-300 font-black text-[10px]">SEAT EMPTY — not hired, no fee</span>}
                </div>
                {contract ? (
                  <div className="mt-2 space-y-2">
                    <div className="flex justify-between flex-wrap gap-2">
                      <div><div className="text-amber-300 font-black">{contract.providerName}</div>
                      <div className="text-gray-400">{contract.tierLabel} · signed Wk {contract.signedWeek}, {contract.signedYear} · paid so far ${contract.totalPaid.toLocaleString()}</div></div>
                      <div className="text-right"><div className="text-white font-black">{contract.weeksRemaining} weeks left</div>
                      <div className="text-gray-400 flex items-center gap-1 justify-end"><Star className="w-3 h-3 text-amber-400" />{contract.rating}/100</div></div>
                    </div>
                    <div className="h-2 rounded-full bg-black/60 overflow-hidden"><div className="h-full bg-amber-400" style={{ width: `${Math.max(0, Math.min(100, (contract.weeksRemaining / contract.totalWeeks) * 100))}%` }} /></div>
                    <div className="p-2.5 rounded-2xl bg-black/50 border border-white/5 text-gray-300"><b className="text-amber-300">This week:</b> {contract.lastReport}</div>
                    {confirmCancel === id ? (
                      <div className="flex gap-2 flex-wrap items-center"><span className="text-rose-300 font-bold">Cancel for ${cancellationPenalty(contract).toLocaleString()} penalty (2 weeks)? Weekly fees stop.</span>
                      <button onClick={() => act(cancelLegacyRetainer(id))} className="px-3 py-1.5 rounded-xl bg-rose-500 text-black font-black cursor-pointer">Yes, cancel</button>
                      <button onClick={() => setConfirmCancel(null)} className="px-3 py-1.5 rounded-xl bg-gray-800 text-white font-bold cursor-pointer">Keep</button></div>
                    ) : (
                      <div className="flex gap-2">
                        <button onClick={() => act(renewLegacyRetainer(id))} className="px-3 py-1.5 rounded-xl bg-amber-400 text-black font-black flex items-center gap-1 cursor-pointer"><RefreshCw className="w-3.5 h-3.5" />Renew +12 wks</button>
                        <button onClick={() => setConfirmCancel(id)} className="px-3 py-1.5 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/40 font-black flex items-center gap-1 cursor-pointer"><Trash2 className="w-3.5 h-3.5" />Cancel</button>
                      </div>)}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-2 mt-3">
                    {offers.map((o) => (
                      <div key={o.providerName} className="p-3 rounded-2xl bg-black/50 border border-white/10 space-y-1.5">
                        <div className="text-amber-300 font-black">{o.providerName}</div>
                        <div className="text-gray-400">{o.tierLabel} · ★{o.rating} · {o.contractWeeks} wks</div>
                        {o.perks.map((perk) => <div key={perk} className="text-gray-300 flex gap-1"><CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" />{perk}</div>)}
                        <button disabled={player.money < o.weeklyCost} onClick={() => act(hireLegacyRetainer(o))} className="w-full py-2 rounded-xl bg-amber-400 text-black font-black disabled:opacity-40 cursor-pointer">Hire — ${o.weeklyCost.toLocaleString()}/wk</button>
                      </div>))}
                  </div>)}
              </div>);})}
        </div>
      </div>
    </div>);
};
