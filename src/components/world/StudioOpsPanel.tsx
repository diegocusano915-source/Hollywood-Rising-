/**
 * Roadmap 6 studio operations UI: dashboard identity/lot, decision board,
 * per-project marketing/date/auction/franchise actions, slate calendar vs
 * rivals, staff + talent incubator, finance health. Real state only —
 * empty sections say so instead of inventing activity.
 */
import React, { useState } from 'react';
import { PersonalStudioState, StudioProject } from '../../types/game';
import {
  LOGO_MARKS, LOGO_COLORS, STUDIO_TIERS, RELEASE_SLOTS, STAFF_ROLES,
  setStudioIdentity, expandLot, studioTierInfo, weeklyOverhead, studioHealth,
  staffCandidates, hireStaff, fireStaff, incubatorCandidates, signIncubator, attachIncubator,
  rewriteScript, greenlightProject, runTestScreening, launchTrailer, releasePoster, spendPA,
  chooseReleaseDate, rivalClashFor, runStreamingAuction, acceptAuctionBid,
  franchiseEligibility, createFranchiseProject, resolveDecision, qualityBand, productionSlots, bridgeRebateClaim, bridgeQuote, pendingRebates,
} from '../../services/personalStudioEngine';

interface Props {
  section: 'dashboard' | 'board' | 'slate' | 'staff' | 'finance';
  studio: PersonalStudioState;
  money: number;
  week: number;
  year: number;
  networks: { id: string; name: string; logoUrl: string; subscribers: string; subscriberBase?: number; reputation?: number; genrePrefs?: string[] }[];
  onMoney: (newMoney: number) => void;
  refresh: () => void;
  showFb: (m: string) => void;
}

const fmt = (n: number) => '$' + Math.round(n).toLocaleString();
const short = (n: number) => n >= 1e9 ? `$${(n / 1e9).toFixed(1)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : fmt(n);
const card = 'p-4 rounded-3xl border border-white/10 bg-black/50 space-y-3 min-w-0';
const btn = 'px-3 py-2 rounded-xl text-[10px] font-black cursor-pointer disabled:opacity-40 break-words';
const chip = 'px-2 py-1 rounded-lg bg-white/5 border border-white/10 text-[9px] font-bold text-gray-300';

export const StudioOpsPanel: React.FC<Props> = ({ section, studio, money, week, year, networks, onMoney, refresh, showFb }) => {
  const [motto, setMotto] = useState(studio.motto || '');
  const [paAmount, setPaAmount] = useState(5000000);
  const [slotWeek, setSlotWeek] = useState<Record<string, number>>({});
  const act = (r: { success: boolean; message: string; newMoney?: number; moneyDelta?: number }) => {
    showFb(r.message);
    if (r.success && r.newMoney !== undefined) onMoney(r.newMoney);
    if (r.success && r.moneyDelta) onMoney(money + r.moneyDelta);
    refresh();
  };
  const tier = studioTierInfo(studio);
  const oh = weeklyOverhead(studio);
  const health = studioHealth(studio, money);
  const logo = LOGO_MARKS.find((l) => l.id === studio.logoMark) || LOGO_MARKS[0];

  if (section === 'dashboard') {
    const nextTier = STUDIO_TIERS[tier.tier]; // tier+1 info if exists
    const pending = studio.projects.filter((p) => p.pendingDecision).length + (studio.pendingStudioDecision ? 1 : 0);
    return (
      <div className="space-y-4 min-w-0">
        <div className={card}>
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-14 h-14 shrink-0 rounded-2xl flex items-center justify-center text-3xl border border-white/20" style={{ color: studio.logoColor, background: 'rgba(0,0,0,.6)' }}>{logo.glyph}</div>
            <div className="min-w-0">
              <p className="text-base font-black text-white break-words">{studio.name}</p>
              <p className="text-[10px] text-gray-400 break-words">{studio.motto || 'No motto yet — set one below.'}</p>
              <p className="text-[10px] font-black" style={{ color: studio.logoColor }}>{tier.name} · {tier.lot.lotName}</p>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
            {[
              ['Prestige', `${studio.prestige || 0}`], ['Studio value', short(studio.studioValue)],
              ['Overhead/wk', short(oh.total)], ['Decisions waiting', `${pending}`],
              ['Production slots', `${studio.projects.filter((p) => p.stage === 'Production').length}/${productionSlots(studio)}`],
              ['Staff', `${(studio.staff || []).length}`], ['Incubator', `${(studio.incubator || []).filter((t) => !t.poached).length}`],
              ['Debt', short(studio.debtOwed || 0)],
            ].map(([k, v]) => (
              <div key={k} className="p-2 rounded-xl bg-black/40 border border-white/10 min-w-0">
                <p className="text-[8px] uppercase font-bold text-gray-500 break-words">{k}</p>
                <p className="text-xs font-black text-white break-words">{v}</p>
              </div>
            ))}
          </div>
          {studio.bankrupt && <p className="text-[11px] font-black text-rose-300">💀 Bankrupt — creditors took the lot.</p>}
          {health.risk !== 'HEALTHY' && !studio.bankrupt && (
            <p className="text-[10px] font-bold text-amber-300 break-words">⚠️ Finance {health.risk}: commitments {short(health.commitments)}, runway ~{health.runwayWeeks} wks of overhead.</p>
          )}
          <div className="flex flex-wrap gap-1.5">
            {LOGO_MARKS.map((l) => (
              <button key={l.id} title={l.label} onClick={() => act(setStudioIdentity(studio, { logoMark: l.id }))} className={`${btn} ${studio.logoMark === l.id ? 'bg-amber-500 text-black' : 'bg-white/10 text-white'}`}>{l.glyph}</button>
            ))}
            {LOGO_COLORS.map((c) => (
              <button key={c} onClick={() => act(setStudioIdentity(studio, { logoColor: c }))} className="w-8 h-8 rounded-xl border border-white/30 cursor-pointer" style={{ background: c }} />
            ))}
          </div>
          <div className="flex gap-2 min-w-0">
            <input value={motto} onChange={(e) => setMotto(e.target.value)} placeholder="Studio motto…" className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-black/60 border border-white/20 text-white text-xs outline-none" />
            <button onClick={() => act(setStudioIdentity(studio, { motto }))} className={`${btn} bg-amber-500 text-black shrink-0`}>Set motto</button>
          </div>
          {nextTier && (
            <button onClick={() => act(expandLot(studio, money, week, year))} className={`${btn} w-full bg-sky-500 text-black`}>
              Expand lot → {nextTier.lotName} ({short(nextTier.expandCost)}, {nextTier.productionSlots} slots, {short(nextTier.weeklyOverhead)}/wk)
            </button>
          )}
          <p className="text-[9px] text-gray-500">Levels are earned: Indie → Rising Indie (2 releases, 60 prestige) → Mini-Major (6, 180) → Major (12, 420). Bigger lots then cost real money and real overhead.</p>
        </div>
        {(studio.eventLog || []).length > 0 && (
          <div className={card}>
            <h4 className="text-[10px] font-black uppercase text-gray-400">Studio wire — real events only</h4>
            {(studio.eventLog || []).slice(0, 8).map((e, i) => <p key={i} className="text-[10px] text-gray-300 break-words">{e}</p>)}
          </div>
        )}
      </div>
    );
  }

  if (section === 'board') {
    const decisions = studio.projects.filter((p) => p.pendingDecision);
    const active = studio.projects.filter((p) => p.status === 'ACTIVE');
    const done = studio.projects.filter((p) => p.status === 'COMPLETED');
    return (
      <div className="space-y-4 min-w-0">
        {studio.pendingStudioDecision && (
          <DecisionCard title={studio.pendingStudioDecision.title} body={studio.pendingStudioDecision.body}
            choices={studio.pendingStudioDecision.choices}
            onPick={(id) => act(resolveDecision(studio, null, id, money, week, year))} />
        )}
        {decisions.map((p) => (
          <DecisionCard key={p.id} title={p.pendingDecision!.title} body={p.pendingDecision!.body}
            choices={p.pendingDecision!.choices}
            onPick={(id) => act(resolveDecision(studio, p.id, id, money, week, year))} />
        ))}
        {active.length === 0 && done.length === 0 && <p className="text-center text-xs text-gray-500 py-4">No projects yet — buy a script in Launch and the board comes alive.</p>}
        {active.map((p) => <ProjectActions key={p.id} p={p} {...{ studio, money, week, year, networks, act, paAmount, setPaAmount, slotWeek, setSlotWeek }} />)}
        {done.map((p) => {
          const elig = franchiseEligibility(studio, p.id);
          return (
            <div key={p.id} className={card}>
              <p className="text-sm font-black text-white break-words">{p.title} <span className="text-[9px] text-gray-400">COMPLETED</span></p>
              <p className="text-[10px] text-gray-400 break-words">
                WW {short(p.worldwideGross || 0)} · critics {p.criticScore ?? '—'} · CinemaScore {p.cinemaScore || '—'} · rentals {short(p.rentalsEarned || 0)} · IP {short(p.ipValue || 0)}
                {p.streamingDeal ? ` · home: ${p.streamingDeal.platform}` : ''}
              </p>
              {(p.reviewQuotes || []).map((q, i) => <p key={i} className="text-[10px] text-gray-500 break-words">{q}</p>)}
              <p className={`text-[10px] font-bold ${elig.eligible ? 'text-emerald-300' : 'text-gray-500'}`}>{elig.reason}</p>
              {elig.eligible && (
                <div className="flex flex-wrap gap-2">
                  {(['SEQUEL', 'SPINOFF', 'UNIVERSE'] as const).map((k) => (
                    <button key={k} onClick={() => act(createFranchiseProject(studio, p.id, k, money, week, year))} className={`${btn} bg-purple-500 text-white`}>{k === 'SEQUEL' ? 'Sequel' : k === 'SPINOFF' ? 'Spin-off' : 'Universe chapter'}</button>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  if (section === 'slate') {
    const mine = studio.projects.filter((p) => p.status === 'ACTIVE');
    return (
      <div className="space-y-4 min-w-0">
        <div className={card}>
          <h4 className="text-[10px] font-black uppercase text-gray-400">Your slate</h4>
          {mine.length === 0 && <p className="text-[10px] text-gray-500">Nothing dated. Quiet slate, quiet calendar.</p>}
          {mine.map((p) => (
            <div key={p.id} className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-xs font-black text-white break-words">{p.title}</span>
              <span className={chip}>{p.stage}</span>
              <span className={chip}>{p.releaseWeekOfYear ? `Opens wk ${p.releaseWeekOfYear} · ${p.releaseSlot}` : 'Undated'}</span>
              {p.rivalClash && <span className="px-2 py-1 rounded-lg bg-rose-500/20 border border-rose-500/40 text-[9px] font-black text-rose-200 break-words">vs {p.rivalClash}</span>}
              <span className={chip}>Awareness {p.awareness || 0} · Buzz {p.buzz || 0}</span>
            </div>
          ))}
        </div>
        {(studio.rivals || []).map((r) => (
          <div key={r.id} className={card}>
            <p className="text-xs font-black text-white break-words">{r.name} <span className="text-[9px] text-gray-400">{r.tier.replace('_', '-')} · prestige {r.prestige} · aggression {r.aggression}</span></p>
            <div className="flex flex-wrap gap-1.5">
              {r.slate.filter((s) => s.year === year).map((s, i) => (
                <span key={i} className={chip}>Wk {s.weekOfYear}: {s.title} ({s.genre}, str {s.strength})</span>
              ))}
              {r.slate.filter((s) => s.year === year).length === 0 && <span className="text-[10px] text-gray-500">No dated rival releases this year.</span>}
            </div>
          </div>
        ))}
        <p className="text-[9px] text-gray-500">Date your films on the Projects board — same-week, same-genre clashes cut opening; counterprogramming a different genre can win the weekend.</p>
      </div>
    );
  }

  if (section === 'staff') {
    const candidates = staffCandidates(studio);
    const unknowns = incubatorCandidates(studio, week, year);
    const prod = studio.projects.filter((p) => p.status === 'ACTIVE' && (p.stage === 'Production' || p.stage === 'Development'));
    return (
      <div className="space-y-4 min-w-0">
        <div className={card}>
          <h4 className="text-[10px] font-black uppercase text-gray-400">Your staff — payroll {short(oh.payroll)}/wk</h4>
          {(studio.staff || []).length === 0 && <p className="text-[10px] text-gray-500">No staff yet. You are the whole studio — hire below.</p>}
          {(studio.staff || []).map((s) => (
            <div key={s.id} className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="text-xs font-black text-white break-words">{s.name}</span>
              <span className={chip}>{STAFF_ROLES.find((r) => r.role === s.role)?.label}</span>
              <span className={chip}>Skill {s.skill} · Loyalty {s.loyalty}</span>
              <span className={chip}>{fmt(s.weeklySalary)}/wk</span>
              <button onClick={() => act(fireStaff(studio, s.id))} className={`${btn} bg-rose-600/80 text-white`}>Release</button>
            </div>
          ))}
        </div>
        <div className={card}>
          <h4 className="text-[10px] font-black uppercase text-gray-400">Hire</h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {candidates.slice(0, 8).map((c) => (
              <div key={c.id} className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-1 min-w-0">
                <p className="text-xs font-black text-white break-words">{c.name}</p>
                <p className="text-[9px] text-gray-400 break-words">{STAFF_ROLES.find((r) => r.role === c.role)?.label} · skill {c.skill} · {fmt(c.weeklySalary)}/wk</p>
                <p className="text-[9px] text-gray-500 break-words">{STAFF_ROLES.find((r) => r.role === c.role)?.effect}</p>
                <button onClick={() => act(hireStaff(studio, c.id, week, year))} className={`${btn} bg-amber-500 text-black`}>Hire</button>
              </div>
            ))}
          </div>
        </div>
        <div className={card}>
          <h4 className="text-[10px] font-black uppercase text-gray-400">Talent incubator — sign unknowns cheap, develop, breakout (retainers {short(oh.retainers)}/wk)</h4>
          {(studio.incubator || []).filter((t) => !t.poached).map((t) => (
            <div key={t.id} className="space-y-1 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-black text-white break-words">{t.name}</span>
                <span className={chip}>{t.craft}</span><span className={chip}>Rating {t.rating}</span>
                <span className={chip}>{fmt(t.weeklyRetainer)}/wk</span>
                {t.breakout && <span className="px-2 py-1 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-[9px] font-black text-emerald-200">BREAKOUT</span>}
              </div>
              {prod.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {prod.map((p) => (
                    <button key={p.id} disabled={(p.incubatorCastIds || []).includes(t.id)}
                      onClick={() => act(attachIncubator(studio, p.id, t.id))}
                      className={`${btn} bg-sky-500/80 text-black`}>Attach to {p.title}</button>
                  ))}
                </div>
              )}
            </div>
          ))}
          {(studio.incubator || []).filter((t) => t.poached).map((t) => (
            <p key={t.id} className="text-[10px] text-rose-300 break-words">💼 {t.name} was poached.</p>
          ))}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {unknowns.slice(0, 6).map((c) => (
              <div key={c.id} className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-1 min-w-0">
                <p className="text-xs font-black text-white break-words">{c.name} <span className="text-[9px] text-gray-400">{c.craft}</span></p>
                <p className="text-[9px] text-gray-400 break-words">Now {c.rating} · scout grade: {c.scoutGrade} · {fmt(c.weeklyRetainer)}/wk</p>
                <button onClick={() => act(signIncubator(studio, c.id, week, year))} className={`${btn} bg-emerald-500 text-black`}>Sign unknown</button>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // finance
  return (
    <div className="space-y-4 min-w-0">
      <div className={card}>
        <h4 className="text-[10px] font-black uppercase text-gray-400">Studio health — {health.risk}</h4>
        <div className="grid grid-cols-2 gap-2 text-center">
          {[['Cash', short(money)], ['Commitments', short(health.commitments)], ['Debt owed', short(health.debtOwed)],
            ['Lot overhead/wk', short(oh.lot)], ['Payroll/wk', short(oh.payroll)], ['Retainers/wk', short(oh.retainers)],
            ['Runway (overhead)', `${health.runwayWeeks} wks`], ['Prestige', `${studio.prestige || 0}`]].map(([k, v]) => (
            <div key={k} className="p-2 rounded-xl bg-black/40 border border-white/10 min-w-0">
              <p className="text-[8px] uppercase font-bold text-gray-500 break-words">{k}</p>
              <p className="text-xs font-black text-white break-words">{v}</p>
            </div>
          ))}
        </div>
        <p className="text-[9px] text-gray-500 break-words">Production finance per film: equity due at greenlight, debt repaid from earnings, presales banked up front. Tax rebates are filed at wrap, audited, and paid months later — bridge against them below if cash is tight. Negative cash with studio debt for 4 straight weeks = bankruptcy.</p>
      </div>
      <div className={card}>
        <h4 className="text-[10px] font-black uppercase text-gray-400">🧾 Tax rebate claims{pendingRebates(studio) ? ` · $${pendingRebates(studio).toLocaleString()} pending` : ''}</h4>
        {!(studio.rebateClaims || []).length && <p className="text-[10px] text-gray-500">No claims yet — shoot somewhere with an incentive (Georgia/Canada/UAE 30%, UK 25% + cultural test), meet local-crew rules, and the claim files at wrap. Cash lands months later; audit can reduce or deny it.</p>}
        {(studio.rebateClaims || []).slice(0, 12).map((c) => (
          <div key={c.id} className="p-2.5 rounded-xl bg-black/40 border border-white/10 space-y-1 min-w-0">
            <p className="text-[11px] font-black text-white break-words">"{c.projectTitle}" · {c.jurisdictionName} <span className={c.status === 'PAID' ? 'text-emerald-300' : c.status === 'DENIED' || c.status === 'INELIGIBLE' ? 'text-rose-300' : 'text-sky-300'}>{c.status.replace('_', ' ')}</span></p>
            <p className="text-[10px] text-gray-400 break-words">
              {c.ratePct}% of ${c.eligibleSpend.toLocaleString()} local spend · est. ${c.estimatedAmount.toLocaleString()}
              {c.payoutAbsWeek && c.status === 'FILED' ? ` · payout wk ${((c.payoutAbsWeek - 1) % 52) + 1}/${Math.floor((c.payoutAbsWeek - 1) / 52)}` : ''}
              {c.paidAmount !== undefined ? ` · paid $${c.paidAmount.toLocaleString()}` : ''}
              {c.reasons.length ? ` · ${c.reasons.join('; ')}` : ''}
              {c.auditNote && c.status !== 'FILED' ? ` · ${c.auditNote}` : ''}
              {c.bridge ? ` · bridge owed $${c.bridge.owed.toLocaleString()}` : ''}
            </p>
            {c.status === 'FILED' && !c.bridge && (
              <button onClick={() => act(bridgeRebateClaim(studio, c.id, week, year))} className={`${btn} bg-sky-500 text-black`}>
                🌉 Bridge loan: +{fmt(bridgeQuote(c).cashNow)} now (80%, fee + 11% interest)
              </button>
            )}
          </div>
        ))}
      </div>
      <div className={card}>
        <h4 className="text-[10px] font-black uppercase text-gray-400">Ledger (latest)</h4>
        {studio.financials.length === 0 && <p className="text-[10px] text-gray-500">No transactions yet.</p>}
        {studio.financials.slice(0, 20).map((f) => (
          <div key={f.id} className="flex flex-wrap justify-between gap-2 text-[10px] min-w-0">
            <span className="text-gray-300 break-words">{f.category}{f.projectTitle ? ` · ${f.projectTitle}` : ''} <span className="text-gray-600">wk {f.week}/{f.year}</span></span>
            <span className={`font-black ${f.type === 'INCOME' ? 'text-emerald-300' : 'text-rose-300'}`}>{f.type === 'INCOME' ? '+' : '-'}{fmt(f.amount)}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const DecisionCard: React.FC<{ title: string; body: string; choices: any[]; onPick: (id: string) => void }> = ({ title, body, choices, onPick }) => (
  <div className="p-4 rounded-3xl border-2 border-amber-500/50 bg-amber-500/10 space-y-2 min-w-0">
    <p className="text-xs font-black text-amber-200 break-words">⚡ {title}</p>
    <p className="text-[10px] text-gray-300 break-words">{body}</p>
    <div className="flex flex-wrap gap-2">
      {choices.map((c) => (
        <button key={c.id} onClick={() => onPick(c.id)} className={`${btn} bg-amber-500 text-black`}>
          {c.label}{c.cost ? ` (${short(c.cost)})` : ''}
        </button>
      ))}
    </div>
  </div>
);

const ProjectActions: React.FC<any> = ({ p, studio, money, week, year, networks, act, paAmount, setPaAmount, slotWeek, setSlotWeek }) => {
  const wk = slotWeek[p.id] || p.releaseWeekOfYear || Math.min(52, week + 6);
  const clash = rivalClashFor(studio, wk, year);
  return (
    <div className={card}>
      <div className="flex flex-wrap items-center gap-2 min-w-0">
        <p className="text-sm font-black text-white break-words">{p.title}</p>
        <span className={chip}>{p.stage}</span><span className={chip}>{p.genre}</span>
        {p.franchiseKind && p.franchiseKind !== 'ORIGINAL' && <span className={chip}>{p.franchiseKind}</span>}
        {p.greenlightRisk && <span className={chip}>{p.greenlightRisk} bet</span>}
      </div>
      <p className="text-[10px] text-gray-400 break-words">
        Script estimate {p.scriptQuality}/100 · buzz {p.buzz || 0} · awareness {p.awareness || 0} · morale {p.morale ?? 70}
        {p.totalBudget ? ` · budget ${short(p.totalBudget)}` : ''}{p.paSpend ? ` · P&A spent ${short(p.paSpend)}` : ''}
        {p.testScreening ? ` · test ${p.testScreening.score} (${p.testScreening.band})` : ''}
        {p.trailerCut ? ` · ${p.trailerCut} trailer` : ''}{p.posterStyle ? ` · ${p.posterStyle} poster` : ''}
      </p>
      {p.openingTicker && (
        <div className="space-y-1">
          <p className="text-[10px] font-black text-emerald-300 break-words">Opening weekend {short(p.openingWeekend || 0)} · critics {p.criticScore} · CinemaScore {p.cinemaScore} · legs ×{p.legsMultiplier}</p>
          <div className="flex flex-wrap gap-1.5">
            {p.openingTicker.map((t: any) => <span key={t.label} className={chip}>{t.label}: {short(t.amount)}</span>)}
          </div>
          {(p.reviewQuotes || []).map((q: string, i: number) => <p key={i} className="text-[10px] text-gray-500 break-words">{q}</p>)}
        </div>
      )}
      {(p.dramaLog || []).slice(0, 2).map((d: string, i: number) => <p key={i} className="text-[9px] text-gray-500 break-words">{d}</p>)}

      {p.stage === 'Development' && (
        <div className="flex flex-wrap gap-2">
          <button onClick={() => act(rewriteScript(studio, p.id, money, week, year))} className={`${btn} bg-sky-500 text-black`}>Rewrite pass ({p.rewritePasses || 0}/5)</button>
          {(['SAFE', 'BALANCED', 'GAMBLE'] as const).map((r) => (
            <button key={r} onClick={() => act(greenlightProject(studio, p.id, r))} className={`${btn} ${p.greenlightRisk === r ? 'bg-emerald-400 text-black' : 'bg-white/10 text-white'}`}>Greenlight: {r}</button>
          ))}
          <span className="text-[9px] text-gray-500 self-center">True quality is hidden — readers call it {qualityBand(p.scriptQuality).toLowerCase()} on the estimate. Gamble amplifies both ways.</span>
        </div>
      )}

      {(p.stage === 'Production' || p.stage === 'Distribution') && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {(['TEASER', 'MAIN', 'FINAL'] as const).map((c) => (
              <button key={c} onClick={() => act(launchTrailer(studio, p.id, c, money, week, year))} className={`${btn} bg-purple-500 text-white`}>{c} trailer</button>
            ))}
            {(['ICONIC', 'ENSEMBLE', 'MINIMAL', 'EXPLOSIVE'] as const).map((s) => (
              <button key={s} onClick={() => act(releasePoster(studio, p.id, s, money, week, year))} className={`${btn} bg-white/10 text-white`}>{s} poster</button>
            ))}
            {!p.testScreening && p.stage === 'Distribution' && (
              <button onClick={() => act(runTestScreening(studio, p.id, money, week, year))} className={`${btn} bg-amber-500 text-black`}>Test screening</button>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <input type="number" min={100000} step={1000000} value={paAmount} onChange={(e) => setPaAmount(Number(e.target.value))}
              className="w-32 min-w-0 px-3 py-2 rounded-xl bg-black/60 border border-white/20 text-white text-xs outline-none" />
            <button onClick={() => act(spendPA(studio, p.id, paAmount, money, week, year))} className={`${btn} bg-emerald-500 text-black`}>Buy P&A</button>
          </div>
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <span className="text-[10px] font-bold text-gray-400">Release week</span>
            <input type="range" min={1} max={52} value={wk} onChange={(e) => setSlotWeek((s: any) => ({ ...s, [p.id]: Number(e.target.value) }))} className="flex-1 min-w-[90px] accent-amber-400" />
            <span className="text-[10px] font-black text-white">Wk {wk}</span>
            {clash && <span className="text-[9px] font-black text-rose-300 break-words">vs {clash.rival.name} “{clash.title}”</span>}
          </div>
          <div className="flex flex-wrap gap-2">
            {RELEASE_SLOTS.map((s) => (
              <button key={s.id} title={s.note} onClick={() => act(chooseReleaseDate(studio, p.id, s.id, wk, year))}
                className={`${btn} ${p.releaseSlot === s.id ? 'bg-amber-500 text-black' : 'bg-white/10 text-white'}`}>{s.label}</button>
            ))}
          </div>
        </div>
      )}

      {(p.stage === 'Distribution' || p.stage === 'Release') && !p.streamingDeal && (
        <div className="space-y-2">
          <button onClick={() => act(runStreamingAuction(studio, p.id, networks))} className={`${btn} bg-gradient-to-r from-purple-500 to-sky-500 text-black`}>
            {p.auctionBids?.length ? 'Re-run streaming auction' : 'Streaming bidding auction'}
          </button>
          {(p.auctionBids || []).slice(0, 6).map((b: any) => (
            <div key={b.platform} className="flex flex-wrap items-center gap-2 text-[10px] min-w-0">
              <span className="font-black text-white break-words">{b.platform}</span>
              <span className="text-emerald-300 font-black">{short(b.cash)}</span>
              <span className={chip}>Prestige {b.prestige}</span>
              <span className={chip}>{b.termYears}yr · mktg {short(b.marketingCommitment)}</span>
              <span className="text-gray-500 break-words">{b.note}</span>
              <button onClick={() => act(acceptAuctionBid(studio, p.id, b.platform, week, year))} className={`${btn} bg-amber-500 text-black`}>Accept</button>
            </div>
          ))}
          {(p.auctionBids || []).length > 0 && <p className="text-[9px] text-gray-500">Money vs prestige: giants pay cash, curated homes build the studio name.</p>}
        </div>
      )}
      {p.streamingDeal && <p className="text-[10px] font-bold text-sky-300 break-words">📺 Streaming home: {p.streamingDeal.platform} ({short(p.streamingDeal.cash)}, prestige {p.streamingDeal.prestige})</p>}
    </div>
  );
};
