/**
 * HOLLYWOOD RISING — Law Firm (Roadmap 4 #6) ⚖️✨
 * NPC lawyers by specialty with portraits, paralegals, investigators
 * (scandals + many issues), case files that become COURT-READY for
 * the separate Court system. Flashy black/gold.
 */
import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import { RepresentationFullState } from '../../types/representation';
import { RepresentationService } from '../../services/representationService';
import {
  SPECIALTIES, specialtyMeta, lawCandidates, ensureLawFirm, staffOf, weeklyPayroll,
  hireLawStaff, fireLawStaff, CASE_KINDS, openCaseFile, courtReadyCases,
  INVESTIGATION_KINDS, startInvestigation,
} from '../../services/lawFirmEngine';
import { Roadmap12Panel } from './Roadmap12Panel';
import { ArrowLeft, Scale } from 'lucide-react';

interface Props { representationState: RepresentationFullState; onRefresh: () => void; onBack: () => void; }
const money = (n: number) => `$${Math.round(n).toLocaleString()}`;

export const LawFirmView: React.FC<Props> = ({ representationState, onRefresh, onBack }) => {
  const { player, persistNow } = useGame();
  const law = ensureLawFirm(representationState.lawFirm);
  const absWeek = (player.dateYear || 2026) * 52 + (player.dateWeek || 1);
  const [tab, setTab] = useState<'LAWYERS' | 'CASES' | 'INVESTIGATE' | 'TRADEMARKS'>('LAWYERS');
  const [tmName, setTmName] = useState('');
  const scandals = representationState.pr.scandals.filter((s) => !s.resolved);

  const act = (fn: (st: RepresentationFullState) => { ok: boolean; reason?: string; cost?: number; severance?: number }, msg: string) => {
    const st = RepresentationService.getState();
    ensureLawFirm(st.lawFirm);
    const snapshot = JSON.stringify(st.lawFirm);
    const r = fn(st);
    if (!r.ok) { alert(r.reason || 'Cannot do that.'); return; }
    const charge = (r.cost || 0) + (r.severance || 0);
    if (charge > 0) {
      if (player.money < charge) { st.lawFirm = JSON.parse(snapshot); alert(`Insufficient funds — needs ${money(charge)}.`); return; }
      player.money -= charge; persistNow();
    }
    RepresentationService.saveState(st);
    alert(msg); onRefresh();
  };

  const tabs: [typeof tab, string][] = [
    ['LAWYERS', `⚖️ Lawyers (${(law.staff || []).length})`],
    ['CASES', `🗂️ Case Files (${(law.caseFiles || []).filter((c) => ['INTAKE','EVIDENCE','FILED','COURT_READY'].includes(c.status)).length})`],
    ['INVESTIGATE', `🕵️ Investigations (${(law.investigations || []).filter((i) => i.status === 'ACTIVE').length})`],
    ['TRADEMARKS', `™️ Trademarks (${law.trademarks.length})`],
  ];

  return (
    <div className="space-y-4 text-white select-none pb-12">
      <div className="flex items-center justify-between bg-black/60 p-4 rounded-2xl border border-amber-500/30">
        <button onClick={onBack} className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 text-xs font-bold cursor-pointer"><ArrowLeft className="w-4 h-4" /> Back</button>
        <div className="flex items-center gap-2"><Scale className="w-5 h-5 text-amber-300" /><h2 className="text-sm font-black uppercase tracking-wider">Law Firm ⚖️✨</h2></div>
      </div>

      {/* Hero */}
      <div className="p-5 rounded-3xl border border-amber-400/50 bg-gradient-to-br from-amber-500/25 via-stone-900 to-black shadow-[0_0_40px_rgba(245,158,11,0.25)]">
        <p className="text-[10px] uppercase tracking-widest text-amber-300 font-black">⚖️✨ Star Legal — your counsel</p>
        <h3 className="text-2xl font-black mt-1">{(law.staff || []).length} on staff · {money(weeklyPayroll(law))}/wk payroll</h3>
        <p className="text-xs text-amber-100/80 mt-1">
          {law.hiredFirmTier === 'None' ? 'No counsel retained — hire by specialty below.' : `${law.hiredFirmTier} standing · `}
          Cases won {law.casesWonTotal || 0} · Recovered {money(law.totalRecovered || 0)} · Court-ready {courtReadyCases(law).length}
        </p>
        <p className="text-[11px] text-gray-300 mt-2">Case files build evidence until <b className="text-amber-300">COURT-READY</b> — the Court system (separate) will take them from there. Investigators dig into scandals and many other issues.</p>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {tabs.map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={`px-3 py-2 rounded-xl text-[11px] font-black whitespace-nowrap cursor-pointer border ${tab === id ? 'bg-amber-400 text-black border-amber-300' : 'bg-white/5 text-gray-300 border-white/10'}`}>{label}</button>
        ))}
      </div>

      {tab === 'LAWYERS' && (
        <div className="space-y-4">
          {SPECIALTIES.map((sp) => {
            const hired = staffOf(law, sp.id);
            return (
              <div key={sp.id} className="p-4 rounded-3xl border border-amber-500/25 bg-black/50 space-y-3">
                <div>
                  <h4 className="text-sm font-black">{sp.icon} {sp.label}</h4>
                  <p className="text-[11px] text-gray-400">{sp.duty}</p>
                </div>
                {hired ? (
                  <div className="flex items-center gap-3 p-3 rounded-2xl bg-amber-500/10 border border-amber-400/40">
                    <img src={hired.portrait} alt={hired.name} className="w-14 h-14 rounded-2xl object-cover border border-amber-300/50" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-black truncate">{hired.name}</p>
                      <p className="text-[11px] text-amber-200">Quality {hired.quality} · {money(hired.weeklyWage)}/wk · {hired.casesWon} cases won</p>
                    </div>
                    <button onClick={() => act((st) => fireLawStaff(st.lawFirm, hired.id), `${hired.name} fired (2-week severance paid).`)}
                      className="px-3 py-2 rounded-xl bg-rose-500/20 text-rose-200 border border-rose-400/40 text-[11px] font-black cursor-pointer">Fire</button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {lawCandidates(sp.id).map((c) => (
                      <div key={c.id} className="p-3 rounded-2xl bg-white/5 border border-white/10 text-center space-y-1">
                        <img src={c.portrait} alt={c.name} className="w-16 h-16 rounded-2xl object-cover mx-auto border border-white/20" />
                        <p className="text-xs font-black leading-tight">{c.name}</p>
                        <p className="text-[10px] text-gray-400">Quality {c.quality} · {c.casesWon} wins</p>
                        <button onClick={() => act((st) => hireLawStaff(st.lawFirm, c.id, absWeek), `${c.name} hired as ${sp.label} ⚖️`)}
                          className="w-full py-2 rounded-xl bg-amber-400 text-black text-[11px] font-black cursor-pointer">Hire {money(c.weeklyWage)}/wk</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {tab === 'CASES' && (
        <div className="space-y-4">
          <div className="p-4 rounded-3xl border border-amber-500/25 bg-black/50 space-y-2">
            <h4 className="text-sm font-black">🗂️ Open a Case File</h4>
            <p className="text-[11px] text-gray-400">Your specialty lawyer + paralegal + investigator build evidence weekly until court-ready, then settlement pressure resolves it.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {CASE_KINDS.map((k) => {
                const has = !!staffOf(law, k.specialty);
                return (
                  <button key={k.kind} disabled={!has}
                    onClick={() => act((st) => openCaseFile(st.lawFirm, k.kind, k.label, absWeek, player.fameXp || 0, Math.floor(10000 + (player.fameXp || 0) * 20)), `Case opened: ${k.label} 🗂️`)}
                    className={`p-3 rounded-2xl border text-left ${has ? 'bg-amber-500/10 border-amber-400/30 cursor-pointer' : 'bg-white/5 border-white/10 opacity-50'}`}>
                    <p className="text-xs font-black">{specialtyMeta(k.specialty).icon} {k.label}</p>
                    <p className="text-[10px] text-gray-400">{has ? `From ${money(k.baseCost)}` : `Needs ${specialtyMeta(k.specialty).label}`}</p>
                  </button>
                );
              })}
            </div>
          </div>
          {(law.caseFiles || []).length === 0 && <p className="text-xs text-gray-500 italic">No case files yet.</p>}
          {(law.caseFiles || []).map((c) => (
            <div key={c.id} className={`p-4 rounded-3xl border ${c.status === 'COURT_READY' ? 'border-amber-300 bg-amber-500/15 shadow-[0_0_25px_rgba(245,158,11,0.35)]' : 'border-white/10 bg-black/50'}`}>
              <div className="flex justify-between gap-2">
                <p className="text-sm font-black">{c.title}</p>
                <span className="text-[10px] font-black px-2 py-1 rounded-full bg-amber-400/20 text-amber-200 whitespace-nowrap">{c.status.replace('_', ' ')}</span>
              </div>
              <p className="text-[11px] text-gray-400 mt-1">{specialtyMeta(c.specialty).label}: {c.assignedName} · Evidence {c.evidence}% · Strength {c.strength} · Potential {money(c.potentialRecovery)}</p>
              <div className="h-2 rounded-full bg-white/10 mt-2 overflow-hidden"><div className="h-full bg-gradient-to-r from-amber-500 to-yellow-300" style={{ width: `${c.evidence}%` }} /></div>
              {c.resolutionNote && <p className="text-[11px] text-emerald-300 mt-1">{c.resolutionNote}</p>}
            </div>
          ))}
          {law.lawsuits.filter((l) => l.status === 'ACTIVE').map((l) => (
            <div key={l.id} className="p-4 rounded-3xl border border-rose-400/40 bg-rose-500/10">
              <p className="text-sm font-black">🚨 {l.title}</p>
              <p className="text-[11px] text-rose-200">Demanded {money(l.demandedAmount)} — your lawyers defend/settle it in End Week.</p>
            </div>
          ))}
          <Roadmap12Panel section="LAW" onRefresh={onRefresh} />
        </div>
      )}

      {tab === 'INVESTIGATE' && (
        <div className="space-y-4">
          <div className="p-4 rounded-3xl border border-amber-500/25 bg-black/50 space-y-2">
            <h4 className="text-sm font-black">🕵️ Investigator — many issues, not just scandals</h4>
            <p className="text-[11px] text-gray-400">{staffOf(law, 'INVESTIGATOR') ? `${staffOf(law, 'INVESTIGATOR')!.name} is on staff (quality ${staffOf(law, 'INVESTIGATOR')!.quality}).` : 'Hire a Private Investigator in the Lawyers tab first.'}</p>
            {scandals.length > 0 && (
              <div className="space-y-2">
                <p className="text-[11px] font-black text-rose-300">Active scandals to investigate:</p>
                {scandals.map((sc) => (
                  <button key={sc.id} onClick={() => act((st) => startInvestigation(st.lawFirm, 'SCANDAL', sc.title, absWeek, player.fameXp || 0), 'Investigation started 🕵️')}
                    className="w-full p-3 rounded-2xl bg-rose-500/10 border border-rose-400/30 text-left cursor-pointer">
                    <p className="text-xs font-black">📰 {sc.title}</p>
                    <p className="text-[10px] text-gray-400">{sc.severity} — prove it false, exaggerated, or true</p>
                  </button>
                ))}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {INVESTIGATION_KINDS.filter((k) => k.kind !== 'SCANDAL').map((k) => (
                <button key={k.kind} onClick={() => act((st) => startInvestigation(st.lawFirm, k.kind, k.label, absWeek, player.fameXp || 0), `Investigation started: ${k.label} 🕵️`)}
                  className="p-3 rounded-2xl bg-white/5 border border-white/10 text-left cursor-pointer">
                  <p className="text-xs font-black">{k.icon} {k.label}</p>
                  <p className="text-[10px] text-gray-400">{k.detail}</p>
                </button>
              ))}
            </div>
          </div>
          {(law.investigations || []).map((inv) => (
            <div key={inv.id} className="p-4 rounded-3xl border border-white/10 bg-black/50">
              <div className="flex justify-between gap-2">
                <p className="text-sm font-black">🕵️ {inv.subject}</p>
                <span className="text-[10px] font-black px-2 py-1 rounded-full bg-white/10 whitespace-nowrap">{inv.status}{inv.finding ? ` · ${inv.finding}` : ''}</span>
              </div>
              <p className="text-[11px] text-gray-400 mt-1">{inv.investigatorName} · Evidence {inv.evidence}%{inv.recovery ? ` · Recovered ${money(inv.recovery)}` : ''}</p>
              <div className="h-2 rounded-full bg-white/10 mt-2 overflow-hidden"><div className="h-full bg-gradient-to-r from-sky-400 to-amber-300" style={{ width: `${inv.evidence}%` }} /></div>
            </div>
          ))}
        </div>
      )}

      {tab === 'TRADEMARKS' && (
        <div className="p-4 rounded-3xl border border-amber-500/25 bg-black/50 space-y-3">
          <h4 className="text-sm font-black">™️ Trademarks & IP</h4>
          <p className="text-[11px] text-gray-400">{staffOf(law, 'IP') ? `${staffOf(law, 'IP')!.name} files for you.` : 'Hire an IP & Trademark Lawyer to file.'}</p>
          <div className="flex gap-2">
            <input value={tmName} onChange={(e) => setTmName(e.target.value)} placeholder="Brand / title / catchphrase"
              className="flex-1 px-3 py-2.5 rounded-xl bg-black/60 border border-white/20 text-xs outline-none" />
            <button onClick={() => {
              if (!tmName.trim()) return;
              act((st) => {
                if (!staffOf(st.lawFirm, 'IP')) return { ok: false, reason: 'Hire an IP & Trademark Lawyer first.' };
                st.lawFirm.trademarks.unshift({ id: `tm_${absWeek}_${tmName.trim()}`, name: tmName.trim(), category: 'BRAND_NAME', registeredDate: `Week ${player.dateWeek}, ${player.dateYear}`, registrationCost: 2500 });
                return { ok: true, cost: 2500 };
              }, `Trademark "${tmName.trim()}" filed ™️`);
              setTmName('');
            }} className="px-4 py-2.5 rounded-xl bg-amber-400 text-black text-xs font-black cursor-pointer">File $2,500</button>
          </div>
          {law.trademarks.map((tm) => (
            <div key={tm.id} className="p-3 rounded-2xl bg-white/5 border border-white/10 flex justify-between">
              <p className="text-xs font-black">™️ {tm.name}</p><p className="text-[10px] text-gray-400">{tm.registeredDate}</p>
            </div>
          ))}
          <div className="p-3 rounded-2xl bg-white/5 border border-white/10">
            <p className="text-xs font-black">📜 Will & Estate</p>
            <p className="text-[11px] text-gray-400">{law.willsReviewed ? 'Will reviewed by your Will Lawyer ✅ (finalize in Estate Planning).' : 'Open a Will & Trust case file — your Will Lawyer reviews it, Estate Planning finalizes.'}</p>
          </div>
        </div>
      )}
    </div>
  );
};
