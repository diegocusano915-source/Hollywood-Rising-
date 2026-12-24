/**
 * HOLLYWOOD RISING — Garage & Fleet (Roadmap 3 #12)
 * Cars, boats/yachts, airplanes and ships — Small/Medium/High/Highest.
 * Maintenance staff on monthly/yearly contracts, condition, prestige,
 * weekly energy back for personal use, or charter income instead.
 */
import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { FleetKind, MaintenancePlan, NetworkFullState, VehicleItem } from '../../types/network';
import { NetworkService } from '../../services/networkService';
import {
  CREW_LABEL, KIND_LABEL, fleetPrestige, fleetTierLabel, hireMaintenance,
  maintenanceContractCost, maintenanceWeeklyFee, resaleValue,
} from '../../services/fleetEngine';
import { ArrowLeft, Car, Ship, Plane, Sailboat, Zap, Wrench, Star } from 'lucide-react';
import { THEMES } from '../../theme/colors';

interface Props {
  onBack: () => void;
  networkState: NetworkFullState;
  onUpdateState: (next: NetworkFullState) => void;
}

const KIND_ICON: Record<FleetKind, React.ReactNode> = {
  CAR: <Car className="w-4 h-4" />, BOAT: <Sailboat className="w-4 h-4" />,
  PLANE: <Plane className="w-4 h-4" />, SHIP: <Ship className="w-4 h-4" />,
};
const money = (n: number) => `$${Math.round(n).toLocaleString()}`;

export const VehiclesView: React.FC<Props> = ({ onBack, networkState, onUpdateState }) => {
  const { player, settings, persistNow } = useGame();
  const theme = THEMES[settings.theme] || THEMES['Hollywood Gold'];
  const [kind, setKind] = useState<FleetKind | 'ALL' | 'OWNED'>('ALL');
  const [tier, setTier] = useState<string>('ALL');
  const [feedback, setFeedback] = useState<string | null>(null);

  const vehicles = networkState.vehicles || [];
  const owned = vehicles.filter((v) => v.isOwned);
  const say = (m: string) => { setFeedback(m); setTimeout(() => setFeedback(null), 4000); };
  const commit = (nextVehicles: VehicleItem[]) => {
    const nextState = { ...networkState, vehicles: nextVehicles };
    NetworkService.saveState(nextState);
    onUpdateState(nextState);
    persistNow();
  };
  const patch = (id: string, fn: (v: VehicleItem) => VehicleItem) =>
    commit(vehicles.map((v) => (v.id === id ? fn(v) : v)));

  const buy = (veh: VehicleItem) => {
    if (player.money < veh.price) { say(`Insufficient funds — need ${money(veh.price)}.`); return; }
    player.money -= veh.price;
    commit(vehicles.map((v) => v.id === veh.id
      ? { ...v, isOwned: true, condition: 92, weeksOwned: 0, isPrimaryDrive: v.kind === 'CAR' }
      : { ...v, isPrimaryDrive: veh.kind === 'CAR' ? false : v.isPrimaryDrive }));
    say(`PURCHASED ${veh.name} for ${money(veh.price)}! Delivered to your fleet.`);
  };

  const sell = (veh: VehicleItem) => {
    const price = resaleValue(veh);
    player.money += price; // the old screen never actually paid the player
    patch(veh.id, (v) => ({ ...v, isOwned: false, isPrimaryDrive: false, isChartered: false, maintenance: null }));
    say(`SOLD ${veh.name} for ${money(price)} (condition ${Math.round(veh.condition ?? 85)}).`);
  };

  const hire = (veh: VehicleItem, plan: MaintenancePlan) => {
    const cost = maintenanceContractCost(veh, plan);
    if (player.money < cost) { say(`Insufficient funds — ${plan.toLowerCase()} contract is ${money(cost)}.`); return; }
    player.money -= cost;
    patch(veh.id, (v) => hireMaintenance(v, plan));
    say(`${CREW_LABEL[veh.kind || 'CAR']} hired for ${veh.name}: ${plan === 'YEARLY' ? '52' : '4'} weeks, ${money(maintenanceWeeklyFee(veh, plan))}/wk.`);
  };

  const filtered = vehicles.filter((v) =>
    (kind === 'ALL' || (kind === 'OWNED' ? v.isOwned : (v.kind || 'CAR') === kind)) &&
    (tier === 'ALL' || fleetTierLabel(v.tier) === tier));

  const tab = (active: boolean) =>
    `px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
      active ? 'bg-amber-400 text-black shadow-lg' : 'bg-black/40 text-gray-300 hover:text-white border border-white/5'}`;

  return (
    <div className="min-h-screen w-full flex flex-col p-3 sm:p-5 select-none overflow-y-auto pb-28 space-y-4"
      style={{ backgroundColor: theme.background }}>
      <div className="flex items-center justify-between gap-2">
        <button onClick={onBack} className="px-4 py-2.5 rounded-2xl bg-black/60 border border-white/10 text-white text-xs font-black flex items-center gap-2 cursor-pointer">
          <ArrowLeft className="w-4 h-4 text-amber-400" /><span>Back to Network</span>
        </button>
        <span className="text-xs font-black text-amber-300 bg-amber-500/10 px-3 py-1.5 rounded-xl border border-amber-500/30">
          {owned.length} owned · ⭐ {fleetPrestige(vehicles).toLocaleString()} prestige
        </span>
      </div>

      <div className="rounded-3xl p-5 border shadow-2xl space-y-2" style={{ backgroundColor: theme.headers, borderColor: theme.borderDark }}>
        <span className="text-[10px] font-black text-amber-400 uppercase tracking-widest block">Garage &amp; Fleet</span>
        <h1 className="text-xl sm:text-2xl font-black text-white">CARS · BOATS · AIRPLANES · SHIPS</h1>
        <p className="text-xs text-gray-300 leading-relaxed">
          Small, Medium, High and Highest in every class. Hire maintenance staff monthly or yearly
          (yearly is 20% cheaper per week) or condition decays and breakdowns bite. Kept for yourself,
          boats, planes and ships give energy back every week; chartered out, they earn instead.
        </p>
      </div>

      {feedback && <div className="p-3.5 rounded-2xl bg-amber-500/20 border border-amber-500/50 text-amber-300 text-xs font-black text-center">{feedback}</div>}

      <div className="p-2 rounded-2xl bg-black/60 border border-white/10 flex items-center gap-1.5 overflow-x-auto">
        <button className={tab(kind === 'ALL')} onClick={() => setKind('ALL')}>All Fleet</button>
        <button className={tab(kind === 'OWNED')} onClick={() => setKind('OWNED')}>My Fleet ({owned.length})</button>
        {(Object.keys(KIND_LABEL) as FleetKind[]).map((k) => (
          <button key={k} className={tab(kind === k)} onClick={() => setKind(k)}>{KIND_ICON[k]}{KIND_LABEL[k]}</button>
        ))}
      </div>
      <div className="p-2 rounded-2xl bg-black/60 border border-white/10 flex items-center gap-1.5 overflow-x-auto">
        {['ALL', 'Small', 'Medium', 'High', 'Highest'].map((t) => (
          <button key={t} className={tab(tier === t)} onClick={() => setTier(t)}>{t === 'ALL' ? 'All tiers' : t}</button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filtered.map((veh) => {
          const k = veh.kind || 'CAR';
          const cond = Math.round(veh.condition ?? 85);
          return (
            <div key={veh.id} className="p-5 rounded-3xl border border-white/10 bg-black/50 space-y-4 shadow-xl flex flex-col justify-between">
              <div className="space-y-3">
                <div className="relative h-44 rounded-2xl overflow-hidden border border-white/10">
                  <img src={veh.imageUrl} alt={veh.name} className="w-full h-full object-cover" />
                  <div className="absolute top-3 left-3 px-2.5 py-1 rounded-xl bg-black/80 border border-white/10 text-[10px] font-black text-amber-300">
                    {veh.brand} • {fleetTierLabel(veh.tier)} • {KIND_LABEL[k]}
                  </div>
                  {veh.isOwned && (
                    <div className="absolute top-3 right-3 px-3 py-1 rounded-xl bg-emerald-500 text-black font-black text-xs">
                      {veh.isChartered ? 'CHARTERED OUT' : 'IN YOUR FLEET'}
                    </div>
                  )}
                </div>
                <div>
                  <h3 className="text-base font-black text-white">{veh.name}</h3>
                  <p className="text-xs text-gray-300 leading-relaxed mt-1">{veh.description}</p>
                </div>
                <div className="grid grid-cols-3 gap-2 text-center text-xs font-extrabold bg-black/60 p-2.5 rounded-2xl border border-white/5 text-gray-300">
                  <div><span className="text-gray-400 text-[10px] block uppercase">Price</span><span className="text-amber-300 font-black">{money(veh.price)}</span></div>
                  <div><span className="text-gray-400 text-[10px] block uppercase">{veh.capacity || veh.topSpeed}</span><span className="text-sky-300 font-black">{veh.topSpeed}</span></div>
                  <div><span className="text-gray-400 text-[10px] block uppercase">Prestige</span><span className="text-pink-400 font-black">+{veh.cloutBonus}</span></div>
                  <div><span className="text-gray-400 text-[10px] block uppercase">Upkeep/wk</span><span className="font-black">{money(veh.weeklyUpkeep)}</span></div>
                  <div><span className="text-gray-400 text-[10px] block uppercase">Energy/wk</span><span className="text-emerald-400 font-black">+{veh.energyBonus || 0} ⚡</span></div>
                  <div><span className="text-gray-400 text-[10px] block uppercase">Charter/wk</span><span className="text-emerald-400 font-black">{veh.charterWeekly ? money(veh.charterWeekly) : '—'}</span></div>
                </div>
                {veh.isOwned && (
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-[11px] font-black text-gray-300">
                      <span>Condition {cond}/100</span>
                      <span>{veh.maintenance ? `${veh.maintenance.crewLabel} · ${veh.maintenance.weeksLeft} wks left` : 'No maintenance staff'}</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                      <div className={`h-full ${cond >= 60 ? 'bg-emerald-400' : cond >= 35 ? 'bg-amber-400' : 'bg-rose-500'}`} style={{ width: `${cond}%` }} />
                    </div>
                  </div>
                )}
              </div>

              <div className="pt-2 space-y-2">
                {!veh.isOwned ? (
                  <button onClick={() => buy(veh)} className="w-full py-3 rounded-2xl font-black text-xs bg-amber-400 text-black cursor-pointer">
                    BUY ({money(veh.price)})
                  </button>
                ) : (
                  <>
                    <div className="grid grid-cols-2 gap-2">
                      <button onClick={() => hire(veh, 'MONTHLY')} className="py-2.5 rounded-2xl font-black text-[11px] bg-black/60 text-gray-200 border border-white/10 hover:border-amber-400 cursor-pointer flex items-center justify-center gap-1">
                        <Wrench className="w-3.5 h-3.5" /> Staff monthly {money(maintenanceContractCost(veh, 'MONTHLY'))}
                      </button>
                      <button onClick={() => hire(veh, 'YEARLY')} className="py-2.5 rounded-2xl font-black text-[11px] bg-black/60 text-gray-200 border border-white/10 hover:border-amber-400 cursor-pointer flex items-center justify-center gap-1">
                        <Wrench className="w-3.5 h-3.5" /> Staff yearly {money(maintenanceContractCost(veh, 'YEARLY'))}
                      </button>
                    </div>
                    {(veh.charterWeekly || 0) > 0 && (
                      <button onClick={() => patch(veh.id, (v) => ({ ...v, isChartered: !v.isChartered }))}
                        className={`w-full py-2.5 rounded-2xl font-black text-xs cursor-pointer border ${veh.isChartered ? 'bg-emerald-400 text-black border-emerald-400' : 'bg-black/60 text-gray-300 border-white/10'}`}>
                        {veh.isChartered ? `CHARTERED OUT — earning ~${money(veh.charterWeekly || 0)}/wk (tap to take back)` : `CHARTER OUT for ~${money(veh.charterWeekly || 0)}/wk`}
                      </button>
                    )}
                    {k === 'CAR' && (
                      <button onClick={() => commit(vehicles.map((v) => ({ ...v, isPrimaryDrive: v.id === veh.id })))}
                        className={`w-full py-2.5 rounded-2xl font-black text-xs cursor-pointer border flex items-center justify-center gap-1 ${veh.isPrimaryDrive ? 'bg-amber-400 text-black border-amber-400' : 'bg-black/60 text-gray-300 border-white/10'}`}>
                        <Star className="w-3.5 h-3.5" /> {veh.isPrimaryDrive ? 'CURRENT DAILY DRIVE' : 'SELECT AS DAILY DRIVE'}
                      </button>
                    )}
                    <button onClick={() => sell(veh)} className="w-full py-2 rounded-2xl font-black text-xs bg-rose-500/20 text-rose-300 border border-rose-500/40 cursor-pointer">
                      SELL FOR {money(resaleValue(veh))} (condition-based)
                    </button>
                    <p className="text-[10px] text-gray-500 flex items-center gap-1">
                      <Zap className="w-3 h-3" /> Personal use: +{veh.energyBonus || 0} energy/wk at full condition.
                      {(veh.totalCharterEarned || 0) > 0 && ` Charter earned so far ${money(veh.totalCharterEarned || 0)}.`}
                    </p>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {filtered.length === 0 && <p className="text-center text-gray-400 text-sm font-bold">Nothing here yet — buy your first asset above.</p>}
    </div>
  );
};
