/**
 * HOLLYWOOD RISING - Bankroll & Franchise (Roadmap 4 #9) ✨💰
 * NPC producers need funding; your manager sends deals to your inbox.
 * You choose the stake. Films hit or flop; settlements land in your bank.
 * Franchise sequels carry merch share, sequel rights and audience fatigue.
 */
import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import {
  loadBankrollState, investInDeal, bankrollTrustLabel, fmtMoney,
  BANKROLL_MIN_INVEST, BankrollDeal, BankrollInvestment,
} from '../../services/bankrollEngine';
import { ArrowLeft, Sparkles, Clock, Film, Tv, Video, Flame, ShieldCheck, Handshake, History, Trophy, Inbox } from 'lucide-react';

const TYPE_ICON: Record<string, React.ReactNode> = {
  Movie: <Film className="w-4 h-4" />, Series: <Tv className="w-4 h-4" />,
  'Streaming Original': <Video className="w-4 h-4" />, 'Franchise Sequel': <Flame className="w-4 h-4" />,
};
const RISK_CLS: Record<string, string> = {
  Low: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
  Medium: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
  High: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
  Extreme: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
};
const OUTCOME_CLS: Record<string, string> = {
  Blockbuster: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
  Hit: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
  Average: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  Flop: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
};
const short = (n: number) => n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(n % 1e6 ? 1 : 0)}M` : fmtMoney(n);

export const BankrollView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { player, persistNow } = useGame();
  const [state, setState] = useState(() => loadBankrollState());
  const [amounts, setAmounts] = useState<Record<string, number>>({});
  const [insured, setInsured] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);
  const [tab, setTab] = useState<'OFFERS' | 'FRANCHISE' | 'SLATE' | 'HISTORY'>('OFFERS');

  const hasManager = !!player.representation?.manager?.signed;
  const mgr = player.representation?.manager;
  const trust = bankrollTrustLabel(state.trust);
  const pending = state.deals.filter((d) => d.status === 'PENDING');
  const franchiseDeals = pending.filter((d) => d.kind === 'FRANCHISE');
  const standaloneDeals = pending.filter((d) => d.kind !== 'FRANCHISE');
  const active = state.investments.filter((i) => i.phase !== 'PAID');
  const past = state.investments.filter((i) => i.phase === 'PAID');
  const slateGenres = [...new Set(active.map((i) => i.genre).filter(Boolean))];

  const handleInvest = (deal: BankrollDeal) => {
    const amt = amounts[deal.id] || deal.ask;
    const res = investInDeal(state, deal.id, amt, player.money || 0, {
      insured: !!insured[deal.id], week: player.dateWeek, year: player.dateYear,
    });
    if (res.success && res.newMoney !== undefined) player.money = res.newMoney;
    setFeedback({ text: res.message, isError: !res.success });
    setState(loadBankrollState());
    persistNow();
  };

  const dealCard = (deal: BankrollDeal) => {
    const amt = amounts[deal.id] || deal.ask;
    return (
      <div key={deal.id} className={`p-4 rounded-3xl border backdrop-blur-md space-y-3 shadow-xl ${deal.kind === 'FRANCHISE' ? 'border-orange-400/40 bg-gradient-to-b from-orange-950/50 to-black/60' : 'border-emerald-400/30 bg-gradient-to-b from-emerald-950/40 to-black/60'}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[9px] font-black uppercase px-2 py-1 rounded-lg bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 flex items-center gap-1">
            {TYPE_ICON[deal.type]} {deal.type}{deal.genre ? ` · ${deal.genre}` : ''}
          </span>
          <span className={`text-[9px] font-black px-2 py-1 rounded-lg border ${RISK_CLS[deal.risk]}`}>{deal.risk.toUpperCase()} RISK</span>
        </div>
        <div>
          <h2 className="text-lg font-black text-white">{deal.kind === 'FRANCHISE' ? '🔥 ' : '🎬 '}{deal.title}</h2>
          <p className="text-[11px] text-gray-300">Producer {deal.producer} · Director {deal.director} ({deal.directorHits} hits / {deal.directorFlops} flops)</p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2 rounded-2xl bg-black/50 border border-emerald-400/20"><span className="text-[9px] text-gray-400 font-bold block">FUNDING ASK</span><span className="font-black text-emerald-300">{short(deal.ask)}</span></div>
          <div className="p-2 rounded-2xl bg-black/50 border border-white/10"><span className="text-[9px] text-gray-400 font-bold block">SCRIPT BUZZ</span><span className="font-black text-amber-300">{deal.scriptBuzz}/100</span></div>
          <div className="p-2 rounded-2xl bg-black/50 border border-white/10"><span className="text-[9px] text-gray-400 font-bold block">OPENS IN</span><span className="font-black text-sky-300">{deal.productionWeeks} wks</span></div>
        </div>
        <p className="text-[11px] text-gray-300">
          Presales {deal.presalesPct}% · {deal.coInvestors} co-investor(s){deal.taxRebatePct ? ` · ${deal.taxRebatePct}% tax rebate in the structure` : ''} · offer closes in {deal.weeksLeft} wk
        </p>
        {deal.franchise && (
          <div className="p-3 rounded-2xl bg-orange-500/10 border border-orange-400/30 text-[11px] text-orange-100 space-y-1">
            <p className="font-black">🔥 {deal.franchise.seriesTitle} — installment {deal.franchise.installment}</p>
            <p>Merch share {deal.franchise.merchSharePct}% if it works{deal.franchise.sequelRights ? ' · sequel rights included — a hit puts you first for the next one' : ''}</p>
            <div className="flex items-center gap-2"><span className="text-[10px] font-bold">Audience fatigue {deal.franchise.fatigue}/100</span>
              <div className="flex-1 bg-gray-800 h-2 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-amber-400 to-rose-500" style={{ width: `${deal.franchise.fatigue}%` }} /></div>
            </div>
          </div>
        )}
        <div className="space-y-1.5">
          <div className="flex justify-between text-[10px]"><span className="text-gray-300 font-bold">Your stake — you decide the amount</span><span className="text-gray-500">min {short(BANKROLL_MIN_INVEST)}</span></div>
          <input type="number" min={BANKROLL_MIN_INVEST} step={1000000} value={amt}
            onChange={(e) => setAmounts((a) => ({ ...a, [deal.id]: Number(e.target.value) }))}
            className="w-full px-3 py-2.5 rounded-xl bg-black/60 border border-emerald-400/30 text-white text-sm font-bold outline-none focus:border-emerald-300" />
          <div className="flex gap-1.5">
            {[0.5, 1, 1.25].map((m) => (
              <button key={m} onClick={() => setAmounts((a) => ({ ...a, [deal.id]: Math.round(deal.ask * m / 100000) * 100000 }))}
                className="flex-1 py-1.5 rounded-lg bg-white/5 border border-white/10 text-[10px] font-black text-gray-200 hover:bg-emerald-500/20 cursor-pointer">
                {short(Math.round(deal.ask * m / 100000) * 100000)}
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-[11px] text-gray-300 cursor-pointer pt-1">
            <input type="checkbox" checked={!!insured[deal.id]} onChange={(e) => setInsured((s) => ({ ...s, [deal.id]: e.target.checked }))} className="accent-emerald-400 w-4 h-4" />
            <ShieldCheck className="w-4 h-4 text-emerald-300" /> Completion insurance (+3% of stake) — softens a flop
          </label>
        </div>
        <button onClick={() => handleInvest(deal)}
          className="w-full py-3 rounded-2xl font-black text-sm bg-gradient-to-r from-emerald-400 via-lime-300 to-amber-300 text-black hover:scale-[1.01] active:scale-95 transition cursor-pointer shadow-xl">
          💰 BANKROLL {short(amt)}
        </button>
        <p className="text-[9px] text-gray-500 text-center">The producer's financing structure decides what it can absorb. Under-funding hurts the film's chances.</p>
      </div>
    );
  };

  const invCard = (inv: BankrollInvestment) => (
    <div key={inv.id} className="p-4 rounded-3xl border border-sky-400/30 bg-gradient-to-b from-sky-950/40 to-black/60 space-y-3 shadow-xl">
      <div className="flex justify-between gap-2">
        <span className="text-[9px] font-black uppercase px-2 py-1 rounded-lg bg-sky-500/20 text-sky-200 border border-sky-400/40 flex items-center gap-1">{TYPE_ICON[inv.type]} {inv.type}{inv.genre ? ` · ${inv.genre}` : ''}</span>
        <span className="text-[9px] font-black px-2 py-1 rounded-lg border border-amber-400/40 bg-amber-500/10 text-amber-200">{inv.phase === 'PRODUCTION' ? 'IN PRODUCTION' : 'RELEASED — SETTLEMENT COMING'}</span>
      </div>
      <div>
        <h2 className="text-base font-black text-white">{inv.kind === 'FRANCHISE' ? '🔥 ' : '🎬 '}{inv.title}</h2>
        <p className="text-[11px] text-gray-300">{inv.producer} · your stake {short(inv.investedAmount)}{inv.insured ? ' · insured' : ''}{inv.underfunded ? ' · ⚠️ under-funded' : ''}</p>
      </div>
      {inv.phase === 'PRODUCTION' ? (
        <div className="space-y-1">
          <div className="flex justify-between text-[10px] font-bold"><span className="text-gray-400">Production</span><span className="text-amber-300">opens in {inv.weeksRemaining} wk</span></div>
          <div className="w-full bg-gray-800 h-2.5 rounded-full overflow-hidden"><div className="h-full bg-gradient-to-r from-emerald-400 to-amber-300 transition-all" style={{ width: `${Math.round(((inv.productionWeeks - inv.weeksRemaining) / Math.max(1, inv.productionWeeks)) * 100)}%` }} /></div>
          <p className="text-[10px] text-gray-400 flex items-center gap-1"><Clock className="w-3 h-3 text-amber-300" /> Then it opens — hit or flop, the settlement goes straight to your bank.</p>
        </div>
      ) : (
        <div className="space-y-2">
          <span className={`inline-block text-[11px] font-black px-2.5 py-1.5 rounded-lg border ${OUTCOME_CLS[inv.outcome || 'Average']}`}>{inv.outcome?.toUpperCase()}</span>
          <p className="text-[11px] text-gray-300">Settlement lands in your bank in {inv.payoutInWeeks} week(s).</p>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen w-full flex flex-col p-4 select-none overflow-y-auto pb-24 space-y-4 bg-[radial-gradient(circle_at_top,rgba(52,211,153,0.35),transparent_40%),linear-gradient(180deg,#052e16,#020617)]">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="px-4 py-2.5 rounded-2xl bg-black/60 border border-white/10 text-white text-xs font-black flex items-center gap-2 cursor-pointer"><ArrowLeft className="w-4 h-4 text-emerald-300" /> World</button>
        <span className="text-xs font-black text-emerald-200 bg-emerald-500/15 px-3 py-1.5 rounded-xl border border-emerald-400/40 flex items-center gap-1.5"><Inbox className="w-4 h-4" /> Manager deals → your inbox</span>
      </div>

      <div className="rounded-3xl p-5 border border-emerald-400/40 shadow-2xl space-y-3 bg-gradient-to-br from-emerald-900/70 via-black/70 to-amber-950/60 relative overflow-hidden">
        <div className="absolute -top-8 -right-4 text-7xl opacity-20">💰</div>
        <p className="text-[11px] font-black tracking-widest text-emerald-300">✨ BANKROLL & FRANCHISE</p>
        <h1 className="text-2xl font-black text-white">Fund the films. Own the upside. 👑</h1>
        <p className="text-[12px] text-emerald-100/90">NPC producers need funding. {hasManager ? `${mgr?.name} sources the rounds and sends them to your inbox.` : 'Your manager sources the rounds.'} You pick the stake, wait for opening weekend, and the settlement lands straight in your bank — hit or flop.</p>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2.5 rounded-2xl bg-black/50 border border-white/10"><span className="text-[9px] text-gray-400 font-bold block">LIVE OFFERS</span><span className="font-black text-white text-lg">{pending.length}</span></div>
          <div className="p-2.5 rounded-2xl bg-black/50 border border-white/10"><span className="text-[9px] text-gray-400 font-bold block">ON YOUR SLATE</span><span className="font-black text-white text-lg">{active.length}/{state.trust >= 80 ? 3 : 2}</span></div>
          <div className="p-2.5 rounded-2xl bg-black/50 border border-white/10"><span className="text-[9px] text-gray-400 font-bold block">RETURNED TO BANK</span><span className="font-black text-emerald-300 text-lg">{short(state.lifetimeReturned || 0)}</span></div>
        </div>
        <div className="p-3 rounded-2xl bg-black/40 border border-white/10">
          <div className="flex justify-between mb-1.5"><span className="text-[10px] text-gray-400 uppercase font-black flex items-center gap-1.5"><Handshake className="w-3.5 h-3.5 text-amber-300" /> Producer Trust</span><span className="text-[11px] font-black" style={{ color: trust.color }}>{trust.label} · {state.trust}/100</span></div>
          <div className="w-full bg-gray-800 h-2 rounded-full overflow-hidden"><div className="h-full rounded-full transition-all" style={{ width: `${state.trust}%`, backgroundColor: trust.color }} /></div>
          <p className="text-[9px] text-gray-500 mt-1.5">Hits build trust and unlock bigger rounds. Flops burn it. {hasManager ? `${mgr?.name} brings a new round every ${state.trust >= 80 ? '~3' : '~4'} weeks.` : ''}</p>
        </div>
      </div>

      {feedback && <div className={`p-3.5 rounded-2xl border text-xs font-bold shadow-lg ${feedback.isError ? 'bg-rose-500/15 border-rose-500/40 text-rose-200' : 'bg-emerald-500/15 border-emerald-400/40 text-emerald-200'}`}>{feedback.text}</div>}

      {!hasManager && active.length === 0 ? (
        <div className="p-8 rounded-3xl border border-amber-400/30 bg-black/50 text-center space-y-3">
          <div className="text-5xl">🤝</div>
          <h2 className="text-lg font-black text-white">No manager, no deal flow</h2>
          <p className="text-xs text-gray-300">Bankroll rounds come through your manager's producer network and land in your inbox. Sign a manager in Representation → Managers, then watch this space.</p>
        </div>
      ) : (
        <>
          <div className="flex gap-1.5">
            {([['OFFERS', `🎬 Offers (${standaloneDeals.length})`], ['FRANCHISE', `🔥 Franchise (${franchiseDeals.length})`], ['SLATE', `🍿 Slate (${active.length})`], ['HISTORY', '🏆 History']] as const).map(([id, label]) => (
              <button key={id} onClick={() => setTab(id)} className={`flex-1 py-2 rounded-xl text-[10px] font-black border cursor-pointer transition ${tab === id ? 'bg-emerald-400 text-black border-emerald-300' : 'bg-black/50 text-gray-300 border-white/10'}`}>{label}</button>
            ))}
          </div>

          {tab === 'OFFERS' && (standaloneDeals.length === 0
            ? <p className="p-5 rounded-2xl border border-white/10 bg-black/30 text-center text-[11px] text-gray-300">No standalone rounds on the table. {hasManager ? `${mgr?.name} is working the phones — new deals arrive in your inbox.` : 'Sign a manager to restart deal flow.'}</p>
            : <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{standaloneDeals.map(dealCard)}</div>)}

          {tab === 'FRANCHISE' && (franchiseDeals.length === 0
            ? <p className="p-5 rounded-2xl border border-orange-400/20 bg-black/30 text-center text-[11px] text-gray-300">No franchise sequels seeking funding right now. When a series needs its next installment bankrolled, your manager will bring it here — merch share, sequel rights and rising audience fatigue included.</p>
            : <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{franchiseDeals.map(dealCard)}</div>)}

          {tab === 'SLATE' && (
            <div className="space-y-4">
              {slateGenres.length > 0 && <p className="text-[11px] text-gray-300">🍿 Your slate: {slateGenres.join(' · ')}{slateGenres.length > 1 ? ' — nicely spread across genres.' : ' — one genre deep. Spreading risk protects the bank.'}</p>}
              {active.length === 0
                ? <p className="p-5 rounded-2xl border border-white/10 bg-black/30 text-center text-[11px] text-gray-300">Nothing in production. Bankroll an offer and it will count down here to opening weekend.</p>
                : <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{active.map(invCard)}</div>}
            </div>
          )}

          {tab === 'HISTORY' && (
            <div className="space-y-3">
              {past.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 flex items-center gap-1.5"><Trophy className="w-4 h-4 text-emerald-300" /> Settled ({past.length})</h3>
                  {past.map((inv) => (
                    <div key={inv.id} className="p-3 rounded-2xl bg-black/40 border border-white/10 flex items-center justify-between gap-3 text-xs">
                      <div className="min-w-0"><p className="font-black text-white truncate">{inv.kind === 'FRANCHISE' ? '🔥 ' : ''}{inv.title}</p>
                      <p className="text-[10px] text-gray-400">{inv.outcome} · stake {short(inv.investedAmount)}{inv.merchAmount ? ` · merch ${short(inv.merchAmount)}` : ''}</p></div>
                      <span className={`font-black shrink-0 ${(inv.netProfit || 0) >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{(inv.netProfit || 0) >= 0 ? '+' : ''}{fmtMoney(inv.netProfit || 0)}</span>
                    </div>
                  ))}
                </div>
              )}
              <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 flex items-center gap-1.5"><History className="w-4 h-4 text-purple-300" /> Recent activity</h3>
              {state.history.length === 0
                ? <p className="text-[11px] text-gray-500 text-center py-4">No bankroll activity yet.</p>
                : state.history.slice(0, 12).map((h) => (
                  <div key={h.id} className="p-2.5 rounded-xl bg-black/40 border border-white/5 text-[11px] text-gray-200">
                    <strong className="text-white">{h.title}</strong> — {h.message} <span className="text-gray-500">(Wk {h.week}, {h.year})</span>
                  </div>
                ))}
            </div>
          )}
          <p className="text-[9px] text-gray-500 text-center flex items-center justify-center gap-1"><Sparkles className="w-3 h-3 text-emerald-300" /> All outcomes real — a flop loses real money. Settlements go straight to your bank.</p>
        </>
      )}
    </div>
  );
};
