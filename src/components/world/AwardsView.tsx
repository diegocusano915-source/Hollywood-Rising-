/**
 * HOLLYWOOD RISING - Awards Season
 * Twelve bodies, one calendar: festival jury, critics, Globes (Drama /
 * Comedy split), SAG actors, BAFTA, Spirit (indie cap), Oscars
 * (preferential Picture), Emmys (TV only), People's Choice + MTV (fan
 * vote), Breakthrough (early career, once) and Lifetime (once).
 * Nominees are the top real contenders above each body's bar — five per
 * category, never padded, and the player is never auto-nominated.
 */

import React, { useMemo, useState } from 'react';
import { useGame } from '../../context/GameContext';
import {
  ArrowLeft, Trophy, Sparkles, Crown, Calendar, Star, Megaphone, Flame,
} from 'lucide-react';
import { THEMES } from '../../theme/colors';
import {
  CEREMONY_DEFS, CAMPAIGN_ACTIONS, getRaceTracker, registerWorks,
  validateCampaign, AWARD_MOMENT_CHOICES,
} from '../../services/awardsRealisticService';
import { buildAwardWorks, playerAwardProfile } from '../../services/awardsService';
import {
  buildTrophyCabinet, buildNominationBoxes, buildSnubBoxes, buildEgot, buildAwardRecords,
} from '../../services/awardsCabinet';

interface AwardsViewProps {
  onBack: () => void;
}

export const AwardsView: React.FC<AwardsViewProps> = ({ onBack }) => {
  const {
    player, awardHistory, trophies, settings, awardsSeason, socialFollowers,
    releasedMovies, launchAwardCampaign, chooseAwardMoment,
  } = useGame();
  const theme = THEMES[settings.theme] || THEMES['Hollywood Gold'];
  const [campaignMovieId, setCampaignMovieId] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [selectedBoxId, setSelectedBoxId] = useState<string | null>(null);

  const history = awardHistory || [];
  const trophyList = trophies || [];
  const totalWins = history.filter((r) => r.isPlayerWinner).length;
  const totalNoms = history.filter((r) => r.isPlayerNominated).length;
  const years = Array.from(new Set(history.map((r) => r.year))).sort((a, b) => b - a);

  const tracker = useMemo(() => {
    const season = JSON.parse(JSON.stringify(awardsSeason));
    registerWorks(season, buildAwardWorks(player, releasedMovies, socialFollowers));
    return getRaceTracker(
      season, player.dateWeek, player.dateYear,
      playerAwardProfile(player, releasedMovies, socialFollowers),
    );
  }, [awardsSeason, player, releasedMovies, socialFollowers]);

  const campaignWork = useMemo(() => {
    const works = buildAwardWorks(player, releasedMovies, socialFollowers);
    return works.find((w) => w.id === `player_${campaignMovieId}`) || works.find((w) => w.isPlayerWork);
  }, [player, releasedMovies, socialFollowers, campaignMovieId]);

  const cabinet = useMemo(() => buildTrophyCabinet(trophyList, history), [trophyList, history]);
  const nominationBoxes = useMemo(() => buildNominationBoxes(history), [history]);
  const snubBoxes = useMemo(() => buildSnubBoxes(awardsSeason), [awardsSeason]);
  const egot = useMemo(() => buildEgot(cabinet), [cabinet]);
  const records = useMemo(
    () => buildAwardRecords(cabinet, history, awardsSeason.results),
    [cabinet, history, awardsSeason.results],
  );
  const selectedBox = cabinet.find((b) => b.id === selectedBoxId) || null;
  // War room: the next race where the player is actually ranked.
  const warRoom = useMemo(() => {
    for (const entry of tracker) {
      for (const cat of entry.categories) {
        if (cat.playerRank != null) {
          const mine = cat.nominees.find((n) => n.isPlayer) || cat.missed.find((n) => n.isPlayer);
          const rivalsAhead = cat.nominees.filter((n) => !n.isPlayer && (!mine || n.score > mine.score));
          return { entry, cat, mine, rivalsAhead };
        }
      }
    }
    return null;
  }, [tracker]);
  const campaignRecord = campaignWork ? awardsSeason.campaigns?.[campaignWork.id] : undefined;

  const pending = awardsSeason.pendingChoice && !awardsSeason.pendingChoice.resolved
    ? awardsSeason.pendingChoice : null;
  const headlines = [...(awardsSeason.headlines || [])].slice(-12).reverse();

  return (
    <div
      className="min-h-screen w-full flex flex-col p-3 sm:p-5 select-none overflow-y-auto pb-28 space-y-4"
      style={{ backgroundColor: theme.background }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={onBack}
          className="px-4 py-2.5 rounded-2xl bg-black/60 hover:bg-black/80 border border-white/10 text-white text-xs font-black flex items-center gap-2 transition-all cursor-pointer shadow-lg"
        >
          <ArrowLeft className="w-4 h-4 text-amber-400" />
          <span>Back to World</span>
        </button>
        <div className="flex items-center gap-2 text-xs font-black text-white uppercase tracking-wider">
          <Trophy className="w-5 h-5 text-amber-400" />
          <span>Awards Season</span>
        </div>
      </div>

      <div className="p-5 rounded-3xl border border-amber-500/30 bg-gradient-to-br from-amber-950/30 via-black/70 to-black/70 space-y-2">
        <h2 className="text-sm font-black uppercase tracking-wider text-amber-200 flex items-center gap-2">
          <Crown className="w-4 h-4 text-amber-400" /> A real awards season, all year
        </h2>
        <p className="text-xs text-gray-300 leading-relaxed">
          Festival jury in autumn, critics in December, then Globes, SAG, BAFTA, Spirit and the
          Oscars for last year's films — plus Emmys for TV and fan-voted People's Choice / MTV.
          Five nominees per category (5–10 for Oscar Picture), drawn only from films that actually
          released. <strong className="text-white">You are not auto-nominated</strong> — snubs are real,
          campaigns help a little and cannot buy a win, and wins move your quote, billing and offers.
        </p>
        <p className="text-[11px] text-amber-300/80">
          Week {player.dateWeek}, {player.dateYear} · {player.fans.toLocaleString()} fans ·{' '}
          {socialFollowers.toLocaleString()} social followers
          {player.quote ? ` · Quote $${player.quote.toLocaleString()}` : ''}
          {player.awardBilling ? ` · ${player.awardBilling}` : ''}
        </p>
      </div>

      {pending && (
        <div className="p-5 rounded-3xl border border-amber-400/50 bg-amber-500/10 space-y-3">
          <h3 className="text-sm font-black uppercase text-amber-200">
            {pending.kind === 'speech' ? '🎤 Your acceptance speech' : '📸 Red carpet moment'} — {pending.ceremonyName}
          </h3>
          <div className="flex flex-wrap gap-2">
            {AWARD_MOMENT_CHOICES
              .filter((c) => pending.kind === 'speech' ? !c.id.startsWith('redcarpet') : c.id.startsWith('redcarpet'))
              .map((choice) => (
                <button
                  key={choice.id}
                  onClick={() => setFeedback(chooseAwardMoment(choice.id).message)}
                  className="px-3 py-2 rounded-xl bg-amber-400 text-black text-xs font-black cursor-pointer hover:scale-105 transition-all"
                >
                  {choice.label}
                </button>
              ))}
          </div>
        </div>
      )}
      {feedback && (
        <div className="p-3.5 rounded-xl bg-amber-500/20 border border-amber-400 text-amber-200 text-xs font-bold">
          {feedback}
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="p-4 rounded-2xl bg-black/60 border border-amber-500/30">
          <span className="text-[10px] uppercase font-bold text-gray-400 block">Awards Won</span>
          <span className="text-2xl font-black text-amber-300">{player.awardsWon || 0}</span>
        </div>
        <div className="p-4 rounded-2xl bg-black/60 border border-white/10">
          <span className="text-[10px] uppercase font-bold text-gray-400 block">Recorded Wins</span>
          <span className="text-2xl font-black text-white">{totalWins}</span>
        </div>
        <div className="p-4 rounded-2xl bg-black/60 border border-white/10">
          <span className="text-[10px] uppercase font-bold text-gray-400 block">Nominations</span>
          <span className="text-2xl font-black text-white">{totalNoms}</span>
        </div>
        <div className="p-4 rounded-2xl bg-black/60 border border-white/10">
          <span className="text-[10px] uppercase font-bold text-gray-400 block">Trophies</span>
          <span className="text-2xl font-black text-white">{trophyList.length}</span>
        </div>
      </div>


      {/* Trophy Cabinet — every real win, its own box */}
      <div className="p-5 rounded-3xl border border-amber-500/30 bg-gradient-to-b from-amber-950/40 to-black/70 space-y-3">
        <h3 className="text-sm font-black uppercase text-amber-200 tracking-wider flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-400" /> Trophy Cabinet ({cabinet.length})
        </h3>
        {cabinet.length === 0 ? (
          <p className="text-xs text-gray-400">
            The shelf is empty — it fills only with real wins. Release work, earn a nomination,
            and take one home.
          </p>
        ) : (
          <>
            <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-6 gap-2">
              {cabinet.map((box) => (
                <button
                  key={box.id}
                  onClick={() => setSelectedBoxId(selectedBoxId === box.id ? null : box.id)}
                  className={`p-3 rounded-2xl border text-center cursor-pointer transition-all hover:scale-[1.03] ${
                    selectedBoxId === box.id
                      ? 'border-amber-300 bg-amber-500/20'
                      : box.major
                        ? 'border-amber-500/50 bg-amber-500/10'
                        : 'border-white/10 bg-black/40'
                  }`}
                >
                  <div className="text-2xl mb-1">{box.icon}</div>
                  <p className="text-[10px] font-black text-white leading-tight">{box.category}</p>
                  <p className="text-[9px] text-amber-300/90 leading-tight mt-0.5">{box.eventName}</p>
                  <p className="text-[9px] text-gray-400 leading-tight">{box.year} · "{box.film}"</p>
                </button>
              ))}
            </div>
            {selectedBox && (
              <div className="p-3.5 rounded-2xl bg-black/50 border border-amber-400/40">
                <p className="text-xs font-black text-amber-200">
                  {selectedBox.icon} {selectedBox.category} — {selectedBox.eventName} {selectedBox.year}
                </p>
                <p className="text-[11px] text-gray-300 mt-1">{selectedBox.story}</p>
              </div>
            )}
          </>
        )}
        {/* EGOT */}
        <div className="pt-1">
          <p className="text-[11px] font-black uppercase text-gray-300 tracking-wider mb-2">👑 EGOT Tracker</p>
          <div className="grid grid-cols-4 gap-2">
            {egot.map((leg) => (
              <div
                key={leg.letter}
                className={`p-3 rounded-2xl border text-center ${
                  leg.won ? 'border-amber-300 bg-amber-400 text-black' : 'border-white/10 bg-black/40 text-gray-400'
                }`}
              >
                <div className="text-xl font-black">{leg.won ? '●' : '○'} {leg.letter}</div>
                <p className="text-[9px] font-bold leading-tight mt-0.5">{leg.label}</p>
                <p className={`text-[8px] leading-tight mt-1 ${leg.won ? 'text-black/70' : 'text-gray-500'}`}>{leg.note}</p>
              </div>
            ))}
          </div>
        </div>
        {/* Records */}
        <div className="pt-1">
          <p className="text-[11px] font-black uppercase text-gray-300 tracking-wider mb-2">📜 Your Records</p>
          {records.totalWins === 0 && records.totalNominations === 0 ? (
            <p className="text-[11px] text-gray-500">No records yet — first nomination starts the book.</p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-[11px]">
              <div className="p-2.5 rounded-xl bg-black/40 border border-white/10">
                <span className="text-gray-500 block text-[9px] uppercase font-bold">Win conversion</span>
                <span className="text-white font-black">{records.conversionPct != null ? `${records.conversionPct}%` : '—'}</span>
                <span className="text-gray-400"> ({records.totalWins}/{records.totalNominations} noms)</span>
              </div>
              <div className="p-2.5 rounded-xl bg-black/40 border border-white/10">
                <span className="text-gray-500 block text-[9px] uppercase font-bold">Major wins</span>
                <span className="text-white font-black">{records.majorWins}</span>
                <span className="text-gray-400"> Oscar/BAFTA/Globe/SAG/Emmy</span>
              </div>
              {records.mostDecoratedFilm && (
                <div className="p-2.5 rounded-xl bg-black/40 border border-white/10">
                  <span className="text-gray-500 block text-[9px] uppercase font-bold">Most decorated film</span>
                  <span className="text-white font-black">"{records.mostDecoratedFilm.title}"</span>
                  <span className="text-gray-400"> · {records.mostDecoratedFilm.wins} win(s)</span>
                </div>
              )}
              {records.biggestYear && (
                <div className="p-2.5 rounded-xl bg-black/40 border border-white/10">
                  <span className="text-gray-500 block text-[9px] uppercase font-bold">Biggest year</span>
                  <span className="text-white font-black">{records.biggestYear.year}</span>
                  <span className="text-gray-400"> · {records.biggestYear.wins} win(s)</span>
                </div>
              )}
              {records.sweep && (
                <div className="p-2.5 rounded-xl bg-black/40 border border-amber-500/30">
                  <span className="text-gray-500 block text-[9px] uppercase font-bold">Ceremony sweep</span>
                  <span className="text-amber-200 font-black">{records.sweep.wins}× {records.sweep.eventName} {records.sweep.year}</span>
                </div>
              )}
              {records.yearsToFirstWin != null && (
                <div className="p-2.5 rounded-xl bg-black/40 border border-white/10">
                  <span className="text-gray-500 block text-[9px] uppercase font-bold">First nom → first win</span>
                  <span className="text-white font-black">{records.yearsToFirstWin} year(s)</span>
                  <span className="text-gray-400"> ({records.firstNominationYear} → {records.firstWinYear})</span>
                </div>
              )}
              {records.longestWinDroughtYears != null && records.longestWinDroughtYears > 1 && (
                <div className="p-2.5 rounded-xl bg-black/40 border border-white/10">
                  <span className="text-gray-500 block text-[9px] uppercase font-bold">Longest drought</span>
                  <span className="text-white font-black">{records.longestWinDroughtYears} years</span>
                  <span className="text-gray-400"> between wins</span>
                </div>
              )}
              {records.recordedEraTopWinner && (
                <div className="p-2.5 rounded-xl bg-black/40 border border-white/10">
                  <span className="text-gray-500 block text-[9px] uppercase font-bold">Most wins, recorded era</span>
                  <span className="text-white font-black">{records.recordedEraTopWinner.name}</span>
                  <span className="text-gray-400"> · {records.recordedEraTopWinner.wins}</span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Nomination & snub boxes */}
      {(nominationBoxes.length > 0 || snubBoxes.length > 0) && (
        <div className="p-5 rounded-3xl border border-white/10 bg-black/60 space-y-3">
          <h3 className="text-sm font-black uppercase text-gray-200 tracking-wider">🎟️ Nominations & Snubs</h3>
          {nominationBoxes.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2">
              {nominationBoxes.map((box) => (
                <div key={box.id} className="p-3 rounded-2xl bg-black/40 border border-white/10">
                  <p className="text-[10px] font-black text-white leading-tight">🎟️ {box.category}</p>
                  <p className="text-[9px] text-gray-400 leading-tight mt-0.5">{box.eventName} {box.year} · "{box.film}"</p>
                  <p className="text-[9px] text-gray-500 leading-tight mt-1">Lost to {box.winnerName}</p>
                </div>
              ))}
            </div>
          )}
          {snubBoxes.map((box) => (
            <div key={box.id} className="p-3 rounded-2xl bg-rose-950/30 border border-rose-500/30">
              <p className="text-[11px] font-black text-rose-200">
                💔 Snubbed — {box.category}, {box.ceremonyName} {box.year}
              </p>
              <p className="text-[10px] text-gray-300 mt-0.5">
                Ranked #{box.rank} ({box.score}) for "{box.film}"; last nominee scored {box.lastNomineeScore}.
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Season calendar */}
      <div className="p-5 rounded-3xl border border-white/10 bg-black/60 space-y-3">
        <h3 className="text-sm font-black uppercase text-gray-200 tracking-wider flex items-center gap-2">
          <Calendar className="w-4 h-4 text-amber-400" /> Season Calendar
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
          {tracker.map((entry) => (
            <div key={entry.def.id} className="p-3 rounded-2xl bg-black/40 border border-white/10">
              <p className="text-xs font-black text-white">{entry.def.name}</p>
              <p className="text-[10px] text-amber-300 font-bold">
                Week {entry.ceremonyWeek}, {entry.ceremonyYear} ·{' '}
                {entry.weeksAway === 0 ? 'THIS WEEK' : `in ${entry.weeksAway} week(s)`} ·{' '}
                {entry.phase === 'nominations-announced' ? 'Nominations announced' : 'Campaigning'}
              </p>
              <p className="text-[10px] text-gray-400">{entry.def.voters} · Prestige {entry.def.prestige}</p>
              <p className="text-[10px] text-gray-500">{entry.def.venue}</p>
            </div>
          ))}
        </div>
        <p className="text-[10px] text-gray-500">
          {CEREMONY_DEFS.length} ceremonies. Film bodies honour the eligibility year shown in the race
          tracker; Emmys are TV-season only; Spirit has a $30M budget cap.
        </p>
      </div>

      {/* Race tracker */}
      <div className="space-y-4">
        <h3 className="text-sm font-black uppercase text-gray-200 tracking-wider flex items-center gap-2">
          <Flame className="w-4 h-4 text-amber-400" /> Race Tracker — predictions from real scores & precursors
        </h3>
        {tracker.slice(0, 4).map((entry) => (
          <div key={entry.def.id} className="p-5 rounded-3xl border border-white/10 bg-black/60 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h4 className="text-sm font-black text-amber-200 uppercase">
                {entry.def.shortName} {entry.ceremonyYear}
              </h4>
              <span className="text-[10px] font-black text-gray-400">
                {entry.phase === 'nominations-announced' ? 'NOMINEES SET — final voting' : 'PREDICTED NOMINEES'}
              </span>
            </div>
            {entry.snubs.map((snub, i) => (
              <p key={i} className="text-[11px] text-rose-300 font-semibold">{snub.headline}</p>
            ))}
            <div className="grid md:grid-cols-2 gap-3">
              {entry.categories.map(({ category, nominees, playerRank, playerOddsPct }) => (
                <div key={category.id} className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-1.5">
                  <p className="text-[11px] font-black text-white uppercase">{category.label}</p>
                  {nominees.length === 0 && (
                    <p className="text-[11px] text-gray-500">No contender above the bar yet — category may not be awarded.</p>
                  )}
                  {nominees.map((n, i) => (
                    <div key={n.key} className={`flex items-center justify-between gap-2 text-[11px] ${n.isPlayer ? 'text-amber-300 font-black' : 'text-gray-300'}`}>
                      <span className="truncate">{i + 1}. {n.name} — "{n.title}"</span>
                      <span className="shrink-0 text-gray-400">{n.score} · {n.oddsPct}%</span>
                    </div>
                  ))}
                  {playerRank != null && (
                    <p className="text-[10px] text-amber-300/80">
                      You rank #{playerRank}{playerOddsPct != null ? ` · win odds ${playerOddsPct}%` : ' · outside the nominees right now'}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>


      {/* Campaign War Room */}
      <div className="p-5 rounded-3xl border border-rose-500/25 bg-gradient-to-br from-rose-950/25 via-black/70 to-black/70 space-y-3">
        <h3 className="text-sm font-black uppercase text-rose-200 tracking-wider flex items-center gap-2">
          <Flame className="w-4 h-4 text-rose-400" /> Campaign War Room
        </h3>
        {warRoom ? (
          <>
            <p className="text-xs text-gray-300">
              Next battle: <strong className="text-white">{warRoom.cat.category.label}</strong> at the{' '}
              <strong className="text-white">{warRoom.entry.def.shortName} {warRoom.entry.ceremonyYear}</strong>{' '}
              ({warRoom.entry.weeksAway === 0 ? 'this week' : `in ${warRoom.entry.weeksAway} week(s)`}).
              You rank <strong className="text-amber-300">#{warRoom.cat.playerRank}</strong>
              {warRoom.cat.playerOddsPct != null ? <> · win odds <strong className="text-amber-300">{warRoom.cat.playerOddsPct}%</strong></> : ' · outside the nominees right now'}.
            </p>
            {warRoom.rivalsAhead.length > 0 ? (
              <div className="space-y-1.5">
                <p className="text-[10px] font-black uppercase text-gray-400">Rivals to beat</p>
                {warRoom.rivalsAhead.map((r) => (
                  <div key={r.key} className="flex items-center justify-between gap-2 text-[11px] p-2.5 rounded-xl bg-black/40 border border-white/10">
                    <span className="text-gray-200 truncate">⚔️ {r.name} — "{r.title}"</span>
                    <span className="shrink-0 text-rose-300 font-black">
                      {r.score} · {r.oddsPct}%{warRoom.mine ? ` · +${Math.round((r.score - warRoom.mine.score) * 10) / 10} ahead` : ''}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-emerald-300 font-bold">You lead this race — defend it. Campaigns below protect the lead; over-campaigning risks backlash.</p>
            )}
            <p className="text-[10px] text-gray-400">
              Campaign spend on selected release: ${campaignRecord?.spend?.toLocaleString() || 0}
              {campaignRecord?.backlash ? ` · backlash ${campaignRecord.backlash}` : ' · no backlash'}
              {campaignRecord?.placement ? ` · placement: ${campaignRecord.placement}` : ''}
            </p>
          </>
        ) : (
          <p className="text-xs text-gray-400">
            No live race yet — release work that clears a ceremony bar and your odds, rivals and
            campaign plan appear here.
          </p>
        )}
      </div>

      {/* Campaign */}
      <div className="p-5 rounded-3xl border border-white/10 bg-black/60 space-y-3">
        <h3 className="text-sm font-black uppercase text-gray-200 tracking-wider flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-amber-400" /> Campaign
        </h3>
        {releasedMovies.length === 0 ? (
          <p className="text-xs text-gray-400">Release a film or series first — only real releases can campaign.</p>
        ) : (
          <>
            <select
              value={campaignMovieId || releasedMovies[0]?.id || ''}
              onChange={(e) => setCampaignMovieId(e.target.value)}
              className="w-full p-3 rounded-xl bg-black/60 border border-white/15 text-white text-xs font-bold"
            >
              {releasedMovies.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.movieTitle} ({m.releaseYear || '?'}){m.fycCampaignSpent ? ` · $${m.fycCampaignSpent.toLocaleString()} spent` : ''}
                </option>
              ))}
            </select>
            <div className="grid sm:grid-cols-2 gap-2">
              {CAMPAIGN_ACTIONS.map((action) => {
                const verdict = campaignWork
                  ? validateCampaign(awardsSeason, campaignWork, action.id, player.dateWeek, player.dateYear)
                  : { ok: false, reason: 'No eligible release selected.', cost: action.cost };
                const canAfford = player.money >= action.cost;
                return (
                  <div key={action.id} className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-black text-white">{action.label}</p>
                      <span className="text-[11px] font-black text-emerald-400">
                        {action.cost ? `$${action.cost.toLocaleString()}` : 'Free'}
                      </span>
                    </div>
                    <p className="text-[10px] text-gray-400">{action.description}</p>
                    <p className={`text-[10px] font-semibold ${verdict.ok ? 'text-amber-300/80' : 'text-rose-300/80'}`}>
                      {verdict.reason}
                    </p>
                    <button
                      disabled={!verdict.ok || !canAfford || !campaignWork}
                      onClick={() => {
                        if (!campaignWork) return;
                        const movieId = campaignWork.id.replace(/^player_/, '');
                        setFeedback(launchAwardCampaign(movieId, action.id).message);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-[11px] font-black uppercase cursor-pointer transition-all ${
                        verdict.ok && canAfford
                          ? 'bg-amber-400 text-black hover:scale-105'
                          : 'bg-gray-800 text-gray-500 cursor-not-allowed'
                      }`}
                    >
                      {canAfford ? 'Launch' : 'Cannot afford'}
                    </button>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Headlines */}
      {headlines.length > 0 && (
        <div className="p-5 rounded-3xl border border-white/10 bg-black/60 space-y-2">
          <h3 className="text-sm font-black uppercase text-gray-200 tracking-wider flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-amber-400" /> Awards Headlines
          </h3>
          {headlines.map((h) => (
            <p key={h.id} className="text-[11px] text-gray-300">
              <span className="text-gray-500 font-bold">W{h.week} {h.year} · </span>{h.text}
            </p>
          ))}
        </div>
      )}

      {/* Full history, every category */}
      {years.length === 0 ? (
        <div className="p-10 rounded-3xl border border-white/10 bg-black/40 text-center space-y-2">
          <Sparkles className="w-10 h-10 text-gray-600 mx-auto" />
          <h3 className="text-base font-black text-white">No Ceremony History Yet</h3>
          <p className="text-xs text-gray-400 max-w-md mx-auto">
            The season runs all year — check the calendar above for the next ceremony and release
            work to enter the race.
          </p>
        </div>
      ) : (
        <div className="space-y-5">
          {years.map((year) => {
            const yearRecords = history.filter((r) => r.year === year);
            const yearWins = yearRecords.filter((r) => r.isPlayerWinner);
            return (
              <div key={year} className="p-5 rounded-3xl border border-white/10 bg-black/60 space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h3 className="text-sm font-black uppercase tracking-wider text-amber-200 flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-amber-400" /> {year} Results
                  </h3>
                  <span className="text-[10px] font-black text-gray-400">
                    {yearWins.length} win(s) · {yearRecords.length} categories recorded
                  </span>
                </div>
                <div className="space-y-2">
                  {yearRecords.map((rec, i) => (
                    <div
                      key={rec.id || i}
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                        rec.isPlayerWinner
                          ? 'border-amber-500/50 bg-amber-500/10'
                          : rec.isPlayerNominated
                            ? 'border-white/10 bg-black/40'
                            : 'border-white/5 bg-black/30'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="text-[10px] text-gray-400 uppercase font-bold">{rec.eventName} · {rec.category}</p>
                        <p className="text-xs font-black text-white truncate">
                          {rec.isPlayerWinner ? '🏆 ' : ''}{rec.winnerName} — "{rec.winnerTitle}"
                        </p>
                        {rec.nominees && rec.nominees.length > 0 && (
                          <p className="text-[10px] text-gray-500 truncate">
                            Nominees: {rec.nominees.map((n) => n.name).join(' · ')}
                          </p>
                        )}
                      </div>
                      {rec.isPlayerWinner && <Trophy className="w-5 h-5 text-amber-400 shrink-0" />}
                      {rec.isPlayerNominated && !rec.isPlayerWinner && (
                        <span className="text-[9px] px-2 py-1 rounded-full bg-white/10 text-gray-400 font-bold uppercase shrink-0">Nominated</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
