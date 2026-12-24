/**
 * HOLLYWOOD RISING — Holding Company (Roadmap 3 #15, flashy rebuild)
 * ✨🏢 Parent conglomerate over Media / Studio / Property subsidiaries.
 * Player hires/fires CEO/CFO/COO/directors/managers/HR/legal/tax-offshore/
 * auditor/PR — every duty moves money, tax, audit risk or board confidence.
 * Most subsidiary profit distributes straight to the player's account.
 * Corporate + offshore tax with real audit risk. Retire → Acting CEO runs it,
 * player sits as investor/board, and can return to the chair.
 */
import React, { useMemo, useState } from 'react';
import { useGame } from '../../context/GameContext';
import type { EmpireFullState, ExecutiveRole, HoldingDivision, HoldingTaxStrategy } from '../../types/empire';
import { EmpireService } from '../../services/empireService';
import {
  HOLDING_ROLES, TAX_STRATEGIES, canHire, divisionOf, divisionSummaries, fireHoldingStaff,
  formatHoldingMoney, hireHoldingStaff, holdingAuditRisk, holdingCandidates, holdingTaxRate,
  retirePlayer, returnToChair, weeklyPayroll,
} from '../../services/holdingEngine';
import { loadStudioState } from '../../services/personalStudioEngine';

interface Props { empireState: EmpireFullState; onUpdateState: (s: EmpireFullState) => void; onBack: () => void }
type Tab = 'overview' | 'subsidiaries' | 'staff' | 'tax' | 'board';
const HQ = ['Beverly Hills, Los Angeles', 'Manhattan, New York', 'Mayfair, London', 'Downtown, Dubai', 'Ginza, Tokyo'];
const fmt = formatHoldingMoney;
const DIV_ICON: Record<string, string> = { Media: '📺', Studio: '🎬', Property: '🏠', Group: '🏢' };

export const HoldingCompanyView: React.FC<Props> = ({ empireState, onUpdateState, onBack }) => {
  const { player, persistNow } = useGame();
  const holding = empireState.holdingCompany;
  const [tab, setTab] = useState<Tab>('overview');
  const [companyName, setCompanyName] = useState(holding.name || `${player.lastName} Holdings`);
  const [hq, setHq] = useState(HQ[0]);
  const [hireRole, setHireRole] = useState<ExecutiveRole>('CEO');
  const [hireDivision, setHireDivision] = useState<HoldingDivision>('Media');
  const [retireWeeks, setRetireWeeks] = useState(4);
  const [notice, setNotice] = useState('');

  const liveBiz = empireState.businesses.filter((b) => b.status !== 'Bankrupt' && b.status !== 'Sold');
  const bizVal = liveBiz.reduce((a, b) => a + b.totalValuation, 0);
  const reVal = empireState.realEstate.reduce((a, r) => a + r.currentValuation, 0);
  const studio = useMemo(() => { try { return loadStudioState(); } catch { return null; } }, []);
  const studioVal = studio?.unlocked ? (studio.studioValue || 0) : 0;
  const liveValuation = bizVal + reVal + studioVal;
  const weeklyProfit = liveBiz.reduce((a, b) => a + (b.netProfit || 0), 0)
    + empireState.realEstate.reduce((a, r) => a + r.weeklyRentalIncome - r.weeklyMaintenanceCost, 0);
  const divisions = divisionSummaries(empireState);
  const payroll = weeklyPayroll(empireState);
  const retired = holding.playerRole === 'RETIRED_INVESTOR';
  const absWeek = (player.dateYear || 2026) * 52 + (player.dateWeek || 1);

  const commit = (mutate: (s: EmpireFullState) => void, cashDelta = 0, msg = '') => {
    const next: EmpireFullState = JSON.parse(JSON.stringify(empireState));
    mutate(next);
    if (cashDelta !== 0) { player.money += cashDelta; persistNow(); }
    EmpireService.saveState(next);
    onUpdateState(next);
    if (msg) setNotice(msg);
  };

  if (!holding.isFormed) {
    const cost = 250_000;
    return (
      <div className="space-y-4">
        <button onClick={onBack} className="px-3.5 py-1.5 rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer">← Back to Grid</button>
        <div className="max-w-2xl mx-auto rounded-[28px] p-[2px] bg-gradient-to-br from-sky-300 via-amber-300 to-fuchsia-400 shadow-[0_0_50px_rgba(56,189,248,.35)]">
          <div className="rounded-[26px] p-6 space-y-5 text-white" style={{ background: 'radial-gradient(circle at top, rgba(56,189,248,.45), transparent 45%), linear-gradient(180deg,#082f49,#020617)' }}>
            <div className="text-center space-y-1">
              <div className="text-4xl">✨🏢👑</div>
              <h2 className="text-xl font-black tracking-wide">FORM YOUR HOLDING COMPANY</h2>
              <p className="text-xs text-sky-200">One parent over your 📺 Media, 🎬 Studio and 🏠 Property subsidiaries. Hire a CEO, CFO, directors and managers — most profit lands straight in your account, tax and offshore structure included.</p>
            </div>
            <label className="block text-[10px] font-black uppercase text-sky-300">Company name
              <input value={companyName} onChange={(e) => setCompanyName(e.target.value)} className="mt-1 w-full px-3.5 py-2.5 rounded-2xl bg-black/60 border border-sky-300/40 text-white text-sm font-bold outline-none" />
            </label>
            <div className="grid grid-cols-2 gap-2">
              {HQ.map((loc) => (
                <button key={loc} onClick={() => setHq(loc)} className={`px-3 py-2 rounded-xl text-[10px] font-black cursor-pointer border ${hq === loc ? 'bg-sky-300 text-black border-sky-200' : 'bg-black/50 text-sky-200 border-white/10'}`}>{loc}</button>
              ))}
            </div>
            <p className="text-[10px] font-mono text-sky-200/80 text-center">Rolling up: {liveBiz.length} subsidiaries ({fmt(bizVal)}) · {empireState.realEstate.length} properties ({fmt(reVal)}){studioVal ? ` · studio ${fmt(studioVal)}` : ''}</p>
            <button disabled={player.money < cost} onClick={() => commit((s) => {
              s.holdingCompany = { ...s.holdingCompany, isFormed: true, name: companyName.trim() || `${player.lastName} Holdings`, headquarters: hq, industryFocus: 'Media · Studio · Property', ceoName: `${player.firstName} ${player.lastName}`, playerRole: 'CHAIRMAN_CEO', taxStrategy: 'DOMESTIC', dividendPayoutRate: 70, totalValuation: liveValuation, boardConfidence: 60, holdingLog: ['✨ Holding company formed — you are Chairman & CEO.'] };
            }, -cost, 'Holding company formed ✨')} className="w-full py-3.5 rounded-2xl bg-gradient-to-r from-sky-300 via-amber-300 to-fuchsia-400 text-black font-black text-sm cursor-pointer disabled:opacity-40">
              FILE INCORPORATION — {fmt(cost)}
            </button>
            {player.money < cost && <p className="text-[10px] text-red-300 text-center">You need {fmt(cost)} cash to incorporate.</p>}
          </div>
        </div>
      </div>
    );
  }

  const candidates = holdingCandidates(hireRole, hireDivision);
  const hireGate = canHire(empireState, hireRole, hireDivision);
  const tabs: { id: Tab; label: string }[] = [
    { id: 'overview', label: '✨ Overview' }, { id: 'subsidiaries', label: '🏢 Subsidiaries' },
    { id: 'staff', label: `👔 Staff (${holding.executives.length})` }, { id: 'tax', label: '🧾 Tax & Offshore' },
    { id: 'board', label: retired ? '👑 Board (Retired)' : '👑 Board & Retire' },
  ];

  return (
    <div className="space-y-4 text-white">
      <div className="flex items-center gap-3">
        <button onClick={onBack} className="px-3.5 py-1.5 rounded-xl bg-white/10 text-xs font-bold cursor-pointer">← Back to Grid</button>
        <h2 className="text-lg font-black uppercase tracking-wide truncate">✨🏢 {holding.name}</h2>
      </div>

      {/* Flashy hero */}
      <div className="rounded-[28px] p-[2px] bg-gradient-to-br from-sky-300 via-amber-300 to-fuchsia-400 shadow-[0_0_50px_rgba(56,189,248,.35)]">
        <div className="rounded-[26px] p-5 space-y-3" style={{ background: 'radial-gradient(circle at top, rgba(56,189,248,.5), transparent 45%), linear-gradient(180deg,#082f49,#020617)' }}>
          <div className="flex flex-wrap justify-between gap-2 text-[10px] font-black uppercase tracking-widest text-sky-200">
            <span>✨ Holding Company ✨</span><span>{holding.headquarters}</span>
          </div>
          <div>
            <div className="text-[10px] uppercase font-black text-sky-300">Group Value</div>
            <div className="text-4xl font-black">{fmt(liveValuation)}</div>
            <div className="text-xs text-sky-100">{divisions.reduce((a, d) => a + d.units, 0)} subsidiaries · Board confidence {holding.boardConfidence ?? 60}% · {retired ? `👑 Retired investor — ${holding.retireWeeksRemaining}wk left` : '👑 You are Chairman & CEO'}</div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            {[
              ['Weekly profit', fmt(weeklyProfit)], ['Last distribution', fmt(holding.lastWeeklyDistribution || 0)],
              ['Payroll /wk', `−${fmt(payroll)}`], ['Tax rate', `${holdingTaxRate(empireState)}%`],
            ].map(([l, v]) => (
              <div key={l} className="rounded-2xl bg-white/10 border border-sky-300/30 p-2.5">
                <div className="text-[8px] uppercase font-black text-sky-300">{l}</div>
                <div className="text-sm font-black">{v}</div>
              </div>
            ))}
          </div>
          <div className="text-[11px] text-sky-100">Chair: <b>{holding.ceoName}</b> · Payout policy <b>{holding.dividendPayoutRate}%</b> of idle subsidiary cash straight to your account · Lifetime distributions {fmt(holding.lifetimeDistributions || 0)} · Tax paid {fmt(holding.lifetimeTaxPaid || 0)}</div>
        </div>
      </div>

      {notice && <div className="rounded-2xl border border-amber-300/50 bg-amber-400/10 px-4 py-2.5 text-xs font-bold text-amber-200">{notice}</div>}

      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map((t) => (
          <button key={t.id} onClick={() => setTab(t.id)} className={`shrink-0 px-3.5 py-2 rounded-full text-xs font-black cursor-pointer border ${tab === t.id ? 'bg-sky-300 text-black border-sky-200' : 'bg-white/5 text-sky-200 border-white/10'}`}>{t.label}</button>
        ))}
      </div>

      {tab === 'overview' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {divisions.filter((d) => d.division !== 'Group' || d.units > 0).map((d) => (
              <div key={d.division} className="rounded-3xl border border-sky-300/30 bg-gradient-to-br from-sky-950 to-black p-4">
                <div className="text-2xl">{DIV_ICON[d.division]}</div>
                <div className="font-black">{d.division} Division</div>
                <div className="text-xs text-sky-200">{d.units} subsidiaries · {fmt(d.valuation)} · {fmt(d.weeklyProfit)}/wk profit</div>
                <div className="text-[11px] mt-1">{d.manager ? `Manager: ${d.manager.name} (${d.manager.performance})` : '⚠️ No subsidiary manager — hire one in Staff'}</div>
              </div>
            ))}
          </div>
          <div className="rounded-3xl border border-white/10 bg-black/60 p-4 space-y-2">
            <div className="font-black text-sm">💸 Payout policy — profit straight to your account</div>
            <input type="range" min={0} max={100} step={5} value={holding.dividendPayoutRate}
              onChange={(e) => commit((s) => { s.holdingCompany.dividendPayoutRate = Number(e.target.value); })}
              className="w-full accent-sky-300" />
            <div className="text-xs text-sky-200">{holding.dividendPayoutRate}% of idle subsidiary cash (above a lean operating buffer) is distributed to you every End Week. COO/CFO/managers raise the effective take.</div>
          </div>
          {(holding.holdingLog || []).length > 0 && (
            <div className="rounded-3xl border border-white/10 bg-black/60 p-4 space-y-1">
              <div className="font-black text-sm">📜 Boardroom log</div>
              {(holding.holdingLog || []).slice(0, 8).map((l, i) => <div key={i} className="text-xs text-sky-100">{l}</div>)}
            </div>
          )}
        </div>
      )}

      {tab === 'subsidiaries' && (
        <div className="space-y-2">
          {studio?.unlocked && (
            <div className="rounded-2xl border border-fuchsia-300/40 bg-fuchsia-950/40 p-3.5 flex justify-between gap-2">
              <span className="font-bold text-sm">🎬 {studio.name || 'Personal Studio'} <span className="text-fuchsia-300 text-[10px] font-black">STUDIO DIVISION</span></span>
              <span className="font-mono text-sm">{fmt(studioVal)}</span>
            </div>
          )}
          {liveBiz.map((b) => (
            <div key={b.id} className="rounded-2xl border border-white/10 bg-black/60 p-3.5 flex flex-wrap justify-between gap-2">
              <span className="font-bold text-sm">{DIV_ICON[divisionOf(b.industry)]} {b.name} <span className="text-sky-300 text-[10px] font-black">{divisionOf(b.industry).toUpperCase()} · {b.industry}</span></span>
              <span className="font-mono text-xs">{fmt(b.totalValuation)} · <span className={(b.netProfit || 0) >= 0 ? 'text-emerald-300' : 'text-red-300'}>{fmt(b.netProfit || 0)}/wk</span> · cash {fmt(b.cashPool || 0)}</span>
            </div>
          ))}
          {empireState.realEstate.map((r) => (
            <div key={r.id} className="rounded-2xl border border-white/10 bg-black/60 p-3.5 flex flex-wrap justify-between gap-2">
              <span className="font-bold text-sm">🏠 {r.name} <span className="text-sky-300 text-[10px] font-black">PROPERTY · {r.type}</span></span>
              <span className="font-mono text-xs">{fmt(r.currentValuation)} · {fmt(r.weeklyRentalIncome - r.weeklyMaintenanceCost)}/wk</span>
            </div>
          ))}
          {liveBiz.length === 0 && empireState.realEstate.length === 0 && !studio?.unlocked && (
            <p className="text-sm text-sky-200 rounded-3xl border border-white/10 bg-black/60 p-5 text-center">No subsidiaries yet — launch Business Ventures, acquire commercial property or unlock your Personal Studio and they roll up here automatically.</p>
          )}
        </div>
      )}

      {tab === 'staff' && (
        <div className="space-y-4">
          <div className="space-y-2">
            {holding.executives.length === 0 && <p className="text-sm text-sky-200">No executives yet. Start with a CEO and CFO below — you chair the board either way.</p>}
            {holding.executives.map((e) => (
              <div key={e.id} className="rounded-3xl border border-sky-300/25 bg-gradient-to-br from-sky-950 to-black p-4 space-y-1.5">
                <div className="flex flex-wrap justify-between gap-2">
                  <span className="font-black">{e.name} <span className="text-amber-300 text-[10px] font-black">{e.role.toUpperCase()}{e.division && e.division !== 'Group' ? ` · ${e.division.toUpperCase()}` : ''}{holding.actingCeoId === e.id ? ' · ACTING CEO' : ''}</span></span>
                  <span className="font-mono text-xs">{fmt(e.salary)}/yr · Perf {e.performance} · Morale {e.morale}</span>
                </div>
                <div className="text-xs text-sky-200">{e.duty || ''} <span className="text-sky-400">({e.background}, {e.weeksEmployed || 0} wks in seat)</span></div>
                <button onClick={() => { let r: any; commit((s) => { r = fireHoldingStaff(s, e.id); }, 0); if (r) { if (r.cashDelta) { player.money += r.cashDelta; persistNow(); } setNotice(r.message); } }}
                  className="px-3 py-1.5 rounded-xl bg-red-500/15 border border-red-400/40 text-red-200 text-[11px] font-black cursor-pointer">Fire (severance applies)</button>
              </div>
            ))}
          </div>

          <div className="rounded-3xl border border-amber-300/40 bg-black/70 p-4 space-y-3">
            <div className="font-black">🤝 Hire staff</div>
            <div className="flex flex-wrap gap-2">
              <select value={hireRole} onChange={(e) => setHireRole(e.target.value as ExecutiveRole)} className="px-3 py-2 rounded-xl bg-black border border-white/15 text-sm font-bold">
                {HOLDING_ROLES.map((r) => <option key={r.role} value={r.role}>{r.role}</option>)}
              </select>
              {hireRole === 'Subsidiary Manager' && (
                <select value={hireDivision} onChange={(e) => setHireDivision(e.target.value as HoldingDivision)} className="px-3 py-2 rounded-xl bg-black border border-white/15 text-sm font-bold">
                  {(['Media', 'Studio', 'Property'] as HoldingDivision[]).map((d) => <option key={d} value={d}>{DIV_ICON[d]} {d}</option>)}
                </select>
              )}
            </div>
            <div className="text-xs text-sky-200">{HOLDING_ROLES.find((r) => r.role === hireRole)?.duty}</div>
            {!hireGate.ok && <div className="text-xs font-bold text-red-300">{hireGate.reason}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {candidates.map((c) => (
                <div key={c.id} className="rounded-2xl border border-white/10 bg-white/5 p-3 space-y-1">
                  <div className="font-black text-sm">{'⭐'.repeat(c.stars)} {c.name}</div>
                  <div className="text-[11px] text-sky-200">{c.background} · Perf {c.performance} · Loyalty {c.loyalty}</div>
                  <div className="font-mono text-xs">{fmt(c.salary)}/yr · search fee {fmt(c.searchFee)}</div>
                  <button disabled={!hireGate.ok || player.money < c.searchFee}
                    onClick={() => { let r: any; commit((s) => { r = hireHoldingStaff(s, c, player.money, absWeek); }, 0); if (r) { if (r.cashDelta) { player.money += r.cashDelta; persistNow(); } setNotice(r.message); } }}
                    className="w-full py-2 rounded-xl bg-gradient-to-r from-sky-300 to-amber-300 text-black text-xs font-black cursor-pointer disabled:opacity-40">Hire {c.name.split(' ')[0]}</button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'tax' && (
        <div className="space-y-3">
          <div className="rounded-3xl border border-white/10 bg-black/60 p-4 text-sm space-y-1">
            <div>Effective corporate tax: <b>{holdingTaxRate(empireState)}%</b> on positive subsidiary profit · Audit risk: <b className={holdingAuditRisk(empireState) > 8 ? 'text-red-300' : 'text-emerald-300'}>{holdingAuditRisk(empireState)}%/wk</b></div>
            <div className="text-xs text-sky-200">CFO + Tax & Offshore Advisor cut the rate. Auditor + Legal Counsel cut audit chance and fines. Offshore upkeep is charged weekly. Audits fine you roughly double the tax saved.</div>
            <div className="text-xs">Last week: profit {fmt(holding.lastWeeklyProfit || 0)} · tax −{fmt(holding.lastWeeklyTax || 0)} · payroll −{fmt(holding.lastWeeklyPayroll || 0)}</div>
          </div>
          {(Object.keys(TAX_STRATEGIES) as HoldingTaxStrategy[]).map((key) => {
            const t = TAX_STRATEGIES[key];
            const active = (holding.taxStrategy || 'DOMESTIC') === key;
            return (
              <button key={key} onClick={() => commit((s) => { s.holdingCompany.taxStrategy = key; }, 0, `Tax structure: ${t.label}`)}
                className={`w-full text-left rounded-3xl border p-4 cursor-pointer ${active ? 'border-amber-300 bg-amber-400/10' : 'border-white/10 bg-black/60'}`}>
                <div className="font-black">{key === 'DOMESTIC' ? '🏠' : key === 'BALANCED_OFFSHORE' ? '🌴' : '🏝️'} {t.label} {active && <span className="text-amber-300 text-[10px]">ACTIVE</span>}</div>
                <div className="text-xs text-sky-200">Headline {t.ratePct}% · base audit risk {t.auditBasePct}%/wk — {t.blurb}</div>
              </button>
            );
          })}
        </div>
      )}

      {tab === 'board' && (
        <div className="space-y-3">
          <div className="rounded-3xl border border-fuchsia-300/40 bg-gradient-to-br from-fuchsia-950 to-black p-5 space-y-2">
            <div className="font-black text-lg">👑 Boardroom</div>
            <div className="text-sm">Board confidence: <b>{holding.boardConfidence ?? 60}%</b> · Directors: {holding.executives.filter((e) => e.role === 'Board Director').length}/3 · Chair: <b>{holding.ceoName}</b></div>
            <div className="h-2.5 rounded-full bg-white/10 overflow-hidden"><div className="h-full bg-gradient-to-r from-sky-300 to-fuchsia-400" style={{ width: `${holding.boardConfidence ?? 60}%` }} /></div>
            <div className="text-xs text-sky-200">Directors, a full C-suite, clean audits and profitable weeks hold confidence up. It matters most while you are retired.</div>
          </div>
          {!retired ? (
            <div className="rounded-3xl border border-white/10 bg-black/60 p-5 space-y-3">
              <div className="font-black">🌴 Retire to investor / board</div>
              <p className="text-xs text-sky-200">Hand the chair to your CEO as Acting CEO for a set spell. Subsidiaries keep paying you; distribution runs slightly less aggressive and board confidence rides on the Acting CEO. Return early any time, or auto-return when the spell ends.</p>
              <div className="flex flex-wrap gap-2">
                {[2, 4, 8, 12, 26].map((w) => (
                  <button key={w} onClick={() => setRetireWeeks(w)} className={`px-3 py-1.5 rounded-full text-xs font-black cursor-pointer border ${retireWeeks === w ? 'bg-amber-300 text-black border-amber-200' : 'bg-white/5 border-white/10'}`}>{w} weeks</button>
                ))}
              </div>
              <button onClick={() => { let r: any; commit((s) => { r = retirePlayer(s, retireWeeks); }); if (r) setNotice(r.message); }}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-300 to-fuchsia-400 text-black font-black text-sm cursor-pointer">Retire for {retireWeeks} weeks — Acting CEO takes over</button>
              {!holding.executives.some((e) => e.role === 'CEO') && <p className="text-xs text-red-300 font-bold">Hire a CEO in Staff first.</p>}
            </div>
          ) : (
            <div className="rounded-3xl border border-amber-300/50 bg-amber-400/10 p-5 space-y-3">
              <div className="font-black">👑 You are retired investor / board — {holding.retireWeeksRemaining} of {holding.retireTotalWeeks} weeks left</div>
              <p className="text-xs text-sky-100">{holding.ceoName} runs the group. Profits still land in your account every End Week.</p>
              <button onClick={() => { let r: any; commit((s) => { r = returnToChair(s, `${player.firstName} ${player.lastName}`); }); if (r) setNotice(r.message); }}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-sky-300 to-amber-300 text-black font-black text-sm cursor-pointer">Return as Chairman & CEO now</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
