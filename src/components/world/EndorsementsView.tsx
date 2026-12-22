/**
 * HOLLYWOOD RISING - Endorsements View (World Ecosystem)
 * Brand Deals & Commercial Sponsorships discovered by Talent Agent.
 */

import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { ENDORSEMENT_CATALOG, makeOffer, signDeal, conflictCheck, absWeekOf, TIER_GATES } from '../../services/endorsementEngine';
import { RepresentationService } from '../../services/representationService';
import {
  Award,
  DollarSign,
  ArrowLeft,
  Sparkles,
  CheckCircle2,
  Building2,
  Briefcase,
  Lock,
} from 'lucide-react';
import { THEMES } from '../../theme/colors';
import { ExclusivityService } from '../../services/exclusivityService';
import { LockCategory } from '../../types/exclusivity';

interface EndorsementsViewProps {
  onBack: () => void;
}

export const EndorsementsView: React.FC<EndorsementsViewProps> = ({ onBack }) => {
  const { player, settings, updatePlayer } = useGame();
  const theme = THEMES[settings.theme] || THEMES['Hollywood Gold'];

  const [feedback, setFeedback] = useState<string | null>(null);
  const [, setTick] = useState(0);
  const hasAgent = !!player.representation?.agent?.signed;
  const repState = RepresentationService.getState();
  const ctx = { fameXp: player.fameXp || 0, fans: player.fans || 0,
    reputation: repState.reputation.publicReputation, absWeek: absWeekOf(player.dateWeek, player.dateYear) };
  // Catalog offers priced from real fans/fame/rep; signed state is the real
  // active deal, so a brand can never be signed twice.
  const offers = ENDORSEMENT_CATALOG.map((c) => {
    const active = repState.brandOffers.find((d) => d.brandName === c.brandName && d.status === 'ACTIVE');
    const priced = makeOffer({ ...c }, ctx);
    return { ...c, id: c.brandName, active, weekly: active?.weeklyPayment ?? priced.weeklyPayment,
      signingBonus: priced.signingBonus || 0, gate: TIER_GATES[c.tier] };
  });

  const handleSignDeal = (brandName: string) => {
    const cat = ENDORSEMENT_CATALOG.find((c) => c.brandName === brandName);
    if (!cat) return;
    const state = RepresentationService.getState();
    const offer = makeOffer({ ...cat }, ctx);
    state.brandOffers.unshift(offer);
    const res = signDeal(state.brandOffers, offer.id, ctx);
    if (!res.success) {
      state.brandOffers = state.brandOffers.filter((d) => d.id !== offer.id);
      RepresentationService.saveState(state);
      setFeedback(res.message); setTimeout(() => setFeedback(null), 5000); setTick(t => t + 1);
      return;
    }
    ExclusivityService.recordClause({
      source: 'ENDORSEMENT', brandName: cat.brandName, category: cat.brandCategory,
      startWeek: player.dateWeek, startYear: player.dateYear, durationWeeks: cat.termWeeks,
      dealFee: offer.weeklyPayment * 52, linkedDealId: offer.id,
      description: `Endorsement: ${cat.brandName} (${cat.brandCategory}) — $${offer.weeklyPayment.toLocaleString()}/wk`,
    });
    offer.dateSigned = `Week ${player.dateWeek}, ${player.dateYear}`;
    RepresentationService.saveState(state);
    if (res.signingBonusDue > 0) updatePlayer({ money: (player.money || 0) + res.signingBonusDue });
    setFeedback(`SIGNED ${cat.brandName}! ${res.message}${res.warning ? ` ⚠️ ${res.warning}` : ''}`);
    setTimeout(() => setFeedback(null), 6000); setTick(t => t + 1);
  };

  return (
    <div
      className="min-h-screen w-full flex flex-col p-4 select-none overflow-y-auto pb-24 space-y-5"
      style={{ backgroundColor: theme.background }}
    >
      {/* Navigation */}
      <div className="flex items-center justify-between">
        <button
          onClick={onBack}
          className="px-4 py-2.5 rounded-2xl bg-black/60 hover:bg-black/80 border border-white/10 text-white text-xs font-black flex items-center gap-2 transition-all cursor-pointer shadow-lg"
        >
          <ArrowLeft className="w-4 h-4 text-amber-400" />
          <span>Back to World Ecosystem</span>
        </button>

        <span className="text-xs font-black text-amber-300 bg-amber-500/10 px-3 py-1.5 rounded-xl border border-amber-500/30 flex items-center gap-1.5">
          <Award className="w-4 h-4 text-amber-400" />
          Agent Endorsement Portal
        </span>
      </div>

      {/* Header Banner */}
      <div
        className="rounded-3xl p-6 border shadow-2xl space-y-2 relative overflow-hidden"
        style={{
          backgroundColor: theme.headers,
          borderColor: theme.borderDark,
        }}
      >
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-amber-500/20 border border-amber-400/40">
            <Award className="w-8 h-8 text-amber-400" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white">BRAND ENDORSEMENTS & COMMERCIALS</h1>
            <p className="text-xs text-amber-300 font-medium">
              Sponsorships, luxury watch ambassadorships & fashion campaigns sourced by your Talent Agent.
            </p>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 text-xs font-black shadow-lg">
          {feedback}
        </div>
      )}

      {/* AGENT LOCK CHECK */}
      {!hasAgent ? (
        <div className="p-10 rounded-3xl border border-amber-500/30 bg-black/50 text-center space-y-4 shadow-2xl backdrop-blur-md max-w-xl mx-auto my-6">
          <div className="p-4 rounded-full bg-amber-500/20 border border-amber-500/40 w-16 h-16 mx-auto flex items-center justify-center">
            <Briefcase className="w-8 h-8 text-amber-400" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-black text-white">No Endorsement Deals Available</h2>
            <p className="text-sm font-bold text-amber-300">
              Hire a Talent Agent to discover brand endorsement opportunities.
            </p>
            <p className="text-xs text-gray-400 max-w-md mx-auto">
              Luxury brands (Rolex, Apple, Nike) only negotiate endorsement packages through licensed SAG talent agents.
            </p>
          </div>
        </div>
      ) : (
        /* Endorsements List */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {offers.map((off) => (
            <div
              key={off.id}
              className={`p-5 rounded-3xl border ${
                off.active
                  ? 'border-emerald-500/50 bg-emerald-950/20 shadow-emerald-500/10'
                  : 'border-white/10 bg-black/40 hover:bg-black/70'
              } space-y-3 shadow-xl flex flex-col justify-between`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-lg bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    {off.tier} · {off.brandCategory}
                  </span>
                  <span className="text-xs font-black text-emerald-400">${off.weekly.toLocaleString()}/wk</span>
                </div>

                <h2 className="text-lg font-black text-white">{off.brandName}</h2>

                <p className="text-xs text-gray-300 font-medium">
                  Deliverables: <strong className="text-amber-300">{off.deliverables}</strong><br/>Requires: {off.gate.fame} fame · {off.gate.fans.toLocaleString()} fans · rep {off.gate.rep} · signing bonus ${off.signingBonus.toLocaleString()}
                </p>

                <div className="p-3 rounded-2xl bg-black/60 border border-white/5 text-[10px] flex justify-between">
                  <span>Contract Term: <strong className="text-white">{off.termWeeks} Weeks</strong></span>
                  <span>Agent Sourced: <strong className="text-emerald-400">Yes</strong></span>
                </div>
              </div>

              {(() => {
                if (off.active) {
                  return (
                    <button
                      disabled
                      className="w-full py-3 rounded-2xl font-black text-xs bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 flex items-center justify-center gap-1.5 cursor-not-allowed"
                    >
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                      ACTIVE — {off.active?.weeksRemaining} WKS LEFT · {off.brandCategory} EXCLUSIVE
                    </button>
                  );
                }
                const c = conflictCheck(repState.brandOffers, off); const lock = c.blocked ? c.reason : null;
                if (lock) {
                  return (
                    <div className="w-full py-3 px-3 rounded-2xl font-black text-[10px] bg-rose-500/10 text-rose-300 border border-rose-500/40 flex items-center justify-center gap-1.5 leading-snug">
                      <Lock className="w-4 h-4 shrink-0" />
                      {lock}
                    </div>
                  );
                }
                return (
                  <button
                    onClick={() => handleSignDeal(off.id)}
                    className="w-full py-3 rounded-2xl font-black text-xs bg-amber-400 text-black hover:scale-102 transition-all cursor-pointer shadow-lg flex items-center justify-center gap-1.5"
                  >
                    <Award className="w-4 h-4" />
                    Sign Endorsement Deal (${off.weekly.toLocaleString()}/wk)
                  </button>
                );
              })()}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
