/**
 * Roadmap 3 #14 — ✨👑 Estate & Legacy (flashy).
 * Type % per child (must total 100) or Auto-Share Will equal split.
 * Assign houses/fleet/stocks/investments, family lawyer reads 2–5 days
 * and writes to inbox, ignore or approve her fix, Accept Will finalized.
 */
import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { NetworkFullState, EstatePlan, HeirItem } from '../../types/network';
import { NetworkService, getWealthBreakdown } from '../../services/networkService';
import { ArrowLeft } from 'lucide-react';
import { estateAssessment, contributeEstate, absWeek } from '../../services/wealthProtectionEngine';
import {
  FAMILY_LAWYERS, formatHugeMoney, autoShare, sharesTotal, sharesValid, splitEstate,
  estateAssets, assignmentReport, submitToLawyer, resolveDiscrepancies, acceptWill, probateOutlook,
} from '../../services/estateEngine';
import { MarketEngineService } from '../../services/marketEngineService';
import { EmpireService } from '../../services/empireService';

interface Props { onBack: () => void; networkState: NetworkFullState; onUpdateState: (n: NetworkFullState) => void }

export const EstatePlanningView: React.FC<Props> = ({ onBack, networkState, onUpdateState }) => {
  const { player, saveData, updateSave } = useGame();
  const [tab, setTab] = useState<'SHARE' | 'ASSETS' | 'LAWYER' | 'TRUST'>('SHARE');
  const [feedback, setFeedback] = useState<string | null>(null);
  const plan: EstatePlan = networkState.estatePlan || {
    willCreated: false, status: 'NOT_STARTED', spousePct: 0, childrenPct: 0, charityPct: 0,
    trustFundBalance: 0, foundationName: `${player.lastName} Family Foundation`,
    foundationBalance: 0, foundationImpactScore: 0, heirAllocations: [], willHistory: [],
  };
  const heirs: HeirItem[] = plan.heirAllocations || [];
  const wealth = getWealthBreakdown(networkState, player.money);
  const estateValue = Math.max(0, wealth.total);
  const assess = estateAssessment(networkState, estateValue);
  const probate = probateOutlook(plan, estateValue);
  const total = sharesTotal(heirs);
  const valid = sharesValid(heirs);

  // Real family only: spouse + actual children from relationships
  const rels = saveData.relationships || [];
  const partner = rels.find((r) => r.id === player.activeRelationshipId)
    || rels.find((r) => ['Married', 'Family', 'Engaged', 'Partner'].includes(r.stage));
  const kids = rels.flatMap((r) => (r.children || []).map((c) => ({ ...c, parentName: r.name })));
  const childAges: Record<string, number> = Object.fromEntries(kids.map((c) => [c.id, c.age]));
  const options: Array<{ id: string; name: string; relation: string }> = [
    ...(partner ? [{ id: `spouse_${partner.id}`, name: partner.name, relation: 'Spouse' }] : []),
    ...kids.map((c) => ({ id: c.id, name: c.name, relation: 'Child' })),
    { id: 'heir_charity', name: 'Motion Picture & Television Fund', relation: 'Charity' },
    { id: 'heir_foundation', name: plan.foundationName && !plan.foundationName.startsWith('undefined') ? plan.foundationName : `${player.lastName || 'Star'} Family Foundation`, relation: 'Foundation' },
  ];

  // Assignable assets incl. live stocks/crypto + empire holdings
  const extra: Array<{ id: string; name: string; kind: string; value: number }> = [];
  try {
    const m = MarketEngineService.getMarketState();
    for (const st of m.stocks || []) if ((st.playerSharesOwned || 0) > 0)
      extra.push({ id: `stock_${st.ticker || st.id}`, name: `${st.name || st.ticker} shares`, kind: 'Stocks', value: Math.round(st.playerSharesOwned * st.sharePrice) });
    for (const c of m.cryptoCoins || []) if ((c.playerHoldings || 0) > 0)
      extra.push({ id: `crypto_${c.symbol || c.id}`, name: `${c.name || c.symbol}`, kind: 'Crypto', value: Math.round(c.playerHoldings * c.price) });
  } catch { /* market not started */ }
  try {
    const es = EmpireService.getState();
    for (const b of es?.businesses || []) if (b.status !== 'Bankrupt' && b.status !== 'Sold')
      extra.push({ id: `biz_${b.id}`, name: b.name, kind: 'Business', value: Math.round((b.totalValuation || 0) - (b.debt || 0)) });
    for (const r of es?.realEstate || [])
      extra.push({ id: `cre_${r.id}`, name: r.name, kind: 'Commercial property', value: Math.round((r.currentValuation || 0) - (r.mortgageBalance || 0)) });
  } catch { /* empire not started */ }
  const assets = estateAssets(networkState, player.money, extra);
  const report = assignmentReport(plan, assets, estateValue);
  const split = splitEstate(estateValue, heirs);

  const save = (nextPlan: EstatePlan, msg?: string, cashDelta = 0) => {
    const next: NetworkFullState = JSON.parse(JSON.stringify(networkState));
    next.estatePlan = { ...nextPlan, lastUpdatedWeek: player.dateWeek || 1,
      willHistory: msg ? [{ week: player.dateWeek || 1, event: msg }, ...(nextPlan.willHistory || [])].slice(0, 40) : nextPlan.willHistory };
    if (cashDelta && next.bankAccount) next.bankAccount.transactionHistory = [
      { id: `tx_estate_${Date.now()}`, description: msg || 'Estate', amount: Math.abs(cashDelta), type: cashDelta >= 0 ? 'INCOME' as const : 'EXPENSE' as const, category: 'Estate', week: player.dateWeek || 1 },
      ...(next.bankAccount.transactionHistory || [])].slice(0, 200);
    NetworkService.saveState(next); onUpdateState(next);
    if (cashDelta) updateSave({ ...saveData, player: { ...saveData.player, money: Math.max(0, player.money + cashDelta) } });
    if (msg) setFeedback(msg);
  };
  const draft = (patch: Partial<EstatePlan>): EstatePlan => ({
    ...plan, ...patch,
    status: plan.status === 'OFFICIALLY_REGISTERED' || plan.status === 'SENT_TO_LAWYER' ? 'WRITTEN_DRAFT' : plan.status === 'NOT_STARTED' ? 'WRITTEN_DRAFT' : plan.status,
    willFinalized: false,
  });

  const addHeir = (o: { id: string; name: string; relation: string }) => {
    if (heirs.some((h) => h.id === o.id)) return;
    save(draft({ heirAllocations: [...heirs, { ...o, percentage: 0, condition: 'None' }] }), `Added ${o.name} (${o.relation}).`);
  };
  const autoShareWill = () => {
    const targets = heirs.length ? heirs : options.filter((o) => o.relation === 'Child' || o.relation === 'Spouse')
      .map((o) => ({ ...o, percentage: 0, condition: 'None' }));
    if (!targets.length) { setFeedback('No spouse or children yet — add a beneficiary first, then Auto-Share.'); return; }
    const shares = autoShare(targets.map((h) => h.id));
    save(draft({ heirAllocations: targets.map((h) => ({ ...h, percentage: shares[h.id] })) }),
      `✨ Auto-Share Will: ${targets.length} beneficiaries, equal shares, exactly 100% — no mistake.`);
  };
  const sendLawyer = (lawyerId: string) => {
    const nextPlan: EstatePlan = JSON.parse(JSON.stringify(plan));
    const r = submitToLawyer(nextPlan, lawyerId, absWeek(player.dateWeek || 1, player.dateYear || 2026), player.money);
    if (r.success) save(nextPlan, r.message, r.cashDelta); else setFeedback(r.message);
  };
  const resolve = (choice: 'ignore' | 'fix') => {
    const nextPlan: EstatePlan = JSON.parse(JSON.stringify(plan));
    const r = resolveDiscrepancies(nextPlan, choice, childAges);
    if (r.success) save(nextPlan, r.message); else setFeedback(r.message);
  };
  const accept = () => {
    const nextPlan: EstatePlan = JSON.parse(JSON.stringify(plan));
    const r = acceptWill(nextPlan);
    if (!r.success) { setFeedback(r.message); return; }
    save(nextPlan, r.message);
    // Sync dynasty: heir + child shares drive succession
    const childShares: Record<string, number> = {};
    for (const h of heirs) if (h.relation === 'Child') childShares[h.id] = h.percentage;
    updateSave({ ...saveData, player: { ...saveData.player, dynasty: {
      ...(saveData.player.dynasty || { generation: 1, deathAge: 90 }),
      willFinalized: true, willFinalizedWeek: player.dateWeek, willFinalizedYear: player.dateYear,
      heirChildId: plan.heirChildId || kids[0]?.id, shares: childShares,
    } } });
  };
  const contribute = (kind: 'trust' | 'foundation', amount: number) => {
    const next: NetworkFullState = JSON.parse(JSON.stringify(networkState));
    const r = contributeEstate(next, kind, amount, player.money);
    if (r.success) {
      NetworkService.saveState(next); onUpdateState(next);
      updateSave({ ...saveData, player: { ...saveData.player, money: Math.max(0, player.money + r.cashDelta) } });
    }
    setFeedback(r.message);
  };

  const statusLabel = plan.status === 'OFFICIALLY_REGISTERED' ? '👑 WILL FINALIZED ✓'
    : plan.status === 'SENT_TO_LAWYER' ? `📜 LAWYER READING (${plan.lawyerReviewDays || 3} DAYS)`
    : plan.status === 'CORRECTIONS_PENDING' ? '⚖️ LAWYER FOUND DISCREPANCIES'
    : plan.status === 'LAWYER_REVIEWED' ? '✅ LAWYER APPROVED — ACCEPT TO FINALIZE'
    : plan.status === 'WRITTEN_DRAFT' ? '✍️ DRAFT' : 'NO WILL YET';

  return (
    <div className="min-h-screen w-full p-3 sm:p-5 pb-28 space-y-4 text-white"
      style={{ background: 'radial-gradient(circle at top, rgba(168,85,247,.45), transparent 40%), linear-gradient(180deg,#1e1b4b,#020617)' }}>
      <button onClick={onBack} className="px-4 py-2.5 rounded-2xl bg-black/60 border border-purple-400/40 text-xs font-black flex items-center gap-2 cursor-pointer">
        <ArrowLeft className="w-4 h-4 text-amber-300" /> Back to Network
      </button>

      <div className="rounded-[28px] p-5 border border-purple-300/50 shadow-[0_0_45px_rgba(168,85,247,.45)]"
        style={{ background: 'linear-gradient(135deg,#7c3aed,#111827 70%)' }}>
        <div className="text-[10px] font-black tracking-[.25em] text-purple-200">✨👑 ESTATE &amp; LEGACY ✨</div>
        <h1 className="text-2xl font-black mt-1">Your Dynasty</h1>
        <div className="text-[10px] font-black text-purple-200 mt-3">ESTATE VALUE</div>
        <div className="text-4xl font-black text-amber-300">{formatHugeMoney(estateValue)}</div>
        <div className="text-xs font-bold text-purple-100 mt-1">
          {statusLabel} · Legacy {assess.legacyScore}/100 · Probate ~{probate.weeks} wks / {formatHugeMoney(probate.cost)}
        </div>
        <div className="text-[11px] text-purple-200 mt-1">
          Cash {formatHugeMoney(wealth.cash)} · Houses {formatHugeMoney(wealth.properties)} · Fleet {formatHugeMoney(wealth.vehicles)} ·
          Bank {formatHugeMoney(wealth.bank)} · Empire/stocks {formatHugeMoney(wealth.empire)} · Debt −{formatHugeMoney(wealth.debt)}
        </div>
      </div>

      {feedback && <div className="p-3.5 rounded-2xl bg-purple-500/25 border border-purple-300/50 text-purple-100 text-xs font-black text-center">{feedback}</div>}
      {plan.lawyerReviewNotes && <div className="p-3 rounded-2xl bg-black/50 border border-amber-400/30 text-amber-200 text-xs font-bold">⚖️ {plan.lawyerReviewNotes}</div>}

      <div className="flex flex-wrap gap-1.5 p-1.5 rounded-2xl bg-black/60 border border-purple-400/30 text-xs font-black">
        {([['SHARE', `📜 Share (${total}%)`], ['ASSETS', `🏠 Assets (${assets.length})`], ['LAWYER', '⚖️ Family Lawyer'], ['TRUST', '🏛️ Trust & Probate']] as const).map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={`px-3 py-2 rounded-xl cursor-pointer ${tab === id ? 'bg-gradient-to-r from-purple-500 to-amber-400 text-black' : 'text-purple-200'}`}>{label}</button>
        ))}
      </div>

      {tab === 'SHARE' && (
        <div className="space-y-3">
          <button onClick={autoShareWill} className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-amber-300 via-yellow-400 to-purple-500 text-black font-black text-sm shadow-[0_0_25px_rgba(250,204,21,.5)] cursor-pointer">
            ✨ AUTO-SHARE WILL — equal split, exactly 100%
          </button>
          <div className="p-4 rounded-3xl bg-black/50 border border-white/10 space-y-2">
            <b className="text-xs text-purple-200">ADD BENEFICIARIES (real family only)</b>
            {options.map((o) => (
              <div key={o.id} className="flex justify-between items-center text-xs p-2.5 rounded-xl bg-white/5 border border-white/10">
                <span><b>{o.name}</b> <span className="text-amber-300 font-bold">{o.relation}{childAges[o.id] !== undefined ? ` · age ${childAges[o.id]}` : ''}</span></span>
                <button disabled={heirs.some((h) => h.id === o.id)} onClick={() => addHeir(o)}
                  className="px-3 py-1.5 rounded-lg bg-amber-400 text-black font-black disabled:opacity-40 cursor-pointer">
                  {heirs.some((h) => h.id === o.id) ? 'ADDED' : '+ ADD'}
                </button>
              </div>
            ))}
            {!kids.length && <p className="text-[11px] text-purple-300">No children yet — kids come from your relationship (after ~1 year married). Charity/foundation can still inherit.</p>}
          </div>

          <div className="p-4 rounded-3xl bg-black/50 border border-white/10 space-y-3">
            <div className="flex justify-between text-xs font-black">
              <span>TYPE % PER CHILD / BENEFICIARY</span>
              <span className={valid ? 'text-emerald-300' : 'text-rose-300'}>{total}% / 100% {valid ? '✓' : `(${Math.round((100 - total) * 100) / 100}% left)`}</span>
            </div>
            {heirs.length === 0 && <p className="text-xs text-purple-300 italic">No beneficiaries yet. Add family above or press Auto-Share Will.</p>}
            {heirs.map((h) => {
              const part = split.find((s) => s.id === h.id);
              return (
                <div key={h.id} className="p-3 rounded-2xl bg-white/5 border border-white/10 space-y-2 text-xs">
                  <div className="flex justify-between items-center gap-2">
                    <span><b>{h.name}</b> <span className="text-amber-300 font-bold">{h.relation}</span>
                      {plan.heirChildId === h.id && <span className="text-amber-300 font-black"> 👑 HEIR</span>}</span>
                    <span className="flex items-center gap-1">
                      <input type="number" min="0" max="100" step="0.01" value={h.percentage || 0}
                        onChange={(e) => save(draft({ heirAllocations: heirs.map((x) => x.id === h.id ? { ...x, percentage: Math.max(0, Math.min(100, Number(e.target.value) || 0)) } : x) }))}
                        className="w-20 bg-black/80 border border-purple-300/40 rounded-xl px-2 py-1.5 font-black text-amber-300 text-right outline-none" />
                      <b>%</b>
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px] text-purple-200">
                    <span>Inherits ≈ <b className="text-emerald-300">{formatHugeMoney(part?.amount || 0)}</b></span>
                    <span className="flex gap-2">
                      {h.relation === 'Child' && <button onClick={() => save(draft({ heirChildId: h.id }), `👑 ${h.name} named heir — carries the family name.`)} className="text-amber-300 font-black cursor-pointer">MAKE HEIR</button>}
                      <button onClick={() => save(draft({ heirAllocations: heirs.filter((x) => x.id !== h.id) }), `Removed ${h.name}.`)} className="text-rose-300 font-black cursor-pointer">REMOVE</button>
                    </span>
                  </div>
                  <select value={h.condition || 'None'}
                    onChange={(e) => save(draft({ heirAllocations: heirs.map((x) => x.id === h.id ? { ...x, condition: e.target.value } : x) }))}
                    className="w-full bg-black/80 border border-white/15 rounded-xl px-2 py-2 font-bold outline-none">
                    <option value="None">No condition (immediate)</option>
                    <option value="Reach Age 25">Trust until age 25</option>
                    <option value="Graduate University">Graduate university</option>
                    <option value="Remain Married">Remain married</option>
                    <option value="Maintain Studio Ownership">Maintain studio ownership</option>
                  </select>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === 'ASSETS' && (
        <div className="p-4 rounded-3xl bg-black/50 border border-white/10 space-y-3 text-xs">
          <b className="text-purple-200">ASSIGN HOUSES / FLEET / STOCKS / INVESTMENTS</b>
          <p className="text-purple-300">Assigned assets count toward that heir's % — cash equalizes the rest, so nobody is short-changed.</p>
          {assets.length === 0 && <p className="italic text-purple-300">No assignable assets yet — buy a house, fleet, stocks or bank investments first.</p>}
          {assets.map((a) => (
            <div key={a.id} className="flex justify-between items-center gap-2 p-2.5 rounded-xl bg-white/5 border border-white/10">
              <span><b>{a.name}</b> <span className="text-purple-300">{a.kind}</span><br /><span className="text-emerald-300 font-black">{formatHugeMoney(a.value)}</span></span>
              <select value={(plan.assetAssignments || {})[a.id] || ''}
                onChange={(e) => save(draft({ assetAssignments: { ...(plan.assetAssignments || {}), [a.id]: e.target.value } }))}
                className="bg-black/80 border border-purple-300/40 rounded-xl px-2 py-2 font-bold outline-none max-w-[45%]">
                <option value="">Split by %</option>
                {heirs.map((h) => <option key={h.id} value={h.id}>{h.name}</option>)}
              </select>
            </div>
          ))}
          {report.map((r) => (
            <div key={r.heir.id} className="p-2.5 rounded-xl bg-purple-500/10 border border-purple-400/30">
              <b>{r.heir.name}</b> {r.heir.percentage}% target {formatHugeMoney(r.target)} · assigned {formatHugeMoney(r.assignedValue)} ·
              cash equalization <b className={r.equalization >= 0 ? 'text-emerald-300' : 'text-rose-300'}>{r.equalization >= 0 ? '+' : ''}{formatHugeMoney(r.equalization)}</b>
            </div>
          ))}
        </div>
      )}

      {tab === 'LAWYER' && (
        <div className="space-y-3 text-xs">
          <div className="p-4 rounded-3xl bg-black/50 border border-white/10 space-y-2">
            <b className="text-purple-200">HOW IT WORKS</b>
            <p className="text-purple-200">1. Shares total exactly 100% (type them or Auto-Share). 2. Send to your family lawyer — she/he reads it over <b>2–5 days</b> and writes to your <b>inbox</b> at End Week. 3. If there are discrepancies, <b>ignore</b> them or tell the lawyer to <b>go ahead and fix</b> the will. 4. Press <b>Accept Will</b> — finalized &amp; sealed.</p>
          </div>
          {FAMILY_LAWYERS.map((l) => (
            <div key={l.id} className="p-4 rounded-3xl bg-black/50 border border-amber-400/25 space-y-2">
              <div className="flex justify-between"><span><b className="text-sm">{l.name}</b><br /><span className="text-sky-300 font-bold">{l.firm}</span><br /><span className="text-purple-300">{l.blurb}</span></span>
                <b className="text-emerald-300">{formatHugeMoney(l.fee)}</b></div>
              <button onClick={() => sendLawyer(l.id)} disabled={plan.status === 'SENT_TO_LAWYER'}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-300 to-purple-500 text-black font-black disabled:opacity-40 cursor-pointer">
                {plan.status === 'SENT_TO_LAWYER' && plan.selectedLawyerId === l.id ? `📜 READING YOUR WILL (${plan.lawyerReviewDays} DAYS)…` : 'SEND WILL TO FAMILY LAWYER'}
              </button>
            </div>
          ))}
          {plan.status === 'CORRECTIONS_PENDING' && (
            <div className="p-4 rounded-3xl bg-rose-500/10 border border-rose-400/40 space-y-2">
              <b className="text-rose-200">⚖️ LAWYER FOUND DISCREPANCIES</b>
              {(plan.lawyerDiscrepancies || []).map((d, i) => <p key={i} className="text-rose-100">{i + 1}. {d}</p>)}
              <div className="grid grid-cols-2 gap-2">
                <button onClick={() => resolve('ignore')} className="py-2.5 rounded-xl bg-black/60 border border-white/25 font-black cursor-pointer">IGNORE — PROCEED AS WRITTEN</button>
                <button onClick={() => resolve('fix')} className="py-2.5 rounded-xl bg-gradient-to-r from-emerald-300 to-sky-400 text-black font-black cursor-pointer">LAWYER, GO AHEAD &amp; FIX IT</button>
              </div>
            </div>
          )}
          {plan.status === 'LAWYER_REVIEWED' && (
            <button onClick={accept} className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-300 via-amber-300 to-purple-500 text-black font-black text-base shadow-[0_0_30px_rgba(52,211,153,.5)] cursor-pointer">
              👑 ACCEPT WILL — FINALIZE &amp; SEAL
            </button>
          )}
          {plan.status === 'OFFICIALLY_REGISTERED' && <div className="p-4 rounded-3xl bg-emerald-500/15 border border-emerald-300/40 font-black text-emerald-200">👑 Will finalized &amp; sealed. Editing shares/assets starts a new draft for lawyer review.</div>}
        </div>
      )}

      {tab === 'TRUST' && (
        <div className="space-y-3 text-xs">
          <div className="p-4 rounded-3xl bg-black/50 border border-white/10 space-y-2">
            <b className="text-purple-200">🏛️ FAMILY TRUST &amp; FOUNDATION</b>
            <p>Trust <b className="text-emerald-300">{formatHugeMoney(plan.trustFundBalance || 0)}</b> · Foundation <b className="text-emerald-300">{formatHugeMoney(plan.foundationBalance || 0)}</b> (impact {Math.round(plan.foundationImpactScore || 0)})</p>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => contribute('trust', Math.min(100000, player.money))} className="py-2.5 rounded-xl bg-purple-500/25 border border-purple-300/50 font-black cursor-pointer">FUND TRUST $100K</button>
              <button onClick={() => contribute('foundation', Math.min(100000, player.money))} className="py-2.5 rounded-xl bg-emerald-500/20 border border-emerald-300/50 font-black cursor-pointer">FUND FOUNDATION $100K</button>
            </div>
          </div>
          <div className="p-4 rounded-3xl bg-black/50 border border-white/10 space-y-1">
            <b className="text-purple-200">⚖️ PROBATE OUTLOOK</b>
            <p>Registered will: {probate.registered ? '✅' : '❌'} · Trust shield: {probate.trustShield ? '✅' : '❌'}</p>
            <p>Probate ≈ <b>{probate.weeks} weeks</b>, cost ≈ <b className="text-rose-300">{formatHugeMoney(probate.cost)}</b> ({probate.costPct}% of estate)</p>
            <p>Estate tax est. {formatHugeMoney(assess.estateTaxEstimate)} · Dispute risk {assess.disputeRiskPct}%{plan.discrepanciesIgnored ? ' (raised — lawyer notes ignored)' : ''} · Probate risk {assess.probateRiskPct}%</p>
            <p className="text-purple-300">No finalized will + several kids = property fight at succession. Finalized will + trust = fast, cheap, no fight.</p>
          </div>
          <div className="p-4 rounded-3xl bg-black/50 border border-white/10 space-y-1">
            <b className="text-purple-200">📜 WILL HISTORY</b>
            {(plan.willHistory || []).length === 0 && <p className="italic text-purple-300">No edits yet.</p>}
            {(plan.willHistory || []).slice(0, 12).map((h, i) => <p key={i} className="text-purple-100">Week {h.week}: {h.event}</p>)}
          </div>
        </div>
      )}
    </div>
  );
};
