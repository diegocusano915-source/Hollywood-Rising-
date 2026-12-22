/**
 * HOLLYWOOD RISING - Awards Campaign Modal
 * Real campaign actions with deadlines, diminishing returns and backlash.
 * Spend helps a few points at most — it cannot buy a nomination or a win,
 * and the engine rejects actions with no eligible ceremony ahead.
 */

import React, { useMemo, useState } from 'react';
import { Award, X, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useGame } from '../../context/GameContext';
import { ReleasedMovie } from '../../types/game';
import { THEMES } from '../../theme/colors';
import { soundService } from '../../services/soundService';
import {
  CAMPAIGN_ACTIONS, campaignWindow, validateCampaign,
} from '../../services/awardsRealisticService';
import { buildAwardWorks } from '../../services/awardsService';

interface FycCampaignModalProps {
  movie: ReleasedMovie;
  onClose: () => void;
}

export const FycCampaignModal: React.FC<FycCampaignModalProps> = ({ movie, onClose }) => {
  const { player, settings, awardsSeason, socialFollowers, releasedMovies, launchAwardCampaign } = useGame();
  const theme = THEMES[settings.theme] || THEMES['Hollywood Gold'];
  const [feedback, setFeedback] = useState<string | null>(null);

  const work = useMemo(
    () => buildAwardWorks(player, releasedMovies, socialFollowers)
      .find((w) => w.id === `player_${movie.id}`),
    [player, releasedMovies, socialFollowers, movie.id],
  );
  const window_ = work ? campaignWindow(work, player.dateWeek, player.dateYear) : null;
  const record = work ? awardsSeason.campaigns[work.id] : undefined;

  const handleLaunch = (actionId: string) => {
    const res = launchAwardCampaign(movie.id, actionId);
    if (res.success) soundService.playGoldChime();
    else soundService.playClick();
    setFeedback(res.message);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
      <div
        className="w-full max-w-2xl max-h-[92vh] rounded-3xl p-6 border-2 shadow-2xl flex flex-col gap-4 overflow-y-auto"
        style={{ backgroundColor: theme.cards, borderColor: theme.borderPrimary }}
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-amber-500/20 border border-amber-400/40 text-amber-300">
              <Award className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-xl font-black text-white uppercase tracking-wider">Awards Campaign</h3>
              <p className="text-xs text-amber-300 font-semibold">
                {movie.movieTitle} · {movie.releaseYear || 'unreleased'}
                {window_
                  ? ` · Next: ${window_.def.shortName} (${window_.phase === 'nominations' ? 'nominations race' : 'final voting'})`
                  : ' · No eligible ceremony ahead'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-gray-400 hover:text-white rounded-xl bg-white/5 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {feedback && (
          <div className="p-3.5 rounded-xl bg-amber-500/20 border border-amber-400 text-amber-200 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{feedback}</span>
          </div>
        )}

        <div className="p-4 rounded-2xl bg-black/50 border border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase text-gray-400">Campaign spend so far</span>
            <h4 className="text-sm font-black text-white">
              ${(record?.spend || movie.fycCampaignSpent || 0).toLocaleString()}
              {record?.placement ? ` · Placement: ${record.placement}` : ''}
            </h4>
            {(record?.backlash || 0) > 0 && (
              <p className="text-[11px] text-rose-300 font-bold flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5" />
                Over-campaigning backlash −{record!.backlash} with voters
              </p>
            )}
          </div>
          <div className="text-right">
            <span className="text-[10px] font-bold uppercase text-gray-400">Available cash</span>
            <p className="text-sm font-black text-emerald-400">${player.money.toLocaleString()}</p>
          </div>
        </div>

        <p className="text-[11px] text-gray-400">
          Campaigning is capped at a few score points with diminishing returns — it moves a close
          race, it never buys the award. NPC studios campaign too.
        </p>

        <div className="space-y-3">
          {CAMPAIGN_ACTIONS.map((action) => {
            const verdict = work
              ? validateCampaign(awardsSeason, work, action.id, player.dateWeek, player.dateYear)
              : { ok: false, reason: 'This release is not on the awards ledger.', cost: action.cost };
            const canAfford = player.money >= action.cost;
            const enabled = verdict.ok && canAfford;
            return (
              <div
                key={action.id}
                className="p-4 rounded-2xl border border-white/10 bg-black/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <h4 className="text-sm font-bold text-white">{action.label}</h4>
                  <p className="text-xs text-gray-400 mt-0.5">{action.description}</p>
                  <p className={`text-[11px] font-semibold mt-1 ${verdict.ok ? 'text-amber-300/80' : 'text-rose-300/80'}`}>
                    {verdict.reason}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-sm font-black text-emerald-400">
                    {action.cost ? `$${action.cost.toLocaleString()}` : 'Free'}
                  </span>
                  <button
                    disabled={!enabled}
                    onClick={() => handleLaunch(action.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider cursor-pointer transition-all ${
                      enabled
                        ? 'bg-amber-400 text-black hover:scale-105 active:scale-95'
                        : 'bg-gray-800 text-gray-500 cursor-not-allowed'
                    }`}
                  >
                    {canAfford ? 'Launch' : 'No funds'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
