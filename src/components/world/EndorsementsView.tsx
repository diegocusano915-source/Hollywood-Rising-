/**
 * HOLLYWOOD RISING — Endorsements Hub (Roadmap 3 #8)
 * ONE hub for every brand deal: endorsements AND sponsorships (kind label),
 * agent catalog, negotiation, category exclusivity, morality/breach rules.
 * Old Brand Partnerships + Sponsorships sections redirect here.
 */
import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { ENDORSEMENT_CATALOG, makeOffer, signDeal, negotiateDeal, doDeliverable, buyoutDeal, buyoutCost, conflictCheck, absWeekOf, TIER_GATES, tierForPlayer } from '../../services/endorsementEngine';
import { RepresentationService } from '../../services/representationService';
import { ExclusivityService } from '../../services/exclusivityService';
import { BrandDealOffer } from '../../types/representation';
import { Award, ArrowLeft, Check, X, Lock, Handshake, Briefcase, Clock } from 'lucide-react';
import { THEMES } from '../../theme/colors';

interface Props { onBack: () => void; backLabel?: string; }

export const EndorsementsView: React.FC<Props> = ({ onBack, backLabel }) => {
  const { player, settings, updatePlayer } = useGame();
  const theme = THEMES[settings.theme] || THEMES['Hollywood Gold'];
  const [tab, setTab] = useState<'OFFERS' | 'ACTIVE' | 'HISTORY'>('OFFERS');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [, setTick] = useState(0);
  const hasAgent = !!player.representation?.agent?.signed;
  const hasManager = !!player.representation?.manager?.signed;
  const repState = RepresentationService.getState();
  const ctx = { fameXp: player.fameXp || 0, fans: player.fans || 0, reputation: repState.reputation.publicReputation, absWeek: absWeekOf(player.dateWeek, player.dateYear) };
  const pending = repState.brandOffers.filter((d) => d.status === 'OFFER_PENDING');
  const active = repState.brandOffers.filter((d) => d.status === 'ACTIVE');
  const history = repState.brandOffers.filter((d) => ['COMPLETED', 'DECLINED', 'TERMINATED', 'EXPIRED'].includes(d.status));
  const weeklyTotal = active.reduce((s, d) => s + d.weeklyPayment, 0);
  const say = (m: string) => { setFeedback(m); setTimeout(() => setFeedback(null), 7000); setTick((t) => t + 1); };

  const recordSigned = (state: any, deal: BrandDealOffer) => {
    ExclusivityService.recordClause({
      source: deal.kind === 'SPONSORSHIP' ? 'SPONSORSHIP' : 'ENDORSEMENT',
      brandName: deal.brandName, category: deal.brandCategory,
      startWeek: player.dateWeek, startYear: player.dateYear,
      durationWeeks: deal.contractLengthWeeks, dealFee: deal.weeklyPayment * 52,
      linkedDealId: deal.id,
      description: `${deal.kind === 'SPONSORSHIP' ? 'Sponsorship' : 'Endorsement'}: ${deal.brandName} (${deal.brandCategory}) — $${deal.weeklyPayment.toLocaleString()}/wk`,
    });
    deal.dateSigned = `Week ${player.dateWeek}, ${player.dateYear}`;
    state.contractsArchive.unshift({
      id: `contract_brand_${deal.id}`, title: `Brand Deal: ${deal.brandName}`,
      contractType: deal.kind === 'SPONSORSHIP' ? 'SPONSORSHIP' : 'ENDORSEMENT',
      counterparty: deal.brandName,
      valueText: `$${deal.weeklyPayment.toLocaleString()}/wk ($${deal.totalValue.toLocaleString()} total)`,
      dateSigned: deal.dateSigned, status: 'ACTIVE', details: deal.deliverables,
    });
  };

  const accept = (offerId: string) => {
    const state = RepresentationService.getState();
    const deal = state.brandOffers.find((d) => d.id === offerId);
    if (!deal) return;
    const res = signDeal(state.brandOffers, offerId, ctx);
    if (!res.success) { RepresentationService.saveState(state); say(res.message); return; }
    recordSigned(state, deal);
    RepresentationService.saveState(state);
    if (res.signingBonusDue > 0) updatePlayer({ money: (player.money || 0) + res.signingBonusDue });
    say(`🤝 ${res.message}${res.warning ? ` ⚠️ ${res.warning}` : ''}`);
  };
  const negotiate = (offerId: string) => {
    const state = RepresentationService.getState();
    const res = negotiateDeal(state.brandOffers, offerId, { ...ctx, hasRep: hasAgent || hasManager });
    RepresentationService.saveState(state); say(res.message);
  };
  const decline = (offerId: string) => {
    const state = RepresentationService.getState();
    const deal = state.brandOffers.find((d) => d.id === offerId);
    if (deal) { deal.status = 'DECLINED'; deal.endReason = 'Declined by player'; }
    RepresentationService.saveState(state);
    say(deal ? `Declined ${deal.brandName}.` : 'Offer gone.');
  };
  const signCatalog = (brandName: string) => {
    const cat = ENDORSEMENT_CATALOG.find((c) => c.brandName === brandName);
    if (!cat) return;
    const state = RepresentationService.getState();
    const offer = makeOffer({ ...cat }, ctx);
    state.brandOffers.unshift(offer);
    const res = signDeal(state.brandOffers, offer.id, ctx);
    if (!res.success) {
      state.brandOffers = state.brandOffers.filter((d) => d.id !== offer.id);
      RepresentationService.saveState(state); say(res.message); return;
    }
    recordSigned(state, offer);
    RepresentationService.saveState(state);
    if (res.signingBonusDue > 0) updatePlayer({ money: (player.money || 0) + res.signingBonusDue });
    say(`SIGNED ${cat.brandName}! ${res.message}${res.warning ? ` ⚠️ ${res.warning}` : ''}`);
  };
  const deliver = (id: string) => {
    const state = RepresentationService.getState();
    const res = doDeliverable(state.brandOffers, id);
    RepresentationService.saveState(state); say(res.message);
  };
  const buyout = (id: string) => {
    const state = RepresentationService.getState();
    const res = buyoutDeal(state.brandOffers, id, player.money || 0);
    if (res.success) updatePlayer({ money: (player.money || 0) - res.cost });
    RepresentationService.saveState(state); say(res.message);
  };

  const dealCard = (deal: BrandDealOffer) => {
    const conflict = deal.status === 'OFFER_PENDING' ? conflictCheck(repState.brandOffers, deal) : null;
    return (
      <div key={deal.id} className={`p-5 rounded-3xl border space-y-3 shadow-xl ${deal.status === 'ACTIVE' ? 'border-emerald-500/50 bg-emerald-950/20' : 'border-white/10 bg-black/40'}`}>
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30">
            {deal.tier || 'National'} · {deal.brandCategory} · {deal.kind === 'SPONSORSHIP' ? 'Sponsorship' : 'Endorsement'}{deal.isRenewal ? ' · Renewal' : ''}{deal.isPoach ? ' · Poach' : ''}
          </span>
          <span className="text-xs font-black text-emerald-400">${deal.weeklyPayment.toLocaleString()}/wk</span>
        </div>
        <h3 className="text-lg font-black text-white">{deal.brandName}</h3>
        <p className="text-xs text-gray-300">{deal.deliverables}</p>
        <div className="text-[11px] text-gray-400 space-y-0.5">
          <div>{deal.contractLengthWeeks} weeks · total ${deal.totalValue.toLocaleString()} · signing bonus ${(deal.signingBonus || 0).toLocaleString()}</div>
          <div>Deliverables {deal.deliverablesPerMonth || 1}/month{deal.moralsClause ? ' · morality clause' : ''} · {deal.brandCategory} exclusivity</div>
          {deal.bonusTargetFans ? <div>Fan bonus ${(deal.bonusAmount || 0).toLocaleString()} at {deal.bonusTargetFans.toLocaleString()} fans{deal.bonusPaid ? ' (paid)' : ''}</div> : null}
          {deal.status === 'ACTIVE' && <div>{deal.weeksRemaining} wks left · paid ${(deal.totalPaid || 0).toLocaleString()} · deliverables this month {deal.deliverablesDoneThisMonth || 0}/{deal.deliverablesPerMonth || 1}{(deal.missedDeliverables || 0) > 0 ? ` · missed ${deal.missedDeliverables}/3` : ''}{(deal.pausedWeeks || 0) > 0 ? ` · morality pause ${deal.pausedWeeks}/3` : ''}</div>}
          {deal.status === 'OFFER_PENDING' && (deal.negotiationRounds || 0) > 0 && <div>Negotiation rounds used: {deal.negotiationRounds}/2</div>}
          {conflict?.blocked && <div className="text-rose-300 font-bold">🔒 {conflict.reason}</div>}
          {conflict?.warning && <div className="text-amber-300 font-bold">⚠️ {conflict.warning}</div>}
        </div>
        {deal.status === 'OFFER_PENDING' && (
          <div className="flex gap-2">
            <button onClick={() => accept(deal.id)} className="flex-1 py-2.5 rounded-xl bg-emerald-400 text-black font-black text-xs cursor-pointer flex items-center justify-center gap-1"><Check className="w-4 h-4" />Accept</button>
            <button onClick={() => negotiate(deal.id)} className="flex-1 py-2.5 rounded-xl bg-amber-400 text-black font-black text-xs cursor-pointer flex items-center justify-center gap-1"><Handshake className="w-4 h-4" />Negotiate</button>
            <button onClick={() => decline(deal.id)} className="px-3 py-2.5 rounded-xl bg-white/10 text-gray-300 font-bold text-xs cursor-pointer"><X className="w-4 h-4" /></button>
          </div>
        )}
        {deal.status === 'ACTIVE' && (
          <div className="flex gap-2">
            <button onClick={() => deliver(deal.id)} className="flex-1 py-2.5 rounded-xl bg-emerald-400 text-black font-black text-xs cursor-pointer">Do deliverable</button>
            <button onClick={() => buyout(deal.id)} className="flex-1 py-2.5 rounded-xl bg-white/10 text-gray-200 font-bold text-xs cursor-pointer">Buy out (${buyoutCost(deal).toLocaleString()})</button>
          </div>
        )}
        {!['ACTIVE', 'OFFER_PENDING'].includes(deal.status) && (
          <span className="px-3 py-1.5 rounded-full bg-white/10 text-gray-300 text-xs font-bold block text-center">{deal.status}{deal.endReason ? ` — ${deal.endReason}` : ''} · paid ${(deal.totalPaid || 0).toLocaleString()}</span>
        )}
      </div>
    );
  };

  const catalog = ENDORSEMENT_CATALOG.map((c) => {
    const act = repState.brandOffers.find((d) => d.brandName === c.brandName && d.status === 'ACTIVE');
    const priced = makeOffer({ ...c }, ctx);
    return { ...c, active: act, weekly: act?.weeklyPayment ?? priced.weeklyPayment, signingBonus: priced.signingBonus || 0, gate: TIER_GATES[c.tier] };
  });

  return (
    <div className="min-h-screen w-full flex flex-col p-4 select-none overflow-y-auto pb-24 space-y-5" style={{ backgroundColor: theme.background }}>
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="px-4 py-2.5 rounded-2xl bg-black/60 border border-white/10 text-white text-xs font-black flex items-center gap-2 cursor-pointer">
          <ArrowLeft className="w-4 h-4 text-amber-400" /><span>{backLabel || 'Back'}</span>
        </button>
        <span className="text-xs font-black text-amber-300 bg-amber-500/10 px-3 py-1.5 rounded-xl border border-amber-500/30 flex items-center gap-1.5">
          <Award className="w-4 h-4" /> One hub · all brand deals
        </span>
      </div>
      <div className="rounded-3xl p-6 border shadow-2xl space-y-2" style={{ backgroundColor: theme.headers, borderColor: theme.borderDark }}>
        <h1 className="text-2xl font-black text-white">🤝 ENDORSEMENTS</h1>
        <p className="text-xs text-amber-300 font-medium">
          Endorsements and sponsorships live here — one place, one set of rules. Negotiate before you sign:
          one exclusive deal per category, monthly deliverables, morality clause on scandal, breach if you keep missing.
        </p>
        <p className="text-xs text-gray-300">
          Your brand tier: <strong className="text-white">{tierForPlayer(ctx.fameXp, ctx.fans, ctx.reputation)}</strong> (fame/fans/reputation)
          {active.length > 0 ? <> · {active.length} active deal(s) paying <strong className="text-emerald-400">${weeklyTotal.toLocaleString()}/wk</strong></> : ' · no active deals yet'}
          {hasManager ? ' · manager sources major sponsorships' : ''}
        </p>
      </div>
      {feedback && <div className="p-3.5 rounded-2xl bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 text-xs font-black">{feedback}</div>}
      <div className="flex gap-2 text-xs font-bold">
        {([['OFFERS', `Offers (${pending.length})`], ['ACTIVE', `Active (${active.length})`], ['HISTORY', `History (${history.length})`]] as const).map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={`px-4 py-2 rounded-xl cursor-pointer ${tab === id ? 'bg-amber-400 text-black font-black' : 'bg-white/10 text-gray-300'}`}>{label}</button>
        ))}
      </div>
      {tab === 'OFFERS' && (
        <div className="space-y-6">
          {pending.length === 0 ? (
            <div className="p-8 rounded-3xl border border-white/10 bg-black/40 text-center space-y-2">
              <Clock className="w-10 h-10 text-amber-400 mx-auto" />
              <h3 className="text-base font-black text-white">NO PENDING OFFERS</h3>
              <p className="text-xs text-gray-400 max-w-md mx-auto">Brands come as fame, fans and reputation grow{hasAgent ? ' — or sign from your agent catalog below' : '. Hire a talent agent to unlock the catalog below'}.</p>
            </div>
          ) : <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{pending.map(dealCard)}</div>}
          <div>
            <h2 className="text-sm font-black text-white uppercase tracking-wider mb-3">🎬 Agent Catalog</h2>
            {!hasAgent ? (
              <div className="p-8 rounded-3xl border border-amber-500/30 bg-black/50 text-center space-y-2">
                <Briefcase className="w-10 h-10 text-amber-400 mx-auto" />
                <p className="text-sm font-bold text-amber-300">Hire a Talent Agent to sign catalog deals directly.</p>
                <p className="text-xs text-gray-400">Incoming offers above need no agent.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {catalog.map((off) => {
                  const conflict = !off.active ? conflictCheck(repState.brandOffers, off) : null;
                  return (
                    <div key={off.brandName} className={`p-5 rounded-3xl border space-y-3 shadow-xl ${off.active ? 'border-emerald-500/50 bg-emerald-950/20' : 'border-white/10 bg-black/40'}`}>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30">{off.tier} · {off.brandCategory}</span>
                        <span className="text-xs font-black text-emerald-400">${off.weekly.toLocaleString()}/wk</span>
                      </div>
                      <h3 className="text-lg font-black text-white">{off.brandName}</h3>
                      <p className="text-xs text-gray-300">{off.deliverables}<br />Requires {off.gate.fame} fame · {off.gate.fans.toLocaleString()} fans · rep {off.gate.rep} · signing bonus ${off.signingBonus.toLocaleString()} · {off.termWeeks} weeks</p>
                      {off.active ? (
                        <div className="w-full py-3 rounded-2xl font-black text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-center">ACTIVE — {off.active.weeksRemaining} WKS LEFT · {off.brandCategory} EXCLUSIVE</div>
                      ) : conflict?.blocked ? (
                        <div className="w-full py-3 px-3 rounded-2xl font-black text-[10px] bg-rose-500/10 text-rose-300 border border-rose-500/40 flex items-center gap-1.5"><Lock className="w-4 h-4 shrink-0" />{conflict.reason}</div>
                      ) : (
                        <button onClick={() => signCatalog(off.brandName)} className="w-full py-3 rounded-2xl font-black text-xs bg-amber-400 text-black cursor-pointer">Sign Deal (${off.weekly.toLocaleString()}/wk)</button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
      {tab === 'ACTIVE' && (active.length === 0
        ? <p className="text-xs text-gray-500 italic">No active brand deals. Accept an offer to start getting paid weekly.</p>
        : <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{active.map(dealCard)}</div>)}
      {tab === 'HISTORY' && (history.length === 0
        ? <p className="text-xs text-gray-500 italic">No finished deals yet.</p>
        : <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{history.map(dealCard)}</div>)}
    </div>
  );
};
