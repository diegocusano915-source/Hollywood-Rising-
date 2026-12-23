/**
 * Roadmap 3 #2 — life systems moved off Home (Peter approved mock).
 * World: Season, Event Chains, Industry Cycles, Places, Town Memory.
 * Rep: Fall/Comeback, Legacy Records, Unlock Ladder.
 * Weekly Challenges stays on Home. Panels moved verbatim; same live state.
 */
import React from 'react';
import { useGame } from '../../context/GameContext';
import { seasonProgress, episodeNumber, DirectorSnapshot } from '../../services/invisibleDirector';
import { spotlightChain, chainChoices } from '../../services/eventChains';
import { INDUSTRY_GENRES, SHOCK_META, offerVolumeMultiplier, streamingIndustryMultiplier } from '../../services/industryCycles';
import { spotlightFall, fallChoices, FALL_CAUSE_META, FALL_PHASE_META } from '../../services/fallComeback';
import { recordProgress, nearestChase } from '../../services/legacyRecords';
import { ladderProgress, DOOR_CATEGORIES } from '../../services/unlockLadder';
import { MEMORY_KIND_META, memoryCounts, memoryCastingDelta } from '../../services/memoryDeeper';

export const SeasonPanel: React.FC = () => {
  const { player, directorState, chooseDirector, addToast } = useGame();
  return (
    <>
{/* INVISIBLE DIRECTOR — season, pressure, weekly cliffhanger pause decision */}
{(() => {
  const prog = seasonProgress({ fameXp: player.fameXp || 0 } as DirectorSnapshot);
  const cliff = directorState.cliffhanger;
  const latestMemory = directorState.memory[directorState.memory.length - 1];
  const pressureMeta = [
    ['fans', 'Fans', 'bg-sky-400'], ['industry', 'Industry', 'bg-purple-400'],
    ['press', 'Press', 'bg-red-400'], ['family', 'Family', 'bg-pink-400'],
    ['money', 'Money', 'bg-emerald-400'],
  ] as const;
  return (
    <div className="mb-5 p-4 rounded-2xl border border-amber-500/40 bg-gradient-to-b from-amber-950/40 to-black/60">
      <div className="flex items-center justify-between gap-2 mb-1">
        <h3 className="text-xs font-extrabold text-amber-300 uppercase tracking-widest">
          🎬 Season {prog.def.season} · {prog.def.title}
        </h3>
        <span className="text-[10px] font-bold text-amber-200 bg-amber-500/20 px-2 py-0.5 rounded shrink-0">
          Episode {episodeNumber(directorState, { week: player.dateWeek, year: player.dateYear })}
        </span>
      </div>
      <p className="text-[11px] text-gray-300">Goal: {prog.def.goal}</p>
      <div className="w-full bg-gray-800 h-2 rounded-full overflow-hidden mt-2 border border-amber-500/20">
        <div className="bg-gradient-to-r from-amber-500 to-yellow-300 h-full rounded-full" style={{ width: `${prog.pct}%` }} />
      </div>
      <p className="text-[10px] text-gray-400 mt-1">{prog.pct}% through the season{prog.finaleNear ? ' — FINALE NEAR' : ''} · Decisions made {directorState.decisionsMade} · ignored {directorState.decisionsIgnored}</p>
      <div className="grid grid-cols-5 gap-2 mt-3">
        {pressureMeta.map(([key, label, bar]) => (
          <div key={key}>
            <span className="text-[8px] uppercase font-bold text-gray-400 block">{label} {directorState.pressure[key]}</span>
            <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden">
              <div className={`${bar} h-full`} style={{ width: `${directorState.pressure[key]}%` }} />
            </div>
          </div>
        ))}
      </div>
      {cliff ? (
        <div className="mt-3 p-3 rounded-xl border border-red-500/40 bg-red-950/30">
          <p className="text-[10px] font-extrabold text-red-300 uppercase tracking-widest">⏸ Pause — decision waiting</p>
          <h4 className="text-sm font-bold text-white mt-1">{cliff.title}</h4>
          <p className="text-[11px] text-gray-300 mt-1">{cliff.cause}.</p>
          <p className="text-[11px] text-amber-200 mt-1">{cliff.stakes}</p>
          {cliff.memoryRef && <p className="text-[11px] text-purple-300 mt-1">🧠 Remember: {cliff.memoryRef}</p>}
          <p className="text-[10px] text-gray-400 mt-1">Decide before End Week — ending the week without choosing lets silence decide.</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-3">
            {cliff.options.map((o) => (
              <button key={o.id} onClick={() => { const r = chooseDirector(o.id); addToast('Information', '🎬 Director', r.message); }} className="p-2.5 rounded-xl border border-amber-400/40 bg-black/50 hover:bg-amber-500/20 text-left cursor-pointer">
                <span className="text-[11px] font-bold text-white block">{o.label}</span>
                <span className="text-[10px] text-gray-400">{o.hint}</span>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-[11px] text-gray-400 mt-3">Decision made. End the week — the next cliffhanger is already being staged from your real career.</p>
      )}
      {latestMemory && <p className="text-[10px] text-gray-500 mt-2">🧠 The town remembers: {latestMemory.text}</p>}
    </div>
  );
})()}
    </>
  );
};

export const EventChainsPanel: React.FC = () => {
  const { chainState, chooseChain, addToast } = useGame();
  return (
    <>
{/* EVENT CHAINS — multiweek cross-system consequences (Roadmap 2.3) */}
{(() => {
  const chain = spotlightChain(chainState);
  const activeCount = chainState.chains.filter((c) => !c.resolved).length;
  if (!chain) {
    return (
      <div className="mb-5 p-4 rounded-2xl border border-cyan-500/30 bg-gradient-to-b from-cyan-950/30 to-black/60">
        <h3 className="text-xs font-extrabold text-cyan-300 uppercase tracking-widest">⛓️ Event Chains</h3>
        <p className="text-[11px] text-gray-300 mt-1">No chain running — and that is honest. Chains start only from real events: a viral interview, an active scandal, a hot rival, a film in cinemas, a partner, a brand deal. Nothing is invented for a quiet career.</p>
        <p className="text-[10px] text-gray-500 mt-1">When one ignites it runs 4–5 weeks across systems — interview → social → brand → partner → film — with a choice each week.</p>
      </div>
    );
  }
  const stage = chain.stages[chain.stageIndex];
  return (
    <div className="mb-5 p-4 rounded-2xl border border-cyan-500/40 bg-gradient-to-b from-cyan-950/40 to-black/60">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-extrabold text-cyan-300 uppercase tracking-widest">⛓️ Event Chain</h3>
        <span className="text-[10px] font-black text-white bg-cyan-500/20 border border-cyan-500/40 px-2 py-0.5 rounded shrink-0">
          {chain.resolved ? 'RESOLVED' : `STAGE ${chain.stageIndex + 1}/${chain.stages.length}`}{activeCount > 1 ? ` · ${activeCount} ACTIVE` : ''}
        </span>
      </div>
      <h4 className="text-sm font-bold text-white mt-1">{chain.title}</h4>
      <p className="text-[11px] text-gray-300 mt-1">Cause: {chain.cause}.</p>
      <div className="flex flex-wrap gap-1 mt-2">
        {chain.domains.map((d, i) => (
          <span key={i} className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${chain.resolved || i < chain.stageIndex ? 'bg-cyan-500/30 text-cyan-100' : i === chain.stageIndex ? 'bg-amber-500/30 text-amber-100 border border-amber-400/50' : 'bg-white/5 text-gray-500'}`}>{d}{i < chain.domains.length - 1 ? ' →' : ''}</span>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3 mt-3">
        <div>
          <span className="text-[9px] uppercase font-bold text-gray-400">Heat {chain.heat}</span>
          <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden"><div className="bg-red-400 h-full" style={{ width: `${chain.heat}%` }} /></div>
        </div>
        <div>
          <span className="text-[9px] uppercase font-bold text-gray-400">Momentum {chain.momentum > 0 ? '+' : ''}{chain.momentum}</span>
          <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden"><div className={`${chain.momentum >= 0 ? 'bg-emerald-400' : 'bg-rose-500'} h-full`} style={{ width: `${Math.min(100, Math.abs(chain.momentum))}%` }} /></div>
        </div>
      </div>
      {/* Timeline */}
      <div className="mt-3 space-y-1.5">
        {chain.stages.map((st) => (
          <div key={st.index} className="flex gap-2 items-start">
            <span className={`mt-0.5 w-4 h-4 rounded-full text-[9px] font-black flex items-center justify-center shrink-0 ${st.status === 'done' ? 'bg-cyan-500 text-black' : st.status === 'current' && !chain.resolved ? 'bg-amber-400 text-black' : 'bg-gray-700 text-gray-400'}`}>{st.status === 'done' ? '✓' : st.index + 1}</span>
            <div className="min-w-0">
              <p className={`text-[11px] font-bold ${st.status === 'upcoming' ? 'text-gray-500' : 'text-white'}`}>{st.domain} · {st.title}</p>
              {st.outcome && <p className="text-[10px] text-gray-400">{st.outcome}</p>}
              {st.status === 'current' && !chain.resolved && <p className="text-[10px] text-amber-200">Next spill-over: {st.leadsTo} · decide before End Week (W{st.deadlineWeek})</p>}
            </div>
          </div>
        ))}
      </div>
      {chain.resolved ? (
        <p className="text-[11px] text-cyan-100 mt-3">{chain.outcome}</p>
      ) : stage && !stage.choiceId ? (
        <>
          <p className="text-[11px] text-gray-200 mt-3">{stage.prompt}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
            {chainChoices(stage).map((o) => (
              <button key={o.id} onClick={() => { const r = chooseChain(chain.id, o.id); addToast('Information', '⛓️ Event Chain', r.message); }} className="p-2.5 rounded-xl border border-cyan-400/40 bg-black/50 hover:bg-cyan-500/20 text-left cursor-pointer">
                <span className="text-[11px] font-bold text-white block">{o.label}</span>
                <span className="text-[10px] text-gray-400">{o.hint}</span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <p className="text-[11px] text-gray-300 mt-3">Stage decided. End the week — it spills into {stage?.leadsTo} next, with knock-on effects on fans, money, reputation and followers.</p>
      )}
      <p className="text-[10px] text-gray-500 mt-2">Chains completed {chainState.chainsCompleted} · the town remembers {chainState.memory.length} chain moment(s)</p>
    </div>
  );
})()}
    </>
  );
};

export const IndustryCyclesPanel: React.FC = () => {
  const { industryState } = useGame();
  return (
    <>
{/* INDUSTRY CYCLES — genre booms + macro shocks (Roadmap 2.5) */}
{(() => {
  const genres = [...INDUSTRY_GENRES].sort((a, b) => (industryState.genreDemand[b] ?? 100) - (industryState.genreDemand[a] ?? 100));
  return (
    <div className="mb-5 p-4 rounded-2xl border border-amber-500/40 bg-gradient-to-b from-amber-950/40 to-black/60">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-extrabold text-amber-300 uppercase tracking-widest">🌡️ Industry Cycles</h3>
        <span className="text-[10px] font-black text-white bg-amber-500/20 border border-amber-500/40 px-2 py-0.5 rounded shrink-0">
          OFFERS ×{offerVolumeMultiplier(industryState).toFixed(2)} · STREAMING ×{streamingIndustryMultiplier(industryState).toFixed(2)}
        </span>
      </div>
      <p className="text-[11px] text-gray-300 mt-1">
        Hollywood breathes: hot genres lift your casting, salaries and box office; cold ones drag. Shocks rumble two weeks before they bite — adapt or fall behind.
      </p>
      <div className="mt-3 space-y-1.5">
        {genres.map((g) => {
          const d = industryState.genreDemand[g] ?? 100;
          const prev = industryState.prevDemand[g] ?? d;
          const arrow = d > prev ? '▲' : d < prev ? '▼' : '—';
          const hot = d >= 120; const cold = d <= 80;
          return (
            <div key={g} className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-white w-16 shrink-0">{g}</span>
              <div className="flex-1 h-2 rounded bg-white/10 overflow-hidden">
                <div className={`h-full rounded ${hot ? 'bg-red-400' : cold ? 'bg-sky-400' : 'bg-amber-400'}`} style={{ width: `${Math.min(100, (d / 160) * 100)}%` }} />
              </div>
              <span className={`text-[10px] font-black w-14 text-right shrink-0 ${hot ? 'text-red-300' : cold ? 'text-sky-300' : 'text-gray-300'}`}>{arrow} {d}{hot ? ' 🔥' : cold ? ' ❄️' : ''}</span>
            </div>
          );
        })}
      </div>
      {industryState.shocks.length > 0 ? (
        <div className="mt-3 space-y-2">
          {industryState.shocks.map((sh) => {
            const meta = SHOCK_META[sh.kind];
            return (
              <div key={sh.kind} className="p-3 rounded-xl border border-white/10 bg-black/50">
                <p className="text-[11px] font-bold text-white">{meta.icon} {meta.label} — {sh.phase.toUpperCase()} · intensity {sh.intensity}/3 · {sh.weeksLeft}w left</p>
                <p className="text-[10px] text-gray-400 mt-0.5">{meta.blurb}</p>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-[10px] text-gray-500 mt-3">No macro shock right now — no streaming war, strike, recession or AI panic. That never lasts.</p>
      )}
      {industryState.events[0] && (
        <p className="text-[10px] text-amber-100 mt-2 break-words">Latest: {industryState.events[0].title} → {industryState.events[0].consequence}.</p>
      )}
    </div>
  );
})()}
    </>
  );
};

export const FallComebackPanel: React.FC = () => {
  const { fallState, chooseFall, addToast } = useGame();
  return (
    <>
{/* FALL / COMEBACK — real crash, earned redemption (Roadmap 2.7) */}
{(() => {
  const arc = spotlightFall(fallState);
  if (!arc) {
    return (
      <div className="mb-5 p-4 rounded-2xl border border-rose-500/30 bg-gradient-to-b from-rose-950/30 to-black/60">
        <h3 className="text-xs font-extrabold text-rose-300 uppercase tracking-widest">📉 Fall / Comeback</h3>
        <p className="text-[11px] text-gray-300 mt-1">No fall running — and that is honest. A fall only starts from a real flop, a real scandal, a finalized divorce or real debt, once you have a career to lose.</p>
        <p className="text-[10px] text-gray-500 mt-1">If it happens: 5 weeks — face it, rock bottom, do the work, prove it, verdict. Only real proof (a hit, an award, a viral interview, fans campaigning, debt cleared) seals the comeback. Falls survived {fallState.fallsSurvived} · Comebacks {fallState.comebacks}</p>
      </div>
    );
  }
  const meta = FALL_CAUSE_META[arc.causeKind];
  const phase = FALL_PHASE_META[arc.phase];
  const stage = arc.stages[arc.stageIndex];
  return (
    <div className="mb-5 p-4 rounded-2xl border border-rose-500/40 bg-gradient-to-b from-rose-950/40 to-black/60">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-extrabold text-rose-300 uppercase tracking-widest">{arc.title}</h3>
        <span className="text-[10px] font-black text-white bg-rose-500/20 border border-rose-500/40 px-2 py-0.5 rounded shrink-0">
          {phase.icon} {phase.label.toUpperCase()}{arc.resolved ? '' : ` · STAGE ${arc.stageIndex + 1}/${arc.stages.length}`}
        </span>
      </div>
      <p className="text-[11px] text-gray-300 mt-1">Cause: {arc.cause}. {meta.tag}</p>
      <div className="grid grid-cols-2 gap-3 mt-3">
        <div>
          <span className="text-[9px] uppercase font-bold text-gray-400">Depth {arc.depth}/100</span>
          <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden"><div className="bg-rose-400 h-full" style={{ width: `${arc.depth}%` }} /></div>
        </div>
        <div>
          <span className="text-[9px] uppercase font-bold text-gray-400">Momentum {arc.momentum > 0 ? '+' : ''}{arc.momentum}</span>
          <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden"><div className={`${arc.momentum >= 0 ? 'bg-emerald-400' : 'bg-red-500'} h-full`} style={{ width: `${Math.min(100, Math.abs(arc.momentum))}%` }} /></div>
        </div>
      </div>
      <div className="mt-3 space-y-1.5">
        {arc.stages.map((st) => (
          <div key={st.index} className="flex gap-2 items-start">
            <span className={`mt-0.5 w-4 h-4 rounded-full text-[9px] font-black flex items-center justify-center shrink-0 ${st.status === 'done' ? 'bg-rose-500 text-black' : st.status === 'current' && !arc.resolved ? 'bg-amber-400 text-black' : 'bg-gray-700 text-gray-400'}`}>{st.status === 'done' ? '✓' : st.index + 1}</span>
            <div className="min-w-0">
              <p className={`text-[11px] font-bold ${st.status === 'upcoming' ? 'text-gray-500' : 'text-white'}`}>{st.title}</p>
              {st.outcome && <p className="text-[10px] text-gray-400">{st.outcome}</p>}
            </div>
          </div>
        ))}
      </div>
      {arc.proofEvents.length > 0 && (
        <p className="text-[10px] text-emerald-200 mt-2 break-words">🌅 Proof: {arc.proofEvents.map((x) => x.split(':').slice(1).join(':')).join(' · ')}</p>
      )}
      {arc.resolved ? (
        <p className="text-[11px] text-rose-100 mt-3">{arc.outcome}</p>
      ) : stage && !stage.choiceId ? (
        <>
          <p className="text-[11px] text-gray-200 mt-3">{stage.prompt}</p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-2">
            {fallChoices(arc).map((o) => (
              <button key={o.id} onClick={() => { const r = chooseFall(o.id); addToast('Information', '📉 Fall / Comeback', r.message); }} className="p-2.5 rounded-xl border border-rose-400/40 bg-black/50 hover:bg-rose-500/20 text-left cursor-pointer">
                <span className="text-[11px] font-bold text-white block">{o.label}</span>
                <span className="text-[10px] text-gray-400">{o.hint}</span>
              </button>
            ))}
          </div>
          <p className="text-[10px] text-gray-500 mt-2">Decide before End Week — ignoring deepens the fall.</p>
        </>
      ) : (
        <p className="text-[11px] text-gray-300 mt-3">Decided. End the week — proof events (hit, award, viral interview, fan campaign) are what actually lift you out.</p>
      )}
      <p className="text-[10px] text-gray-500 mt-2">Falls survived {fallState.fallsSurvived} · Comebacks {fallState.comebacks} · Peak before the fall: {arc.peakFans.toLocaleString()} fans</p>
    </div>
  );
})()}
    </>
  );
};

export const LegacyRecordsPanel: React.FC = () => {
  const { legacyState, legacySnapshot } = useGame();
  return (
    <>
{/* LEGACY RECORDS — town records to chase (Roadmap 2.8) */}
{(() => {
  const recs = recordProgress(legacySnapshot, legacyState);
  const chase = nearestChase(legacySnapshot, legacyState);
  const brokenCount = recs.filter((r) => r.broken).length;
  return (
    <div className="mb-5 p-4 rounded-2xl border border-amber-400/40 bg-gradient-to-b from-amber-950/40 to-black/60">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-extrabold text-amber-300 uppercase tracking-widest">🏆 Legacy Records</h3>
        <span className="text-[10px] font-black text-white bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 rounded shrink-0">{brokenCount}/{recs.length} YOURS · {legacyState.legacyPoints} PTS</span>
      </div>
      <p className="text-[11px] text-gray-300 mt-1">{chase ? `Nearest chase: ${chase.def.icon} ${chase.def.label} — you ${chase.valueText}, ${chase.def.holder} ${chase.benchmarkText} (${chase.gapText}).` : 'Every record on the board is yours. Legend status.'}</p>
      <div className="mt-3 space-y-2.5">
        {recs.map((r) => (
          <div key={r.def.id}>
            <div className="flex justify-between gap-2 text-[11px]">
              <span className="font-bold text-white truncate">{r.def.icon} {r.def.label}</span>
              <span className={r.broken ? 'text-emerald-300 font-black shrink-0' : 'text-gray-400 shrink-0'}>{r.broken ? '👑 YOURS' : `${r.progressPct}%`}</span>
            </div>
            <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden mt-1"><div className={r.broken ? 'bg-emerald-400 h-full' : 'bg-amber-400 h-full'} style={{ width: `${r.progressPct}%` }} /></div>
            <p className="text-[10px] text-gray-500 mt-0.5 break-words">You: {r.valueText} · Holder: {r.def.holder} {r.benchmarkText} · {r.gapText}</p>
          </div>
        ))}
      </div>
      {legacyState.history[0] && <p className="text-[10px] text-amber-100 mt-2 break-words">Latest: {legacyState.history[0].text}</p>}
    </div>
  );
})()}
    </>
  );
};

export const UnlockLadderPanel: React.FC = () => {
  const { ladderState, ladderSnapshot } = useGame();
  return (
    <>
{/* UNLOCK LADDER — doors open as you rise (Roadmap 2.10) */}
{(() => {
  const doors = ladderProgress(ladderSnapshot, ladderState).filter((d) => d.def.category !== 'PLACES'); // Places live in World (Roadmap 3 #2)
  const openCount = doors.filter((d) => d.open).length;
  const next = doors.filter((d) => !d.open).sort((a, b) => b.pct - a.pct)[0] || null;
  return (
    <div className="mb-5 p-4 rounded-2xl border border-cyan-400/40 bg-gradient-to-b from-cyan-950/40 to-black/60">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-extrabold text-cyan-300 uppercase tracking-widest">🔓 Unlock Ladder</h3>
        <span className="text-[10px] font-black text-white bg-cyan-500/20 border border-cyan-400/40 px-2 py-0.5 rounded shrink-0">{openCount}/{doors.length} DOORS OPEN</span>
      </div>
      <p className="text-[11px] text-gray-300 mt-1">
        {next
          ? `Next door: ${next.def.icon} ${next.def.name} (${next.def.tier}) — ${next.pct}% there. Still needs: ${next.missingText}.`
          : 'Every door in town is open to you. Legend status.'}
        {' '}Locked doors show exactly what they need: fame, films, fans or cash. Open doors never close.
      </p>
      {DOOR_CATEGORIES.filter((cat) => cat.id !== 'PLACES').map((cat) => (
        <div key={cat.id} className="mt-3">
          <p className="text-[10px] font-black text-cyan-200 uppercase tracking-widest">{cat.icon} {cat.label}</p>
          <div className="mt-1.5 space-y-2">
            {doors.filter((d) => d.def.category === cat.id).map((d) => (
              <div key={d.def.id}>
                <div className="flex justify-between gap-2 text-[11px]">
                  <span className="font-bold text-white break-words min-w-0">{d.open ? '🔓' : '🔒'} {d.def.icon} {d.def.name} <span className="text-gray-500 font-semibold">· {d.def.tier}</span></span>
                  <span className={d.open ? 'text-emerald-300 font-black shrink-0' : 'text-gray-400 shrink-0'}>{d.open ? 'OPEN' : `${d.pct}%`}</span>
                </div>
                <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden mt-1"><div className={d.open ? 'bg-emerald-400 h-full' : 'bg-cyan-400 h-full'} style={{ width: `${d.pct}%` }} /></div>
                <p className="text-[10px] text-gray-500 mt-0.5 break-words">
                  {d.reqs.length ? d.reqs.map((r) => `${r.met ? '✅' : '⬜'} ${r.text}`).join(' · ') : '✅ Open to everyone'}
                  {d.open ? ` — ${d.def.blurb}` : ` — needs ${d.missingText}`}
                </p>
              </div>
            ))}
          </div>
        </div>
      ))}
      {ladderState.history[0] && <p className="text-[10px] text-cyan-100 mt-3 break-words">Latest door: {ladderState.history[0].text}</p>}
    </div>
  );
})()}
    </>
  );
};

export const TownMemoryPanel: React.FC = () => {
  const { player, memoryState } = useGame();
  return (
    <>
{/* MEMORY DEEPER — the town remembers (Roadmap 2.11) */}
{(() => {
  const counts = memoryCounts(memoryState);
  const casting = memoryCastingDelta(memoryState, player.dateWeek, player.dateYear);
  const latest = memoryState.callbacks[0];
  return (
    <div className="mb-5 p-4 rounded-2xl border border-fuchsia-400/40 bg-gradient-to-b from-fuchsia-950/40 to-black/60">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-extrabold text-fuchsia-300 uppercase tracking-widest">🧠 Town Memory</h3>
        <span className="text-[10px] font-black text-white bg-fuchsia-500/20 border border-fuchsia-400/40 px-2 py-0.5 rounded shrink-0">{memoryState.ledger.length} RECEIPTS</span>
      </div>
      <p className="text-[11px] text-gray-300 mt-1">
        {memoryState.ledger.length === 0
          ? 'Clean slate. Lies, promises, exes, enemies and debts you actually make will be remembered here — and thrown back weeks later in interviews, socials and casting rooms.'
          : 'Old choices resurface weeks later — interview traps, social receipts, casting rooms, gossip columns. Choices come back.'}
      </p>
      {counts.length > 0 && <p className="text-[10px] text-fuchsia-100 mt-2 break-words">{counts.map((c) => `${MEMORY_KIND_META[c.kind].icon} ${MEMORY_KIND_META[c.kind].label} ×${c.count}`).join(' · ')}</p>}
      <p className="text-[10px] text-gray-400 mt-1 break-words">🎬 {casting.note}</p>
      {latest && <p className="text-[10px] text-amber-200 mt-2 break-words">Latest callback ({latest.surface}): {latest.headline} — {latest.body}</p>}
      <div className="mt-2 space-y-1.5">
        {[...memoryState.ledger].slice(-6).reverse().map((m) => (
          <p key={m.key} className="text-[10px] text-gray-400 break-words">{MEMORY_KIND_META[m.kind].icon} <span className="text-gray-200 font-semibold">{m.who}</span> · W{m.week} Y{m.year} — {m.text}{m.callbacks ? ` (resurfaced ×${m.callbacks})` : ''}</p>
        ))}
      </div>
    </div>
  );
})()}
    </>
  );
};

/** Places — the PLACES doors of the Unlock Ladder, living in World. */
export const PlacesPanel: React.FC = () => {
  const { ladderState, ladderSnapshot } = useGame();
  const places = ladderProgress(ladderSnapshot, ladderState).filter((d) => d.def.category === 'PLACES');
  const openCount = places.filter((d) => d.open).length;
  return (
    <div className="mb-5 p-4 rounded-2xl border border-teal-400/40 bg-gradient-to-b from-teal-950/40 to-black/60">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-extrabold text-teal-300 uppercase tracking-widest">📍 Places</h3>
        <span className="text-[10px] font-black text-white bg-teal-500/20 border border-teal-400/40 px-2 py-0.5 rounded shrink-0">{openCount}/{places.length} OPEN TO YOU</span>
      </div>
      <p className="text-[11px] text-gray-300 mt-1">Rooms in this town open as you rise — acting cafés to the Walk of Fame. Locked places show exactly what they need; open places never close.</p>
      <div className="mt-3 space-y-2.5">
        {places.map((d) => (
          <div key={d.def.id}>
            <div className="flex justify-between gap-2 text-[11px]">
              <span className="font-bold text-white break-words min-w-0">{d.open ? '🔓' : '🔒'} {d.def.icon} {d.def.name} <span className="text-gray-500 font-semibold">· {d.def.tier}</span></span>
              <span className={d.open ? 'text-emerald-300 font-black shrink-0' : 'text-gray-400 shrink-0'}>{d.open ? 'OPEN' : `${d.pct}%`}</span>
            </div>
            <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden mt-1"><div className={d.open ? 'bg-emerald-400 h-full' : 'bg-teal-400 h-full'} style={{ width: `${d.pct}%` }} /></div>
            <p className="text-[10px] text-gray-500 mt-0.5 break-words">{d.open ? d.def.blurb : `Needs ${d.missingText} — ${d.def.blurb}`}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
