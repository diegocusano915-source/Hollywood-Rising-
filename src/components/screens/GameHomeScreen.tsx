/**
 * HOLLYWOOD RISING - Game Home Screen
 * Pure Grounded Dashboard with no fake stats or fake notifications.
 * Renders main screen tabs: HOME, TALENT, WORLD, NETWORK, EMPIRE, REPRESENTATION
 * Persistent Bottom Navigation Bar across all scenes.
 */

import React, { useMemo, useEffect, useRef } from 'react';
import { useGame } from '../../context/GameContext';
import {
  Film,
  Clapperboard,
  Video,
  TrendingUp,
  Mail,
  ShieldCheck,
  Heart,
  Settings,
  HelpCircle,
  Zap,
  DollarSign,
  Calendar,
  Sparkles,
  Award,
  History,
  Cake,
} from 'lucide-react';
import { THEMES } from '../../theme/colors';
import { FameService } from '../../services/fameService';
import { BottomNavigation } from '../common/BottomNavigation';
import { TalentScreen } from './TalentScreen';
import { WorldScreen } from './WorldScreen';
import { NetworkScreen } from './NetworkScreen';
import { EmpireScreen } from './EmpireScreen';
import { RepresentationScreen } from './RepresentationScreen';
import { AnimatedCounter } from '../common/AnimatedCounter';
import { seasonProgress, episodeNumber, DirectorSnapshot } from '../../services/invisibleDirector';
import { EmpireService } from '../../services/empireService';
import { spotlightChain, chainChoices } from '../../services/eventChains';
import { recentNpcLifeEvents, NPC_LIFE_KIND_META } from '../../services/npcLives';
import { INDUSTRY_GENRES, SHOCK_META, offerVolumeMultiplier, streamingIndustryMultiplier } from '../../services/industryCycles';
import { spotlightFall, fallChoices, FALL_CAUSE_META, FALL_PHASE_META } from '../../services/fallComeback';
import { recordProgress, nearestChase } from '../../services/legacyRecords';
import { challengeProgress, nextMilestone, challengeAbsWeek } from '../../services/weeklyChallenges';
import { ladderProgress, nextDoor, DOOR_CATEGORIES } from '../../services/unlockLadder';
import { MEMORY_KIND_META, memoryCounts, memoryCastingDelta } from '../../services/memoryDeeper';

export const GameHomeScreen: React.FC = () => {
  const {
    player,
    activeMainTab,
    setActiveModal,
    advanceWeek,
    inbox,
    auditions,
    bookedProjects,
    relationships,
    settings,
    saveData,
    dramaState,
    directorState,
    chooseDirector,
    addToast,
    chooseDrama,
    chainState,
    npcLivesState,
    industryState,
    fallState,
    legacyState,
    legacySnapshot,
    challengeState,
    challengeSnapshot,
    ladderState,
    memoryState,
    ladderSnapshot,
    chooseFall,
    chooseChain,
  } = useGame();

  const theme = THEMES[settings.theme] || THEMES['Hollywood Gold'];

  // Notification Center badge: unread "while you were away" + unseen live alerts

  const unreadInboxCount = inbox.filter((m) => !m.read).length;
  const activeBookingsCount = bookedProjects.length;
  const pendingAuditionsCount = auditions.length;

  // Calculate real net worth from cash
  const realNetWorth = player.money + (player.engagementRingValue || 0);

  // Compute Fame Level details
  const fameDetails = FameService.getFameLevelDetails(player.fameXp || 0);

  const scrollRef = useRef<HTMLDivElement>(null);
  useEffect(() => { scrollRef.current?.scrollTo({ top: 0 }); requestAnimationFrame(()=>scrollRef.current?.scrollTo({ top: 0 })); }, [activeMainTab]);

  const renderActiveScreen = () => {
    switch (activeMainTab) {
      case 'TALENT':
        return <TalentScreen />;
      case 'WORLD':
        return <WorldScreen />;
      case 'NETWORK':
        return <NetworkScreen />;
      case 'EMPIRE':
        return <EmpireScreen />;
      case 'REPRESENTATION':
        return <RepresentationScreen />;
      case 'HOME':
      default:
        return (
          <div
            className="w-full min-h-full flex flex-col p-4 select-none pb-10"
            style={{ backgroundColor: theme.background }}
          >
            {/* Top Status Header Bar */}
            <div
              className="rounded-2xl p-4 border flex flex-wrap items-center justify-between gap-3 shadow-xl mb-4"
              style={{
                backgroundColor: theme.headers,
                borderColor: theme.borderDark,
              }}
            >
              {/* Profile Identity */}
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-full overflow-hidden border-2 border-amber-400/60 bg-gray-900 shrink-0 shadow">
                  <img src={player.avatarUrl} alt={player.firstName} className="w-full h-full object-cover" />
                </div>
                <div>
                  <h2 className="text-sm font-black text-white flex items-center gap-1.5">
                    {player.firstName} {player.lastName}
                    {player.isUnionMember && <ShieldCheck className="w-4 h-4 text-emerald-400" />}
                  </h2>
                  <p className="text-[11px] text-amber-400 font-semibold flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    Week {player.dateWeek}, Year {player.dateYear}
                    <span className="text-gray-400">·</span>
                    <Cake className="w-3.5 h-3.5 text-pink-400" />
                    <span className="text-pink-300 font-bold">{player.age || 21} yrs</span>
                  </p>
                </div>
              </div>

              {/* Energy & Cash Counters */}
              <div className="flex items-center gap-3">
                {/* Cash */}
                <div className="px-3.5 py-1.5 rounded-xl bg-black/50 border border-emerald-500/30 flex items-center gap-1.5">
                  <DollarSign className="w-4 h-4 text-emerald-400" />
                  <div className="text-right">
                    <span className="text-[9px] text-gray-400 uppercase block font-semibold">Cash</span>
                    <AnimatedCounter value={player.money} formatting="currency" className="text-xs font-bold text-emerald-400" />
                  </div>
                </div>

                {/* Energy */}
                <div className="px-3.5 py-1.5 rounded-xl bg-black/50 border border-amber-500/30 flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-amber-400 fill-current" />
                  <div className="text-right">
                    <span className="text-[9px] text-gray-400 uppercase block font-semibold">Energy</span>
                    <span className="text-xs font-bold text-amber-300">
                      {player.energy} / {player.maxEnergy}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Action Bar (End Week) */}
            <div className="flex items-center justify-between gap-3 mb-5">
              <div className="flex items-center gap-2 text-xs">
                <span className="text-gray-400 font-semibold">Status:</span>
                <span className="font-extrabold text-amber-300 flex items-center gap-1 bg-amber-500/10 px-2.5 py-1 rounded-lg border border-amber-500/20">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  {player.isUnionMember ? 'SAG-AFTRA Member' : 'Non-Union Actor'}
                </span>
              </div>

              {/* END WEEK Action Button */}
              <button
                onClick={advanceWeek}
                className="px-5 py-2.5 rounded-2xl font-black text-xs shadow-xl transition-all flex items-center gap-2 hover:scale-105 active:scale-95 cursor-pointer"
                style={{
                  backgroundColor: theme.primary,
                  color: '#000000',
                }}
              >
                <Zap className="w-4 h-4 fill-current text-black" />
                <span>END WEEK</span>
              </button>
            </div>

            {/* Grounded Career Stats Cards */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-5">
              {/* Real Net Worth */}
              <div className="p-3.5 rounded-2xl border border-emerald-500/30 bg-black/40 backdrop-blur-md">
                <span className="text-[10px] text-gray-400 uppercase font-bold block mb-0.5">Net Worth</span>
                <AnimatedCounter value={realNetWorth} formatting="currency" className="text-base font-black text-emerald-400" />
              </div>

              {/* Verified Fans */}
              <div className="p-3.5 rounded-2xl border border-sky-500/30 bg-black/40 backdrop-blur-md">
                <span className="text-[10px] text-gray-400 uppercase font-bold block mb-0.5">Verified Fans</span>
                <AnimatedCounter value={player.fans} formatting="number" className="text-base font-black text-sky-400" />
              </div>

              {/* Filmography */}
              <div className="p-3.5 rounded-2xl border border-purple-500/30 bg-black/40 backdrop-blur-md">
                <span className="text-[10px] text-gray-400 uppercase font-bold block mb-0.5">Movies Completed</span>
                <span className="text-base font-black text-purple-400">{player.moviesCompleted} Films</span>
              </div>

              {/* Fame XP & Level Bar */}
              <div className="p-3.5 rounded-2xl border border-amber-500/30 bg-black/40 backdrop-blur-md flex flex-col justify-between">
                <div>
                  <span className="text-[10px] text-gray-400 uppercase font-bold block mb-0.5">
                    Lvl {fameDetails.level} • {fameDetails.title}
                  </span>
                  <AnimatedCounter value={player.fameXp || 0} suffix=" XP" className="text-sm font-black text-amber-300" />
                </div>
                <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden mt-2 border border-amber-500/20">
                  <div
                    className="bg-gradient-to-r from-amber-500 to-yellow-300 h-full transition-all duration-500 rounded-full"
                    style={{ width: `${Math.min(100, fameDetails.progressPct)}%` }}
                  />
                </div>
              </div>
            </div>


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

            {/* TOWN LIVES — NPCs live their own lives (Roadmap 2.4) */}
            {(() => {
              const events = recentNpcLifeEvents(npcLivesState, 5);
              const mentors = npcLivesState.mentors || [];
              const unavailable = npcLivesState.unavailable || [];
              return (
                <div className="mb-5 p-4 rounded-2xl border border-fuchsia-500/40 bg-gradient-to-b from-fuchsia-950/40 to-black/60">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold text-fuchsia-300 uppercase tracking-widest">🌆 Town Lives</h3>
                    <span className="text-[10px] font-black text-white bg-fuchsia-500/20 border border-fuchsia-500/40 px-2 py-0.5 rounded shrink-0">
                      {npcLivesState.totalEvents} LIVES LIVED
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-300 mt-1">
                    Hollywood doesn't wait for you: NPCs marry, flop, win, retire, feud, mentor and betray each other every End Week — from their real careers.
                  </p>
                  {events.length === 0 ? (
                    <p className="text-[11px] text-gray-400 mt-3">The town is quiet this week. End the week — somebody's life is about to change.</p>
                  ) : (
                    <div className="mt-3 space-y-2.5">
                      {events.map((e) => {
                        const meta = NPC_LIFE_KIND_META[e.kind];
                        return (
                          <div key={e.id} className="p-3 rounded-xl border border-white/10 bg-black/50">
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-[11px] font-bold text-white min-w-0">{meta.icon} {e.title}</p>
                              <span className="text-[9px] font-black text-fuchsia-200 bg-fuchsia-500/20 px-1.5 py-0.5 rounded shrink-0 uppercase">
                                {meta.label} · W{e.week} {e.year}
                              </span>
                            </div>
                            <p className="text-[10px] text-gray-400 mt-1">Cause: {e.cause}.</p>
                            <p className="text-[10px] text-fuchsia-100 mt-0.5">→ {e.consequence}.</p>
                            <p className="text-[10px] text-gray-500 mt-1 break-words">
                              {e.npcHandle || e.npcName}{e.otherHandle ? ` · ${e.otherHandle}` : e.otherName ? ` · ${e.otherName}` : ''}
                              {e.playerLinked && <span className="ml-2 text-amber-300 font-black">★ YOUR STORY</span>}
                            </p>
                          </div>
                        );
                      })}
                    </div>
                  )}
                  {mentors.length > 0 && (
                    <p className="text-[10px] text-emerald-200 mt-3 break-words">
                      🧭 Mentors in town: {mentors.slice(0, 3).map((m) => `${m.name} → ${m.menteeName}${m.playerLinked ? ' (you)' : ''}`).join(' · ')}
                    </p>
                  )}
                  {unavailable.length > 0 && (
                    <p className="text-[10px] text-gray-400 mt-1 break-words">
                      Off the board: {unavailable.slice(0, 3).map((u) => `${u.name} (${u.reason.toLowerCase()})`).join(' · ')}
                    </p>
                  )}
                  <p className="text-[10px] text-gray-500 mt-2">Nothing here invents your fame — player-linked lives only come from real connections: a signed agent, a booked co-star, a career that has started.</p>
                </div>
              );
            })()}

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

            {/* WEEKLY CHALLENGES + STREAKS — real goals, real deltas (Roadmap 2.9) */}
            {(() => {
              const active = challengeState.active;
              const milestone = nextMilestone(challengeState.streak);
              const last = challengeState.lastResult;
              const isCurrent = !!active && active.absWeek === challengeAbsWeek(player.dateWeek, player.dateYear);
              const rows = active ? active.challenges.map((ch) => ({ ch, p: challengeProgress(ch, challengeSnapshot) })) : [];
              const doneCount = rows.filter((r) => r.p.done).length;
              return (
                <div className="mb-5 p-4 rounded-2xl border border-orange-400/40 bg-gradient-to-b from-orange-950/40 to-black/60">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold text-orange-300 uppercase tracking-widest">🎯 Weekly Challenges</h3>
                    <span className="text-[10px] font-black text-white bg-orange-500/20 border border-orange-400/40 px-2 py-0.5 rounded shrink-0">
                      🔥 {challengeState.streak}-WEEK STREAK · BEST {challengeState.bestStreak}
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-300 mt-1">
                    {active
                      ? `${isCurrent ? `Week ${active.week} goals` : `Week ${active.week} goals close at End Week`} — ${doneCount}/${rows.length} done. Finish all ${rows.length} to grow the streak; finish ${Math.max(0, rows.length - 1)} and it holds. Progress counts only what you really do.`
                      : 'Your first three goals stage when you enter the game — starter goals you can actually finish this week.'}
                  </p>
                  <div className="mt-3 space-y-2.5">
                    {rows.map(({ ch, p: prog }) => (
                      <div key={ch.id}>
                        <div className="flex justify-between gap-2 text-[11px]">
                          <span className="font-bold text-white break-words min-w-0">{ch.icon} {ch.title}</span>
                          <span className={prog.done ? 'text-emerald-300 font-black shrink-0' : 'text-gray-400 shrink-0'}>{prog.done ? '✅ DONE' : prog.text}</span>
                        </div>
                        <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden mt-1"><div className={prog.done ? 'bg-emerald-400 h-full' : 'bg-orange-400 h-full'} style={{ width: `${prog.pct}%` }} /></div>
                        <p className="text-[10px] text-gray-500 mt-0.5 break-words">{ch.detail}</p>
                      </div>
                    ))}
                  </div>
                  <p className="text-[10px] text-orange-100 mt-3 break-words">
                    {last
                      ? `Last week: ${last.completed}/${last.total} done${last.outcome === 'streak' ? ` — streak grew to ${last.streakAfter}` : last.outcome === 'held' ? ' — streak held' : ' — streak reset'}${last.fameXpReward || last.fansReward || last.moneyReward ? ` · reward +${last.fameXpReward} XP${last.fansReward ? `, +${last.fansReward.toLocaleString()} fans` : ''}${last.moneyReward ? `, +$${last.moneyReward.toLocaleString()}` : ''}` : ''}. `
                      : 'No week judged yet — End Week scores these honestly. '}
                    {milestone ? `Next milestone: ${milestone}-week streak (${milestone - challengeState.streak} more perfect week${milestone - challengeState.streak === 1 ? '' : 's'}).` : 'Every streak milestone reached. Legend consistency.'}
                    {` Total goals completed: ${challengeState.totalCompleted}.`}
                  </p>
                </div>
              );
            })()}

            {/* UNLOCK LADDER — doors open as you rise (Roadmap 2.10) */}
            {(() => {
              const doors = ladderProgress(ladderSnapshot, ladderState);
              const openCount = doors.filter((d) => d.open).length;
              const next = nextDoor(ladderSnapshot, ladderState);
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
                  {DOOR_CATEGORIES.map((cat) => (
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

            {/* RIVAL RACE — hottest feud, always-on lanes (Roadmap 2.2) */}
            {(() => {
              let rivals: any[] = [];
              try { rivals = (EmpireService.getState(player).rivalries || []).filter((r: any) => !r.resolved); } catch { rivals = []; }
              if (!rivals.length) return null;
              const rival = [...rivals].sort((a, b) => (b.rivalryScore || 0) - (a.rivalryScore || 0))[0];
              const race = rival.race;
              const clash = race?.clash && !race.clash.resolved ? race.clash : null;
              const clashIn = clash ? Math.max(0, clash.resolveWeek - ((player.dateYear || 0) * 52 + (player.dateWeek || 0))) : null;
              return (
                <div className="mb-5 p-4 rounded-2xl border border-red-500/40 bg-gradient-to-b from-red-950/40 to-black/60">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-extrabold text-red-300 uppercase tracking-widest">🏁 Rival Race vs {rival.name}</h3>
                    <span className="text-[10px] font-black text-white bg-red-500/20 border border-red-500/40 px-2 py-0.5 rounded shrink-0 font-mono">
                      YOU {race?.pointsYou ?? 0} — {race?.pointsThem ?? 0} THEM
                    </span>
                  </div>
                  <p className="text-[11px] text-gray-300 mt-1">
                    {clash ? `${clash.sameWeekend ? '🍿' : '⚔️'} ${clash.title} — resolves in ${clashIn} week${clashIn === 1 ? '' : 's'}.` : 'Lanes score every End Week: opening, roles, brands, awards, followers.'}
                  </p>
                  <p className="text-[10px] text-gray-500 mt-1">Full race board in Empire → Rivalries (War Room). Heat {rival.rivalryScore}/100 • {rival.heatLevel}</p>
                </div>
              );
            })()}

            {/* NPC DRAMA — live arc from real game state, or nothing */}
            {dramaState.arcs.some((a) => !a.resolved) && (() => {
              const arc = dramaState.arcs.find((a) => !a.resolved)!;
              return (
                <div className="mb-5 p-4 rounded-2xl border border-red-500/40 bg-red-950/30">
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <h3 className="text-xs font-extrabold text-red-300 uppercase tracking-widest">🎭 {arc.title}</h3>
                    <span className="text-[10px] font-bold text-red-200 bg-red-500/20 px-2 py-0.5 rounded shrink-0">Week {arc.stage}/{arc.totalWeeks} · Heat {arc.heat}</span>
                  </div>
                  <p className="text-[11px] text-gray-300">{arc.cause}.</p>
                  <p className="text-[11px] text-amber-200 mt-1">⏳ {arc.cliffhanger}</p>
                  <div className="grid grid-cols-3 gap-2 mt-3">
                    {(['fans', 'industry', 'press'] as const).map((m) => (
                      <div key={m}>
                        <span className="text-[9px] uppercase font-bold text-gray-400">{m} {dramaState.meters[m]}</span>
                        <div className="w-full bg-gray-800 h-1.5 rounded-full overflow-hidden"><div className="bg-red-400 h-full" style={{ width: `${dramaState.meters[m]}%` }} /></div>
                      </div>
                    ))}
                  </div>
                  {arc.pendingChoice && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-3">
                      {arc.pendingChoice.options.map((o) => (
                        <button key={o.id} onClick={() => chooseDrama(arc.id, o.id)} className="p-2.5 rounded-xl border border-red-400/40 bg-black/50 hover:bg-red-500/20 text-left cursor-pointer">
                          <span className="text-[11px] font-bold text-white block">{o.label}</span>
                          <span className="text-[10px] text-gray-400">{o.hint}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Core Navigation Grid */}
            <div className="space-y-3 mb-6">
              <h3 className="text-xs font-extrabold text-gray-400 uppercase tracking-widest flex items-center gap-1.5">
                <Clapperboard className="w-4 h-4 text-amber-400" />
                Core Career Systems
              </h3>

              <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                {/* Career Stats Hub */}
                <button
                  onClick={() => setActiveModal('career_stats')}
                  className="p-4 rounded-xl border text-left bg-black/40 hover:bg-black/60 transition-all group border-emerald-500/30 hover:border-emerald-400 cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <TrendingUp className="w-5 h-5 text-emerald-400 group-hover:scale-110 transition-transform" />
                    <span className="text-[10px] font-bold text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded">
                      Analytics
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-white">Career Stats Hub</h4>
                  <p className="text-[10px] text-gray-400 mt-0.5">Box office, salaries & hit records</p>
                </button>

                {/* Retainer & Representation Hub */}
                <button
                  onClick={() => setActiveModal('retainer_management')}
                  className="p-4 rounded-xl border text-left bg-black/40 hover:bg-black/60 transition-all group border-amber-500/30 hover:border-amber-400 cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <ShieldCheck className="w-5 h-5 text-amber-400 group-hover:scale-110 transition-transform" />
                    <span className="text-[10px] font-bold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded">
                      7 Retainers
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-white">Retainer Hub</h4>
                  <p className="text-[10px] text-gray-400 mt-0.5">Lawyers, agents, managers & security</p>
                </button>

                {/* Photo Mode */}
                <button
                  onClick={() => setActiveModal('photo_mode')}
                  className="p-4 rounded-xl border text-left bg-black/40 hover:bg-black/60 transition-all group border-sky-500/30 hover:border-sky-400 cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <Zap className="w-5 h-5 text-sky-400 group-hover:scale-110 transition-transform" />
                    <span className="text-[10px] font-bold text-sky-300 bg-sky-500/10 px-2 py-0.5 rounded">
                      Press Card
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-white">Photo Mode</h4>
                  <p className="text-[10px] text-gray-400 mt-0.5">Red carpet & press snapshots</p>
                </button>

                {/* Completion 100% Tracker */}
                <button
                  onClick={() => setActiveModal('completion_tracker')}
                  className="p-4 rounded-xl border text-left bg-black/40 hover:bg-black/60 transition-all group border-yellow-500/30 hover:border-yellow-400 cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <Award className="w-5 h-5 text-yellow-400 group-hover:scale-110 transition-transform" />
                    <span className="text-[10px] font-bold text-yellow-300 bg-yellow-500/10 px-2 py-0.5 rounded">
                      Completion
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-white">100% Completion</h4>
                  <p className="text-[10px] text-gray-400 mt-0.5">Trophies & hidden milestones</p>
                </button>

                {/* Career Timeline */}
                <button
                  onClick={() => setActiveModal('career_timeline')}
                  className="p-4 rounded-xl border text-left bg-black/40 hover:bg-black/60 transition-all group border-purple-500/30 hover:border-purple-400 cursor-pointer col-span-2 md:col-span-1"
                >
                  <div className="flex items-center justify-between mb-2">
                    <History className="w-5 h-5 text-purple-400 group-hover:scale-110 transition-transform" />
                    <span className="text-[10px] font-bold text-purple-300 bg-purple-500/10 px-2 py-0.5 rounded">
                      Timeline
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-white">Career History</h4>
                  <p className="text-[10px] text-gray-400 mt-0.5">Permanent career events & milestones</p>
                </button>

                {/* Callboard */}
                <button
                  onClick={() => setActiveModal('callboard')}
                  className="p-4 rounded-xl border text-left bg-black/40 hover:bg-black/60 transition-all group border-white/10 hover:border-amber-400/50 cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <Film className="w-5 h-5 text-amber-400 group-hover:scale-110 transition-transform" />
                    <span className="text-[10px] font-bold text-amber-300 bg-amber-500/10 px-2 py-0.5 rounded">
                      Audition Offers
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-white">Callboard</h4>
                  <p className="text-[10px] text-gray-400 mt-0.5">Browse available movie scripts</p>
                </button>

                {/* Auditions */}
                <button
                  onClick={() => setActiveModal('auditions')}
                  className="p-4 rounded-xl border text-left bg-black/40 hover:bg-black/60 transition-all group border-white/10 hover:border-sky-400/50 cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <Video className="w-5 h-5 text-sky-400 group-hover:scale-110 transition-transform" />
                    {pendingAuditionsCount > 0 && (
                      <span className="text-[10px] font-bold text-sky-300 bg-sky-500/20 px-2 py-0.5 rounded">
                        {pendingAuditionsCount} Pending
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-bold text-white">Auditions</h4>
                  <p className="text-[10px] text-gray-400 mt-0.5">Track casting callback progress</p>
                </button>

                {/* Production Hub */}
                <button
                  onClick={() => setActiveModal('booking')}
                  className="p-4 rounded-xl border text-left bg-black/40 hover:bg-black/60 transition-all group border-white/10 hover:border-purple-400/50 cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <Clapperboard className="w-5 h-5 text-purple-400 group-hover:scale-110 transition-transform" />
                    {bookedProjects.some((b) => b.status === 'Pending Negotiation') ? (
                      <span className="text-[10px] font-black text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded border border-amber-400/50 animate-pulse">
                        {bookedProjects.filter((b) => b.status === 'Pending Negotiation').length} Greenlit Sequel
                      </span>
                    ) : activeBookingsCount > 0 ? (
                      <span className="text-[10px] font-bold text-purple-300 bg-purple-500/20 px-2 py-0.5 rounded">
                        {activeBookingsCount} Active
                      </span>
                    ) : null}
                  </div>
                  <h4 className="text-sm font-bold text-white">Production Hub</h4>
                  <p className="text-[10px] text-gray-400 mt-0.5">Active film & series productions</p>
                </button>

                {/* Releases / Box Office */}
                <button
                  onClick={() => setActiveModal('releases')}
                  className="p-4 rounded-xl border text-left bg-black/40 hover:bg-black/60 transition-all group border-white/10 hover:border-emerald-400/50 cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <TrendingUp className="w-5 h-5 text-emerald-400 group-hover:scale-110 transition-transform" />
                    <span className="text-[10px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded">
                      IMDb Career
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-white">Movie Releases</h4>
                  <p className="text-[10px] text-gray-400 mt-0.5">Box office & theater rankings</p>
                </button>

                {/* SAG-AFTRA Membership */}
                <button
                  onClick={() => setActiveModal('membership')}
                  className="p-4 rounded-xl border text-left bg-black/40 hover:bg-black/60 transition-all group border-white/10 hover:border-amber-400/50 cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <ShieldCheck className="w-5 h-5 text-amber-400 group-hover:scale-110 transition-transform" />
                    <span className="text-[10px] font-bold text-amber-300">
                      {player.leadRolesCount}/4 Leads
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-white">SAG Membership</h4>
                  <p className="text-[10px] text-gray-400 mt-0.5">Guild status ($2,000 + 4 Leads)</p>
                </button>

                {/* Relationships & Dating */}
                <button
                  onClick={() => setActiveModal('relationships')}
                  className="p-4 rounded-xl border text-left bg-black/40 hover:bg-black/60 transition-all group border-white/10 hover:border-rose-400/50 cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-2">
                    <Heart className="w-5 h-5 text-rose-400 group-hover:scale-110 transition-transform" />
                    <span className="text-[10px] font-bold text-rose-300">
                      {relationships.filter((r) => r.stage !== 'Stranger').length} Contacts
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-white">Relationships</h4>
                  <p className="text-[10px] text-gray-400 mt-0.5">Dating, gifts & marriage</p>
                </button>

                {/* Inbox */}
                <button
                  onClick={() => setActiveModal('inbox')}
                  className="p-4 rounded-xl border text-left bg-black/40 hover:bg-black/60 transition-all group border-white/10 hover:border-indigo-400/50 cursor-pointer col-span-2 md:col-span-1"
                >
                  <div className="flex items-center justify-between mb-2">
                    <Mail className="w-5 h-5 text-indigo-400 group-hover:scale-110 transition-transform" />
                    {unreadInboxCount > 0 && (
                      <span className="text-[10px] font-extrabold text-white bg-rose-500 px-2 py-0.5 rounded-full">
                        {unreadInboxCount} New
                      </span>
                    )}
                  </div>
                  <h4 className="text-sm font-bold text-white">Inbox</h4>
                  <p className="text-[10px] text-gray-400 mt-0.5">Casting, Dating & Finance</p>
                </button>
              </div>
            </div>

            {/* Quick Settings & Help Row */}
            <div className="flex items-center justify-between pt-4 border-t border-white/10 text-xs">
              <button
                onClick={() => setActiveModal('how_to_play')}
                className="text-gray-400 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <HelpCircle className="w-4 h-4 text-amber-400" />
                <span>Interactive Tutorial</span>
              </button>

              <button
                onClick={() => setActiveModal('settings')}
                className="text-gray-400 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4 text-purple-400" />
                <span>Settings & Theme Options</span>
              </button>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="h-[100dvh] w-full flex flex-col justify-between overflow-hidden" style={{ backgroundColor: theme.background }}>
      {/* Active Tab Screen Content */}
      <div id="game-scroll" ref={scrollRef} className="flex-1 w-full overflow-y-auto min-h-0">
        {renderActiveScreen()}
      </div>

      {/* Persistent Bottom Navigation Bar across all major scenes */}
      <BottomNavigation />
    </div>
  );
};
