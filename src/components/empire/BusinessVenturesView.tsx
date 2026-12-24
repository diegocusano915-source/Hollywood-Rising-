/**
 * HOLLYWOOD RISING — Roadmap 3 #16 Commercial Ventures ✨🚀
 * Restaurant (menu/chef/reviews) · Fashion (collections) · Tech App
 * (users/subscriptions) · Gym (equipment/trainers/memberships).
 * Player funds it, hires a manager, profit goes directly to the bank.
 */
import React, { useMemo, useState } from 'react';
import { useGame } from '../../context/GameContext';
import type { EmpireFullState, BusinessVenture, VentureKind } from '../../types/empire';
import { EmpireService } from '../../services/empireService';
import { launchVenture } from '../../services/empireRealisticService';
import {
  VENTURE_KINDS, subtypesFor, launchCommercialVenture, ensureVentureDetail, managerCandidates,
  hireManager, fireManager, fireManagerSeverance, injectFunds, expandCost, expandVenture,
  sellQuote, ventureAction, ACTION_COSTS, fmtMoney, kindEmoji,
} from '../../services/venturesEngine';
import { ExecutiveManagementView } from './ExecutiveManagementView';
import { Rocket, Users, UserCheck, Sparkles, TrendingUp, AlertTriangle } from 'lucide-react';

interface Props { empireState: EmpireFullState; onUpdateState: (s: EmpireFullState) => void; onBack: () => void; }

const OTHER_INDUSTRIES = [
  { name: 'Specialty Coffee Roasters', cost: 75000 }, { name: 'Luxury Hotel & Resorts', cost: 1200000 },
  { name: 'Independent Music Record Label', cost: 200000 }, { name: 'Global Film Streaming Service', cost: 1000000 },
  { name: 'Energy Drink & Beverage', cost: 90000 }, { name: 'Publishing & Media House', cost: 180000 },
  { name: 'Video Game Studio', cost: 300000 }, { name: 'VIP Nightlife & Clubs', cost: 250000 },
  { name: 'Global Esports Franchise', cost: 350000 }, { name: 'Interactive Theme Park', cost: 8000000 },
];
const FUNDING_TIERS = [150000, 400000, 1000000, 3000000];

export const BusinessVenturesView: React.FC<Props> = ({ empireState, onUpdateState, onBack }) => {
  const { player, persistNow } = useGame();
  const [kind, setKind] = useState<VentureKind>('RESTAURANT');
  const [subtype, setSubtype] = useState(subtypesFor('RESTAURANT')[0]);
  const [name, setName] = useState('');
  const [funding, setFunding] = useState(400000);
  const [otherIndustry, setOtherIndustry] = useState(OTHER_INDUSTRIES[0]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [execBiz, setExecBiz] = useState<BusinessVenture | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const businesses = useMemo(() => empireState.businesses.map(ensureVentureDetail), [empireState.businesses]);
  const active = businesses.filter((b) => b.status === 'Active' || b.status === 'Distressed');
  const portfolio = active.reduce((a, b) => a + b.totalValuation, 0);
  const weeklyProfit = active.reduce((a, b) => a + b.netProfit, 0);
  const toBank = businesses.reduce((a, b) => a + (b.venture?.lifetimeToBank || b.ownerDrawTotal || 0), 0);

  const commit = (next: BusinessVenture[], message?: string) => {
    const updated = { ...empireState, businesses: next };
    EmpireService.saveState(updated); onUpdateState(updated);
    if (message) { setMsg(message); setErr(null); }
  };
  const replace = (biz: BusinessVenture, message?: string) =>
    commit(businesses.map((b) => (b.id === biz.id ? biz : b)), message);
  const spend = (cost: number, what: string): boolean => {
    if (player.money < cost) { setErr(`Need ${fmtMoney(cost)} for ${what} — you have ${fmtMoney(player.money)}.`); setMsg(null); return false; }
    player.money -= cost; persistNow(); return true;
  };

  const launch = () => {
    if (!name.trim()) { setErr('Give your venture a name first.'); return; }
    const min = VENTURE_KINDS.find((v) => v.kind === kind)!.minFunding;
    if (funding < min) { setErr(`${kind} needs at least ${fmtMoney(min)} funding.`); return; }
    if (!spend(funding, 'launch funding')) return;
    const biz = launchCommercialVenture(kind, subtype, name.trim(), funding, player.dateWeek, player.dateYear);
    commit([...businesses, biz], `🚀 ${kindEmoji(kind)} ${biz.name} launched with ${fmtMoney(funding)} of your money. Hire a manager below!`);
    setSelectedId(biz.id); setName('');
  };
  const launchOther = () => {
    if (!name.trim()) { setErr('Give your venture a name first.'); return; }
    if (!spend(otherIndustry.cost, otherIndustry.name)) return;
    const biz = launchVenture(name.trim(), otherIndustry.name, 'Briefcase', otherIndustry.cost, player.dateWeek, player.dateYear);
    commit([...businesses, biz], `🚀 ${biz.name} launched.`); setName('');
  };

  if (execBiz) return <ExecutiveManagementView business={execBiz} empireState={empireState} onUpdateState={onUpdateState} onBack={() => setExecBiz(null)} />;

  const kindAction = (biz: BusinessVenture): Array<{ id: string; label: string; cost: number }> => {
    const k = biz.venture?.kind;
    const base = [{ id: 'MARKETING', label: '📣 Marketing push (4 wks)', cost: ACTION_COSTS.marketing }];
    if (k === 'RESTAURANT') return [{ id: 'CHEF_UPGRADE', label: '👨‍🍳 Sign star chef', cost: ACTION_COSTS.chefUpgrade }, ...base];
    if (k === 'FASHION') return [{ id: 'NEW_COLLECTION', label: '👗 Launch new collection', cost: ACTION_COSTS.newCollection }, ...base];
    if (k === 'TECH') return [{ id: 'APP_UPDATE', label: `📱 Ship app update v${(biz.venture?.appVersion || 1) + 1}`, cost: ACTION_COSTS.appUpdate }, ...base];
    if (k === 'GYM') return [
      { id: 'EQUIPMENT_UPGRADE', label: '🏋️ Upgrade equipment', cost: ACTION_COSTS.equipmentUpgrade },
      { id: 'ADD_CLASS', label: '🧘 Add weekly classes', cost: ACTION_COSTS.addClass }, ...base];
    return base;
  };

  return (
    <div className="space-y-5">
      <div className="rounded-[28px] p-5 border border-rose-300/40 bg-[radial-gradient(circle_at_top,rgba(251,113,133,.45),transparent_45%),linear-gradient(180deg,#4c0519,#0b1026)] shadow-[0_0_40px_rgba(244,63,94,.25)]">
        <button onClick={onBack} className="px-3 py-1.5 rounded-xl bg-white/10 text-white text-xs font-bold mb-3">← Back to Grid</button>
        <p className="text-[11px] tracking-[.25em] text-rose-200 font-black">✨🚀 COMMERCIAL VENTURES ✨</p>
        <h2 className="text-2xl font-black text-white">Build an Empire 👑</h2>
        <p className="text-xs text-rose-100/80 mt-1">You fund it · hire a manager to run it · weekly profit lands <b>directly in your bank</b>. Losses eat the cash you put in — expand, franchise, or watch it fold.</p>
        <div className="grid grid-cols-3 gap-2 mt-4 text-center">
          {[['Portfolio Value', fmtMoney(portfolio)], ['Weekly Profit', `${weeklyProfit >= 0 ? '+' : ''}${fmtMoney(weeklyProfit)}`], ['Paid To Your Bank', fmtMoney(toBank)]].map(([l, v]) => (
            <div key={l} className="rounded-2xl bg-black/50 border border-rose-300/30 p-3">
              <span className="block text-[9px] uppercase tracking-widest text-rose-200/70 font-black">{l}</span>
              <span className="text-base font-black text-white font-mono">{v}</span>
            </div>
          ))}
        </div>
      </div>

      {msg && <div className="p-3 rounded-2xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 text-xs font-bold">{msg}</div>}
      {err && <div className="p-3 rounded-2xl bg-rose-500/20 border border-rose-500/40 text-rose-200 text-xs font-bold flex gap-2"><AlertTriangle className="w-4 h-4 shrink-0" />{err}</div>}

      <div className="rounded-3xl border border-rose-400/30 bg-black/70 p-5 space-y-4">
        <h3 className="text-sm font-black text-white uppercase flex items-center gap-2"><Rocket className="w-4 h-4 text-rose-300" /> Launch a venture — your money in</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {VENTURE_KINDS.map((v) => (
            <button key={v.kind} onClick={() => { setKind(v.kind); setSubtype(subtypesFor(v.kind)[0]); }}
              className={`p-3 rounded-2xl border text-left ${kind === v.kind ? 'bg-rose-500/25 border-rose-300 text-white' : 'bg-white/5 border-white/10 text-gray-300'}`}>
              <span className="text-xl">{v.emoji}</span>
              <span className="block text-xs font-black mt-1">{v.label}</span>
              <span className="block text-[10px] opacity-75 mt-0.5">{v.blurb}</span>
              <span className="block text-[10px] font-mono mt-1 text-rose-200">from {fmtMoney(v.minFunding)}</span>
            </button>
          ))}
        </div>
        <div className="grid md:grid-cols-2 gap-3 text-xs">
          <label className="block"><span className="text-gray-300 font-bold">{kind === 'RESTAURANT' ? 'Cuisine' : kind === 'TECH' ? 'App type (14 to launch)' : kind === 'GYM' ? 'Gym type' : 'Fashion focus'}</span>
            <select value={subtype} onChange={(e) => setSubtype(e.target.value)} className="mt-1 w-full px-3 py-2.5 rounded-xl bg-black/60 border border-white/20 text-white font-semibold">
              {subtypesFor(kind).map((s) => <option key={s} value={s} className="bg-gray-900">{s}</option>)}
            </select></label>
          <label className="block"><span className="text-gray-300 font-bold">Venture name</span>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === 'RESTAURANT' ? 'e.g. Maison Peter' : kind === 'TECH' ? 'e.g. PulseFit' : kind === 'GYM' ? 'e.g. Iron Crown Gym' : 'e.g. Peter Atelier'}
              className="mt-1 w-full px-3 py-2.5 rounded-xl bg-black/60 border border-white/20 text-white font-semibold" /></label>
        </div>
        <div>
          <span className="text-xs text-gray-300 font-bold">Your funding (half stays as operating cash, half is fit-out &amp; launch)</span>
          <div className="flex flex-wrap gap-2 mt-2">
            {FUNDING_TIERS.map((f) => (
              <button key={f} onClick={() => setFunding(f)} className={`px-4 py-2 rounded-xl text-xs font-black font-mono ${funding === f ? 'bg-rose-400 text-black' : 'bg-white/10 text-gray-300'}`}>{fmtMoney(f)}</button>
            ))}
            <span className="text-xs text-gray-400 self-center">Your bank: <b className="text-white font-mono">{fmtMoney(player.money)}</b></span>
          </div>
        </div>
        <button onClick={launch} className="w-full py-3 rounded-2xl bg-gradient-to-r from-rose-500 to-amber-400 text-black font-black text-sm shadow-lg">
          🚀 LAUNCH {VENTURE_KINDS.find((v) => v.kind === kind)?.label.toUpperCase()} — {fmtMoney(funding)}
        </button>
        <details className="text-xs text-gray-400">
          <summary className="cursor-pointer font-bold text-gray-300">More industries (hotels, labels, theme parks…)</summary>
          <div className="flex gap-2 mt-2">
            <select value={otherIndustry.name} onChange={(e) => setOtherIndustry(OTHER_INDUSTRIES.find((i) => i.name === e.target.value)!)} className="flex-1 px-3 py-2 rounded-xl bg-black/60 border border-white/20 text-white">
              {OTHER_INDUSTRIES.map((i) => <option key={i.name} value={i.name} className="bg-gray-900">{i.name} — {fmtMoney(i.cost)}</option>)}
            </select>
            <button onClick={launchOther} className="px-4 py-2 rounded-xl bg-white/10 text-white font-black">Launch</button>
          </div>
        </details>
      </div>

      <div className="space-y-3">
        <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 px-1">Your ventures ({businesses.length})</h3>
        {businesses.length === 0 && <p className="p-8 rounded-3xl border border-white/10 bg-black/60 text-center text-xs text-gray-400">No ventures yet — launch your first restaurant, fashion house, app or gym above. 👑</p>}
        {businesses.map((biz) => {
          const d = biz.venture;
          const open = selectedId === biz.id;
          return (
            <div key={biz.id} className={`rounded-3xl border bg-black/70 overflow-hidden ${open ? 'border-rose-300/60' : 'border-white/10'}`}>
              <button onClick={() => setSelectedId(open ? null : biz.id)} className="w-full text-left p-4 flex items-start justify-between gap-3">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-lg bg-rose-500/20 text-rose-200 border border-rose-400/40">{d ? `${kindEmoji(d.kind)} ${biz.industry}` : biz.industry}</span>
                  <h4 className="text-base font-black text-white mt-1.5">{biz.name} <span className="text-xs text-amber-300">★ {biz.customerRating.toFixed(1)}</span></h4>
                  <p className="text-[11px] text-gray-400">
                    {d?.kind === 'RESTAURANT' && `${(biz.customersLastWeek || 0).toLocaleString()} covers last week · chef ${d.chefQuality}/100 · ${d.franchiseCount} location${d.franchiseCount > 1 ? 's' : ''}`}
                    {d?.kind === 'FASHION' && `${d.collectionName} · trend heat ${Math.round(d.trendHeat || 0)} · ${d.franchiseCount} boutique${d.franchiseCount > 1 ? 's' : ''}`}
                    {d?.kind === 'TECH' && `${(d.users || 0).toLocaleString()} users · ${(d.subscribers || 0).toLocaleString()} subscribers · v${d.appVersion}`}
                    {d?.kind === 'GYM' && `${(d.members || 0).toLocaleString()} members · equipment Lv${d.equipmentLevel} (${Math.round(d.equipmentCondition || 0)}%) · ${d.classesPerWeek} classes/wk`}
                    {!d && `${biz.branchesCount || 1} branches`}
                    {' · '}{d?.manager ? `Manager: ${d.manager.name} (${d.manager.quality})` : '⚠️ No manager'}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <span className={`block font-mono font-black text-sm ${biz.netProfit >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{biz.netProfit >= 0 ? '+' : ''}{fmtMoney(biz.netProfit)}/wk</span>
                  <span className="block text-[10px] text-gray-500 font-mono">value {fmtMoney(biz.totalValuation)} · cash {fmtMoney(biz.cashPool)}</span>
                  <span className={`block text-[10px] font-black ${biz.status === 'Active' ? 'text-emerald-400' : 'text-rose-400'}`}>{biz.status.toUpperCase()}</span>
                </div>
              </button>

              {open && d && (
                <div className="px-4 pb-4 space-y-4 text-xs">
                  <p className="text-gray-300 italic">{d.lastReview} <span className="not-italic text-gray-500">({d.reviewsCount.toLocaleString()} reviews · lifetime profit {fmtMoney(d.lifetimeProfit)} · to your bank {fmtMoney(d.lifetimeToBank)})</span></p>

                  <div className="rounded-2xl border border-white/10 bg-white/5 p-3 space-y-2">
                    <h5 className="font-black text-white flex items-center gap-1.5"><UserCheck className="w-4 h-4 text-amber-300" /> Manager — runs it for you</h5>
                    {d.manager ? (
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-gray-200"><b>{d.manager.name}</b> · quality {d.manager.quality}/100 · {fmtMoney(d.manager.weeklyWage)}/wk<br /><span className="text-gray-400">{d.manager.duty}</span></span>
                        <button onClick={() => { if (spend(fireManagerSeverance(biz), 'severance')) replace(fireManager(biz), `👋 ${d.manager!.name} fired — 2 weeks severance paid.`); }}
                          className="px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 font-black">Fire ({fmtMoney(fireManagerSeverance(biz))})</button>
                      </div>
                    ) : (
                      <div className="grid md:grid-cols-3 gap-2">
                        {managerCandidates(biz).map((c) => (
                          <button key={c.id} onClick={() => replace(hireManager(biz, c, player.dateYear * 52 + player.dateWeek), `👔 ${c.name} hired to run ${biz.name} — ${fmtMoney(c.weeklyWage)}/week.`)}
                            className="p-3 rounded-xl bg-black/50 border border-white/10 hover:border-amber-300/60 text-left">
                            <b className="text-white">{c.name}</b>
                            <span className="block text-gray-400">Quality {c.quality}/100 · {fmtMoney(c.weeklyWage)}/wk</span>
                            <span className="block text-amber-200 font-black mt-1">HIRE →</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h5 className="font-black text-white mb-2">
                      {d.kind === 'RESTAURANT' ? `🍽️ Menu — ${d.items.filter((i) => i.active).length} of ${d.items.length} dishes live (tap to toggle)`
                        : d.kind === 'FASHION' ? `👗 ${d.collectionName} — clothes · watches · eyeglasses · shoes · bags · perfume`
                        : d.kind === 'TECH' ? '📱 Plans & subscriptions' : '🏋️ Memberships & training'}
                    </h5>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-72 overflow-y-auto pr-1">
                      {d.items.map((it) => (
                        <button key={it.id} disabled={d.kind !== 'RESTAURANT'}
                          onClick={() => replace({ ...biz, venture: { ...d, items: d.items.map((x) => x.id === it.id ? { ...x, active: !x.active } : x) } })}
                          className={`flex justify-between gap-2 px-3 py-2 rounded-xl border text-left ${it.active ? 'bg-white/5 border-white/10' : 'bg-black/40 border-white/5 opacity-45'}`}>
                          <span><b className="text-gray-100">{it.name}</b> <span className="text-gray-500">{it.category}</span>
                            <span className="block text-[10px] text-gray-500">{it.soldLastWeek.toLocaleString()} sold · {fmtMoney(it.revenueLastWeek)} last week</span></span>
                          <span className="font-mono text-amber-200 shrink-0">${it.price.toLocaleString()}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <h5 className="font-black text-white mb-2 flex items-center gap-1.5"><Users className="w-4 h-4 text-sky-300" /> Staff — every role has a duty</h5>
                    <div className="space-y-1.5">
                      {d.staffRoles.map((s) => (
                        <div key={s.role} className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/5 border border-white/10">
                          <span><b className="text-gray-100">{s.role} ×{s.count}</b> <span className="text-gray-500">{fmtMoney(s.weeklyCostPerPerson)}/wk each</span>
                            <span className="block text-[10px] text-gray-500">{s.duty}</span></span>
                          <span className="flex gap-1 shrink-0">
                            <button className="px-2.5 py-1 rounded-lg bg-white/10 font-black" onClick={() => s.count > 0 && replace({ ...biz, venture: { ...d, staffRoles: d.staffRoles.map((x) => x.role === s.role ? { ...x, count: x.count - 1 } : x) } })}>−</button>
                            <button className="px-2.5 py-1 rounded-lg bg-emerald-500/25 text-emerald-200 font-black" onClick={() => replace({ ...biz, venture: { ...d, staffRoles: d.staffRoles.map((x) => x.role === s.role ? { ...x, count: x.count + 1 } : x) } }, `👥 Hired 1 ${s.role} — payroll rises weekly.`)}>+ Hire</button>
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {[50000, 250000].map((amt) => (
                      <button key={amt} onClick={() => { if (spend(amt, 'injection')) replace(injectFunds(biz, amt), `💰 ${fmtMoney(amt)} injected into ${biz.name}.`); }}
                        className="px-3 py-2 rounded-xl bg-sky-500/20 border border-sky-400/40 text-sky-100 font-black">💰 Inject {fmtMoney(amt)}</button>
                    ))}
                    <button onClick={() => { const c = expandCost(biz); if (spend(c, 'expansion')) replace(expandVenture(biz), `🏢 ${biz.name} expanded — location ${d.franchiseCount + 1} open, staff &amp; rent up.`); }}
                      className="px-3 py-2 rounded-xl bg-purple-500/25 border border-purple-400/40 text-purple-100 font-black">
                      🏢 {d.kind === 'TECH' ? 'Expand to new market' : 'Open franchise / new location'} ({fmtMoney(expandCost(biz))})</button>
                    {kindAction(biz).map((a) => (
                      <button key={a.id} onClick={() => { if (spend(a.cost, a.label)) { const r = ventureAction(biz, a.id); replace(r.business, r.message); } }}
                        className="px-3 py-2 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-100 font-black">{a.label} ({fmtMoney(a.cost)})</button>
                    ))}
                    <span className="flex items-center gap-1 px-2">
                      <span className="text-gray-400 font-bold">Prices:</span>
                      {[0.8, 1, 1.25, 1.5].map((p) => (
                        <button key={p} onClick={() => replace({ ...biz, venture: { ...d, priceLevel: p } }, `🏷️ ${biz.name} prices set to ${p}× — demand will react.`)}
                          className={`px-2 py-1 rounded-lg font-mono font-black ${d.priceLevel === p ? 'bg-rose-400 text-black' : 'bg-white/10 text-gray-300'}`}>{p}×</button>
                      ))}
                    </span>
                    <button onClick={() => setExecBiz(biz)} className="px-3 py-2 rounded-xl bg-white/10 text-gray-200 font-black">C-Suite</button>
                    {biz.status !== 'Bankrupt' && biz.status !== 'Sold' && (
                      <button onClick={() => { const q = sellQuote(biz); player.money += q; persistNow(); replace({ ...biz, status: 'Sold', totalValuation: 0 }, `🤝 ${biz.name} sold — ${fmtMoney(q)} landed in your bank.`); }}
                        className="px-3 py-2 rounded-xl bg-rose-500/25 border border-rose-400/50 text-rose-100 font-black">Sell venture ({fmtMoney(sellQuote(biz))})</button>
                    )}
                  </div>
                  <p className="text-[10px] text-gray-500 flex gap-1"><TrendingUp className="w-3.5 h-3.5" /> End Week runs the venture: customers/users/members pay, staff + manager + rent are charged, profit goes straight to your bank.</p>
                </div>
              )}
              {open && !d && (
                <div className="px-4 pb-4 flex gap-2 text-xs">
                  <button onClick={() => setExecBiz(biz)} className="px-3 py-2 rounded-xl bg-amber-400 text-black font-black">C-Suite Team</button>
                  <span className="text-gray-400 self-center flex gap-1"><Sparkles className="w-3.5 h-3.5" /> Legacy industry — weekly profit still draws to your bank.</span>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
