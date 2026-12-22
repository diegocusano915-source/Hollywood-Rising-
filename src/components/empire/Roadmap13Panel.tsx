/** Roadmap 13 panels: filings/income-mix (Reports), board confidence
 * (Corporate Board), legacy breakdown + fame graph (Legacy), foundation
 * payout/gala (Foundation). Global-team controls live in GlobalExpansionView.
 * All numbers come from roadmap13Engine over real save state. */
import React from 'react';
import { useGame } from '../../context/GameContext';
import { EmpireFullState } from '../../types/empire';
import { EmpireService } from '../../services/empireService';
import {
  ensureRoadmap13, incomeMix, boardConfidence, legacyBreakdown,
  setPayoutRate, holdGala, PAYOUT_RATES,
} from '../../services/roadmap13Engine';
import { FileText, Vote, Crown, Heart } from 'lucide-react';

interface Props {
  variant: 'reports' | 'board' | 'legacy' | 'foundation';
  empireState: EmpireFullState;
  onUpdateState: (s: EmpireFullState) => void;
}
const fmt = (n: number) => (Math.abs(n) >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : Math.abs(n) >= 1e3 ? `$${Math.round(n / 1e3)}K` : `$${Math.round(n)}`);
const card = 'p-4 rounded-3xl border border-white/10 bg-black/60 space-y-3';
const h3 = 'text-xs font-black uppercase text-gray-400 tracking-wider flex items-center gap-2';

export const Roadmap13Panel: React.FC<Props> = ({ variant, empireState, onUpdateState }) => {
  const { player, persistNow } = useGame();
  const r = ensureRoadmap13(empireState);
  const ctx = {
    absWeek: (player.dateYear || 2026) * 52 + (player.dateWeek || 1),
    week: player.dateWeek || 1, year: player.dateYear || 2026, money: player.money || 0,
    fameXp: player.fameXp || 0, fans: player.fans || 0, awardsWon: player.awardsWon || 0,
    moviesCompleted: player.moviesCompleted || 0,
    lifetimeGross: empireState.legacy?.lifetimeBoxOffice || 0,
    scandal: 'NONE' as const, publicReputation: player.publicReputation ?? 50,
  };
  const save = (next: EmpireFullState) => { EmpireService.saveState(next); onUpdateState(next); };

  if (variant === 'reports') {
    const mix = incomeMix(empireState, 13);
    return (
      <div className={card}>
        <h3 className={h3}><FileText className="w-4 h-4 text-amber-400" /> Quarterly Filings & Income Mix</h3>
        {mix.total > 0 ? (
          <div className="space-y-1.5">
            {([['Business', mix.pct.business, 'bg-purple-500'], ['Real estate', mix.pct.realEstate, 'bg-sky-500'],
               ['Global offices', mix.pct.hubs, 'bg-cyan-500'], ['Academy', mix.pct.academy, 'bg-amber-500']] as const).map(([label, pct, tone]) => (
              <div key={label} className="flex items-center gap-2 text-[11px]">
                <span className="w-28 text-gray-300 font-bold shrink-0">{label}</span>
                <div className="flex-1 h-2 rounded-full bg-white/5 overflow-hidden"><div className={`h-full ${tone}`} style={{ width: `${pct}%` }} /></div>
                <span className="w-12 text-right font-mono text-gray-300">{pct}%</span>
              </div>
            ))}
            <p className="text-[9px] text-gray-500 font-mono">Share of positive segment profit, last {mix.weeksCovered} recorded weeks.</p>
          </div>
        ) : <p className="text-[11px] text-gray-500">No profitable segment yet — income mix appears once a division earns.</p>}
        {r.filings.length === 0
          ? <p className="text-[11px] text-gray-500">First quarterly filing lands at week 13 from your recorded weekly statements.</p>
          : r.filings.slice(0, 4).map(f => (
            <div key={f.id} className="p-3 rounded-2xl bg-black/50 border border-white/5 text-[11px] space-y-1">
              <div className="flex flex-wrap justify-between gap-2">
                <span className="font-black text-white">Q filing · W{f.week}, {f.year} ({f.weeksCovered} wks)</span>
                <span className={`font-mono font-black ${f.net >= 0 ? 'text-emerald-300' : 'text-red-300'}`}>{f.net >= 0 ? '+' : '−'}{fmt(Math.abs(f.net))} · {f.marginPct}% margin</span>
              </div>
              <p className="text-gray-400">{f.headline}</p>
              <p className="font-mono text-gray-500">Net worth {fmt(f.netWorth)}{f.netWorthDelta !== 0 ? ` (${f.netWorthDelta > 0 ? '+' : '−'}${fmt(Math.abs(f.netWorthDelta))} vs last filing)` : ''} · Mix B{f.mix.business}% / RE{f.mix.realEstate}% / G{f.mix.hubs}% / A{f.mix.academy}%</p>
            </div>
          ))}
      </div>
    );
  }

  if (variant === 'board') {
    const conf = boardConfidence(empireState, 'NONE');
    const res = empireState.corporateBoard?.recentResolutions || [];
    return (
      <div className={card}>
        <h3 className={h3}><Vote className="w-4 h-4 text-indigo-400" /> Board Confidence & Meetings</h3>
        <div className="flex items-center gap-3">
          <span className={`text-3xl font-black font-mono ${conf >= 60 ? 'text-emerald-300' : conf >= 40 ? 'text-amber-300' : 'text-red-300'}`}>{conf}</span>
          <div className="flex-1 space-y-1">
            <div className="h-2.5 rounded-full bg-white/5 overflow-hidden">
              <div className={`h-full rounded-full ${conf >= 60 ? 'bg-emerald-500' : conf >= 40 ? 'bg-amber-500' : 'bg-red-500'}`} style={{ width: `${conf}%` }} />
            </div>
            <p className="text-[10px] text-gray-500">From trailing 13-week P&L, distressed assets & director loyalty. Meetings every quarter: profit pays a 20% dividend, losses mandate cuts, below 30 activists revolt.</p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[['Meetings held', r.boardMeetingsHeld], ['Dividends paid', fmt(r.dividendsPaidTotal)], ['Activist pressure', `${r.activistPressure}/100`]].map(([l, v]) => (
            <div key={l as string} className="p-2 rounded-xl bg-black/50 border border-white/5">
              <span className="text-[8px] text-gray-500 uppercase font-black block">{l}</span>
              <span className="text-sm font-black text-white font-mono">{v}</span>
            </div>
          ))}
        </div>
        {res.slice(0, 4).map((x, i) => (
          <div key={i} className="flex flex-wrap justify-between gap-2 text-[11px] p-2.5 rounded-xl bg-black/50 border border-white/5">
            <span className="text-gray-200 font-bold">{x.title} <span className="text-gray-500 font-mono">W{x.week}, {x.year}</span></span>
            <span className={`font-mono font-black ${x.passed ? 'text-emerald-300' : 'text-red-300'}`}>{x.passed ? 'PASSED' : 'FAILED'} {x.votesFor}–{x.votesAgainst}</span>
          </div>
        ))}
        {res.length === 0 && <p className="text-[11px] text-gray-500">No board meeting yet — first sits at the next quarter close once you hold businesses or board seats.</p>}
      </div>
    );
  }

  if (variant === 'legacy') {
    const leg = legacyBreakdown(empireState, ctx);
    const hist = r.careerHistory;
    const pts = hist.length >= 2 ? hist.map((h, i) =>
      `${(i / (hist.length - 1)) * 100},${34 - ((h.fameXp - Math.min(...hist.map(x => x.fameXp))) / Math.max(1, Math.max(...hist.map(x => x.fameXp)) - Math.min(...hist.map(x => x.fameXp)))) * 30 - 2}`).join(' ') : '';
    return (
      <div className={card}>
        <h3 className={h3}><Crown className="w-4 h-4 text-amber-400" /> Legacy Score Breakdown — {leg.score.toLocaleString()} pts · {leg.rank}</h3>
        {leg.parts.length === 0
          ? <p className="text-[11px] text-gray-500">No legacy points yet — release films, win awards, build the empire.</p>
          : leg.parts.map(p => (
            <div key={p.label} className="flex items-center gap-2 text-[11px]">
              <span className="w-40 text-gray-300 font-bold shrink-0">{p.label}</span>
              <div className="flex-1 h-2 rounded-full bg-white/5 overflow-hidden">
                <div className="h-full bg-amber-500" style={{ width: `${leg.score ? (p.points / leg.score) * 100 : 0}%` }} />
              </div>
              <span className="w-16 text-right font-mono text-amber-300">{p.points.toLocaleString()}</span>
            </div>
          ))}
        {pts
          ? <div><p className="text-[9px] text-gray-500 uppercase font-black mb-1">Fame trajectory ({hist.length} recorded weeks)</p>
              <svg viewBox="0 0 100 34" preserveAspectRatio="none" className="w-full h-10"><polyline points={pts} fill="none" stroke="#fbbf24" strokeWidth="1.6" vectorEffect="non-scaling-stroke" /></svg></div>
          : <p className="text-[11px] text-gray-500">Fame graph starts recording weekly from now.</p>}
        {r.milestonesUnlocked.length > 0 && <p className="text-[10px] text-gray-400 font-mono">{r.milestonesUnlocked.length} legacy milestone{r.milestonesUnlocked.length === 1 ? '' : 's'} unlocked</p>}
      </div>
    );
  }

  // foundation
  const f = empireState.foundation;
  if (!f?.isEstablished) return null;
  const rate = f.payoutRatePct ?? 5;
  return (
    <div className={card}>
      <h3 className={h3}><Heart className="w-4 h-4 text-rose-400" /> Grant Payout Policy & Gala</h3>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[11px] text-gray-300 font-bold">Annual payout rate:</span>
        {PAYOUT_RATES.map(p => (
          <button key={p} onClick={() => { const next = JSON.parse(JSON.stringify(empireState)); setPayoutRate(next, p); save(next); }}
            className={`px-3 py-1.5 rounded-xl text-xs font-black cursor-pointer ${rate === p ? 'bg-rose-500 text-white' : 'bg-black/60 text-gray-400 border border-white/10 hover:text-white'}`}>
            {p}%{p === 0 ? ' (hoard)' : ''}
          </button>
        ))}
      </div>
      <p className="text-[10px] text-gray-500">
        Grants disburse weekly from the endowment ({fmt(Math.floor(f.endowmentPool * rate / 100 / 52))}/wk at {rate}%).
        {rate === 0 ? ' Granting nothing draws press scrutiny and costs goodwill.' : ' Disbursed so far: ' + fmt(f.grantsDisbursedTotal || 0) + '.'}
      </p>
      <button onClick={() => {
        const next: EmpireFullState = JSON.parse(JSON.stringify(empireState));
        const res = holdGala(next, ctx);
        if (!res.ok) { alert(res.reason); return; }
        player.money -= res.cost; persistNow(); save(next);
        alert(`🎩 GALA: cost ${fmt(res.cost)}, donors gave ${fmt(res.proceeds)} to the endowment (${res.net >= 0 ? '+' : '−'}${fmt(Math.abs(res.net))} net).`);
      }} className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-black text-xs cursor-pointer">
        HOST FUNDRAISING GALA ({fmt(Math.floor(50000 + ctx.fameXp * 25))} up front, max 2/yr)
      </button>
      <p className="text-[10px] text-gray-500">Proceeds scale with your real fame, goodwill and audience — unknowns lose money on galas. Galas held: {f.galaCount || 0}.</p>
    </div>
  );
};
