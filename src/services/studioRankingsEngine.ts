/**
 * HOLLYWOOD RISING — 50 NPC STUDIOS COMPETITION (Roadmap 4 #10)
 * Peter: 50 NPC studios, competition rankings, fame features.
 * A living league table of 50 fictional studios. Every studio has fame,
 * slate strength, box-office momentum and a fanbase; rankings move every
 * End Week deterministically from the week number (same week = same table,
 * next week = fresh movement). No player data is invented — the player's
 * own studio only appears once it really exists (passed in by the view).
 */

export interface NpcStudio {
  id: string;
  name: string;
  ceo: string;
  tier: 'MAJOR' | 'MINI_MAJOR' | 'INDIE' | 'MICRO';
  fame: number; // 0-1000 studio fame
  slateStrength: number; // 0-100
  boxOfficeMomentum: number; // -50..+50
  fansM: number; // millions
  awards: number;
  releasesThisYear: number;
  score: number;
  rank: number;
  prevRank: number;
  movement: number; // + up, - down
  headline: string;
}

const A = ['Apex','Nova','Ember','Harbor','Foxglove','Sterling','Crimson','Velvet','Golden','Silver','Midnight','Solar','Lunar','Iron','Crystal','Scarlet','Azure','Onyx','Ivory','Copper','Jade','Ruby','Pearl','Storm','Echo','Summit','Canyon','Willow','Falcon','Orion','Atlas','Titan','Zephyr','Quartz','Marble','Cedar','Maple','Birch','Coral','Amber','Opal','Garnet','Topaz','Sable','Raven','Cobra','Lotus','Meadow','Harbour','Beacon'];
const B = ['Pictures','Studios','Films','Works','Entertainment','Cinema','Productions','Media','Reel','Frame'];
const CEOs = ['Vivian Cross','Marcus Vance','Elena Rostova','Julian Mercer','Wren Holloway','Priya Anand','Ada Sterling','Dante Ricci','Maya Okafor','Felix Braun','Sofia Lindqvist','Kenji Mori','Anya Petrova','Lucas Meyer','Ines Duarte','Omar Haddad','Grace Liu','Victor Hale','Nina Kovac','Sam Whitaker'];

function seeded(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
  return ((h >>> 0) % 10000) / 10000;
}

export const NPC_STUDIO_COUNT = 50;

export function npcStudioNames(): string[] {
  const names: string[] = [];
  for (let i = 0; i < NPC_STUDIO_COUNT; i++) {
    names.push(`${A[i % A.length]} ${B[Math.floor(i / A.length) % B.length]}`.replace(' Pictures', i < 10 ? ' Pictures' : ' Studios'));
  }
  // guarantee uniqueness
  return [...new Set(names)].length === NPC_STUDIO_COUNT ? names : names.map((n, i) => (names.indexOf(n) === i ? n : `${n} ${i}`));
}

function studioAt(i: number, absWeek: number): Omit<NpcStudio, 'rank' | 'prevRank' | 'movement'> {
  const name = npcStudioNames()[i];
  const base = seeded(`studio-${i}`);
  const tier: NpcStudio['tier'] = i < 8 ? 'MAJOR' : i < 20 ? 'MINI_MAJOR' : i < 38 ? 'INDIE' : 'MICRO';
  const tierFame = tier === 'MAJOR' ? 780 : tier === 'MINI_MAJOR' ? 560 : tier === 'INDIE' ? 340 : 170;
  // living drift: fame breathes week to week, hits/flops swing momentum
  const drift = Math.sin((absWeek + i * 7) / 5.3) * 46 + (seeded(`w${absWeek}-${i}`) - 0.5) * 70;
  const fame = Math.max(20, Math.min(1000, Math.round(tierFame + (base - 0.5) * 190 + drift)));
  const slateStrength = Math.max(5, Math.min(99, Math.round(38 + base * 48 + Math.sin((absWeek + i * 3) / 4.1) * 16)));
  const momentum = Math.round(Math.max(-50, Math.min(50, (seeded(`m${absWeek}-${i}`) - 0.47) * 84 + (slateStrength - 55) * 0.35)));
  const fansM = Math.round((fame / 1000) * (tier === 'MAJOR' ? 420 : tier === 'MINI_MAJOR' ? 190 : tier === 'INDIE' ? 64 : 18) * 10) / 10;
  const awards = Math.floor(base * (tier === 'MAJOR' ? 46 : tier === 'MINI_MAJOR' ? 22 : 9));
  const releasesThisYear = 1 + Math.floor(seeded(`r${Math.floor(absWeek / 52)}-${i}`) * (tier === 'MAJOR' ? 14 : 7));
  const score = Math.round(fame * 0.62 + slateStrength * 2.6 + momentum * 1.7 + fansM * 0.22 + awards * 1.4);
  const headline = momentum > 24 ? '🔥 Box-office heater — slate is printing money'
    : momentum < -24 ? '🧊 Cold streak — flops piling up'
    : slateStrength > 80 ? '🎬 Prestige slate, awards buzz building'
    : fame > 820 ? '👑 Industry royalty, everyone watches their moves'
    : '🎥 Steady slate, holding position';
  return { id: `npc-studio-${i}`, name, ceo: CEOs[i % CEOs.length], tier, fame, slateStrength, boxOfficeMomentum: momentum, fansM, awards, releasesThisYear, score, headline };
}

/** The full 50-studio league table for a given absolute week, with movement vs last week. */
export function studioRankings(absWeek: number): NpcStudio[] {
  const now = Array.from({ length: NPC_STUDIO_COUNT }, (_, i) => studioAt(i, absWeek));
  const prev = Array.from({ length: NPC_STUDIO_COUNT }, (_, i) => studioAt(i, Math.max(0, absWeek - 1)));
  const prevRank = new Map([...prev].sort((a, b) => b.score - a.score).map((s, idx) => [s.id, idx + 1]));
  return [...now].sort((a, b) => b.score - a.score).map((s, idx) => {
    const rank = idx + 1;
    const pr = prevRank.get(s.id) || rank;
    return { ...s, rank, prevRank: pr, movement: pr - rank };
  });
}

export function fameTierLabel(fame: number): string {
  return fame >= 850 ? '👑 LEGENDARY' : fame >= 700 ? '⭐ SUPERSTAR STUDIO' : fame >= 520 ? '🌟 MAJOR PLAYER' : fame >= 340 ? '✨ RISING' : fame >= 180 ? '🌱 INDIE DARLING' : '🎞️ UNDERGROUND';
}

export interface StudioWarEvent { icon: string; title: string; body: string; kind: 'WAR' | 'POACH' | 'BOX_OFFICE' | 'AWARDS' | 'MERGER' | 'BANKRUPTCY'; }

/** Weekly NPC-vs-NPC drama: wars, poaches, box-office clashes, awards race, mergers, bankruptcies. */
export function studioWarEvents(absWeek: number): StudioWarEvent[] {
  const table = studioRankings(absWeek);
  const pick = (salt: string, pool: NpcStudio[]) => pool[Math.floor(seeded(`${salt}-${absWeek}`) * pool.length)];
  const top = table.slice(0, 12); const mid = table.slice(12, 38); const weak = table.slice(38);
  const a = pick('war-a', top); const b = pick('war-b', top.filter((x) => x.id !== a.id));
  const poacher = pick('poach-a', top); const victim = pick('poach-b', mid);
  const bo1 = pick('bo-a', top); const bo2 = pick('bo-b', top.filter((x) => x.id !== bo1.id));
  const awardsLeader = [...table].sort((x, y) => y.awards + y.fame / 40 - (x.awards + x.fame / 40))[0];
  const mergerA = pick('mer-a', top); const mergerB = pick('mer-b', weak);
  const bankrupt = [...weak].sort((x, y) => x.boxOfficeMomentum - y.boxOfficeMomentum)[0];
  return [
    { kind: 'WAR', icon: '⚔️', title: `STUDIO WAR: ${a.name} vs ${b.name}`, body: `Release-date chicken, billboard wars and talent raids — ${a.name} (fame ${a.fame}) and ${b.name} (fame ${b.fame}) are at war for the #${Math.min(a.rank, b.rank)} spot.` },
    { kind: 'POACH', icon: '🎯', title: `${poacher.name} poaches ${victim.name}'s head of production`, body: `A seven-figure raid. ${victim.name} is scrambling to keep its slate together; ${poacher.name}'s next slate just got stronger.` },
    { kind: 'BOX_OFFICE', icon: '🍿', title: `BOX OFFICE CLASH: ${bo1.name} vs ${bo2.name}`, body: `Both open tentpoles the same weekend. Momentum: ${bo1.name} ${bo1.boxOfficeMomentum >= 0 ? '+' : ''}${bo1.boxOfficeMomentum} vs ${bo2.name} ${bo2.boxOfficeMomentum >= 0 ? '+' : ''}${bo2.boxOfficeMomentum}. One of them blinks.` },
    { kind: 'AWARDS', icon: '🏆', title: `AWARDS RACE: ${awardsLeader.name} leads the season`, body: `${awardsLeader.awards} career awards and fame ${awardsLeader.fame} — the guilds are watching ${awardsLeader.name} closest this year.` },
    { kind: 'MERGER', icon: '🤝', title: `MERGER TALKS: ${mergerA.name} circling ${mergerB.name}`, body: `${mergerB.name} (rank #${mergerB.rank}, fame ${mergerB.fame}) is a takeover target. A deal would shake up the whole table.` },
    { kind: 'BANKRUPTCY', icon: '💥', title: `BANKRUPTCY WATCH: ${bankrupt.name}`, body: `Momentum ${bankrupt.boxOfficeMomentum}, rank #${bankrupt.rank}. Lenders are circling — ${bankrupt.name} needs a hit or a buyer, fast.` },
  ];
}

export function poachCost(tier: NpcStudio['tier']): number {
  return tier === 'MAJOR' ? 25000000 : tier === 'MINI_MAJOR' ? 10000000 : tier === 'INDIE' ? 3500000 : 1000000;
}

/** Player declares war on a studio: fame battle. Deterministic per week+target. */
export function resolveStudioWar(playerFameXp: number, studio: NpcStudio, absWeek: number): { won: boolean; fameDelta: number; fansDelta: number; message: string } {
  const playerPower = 120 + playerFameXp * 0.55 + seeded(`war-player-${absWeek}`) * 160;
  const studioPower = studio.fame * 0.72 + studio.slateStrength * 1.6 + seeded(`war-${studio.id}-${absWeek}`) * 160;
  const won = playerPower >= studioPower;
  const scale = studio.tier === 'MAJOR' ? 3 : studio.tier === 'MINI_MAJOR' ? 2 : 1;
  return won
    ? { won, fameDelta: 6 * scale, fansDelta: 4000 * scale, message: `⚔️ WAR WON vs ${studio.name}! Your release crushed theirs — +${6 * scale} fame, +${(4000 * scale).toLocaleString()} fans.` }
    : { won, fameDelta: -3 * scale, fansDelta: -2500 * scale, message: `⚔️ WAR LOST vs ${studio.name}. Their machine buried your weekend — ${-3 * scale} fame, ${(-2500 * scale).toLocaleString()} fans.` };
}
