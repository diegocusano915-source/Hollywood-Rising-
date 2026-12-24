/**
 * HOLLYWOOD RISING - Properties View (Phase 4 Network)
 * 50 Real Estate Properties across 4 Tiers, Mortgages, Rental Yields, Primary Residences & Selling.
 */

import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { NetworkFullState, PropertyItem, PropertyTier } from '../../types/network';
import { NetworkService } from '../../services/networkService';
import { EmpireService } from '../../services/empireService';
import { propertySaleQuote, renovationOutcome, mortgagePayment } from '../../services/empireRealisticService';
import {
  AGENT_CANDIDATES, STAFF_ROLES, agentFee, askingRent, ensureProperty, hireAgent,
  hireStaff, leaseDeposit, leaseWeeklyRent, staffWageFor, staffWeeklyWages, tierLabel, tierRank,
} from '../../services/realEstateEngine';
import { PropertyStaffRole } from '../../types/network';
import {
  Home,
  ArrowLeft,
  DollarSign,
  Building2,
  Key,
  ShieldCheck,
  CheckCircle2,
  PieChart,
  Search,
  Bed,
  Bath,
  Maximize2,
  TrendingUp,
} from 'lucide-react';
import { THEMES } from '../../theme/colors';

interface PropertiesViewProps {
  onBack: () => void;
  networkState: NetworkFullState;
  onUpdateState: (next: NetworkFullState) => void;
}

export const PropertiesView: React.FC<PropertiesViewProps> = ({
  onBack,
  networkState,
  onUpdateState,
}) => {
  const { player, settings, persistNow } = useGame();
  const theme = THEMES[settings.theme] || THEMES['Hollywood Gold'];

  const [activeTierFilter, setActiveTierFilter] = useState<PropertyTier | 'ALL' | 'OWNED'>('ALL');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const properties = (networkState.properties || []).map(ensureProperty);
  const agent = networkState.propertyAgent || null;

  const handleBuyCash = (property: PropertyItem) => {
    if (player.money < property.price) {
      setFeedback(`Insufficient Funds! Required: $${property.price.toLocaleString()}`);
      setTimeout(() => setFeedback(null), 3000);
      return;
    }

    const updatedProperties = properties.map((p) => {
      if (p.id === property.id) {
        return {
          ...p,
          isOwned: true,
          isMortgaged: false,
          mortgageRemaining: 0,
          purchasePrice: property.price,
          occupancyRate: 0,
          renovationsDone: 0,
          marketStatus: 'AVAILABLE' as const, npcBidder: undefined, npcBid: undefined,
        };
      }
      return p;
    });

    const nextState: NetworkFullState = {
      ...networkState,
      properties: updatedProperties,
    };

    NetworkService.saveState(nextState);
    onUpdateState(nextState);
    player.money -= property.price;
    persistNow();

    setFeedback(`CONGRATULATIONS! You bought ${property.name} cash for $${property.price.toLocaleString()}!`);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleBuyMortgage = (property: PropertyItem) => {
    if (player.money < property.downPayment) {
      setFeedback(`Insufficient Down Payment! Required: $${property.downPayment.toLocaleString()}`);
      setTimeout(() => setFeedback(null), 3000);
      return;
    }

    const updatedProperties = properties.map((p) => {
      if (p.id === property.id) {
        return {
          ...p,
          isOwned: true,
          isMortgaged: true,
          mortgageRemaining: Math.round(property.price * 0.8),
          mortgageRatePct: 6.25,
          purchasePrice: property.price,
          occupancyRate: 0,
          renovationsDone: 0,
          marketStatus: 'AVAILABLE' as const, npcBidder: undefined, npcBid: undefined,
        };
      }
      return p;
    });

    const nextState: NetworkFullState = {
      ...networkState,
      properties: updatedProperties,
    };

    NetworkService.saveState(nextState);
    onUpdateState(nextState);
    player.money -= property.downPayment;
    persistNow();

    setFeedback(`MORTGAGE APPROVED! Down payment $${property.downPayment.toLocaleString()} paid for ${property.name}.`);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleToggleRent = (property: PropertyItem) => {
    const updatedProperties = properties.map((p) => {
      if (p.id === property.id) {
        const nextRent = !p.isRentedOut;
        return {
          ...p,
          isRentedOut: nextRent,
          isPrimaryResidence: nextRent ? false : p.isPrimaryResidence,
        };
      }
      return p;
    });

    const nextState: NetworkFullState = {
      ...networkState,
      properties: updatedProperties,
    };

    NetworkService.saveState(nextState);
    onUpdateState(nextState);

    setFeedback(property.isRentedOut ? 'Property removed from rental market.' : 'Property listed & rented out for passive income!');
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleSetPrimary = (property: PropertyItem) => {
    const updatedProperties = properties.map((p) => {
      if (p.id === property.id) {
        return {
          ...p,
          isPrimaryResidence: true,
          isRentedOut: false, isListedForRent: false, tenant: null, occupancyRate: 0,
        };
      }
      return {
        ...p,
        isPrimaryResidence: false,
      };
    });

    const nextState: NetworkFullState = {
      ...networkState,
      properties: updatedProperties,
    };

    NetworkService.saveState(nextState);
    onUpdateState(nextState);

    setFeedback(`${property.name} set as your Primary Residence!`);
    setTimeout(() => setFeedback(null), 3000);
  };

  const [selectedDetailsProp, setSelectedDetailsProp] = useState<PropertyItem | null>(null);

  const handleSellProperty = (property: PropertyItem) => {
    const phase = EmpireService.getState(player).realEstateMarket?.phase || 'Stable';
    const quote = propertySaleQuote(property.price, property.isMortgaged ? (property.mortgageRemaining || 0) : 0, phase);
    const sellPrice = quote.net;
    if (player.money + sellPrice < 0) {
      setFeedback(`Underwater: selling ${property.name} nets $${sellPrice.toLocaleString()} after mortgage payoff — you cannot cover the shortfall.`);
      setTimeout(() => setFeedback(null), 4000);
      return;
    }

    const updatedProperties = properties.map((p) => {
      if (p.id === property.id) {
        return {
          ...p,
          isOwned: false,
          isMortgaged: false,
          mortgageRemaining: 0,
          isPrimaryResidence: false,
          isRentedOut: false,
          tenant: null, isListedForRent: false, staff: {}, occupancyRate: 0,
        };
      }
      return p;
    });

    const nextState: NetworkFullState = {
      ...networkState,
      properties: updatedProperties,
    };

    NetworkService.saveState(nextState);
    onUpdateState(nextState);
    player.money += sellPrice;
    persistNow();

    setFeedback(`SOLD ${property.name}: $${quote.gross.toLocaleString()} gross − $${quote.closing.toLocaleString()} closing − $${quote.mortgagePayoff.toLocaleString()} mortgage = $${sellPrice.toLocaleString()} net.`);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleRenovate = (property: PropertyItem) => {
    const cost = 25000;
    if (player.money < cost) {
      setFeedback(`Insufficient funds! Renovation requires $${cost.toLocaleString()}.`);
      setTimeout(() => setFeedback(null), 3000);
      return;
    }

    const updatedProperties = properties.map((p) => {
      if (p.id === property.id) {
        return {
          ...p,
          price: p.price + renovationOutcome(p.price, p.renovationsDone || 0, 25000).valueAdd,
          weeklyRentIncome: p.weeklyRentIncome + renovationOutcome(p.price, p.renovationsDone || 0, 25000).rentAdd,
          renovationsDone: (p.renovationsDone || 0) + 1,
        };
      }
      return p;
    });

    const nextState: NetworkFullState = {
      ...networkState,
      properties: updatedProperties,
    };

    NetworkService.saveState(nextState);
    onUpdateState(nextState);
    player.money -= cost;
    persistNow();

    setFeedback(`RENOVATED ${property.name}! Value and rent up — returns diminish with each renovation.`);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleUpgrade = (property: PropertyItem) => {
    const cost = 50000;
    if (player.money < cost) {
      setFeedback(`Insufficient funds! Luxury Upgrade requires $${cost.toLocaleString()}.`);
      setTimeout(() => setFeedback(null), 3000);
      return;
    }

    const updatedProperties = properties.map((p) => {
      if (p.id === property.id) {
        return {
          ...p,
          price: p.price + renovationOutcome(p.price, p.renovationsDone || 0, 50000).valueAdd,
          weeklyRentIncome: p.weeklyRentIncome + renovationOutcome(p.price, p.renovationsDone || 0, 50000).rentAdd * 2,
          renovationsDone: (p.renovationsDone || 0) + 1,
        };
      }
      return p;
    });

    const nextState: NetworkFullState = {
      ...networkState,
      properties: updatedProperties,
    };

    NetworkService.saveState(nextState);
    onUpdateState(nextState);
    player.money -= cost;
    persistNow();

    setFeedback(`UPGRADED ${property.name}! Value and rent up — returns diminish with each upgrade.`);
    setTimeout(() => setFeedback(null), 3500);
  };

  const handleMortgageAction = (property: PropertyItem) => {
    if (!property.isMortgaged) {
      // Mortgage it
      const cashOut = Math.round(property.price * 0.7);
      const updatedProperties = properties.map((p) => {
        if (p.id === property.id) {
          return {
            ...p,
            isMortgaged: true,
            mortgageRemaining: cashOut,
            mortgageRatePct: 6.5,
            weeklyMortgage: mortgagePayment(cashOut, 6.5, 52 * 15),
          };
        }
        return p;
      });

      const nextState: NetworkFullState = {
        ...networkState,
        properties: updatedProperties,
      };

      NetworkService.saveState(nextState);
      onUpdateState(nextState);
      player.money += cashOut;
      persistNow();

      setFeedback(`MORTGAGED ${property.name}! Received $${cashOut.toLocaleString()} cash — weekly payments with interest start now.`);
      setTimeout(() => setFeedback(null), 3500);
    } else {
      // Payoff mortgage
      if (player.money < property.mortgageRemaining) {
        setFeedback(`Insufficient funds to pay off mortgage ($${property.mortgageRemaining.toLocaleString()})!`);
        setTimeout(() => setFeedback(null), 3000);
        return;
      }

      const updatedProperties = properties.map((p) => {
        if (p.id === property.id) {
          return {
            ...p,
            isMortgaged: false,
            mortgageRemaining: 0,
          };
        }
        return p;
      });

      const nextState: NetworkFullState = {
        ...networkState,
        properties: updatedProperties,
      };

      NetworkService.saveState(nextState);
      onUpdateState(nextState);
      player.money -= property.mortgageRemaining || 0;
      persistNow();

      setFeedback(`MORTGAGE PAID OFF for ${property.name} — $${(property.mortgageRemaining || 0).toLocaleString()} paid.`);
      setTimeout(() => setFeedback(null), 3500);
    }
  };


  const commit = (nextProps: PropertyItem[], msg: string, extra: Partial<NetworkFullState> = {}) => {
    const nextState: NetworkFullState = { ...networkState, properties: nextProps, ...extra };
    NetworkService.saveState(nextState);
    onUpdateState(nextState);
    persistNow();
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 4000);
  };
  const patchProp = (id: string, patch: Partial<PropertyItem>, msg: string) =>
    commit(properties.map((x) => (x.id === id ? { ...x, ...patch } : x)), msg);

  const handleLease = (property: PropertyItem) => {
    const deposit = leaseDeposit(property);
    const firstWeek = leaseWeeklyRent(property);
    if (player.money < deposit + firstWeek) {
      setFeedback(`Lease needs $${(deposit + firstWeek).toLocaleString()} upfront (4-week deposit + first week).`);
      setTimeout(() => setFeedback(null), 3500); return;
    }
    player.money -= deposit + firstWeek;
    patchProp(property.id, {
      lease: { weeklyRent: firstWeek, weeksRemaining: 26, depositPaid: deposit, startedWeek: player.dateWeek || 1 },
      isPrimaryResidence: true, marketStatus: 'AVAILABLE', npcBidder: undefined, npcBid: undefined,
    }, `LEASE SIGNED: ${property.name} for 26 weeks at $${firstWeek.toLocaleString()}/wk. Deposit $${deposit.toLocaleString()} held.`);
  };

  const handleEndLease = (property: PropertyItem) => {
    if (!property.lease) return;
    const refund = Math.floor(property.lease.depositPaid * Math.max(0.4, Math.min(1, (property.condition ?? 80) / 100)) * 0.7);
    player.money += refund;
    patchProp(property.id, { lease: null, isPrimaryResidence: false, staff: {} },
      `Lease ended early at ${property.name}. $${refund.toLocaleString()} deposit returned (early-exit deduction applied). Staff released.`);
  };

  const handleListRent = (property: PropertyItem, pct: number | null) => {
    if (pct === null) {
      patchProp(property.id, { isListedForRent: false, tenant: null, isRentedOut: false, occupancyRate: 0 },
        `${property.name} taken off the rental market${property.tenant ? ' — tenant given notice' : ''}.`);
    } else {
      patchProp(property.id, { isListedForRent: true, askingRentPct: pct, isPrimaryResidence: false },
        `${property.name} listed at $${Math.round(property.weeklyRentIncome * pct / 100 * (0.85 + (property.condition ?? 80) / 400)).toLocaleString()}/wk. ${agent ? agent.name + ' is hunting tenants.' : 'No agent — tenants find you slower.'}`);
    }
  };

  const handleStaff = (property: PropertyItem, role: PropertyStaffRole) => {
    const staff = { ...(property.staff || {}) };
    if (staff[role]) {
      const name = staff[role]!.name;
      delete staff[role];
      patchProp(property.id, { staff }, `${name} released from ${property.name}. Their duties stop this week.`);
    } else {
      const member = hireStaff(property, role, player.dateWeek || 1);
      staff[role] = member;
      const def = STAFF_ROLES.find((d) => d.role === role)!;
      patchProp(property.id, { staff }, `${def.icon} ${member.name} hired as ${def.label} at ${property.name} — quality ${member.quality}, $${member.weeklyWage.toLocaleString()}/wk.`);
    }
  };

  const handleHireAgent = (candidate: typeof AGENT_CANDIDATES[number], plan: 'MONTHLY' | 'YEARLY') => {
    const owned = properties.filter((x) => x.isOwned);
    const fee = agentFee(candidate.quality, plan, owned.reduce((sum, x) => sum + x.price, 0), owned.length);
    if (player.money < fee) {
      setFeedback(`Agent fee is $${fee.toLocaleString()} — insufficient funds.`);
      setTimeout(() => setFeedback(null), 3500); return;
    }
    player.money -= fee;
    const contract = hireAgent(candidate, plan, owned.reduce((sum, x) => sum + x.price, 0), owned.length, player.dateWeek || 1);
    commit(properties, `🤝 ${candidate.name} hired ${plan === 'MONTHLY' ? 'monthly (4 weeks)' : 'yearly (52 weeks, 20% saved)'} for $${fee.toLocaleString()} + ${contract.commissionPct}% of rent collected. They find tenants and manage your houses.`, { propertyAgent: contract });
  };

  const filteredProperties = properties.filter((p) => {
    if (activeTierFilter === 'OWNED') return p.isOwned;
    if (activeTierFilter === 'ALL') return true;
    return p.tier === activeTierFilter;
  });

  const ownedCount = properties.filter((p) => p.isOwned).length;
  const totalRealEstateVal = properties
    .filter((p) => p.isOwned)
    .reduce((sum, p) => sum + p.price, 0);

  return (
    <div
      className="min-h-screen w-full flex flex-col p-3 sm:p-5 select-none overflow-y-auto pb-28 space-y-4"
      style={{ backgroundColor: theme.background }}
    >
      {/* Top Navigation */}
      <div className="flex items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="px-4 py-2.5 rounded-2xl bg-black/60 hover:bg-black/80 border border-white/10 text-white text-xs font-black flex items-center gap-2 transition-all cursor-pointer shadow-lg"
        >
          <ArrowLeft className="w-4 h-4 text-emerald-400" />
          <span>Back to Network</span>
        </button>

        <div className="flex items-center gap-2">
          <span className="text-xs font-black text-emerald-300 bg-emerald-500/10 px-3 py-1.5 rounded-xl border border-emerald-500/30 flex items-center gap-1.5">
            <Home className="w-4 h-4 text-emerald-400" />
            Real Estate — Buy · Lease · Rent Out
          </span>
        </div>
      </div>

      {/* Header Banner */}
      <div
        className="rounded-3xl p-5 border shadow-2xl space-y-2 relative overflow-hidden"
        style={{ backgroundColor: theme.headers, borderColor: theme.borderDark }}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-emerald-500/20 border border-emerald-400/40">
              <Home className="w-7 h-7 text-emerald-400" />
            </div>
            <div>
              <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest block">
                HOLLYWOOD REAL ESTATE
              </span>
              <h1 className="text-xl sm:text-2xl font-black text-white">REAL ESTATE</h1>
              <p className="text-[11px] text-gray-300 font-semibold">Small → Medium → High → Highest. Buy, lease to live, or rent out to tenants. NPC buyers compete for listings — hire household staff and a property agent to protect condition and income.</p>
            </div>
          </div>

          <div className="text-right bg-black/50 px-4 py-2 rounded-2xl border border-white/10">
            <span className="text-[9px] text-gray-400 font-extrabold uppercase block">Portfolio Value</span>
            <span className="text-lg font-black text-emerald-400">
              ${totalRealEstateVal.toLocaleString()} ({ownedCount} Owned)
            </span>
          </div>
        </div>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/20 border border-emerald-500/50 text-emerald-300 text-xs font-black shadow-lg text-center">
          {feedback}
        </div>
      )}


      {/* PROPERTY AGENT */}
      <div className="p-4 rounded-3xl border border-sky-500/30 bg-sky-500/10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-black text-white">🤝 Property Agent</h2>
          {agent ? (
            <span className="text-[11px] font-black text-sky-300">{agent.name} · quality {agent.quality} · {agent.plan} · {agent.weeksRemaining}w left · {agent.commissionPct}% of rent</span>
          ) : (
            <span className="text-[11px] font-bold text-gray-300">No agent — tenants find you slower, damage costs more.</span>
          )}
        </div>
        <p className="text-[11px] text-gray-300">Your agent finds tenants faster, vets them, chases rent and manages repairs across every house you own. Monthly = 4 weeks. Yearly = 52 weeks, 20% cheaper.</p>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          {AGENT_CANDIDATES.map((c) => {
            const owned = properties.filter((x) => x.isOwned);
            const val = owned.reduce((sum, x) => sum + x.price, 0);
            return (
              <div key={c.name} className="p-3 rounded-2xl bg-black/50 border border-white/10 space-y-2">
                <div className="text-xs font-black text-white">{c.name} <span className="text-sky-300">★{c.quality}</span></div>
                <p className="text-[10px] text-gray-400">{c.blurb}</p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button onClick={() => handleHireAgent(c, 'MONTHLY')} className="py-2 rounded-xl bg-sky-500/20 text-sky-200 border border-sky-500/40 text-[10px] font-black cursor-pointer">MONTHLY ${agentFee(c.quality, 'MONTHLY', val, owned.length).toLocaleString()}</button>
                  <button onClick={() => handleHireAgent(c, 'YEARLY')} className="py-2 rounded-xl bg-sky-400 text-black text-[10px] font-black cursor-pointer">YEARLY ${agentFee(c.quality, 'YEARLY', val, owned.length).toLocaleString()}</button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* TIER TABS */}
      <div className="p-2 rounded-2xl bg-black/60 border border-white/10 flex items-center gap-1.5 overflow-x-auto">
        {[
          { id: 'ALL', label: `All (${properties.length})` },
          { id: 'OWNED', label: `My Owned (${ownedCount})` },
          { id: 'Small', label: 'Small' },
          { id: 'Medium', label: 'Medium' },
          { id: 'High', label: 'High' },
          { id: 'Highest', label: 'Highest' },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTierFilter(tab.id as any)}
            className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer shrink-0 ${
              activeTierFilter === tab.id
                ? 'bg-emerald-400 text-black shadow-lg scale-102'
                : 'bg-black/40 text-gray-300 hover:text-white border border-white/5'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* PROPERTY CARDS GRID */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredProperties.map((prop) => (
          <div
            key={prop.id}
            className="p-5 rounded-3xl border border-white/10 bg-black/50 hover:bg-black/70 transition-all space-y-4 shadow-xl overflow-hidden group flex flex-col justify-between"
          >
            <div className="space-y-3">
              <div className="relative h-44 rounded-2xl overflow-hidden border border-white/10">
                <img
                  src={prop.imageUrl}
                  alt={prop.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute top-3 left-3 px-2.5 py-1 rounded-xl bg-black/80 backdrop-blur-md border border-white/10 text-[10px] font-black text-amber-300">
                  {tierLabel(prop.tier)} Tier
                </div>

                {prop.lease && (
                  <div className="absolute top-3 right-3 px-3 py-1 rounded-xl bg-sky-400 text-black font-black text-xs shadow-lg">LEASED · {prop.lease.weeksRemaining}w</div>
                )}
                {!prop.isOwned && !prop.lease && prop.marketStatus === 'NPC_BIDDING' && (
                  <div className="absolute top-3 right-3 px-3 py-1 rounded-xl bg-rose-500 text-white font-black text-[10px] shadow-lg">⚠️ NPC BID ${((prop.npcBid || 0) / 1000000).toFixed(1)}M · {prop.npcBidWeeksLeft}w</div>
                )}
                {!prop.isOwned && !prop.lease && prop.marketStatus === 'NPC_OWNED' && (
                  <div className="absolute top-3 right-3 px-3 py-1 rounded-xl bg-black/85 text-rose-300 border border-rose-500/50 font-black text-[10px] shadow-lg">NPC OWNED</div>
                )}
                {prop.isOwned && (
                  <div className="absolute top-3 right-3 px-3 py-1 rounded-xl bg-emerald-500 text-black font-black text-xs shadow-lg flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>OWNED</span>
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-base font-black text-white">{prop.name}</h3>
                <span className="text-xs text-gray-400 font-medium">{prop.location}</span>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center text-xs font-extrabold bg-black/60 p-2.5 rounded-2xl border border-white/5 text-gray-300">
                <div className="flex items-center justify-center gap-1">
                  <Bed className="w-3.5 h-3.5 text-amber-400" />
                  <span>{prop.bedrooms} Beds</span>
                </div>
                <div className="flex items-center justify-center gap-1">
                  <Bath className="w-3.5 h-3.5 text-sky-400" />
                  <span>{prop.bathrooms} Baths</span>
                </div>
                <div className="flex items-center justify-center gap-1">
                  <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{prop.sqft.toLocaleString()} sqft</span>
                </div>
              </div>

              <p className="text-xs text-gray-300 leading-relaxed">{prop.description}</p>

              
              {(prop.isOwned || prop.lease) && (
                <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[10px] font-bold text-gray-300">
                  {([['Condition', prop.condition], ['Cleanliness', prop.cleanliness], ['Grounds', prop.grounds], ['Prestige', prop.prestige]] as const).map(([label, v]) => (
                    <div key={label}>
                      <div className="flex justify-between"><span>{label}</span><span className={(v ?? 0) < 45 ? 'text-rose-400' : 'text-emerald-300'}>{Math.round(v ?? 0)}</span></div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden"><div className={`h-full ${(v ?? 0) < 45 ? 'bg-rose-500' : 'bg-emerald-400'}`} style={{ width: `${Math.round(v ?? 0)}%` }} /></div>
                    </div>
                  ))}
                </div>
              )}
              {prop.isOwned && prop.tenant && (
                <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-[11px] font-bold text-sky-200">
                  🔑 Tenant {prop.tenant.name} (quality {prop.tenant.quality}) · ${prop.tenant.weeklyRent.toLocaleString()}/wk · {prop.tenant.weeksRemaining}w left{prop.tenant.missedPayments ? ` · ${prop.tenant.missedPayments} missed` : ''}
                </div>
              )}
              {prop.isOwned && prop.isListedForRent && !prop.tenant && (
                <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] font-bold text-amber-200">
                  📭 Vacant & listed at ${askingRent(prop).toLocaleString()}/wk ({prop.vacancyWeeks || 0}w vacant){agent ? ` — ${agent.name} is searching` : ' — no agent, slower'}
                </div>
              )}
              {prop.lease && (
                <div className="p-2.5 rounded-xl bg-sky-500/10 border border-sky-500/30 text-[11px] font-bold text-sky-200">
                  🔑 You lease this home · ${prop.lease.weeklyRent.toLocaleString()}/wk · {prop.lease.weeksRemaining}w left · deposit ${prop.lease.depositPaid.toLocaleString()} held
                </div>
              )}
              {!prop.isOwned && !prop.lease && prop.marketStatus === 'NPC_BIDDING' && (
                <div className="p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/40 text-[11px] font-bold text-rose-200">
                  ⚠️ {prop.npcBidder} bid ${ (prop.npcBid || 0).toLocaleString() } — buy or lease within {prop.npcBidWeeksLeft} week(s) or it leaves the market.
                </div>
              )}

              <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs space-y-1">
                <div className="flex justify-between font-extrabold">
                  <span className="text-gray-400">Market Price:</span>
                  <span className="text-emerald-400 font-black">${prop.price.toLocaleString()}</span>
                </div>
                <div className="flex justify-between font-bold text-[11px]">
                  <span className="text-gray-400">Mortgage Down (20%):</span>
                  <span className="text-amber-300">${prop.downPayment.toLocaleString()}</span>
                </div>
                <div className="flex justify-between font-bold text-[11px]">
                  <span className="text-gray-400">Rent Out / Lease:</span>
                  <span className="text-sky-300">+${prop.weeklyRentIncome.toLocaleString()}/wk · lease ${leaseWeeklyRent(prop).toLocaleString()}/wk</span>
                </div>
                {(prop.isOwned || prop.lease) && (
                  <div className="flex justify-between font-bold text-[11px]">
                    <span className="text-gray-400">Staff Wages:</span>
                    <span className="text-amber-300">-${staffWeeklyWages(prop).toLocaleString()}/wk ({Object.keys(prop.staff || {}).length} staff)</span>
                  </div>
                )}
              </div>
            </div>

            {/* ACTION BUTTONS */}
            <div className="space-y-2 pt-2">
              {!prop.isOwned && !prop.lease ? (
                prop.marketStatus === 'NPC_OWNED' ? (
                  <div className="py-3 rounded-2xl bg-black/70 border border-rose-500/40 text-rose-300 text-xs font-black text-center">
                    NPC OWNED — relists when they sell
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2">
                    <button onClick={() => handleBuyCash(prop)} className="py-3 rounded-2xl font-black text-xs bg-emerald-400 text-black hover:scale-102 transition-all cursor-pointer shadow-lg">BUY CASH</button>
                    <button onClick={() => handleBuyMortgage(prop)} className="py-3 rounded-2xl font-black text-[11px] bg-black/60 text-emerald-300 border border-emerald-500/40 hover:bg-emerald-500/20 transition-all cursor-pointer">MORTGAGE 20%</button>
                    <button onClick={() => handleLease(prop)} className="py-3 rounded-2xl font-black text-[11px] bg-sky-400 text-black hover:scale-102 transition-all cursor-pointer shadow-lg">LEASE 26W</button>
                  </div>
                )
              ) : (
                <div className="space-y-2 text-[11px] font-black">
                  {prop.isOwned && (
                    <>
                      <div className="grid grid-cols-2 gap-2">
                        <button onClick={() => handleSetPrimary(prop)} className={`py-2 rounded-xl transition-all cursor-pointer border ${prop.isPrimaryResidence ? 'bg-amber-400 text-black border-amber-400' : 'bg-black/60 text-gray-300 border-white/10 hover:border-amber-400'}`}>
                          {prop.isPrimaryResidence ? 'RESIDING HERE' : 'MOVE IN'}
                        </button>
                        <button onClick={() => setExpandedId(expandedId === prop.id ? null : prop.id)} className="py-2 rounded-xl bg-purple-500/20 text-purple-200 border border-purple-500/40 cursor-pointer">
                          👥 STAFF ({Object.keys(prop.staff || {}).length}) {expandedId === prop.id ? '▲' : '▼'}
                        </button>
                      </div>
                      {/* Rent listing */}
                      {prop.isListedForRent ? (
                        <button onClick={() => handleListRent(prop, null)} className="w-full py-2 rounded-xl bg-sky-500/20 text-sky-200 border border-sky-500/40 cursor-pointer">
                          {prop.tenant ? `RENTED TO ${prop.tenant.name.toUpperCase()} — END LISTING` : 'LISTED — WAITING FOR TENANT · UNLIST'}
                        </button>
                      ) : (
                        <div className="grid grid-cols-3 gap-1.5">
                          <button onClick={() => handleListRent(prop, 90)} className="py-2 rounded-xl bg-black/60 text-sky-300 border border-sky-500/30 cursor-pointer text-[10px]">RENT -10% FAST</button>
                          <button onClick={() => handleListRent(prop, 100)} className="py-2 rounded-xl bg-sky-500/20 text-sky-200 border border-sky-500/40 cursor-pointer text-[10px]">RENT OUT</button>
                          <button onClick={() => handleListRent(prop, 110)} className="py-2 rounded-xl bg-black/60 text-sky-300 border border-sky-500/30 cursor-pointer text-[10px]">RENT +10% SLOW</button>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <button onClick={() => handleRenovate(prop)} className="py-2 rounded-xl bg-purple-500/20 text-purple-300 border border-purple-500/40 cursor-pointer">RENOVATE ($25K)</button>
                        <button onClick={() => handleUpgrade(prop)} className="py-2 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-500/40 cursor-pointer">UPGRADE ($50K)</button>
                      </div>
                      <div className="grid grid-cols-3 gap-1.5">
                        <button onClick={() => handleMortgageAction(prop)} className="py-2 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/40 cursor-pointer text-[10px]">{prop.isMortgaged ? 'PAY MORTGAGE' : 'MORTGAGE'}</button>
                        <button onClick={() => handleSellProperty(prop)} className="py-2 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/40 cursor-pointer text-[10px]">SELL</button>
                        <button onClick={() => setSelectedDetailsProp(prop)} className="py-2 rounded-xl bg-black/80 text-white border border-white/20 cursor-pointer text-[10px]">DETAILS</button>
                      </div>
                    </>
                  )}
                  {prop.lease && !prop.isOwned && (
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={() => setExpandedId(expandedId === prop.id ? null : prop.id)} className="py-2 rounded-xl bg-purple-500/20 text-purple-200 border border-purple-500/40 cursor-pointer">👥 STAFF ({Object.keys(prop.staff || {}).length}) {expandedId === prop.id ? '▲' : '▼'}</button>
                      <button onClick={() => handleEndLease(prop)} className="py-2 rounded-xl bg-rose-500/20 text-rose-300 border border-rose-500/40 cursor-pointer">END LEASE</button>
                    </div>
                  )}
                  {/* STAFF PANEL */}
                  {expandedId === prop.id && (
                    <div className="p-3 rounded-2xl bg-black/70 border border-purple-500/30 space-y-2">
                      <div className="text-[10px] text-gray-300 font-bold">Household staff — each has a duty. No staff = condition, cleanliness and grounds slide every week. Wages paid End Week: <span className="text-amber-300">-${staffWeeklyWages(prop).toLocaleString()}/wk</span></div>
                      {STAFF_ROLES.map((def) => {
                        const member = prop.staff?.[def.role];
                        const locked = (def.minTier || 0) > tierRank(prop.tier);
                        return (
                          <div key={def.role} className="flex items-center gap-2 p-2 rounded-xl bg-white/5 border border-white/5">
                            <div className="flex-1 min-w-0">
                              <div className="text-[11px] font-black text-white">{def.icon} {def.label}{member ? <span className="text-purple-300"> · {member.name} ★{member.quality}</span> : ''}</div>
                              <div className="text-[9px] text-gray-400 font-semibold leading-snug">{locked ? `Needs a ${def.minTier === 2 ? 'High' : 'Medium'}+ home.` : def.duty}</div>
                            </div>
                            <button
                              disabled={locked}
                              onClick={() => handleStaff(prop, def.role)}
                              className={`px-2.5 py-2 rounded-lg text-[10px] font-black shrink-0 ${locked ? 'bg-white/5 text-gray-600 cursor-not-allowed' : member ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40 cursor-pointer' : 'bg-emerald-400 text-black cursor-pointer'}`}
                            >
                              {member ? `FIRE $${member.weeklyWage.toLocaleString()}/wk` : `HIRE ~$${staffWageFor(def, prop.tier, 70).toLocaleString()}/wk`}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* PROPERTY DETAILS MODAL */}
      {selectedDetailsProp && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-black/90 border border-white/20 rounded-3xl p-6 max-w-lg w-full space-y-4 shadow-2xl relative">
            <div className="flex justify-between items-center border-b border-white/10 pb-3">
              <h3 className="text-base font-black text-white">{selectedDetailsProp.name} Details</h3>
              <button
                onClick={() => setSelectedDetailsProp(null)}
                className="text-gray-400 hover:text-white font-black text-sm cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between p-2 rounded-xl bg-white/5">
                <span className="text-gray-400">Location:</span>
                <span className="text-white font-bold">{selectedDetailsProp.location}</span>
              </div>
              <div className="flex justify-between p-2 rounded-xl bg-white/5">
                <span className="text-gray-400">Specifications:</span>
                <span className="text-white font-bold">{selectedDetailsProp.bedrooms} Beds • {selectedDetailsProp.bathrooms} Baths • {selectedDetailsProp.sqft.toLocaleString()} sqft</span>
              </div>
              <div className="flex justify-between p-2 rounded-xl bg-white/5">
                <span className="text-gray-400">Current Market Valuation:</span>
                <span className="text-emerald-400 font-black">${selectedDetailsProp.price.toLocaleString()}</span>
              </div>
              <div className="flex justify-between p-2 rounded-xl bg-white/5">
                <span className="text-gray-400">Mortgage Balance:</span>
                <span className="text-rose-400 font-bold">${selectedDetailsProp.mortgageRemaining.toLocaleString()}</span>
              </div>
              <div className="flex justify-between p-2 rounded-xl bg-white/5">
                <span className="text-gray-400">Weekly Rent Revenue:</span>
                <span className="text-sky-300 font-bold">+${selectedDetailsProp.weeklyRentIncome.toLocaleString()}/wk</span>
              </div>
              <p className="text-gray-300 pt-2 leading-relaxed">{selectedDetailsProp.description}</p>
            </div>

            <button
              onClick={() => setSelectedDetailsProp(null)}
              className="w-full py-3 rounded-2xl bg-amber-400 text-black font-black text-xs hover:scale-102 transition-all cursor-pointer"
            >
              CLOSE DETAILS
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
