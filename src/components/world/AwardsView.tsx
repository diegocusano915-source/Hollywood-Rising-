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

      {/* Trophies */}
      {trophyList.length > 0 && (
        <div className="p-5 rounded-3xl border border-white/10 bg-black/60 space-y-3">
          <h3 className="text-sm font-black uppercase text-gray-200 tracking-wider flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-400" /> Your Trophies ({trophyList.length})
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {trophyList.slice(0, 12).map((t) => (
              <div key={t.id} className="p-3 rounded-2xl bg-black/40 border border-amber-500/20 text-center">
                <Trophy className="w-6 h-6 text-amber-400 mx-auto mb-1" />
                <p className="text-[10px] font-black text-white leading-tight">{t.awardType}</p>
                <p className="text-[10px] text-gray-400 leading-tight">{t.category}</p>
                <p className="text-[9px] text-gray-500 mt-0.5">{t.year} · {t.movieTitle}</p>
              </div>
            ))}
          </div>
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
