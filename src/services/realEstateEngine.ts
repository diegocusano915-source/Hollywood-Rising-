/**
 * HOLLYWOOD RISING — Roadmap 3 #11 Real Estate engine.
 * Tiers Small/Medium/High/Highest, buy or lease, NPC buyers competing,
 * household staff with real duties, tenants (vacancy/damage/missed rent),
 * and a property agent on a monthly or yearly contract.
 * Pure + deterministic under an injected rng so tests can drive it.
 */
import {
  PropertyAgentContract, PropertyItem, PropertyStaffMember,
  PropertyStaffRole, PropertyTenant, PropertyTier,
} from '../types/network';
import { mortgageStep } from './empireRealisticService';

export type Rng = () => number;
export type MarketPhase = 'Hot' | 'Stable' | 'Cooling' | 'Slump';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
export const tierLabel = (t: PropertyTier): string => (t === 'Elite' ? 'Highest' : t);
export const tierRank = (t: PropertyTier): number =>
  t === 'Small' ? 0 : t === 'Medium' ? 1 : t === 'High' ? 2 : 3;

/** Offline Pexels house photos (see PROPERTY-PHOTO-CREDITS.md), tier-graded pools. */
export const HOUSE_PHOTOS: Record<string, string[]> = {
  Small: [1, 2, 3, 4, 5, 6].map((n) => `/assets/properties/house-${String(n).padStart(2, '0')}.svg`),
  Medium: [7, 8, 9, 10].map((n) => `/assets/properties/house-${String(n).padStart(2, '0')}.svg`),
  High: [11, 12, 13].map((n) => `/assets/properties/house-${String(n).padStart(2, '0')}.svg`),
  Highest: [14, 15, 16].map((n) => `/assets/properties/house-${String(n).padStart(2, '0')}.svg`),
};

export function housePhotoFor(p: Pick<PropertyItem, 'id' | 'tier'>): string {
  const pool = HOUSE_PHOTOS[tierLabel(p.tier)] || HOUSE_PHOTOS.Small;
  const n = parseInt(String(p.id).replace(/\D/g, ''), 10) || 1;
  return pool[(n - 1) % pool.length];
}

/** Fill Roadmap-3-#11 fields on legacy saves; never invents ownership/tenants. */
export function ensureProperty(p: PropertyItem): PropertyItem {
  const out: PropertyItem = { ...p };
  if (out.tier === 'Elite') out.tier = 'Highest';
  out.imageUrl = housePhotoFor(out);
  out.condition = clamp(out.condition ?? 82, 0, 100);
  out.cleanliness = clamp(out.cleanliness ?? 78, 0, 100);
  out.grounds = clamp(out.grounds ?? 76, 0, 100);
  out.prestige = clamp(out.prestige ?? 60 + tierRank(out.tier) * 10, 0, 100);
  out.staff = out.staff || {};
  out.tenant = out.tenant || null;
  out.lease = out.lease || null;
  out.isListedForRent = !!out.isListedForRent || (!!out.isRentedOut && !out.tenant);
  out.askingRentPct = out.askingRentPct || 100;
  out.vacancyWeeks = out.vacancyWeeks || 0;
  out.marketStatus = out.marketStatus || 'AVAILABLE';
  out.totalRentCollected = out.totalRentCollected || 0;
  out.totalStaffWages = out.totalStaffWages || 0;
  return out;
}

// ---------------------------------------------------------------- staff
export interface StaffRoleDef {
  role: PropertyStaffRole;
  label: string;
  icon: string;
  duty: string;
  baseWage: number; // weekly at Small tier, quality ~60
  /** weekly score movement at quality 60 before manager/agent boosts */
  effects: Partial<Record<'condition' | 'cleanliness' | 'grounds' | 'prestige', number>>;
  minTier?: number; // tierRank needed for the role to make sense
}

export const STAFF_ROLES: StaffRoleDef[] = [
  { role: 'GARDENER', label: 'Gardener', icon: '🌿', duty: 'Lawns, hedges, irrigation — keeps grounds and kerb appeal up.', baseWage: 650, effects: { grounds: 2.2, prestige: 0.3 } },
  { role: 'CLEANER', label: 'Cleaner', icon: '🧹', duty: 'Daily cleaning, laundry, guest-ready rooms — keeps cleanliness up.', baseWage: 550, effects: { cleanliness: 3.0 } },
  { role: 'SECURITY', label: 'Security Detail', icon: '🛡️', duty: 'Gate, cameras, patrols — stops break-ins and paparazzi intrusions.', baseWage: 1400, effects: { prestige: 0.2 } },
  { role: 'MANAGER', label: 'House Manager', icon: '🗂️', duty: 'Runs the household and every other staff member — boosts all staff output.', baseWage: 1800, effects: { condition: 0.5, cleanliness: 0.5, grounds: 0.5 }, minTier: 1 },
  { role: 'CHEF', label: 'Private Chef', icon: '👨‍🍳', duty: 'Meals and dinner parties — prestige and hosting power.', baseWage: 1600, effects: { prestige: 0.9, cleanliness: -0.2 }, minTier: 1 },
  { role: 'DRIVER', label: 'Driver', icon: '🚗', duty: 'Cars ready, airport runs, safe late-night returns.', baseWage: 1100, effects: { prestige: 0.4 }, minTier: 1 },
  { role: 'POOL', label: 'Pool Attendant', icon: '🏊', duty: 'Pool, spa and deck — water clean, equipment safe.', baseWage: 700, effects: { grounds: 0.8, condition: 0.4 }, minTier: 1 },
  { role: 'MAINTENANCE', label: 'Maintenance', icon: '🔧', duty: 'Repairs before they break — protects condition and cuts repair bills.', baseWage: 950, effects: { condition: 2.4 } },
  { role: 'NANNY', label: 'Nanny', icon: '🧸', duty: 'Childcare when kids live here — calm house, happy family.', baseWage: 1200, effects: { cleanliness: 0.6, prestige: 0.2 } },
  { role: 'DESIGNER', label: 'Interior Designer', icon: '🛋️', duty: 'Rooms that photograph like a magazine — prestige and rent appeal.', baseWage: 1500, effects: { prestige: 1.6, cleanliness: 0.3 }, minTier: 2 },
];

const STAFF_FIRST = ['Ada', 'Marco', 'Priya', 'Tomas', 'Grace', 'Felix', 'Nadia', 'Owen', 'Lena', 'Hugo', 'Mira', 'Silas', 'Ines', 'Dante', 'Rosa', 'Kofi'];
const STAFF_LAST = ['Bell', 'Costa', 'Nair', 'Vega', 'Osei', 'Marsh', 'Iversen', 'Lund', 'Petrov', 'Hale', 'Ortiz', 'Brandt', 'Kaur', 'Moss', 'Reyes', 'Frost'];

export const staffWageFor = (def: StaffRoleDef, tier: PropertyTier, quality: number): number =>
  Math.round(def.baseWage * (1 + tierRank(tier) * 0.85) * (0.55 + quality / 100));

export function hireStaff(p: PropertyItem, role: PropertyStaffRole, week: number, rng: Rng = Math.random): PropertyStaffMember {
  const def = STAFF_ROLES.find((d) => d.role === role)!;
  const quality = Math.round(45 + rng() * 50); // 45-95
  const name = `${STAFF_FIRST[Math.floor(rng() * STAFF_FIRST.length)]} ${STAFF_LAST[Math.floor(rng() * STAFF_LAST.length)]}`;
  return { name, quality, weeklyWage: staffWageFor(def, p.tier, quality), hiredWeek: week };
}

export const staffWeeklyWages = (p: PropertyItem): number =>
  Object.values(p.staff || {}).reduce((s, m) => s + (m?.weeklyWage || 0), 0);

/** Break-in / paparazzi intrusion chance this week (security + tier visibility). */
export function intrusionChance(p: PropertyItem): number {
  const sec = p.staff?.SECURITY;
  const base = 0.012 + tierRank(p.tier) * 0.01 + (p.isPrimaryResidence ? 0.012 : 0);
  return clamp(base * (sec ? 1 - sec.quality / 130 : 1), 0.001, 0.08);
}

// ---------------------------------------------------------------- agent
export const AGENT_CANDIDATES = [
  { name: 'Harborline Property Group', quality: 62, blurb: 'Solid local firm. Finds tenants, handles repairs.' },
  { name: 'Marlowe Estates Management', quality: 80, blurb: 'Premium manager. Faster lets, careful tenants.' },
  { name: 'Crown & Key Private Office', quality: 93, blurb: 'Estate-office grade. Best tenants, protects value.' },
];

/** Monthly = 4 weeks, Yearly = 52 weeks at a 20% discount. Fee scales with portfolio. */
export function agentFee(quality: number, plan: 'MONTHLY' | 'YEARLY', portfolioValue: number, ownedCount: number): number {
  const weekly = (500 + ownedCount * 350 + portfolioValue * 0.00004) * (0.6 + quality / 100);
  return Math.round(plan === 'MONTHLY' ? weekly * 4 : weekly * 52 * 0.8);
}

export function hireAgent(
  candidate: { name: string; quality: number }, plan: 'MONTHLY' | 'YEARLY',
  portfolioValue: number, ownedCount: number, week: number,
): PropertyAgentContract {
  return {
    name: candidate.name, quality: candidate.quality, plan,
    feePaid: agentFee(candidate.quality, plan, portfolioValue, ownedCount),
    weeksRemaining: plan === 'MONTHLY' ? 4 : 52,
    commissionPct: candidate.quality >= 90 ? 6 : candidate.quality >= 75 ? 8 : 10,
    hiredWeek: week,
  };
}

// ---------------------------------------------------------------- lease / tenants
export const leaseWeeklyRent = (p: PropertyItem): number => Math.round(p.weeklyRentIncome * 1.05);
export const leaseDeposit = (p: PropertyItem): number => leaseWeeklyRent(p) * 4;
export const askingRent = (p: PropertyItem): number =>
  Math.round(p.weeklyRentIncome * ((p.askingRentPct || 100) / 100) * (0.85 + (p.condition ?? 80) / 400));

/** Chance a listed home finds a tenant this week. */
export function tenantFindChance(p: PropertyItem, agent: PropertyAgentContract | null, phase: MarketPhase): number {
  const phaseMul = phase === 'Hot' ? 1.35 : phase === 'Stable' ? 1 : phase === 'Cooling' ? 0.7 : 0.45;
  const priceMul = (p.askingRentPct || 100) <= 90 ? 1.5 : (p.askingRentPct || 100) >= 110 ? 0.55 : 1;
  const condMul = 0.55 + (p.condition ?? 80) / 130;
  const agentMul = agent ? 1 + agent.quality / 90 : 1;
  return clamp(0.34 * phaseMul * priceMul * condMul * agentMul, 0.03, 0.92);
}

const TENANT_FIRST = ['Jordan', 'Avery', 'Noor', 'Ellis', 'Sana', 'Reid', 'Talia', 'Marcus', 'Ivy', 'Dario', 'Mina', 'Cole'];
const TENANT_LAST = ['Frost', 'Delgado', 'Kim', 'Haddad', 'Novak', 'Rios', 'Berg', 'Okafor', 'Lind', 'Marsh', 'Vidal', 'Kane'];

export function makeTenant(p: PropertyItem, agent: PropertyAgentContract | null, rng: Rng): PropertyTenant {
  const quality = Math.round(clamp(35 + rng() * 55 + (agent ? agent.quality / 6 : 0), 15, 98));
  return {
    name: `${TENANT_FIRST[Math.floor(rng() * TENANT_FIRST.length)]} ${TENANT_LAST[Math.floor(rng() * TENANT_LAST.length)]}`,
    quality,
    weeklyRent: askingRent(p),
    weeksRemaining: 26 + Math.floor(rng() * 27), // 6-12 month tenancy
    missedPayments: 0,
    satisfaction: 70,
  };
}

// ---------------------------------------------------------------- NPC market
const NPC_BUYERS = ['a streaming founder', 'an NBA veteran', 'a tech heiress', 'a rival actor', 'a crypto fund manager', 'a football star', 'a fashion mogul', 'a studio executive'];

/** Chance an unowned listing draws an NPC bid this week. */
export function npcBidChance(p: PropertyItem, phase: MarketPhase): number {
  const phaseMul = phase === 'Hot' ? 1.8 : phase === 'Stable' ? 1 : phase === 'Cooling' ? 0.55 : 0.3;
  return clamp(0.028 * phaseMul * (1 + tierRank(p.tier) * 0.25), 0.004, 0.14);
}

// ---------------------------------------------------------------- weekly tick
export interface RealEstateWeekResult {
  properties: PropertyItem[];
  agent: PropertyAgentContract | null;
  cashDelta: number;
  logs: string[];
  rentIn: number;
  wagesOut: number;
  leaseOut: number;
  upkeepOut: number;
  mortgageOut: number;
  agentCommissionOut: number;
}

const PHASE_DRIFT: Record<MarketPhase, [number, number]> = {
  Hot: [0.008, 0.016], Stable: [0.0005, 0.003], Cooling: [-0.005, -0.002], Slump: [-0.012, -0.006],
};

export function processRealEstateWeek(
  input: PropertyItem[],
  agentIn: PropertyAgentContract | null,
  phase: MarketPhase,
  absWeek: number,
  rng: Rng = Math.random,
): RealEstateWeekResult {
  const logs: string[] = [];
  let cashDelta = 0, rentIn = 0, wagesOut = 0, leaseOut = 0, upkeepOut = 0, mortgageOut = 0, agentCommissionOut = 0;
  let agent = agentIn ? { ...agentIn } : null;

  const properties = input.map((raw) => {
    const p = ensureProperty(JSON.parse(JSON.stringify(raw)));

    // --- NPC market competition on homes the player does not control
    if (!p.isOwned && !p.lease) {
      if (p.marketStatus === 'NPC_OWNED') {
        if (absWeek >= (p.npcReturnWeek || 0)) {
          p.marketStatus = 'AVAILABLE'; p.npcBidder = undefined; p.npcBid = undefined;
          logs.push(`🏠 ${p.name} is back on the market at $${p.price.toLocaleString()}.`);
        }
        return p;
      }
      if (p.marketStatus === 'NPC_BIDDING') {
        p.npcBidWeeksLeft = (p.npcBidWeeksLeft || 1) - 1;
        if (p.npcBidWeeksLeft <= 0) {
          p.marketStatus = 'NPC_OWNED';
          p.npcReturnWeek = absWeek + 26 + Math.floor(rng() * 27);
          p.price = Math.round(p.price * (1.03 + rng() * 0.05));
          logs.push(`🏠 ${p.npcBidder || 'An NPC buyer'} bought ${p.name} — off the market for now.`);
        }
        return p;
      }
      if (rng() < npcBidChance(p, phase)) {
        p.marketStatus = 'NPC_BIDDING';
        p.npcBidder = NPC_BUYERS[Math.floor(rng() * NPC_BUYERS.length)];
        p.npcBid = Math.round(p.price * (0.97 + rng() * 0.08));
        p.npcBidWeeksLeft = 2;
        logs.push(`⚠️ ${p.npcBidder} bid $${p.npcBid.toLocaleString()} on ${p.name} — buy within 2 weeks or lose it.`);
      }
      return p;
    }

    // --- value drift, condition-aware
    const [lo, hi] = PHASE_DRIFT[phase];
    const condAdj = ((p.condition ?? 80) - 75) / 100 * 0.0012;
    if (p.isOwned) p.price = Math.max(10000, Math.round(p.price * (1 + lo + rng() * (hi - lo) + condAdj)));

    // --- staff wages + duties
    const wages = staffWeeklyWages(p);
    if (wages > 0) {
      cashDelta -= wages; wagesOut += wages;
      p.totalStaffWages = (p.totalStaffWages || 0) + wages;
    }
    const managerBoost = p.staff?.MANAGER ? 1 + p.staff.MANAGER.quality / 220 : 1;
    const agentBoost = agent ? 1 + agent.quality / 400 : 1;
    const scores: Record<string, number> = {
      condition: p.condition ?? 80, cleanliness: p.cleanliness ?? 78,
      grounds: p.grounds ?? 76, prestige: p.prestige ?? 70,
    };
    // natural decay — a house nobody tends slides
    scores.condition -= 0.55; scores.cleanliness -= 1.6; scores.grounds -= 1.1; scores.prestige -= 0.35;
    for (const def of STAFF_ROLES) {
      const member = p.staff?.[def.role];
      if (!member) continue;
      const out = (member.quality / 60) * managerBoost * agentBoost;
      for (const [k, v] of Object.entries(def.effects)) scores[k] += (v as number) * out;
    }
    p.condition = clamp(Math.round(scores.condition * 10) / 10, 0, 100);
    p.cleanliness = clamp(Math.round(scores.cleanliness * 10) / 10, 0, 100);
    p.grounds = clamp(Math.round(scores.grounds * 10) / 10, 0, 100);
    p.prestige = clamp(Math.round(scores.prestige * 10) / 10, 0, 100);

    // --- upkeep + repairs (maintenance staff + agent cut the bill)
    if (p.isOwned) {
      let upkeep = p.weeklyUpkeep;
      const repairChance = 0.03 * (p.staff?.MAINTENANCE ? 0.35 : 1) * ((p.condition ?? 80) < 45 ? 2.2 : 1);
      if (rng() < repairChance) {
        let repair = Math.floor(p.price * (0.0015 + rng() * 0.004));
        if (agent) repair = Math.floor(repair * (1 - agent.quality / 350));
        upkeep += repair;
        p.condition = clamp((p.condition ?? 80) - 2, 0, 100);
        logs.push(`🔧 Repair bill at ${p.name}: -$${repair.toLocaleString()}.`);
      }
      cashDelta -= upkeep; upkeepOut += upkeep;
    }

    // --- intrusion
    if (rng() < intrusionChance(p)) {
      const loss = Math.floor(4000 + rng() * p.price * 0.004);
      cashDelta -= loss;
      p.condition = clamp((p.condition ?? 80) - 3, 0, 100);
      logs.push(p.staff?.SECURITY
        ? `🚨 Break-in attempt at ${p.name} — security limited the damage to -$${loss.toLocaleString()}.`
        : `🚨 Break-in at ${p.name} — -$${loss.toLocaleString()} in damage and stolen items. Hire security.`);
    }

    // --- mortgage
    if (p.isOwned && p.isMortgaged) {
      const step = mortgageStep(p.mortgageRemaining ?? Math.round(p.price * 0.8), p.mortgageRatePct || 6.25, p.weeklyMortgage);
      cashDelta -= step.payment; mortgageOut += step.payment;
      p.mortgageRemaining = step.newBalance;
      if (step.newBalance <= 0) { p.isMortgaged = false; logs.push(`🏡 Mortgage cleared on ${p.name}.`); }
    }

    // --- player lease (renting to live there)
    if (p.lease) {
      cashDelta -= p.lease.weeklyRent; leaseOut += p.lease.weeklyRent;
      p.lease.weeksRemaining -= 1;
      if (p.lease.weeksRemaining <= 0) {
        const refund = Math.floor(p.lease.depositPaid * clamp((p.condition ?? 80) / 100, 0.4, 1));
        cashDelta += refund;
        logs.push(`🔑 Lease ended at ${p.name} — $${refund.toLocaleString()} of your deposit returned.`);
        p.lease = null; p.isPrimaryResidence = false;
        p.marketStatus = 'AVAILABLE';
      }
    }

    // --- tenants / vacancy
    if (p.isOwned && p.isListedForRent && !p.isPrimaryResidence) {
      if (!p.tenant) {
        p.vacancyWeeks = (p.vacancyWeeks || 0) + 1;
        p.isRentedOut = false; p.occupancyRate = 0;
        if (rng() < tenantFindChance(p, agent, phase)) {
          p.tenant = makeTenant(p, agent, rng);
          p.vacancyWeeks = 0;
          logs.push(`🔑 ${p.tenant.name} signed a ${p.tenant.weeksRemaining}-week tenancy at ${p.name} — $${p.tenant.weeklyRent.toLocaleString()}/wk${agent ? ` (found by ${agent.name})` : ''}.`);
        }
      }
      if (p.tenant) {
        const t = p.tenant;
        p.isRentedOut = true; p.occupancyRate = 100;
        const missChance = clamp(0.09 - t.quality / 900 - (agent ? agent.quality / 1600 : 0), 0.008, 0.12);
        if (rng() < missChance) {
          t.missedPayments += 1; t.satisfaction = clamp(t.satisfaction - 12, 0, 100);
          logs.push(`🏡 ${t.name} missed rent at ${p.name} (${t.missedPayments} missed).`);
          if (t.missedPayments >= 3) {
            logs.push(`🏡 ${t.name} was evicted from ${p.name} after 3 missed payments.`);
            p.tenant = null; p.isRentedOut = false; p.occupancyRate = 0;
          }
        } else {
          let collected = t.weeklyRent;
          if (agent) {
            const commission = Math.floor(collected * agent.commissionPct / 100);
            collected -= commission; agentCommissionOut += commission;
          }
          cashDelta += collected; rentIn += collected;
          p.totalRentCollected = (p.totalRentCollected || 0) + collected;
        }
        if (p.tenant) {
          // tenant wear vs care; satisfaction tracks condition/cleanliness
          const care = (t.quality - 60) / 100;
          p.condition = clamp((p.condition ?? 80) + care * 0.5 - (p.staff?.MAINTENANCE ? 0 : 0.25), 0, 100);
          p.cleanliness = clamp((p.cleanliness ?? 78) + care * 0.8 - (p.staff?.CLEANER ? 0 : 0.7), 0, 100);
          t.satisfaction = clamp(t.satisfaction + (((p.condition ?? 80) + (p.cleanliness ?? 78)) / 2 - 65) / 12, 0, 100);
          if (rng() < 0.02 + (t.quality < 45 ? 0.03 : 0)) {
            let damage = Math.floor(p.price * (0.001 + rng() * 0.003));
            if (agent) damage = Math.floor(damage * (1 - agent.quality / 300));
            cashDelta -= damage;
            p.condition = clamp((p.condition ?? 80) - 3, 0, 100);
            logs.push(`🧱 Tenant damage at ${p.name}: -$${damage.toLocaleString()} to repair.`);
          }
          t.weeksRemaining -= 1;
          if (t.weeksRemaining <= 0) {
            const renewChance = clamp(t.satisfaction / 130, 0.1, 0.8);
            if (rng() < renewChance) {
              t.weeksRemaining = 26;
              logs.push(`🔑 ${t.name} renewed at ${p.name} for another 26 weeks.`);
            } else {
              logs.push(`🔑 ${t.name} moved out of ${p.name} — home is vacant and listed.`);
              p.tenant = null; p.isRentedOut = false; p.occupancyRate = 0;
            }
          }
        }
      }
    } else if (p.isOwned) {
      p.isRentedOut = false;
      if (!p.tenant) p.occupancyRate = 0;
    }

    return p;
  });

  // --- agent contract countdown
  if (agent) {
    agent.weeksRemaining -= 1;
    if (agent.weeksRemaining <= 0) {
      logs.push(`🤝 Your ${agent.plan.toLowerCase()} contract with ${agent.name} ended — renew in Real Estate to keep tenants managed.`);
      agent = null;
    }
  }

  return { properties, agent, cashDelta, logs, rentIn, wagesOut, leaseOut, upkeepOut, mortgageOut, agentCommissionOut };
}
