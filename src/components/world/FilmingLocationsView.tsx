/**
 * HOLLYWOOD RISING - Filming Destinations & Tax Incentive Planner
 * One source of truth: the Personal Studio's 25-hub LOCATION_CATALOG for
 * rating/weekly rate, and rebateEngine jurisdictions for every rebate
 * number. No drifted catalogue percentages, no uncharged permit/travel
 * prices — the planner runs the same maths claims are filed under.
 */

import React, { useMemo, useState } from 'react';
import { useGame } from '../../context/GameContext';
import { ArrowLeft, Globe, MapPin, Search } from 'lucide-react';
import { THEMES } from '../../theme/colors';
import {
  LOCATION_CATALOG, jurisdictionForLocation, planRebate,
  shootWeeksForBudget, locationShootCost,
} from '../../services/personalStudioEngine';

const fmt = (n: number) => n >= 1000000 ? `$${(n / 1000000).toFixed(2)}M` : n >= 1000 ? `$${Math.round(n / 1000)}k` : `$${n.toLocaleString()}`;
type SortKey = 'rebate' | 'rating' | 'rate' | 'payout' | 'net';

export const FilmingLocationsView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { settings, player } = useGame();
  const theme = THEMES[settings.theme] || THEMES['Hollywood Gold'];
  const week = player.dateWeek || 1;
  const year = player.dateYear || 2026;

  const [budgetM, setBudgetM] = useState(100);
  const [allocation, setAllocation] = useState(100);
  const [crew, setCrew] = useState(65);
  const [cultural, setCultural] = useState(16);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<SortKey>('net');
  const [selected, setSelected] = useState('Atlanta, USA');

  const budget = budgetM * 1000000;
  const shootWeeks = shootWeeksForBudget(budget);

  const rows = useMemo(() => LOCATION_CATALOG
    .filter((l) => l.name.toLowerCase().includes(query.trim().toLowerCase()))
    .map((loc) => ({ loc, j: jurisdictionForLocation(loc.name), plan: planRebate(loc.name, budget, allocation, crew, cultural, week, year) }))
    .sort((a, b) => {
      if (sort === 'rating') return b.loc.rating - a.loc.rating;
      if (sort === 'rate') return a.loc.weeklyRate - b.loc.weeklyRate;
      if (sort === 'rebate') return (b.plan.jurisdiction?.ratePct ?? 0) - (a.plan.jurisdiction?.ratePct ?? 0);
      if (sort === 'payout') return (a.plan.payoutDelayWeeks || 999) - (b.plan.payoutDelayWeeks || 999);
      return b.plan.netAfterCompliance - a.plan.netAfterCompliance;
    }), [query, sort, budget, allocation, crew, cultural, week, year]);

  const sel = LOCATION_CATALOG.find((l) => l.name === selected) || LOCATION_CATALOG[0];
  const plan = planRebate(sel.name, budget, allocation, crew, cultural, week, year);
  const shootCost = locationShootCost([{ name: sel.name, allocationPct: allocation }], shootWeeks);
  const incentiveCount = LOCATION_CATALOG.filter((l) => jurisdictionForLocation(l.name)).length;

  const slider = (label: string, value: string, min: number, max: number, step: number, v: number, set: (n: number) => void) => (
    <label className="block min-w-0">
      <span className="flex justify-between text-[10px] font-black uppercase text-gray-400"><span>{label}</span><span className="text-emerald-300">{value}</span></span>
      <input type="range" min={min} max={max} step={step} value={v} onChange={(e) => set(Number(e.target.value))} className="w-full accent-emerald-400" />
    </label>
  );

  return (
    <div className="min-h-screen w-full flex flex-col p-4 select-none overflow-y-auto pb-20 space-y-4" style={{ backgroundColor: theme.background }}>
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button onClick={onBack} className="px-4 py-2.5 rounded-2xl bg-black/60 border border-white/10 text-white text-xs font-black flex items-center gap-2 cursor-pointer">
          <ArrowLeft className="w-4 h-4 text-amber-400" /><span>Back to World</span>
        </button>
        <span className="text-[10px] font-black uppercase px-2.5 py-1.5 rounded-xl bg-sky-500/20 text-sky-300 border border-sky-500/40 flex items-center gap-1.5">
          <MapPin className="w-3 h-3" /> {LOCATION_CATALOG.length} hubs · {incentiveCount} with rebates
        </span>
      </div>

      <div className="rounded-3xl p-5 border shadow-2xl space-y-2" style={{ backgroundColor: theme.headers, borderColor: theme.borderDark }}>
        <h1 className="text-xl sm:text-2xl font-black text-white flex items-center gap-2"><Globe className="w-7 h-7 text-amber-400 shrink-0" /> FILMING DESTINATIONS & TAX INCENTIVES</h1>
        <p className="text-xs text-amber-200/90 leading-relaxed">
          How it works: pick where to shoot, meet the local rules (local crew, minimum local spend, cultural test),
          file at wrap, survive the audit, and cash lands <strong>months later</strong> — never up front. A bridge loan
          can advance 80% at a fee + 11% interest, repaid from the payout. These are the exact hubs and rates your
          Personal Studio shoots under. Some places pay nothing — the look has to earn it.
        </p>
      </div>

      {/* Planner */}
      <div className="rounded-3xl border border-emerald-500/40 bg-black/50 p-4 space-y-3">
        <h2 className="text-sm font-black text-emerald-300">🧾 TAX INCENTIVE PLANNER</h2>
        <div className="grid grid-cols-2 gap-x-4 gap-y-2">
          {slider('Production budget', fmt(budget), 2, 500, 2, budgetM, setBudgetM)}
          {slider('Shoot allocation here', `${allocation}%`, 10, 100, 5, allocation, setAllocation)}
          {slider('Local crew', `${crew}%`, 20, 95, 5, crew, setCrew)}
          {slider('Cultural-test points', `${cultural}/31`, 0, 31, 1, cultural, setCultural)}
        </div>
        <div className="rounded-2xl bg-black/60 border border-white/10 p-3 space-y-1.5 min-w-0">
          <p className="text-sm font-black text-white break-words">{sel.name} <span className="text-amber-300">★ {sel.rating}/100</span> <span className="text-emerald-300">{fmt(sel.weeklyRate)}/wk</span></p>
          <p className="text-[11px] text-gray-400 break-words">
            {shootWeeks}-week shoot at {allocation}% allocation ≈ {fmt(shootCost)} location cost, paid from your budget's Location/Set share.
            {plan.jurisdiction
              ? ` ${plan.jurisdiction.name}: ${plan.jurisdiction.ratePct}% of eligible local spend${plan.jurisdiction.cap ? `, capped at ${fmt(plan.jurisdiction.cap)}` : ', uncapped'}, min local spend ${fmt(plan.jurisdiction.minLocalSpend)}, ${plan.jurisdiction.localCrewPct}% local crew${plan.jurisdiction.culturalPoints ? `, ${plan.jurisdiction.culturalPoints} cultural points` : ''}. ${plan.jurisdiction.note}`
              : ' No production incentive here.'}
          </p>
          {plan.jurisdiction && (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                {[['Eligible spend', fmt(plan.eligibleSpend)], ['Estimated rebate', plan.ok ? fmt(plan.estimatedAmount) : '$0'],
                  ['Compliance cost', fmt(plan.complianceCost)], ['Net after compliance', fmt(plan.netAfterCompliance)],
                  ['Expected after audit', fmt(plan.expectedPayout)], ['Payout delay', `${plan.payoutDelayWeeks} wks`],
                  ['Audit clean / cut / denied', plan.audit ? `${plan.audit.cleanPct.toFixed(0)}% / ${plan.audit.reducedPct.toFixed(0)}% / ${plan.audit.deniedPct.toFixed(0)}%` : '—'],
                  ['Bridge cash now', plan.bridge ? fmt(plan.bridge.cashNow) : '—']].map(([k, v]) => (
                  <div key={k} className="p-2 rounded-xl bg-black/50 border border-white/10 min-w-0">
                    <p className="text-[8px] uppercase font-bold text-gray-500 break-words">{k}</p>
                    <p className="text-xs font-black text-white break-words">{v}</p>
                  </div>
                ))}
              </div>
              {plan.capApplied && <p className="text-[11px] text-amber-300 font-bold">Cap hit: uncapped rebate would be {fmt(plan.uncappedAmount)}.</p>}
              {!plan.ok && <p className="text-[11px] text-rose-300 font-bold break-words">Ineligible: {plan.reasons.join('; ')}.</p>}
              {plan.bridge && <p className="text-[11px] text-sky-300 break-words">Bridge: {fmt(plan.bridge.advance)} advance − {fmt(plan.bridge.fee)} fee = {fmt(plan.bridge.cashNow)} now, ~{fmt(plan.bridge.estInterest)} interest over {plan.payoutDelayWeeks} weeks. Audit shortfall stays owed.</p>}
            </>
          )}
        </div>
      </div>

      {/* Search + sort */}
      <div className="flex gap-2 flex-wrap items-center">
        <label className="flex items-center gap-2 flex-1 min-w-[160px] px-3 py-2 rounded-2xl bg-black/60 border border-white/10">
          <Search className="w-4 h-4 text-gray-400 shrink-0" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search hubs…" className="bg-transparent outline-none text-xs text-white w-full min-w-0" />
        </label>
        {(['net', 'rebate', 'rating', 'rate', 'payout'] as SortKey[]).map((k) => (
          <button key={k} onClick={() => setSort(k)} className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase cursor-pointer ${sort === k ? 'bg-emerald-500 text-black' : 'bg-white/10 text-gray-300'}`}>
            {k === 'net' ? 'Best net' : k === 'rate' ? 'Cheapest rate' : k}
          </button>
        ))}
      </div>

      {/* Hubs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {rows.map(({ loc, j, plan: p }) => (
          <button key={loc.name} onClick={() => setSelected(loc.name)}
            className={`p-4 rounded-3xl border text-left cursor-pointer space-y-2 min-w-0 ${selected === loc.name ? 'border-emerald-400 bg-emerald-950/40' : 'border-white/10 bg-black/40'}`}>
            <span className="flex items-start justify-between gap-2">
              <span className="min-w-0">
                <span className="block text-base font-black text-white break-words">{loc.name}</span>
                <span className="block text-[11px] text-gray-400 break-words">{loc.vibe}</span>
              </span>
              {j
                ? <span className="shrink-0 text-[10px] font-black uppercase px-2.5 py-1 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">{p.jurisdiction?.ratePct ?? j.ratePct}% rebate</span>
                : <span className="shrink-0 text-[10px] font-black uppercase px-2.5 py-1 rounded bg-white/5 text-gray-500 border border-white/10">no incentive</span>}
            </span>
            <span className="grid grid-cols-4 gap-2 text-[10px]">
              <span><span className="text-gray-500 block font-bold">Rating</span><span className="font-black text-amber-300">★ {loc.rating}/100</span></span>
              <span><span className="text-gray-500 block font-bold">Weekly rate</span><span className="font-black text-emerald-300">{fmt(loc.weeklyRate)}</span></span>
              <span><span className="text-gray-500 block font-bold">Payout</span><span className="font-black text-sky-300">{j ? `${j.payoutDelayWeeks} wks` : '—'}</span></span>
              <span><span className="text-gray-500 block font-bold">Planner net</span><span className={`font-black ${p.netAfterCompliance > 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{j ? fmt(p.netAfterCompliance) : '—'}</span></span>
            </span>
            {j && <span className="block text-[10px] text-gray-500 break-words">{j.name} · {j.cap ? `cap ${fmt(j.cap)}` : 'uncapped'} · min spend {fmt(j.minLocalSpend)} · {j.localCrewPct}% local crew{j.culturalPoints ? ` · ${j.culturalPoints} cultural pts` : ''} · audit strictness {j.auditStrictness}/100</span>}
          </button>
        ))}
        {rows.length === 0 && <p className="text-xs text-gray-400">No hubs match that search.</p>}
      </div>
      <p className="text-[10px] text-gray-500">Tap a hub to run it through the planner. Shoot for real from your Personal Studio once unlocked — claims file at wrap there.</p>
    </div>
  );
};
