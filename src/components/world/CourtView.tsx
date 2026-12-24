/**
 * HOLLYWOOD RISING — Court (Roadmap 4 #11) ⚖️✨
 * World → Court. NPCs sue each other and you; you sue actors, actresses,
 * directors and producers. Competitive NPC trial lawyers for hire.
 * Trials drag 1–2 weeks of jury/evidence drama. Bail, probation, jail,
 * countersuits, appeals, media — flashy black/gold.
 */
import React, { useState } from 'react';
import { useGame } from '../../context/GameContext';
import {
  loadCourtState, saveCourtState, trialLawyers, sueNpc, hireTrialLawyer,
  courtAction, takeCaseFileToCourt, COURT_ACTIONS, COURT_FAN_GATE, absWeekOf,
  CourtCase, CourtAction,
} from '../../services/courtEngine';
import { RepresentationService } from '../../services/representationService';
import { ensureLawFirm, courtReadyCases } from '../../services/lawFirmEngine';
import { ArrowLeft, Scale, Gavel, Users, Newspaper, Lock } from 'lucide-react';

const money = (n: number) => `$${Math.round(n).toLocaleString()}`;
const short = (n: number) => n >= 1e9 ? `$${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${(n / 1e6).toFixed(1)}M` : money(n);

export const CourtView: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { player, persistNow } = useGame();
  const [state, setState] = useState(() => loadCourtState());
  const [tab, setTab] = useState<'MY' | 'DOCKET' | 'LAWYERS' | 'RECORD'>('MY');
  const [feedback, setFeedback] = useState<{ text: string; isError: boolean } | null>(null);
  const absWeek = absWeekOf(player.dateWeek || 1, player.dateYear || 2026);
  const playerName = `${player.firstName} ${player.lastName}`;
  const lawyers = trialLawyers();
  const live = state.cases.filter((c) => ['FILED', 'TRIAL', 'APPEAL'].includes(c.status));
  const past = state.cases.filter((c) => !['FILED', 'TRIAL', 'APPEAL'].includes(c.status));
  let readyFiles: ReturnType<typeof courtReadyCases> = [];
  try { readyFiles = courtReadyCases(ensureLawFirm(RepresentationService.getState().lawFirm)); } catch {}

  const commit = (cost: number, msg: string) => {
    if (cost !== 0) { player.money = Math.max(0, (player.money || 0) - cost); persistNow(); }
    saveCourtState(state); setState(loadCourtState());
    setFeedback({ text: msg, isError: false });
  };
  const fail = (reason?: string) => setFeedback({ text: reason || 'Cannot do that.', isError: true });

  const doSue = () => {
    const r = sueNpc(state, absWeek, playerName, player.fans || 0, player.money || 0);
    if (!r.ok) return fail(r.reason);
    commit(r.cost, `⚖️ Lawsuit filed: ${r.courtCase!.title} — ${r.courtCase!.claim}. Hire a trial lawyer before the jury is seated.`);
  };
  const doHire = (c: CourtCase, lawyerId: string) => {
    const r = hireTrialLawyer(state, c.id, lawyerId, player.money || 0);
    if (!r.ok) return fail(r.reason);
    commit(r.cost, `🤝 ${r.lawyer!.name} (${r.lawyer!.tier}) is fighting ${c.title} for you.`);
  };
  const doAction = (c: CourtCase, action: CourtAction) => {
    const r = courtAction(state, c.id, action, absWeek, player.money || 0, player.fans || 0);
    if (!r.ok) return fail(r.reason);
    if (r.fanDelta) player.fans = Math.max(0, (player.fans || 0) + r.fanDelta);
    commit(r.cost, r.message || 'Done.');
  };
  const doTakeFile = (title: string, evidence: number, recovery: number) => {
    const r = takeCaseFileToCourt(state, absWeek, playerName, player.fans || 0, title, evidence, recovery);
    if (!r.ok) return fail(r.reason);
    commit(0, `⚖️ "${title}" is now before the court with your Law Firm evidence pack.`);
  };

  const juryBar = (c: CourtCase) => (
    <div>
      <div className="flex justify-between text-[10px] font-bold"><span className="text-rose-300">👥 Jury against you</span><span className="text-amber-200">{c.juryLean > 15 ? 'Leaning YOUR way' : c.juryLean < -15 ? 'Leaning AGAINST you' : 'Jury undecided'}</span><span className="text-emerald-300">for you</span></div>
      <div className="relative w-full bg-gray-800 h-2.5 rounded-full overflow-hidden mt-1">
        <div className="absolute inset-y-0 left-1/2 w-px bg-white/50" />
        <div className={`absolute inset-y-0 ${c.juryLean >= 0 ? 'left-1/2 bg-gradient-to-r from-amber-300 to-emerald-400' : 'right-1/2 bg-gradient-to-l from-amber-300 to-rose-500'}`} style={{ width: `${Math.abs(c.juryLean) / 2}%` }} />
      </div>
    </div>
  );

  const caseCard = (c: CourtCase) => (
    <div key={c.id} className={`p-4 rounded-3xl border backdrop-blur-md space-y-3 shadow-xl ${c.kind === 'CRIMINAL' ? 'border-rose-400/50 bg-gradient-to-b from-rose-950/60 to-black/70' : 'border-amber-400/40 bg-gradient-to-b from-amber-950/50 to-black/70'}`}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-[9px] font-black uppercase px-2 py-1 rounded-lg bg-amber-500/20 text-amber-200 border border-amber-400/40">
          {c.kind === 'CRIMINAL' ? '🚨 Criminal' : c.kind === 'PLAYER_VS_NPC' ? '⚔️ You are suing' : '⚖️ Suing you'} · {c.status}
        </span>
        <span className="text-[10px] font-black text-amber-300">{short(c.amount)} at stake</span>
      </div>
      <div>
        <h2 className="text-lg font-black text-white">{c.title}</h2>
        <p className="text-[11px] text-gray-300">{c.plaintiff} ({c.plaintiffRole}) vs {c.defendant} ({c.defendantRole}) — {c.claim}</p>
        <p className="text-[11px] text-gray-400 mt-1">
          {c.lawyerName ? `Your lawyer: ${c.lawyerName} (quality ${c.lawyerQuality})` : '⚠️ No trial lawyer hired — you are fighting weak (quality 30)'} · Theirs: {c.opponentLawyerName} ({c.opponentLawyerQuality})
        </p>
        {c.status === 'TRIAL' && <p className="text-[11px] font-black text-sky-300 mt-1">🧑‍⚖️ Trial dragging — verdict in {c.trialWeeksLeft} week(s). One courtroom move per week.</p>}
        {c.sentence && <p className="text-[12px] font-black text-amber-200 mt-1">🧑‍⚖️ {c.sentence}</p>}
      </div>
      <div className="grid grid-cols-2 gap-2 text-center">
        <div className="p-2 rounded-2xl bg-black/50 border border-emerald-400/20"><span className="text-[9px] text-gray-400 font-bold block">YOUR EVIDENCE</span><span className="font-black text-emerald-300">{c.evidenceFor}%</span></div>
        <div className="p-2 rounded-2xl bg-black/50 border border-rose-400/20"><span className="text-[9px] text-gray-400 font-bold block">THEIR EVIDENCE</span><span className="font-black text-rose-300">{c.evidenceAgainst}%</span></div>
      </div>
      {juryBar(c)}
      {c.kind === 'CRIMINAL' && !c.bailPosted && ['FILED', 'TRIAL'].includes(c.status) && (
        <button onClick={() => doAction(c, 'BAIL')} className="w-full py-2.5 rounded-2xl font-black text-xs bg-rose-500 text-white cursor-pointer hover:scale-[1.01] transition">
          🔓 Post bail {money(c.bailAmount)} — or sit in jail until verdict
        </button>
      )}
      {['FILED', 'TRIAL'].includes(c.status) && (
        <>
          <div className="grid grid-cols-3 gap-1.5">
            {COURT_ACTIONS.map((a) => (
              <button key={a.id} title={a.detail} onClick={() => doAction(c, a.id)}
                className="py-2 px-1 rounded-xl bg-white/5 border border-amber-400/25 text-[10px] font-black text-amber-100 hover:bg-amber-500/25 cursor-pointer transition">
                {a.icon} {a.label}{a.cost ? ` · ${short(a.cost)}` : ''}
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <p className="text-[10px] font-black uppercase tracking-widest text-gray-400">🤝 Hire a competitive trial lawyer</p>
            <div className="grid grid-cols-2 gap-1.5">
              {lawyers.map((l) => (
                <button key={l.id} onClick={() => doHire(c, l.id)}
                  className={`flex items-center gap-2 p-2 rounded-xl border text-left cursor-pointer transition ${c.lawyerId === l.id ? 'border-emerald-400 bg-emerald-500/15' : 'border-white/10 bg-black/40 hover:border-amber-400/50'}`}>
                  <img src={l.portrait} alt={l.name} className="w-9 h-9 rounded-full object-cover border border-amber-400/40" />
                  <span className="min-w-0">
                    <span className="block text-[11px] font-black text-white truncate">{l.name}</span>
                    <span className="block text-[9px] text-amber-200">{l.tier} · Q{l.quality} · {l.wins}W–{l.losses}L · {short(l.retainer)}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </>
      )}
      {c.status === 'VERDICT' && c.verdict === 'LOST' && !c.appealUsed && (
        <button onClick={() => doAction(c, 'APPEAL')} className="w-full py-2.5 rounded-2xl font-black text-xs bg-gradient-to-r from-amber-400 to-rose-400 text-black cursor-pointer hover:scale-[1.01] transition">
          ↩️ Appeal the verdict (one shot — hire a better lawyer first)
        </button>
      )}
      {c.notes.length > 0 && <p className="text-[10px] text-gray-400">{c.notes[c.notes.length - 1]}</p>}
    </div>
  );

  return (
    <div className="min-h-screen w-full flex flex-col p-4 select-none overflow-y-auto pb-24 space-y-4 bg-[radial-gradient(circle_at_top,rgba(245,158,11,0.35),transparent_40%),linear-gradient(180deg,#1c1917,#020617)]">
      <div className="flex items-center justify-between">
        <button onClick={onBack} className="px-4 py-2.5 rounded-2xl bg-black/60 border border-white/10 text-white text-xs font-black flex items-center gap-2 cursor-pointer"><ArrowLeft className="w-4 h-4 text-amber-300" /> World</button>
        <span className="text-xs font-black text-amber-200 bg-amber-500/15 px-3 py-1.5 rounded-xl border border-amber-400/40 flex items-center gap-1.5"><Scale className="w-4 h-4" /> Hollywood Court</span>
      </div>

      <div className="rounded-3xl p-5 border border-amber-400/50 shadow-2xl space-y-3 bg-gradient-to-br from-stone-900 via-black/80 to-amber-950/70 relative overflow-hidden">
        <div className="absolute -top-6 -right-3 text-7xl opacity-20">⚖️</div>
        <p className="text-[11px] font-black tracking-widest text-amber-300">⚖️✨ COURT — DRAMA, JURY, JAIL</p>
        <h1 className="text-2xl font-black text-white">Everybody sues everybody. 👑</h1>
        <p className="text-[12px] text-amber-100/90">
          NPCs sue each other and — once you pass {COURT_FAN_GATE.toLocaleString()} fans — they come for you every 3–4 weeks.
          You can sue actors, actresses, directors and producers. Trials drag 1–2 weeks: evidence swings, the jury leans, media watches.
          Lose a criminal case and it can mean bail, probation… or jail.
        </p>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="p-2.5 rounded-2xl bg-black/50 border border-white/10"><span className="text-[9px] text-gray-400 font-bold block">LIVE CASES</span><span className="font-black text-white text-lg">{live.length}</span></div>
          <div className="p-2.5 rounded-2xl bg-black/50 border border-white/10"><span className="text-[9px] text-gray-400 font-bold block">RECORD</span><span className="font-black text-amber-300 text-lg">{state.record.won}W–{state.record.lost}L</span></div>
          <div className="p-2.5 rounded-2xl bg-black/50 border border-white/10"><span className="text-[9px] text-gray-400 font-bold block">STATUS</span><span className="font-black text-lg text-white">{state.jailWeeksLeft > 0 ? `🔒 Jail ${state.jailWeeksLeft}wk` : state.probationWeeksLeft > 0 ? `📋 Probation ${state.probationWeeksLeft}wk` : 'Free'}</span></div>
        </div>
        {(player.fans || 0) < COURT_FAN_GATE && (
          <p className="text-[11px] text-gray-300 flex items-center gap-1.5"><Lock className="w-3.5 h-3.5 text-amber-300" /> Nobody sues a nobody — cases about you start at {COURT_FAN_GATE.toLocaleString()} fans (you: {(player.fans || 0).toLocaleString()}). The NPC docket below is already dramatic, and you can sue first.</p>
        )}
        <button onClick={doSue} className="w-full py-3 rounded-2xl font-black text-sm bg-gradient-to-r from-amber-400 via-yellow-300 to-rose-400 text-black hover:scale-[1.01] active:scale-95 transition cursor-pointer shadow-xl flex items-center justify-center gap-2">
          <Gavel className="w-4 h-4" /> SUE AN ACTOR / DIRECTOR / PRODUCER
        </button>
      </div>

      {feedback && <div className={`p-3.5 rounded-2xl border text-xs font-bold shadow-lg ${feedback.isError ? 'bg-rose-500/15 border-rose-500/40 text-rose-200' : 'bg-amber-500/15 border-amber-400/40 text-amber-100'}`}>{feedback.text}</div>}

      {readyFiles.length > 0 && (
        <div className="p-4 rounded-3xl border border-emerald-400/40 bg-emerald-950/40 space-y-2">
          <p className="text-xs font-black text-emerald-200">🗂️ Court-ready from your Law Firm ({readyFiles.length})</p>
          {readyFiles.map((f) => (
            <div key={f.id} className="flex items-center justify-between gap-2 text-xs">
              <span className="text-gray-200">{f.title} · evidence {f.evidence}%</span>
              <button onClick={() => doTakeFile(f.title, f.evidence, f.potentialRecovery)} className="px-3 py-1.5 rounded-lg bg-emerald-400 text-black font-black cursor-pointer">Take to court</button>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-1.5">
        {([['MY', `⚖️ My Cases (${live.length})`], ['DOCKET', '🧑‍⚖️ NPC Docket'], ['LAWYERS', '🤝 Trial Lawyers'], ['RECORD', '🏆 Record']] as const).map(([id, label]) => (
          <button key={id} onClick={() => setTab(id)} className={`flex-1 py-2 rounded-xl text-[10px] font-black border cursor-pointer transition ${tab === id ? 'bg-amber-400 text-black border-amber-300' : 'bg-black/50 text-gray-300 border-white/10'}`}>{label}</button>
        ))}
      </div>

      {tab === 'MY' && (
        <div className="space-y-4">
          {live.length === 0
            ? <p className="p-5 rounded-2xl border border-white/10 bg-black/30 text-center text-[11px] text-gray-300">No live cases. {(player.fans || 0) >= COURT_FAN_GATE ? 'Enjoy the quiet — fame attracts lawsuits every 3–4 weeks.' : 'Grow to 500K fans and the lawsuits will find you.'} Or sue somebody first, above.</p>
            : live.map(caseCard)}
          {past.length > 0 && <><h3 className="text-xs font-black uppercase tracking-widest text-gray-400">Past verdicts</h3>{past.slice(0, 6).map(caseCard)}</>}
        </div>
      )}

      {tab === 'DOCKET' && (
        <div className="space-y-3">
          <p className="text-[11px] text-gray-300 flex items-center gap-1.5"><Users className="w-4 h-4 text-amber-300" /> NPCs suing each other — verdicts, damages and jail, every week.</p>
          {state.docket.length === 0
            ? <p className="p-5 rounded-2xl border border-white/10 bg-black/30 text-center text-[11px] text-gray-300">Court is in recess — End Week and the docket fills with NPC drama.</p>
            : state.docket.slice(0, 10).map((c) => (
              <div key={c.id} className="p-3.5 rounded-2xl bg-black/50 border border-white/10 text-xs space-y-1">
                <p className="font-black text-white">⚖️ {c.title} <span className="text-amber-300">· {c.status}</span></p>
                <p className="text-gray-300">{c.plaintiff} ({c.plaintiffRole}) vs {c.defendant} ({c.defendantRole}) — {c.claim} · {short(c.amount)}</p>
                {c.sentence && <p className="font-black text-amber-200">🧑‍⚖️ {c.sentence}</p>}
              </div>
            ))}
          {state.headlines.length > 0 && (
            <div className="space-y-2">
              <h3 className="text-xs font-black uppercase tracking-widest text-gray-400 flex items-center gap-1.5"><Newspaper className="w-4 h-4 text-amber-300" /> Court headlines</h3>
              {state.headlines.slice(0, 10).map((h, i) => <p key={i} className="p-2.5 rounded-xl bg-black/40 border border-white/5 text-[11px] text-gray-200">{h}</p>)}
            </div>
          )}
        </div>
      )}

      {tab === 'LAWYERS' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {lawyers.map((l) => (
            <div key={l.id} className="p-4 rounded-3xl border border-amber-400/30 bg-gradient-to-b from-stone-900 to-black/70 flex gap-3">
              <img src={l.portrait} alt={l.name} className="w-16 h-16 rounded-2xl object-cover border border-amber-400/50" />
              <div className="min-w-0">
                <p className="font-black text-white">{l.name}</p>
                <p className="text-[11px] text-amber-200 font-bold">{l.tier} trial lawyer · quality {l.quality} · {l.wins}W–{l.losses}L</p>
                <p className="text-[11px] text-gray-300">{l.style}</p>
                <p className="text-[11px] text-gray-400">Retainer {money(l.retainer)} per case — hire from a live case card.</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'RECORD' && (
        <div className="p-5 rounded-3xl border border-amber-400/30 bg-black/50 space-y-2 text-xs text-gray-200">
          <p>🏆 Won {state.record.won} · Lost {state.record.lost} · Settled {state.record.settled} · Appeals won {state.record.appealsWon}</p>
          <p>🔒 Times jailed: {state.record.jailed}{state.jailWeeksLeft > 0 ? ` · currently ${state.jailWeeksLeft} week(s) left` : ''}{state.probationWeeksLeft > 0 ? ` · probation ${state.probationWeeksLeft} week(s) left` : ''}</p>
          <p>💰 Damages won {money(state.lifetimeDamagesWon)} · Damages/fines paid {money(state.lifetimeDamagesPaid)}</p>
          <p className="text-gray-400">All money moves through your bank. Verdicts are real — evidence, jury lean and lawyer quality decide them.</p>
        </div>
      )}
    </div>
  );
};
