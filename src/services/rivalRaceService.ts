/**
 * HOLLYWOOD RISING — Rival Race (Roadmap 2, item 2)
 *
 * The race is ALWAYS on. Every End Week, five lanes are scored from real
 * state only — opening weekend, roles, brands, awards, followers — and the
 * lane leader banks a point. On top of that, a dated CLASH rotates through
 * the lanes every few weeks (role/brand/awards/followers), and when the
 * rival's next release lands on the same weekend your film is in cinemas,
 * the clash becomes a same-weekend opening war.
 *
 * Doctrine (Peter's rules):
 *  - No fake player data: a nobody with no film scores 0 on the opening
 *    lane and the board says so. Nothing sprouts up that did not happen.
 *  - NPCs live their own careers: the rival's lanes come from their
 *    simulated career (releases, hits, awards, followers drift weekly).
 *  - Deterministic + idempotent per absolute week; never runs on render
 *    except to READ the board. ensureRace() only initialises/migrates.
 *  - Season resets each game year; season champion is remembered forever.
 */

import { Player, ReleasedMovie } from '../types/game';
import { RivalryNPC, RivalRaceState, RivalRaceLaneKind, RivalRaceClash } from '../types/empire';
import { SocialsService } from './socialsService';
import { scaleFameXp } from './fameService';

export interface RivalRaceContext {
  releasedMovies?: ReleasedMovie[];
  activeBrandDeals?: number;
}

export const RACE_LANES: Array<{ kind: RivalRaceLaneKind; label: string; icon: string; blurb: string }> = [
  { kind: 'OPENING', label: 'Opening Weekend', icon: '🍿', blurb: 'Your latest opening vs their latest release gross' },
  { kind: 'ROLE', label: 'Roles', icon: '🎭', blurb: 'Lead roles + roles stolen, head to head' },
  { kind: 'BRAND', label: 'Brands', icon: '💼', blurb: 'Active deals + brand categories stolen' },
  { kind: 'AWARDS', label: 'Awards', icon: '🏆', blurb: 'Trophies won, career total' },
  { kind: 'FOLLOWERS', label: 'Followers', icon: '📱', blurb: 'Fans + social followers across every platform' },
];

const CLASH_ROTATION: RivalRaceLaneKind[] = ['ROLE', 'FOLLOWERS', 'BRAND', 'AWARDS', 'OPENING'];

export const raceAbsWeek = (week: number, year: number) => (year || 0) * 52 + (week || 0);

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}

function emptyLane() {
  return { pointsYou: 0, pointsThem: 0, streakYou: 0, streakThem: 0 };
}

function clashTitle(kind: RivalRaceLaneKind, rival: RivalryNPC, sameWeekend: boolean): string {
  if (sameWeekend) return `Same-Weekend Opening War vs ${rival.name}`;
  switch (kind) {
    case 'ROLE': return `Role Race vs ${rival.name} — who books the bigger lead?`;
    case 'BRAND': return `Brand War vs ${rival.name} — category exclusivity on the line`;
    case 'AWARDS': return `Awards Race vs ${rival.name} — trophy count decides`;
    case 'FOLLOWERS': return `Followers Race vs ${rival.name} — the internet picks a side`;
    default: return `Opening Weekend vs ${rival.name}`;
  }
}

/** Initialise / migrate the race on a rival. Deterministic, safe on render. */
export function ensureRace(rival: RivalryNPC, player: Player): RivalRaceState {
  const abs = raceAbsWeek(player.dateWeek || 1, player.dateYear || 2026);
  if (!rival.race) {
    const seed = hashStr(`${rival.id}:${rival.name}`);
    const kind = CLASH_ROTATION[seed % CLASH_ROTATION.length];
    rival.race = {
      seasonYear: player.dateYear || 2026,
      pointsYou: 0,
      pointsThem: 0,
      lanes: { OPENING: emptyLane(), ROLE: emptyLane(), BRAND: emptyLane(), AWARDS: emptyLane(), FOLLOWERS: emptyLane() },
      clash: {
        kind,
        title: clashTitle(kind, rival, false),
        scheduledWeek: abs,
        resolveWeek: abs + 3,
      },
      clashIndex: seed % CLASH_ROTATION.length,
      clashesWon: 0, clashesLost: 0, clashesDrawn: 0,
      history: [`🏁 The race is on: you vs ${rival.name} across opening, roles, brands, awards and followers.`],
      seasonTitlesYou: 0,
      seasonTitlesThem: 0,
    };
  }
  // Repair partial/legacy shapes without re-rolling anything.
  const r = rival.race;
  for (const { kind } of RACE_LANES) if (!r.lanes[kind]) r.lanes[kind] = emptyLane();
  r.history = Array.isArray(r.history) ? r.history : [];
  return r;
}

export interface RaceLaneReading {
  kind: RivalRaceLaneKind;
  label: string;
  icon: string;
  blurb: string;
  you: number;
  them: number;
  leader: 'you' | 'them' | 'tied';
  youNote: string;
  themNote: string;
  pointsYou: number;
  pointsThem: number;
  streakYou: number;
  streakThem: number;
}

function fmtM(n: number): string {
  if (n >= 1_000_000_000) return `$${(n / 1_000_000_000).toFixed(2)}B`;
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${Math.round(n / 1_000)}K`;
  return `$${Math.round(n)}`;
}
function fmtN(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(1)}K`;
  return `${Math.round(n)}`;
}

function playerFollowers(): number {
  try {
    const soc = SocialsService.getState();
    return Object.values(soc?.followers || {}).reduce((a, b) => a + (b || 0), 0);
  } catch {
    return 0;
  }
}

/**
 * Read the five lanes from REAL state. Pure read — safe on render.
 * Caller should ensureRivalry14() first so power/careerSim exist.
 */
export function getRaceLanes(
  player: Player,
  rival: RivalryNPC,
  ctx: RivalRaceContext = {}
): RaceLaneReading[] {
  const race = ensureRace(rival, player);
  const rp = rival.power;
  const sim = rival.careerSim;
  const movies = ctx.releasedMovies || [];
  const latest = [...movies].sort(
    (a, b) =>
      raceAbsWeek(b.releaseWeek || 0, b.releaseYear || 0) - raceAbsWeek(a.releaseWeek || 0, a.releaseYear || 0)
  )[0];
  const inCinemas = movies.find((m) => m.inCinemas);

  const raw: Record<RivalRaceLaneKind, { you: number; them: number; youNote: string; themNote: string }> = {
    OPENING: {
      you: latest?.openingWeekendGross || 0,
      them: sim?.lastFilmGross || 0,
      youNote: latest
        ? `"${latest.movieTitle}" opened ${fmtM(latest.openingWeekendGross || 0)}${inCinemas ? ' • in cinemas now' : ''}`
        : 'No film released yet — this lane is earned, not given',
      themNote: sim?.lastFilmTitle
        ? `"${sim.lastFilmTitle}" grossed ${fmtM(sim.lastFilmGross || 0)}`
        : 'No release on their slate yet',
    },
    ROLE: {
      you: (player.leadRolesCount || 0) + (rival.stolenRolesByPlayer || 0),
      them: (sim?.hits || 0) + (rival.stolenRolesByRival || 0),
      youNote: `${player.leadRolesCount || 0} lead roles + ${rival.stolenRolesByPlayer || 0} stolen from them`,
      themNote: `${sim?.hits || 0} hit leads + ${rival.stolenRolesByRival || 0} stolen from you`,
    },
    BRAND: {
      you: (ctx.activeBrandDeals || 0) + (rival.stolenBrandsByPlayer || 0),
      them: (rival.stolenBrandsByRival || 0) + (sim && sim.status === 'Peak' ? 2 : sim && sim.status !== 'Retired' && sim.status !== 'Fading' ? 1 : 0),
      youNote: `${ctx.activeBrandDeals || 0} active deals + ${rival.stolenBrandsByPlayer || 0} categories taken`,
      themNote: `${rival.stolenBrandsByRival || 0} categories taken from you • career status ${sim?.status || 'Rising'}`,
    },
    AWARDS: {
      you: player.awardsWon || 0,
      them: rp?.awards || 0,
      youNote: `${player.awardsWon || 0} trophies on your shelf`,
      themNote: `${rp?.awards || 0} trophies on theirs`,
    },
    FOLLOWERS: {
      you: (player.fans || 0) + playerFollowers(),
      them: (rp?.fans || rival.fansCount || 0) + (rp?.followers || rival.socialMediaActivity?.followersCount || 0),
      youNote: `${fmtN(player.fans || 0)} fans + ${fmtN(playerFollowers())} followers`,
      themNote: `${fmtN(rp?.fans || rival.fansCount || 0)} fans + ${fmtN(rp?.followers || 0)} followers`,
    },
  };

  return RACE_LANES.map(({ kind, label, icon, blurb }) => {
    const r = raw[kind];
    const lane = race.lanes[kind];
    return {
      kind, label, icon, blurb,
      you: r.you, them: r.them,
      leader: r.you === r.them ? 'tied' : r.you > r.them ? 'you' : 'them',
      youNote: r.youNote, themNote: r.themNote,
      pointsYou: lane.pointsYou, pointsThem: lane.pointsThem,
      streakYou: lane.streakYou, streakThem: lane.streakThem,
    } as RaceLaneReading;
  });
}

export interface RaceBoard {
  race: RivalRaceState;
  lanes: RaceLaneReading[];
  leader: 'you' | 'them' | 'tied';
  clashInWeeks: number | null;
  sameWeekendThreat: boolean;
}

export function getRaceBoard(player: Player, rival: RivalryNPC, ctx: RivalRaceContext = {}): RaceBoard {
  const race = ensureRace(rival, player);
  const lanes = getRaceLanes(player, rival, ctx);
  const abs = raceAbsWeek(player.dateWeek || 1, player.dateYear || 2026);
  const sim = rival.careerSim;
  const inCinemas = (ctx.releasedMovies || []).some((m) => m.inCinemas);
  return {
    race,
    lanes,
    leader: race.pointsYou === race.pointsThem ? 'tied' : race.pointsYou > race.pointsThem ? 'you' : 'them',
    clashInWeeks: race.clash && !race.clash.resolved ? Math.max(0, race.clash.resolveWeek - abs) : null,
    sameWeekendThreat: !!(inCinemas && sim && sim.nextReleaseWeek - abs >= 0 && sim.nextReleaseWeek - abs <= 2),
  };
}

export interface RivalRaceWeekResult {
  logMessages: string[];
  fansDelta: number;
  fameXpDelta: number;
  repDelta: number;
}

function pushHistory(race: RivalRaceState, line: string) {
  race.history = [line, ...race.history].slice(0, 30);
}

function scheduleNextClash(race: RivalRaceState, rival: RivalryNPC, abs: number, ctx: RivalRaceContext) {
  race.clashIndex = (race.clashIndex + 1) % CLASH_ROTATION.length;
  let kind = CLASH_ROTATION[race.clashIndex];
  const sim = rival.careerSim;
  const inCinemas = (ctx.releasedMovies || []).some((m) => m.inCinemas);
  // Same-weekend war: their next release lands while your film is in cinemas.
  const sameWeekend = !!(inCinemas && sim && sim.nextReleaseWeek > abs && sim.nextReleaseWeek - abs <= 3);
  if (sameWeekend) kind = 'OPENING';
  race.clash = {
    kind,
    title: clashTitle(kind, rival, sameWeekend),
    scheduledWeek: abs,
    resolveWeek: sameWeekend && sim ? sim.nextReleaseWeek : abs + 3,
    sameWeekend,
  };
}

/**
 * Weekly race tick. Called from processRivalriesWeek AFTER the rival's
 * career sim moved, so their lanes reflect this week's real release/drift.
 * Idempotent per absolute week.
 */
export function processRivalRaceWeek(
  rival: RivalryNPC,
  player: Player,
  week: number,
  year: number,
  ctx: RivalRaceContext = {}
): RivalRaceWeekResult {
  const res: RivalRaceWeekResult = { logMessages: [], fansDelta: 0, fameXpDelta: 0, repDelta: 0 };
  if (rival.resolved) return res;
  const race = ensureRace(rival, player);
  const abs = raceAbsWeek(week, year);
  if (race.lastTickWeek === abs) return res;
  race.lastTickWeek = abs;

  // Season rollover: champion remembered, points reset, race never dies.
  if (year > race.seasonYear) {
    if (race.pointsYou > race.pointsThem) {
      race.seasonTitlesYou += 1;
      pushHistory(race, `🏆 ${race.seasonYear} season champion: YOU (${race.pointsYou}-${race.pointsThem} vs ${rival.name}).`);
      res.logMessages.push(`🏁 RACE SEASON ${race.seasonYear}: you beat ${rival.name} ${race.pointsYou}-${race.pointsThem} — season title yours.`);
      res.fameXpDelta += scaleFameXp(150); // season champion, paid 30
    } else if (race.pointsThem > race.pointsYou) {
      race.seasonTitlesThem += 1;
      pushHistory(race, `🏆 ${race.seasonYear} season champion: ${rival.name} (${race.pointsThem}-${race.pointsYou}).`);
      res.logMessages.push(`🏁 RACE SEASON ${race.seasonYear}: ${rival.name} took it ${race.pointsThem}-${race.pointsYou}. New season, settle it.`);
    } else {
      pushHistory(race, `🤝 ${race.seasonYear} season ended dead level ${race.pointsYou}-${race.pointsThem} vs ${rival.name}.`);
    }
    race.seasonYear = year;
    race.pointsYou = 0;
    race.pointsThem = 0;
    for (const { kind } of RACE_LANES) race.lanes[kind] = emptyLane();
  }

  // 1) Weekly lane points — the race is always on.
  const lanes = getRaceLanes(player, rival, ctx);
  let youWon = 0;
  let themWon = 0;
  for (const lane of lanes) {
    const st = race.lanes[lane.kind];
    if (lane.leader === 'you') {
      st.pointsYou += 1; race.pointsYou += 1; youWon += 1;
      st.streakYou += 1; st.streakThem = 0;
    } else if (lane.leader === 'them') {
      st.pointsThem += 1; race.pointsThem += 1; themWon += 1;
      st.streakThem += 1; st.streakYou = 0;
    } else {
      st.streakYou = 0; st.streakThem = 0;
    }
    // Lead-change callout (only when a lane flips, never weekly spam).
    if (st.lastLeader && lane.leader !== 'tied' && st.lastLeader !== 'tied' && st.lastLeader !== lane.leader) {
      const line = lane.leader === 'you'
        ? `📈 You just took the ${lane.label} lane from ${rival.name}.`
        : `📉 ${rival.name} just took the ${lane.label} lane from you.`;
      pushHistory(race, line);
      res.logMessages.push(line);
    }
    st.lastLeader = lane.leader;
    st.lastNote = lane.leader === 'tied' ? 'Dead level' : lane.leader === 'you' ? lane.youNote : lane.themNote;
  }
  // Streak heat: 4+ straight weeks leading a lane earns a small real reward.
  for (const lane of lanes) {
    const st = race.lanes[lane.kind];
    if (st.streakYou === 4) {
      res.fameXpDelta += scaleFameXp(40); // streak, paid 8
      pushHistory(race, `🔥 4-week ${lane.label} streak vs ${rival.name} (+${scaleFameXp(40)} Fame XP).`);
      res.logMessages.push(`🔥 RACE STREAK: 4 straight weeks leading ${lane.label} vs ${rival.name} (+${scaleFameXp(40)} Fame XP).`);
    }
    if (st.streakThem === 4) {
      pushHistory(race, `⚠️ ${rival.name} has led ${lane.label} 4 straight weeks. Answer them.`);
      res.logMessages.push(`⚠️ RACE WARNING: ${rival.name} leads ${lane.label} 4 straight weeks.`);
    }
  }

  // 2) Same-weekend threat appears mid-clash: upgrade the clash.
  const sim = rival.careerSim;
  const inCinemas = (ctx.releasedMovies || []).find((m) => m.inCinemas);
  if (
    race.clash && !race.clash.resolved && !race.clash.sameWeekend &&
    inCinemas && sim && sim.nextReleaseWeek > abs && sim.nextReleaseWeek - abs <= 2
  ) {
    race.clash = {
      kind: 'OPENING',
      title: clashTitle('OPENING', rival, true),
      scheduledWeek: abs,
      resolveWeek: sim.nextReleaseWeek,
      sameWeekend: true,
    };
    const line = `🍿 SAME-WEEKEND WAR: ${rival.name}'s next film lands while "${inCinemas.movieTitle}" is in cinemas. Opening lane decides it.`;
    pushHistory(race, line);
    res.logMessages.push(line);
  }

  // 3) Clash resolution on the real lane numbers at resolve week.
  if (race.clash && !race.clash.resolved && abs >= race.clash.resolveWeek) {
    const clash: RivalRaceClash = race.clash;
    const lane = lanes.find((l) => l.kind === clash.kind)!;
    clash.resolved = true;
    race.lastClashWeek = abs;
    const label = RACE_LANES.find((l) => l.kind === clash.kind)!.label;
    if (lane.leader === 'you') {
      clash.winner = 'player';
      race.clashesWon += 1;
      race.pointsYou += 3;
      race.lanes[clash.kind].pointsYou += 3;
      const fans = Math.max(0, Math.round((player.fans || 0) * 0.01));
      res.fansDelta += fans;
      res.fameXpDelta += scaleFameXp(120); // clash won, paid 24
      res.repDelta += 1;
      clash.note = `You won the ${label} clash (+3 race points${fans ? `, +${fmtN(fans)} fans` : ''}).`;
    } else if (lane.leader === 'them') {
      clash.winner = 'rival';
      race.clashesLost += 1;
      race.pointsThem += 3;
      race.lanes[clash.kind].pointsThem += 3;
      const fansHit = (player.fans || 0) > 500 ? Math.round((player.fans || 0) * 0.008) : 0;
      res.fansDelta -= fansHit;
      res.repDelta -= 1;
      clash.note = `${rival.name} won the ${label} clash (+3 race points${fansHit ? `, you shed ${fmtN(fansHit)} fans` : ''}).`;
    } else {
      clash.winner = 'draw';
      race.clashesDrawn += 1;
      race.pointsYou += 1;
      race.pointsThem += 1;
      res.fameXpDelta += scaleFameXp(40); // clash draw, paid 8
      clash.note = `${label} clash dead level — 1 point each, respect grows.`;
      rival.respect = Math.min(100, (rival.respect || 0) + 3);
    }
    pushHistory(race, `${clash.sameWeekend ? '🍿' : '🏁'} ${clash.title}: ${clash.note}`);
    res.logMessages.push(`🏁 RACE CLASH: ${clash.note} Season score you ${race.pointsYou}-${race.pointsThem} ${rival.name}.`);
    rival.timeline = [
      { id: `tl_race_${abs}_${rival.id}`, week, year, eventText: `${clash.title} — ${clash.note}`, category: 'Business' as const },
      ...(rival.timeline || []),
    ].slice(0, 60);
    rival.mediaHeadlines = [
      `Rival Race: ${player.firstName} ${player.lastName} ${race.pointsYou}-${race.pointsThem} ${rival.name} — ${clash.note}`,
      ...(rival.mediaHeadlines || []),
    ].slice(0, 8);
    rival.lastEventDescription = clash.note!;
    scheduleNextClash(race, rival, abs, ctx);
  }

  return res;
}
