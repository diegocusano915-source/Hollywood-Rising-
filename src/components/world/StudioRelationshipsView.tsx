/**
 * HOLLYWOOD RISING - Studios & Acquisitions (roadmap 8)
 * Real NPC companies (studios / streaming / theatres / agency) on the
 * acquisitions engine: due diligence, share stakes + board seats,
 * negotiated/hostile takeovers, bidding wars, poison pills, antitrust,
 * divestment and mergers. All money moves through player.money for real.
 */

import React, { useEffect, useState } from 'react';
import { useGame } from '../../context/GameContext';
import {
  AcqState,
  AcqTarget,
  loadAcqState,
  saveAcqState,
  valuation,
  sharePrice,
  isDistressed,
  dueDiligence,
  buyShares,
  sellShares,
  takeoverOffer,
  divest,
  mergeCompanies,
  respondHostileBid,
  playerMarketShare,
  publicValuation,
  libraryValue,
  boardVotePct,
  antitrustCheck,
  mergerPreview,
} from '../../services/acquisitionsEngine';
import { loadStudioState, saveStudioState } from '../../services/personalStudioEngine';
import {
  Building2,
  ArrowLeft,
  CheckCircle2,
  Search,
  TrendingUp,
  TrendingDown,
  Handshake,
  Shield,
  Pill,
  Swords,
  Split,
  AlertTriangle,
  Newspaper,
  X,
} from 'lucide-react';
import { THEMES } from '../../theme/colors';

interface StudioRelationshipsViewProps {
  onBack: () => void;
}

/** Compact money: $2.80B / $420M / $1.5M / $500K / $950 */
const fmt = (n: number): string => {
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 1_000_000_000) return `${sign}$${(abs / 1_000_000_000).toFixed(2)}B`;
  if (abs >= 1_000_000) return `${sign}$${(abs / 1_000_000).toFixed(abs >= 100_000_000 ? 0 : 1)}M`;
  if (abs >= 1_000) return `${sign}$${(abs / 1_000).toFixed(0)}K`;
  return `${sign}$${Math.round(abs).toLocaleString()}`;
};
const fmtSigned = (n: number): string => (n > 0 ? `+${fmt(n)}` : fmt(n));

const KIND_LABEL: Record<AcqTarget['kind'], string> = {
  STUDIO: 'Studio',
  STREAMING: 'Streaming',
  THEATRES: 'Theatres',
  AGENCY: 'Agency',
};
const TIER_LABEL: Record<AcqTarget['tier'], string> = {
  INDIE: 'Indie',
  MINI_MAJOR: 'Mini-Major',
  MAJOR: 'Major',
};

/** Sensible opening premium per target; the player can slide 0-80%. */
const defaultPremium = (t: AcqTarget): number =>
  isDistressed(t) ? 10 : t.tier === 'MAJOR' ? 45 : t.tier === 'MINI_MAJOR' ? 30 : 20;

const Stat: React.FC<{ label: string; value: React.ReactNode; valueClass?: string }> = ({
  label,
  value,
  valueClass = 'text-white',
}) => (
  <div className="bg-black/30 p-2 rounded-xl border border-white/5 min-w-0">
    <span className="text-[9px] text-gray-400 uppercase font-bold block break-words">{label}</span>
    <span className={`text-xs font-bold break-words ${valueClass}`}>{value}</span>
  </div>
);

const Badge: React.FC<{ label: string; cls: string }> = ({ label, cls }) => (
  <span className={`text-[9px] font-black uppercase px-2.5 py-1 rounded-xl border whitespace-nowrap ${cls}`}>
    {label}
  </span>
);

export const StudioRelationshipsView: React.FC<StudioRelationshipsViewProps> = ({ onBack }) => {
  const { player, updateSave, saveData, settings } = useGame();
  const theme = THEMES[settings.theme] || THEMES['Hollywood Gold'];

  const [acq, setAcq] = useState<AcqState>(() => loadAcqState());
  const [message, setMessage] = useState<string | null>(null);
  const [premiums, setPremiums] = useState<Record<string, number>>({});
  const [mergeInto, setMergeInto] = useState<Record<string, string>>({});
  const [keepBrand, setKeepBrand] = useState<Record<string, boolean>>({});

  const absWeek = (player.dateYear || 2026) * 52 + (player.dateWeek || 1);

  // The weekly tick moves valuations, profits, bids and distress — re-read
  // the engine state every game week.
  useEffect(() => {
    setAcq({ ...loadAcqState() });
  }, [player.dateWeek, player.dateYear]);

  // Toast auto-dismisses, but stays long enough to read a deal summary.
  useEffect(() => {
    if (!message) return;
    const id = setTimeout(() => setMessage(null), 9000);
    return () => clearTimeout(id);
  }, [message]);

  /**
   * Every engine call mutates the state object it is handed (even a rejected
   * takeover can adopt a poison pill or start a bidding war), so always work
   * on a fresh load, always save, and move money only by the returned
   * cost/proceeds (0 when no transaction happened).
   */
  const commit = (s: AcqState, msg: string, moneyDelta = 0) => {
    saveAcqState(s);
    setAcq({ ...s });
    setMessage(msg);
    if (moneyDelta !== 0) {
      updateSave({
        ...saveData,
        player: { ...player, money: player.money + moneyDelta },
      });
    }
  };

  const handleDueDiligence = (id: string) => {
    const s = loadAcqState();
    const res = dueDiligence(s, id, player.money);
    commit(s, res.message, -res.cost);
  };

  const handleBuyShares = (id: string) => {
    const s = loadAcqState();
    const res = buyShares(s, id, 5, player.money);
    commit(s, res.message, -res.cost);
  };

  const handleSellShares = (id: string) => {
    const s = loadAcqState();
    const res = sellShares(s, id, 5);
    commit(s, res.message, res.proceeds);
  };

  const handleTakeover = (t: AcqTarget) => {
    const premium = premiums[t.id] ?? defaultPremium(t);
    const s = loadAcqState();
    const res = takeoverOffer(s, t.id, premium, player.money, absWeek);
    commit(s, res.message, -res.cost);
  };

  const handleDivest = (id: string) => {
    const s = loadAcqState();
    const res = divest(s, id);
    commit(s, res.message, res.proceeds);
  };

  const handleMerge = (from: AcqTarget, otherOwned: AcqTarget[]) => {
    const intoId = mergeInto[from.id] ?? otherOwned[0]?.id;
    if (!intoId) {
      setMessage('Own another company first — there is nothing to merge into.');
      return;
    }
    const s = loadAcqState();
    const res = mergeCompanies(s, from.id, intoId, keepBrand[from.id] ?? true, player.money);
    commit(s, res.message, -res.cost);
  };

  const handleHostileBid = (action: 'ACCEPT' | 'REJECT' | 'POISON_PILL') => {
    const bid = acq.hostileBidOnPlayer;
    if (!bid) return;
    // The engine clears the bid before checking the poison-pill cost, so
    // guard affordability here or a failed defence loses the bid for free.
    if (action === 'POISON_PILL' && player.money < Math.round(bid.offer * 0.03)) {
      setMessage(
        `Poison-pill defence costs $${Math.round(bid.offer * 0.03).toLocaleString()} — you have $${player.money.toLocaleString()}. Reject the bid or raise cash first.`
      );
      return;
    }
    const s = loadAcqState();
    const res = respondHostileBid(s, action, player.money);
    let msg = res.message;
    if (res.success && res.soldStudio) {
      const studio = loadStudioState();
      const studioName = studio.name || 'Your studio';
      studio.sold = true;
      studio.active = false;
      saveStudioState(studio);
      msg = `${studioName} sold to ${bid.bidder} for $${bid.offer.toLocaleString()}. It is no longer yours to run.`;
    }
    commit(s, msg, res.moneyDelta);
  };

  /** Bidding-war shortcut: load a beating premium into that card's slider. */
  const handleBeatRivalBid = () => {
    const pending = acq.pendingBid;
    if (!pending) return;
    const beat = Math.min(80, pending.rivalPremiumPct + 5);
    setPremiums((p) => ({ ...p, [pending.targetId]: beat }));
    const target = acq.targets.find((t) => t.id === pending.targetId);
    setMessage(
      `Premium for ${target?.name ?? 'the target'} set to ${beat}% to beat ${pending.rivalName} (${pending.rivalPremiumPct}%). Review the closing price, then send the takeover offer.`
    );
    document
      .getElementById(`acq-card-${pending.targetId}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const ownedTargets = acq.targets.filter((t) => t.owned && !t.mergedInto);
  const sortedTargets = [...acq.targets].sort((a, b) => {
    if (!!a.mergedInto !== !!b.mergedInto) return a.mergedInto ? 1 : -1;
    if (a.owned !== b.owned) return a.owned ? -1 : 1;
    return b.marketSharePct - a.marketSharePct;
  });
  const pendingTarget = acq.pendingBid
    ? acq.targets.find((t) => t.id === acq.pendingBid!.targetId)
    : undefined;
  const hostile = acq.hostileBidOnPlayer;
  const myShare = playerMarketShare(acq);

  return (
    <div
      className="min-h-screen w-full max-w-full flex flex-col p-4 select-none overflow-y-auto overflow-x-hidden pb-20 space-y-5"
      style={{ backgroundColor: theme.background }}
    >
      {/* Navigation */}
      <div className="flex items-center justify-between flex-wrap gap-2">
        <button
          onClick={onBack}
          className="px-4 py-2.5 rounded-2xl bg-black/60 hover:bg-black/80 border border-white/10 text-white text-xs font-black flex items-center gap-2 transition-all cursor-pointer shadow-lg"
        >
          <ArrowLeft className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Back to World Ecosystem</span>
        </button>

        <span className="text-xs font-black text-amber-300 bg-amber-500/10 px-3 py-1.5 rounded-xl border border-amber-500/30 flex items-center gap-1.5">
          <Building2 className="w-4 h-4 text-amber-400 shrink-0" />
          Studios &amp; Acquisitions
        </span>
      </div>

      {/* Header: cash + your combined market share */}
      <div
        className="rounded-3xl p-5 sm:p-6 border shadow-2xl space-y-3 relative overflow-hidden"
        style={{ backgroundColor: theme.headers, borderColor: theme.borderDark }}
      >
        <div className="flex items-start justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-3 rounded-2xl bg-amber-500/20 border border-amber-400/40 shrink-0">
              <Building2 className="w-8 h-8 text-amber-400" />
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-black text-white break-words">
                HOLLYWOOD STUDIOS &amp; ACQUISITIONS
              </h1>
              <p className="text-xs text-amber-300 font-medium break-words">
                How it works: run due diligence to reveal hidden debt, buy stakes (10% = board seat), then offer a takeover premium the board will vote yes on. Owned companies pay real weekly profit or loss; mergers add synergy but cost layoffs and can hit antitrust limits.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <div className="p-3 rounded-2xl bg-black/60 border border-amber-500/30">
              <span className="text-[10px] text-gray-400 font-bold uppercase block">Your Cash</span>
              <span className="text-base font-black text-emerald-400 break-words">
                ${player.money.toLocaleString()}
              </span>
            </div>
            <div className="p-3 rounded-2xl bg-black/60 border border-amber-500/30">
              <span className="text-[10px] text-gray-400 font-bold uppercase block">
                Your Market Share
              </span>
              <span className="text-base font-black text-amber-300">{myShare}%</span>
              <span className="text-[10px] text-gray-400 font-bold block">
                {ownedTargets.length} subsidiar{ownedTargets.length === 1 ? 'y' : 'ies'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Bidding war banner */}
      {acq.pendingBid && pendingTarget && (
        <div className="p-4 rounded-2xl bg-red-500/15 border border-red-400/60 text-red-100 text-xs font-bold space-y-3">
          <div className="flex items-start gap-2 min-w-0">
            <Swords className="w-5 h-5 text-red-300 shrink-0" />
            <p className="break-words min-w-0">
              Bidding war for <span className="text-white">{pendingTarget.name}</span>:{' '}
              {acq.pendingBid.rivalName} has countered at a {acq.pendingBid.rivalPremiumPct}%
              premium. Beat it within{' '}
              {Math.max(0, acq.pendingBid.expiresAbsWeek - absWeek)} week
              {acq.pendingBid.expiresAbsWeek - absWeek === 1 ? '' : 's'} or the rival wins and the
              target recapitalises at a higher price.
            </p>
          </div>
          <button
            onClick={handleBeatRivalBid}
            className="px-4 py-2 rounded-xl bg-red-400 hover:bg-red-300 text-black text-xs font-black cursor-pointer transition-all"
          >
            Set premium to {Math.min(80, acq.pendingBid.rivalPremiumPct + 5)}% &amp; review offer
          </button>
        </div>
      )}

      {/* Hostile bid on the player's own studio */}
      {hostile && (
        <div className="p-4 rounded-2xl bg-purple-500/15 border border-purple-400/60 text-purple-100 text-xs font-bold space-y-3">
          <div className="flex items-start gap-2 min-w-0">
            <AlertTriangle className="w-5 h-5 text-purple-300 shrink-0" />
            <p className="break-words min-w-0">
              Hostile bid: <span className="text-white">{hostile.bidder}</span> offers{' '}
              <span className="text-emerald-300">${hostile.offer.toLocaleString()}</span> for your
              studio — offer expires in {Math.max(0, hostile.expiresAbsWeek - absWeek)} week
              {hostile.expiresAbsWeek - absWeek === 1 ? '' : 's'}. Accepting sells your studio for
              good. A poison-pill defence costs $
              {Math.round(hostile.offer * 0.03).toLocaleString()} (3%).
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => handleHostileBid('ACCEPT')}
              className="px-4 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-black text-xs font-black cursor-pointer transition-all"
            >
              Accept {fmt(hostile.offer)}
            </button>
            <button
              onClick={() => handleHostileBid('REJECT')}
              className="px-4 py-2 rounded-xl bg-black/60 hover:bg-black/80 border border-white/20 text-white text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <Shield className="w-3.5 h-3.5 shrink-0" />
              Reject
            </button>
            <button
              onClick={() => handleHostileBid('POISON_PILL')}
              className="px-4 py-2 rounded-xl bg-purple-400 hover:bg-purple-300 text-black text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all"
            >
              <Pill className="w-3.5 h-3.5 shrink-0" />
              Poison Pill ({fmt(Math.round(hostile.offer * 0.03))})
            </button>
          </div>
        </div>
      )}

      {/* Message toast */}
      {message && (
        <div className="p-4 rounded-2xl bg-amber-500/20 border border-amber-400 text-amber-100 text-xs font-bold flex items-start justify-between gap-3">
          <span className="break-words min-w-0">{message}</span>
          <button
            onClick={() => setMessage(null)}
            aria-label="Dismiss message"
            className="text-amber-300 hover:text-amber-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Targets grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        {sortedTargets.map((t) => {
          const value = publicValuation(t);
          const distressed = isDistressed(t);
          const premium = premiums[t.id] ?? defaultPremium(t);
          const remainingPct = 100 - t.playerSharesPct;
          const takeoverPrice = Math.round(
            value * (remainingPct / 100) * (1 + premium / 100) * (t.poisonPill ? 1.25 : 1)
          );
          const buyFactor =
            t.playerSharesPct + 5 > 50 ? 1.35 : t.playerSharesPct + 5 > 25 ? 1.15 : 1.02;
          const buyEst = Math.round(value * 0.05 * buyFactor);
          const sellEst = Math.round(value * (Math.min(5, t.playerSharesPct) / 100) * 0.98);
          const ddCost = Math.max(500000, Math.round(value * 0.001));
          const otherOwned = ownedTargets.filter((o) => o.id !== t.id);
          const mergedIntoName = t.mergedInto
            ? acq.targets.find((o) => o.id === t.mergedInto)?.name ?? t.mergedInto
            : null;

          return (
            <div
              key={t.id}
              id={`acq-card-${t.id}`}
              className={`p-4 sm:p-5 rounded-3xl border backdrop-blur-md space-y-4 shadow-xl flex flex-col justify-between transition-all min-w-0 ${
                t.mergedInto
                  ? 'border-white/5 bg-black/30 opacity-70'
                  : t.owned
                    ? 'border-emerald-500/50 bg-emerald-950/20'
                    : distressed
                      ? 'border-red-500/40 bg-black/50'
                      : 'border-white/10 bg-black/40'
              }`}
            >
              <div className="space-y-3 min-w-0">
                {/* Name / kind / tier / CEO + status badges */}
                <div className="flex items-start justify-between flex-wrap gap-2">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/10 border border-amber-400/30 flex items-center justify-center font-black text-amber-400 text-lg uppercase shrink-0">
                      {t.name.charAt(0)}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-base font-black text-white break-words">{t.name}</h3>
                      <span className="text-[10px] text-gray-400 font-bold block break-words">
                        {KIND_LABEL[t.kind]} · {TIER_LABEL[t.tier]}
                      </span>
                      <span className="text-[10px] text-gray-400 font-bold block break-words">
                        CEO: {t.ceo}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {t.mergedInto && (
                      <Badge label="Merged" cls="bg-gray-500/20 text-gray-300 border-gray-500/40" />
                    )}
                    {t.owned && !t.mergedInto && (
                      <Badge label="Owned" cls="bg-emerald-500/20 text-emerald-300 border-emerald-500/40" />
                    )}
                    {distressed && !t.mergedInto && (
                      <Badge label="Distressed" cls="bg-red-500/20 text-red-300 border-red-500/40" />
                    )}
                    {t.poisonPill && (
                      <Badge label="Poison Pill" cls="bg-purple-500/20 text-purple-300 border-purple-500/40" />
                    )}
                    {!t.owned && !distressed && !t.poisonPill && !t.mergedInto && (
                      <Badge label="Independent" cls="bg-sky-500/20 text-sky-300 border-sky-500/40" />
                    )}
                  </div>
                </div>

                {mergedIntoName && (
                  <p className="text-[11px] text-gray-400 font-bold break-words">
                    Merged into {mergedIntoName} — brand {t.brandKept ? 'kept' : 'retired'}.
                  </p>
                )}

                {/* Financials */}
                <div className="grid grid-cols-2 gap-2 text-xs font-mono pt-2 border-t border-white/10">
                  <Stat label="Valuation" value={fmt(value)} valueClass="text-amber-300" />
                  <Stat label="Share Price" value={`$${sharePrice(t).toFixed(2)}`} />
                  <Stat label="Market Share" value={`${t.marketSharePct}%`} />
                  <Stat label="Reputation" value={`${t.reputation}/100`} />
                  <Stat
                    label="Your Stake"
                    value={`${t.playerSharesPct}%${t.boardSeat ? ' · Board seat' : ''}`}
                    valueClass={t.playerSharesPct > 0 ? 'text-emerald-300' : 'text-gray-400'}
                  />
                  <Stat
                    label="Weekly Profit"
                    value={
                      <span className="inline-flex items-center gap-1">
                        {t.weeklyProfit > 0 ? (
                          <TrendingUp className="w-3 h-3 shrink-0" />
                        ) : t.weeklyProfit < 0 ? (
                          <TrendingDown className="w-3 h-3 shrink-0" />
                        ) : null}
                        {fmtSigned(t.weeklyProfit)}
                      </span>
                    }
                    valueClass={
                      t.weeklyProfit > 0
                        ? 'text-emerald-400'
                        : t.weeklyProfit < 0
                          ? 'text-red-400'
                          : 'text-gray-400'
                    }
                  />
                  <Stat label="Cash" value={fmt(t.cash)} valueClass="text-emerald-400" />
                  <Stat label="Debt" value={fmt(t.debt)} valueClass="text-red-300" />
                  {t.dueDiligenceDone ? (
                    <Stat
                      label="Hidden Debt (DD)"
                      value={fmt(t.hiddenDebt)}
                      valueClass="text-red-400"
                    />
                  ) : (
                    <Stat label="Hidden Debt" value="Unknown — run DD" valueClass="text-gray-500" />
                  )}
                  <Stat label="Library" value={t.libraryTitles ? `${t.libraryTitles.toLocaleString()} titles · ${fmt(libraryValue(t))}` : 'No library'} />
                  {t.subscribersM ? <Stat label="Subscribers" value={`${t.subscribersM}M · ${t.churnPct}% churn · $${t.arpuMonthly}/mo`} /> : null}
                  {t.synergyWeekly ? <Stat label="Merger Synergy" value={`+${fmt(t.synergyWeekly)}/wk`} valueClass="text-emerald-300" /> : null}
                  <Stat
                    label="Last Release"
                    value={t.lastRelease ?? 'No recent release'}
                    valueClass={t.lastRelease ? 'text-white' : 'text-gray-500'}
                  />
                </div>

                {/* Slate */}
                <div className="space-y-1.5">
                  <span className="text-[9px] text-gray-400 uppercase font-black block">
                    Slate ({t.slate.length} title{t.slate.length === 1 ? '' : 's'})
                  </span>
                  {t.slate.length === 0 ? (
                    <p className="text-[11px] text-gray-500 italic">No titles on the slate.</p>
                  ) : (
                    <>
                      {t.slate.slice(0, 6).map((title, i) => (
                        <div key={`${title.title}-${i}`} className="space-y-0.5 min-w-0">
                          <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                            <span className="text-gray-200 break-words min-w-0">
                              {title.title}
                              <span className="text-gray-500 font-medium"> · {title.genre}</span>
                            </span>
                            <span
                              className={`shrink-0 ${
                                title.strength >= 70
                                  ? 'text-emerald-300'
                                  : title.strength >= 45
                                    ? 'text-amber-300'
                                    : 'text-red-300'
                              }`}
                            >
                              {title.strength}/100
                            </span>
                          </div>
                          <div className="h-1 rounded-full bg-white/5 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                title.strength >= 70
                                  ? 'bg-emerald-500'
                                  : title.strength >= 45
                                    ? 'bg-amber-500'
                                    : 'bg-red-500'
                              }`}
                              style={{ width: `${title.strength}%` }}
                            />
                          </div>
                        </div>
                      ))}
                      {t.slate.length > 6 && (
                        <p className="text-[10px] text-gray-500 font-bold">
                          +{t.slate.length - 6} more title{t.slate.length - 6 === 1 ? '' : 's'}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>

              {/* Actions */}
              {t.mergedInto ? (
                <div className="w-full py-2.5 rounded-xl bg-black/40 border border-white/10 text-gray-400 text-[11px] font-bold text-center break-words">
                  Absorbed into {mergedIntoName}
                </div>
              ) : t.owned ? (
                <div className="space-y-2 pt-1">
                  <button
                    onClick={() => handleDivest(t.id)}
                    className="w-full py-2.5 px-3 rounded-xl bg-sky-500/20 hover:bg-sky-500/30 border border-sky-500/40 text-sky-200 text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-all break-words"
                  >
                    <Split className="w-4 h-4 shrink-0" />
                    <span>Divest Division (~{fmt(Math.round(valuation(t) * 0.18))}, {t.divisionsLeft ?? 3} left, share + library drop)</span>
                  </button>
                  {otherOwned.length > 0 ? (
                    <div className="space-y-2">
                      <label className="block">
                        <span className="text-[9px] text-gray-400 uppercase font-black block mb-1">
                          Merge into
                        </span>
                        <select
                          value={mergeInto[t.id] ?? otherOwned[0].id}
                          onChange={(e) =>
                            setMergeInto((m) => ({ ...m, [t.id]: e.target.value }))
                          }
                          className="w-full min-w-0 px-3 py-2.5 rounded-xl bg-black/60 border border-white/15 text-white text-xs font-bold cursor-pointer"
                        >
                          {otherOwned.map((o) => (
                            <option key={o.id} value={o.id}>
                              {o.name} ({o.marketSharePct}% share)
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex items-center gap-2 text-[11px] font-bold text-gray-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={keepBrand[t.id] ?? true}
                          onChange={(e) =>
                            setKeepBrand((k) => ({ ...k, [t.id]: e.target.checked }))
                          }
                          className="w-4 h-4 accent-amber-400 shrink-0 cursor-pointer"
                        />
                        <span className="break-words">
                          Keep the {t.name} brand (better share retention &amp; reputation)
                        </span>
                      </label>
                      {(() => { const pv = mergerPreview(acq, t.id, mergeInto[t.id] ?? otherOwned[0].id, keepBrand[t.id] ?? true); return pv ? (
                        <div className="rounded-xl bg-black/40 border border-amber-500/30 p-3 text-[11px] font-bold text-gray-300 space-y-1 break-words">
                          <span className="text-amber-300 uppercase text-[9px]">🤝 Merger Room preview</span>
                          <p>Board approval ~{Math.round(pv.boardApprovalPct)}% · Combined share {pv.combinedShare}%{pv.antitrustBlocked ? <span className="text-red-300"> — antitrust BLOCKED</span> : ''}</p>
                          <p>Synergy +{fmt(pv.synergyWeekly)}/wk · Layoffs {fmt(pv.layoffCost)} · Library after {pv.libraryAfter.toLocaleString()} titles · Reputation → {pv.reputationAfter}/100{(keepBrand[t.id] ?? true) ? '' : ' (brand retired backlash)'}</p>
                        </div>) : null; })()}
                      <button
                        onClick={() => handleMerge(t, otherOwned)}
                        className="w-full py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-all break-words"
                      >
                        <Building2 className="w-4 h-4 shrink-0" />
                        <span>
                          Merge (~{fmt(Math.round(value * 0.02))} integration/layoffs)
                        </span>
                      </button>
                    </div>
                  ) : (
                    <p className="text-[10px] text-gray-500 font-bold break-words">
                      Own another company to unlock merging. Subsidiary profit/loss lands in your
                      cash weekly.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-3 pt-1">
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={() => handleDueDiligence(t.id)}
                      disabled={t.dueDiligenceDone}
                      className={`flex-1 min-w-[7rem] py-2.5 px-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 transition-all break-words ${
                        t.dueDiligenceDone
                          ? 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 cursor-default'
                          : 'bg-black/60 hover:bg-black/80 border border-white/15 text-white cursor-pointer'
                      }`}
                    >
                      {t.dueDiligenceDone ? (
                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Search className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>{t.dueDiligenceDone ? 'DD Done' : `Due Diligence (${fmt(ddCost)})`}</span>
                    </button>
                    <button
                      onClick={() => handleBuyShares(t.id)}
                      className="flex-1 min-w-[7rem] py-2.5 px-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-[11px] font-black cursor-pointer transition-all break-words"
                    >
                      Buy 5% (~{fmt(buyEst)})
                    </button>
                    <button
                      onClick={() => handleSellShares(t.id)}
                      disabled={t.playerSharesPct <= 0}
                      className={`flex-1 min-w-[7rem] py-2.5 px-2 rounded-xl text-[11px] font-black transition-all break-words ${
                        t.playerSharesPct <= 0
                          ? 'bg-gray-800/60 text-gray-500 border border-white/10 cursor-not-allowed'
                          : 'bg-red-500/20 hover:bg-red-500/30 border border-red-500/40 text-red-200 cursor-pointer'
                      }`}
                    >
                      Sell 5%{t.playerSharesPct > 0 ? ` (~${fmt(sellEst)})` : ''}
                    </button>
                  </div>
                  <p className="text-[10px] text-gray-500 font-bold break-words">
                    10% stake = board seat (takeovers get easier) · 51% = control · minority stakes
                    pay quarterly dividends when profitable.
                  </p>

                  {/* Takeover offer */}
                  <div className="space-y-1.5 rounded-2xl bg-black/30 border border-white/10 p-3">
                    <div className="flex items-center justify-between flex-wrap gap-1 text-[10px] font-black uppercase">
                      <span className="text-gray-400">Takeover Premium</span>
                      <span className="text-amber-300">
                        {premium}% · closes ~{fmt(takeoverPrice)}
                        {t.poisonPill ? ' (incl. +25% pill)' : ''}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={80}
                      step={1}
                      value={premium}
                      onChange={(e) =>
                        setPremiums((p) => ({ ...p, [t.id]: Number(e.target.value) }))
                      }
                      aria-label={`Takeover premium for ${t.name}`}
                      className="w-full accent-amber-400 cursor-pointer"
                    />
                    <div className="flex items-center justify-between text-[9px] text-gray-500 font-bold">
                      <span>0% lowball</span>
                      <span>80% blank cheque</span>
                    </div>
                    <p className="text-[10px] font-bold break-words text-gray-400">
                      Board vote at {premium}%: <span className={boardVotePct(t, premium) >= 50 ? 'text-emerald-300' : 'text-red-300'}>{boardVotePct(t, premium)}% yes</span>
                      {' · '}Antitrust: combined {antitrustCheck(acq, t).combined}% / {antitrustCheck(acq, t).limit}% limit
                      {antitrustCheck(acq, t).blocked ? <span className="text-red-300"> — BLOCKED, divest first</span> : ''}
                      {!t.dueDiligenceDone ? ' · Price is public valuation — hidden debt unknown until DD' : ''}
                    </p>
                    <button
                      onClick={() => handleTakeover(t)}
                      className="w-full py-2.5 px-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-black text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-all break-words"
                    >
                      <Handshake className="w-4 h-4 shrink-0" />
                      <span>
                        Offer Takeover at {premium}% (~{fmt(takeoverPrice)} for remaining{' '}
                        {remainingPct}%)
                      </span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Deal log */}
      <div className="rounded-3xl p-5 border border-white/10 bg-black/40 space-y-3">
        <h2 className="text-sm font-black text-white flex items-center gap-2">
          <Newspaper className="w-4 h-4 text-amber-400 shrink-0" />
          Deal Log
        </h2>
        {acq.log.length === 0 ? (
          <p className="text-xs text-gray-500 italic break-words">
            No deals yet. Run due diligence or buy a first 5% stake and it will be recorded here.
          </p>
        ) : (
          <ul className="space-y-2">
            {acq.log.slice(0, 8).map((entry, i) => (
              <li
                key={`${i}-${entry.slice(0, 24)}`}
                className="text-xs text-gray-300 font-medium break-words border-b border-white/5 pb-2 last:border-0 last:pb-0"
              >
                {entry}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
