/**
 * Major sponsorships — MERGED into the one deals system (roadmap 7).
 * Sponsorships are brand deals with kind SPONSORSHIP: same category
 * exclusivity, tiers, signing/fan bonuses, deliverables, morals clause,
 * renewal/poach and buyout rules as endorsements.
 */
import React from 'react';
import { useGame } from '../../context/GameContext';
import { RepresentationFullState } from '../../types/representation';
import { RepresentationService } from '../../services/representationService';
import { Target, ArrowLeft, Check, Clock } from 'lucide-react';
import { ExclusivityService } from '../../services/exclusivityService';
import { signDeal, doDeliverable, buyoutDeal, buyoutCost, conflictCheck, absWeekOf } from '../../services/endorsementEngine';

interface Props { representationState: RepresentationFullState; onRefresh: () => void; onBack: () => void; }

export const SponsorshipsView: React.FC<Props> = ({ representationState, onRefresh, onBack }) => {
  const { player, updatePlayer } = useGame();
  const deals = representationState.brandOffers.filter((d) => d.kind === 'SPONSORSHIP');

  const accept = (id: string) => {
    const state = RepresentationService.getState();
    const deal = state.brandOffers.find((d) => d.id === id);
    if (!deal) return;
    const res = signDeal(state.brandOffers, id, {
      fameXp: player.fameXp || 0, fans: player.fans || 0,
      reputation: state.reputation.publicReputation,
      absWeek: absWeekOf(player.dateWeek, player.dateYear),
    });
    if (!res.success) { alert(res.message); return; }
    ExclusivityService.recordClause({
      source: 'SPONSORSHIP', brandName: deal.brandName, category: deal.brandCategory,
      startWeek: player.dateWeek, startYear: player.dateYear,
      durationWeeks: deal.contractLengthWeeks, dealFee: deal.weeklyPayment * 52,
      linkedDealId: deal.id,
      description: `Major sponsorship: ${deal.brandName} (${deal.brandCategory}) — $${deal.weeklyPayment.toLocaleString()}/wk`,
    });
    deal.dateSigned = `Week ${player.dateWeek}, ${player.dateYear}`;
    state.contractsArchive.unshift({
      id: `contract_spons_${deal.id}`, title: `Major Sponsorship: ${deal.brandName}`,
      contractType: 'SPONSORSHIP', counterparty: deal.brandName,
      valueText: `$${deal.weeklyPayment.toLocaleString()}/week`, dateSigned: deal.dateSigned,
      status: 'ACTIVE', details: deal.deliverables,
    });
    RepresentationService.saveState(state);
    if (res.signingBonusDue > 0) updatePlayer({ money: (player.money || 0) + res.signingBonusDue });
    alert(`🎯 ${res.message}`);
    onRefresh();
  };

  const deliver = (id: string) => {
    const state = RepresentationService.getState();
    const res = doDeliverable(state.brandOffers, id);
    RepresentationService.saveState(state); alert(res.message); onRefresh();
  };
  const buyout = (id: string) => {
    const state = RepresentationService.getState();
    const res = buyoutDeal(state.brandOffers, id, player.money || 0);
    if (res.success) updatePlayer({ money: (player.money || 0) - res.cost });
    RepresentationService.saveState(state); alert(res.message); onRefresh();
  };

  return (
    <div className="space-y-6 text-white select-none pb-12">
      <div className="flex items-center justify-between bg-black/60 p-4 rounded-2xl border border-white/10 backdrop-blur-md">
        <button onClick={onBack} className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer">
          <ArrowLeft className="w-4 h-4" /><span>Back to Representation</span>
        </button>
        <div className="flex items-center gap-2">
          <Target className="w-5 h-5 text-amber-400" />
          <h2 className="text-sm font-black uppercase tracking-wider">MAJOR SPONSORSHIPS</h2>
        </div>
      </div>
      <p className="text-xs text-gray-400">Sponsorships run on the same rules as endorsements: one exclusive deal per category, signing + fan bonuses, monthly deliverables, morals clause, renewal/poach at expiry, buyout to exit.</p>
      {deals.length === 0 ? (
        <div className="p-8 rounded-3xl border border-white/10 bg-black/40 text-center space-y-2">
          <Clock className="w-10 h-10 text-amber-400 mx-auto" />
          <h3 className="text-base font-black">NO SPONSORSHIP OFFERS YET</h3>
          <p className="text-xs text-gray-400 max-w-md mx-auto">Major sponsors come through your manager once you have the fame, films, fans and union card to carry a category.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {deals.map((deal) => {
            const conflict = deal.status === 'OFFER_PENDING' ? conflictCheck(representationState.brandOffers, deal) : null;
            return (
              <div key={deal.id} className={`p-5 rounded-2xl border backdrop-blur-md space-y-3 ${deal.status === 'ACTIVE' ? 'border-amber-500/50 bg-amber-950/20' : 'border-white/10 bg-black/60'}`}>
                <div className="flex items-center justify-between">
                  <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-black uppercase">{deal.tier || 'National'} · {deal.brandCategory}</span>
                  <span className="text-xs font-black text-emerald-400">${deal.weeklyPayment.toLocaleString()}/wk</span>
                </div>
                <h4 className="text-base font-black">{deal.brandName}</h4>
                <p className="text-xs text-gray-300">{deal.deliverables}</p>
                <div className="text-[11px] text-gray-400">
                  {deal.contractLengthWeeks} weeks · signing bonus ${(deal.signingBonus || 0).toLocaleString()}
                  {deal.bonusTargetFans ? ` · $${(deal.bonusAmount || 0).toLocaleString()} at ${deal.bonusTargetFans.toLocaleString()} fans` : ''}
                  {deal.status === 'ACTIVE' ? ` · ${deal.weeksRemaining} wks left · deliverables ${deal.deliverablesDoneThisMonth || 0}/${deal.deliverablesPerMonth || 1}` : ''}
                </div>
                {conflict?.blocked && <div className="text-[11px] text-rose-300 font-bold">🔒 {conflict.reason}</div>}
                {deal.status === 'OFFER_PENDING' && (
                  <button onClick={() => accept(deal.id)} className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-black font-black text-xs cursor-pointer flex items-center justify-center gap-1">
                    <Check className="w-4 h-4" /><span>SIGN SPONSORSHIP</span>
                  </button>
                )}
                {deal.status === 'ACTIVE' && (
                  <div className="flex gap-2">
                    <button onClick={() => deliver(deal.id)} className="flex-1 py-2 rounded-xl bg-emerald-400 text-black font-black text-xs cursor-pointer">Do deliverable</button>
                    <button onClick={() => buyout(deal.id)} className="flex-1 py-2 rounded-xl bg-white/10 text-gray-200 font-bold text-xs cursor-pointer">Buy out (${buyoutCost(deal).toLocaleString()})</button>
                  </div>
                )}
                {deal.status !== 'ACTIVE' && deal.status !== 'OFFER_PENDING' && (
                  <span className="px-3 py-1.5 rounded-full bg-white/10 text-gray-300 text-xs font-bold text-center block">{deal.status}{deal.endReason ? ` — ${deal.endReason}` : ''}</span>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
