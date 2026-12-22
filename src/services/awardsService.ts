/**
 * HOLLYWOOD RISING - Awards Season Adapter
 *
 * Maps the real save (player releases + NPC box-office releases with their
 * actual lead/supporting/director credits) into the pure awards engine
 * (awardsRealisticService.ts) and maps outcomes back into trophies,
 * records for EVERY category (including NPC-only ones), inbox, fame/fans,
 * quote/trust consequences and the theatrical awards bump.
 *
 * The old unified Week-52 ceremony is gone. Twelve bodies vote on their
 * own calendar with their own taste; the player is never auto-nominated
 * and no category is ever padded with an invented film.
 */

import {
  Player, ReleasedMovie, TrophyItem, AwardRecord, InboxMessage,
  AwardCeremonyResult,
} from '../types/game';
import { BoxOfficeEngineService } from './boxOfficeEngineService';
import { AWARD_ACTOR_POOL } from '../database/representationDatabase';
import {
  AwardsSeasonState, AwardWork, AwardPlayer, AwardCredit, CeremonyOutcome,
  NominationMorning, ensureAwardsState, tickAwards, validateCampaign,
  applyCampaign, campaignActionById, CEREMONY_DEFS,
} from './awardsRealisticService';

export const CEREMONIES = CEREMONY_DEFS.map((d) => ({
  name: d.name, week: d.week, trophyType: d.trophyType,
}));

const HOSTS = ['Marco Delaney', 'Tanya Brooks', 'Dexter Wilde', 'Alessandra Quinn', 'Marcus Whitfield'];

const poolByName = new Map(AWARD_ACTOR_POOL.map((a) => [a.name, a]));

function creditFor(name: string | undefined): AwardCredit | undefined {
  if (!name) return undefined;
  const pool = poolByName.get(name);
  if (!pool) return undefined; // unknown person: never invent gender/talent
  return { name: pool.name, gender: pool.gender, talent: pool.talent, avatarUrl: pool.avatarUrl };
}

export function playerAwardProfile(player: Player, releasedMovies: ReleasedMovie[], socialFollowers = 0): AwardPlayer {
  return {
    name: `${player.firstName} ${player.lastName}`,
    gender: player.gender,
    talent: player.talents?.acting || 0,
    fans: player.fans || 0,
    fameXp: player.fameXp || 0,
    socialFollowers,
    careerFilms: releasedMovies.length,
    age: player.age,
  };
}

/** Real works only: player releases + NPC releases with a release year. */
export function buildAwardWorks(
  player: Player, releasedMovies: ReleasedMovie[], socialFollowers = 0,
): AwardWork[] {
  const works: AwardWork[] = [];
  const profile = playerAwardProfile(player, releasedMovies, socialFollowers);
  const playerCredit: AwardCredit = {
    name: profile.name, gender: player.gender, talent: profile.talent,
    isPlayer: true, avatarUrl: player.avatarUrl,
    careerFilms: releasedMovies.length, fans: player.fans || 0, socialFollowers,
  };

  for (const m of releasedMovies) {
    if (!m.releaseYear) continue;
    const isTv = m.isTvSeries === true || m.category === 'TV Series';
    const isLead = m.roleType === 'Lead';
    const castNames = [...(m.cast || []), ...(m.coStarNames || [])]
      .filter((n) => n && n !== profile.name);
    const ensemble: AwardCredit[] = [
      playerCredit,
      ...castNames.map((n) => creditFor(n) || { name: n }),
    ];
    works.push({
      id: `player_${m.id}`,
      title: m.movieTitle,
      kind: isTv ? 'tv' : 'film',
      releaseYear: m.releaseYear,
      releaseWeek: m.releaseWeek,
      genres: m.genre ? [m.genre] : [],
      critic: m.criticRating ?? m.criticScore ?? 0,
      audience: m.audienceRating ?? m.audienceScore ?? 0,
      gross: m.worldwideGross || m.boxOfficeGross || 0,
      viewership: undefined, // player TV viewership is not tracked; never derived
      budget: m.budget,
      screens: m.screens,
      studio: m.studio,
      director: m.director,
      internationalShare: m.worldwideGross
        ? Math.min(1, Math.max(0, (m.internationalGross || 0) / m.worldwideGross))
        : undefined,
      lead: isLead ? playerCredit : undefined,
      supporting: isLead ? castNames.map(creditFor).filter(Boolean) as AwardCredit[] : [playerCredit],
      ensemble: ensemble.length >= 2 ? ensemble : undefined,
      isPlayerWork: true,
      playerRole: m.roleType,
      streamingRevenue: m.streamingRevenue,
    });
  }

  try {
    const boState = BoxOfficeEngineService.getState();
    for (const item of boState?.items || []) {
      if (item.isPlayerMovie || !item.releaseYear) continue; // seeds have no year: excluded
      const lead = creditFor(item.leadActor);
      const supporting = creditFor((item as any).supportingActor);
      const ensembleNames: string[] = (item as any).ensembleCast || [];
      const ensemble = ensembleNames.map(creditFor).filter(Boolean) as AwardCredit[];
      works.push({
        id: item.id,
        title: item.title,
        kind: item.type === 'Series' ? 'tv' : 'film',
        releaseYear: item.releaseYear,
        releaseWeek: item.releaseWeek,
        genres: item.genres || [],
        critic: item.criticRating ?? 0,
        audience: item.audienceRating ?? 0,
        gross: item.worldwideGross || 0,
        viewership: item.viewership,
        budget: item.budget,
        screens: (item as any).runState?.screens,
        studio: item.studio,
        director: item.director,
        internationalShare: item.worldwideGross
          ? Math.min(1, Math.max(0, (item.internationalGross || 0) / item.worldwideGross))
          : undefined,
        lead,
        supporting: supporting ? [supporting] : [],
        ensemble: ensemble.length >= 2 ? ensemble : undefined,
        isPlayerWork: false,
      });
    }
  } catch {
    // Box office state not ready yet: player works still race honestly.
  }
  return works;
}

export interface AwardsWeekInput {
  week: number;
  year: number;
  player: Player;
  releasedMovies: ReleasedMovie[];
  season: AwardsSeasonState | null | undefined;
  trophies: TrophyItem[];
  history: AwardRecord[];
  socialFollowers?: number;
}

export interface AwardsWeekResult {
  season: AwardsSeasonState;
  ceremonyData: AwardCeremonyResult | null;
  ceremonies: CeremonyOutcome[];
  nominationMornings: NominationMorning[];
  newTrophies: TrophyItem[];
  newRecords: AwardRecord[];
  newInboxMessages: InboxMessage[];
  headlines: string[];
  fameGained: number;
  fanGained: number;
  quoteDeltaPct: number;
  trustDelta: number;
  billing?: string;
  sequelLeverage: number;
  awardsWonDelta: number;
  updatedReleasedMovies: ReleasedMovie[];
  bumpWeeksByMovieId: Record<string, number>;
}

export class AwardsService {
  public static processAwardsWeek(input: AwardsWeekInput): AwardsWeekResult {
    const { week, year, player, releasedMovies } = input;
    const profile = playerAwardProfile(player, releasedMovies, input.socialFollowers || 0);
    const works = buildAwardWorks(player, releasedMovies, input.socialFollowers || 0);
    const season = ensureAwardsState(input.season, {
      playerName: profile.name,
      history: input.history,
      trophies: input.trophies,
      works,
    });
    const tick = tickAwards(season, week, year, works, profile);

    const newTrophies: TrophyItem[] = [];
    const newRecords: AwardRecord[] = [];
    const newInboxMessages: InboxMessage[] = [];
    let fameGained = 0;
    let fanGained = 0;
    let quoteDeltaPct = 0;
    let trustDelta = 0;
    let billing: string | undefined;
    let sequelLeverage = 0;
    let awardsWonDelta = 0;
    const bumpWeeksByMovieId: Record<string, number> = {};
    const updatedReleasedMovies = releasedMovies.map((m) => ({ ...m }));

    for (const morning of tick.nominationMornings) {
      if (morning.playerNominations > 0 || morning.snubs.some((s) => s.isPlayer)) {
        const playerCats = morning.categories
          .filter((c) => c.nominees.some((n) => n.isPlayer))
          .map((c) => c.label);
        const snubCats = morning.snubs.filter((s) => s.isPlayer).map((s) => s.categoryLabel);
        newInboxMessages.push({
          id: `msg_award_noms_${morning.ceremonyId}_${morning.year}`,
          category: 'AWARDS',
          sender: `${morning.ceremonyName} — Nominations`,
          senderRole: 'Awards Season',
          senderAvatar: player.avatarUrl,
          subject: playerCats.length
            ? `🎉 NOMINATED: ${morning.ceremonyName} (${playerCats.length})`
            : `💔 SNUBBED: ${morning.ceremonyName} nominations`,
          body: [
            playerCats.length ? `You are nominated for: ${playerCats.join(', ')}.` : 'You were not nominated.',
            snubCats.length ? `Snubbed in: ${snubCats.join(', ')} — the press is already calling it.` : '',
            `Ceremony in 2 weeks. Final-voting campaigning still helps a little; it cannot buy the result.`,
          ].filter(Boolean).join('\n'),
          date: `W${week}, ${year}`, dateWeek: week, dateYear: year, read: false,
        });
      }
    }

    let ceremonyData: AwardCeremonyResult | null = null;
    for (const ceremony of tick.ceremonies) {
      fameGained += ceremony.consequences.fameXp;
      fanGained += ceremony.consequences.fans;
      quoteDeltaPct += ceremony.consequences.quoteDeltaPct;
      trustDelta += ceremony.consequences.trustDelta;
      sequelLeverage += ceremony.consequences.sequelLeverage;
      if (ceremony.consequences.billing) billing = ceremony.consequences.billing;
      awardsWonDelta += ceremony.playerWins;
      for (const [workId, bump] of Object.entries(ceremony.consequences.bumpWeeksByWork)) {
        const movieId = workId.replace(/^player_/, '');
        bumpWeeksByMovieId[movieId] = Math.max(bumpWeeksByMovieId[movieId] || 0, bump);
      }

      for (const catOut of ceremony.categories) {
        if (!catOut.winner) continue;
        // History for EVERY category, NPC winners included.
        newRecords.push({
          id: `rec_${ceremony.ceremonyId}_${ceremony.year}_${catOut.categoryId}`,
          year: ceremony.year,
          eventName: ceremony.ceremonyName as AwardRecord['eventName'],
          category: catOut.label,
          winnerTitle: catOut.winner.title,
          winnerName: catOut.winner.name,
          isPlayerWinner: catOut.playerWon,
          isPlayerNominated: catOut.playerNominated,
          movieTitle: catOut.nominees.find((n) => n.isPlayer)?.title,
          nominees: catOut.nominees.map((n) => ({ title: n.title, name: n.name, isPlayer: n.isPlayer })),
        });
        if (catOut.playerWon) {
          newTrophies.push({
            id: `trophy_${ceremony.ceremonyId}_${ceremony.year}_${catOut.categoryId}`,
            awardType: ceremony.trophyType as TrophyItem['awardType'],
            category: catOut.label,
            year: ceremony.year,
            movieTitle: catOut.winner.title,
            studio: catOut.winner.studio,
            director: catOut.winner.director,
            photoUrl: player.avatarUrl,
            dateText: `Week ${ceremony.week}, ${ceremony.year} · ${ceremony.venue}`,
          });
        }
        // Per-film nomination/win counts on the player's real releases.
        const mine = catOut.nominees.find((n) => n.isPlayer);
        if (mine) {
          const idx = updatedReleasedMovies.findIndex((m) => `player_${m.id}` === mine.workId);
          if (idx >= 0) {
            updatedReleasedMovies[idx].awardsNominated =
              (updatedReleasedMovies[idx].awardsNominated || 0) + 1;
            if (catOut.playerWon) {
              updatedReleasedMovies[idx].awardsWon =
                (updatedReleasedMovies[idx].awardsWon || 0) + 1;
              const streamPct = ceremony.consequences.streamingPctByWork[mine.workId] || 0;
              if (streamPct > 0 && updatedReleasedMovies[idx].streamingRevenue) {
                updatedReleasedMovies[idx].streamingRevenue = Math.round(
                  updatedReleasedMovies[idx].streamingRevenue! * (1 + streamPct / 100));
              }
            }
          }
        }
      }

      if (ceremony.playerWins > 0 || ceremony.playerNominations > 0 || ceremony.playerSnubbed) {
        newInboxMessages.push({
          id: `msg_award_ceremony_${ceremony.ceremonyId}_${ceremony.year}`,
          category: 'AWARDS',
          sender: ceremony.ceremonyName,
          senderRole: ceremony.voters,
          senderAvatar: player.avatarUrl,
          subject: ceremony.playerWins > 0
            ? `🏆 WINNER at the ${ceremony.shortName}!`
            : ceremony.playerNominations > 0
              ? `${ceremony.shortName}: nominated, did not win`
              : `${ceremony.shortName}: the snub stands`,
          body: [
            ...ceremony.consequences.notes,
            ceremony.consequences.fanWar?.text || '',
            ceremony.consequences.rivalry?.text || '',
            ceremony.consequences.quoteDeltaPct
              ? `Your quote moves ${ceremony.consequences.quoteDeltaPct >= 0 ? '+' : ''}${ceremony.consequences.quoteDeltaPct}% — casting offers will price it in.`
              : '',
          ].filter(Boolean).join('\n'),
          date: `W${week}, ${year}`, dateWeek: week, dateYear: year, read: false,
        });
      }

      // Broadcast modal for ceremonies the player is part of, plus the
      // two biggest nights. Smaller bodies land in inbox/headlines.
      const showBroadcast = ceremony.playerNominations > 0 || ceremony.playerWins > 0 ||
        ceremony.ceremonyId === 'oscar' || ceremony.ceremonyId === 'globe';
      if (showBroadcast) {
        ceremonyData = {
          year: ceremony.year,
          eventName: ceremony.ceremonyName,
          venue: ceremony.venue,
          host: HOSTS[ceremony.year % HOSTS.length],
          categories: ceremony.categories.filter((c) => c.winner).map((c) => ({
            category: c.label,
            nominees: c.nominees.map((n) => ({
              name: n.name, movieTitle: n.title, score: n.score,
              isPlayer: n.isPlayer, avatarUrl: n.avatarUrl,
              studio: n.studio, genre: n.genre, oddsPct: n.oddsPct,
              reasons: n.reasons,
            })),
            winner: {
              name: c.winner!.name, movieTitle: c.winner!.title,
              score: c.winner!.score, isPlayer: c.winner!.isPlayer,
              avatarUrl: c.winner!.avatarUrl, studio: c.winner!.studio,
              genre: c.winner!.genre, oddsPct: c.winner!.oddsPct,
              reasons: c.winner!.reasons,
            },
            playerWon: c.playerWon,
            playerNominated: c.playerNominated,
          })),
          playerWins: ceremony.playerWins,
          playerNominations: ceremony.playerNominations,
          newTrophies,
          newRecords,
          fameGained: ceremony.consequences.fameXp,
          fanGained: ceremony.consequences.fans,
          // Estimated broadcast audience from ceremony prestige and the
          // audience the player actually brings — labelled an estimate in UI.
          viewersBase: Math.round(
            ceremony.prestige * 90000 + (player.fans || 0) * 2 + (input.socialFollowers || 0)),
          inboxMessages: newInboxMessages,
          newPlayerAwardsWon: ceremony.playerWins,
          playerEligible: ceremony.playerNominations > 0 || ceremony.playerSnubbed,
          ceremonyId: ceremony.ceremonyId,
          prestige: ceremony.prestige,
          consequenceNotes: ceremony.consequences.notes,
        };
      }
    }

    // Theatrical bump: retention-scaled in the box-office run engine
    // (awardBump lifts weekly retention ~25%). No flat dollar amount.
    if (Object.keys(bumpWeeksByMovieId).length) {
      try {
        const boState = BoxOfficeEngineService.getState();
        for (const item of boState.items || []) {
          const movieId = item.playerMovieId || item.id.replace(/^player_bo_/, '');
          const bump = bumpWeeksByMovieId[movieId];
          if (bump) {
            (item as any).awardBoostWeeks = Math.max((item as any).awardBoostWeeks || 0, bump);
            delete (item as any).awardBumpRemaining;
            if (!item.inTheaters) {
              item.inTheaters = true;
              item.movement = 'RE-ENTRY';
            }
          }
        }
        BoxOfficeEngineService.saveState(boState);
      } catch {
        // Box office state unavailable; bump simply does not apply.
      }
    }

    return {
      season: tick.state,
      ceremonyData,
      ceremonies: tick.ceremonies,
      nominationMornings: tick.nominationMornings,
      newTrophies, newRecords, newInboxMessages,
      headlines: tick.headlines.map((h) => h.text),
      fameGained, fanGained, quoteDeltaPct, trustDelta, billing,
      sequelLeverage, awardsWonDelta, updatedReleasedMovies, bumpWeeksByMovieId,
    };
  }

  /** Validate + apply a campaign action against the season state. */
  public static launchCampaign(
    season: AwardsSeasonState, player: Player, releasedMovies: ReleasedMovie[],
    movieId: string, actionId: string, socialFollowers = 0,
  ): { ok: boolean; message: string; cost: number; season: AwardsSeasonState } {
    const works = buildAwardWorks(player, releasedMovies, socialFollowers);
    const work = works.find((w) => w.id === `player_${movieId}`);
    const action = campaignActionById(actionId);
    if (!work || !action) {
      return { ok: false, message: 'That release is not on the awards ledger.', cost: 0, season };
    }
    const ensured = ensureAwardsState(season, {
      playerName: `${player.firstName} ${player.lastName}`, works,
    });
    const verdict = validateCampaign(ensured, work, actionId, player.dateWeek, player.dateYear);
    if (!verdict.ok) return { ok: false, message: verdict.reason, cost: verdict.cost, season: ensured };
    if (player.money < verdict.cost) {
      return { ok: false, message: `Insufficient funds! Need $${verdict.cost.toLocaleString()}.`, cost: verdict.cost, season: ensured };
    }
    const applied = applyCampaign(ensured, work, actionId, player.dateWeek, player.dateYear);
    return { ok: true, message: `${applied.message} ${verdict.reason}`, cost: verdict.cost, season: applied.state };
  }
}
