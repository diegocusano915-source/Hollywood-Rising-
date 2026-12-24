/**
 * Roadmap 4 #8 — Representation team engine (pure, testable).
 * Talent Agent = roles/auditions/negotiation. Manager = bankroll/franchise/
 * endorsement money. Tiers Smart/Medium/High/Elite, contracts max 4 years.
 * Weekly: real offers (negotiable, accept pays bank net of commission) +
 * honest reports. No baseline filler: report lines cite what happened.
 */
export const MAX_CONTRACT_WEEKS = 208; // 4 years, Peter's cap
export const capContractWeeks = (w?: number) => Math.max(26, Math.min(MAX_CONTRACT_WEEKS, w || 52));

export type TeamTier = 1 | 2 | 3 | 4;
export const TIER_INFO: Record<TeamTier, { name: string; agentDuty: string; managerDuty: string; offerEveryWeeks: number }> = {
  1: { name: 'Smart', agentDuty: 'Smart agent: indie/TV/commercial submissions, small gigs, learns your type.', managerDuty: 'Smart manager: local endorsements, small bankroll, interview bookings.', offerEveryWeeks: 6 },
  2: { name: 'Medium', agentDuty: 'Medium agent: mid-budget studio roles, packaging, salary leverage.', managerDuty: 'Medium manager: bankroll syndicates, franchise packaging, brand deals.', offerEveryWeeks: 5 },
  3: { name: 'High', agentDuty: 'High agent: major studio first-look, franchise/international roles, backend.', managerDuty: 'High manager: studio co-finance, global endorsements, franchise empire.', offerEveryWeeks: 4 },
  4: { name: 'Elite', agentDuty: 'Elite agent: tentpole leads, franchise architect, global packages.', managerDuty: 'Elite manager: studio equity, IPO-scale and global empire deals.', offerEveryWeeks: 3 },
};
export const tierName = (t?: number) => TIER_INFO[(Math.min(4, Math.max(1, t || 1))) as TeamTier].name;

export interface TeamOffer {
  id: string; kind: 'GIG' | 'BANKROLL' | 'FRANCHISE' | 'ENDORSEMENT' | 'INTERNATIONAL' | 'IMAGE_PR';
  title: string; partner: string; value: number; status: 'PENDING' | 'ACCEPTED' | 'DECLINED' | 'EXPIRED' | 'WITHDRAWN';
  rounds: number; createdAbsWeek: number; expiresAbsWeek: number;
}
export interface TeamReport { absWeek: number; lines: string[] }

function rng(seed: string) { let h = 2166136261; for (const c of seed) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h ^= h >>> 13; return ((h >>> 0) % 10000) / 10000; }; }

const AGENT_GIGS = [
  ['Voice role — animated feature', 'Moonlight Animation'], ['Commercial campaign lead', 'Velocity Kicks'],
  ['Guest-star arc — streaming series', 'Northlight Streaming'], ['Indie feature supporting lead', 'Harbor Films'],
  ['Motion-capture role — game franchise', 'Pixelforge Studios'], ['International co-production role', 'Atlas Global Pictures'],
];
const MANAGER_DEALS: Array<[TeamOffer['kind'], string, string]> = [
  ['BANKROLL', 'Bankroll co-finance slot', 'Meridian Film Capital'],
  ['FRANCHISE', 'Franchise advance & backend package', 'Summit Pictures'],
  ['ENDORSEMENT', 'Endorsement campaign', 'Chrono Royale'],
  ['INTERNATIONAL', 'International market deal', 'Atlas Global Partners'],
  ['IMAGE_PR', 'Image & PR cover package', 'Glamouria Media'],
];

export function makeTeamOffer(kind: 'agent' | 'manager', person: any, absWeek: number, fameXp: number): TeamOffer {
  const r = rng(`${kind}:${person.id}:${absWeek}`);
  const tier = Math.min(4, Math.max(1, person.tier || 1));
  const cap = person.dealCap || 10000000;
  const fameScale = 0.15 + Math.min(1.6, (fameXp || 0) / 6000);
  const value = Math.max(5000, Math.round(cap * (0.004 + r() * 0.02) * tier * fameScale / 1000) * 1000);
  const pick = kind === 'agent' ? AGENT_GIGS[Math.floor(r() * AGENT_GIGS.length)] : MANAGER_DEALS[Math.floor(r() * MANAGER_DEALS.length)];
  return {
    id: `team_${kind}_${absWeek}_${Math.floor(r() * 1e6)}`,
    kind: kind === 'agent' ? (pick[0].includes('International') ? 'INTERNATIONAL' : 'GIG') : (pick as any)[0],
    title: kind === 'agent' ? pick[0] : (pick as any)[1],
    partner: kind === 'agent' ? pick[1] : (pick as any)[2],
    value, status: 'PENDING', rounds: 0, createdAbsWeek: absWeek, expiresAbsWeek: absWeek + 3,
  };
}

/** One End Week for a signed agent/manager. Mutates a copy; returns it + logs. */
export function processTeamWeek<T extends any>(kind: 'agent' | 'manager', person: T, absWeek: number, fameXp: number): { person: T; logs: string[] } {
  const src: any = person; const p: any = { ...src, offers: [...(src.offers || [])], reports: [...(src.reports || [])] };
  if (p.lastTeamWeek === absWeek) return { person: p, logs: [] }; // no double tick
  p.lastTeamWeek = absWeek;
  const logs: string[] = [];
  // expire stale offers
  p.offers = p.offers.map((o: TeamOffer) => o.status === 'PENDING' && absWeek > o.expiresAbsWeek ? { ...o, status: 'EXPIRED' as const } : o);
  const pending = p.offers.filter((o: TeamOffer) => o.status === 'PENDING').length;
  const every = TIER_INFO[(Math.min(4, Math.max(1, p.tier || 1))) as TeamTier].offerEveryWeeks;
  const signedAbs = (p.signedYear || 0) * 52 + (p.signedWeek || 0);
  const due = absWeek > signedAbs && (absWeek - signedAbs) % every === 0;
  if (due && pending === 0) {
    const offer = makeTeamOffer(kind, p, absWeek, fameXp);
    p.offers = [offer, ...p.offers].slice(0, 12);
    p.totalOffersSourced = (p.totalOffersSourced || 0) + 1;
    logs.push(kind === 'agent'
      ? `🎯 ${p.name} sourced a real offer: ${offer.title} (${offer.partner}) — $${offer.value.toLocaleString()}`
      : `💼 ${p.name} sourced a ${offer.kind.toLowerCase()} deal: ${offer.title} (${offer.partner}) — $${offer.value.toLocaleString()}`);
  } else if (pending > 0) {
    logs.push(`📋 ${p.name}: ${pending} offer${pending > 1 ? 's' : ''} waiting on your decision in Representation.`);
  } else {
    const nextIn = every - ((absWeek - signedAbs) % every || every);
    logs.push(kind === 'agent'
      ? `📋 ${p.name} (${tierName(p.tier)} agent) is submitting you by specialty; next sourced offer in ~${nextIn} wk.`
      : `📋 ${p.name} (${tierName(p.tier)} manager) is working bankroll/franchise/endorsement desks; next sourced deal in ~${nextIn} wk.`);
  }
  p.reports = [{ absWeek, lines: logs }, ...p.reports].slice(0, 12);
  p.activity = logs;
  return { person: p, logs };
}

/** Negotiate: round1 +12%, round2 +8% or withdraw (deterministic). */
export function negotiateTeamOffer(offer: TeamOffer, person: any): { offer: TeamOffer; message: string } {
  if (offer.status !== 'PENDING') return { offer, message: 'Offer is no longer open.' };
  const rounds = offer.rounds + 1;
  if (rounds > 2) return { offer, message: 'No more rounds — accept or decline.' };
  const r = rng(`neg:${offer.id}:${rounds}`)();
  const skill = Math.min(0.35, ((person.rating || 50) / 100) * 0.3 + ((person.negotiationBonus || 0) / 100));
  if (rounds === 2 && r > 0.45 + skill) {
    return { offer: { ...offer, rounds, status: 'WITHDRAWN' }, message: `${offer.partner} walked away after the second counter.` };
  }
  const bump = rounds === 1 ? 0.12 : 0.08;
  const value = Math.round(offer.value * (1 + bump) / 1000) * 1000;
  return { offer: { ...offer, rounds, value }, message: `${person.name} negotiated ${offer.partner} up to $${value.toLocaleString()}.` };
}

/** Accept: net to bank after commission. */
export function acceptTeamOffer(offer: TeamOffer, person: any): { offer: TeamOffer; net: number; commission: number; message: string } {
  if (offer.status !== 'PENDING') return { offer, net: 0, commission: 0, message: 'Offer is no longer open.' };
  const pct = Math.min(15, Math.max(0, person.commissionPercent || 10));
  const commission = Math.round(offer.value * pct / 100);
  const net = offer.value - commission;
  return { offer: { ...offer, status: 'ACCEPTED' }, net, commission, message: `Accepted ${offer.title} — $${net.toLocaleString()} to your bank (${person.name} commission $${commission.toLocaleString()}).` };
}
