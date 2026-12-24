/**
 * Roadmap 4 #2 — Black Card Society expansion.
 * Yearly Top-100 celebrity rankings + tiers, society staff (managers/agents
 * who run events and share them to the player's X writers), events at every
 * price, connections that give real gigs/jobs, secret auctions, gala, film
 * deals room, billionaire dinners, ranking ceremony, black-card perks,
 * scandals/secrets, mentorship and a rival society. Deterministic per week.
 */
import { SOCIETY_CONTACTS, SocietyContact } from '../database/eliteClubDatabase';

export type SocietyTier = 'Obsidian' | 'Onyx' | 'Diamond' | 'Crown';
export interface SocietyStaff { id: string; role: string; name: string; quality: number; weeklyWage: number; duty: string; hiredAbsWeek: number }
export interface SocietyGig { id: string; contactId: string; contactName: string; kind: 'GIG'|'JOB'|'FILM_DEAL'|'MENTORSHIP'; title: string; pay: number; fameXp: number; fans: number; status: 'PENDING'|'ACCEPTED'|'DECLINED'|'EXPIRED'; createdAbsWeek: number }
export interface SocietyXPost { id: string; absWeek: number; writerName: string; text: string; views: number; likes: number }
export interface AuctionLot { id: string; title: string; reserve: number; currentBid: number; rivalBidder: string; status: 'OPEN'|'WON'|'LOST'; absWeek: number }
export interface BlackCardState {
  staff: SocietyStaff[]; gigs: SocietyGig[]; xPosts: SocietyXPost[]; auctions: AuctionLot[];
  eventsAttended: number; connectionScore: number; secrets: number; scandalRisk: number;
  mentorId?: string; rivalScore: number; ceremonyYear?: number; lastAbsWeek: number; perksUsed: string[];
}
export const emptyBlackCard = (): BlackCardState => ({ staff: [], gigs: [], xPosts: [], auctions: [], eventsAttended: 0, connectionScore: 0, secrets: 0, scandalRisk: 0, rivalScore: 50, lastAbsWeek: 0, perksUsed: [] });
export function ensureBlackCard(ec: any): BlackCardState { if (!ec.blackCard) ec.blackCard = emptyBlackCard(); return ec.blackCard; }

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967295; };

export interface RankedCeleb { contact: SocietyContact; score: number; rank: number; tier: SocietyTier; movement: number }
export function tierForRank(rank: number): SocietyTier { return rank <= 10 ? 'Crown' : rank <= 30 ? 'Diamond' : rank <= 60 ? 'Onyx' : 'Obsidian'; }
/** Year-by-year Top 100: score drifts deterministically each year. */
export function yearlyRankings(year: number, relationships: Record<string, number> = {}): RankedCeleb[] {
  const scored = SOCIETY_CONTACTS.map((c) => {
    const base = Math.log10(c.netWorth + 10) * 10;
    const yearDrift = (hash(`${c.id}:${year}`) - 0.5) * 22;
    const rel = (relationships[c.id] ?? 10) * 0.08;
    const prev = base + (hash(`${c.id}:${year - 1}`) - 0.5) * 22;
    return { contact: c, score: Math.round((base + yearDrift + rel) * 10) / 10, prev };
  }).sort((a, b) => b.score - a.score);
  const prevOrder = [...scored].sort((a, b) => b.prev - a.prev).map((x) => x.contact.id);
  return scored.slice(0, 100).map((x, i) => ({ contact: x.contact, score: x.score, rank: i + 1, tier: tierForRank(i + 1), movement: prevOrder.indexOf(x.contact.id) - i }));
}
export function playerRank(year: number, fameXp: number, fans: number, money: number, connectionScore: number): { rank: number | null; tier: SocietyTier | 'Unranked'; score: number } {
  const score = Math.round((Math.log10(money + 1000) * 6 + fameXp / 28 + Math.log10(fans + 10) * 4 + connectionScore * 0.25) * 10) / 10;
  const board = yearlyRankings(year);
  const rank = board.filter((b) => b.score > score).length + 1;
  return rank <= 100 ? { rank, tier: tierForRank(rank), score } : { rank: null, tier: 'Unranked', score };
}

export const SOCIETY_STAFF_CATALOG = [
  { role: 'Society Manager', name: 'Vivienne Cross', quality: 88, weeklyWage: 12000, duty: 'Runs events, guest lists and the calendar' },
  { role: 'Society Agent', name: 'Marcus Vale', quality: 84, weeklyWage: 10000, duty: 'Turns connections into gigs, jobs and film deals' },
  { role: 'Events Director', name: 'Sofia Marchetti', quality: 80, weeklyWage: 8000, duty: 'Bigger events, better rooms, fewer scandals' },
  { role: 'X Writer Liaison', name: 'June Park', quality: 82, weeklyWage: 6000, duty: 'Shares every event to your X writers to post' },
  { role: 'Concierge Chief', name: 'Andre Beaumont', quality: 90, weeklyWage: 14000, duty: 'Black-card perks: jets, tables, impossible reservations' },
  { role: 'Security & Secrets', name: 'Ruth Calloway', quality: 86, weeklyWage: 9000, duty: 'Keeps society secrets buried, cuts scandal risk' },
];
export function hireSocietyStaff(bc: BlackCardState, role: string, absWeek: number): { ok: boolean; message: string } {
  const cat = SOCIETY_STAFF_CATALOG.find((s) => s.role === role);
  if (!cat) return { ok: false, message: 'Unknown role.' };
  if (bc.staff.some((s) => s.role === role)) return { ok: false, message: `${role} already hired.` };
  bc.staff.push({ id: `staff_${role}`, ...cat, hiredAbsWeek: absWeek });
  return { ok: true, message: `${cat.name} hired as ${role} — $${cat.weeklyWage.toLocaleString()}/wk.` };
}
export function fireSocietyStaff(bc: BlackCardState, role: string): { ok: boolean; severance: number } {
  const s = bc.staff.find((x) => x.role === role); if (!s) return { ok: false, severance: 0 };
  bc.staff = bc.staff.filter((x) => x.role !== role);
  return { ok: true, severance: s.weeklyWage * 2 };
}
export const staffWages = (bc: BlackCardState) => bc.staff.reduce((a, s) => a + s.weeklyWage, 0);
const has = (bc: BlackCardState, role: string) => bc.staff.some((s) => s.role === role);

export interface SocietyEventDef { id: string; title: string; icon: string; cost: number; minTier: SocietyTier | 'Any'; connectionGain: number; fameXp: number; scandal: number; desc: string }
export const SOCIETY_EVENTS: SocietyEventDef[] = [
  { id: 'dinner', title: 'Billionaire Dinner', icon: '🍽️', cost: 75000, minTier: 'Any', connectionGain: 6, fameXp: 3, scandal: 2, desc: 'Twelve seats, no phones, real talk.' },
  { id: 'gala', title: 'Charity Gala', icon: '🥂', cost: 150000, minTier: 'Any', connectionGain: 8, fameXp: 6, scandal: 1, desc: 'Black tie, big cheques, bigger names.' },
  { id: 'filmroom', title: 'Film Deals Room', icon: '🎬', cost: 250000, minTier: 'Onyx', connectionGain: 12, fameXp: 5, scandal: 3, desc: 'Scripts and money in one locked room.' },
  { id: 'auction', title: 'Secret Auction Night', icon: '🔨', cost: 400000, minTier: 'Onyx', connectionGain: 10, fameXp: 7, scandal: 6, desc: 'Lots nobody admits exist.' },
  { id: 'jetparty', title: 'Private Jet Party', icon: '✈️', cost: 750000, minTier: 'Diamond', connectionGain: 16, fameXp: 10, scandal: 12, desc: 'Altitude, champagne, consequences.' },
  { id: 'ceremony', title: 'Ranking Ceremony', icon: '🏆', cost: 1000000, minTier: 'Diamond', connectionGain: 20, fameXp: 14, scandal: 4, desc: 'The year Top 100 is read aloud.' },
  { id: 'crownball', title: 'Crown Ball', icon: '👑', cost: 2500000, minTier: 'Crown', connectionGain: 30, fameXp: 20, scandal: 8, desc: 'Only the top ten and their guests.' },
];
const TIER_ORDER: Record<string, number> = { Unranked: 0, Obsidian: 1, Onyx: 2, Diamond: 3, Crown: 4 };

export function attendEvent(bc: BlackCardState, evt: SocietyEventDef, ctx: { absWeek: number; year: number; playerTier: string; fameXp: number; fans: number; writerName?: string }): { ok: boolean; message: string; fameXp: number; fans: number; gig?: SocietyGig; xPost?: SocietyXPost } {
  if (TIER_ORDER[ctx.playerTier] < TIER_ORDER[evt.minTier === 'Any' ? 'Obsidian' : evt.minTier] && evt.minTier !== 'Any')
    return { ok: false, message: `${evt.title} needs ${evt.minTier} tier — you are ${ctx.playerTier}.`, fameXp: 0, fans: 0 };
  const managerBoost = has(bc, 'Society Manager') ? 1.3 : 1;
  const directorCut = has(bc, 'Events Director') ? 0.5 : 1;
  bc.eventsAttended++;
  bc.connectionScore = Math.min(500, bc.connectionScore + Math.round(evt.connectionGain * managerBoost));
  bc.scandalRisk = Math.max(0, Math.min(100, bc.scandalRisk + evt.scandal * directorCut - (has(bc, 'Security & Secrets') ? 4 : 0)));
  bc.secrets += evt.id === 'auction' || evt.id === 'jetparty' ? 1 : 0;
  if (evt.id === 'ceremony') bc.ceremonyYear = ctx.year;
  // Connection gives a real gig/job/film deal (agent improves pay)
  let gig: SocietyGig | undefined;
  const roll = hash(`${evt.id}:${ctx.absWeek}:${bc.eventsAttended}`);
  if (roll > 0.25 || has(bc, 'Society Agent')) {
    const board = yearlyRankings(ctx.year);
    const contact = board[Math.floor(hash(`gig:${ctx.absWeek}`) * 40)].contact;
    const kinds: SocietyGig['kind'][] = ['GIG', 'JOB', 'FILM_DEAL', 'MENTORSHIP'];
    const kind = kinds[Math.floor(roll * 4) % 4];
    const pay = Math.round((50000 + roll * 900000) * (has(bc, 'Society Agent') ? 1.35 : 1));
    gig = { id: `gig_${ctx.absWeek}_${bc.eventsAttended}`, contactId: contact.id, contactName: contact.name, kind, title: kind === 'FILM_DEAL' ? `${contact.affiliation} film deal` : kind === 'MENTORSHIP' ? `Mentorship with ${contact.name}` : kind === 'JOB' ? `${contact.affiliation} ambassador job` : `Private gig for ${contact.name}`, pay: kind === 'MENTORSHIP' ? 0 : pay, fameXp: 4 + Math.round(roll * 10), fans: Math.round(2000 + roll * 40000), status: 'PENDING', createdAbsWeek: ctx.absWeek };
    bc.gigs.unshift(gig);
    if (kind === 'MENTORSHIP') bc.mentorId = contact.id;
  }
  // Managers/agents share event to X writers, who post it
  let xPost: SocietyXPost | undefined;
  if (has(bc, 'X Writer Liaison') || has(bc, 'Society Manager')) {
    const views = Math.round((ctx.fans * 0.25 + 5000) * (0.7 + roll));
    xPost = { id: `x_${ctx.absWeek}_${bc.eventsAttended}`, absWeek: ctx.absWeek, writerName: ctx.writerName || 'Your X writer', text: `🖤 Spotted at the Black Card Society ${evt.title}. Some rooms you don't get invited to twice. #BlackCardSociety`, views, likes: Math.round(views * 0.045) };
    bc.xPosts.unshift(xPost);
  }
  return { ok: true, message: `${evt.title} attended — connections +${Math.round(evt.connectionGain * managerBoost)}${gig ? ` · ${gig.contactName} offered: ${gig.title}` : ''}${xPost ? ' · your X writer posted it' : ''}`, fameXp: evt.fameXp, fans: xPost ? Math.round(xPost.likes * 0.08) : 0, gig, xPost };
}

export function acceptGig(bc: BlackCardState, gigId: string): { ok: boolean; pay: number; fameXp: number; fans: number; message: string } {
  const g = bc.gigs.find((x) => x.id === gigId);
  if (!g || g.status !== 'PENDING') return { ok: false, pay: 0, fameXp: 0, fans: 0, message: 'Offer gone.' };
  g.status = 'ACCEPTED'; bc.connectionScore = Math.min(500, bc.connectionScore + 5);
  return { ok: true, pay: g.pay, fameXp: g.fameXp, fans: g.fans, message: `${g.title} accepted${g.pay ? ` — $${g.pay.toLocaleString()} to your bank` : ''}.` };
}
export function declineGig(bc: BlackCardState, gigId: string) { const g = bc.gigs.find((x) => x.id === gigId); if (g && g.status === 'PENDING') g.status = 'DECLINED'; return !!g; }

export const AUCTION_LOTS = [
  { title: 'First-edition script, signed by the director', reserve: 120000 },
  { title: 'Vintage watch from a Crown member estate', reserve: 450000 },
  { title: 'Weekend on a member superyacht', reserve: 800000 },
  { title: 'Rare film memorabilia vault piece', reserve: 1500000 },
  { title: 'Naming rights to a society wing', reserve: 3000000 },
];
export function openAuction(bc: BlackCardState, absWeek: number): AuctionLot {
  const lot = AUCTION_LOTS[Math.floor(hash(`auction:${absWeek}`) * AUCTION_LOTS.length)];
  const board = yearlyRankings(Math.floor(absWeek / 52));
  const a: AuctionLot = { id: `auc_${absWeek}`, title: lot.title, reserve: lot.reserve, currentBid: lot.reserve, rivalBidder: board[Math.floor(hash(`rival:${absWeek}`) * 20)].contact.name, status: 'OPEN', absWeek };
  bc.auctions = [a, ...bc.auctions.filter((x) => x.status !== 'OPEN')].slice(0, 10);
  return a;
}
export function bidAuction(bc: BlackCardState, amount: number): { ok: boolean; won: boolean; message: string; cost: number; fameXp: number } {
  const a = bc.auctions.find((x) => x.status === 'OPEN');
  if (!a) return { ok: false, won: false, message: 'No open auction.', cost: 0, fameXp: 0 };
  if (amount <= a.currentBid) return { ok: false, won: false, message: `Bid must beat $${a.currentBid.toLocaleString()}.`, cost: 0, fameXp: 0 };
  const rivalCeiling = a.reserve * (1.3 + hash(a.id) * 1.2);
  if (amount >= rivalCeiling) { a.status = 'WON'; a.currentBid = amount; bc.connectionScore = Math.min(500, bc.connectionScore + 8); return { ok: true, won: true, message: `🔨 WON: ${a.title} — ${a.rivalBidder} folded.`, cost: amount, fameXp: 8 }; }
  a.currentBid = Math.round(amount * 1.08); return { ok: true, won: false, message: `${a.rivalBidder} outbid you at $${a.currentBid.toLocaleString()}. Bid again or walk.`, cost: 0, fameXp: 0 };
}

export const BLACK_CARD_PERKS = [
  { id: 'jet', title: 'Private jet on call', cost: 200000, desc: 'Energy +30, arrive like royalty' },
  { id: 'table', title: 'Impossible restaurant table', cost: 50000, desc: 'Fans +5,000 from the photos' },
  { id: 'fixer', title: 'Society fixer', cost: 300000, desc: 'Scandal risk halved, one secret buried' },
  { id: 'vault', title: 'Vault access', cost: 500000, desc: 'Connection score +15' },
];
export function usePerk(bc: BlackCardState, perkId: string): { ok: boolean; cost: number; energy: number; fans: number; message: string } {
  const p = BLACK_CARD_PERKS.find((x) => x.id === perkId);
  if (!p) return { ok: false, cost: 0, energy: 0, fans: 0, message: 'Unknown perk.' };
  if (!has(bc, 'Concierge Chief') && perkId !== 'table') return { ok: false, cost: 0, energy: 0, fans: 0, message: 'Hire the Concierge Chief to unlock this perk.' };
  bc.perksUsed.push(perkId);
  if (perkId === 'fixer') { bc.scandalRisk = Math.round(bc.scandalRisk / 2); bc.secrets = Math.max(0, bc.secrets - 1); }
  if (perkId === 'vault') bc.connectionScore = Math.min(500, bc.connectionScore + 15);
  return { ok: true, cost: p.cost, energy: perkId === 'jet' ? 30 : 0, fans: perkId === 'table' ? 5000 : 0, message: `${p.title} used — $${p.cost.toLocaleString()}.` };
}

/** Weekly: staff wages, rival society pressure, scandal leak roll, gig expiry. */
export function blackCardWeek(bc: BlackCardState, absWeek: number): { wages: number; scandalHit: boolean; lines: string[] } {
  if (bc.lastAbsWeek === absWeek) return { wages: 0, scandalHit: false, lines: [] };
  bc.lastAbsWeek = absWeek;
  const lines: string[] = [];
  bc.rivalScore = Math.max(0, Math.min(100, bc.rivalScore + Math.round((hash(`rival:${absWeek}`) - 0.45) * 8)));
  for (const g of bc.gigs) if (g.status === 'PENDING' && absWeek - g.createdAbsWeek > 4) g.status = 'EXPIRED';
  let scandalHit = false;
  if (bc.secrets > 0 && hash(`leak:${absWeek}`) * 100 < bc.scandalRisk * 0.35) {
    scandalHit = true; bc.secrets--; bc.scandalRisk = Math.max(0, bc.scandalRisk - 20);
    lines.push('📰 A society secret leaked — tabloids are circling. The rival society is smiling.');
  }
  bc.scandalRisk = Math.max(0, bc.scandalRisk - 2);
  return { wages: staffWages(bc), scandalHit, lines };
}
